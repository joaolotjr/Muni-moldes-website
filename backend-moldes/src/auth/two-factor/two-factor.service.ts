import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import * as QRCode from 'qrcode';
import { IsNull, Repository } from 'typeorm';
import { isProduction } from '../../security';
import { UserRecoveryCode } from '../../users/entities/recovery-code.entity';
import { User } from '../../users/entities/user.entity';
import type { Permission } from '../permissions';
import {
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  parseKey,
} from './secret-box';
import { generateTotpSecret, otpauthUrl, verifyTotp } from './totp';

const ISSUER = 'Muni Moldes';
export const RECOVERY_CODE_COUNT = 10;
/** Sem 0/O e 1/I, que se confundem ao digitar. */
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Quem é obrigado a usar 2FA (decisão #18): os administradores. */
export function twoFactorRequired(permissions: Permission[]): boolean {
  return permissions.includes('users');
}

export interface TwoFactorStatus {
  enabled: boolean;
  required: boolean;
  /** Falso sem TOTP_ENCRYPTION_KEY (só em desenvolvimento). */
  available: boolean;
  recovery_codes_left: number;
}

/**
 * Verificação em duas etapas por aplicativo autenticador. O segredo fica
 * cifrado no banco e os códigos de recuperação, só como resumo.
 */
@Injectable()
export class TwoFactorService implements OnModuleInit {
  private readonly logger = new Logger(TwoFactorService.name);
  private readonly key: Buffer | null;

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(UserRecoveryCode)
    private readonly recoveryCodes: Repository<UserRecoveryCode>,
    config: ConfigService,
  ) {
    this.key = parseKey(config.get<string>('TOTP_ENCRYPTION_KEY'));
  }

  onModuleInit() {
    if (this.key) return;
    if (isProduction()) {
      throw new Error(
        'TOTP_ENCRYPTION_KEY é obrigatório em produção (2FA dos administradores). Gere com: openssl rand -base64 32',
      );
    }
    this.logger.warn(
      'TOTP_ENCRYPTION_KEY não definida: a verificação em duas etapas fica desligada. Use só em desenvolvimento.',
    );
  }

  get available(): boolean {
    return this.key !== null;
  }

  /** O login deste usuário precisa do segundo passo? */
  needsCode(user: Pick<User, 'totp_enabled_at'>): boolean {
    return this.available && Boolean(user.totp_enabled_at);
  }

  /** Administrador sem 2FA: tem de configurar antes de entrar. */
  needsSetup(user: Pick<User, 'totp_enabled_at' | 'permissions'>): boolean {
    return (
      this.available &&
      !user.totp_enabled_at &&
      twoFactorRequired(user.permissions)
    );
  }

  async status(
    user: Pick<User, 'id' | 'totp_enabled_at' | 'permissions'>,
  ): Promise<TwoFactorStatus> {
    return {
      enabled: Boolean(user.totp_enabled_at),
      required: twoFactorRequired(user.permissions),
      available: this.available,
      recovery_codes_left: user.totp_enabled_at
        ? await this.recoveryCodes.count({
            where: { user_id: user.id, used_at: IsNull() },
          })
        : 0,
    };
  }

  /** Começa a configuração: segredo novo, ainda sem valer até confirmar. */
  async startSetup(userId: string) {
    const key = this.requireKey();
    const user = await this.getUser(userId);
    if (user.totp_enabled_at) {
      throw new BadRequestException(
        'A verificação em duas etapas já está ativa.',
      );
    }
    const secret = generateTotpSecret();
    await this.users.update(user.id, {
      totp_secret: encryptSecret(secret, key),
      totp_last_step: null,
    });
    const url = otpauthUrl(secret, user.email, ISSUER);
    return {
      // Para digitar no aplicativo quando não der para ler o QR code.
      secret: secret.match(/.{1,4}/g)!.join(' '),
      otpauth_url: url,
      qr_svg: await QRCode.toString(url, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
      }),
    };
  }

  /** Confere o primeiro código e liga o 2FA. Devolve os códigos de recuperação. */
  async confirmSetup(userId: string, code: string): Promise<string[]> {
    const user = await this.getUserWithSecret(userId);
    if (user.totp_enabled_at) {
      throw new BadRequestException(
        'A verificação em duas etapas já está ativa.',
      );
    }
    if (!user.totp_secret) {
      throw new BadRequestException(
        'Comece a configuração de novo: o código QR expirou.',
      );
    }
    const step = verifyTotp(this.decrypt(user.totp_secret), code, null);
    if (step === null) {
      throw new BadRequestException(
        'Código incorreto. Confira se o relógio do celular está certo e digite o código que aparece agora.',
      );
    }
    await this.users.update(user.id, {
      totp_enabled_at: new Date(),
      totp_last_step: step,
    });
    return this.replaceRecoveryCodes(user.id);
  }

  /**
   * Segundo passo do login: código do aplicativo ou código de recuperação.
   * Devolve como entrou, ou null se o código não vale.
   */
  async verifyLogin(
    userId: string,
    code: string,
  ): Promise<'totp' | 'recovery' | null> {
    const user = await this.getUserWithSecret(userId);
    if (!user.totp_enabled_at || !user.totp_secret) return null;

    const clean = code.trim();
    // Seis dígitos: código do aplicativo. Qualquer outra coisa: código de recuperação.
    if (/^\d{6}$/.test(clean.replace(/\s/g, ''))) {
      const step = verifyTotp(
        this.decrypt(user.totp_secret),
        clean,
        user.totp_last_step,
      );
      if (step === null) return null;
      // Só grava se ninguém usou um intervalo igual ou mais novo nesse meio-tempo.
      const result = await this.users
        .createQueryBuilder()
        .update(User)
        .set({ totp_last_step: step })
        .where('id = :id', { id: user.id })
        .andWhere('(totp_last_step IS NULL OR totp_last_step < :step)', {
          step,
        })
        .execute();
      return result.affected ? 'totp' : null;
    }

    const hash = hashRecoveryCode(clean, this.requireKey());
    const result = await this.recoveryCodes.update(
      { user_id: user.id, code_hash: hash, used_at: IsNull() },
      { used_at: new Date() },
    );
    return result.affected ? 'recovery' : null;
  }

  /** Confere um código para confirmar uma ação sensível (sem gastar código de recuperação). */
  async verifyAppCode(userId: string, code: string): Promise<boolean> {
    if (!/^\d{6}$/.test(code.replace(/\s/g, ''))) return false;
    return (await this.verifyLogin(userId, code)) === 'totp';
  }

  /** Códigos de recuperação novos; os anteriores deixam de valer. */
  async regenerateRecoveryCodes(
    userId: string,
    code: string,
  ): Promise<string[]> {
    const user = await this.getUser(userId);
    if (!user.totp_enabled_at)
      throw new BadRequestException(
        'A verificação em duas etapas não está ativa.',
      );
    if (!(await this.verifyAppCode(userId, code))) {
      throw new BadRequestException('Código do aplicativo incorreto.');
    }
    return this.replaceRecoveryCodes(user.id);
  }

  /** A própria pessoa desliga. Quem é obrigado (administrador) não pode. */
  async disableOwn(userId: string, code: string): Promise<void> {
    const user = await this.getUser(userId);
    if (twoFactorRequired(user.permissions)) {
      throw new ForbiddenException(
        'Administradores precisam manter a verificação em duas etapas. Para trocar de celular, gere novos códigos ou peça a outro administrador para resetar.',
      );
    }
    if (!user.totp_enabled_at) return;
    if (!(await this.verifyAppCode(userId, code))) {
      throw new BadRequestException('Código do aplicativo incorreto.');
    }
    await this.clear(user.id);
  }

  /** Um administrador desliga o 2FA de outra pessoa (perdeu o celular). */
  async resetFor(targetId: string, actorId: string): Promise<void> {
    if (targetId === actorId) {
      throw new BadRequestException(
        'Você não pode resetar a própria verificação em duas etapas.',
      );
    }
    await this.getUser(targetId);
    await this.clear(targetId);
  }

  private async clear(userId: string) {
    await this.users.update(userId, {
      totp_secret: null,
      totp_enabled_at: null,
      totp_last_step: null,
    });
    await this.recoveryCodes.delete({ user_id: userId });
  }

  private async replaceRecoveryCodes(userId: string): Promise<string[]> {
    const key = this.requireKey();
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      newRecoveryCode(),
    );
    await this.recoveryCodes.manager.transaction(async (manager) => {
      await manager.delete(UserRecoveryCode, { user_id: userId });
      await manager.insert(
        UserRecoveryCode,
        codes.map((code) => ({
          user_id: userId,
          code_hash: hashRecoveryCode(code, key),
        })),
      );
    });
    return codes;
  }

  private decrypt(stored: string): string {
    return decryptSecret(stored, this.requireKey());
  }

  private requireKey(): Buffer {
    if (!this.key) {
      throw new BadRequestException(
        'A verificação em duas etapas não está configurada no servidor (falta TOTP_ENCRYPTION_KEY).',
      );
    }
    return this.key;
  }

  private async getUser(id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new BadRequestException('Usuário não encontrado.');
    return user;
  }

  private async getUserWithSecret(id: string): Promise<User> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect(['user.totp_secret', 'user.totp_last_step'])
      .where('user.id = :id', { id })
      .getOne();
    if (!user) throw new BadRequestException('Usuário não encontrado.');
    return user;
  }
}

/** XXXX-XXXX: 8 caracteres de 32 possíveis, 40 bits. */
function newRecoveryCode(): string {
  const chars = Array.from(
    { length: 8 },
    () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)],
  );
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}
