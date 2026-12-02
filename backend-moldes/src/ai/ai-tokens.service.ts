import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import type { AuthUser } from '../auth/permissions';
import { User } from '../users/entities/user.entity';
import { effectivePermissions, type AiPermission } from './ai-permissions';
import { CreateAiTokenDto } from './dto/create-ai-token.dto';
import { AiAccessToken } from './entities/ai-token.entity';

const TOKEN_PREFIX = 'mm_';
const MAX_ACTIVE_TOKENS = 10;
/** Só grava "último uso" se o anterior tiver mais que isso: evita uma escrita por chamada. */
const LAST_USED_RESOLUTION_MS = 60_000;

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** Quem está chamando o servidor MCP, já conferido. */
export interface AiIdentity {
  tokenId: string;
  tokenName: string;
  userId: string;
  userName: string;
  userEmail: string;
  permissions: AiPermission[];
}

@Injectable()
export class AiTokensService {
  constructor(
    @InjectRepository(AiAccessToken)
    private readonly tokens: Repository<AiAccessToken>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  /** Cria um token. Ele é devolvido só nesta resposta. */
  async create(user: AuthUser, dto: CreateAiTokenDto) {
    const notAllowed = dto.permissions.filter(
      (p) => !user.permissions.includes(p),
    );
    if (notAllowed.length) {
      throw new BadRequestException(
        'Você só pode liberar para a IA as áreas que você mesmo pode editar.',
      );
    }
    const active = await this.tokens.count({
      where: {
        user_id: user.userId,
        revoked_at: IsNull(),
        expires_at: MoreThan(new Date()),
      },
    });
    if (active >= MAX_ACTIVE_TOKENS) {
      throw new BadRequestException(
        `Limite de ${MAX_ACTIVE_TOKENS} acessos ativos. Revogue algum que não usa mais.`,
      );
    }

    const token = TOKEN_PREFIX + randomBytes(32).toString('base64url');
    const saved = await this.tokens.save(
      this.tokens.create({
        user_id: user.userId,
        name: dto.name,
        token_hash: hashToken(token),
        prefix: token.slice(0, 10),
        permissions: dto.permissions,
        expires_at: new Date(Date.now() + dto.days * 86_400_000),
      }),
    );
    return { ...this.toPublic(saved), token };
  }

  async listOwn(userId: string) {
    const rows = await this.tokens.find({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
    });
    return rows.map((row) => this.toPublic(row));
  }

  async revoke(userId: string, id: string) {
    const row = await this.tokens.findOne({ where: { id, user_id: userId } });
    if (!row) throw new NotFoundException('Acesso não encontrado.');
    if (!row.revoked_at)
      await this.tokens.update(row.id, { revoked_at: new Date() });
    return { ...this.toPublic(row), revoked_at: row.revoked_at ?? new Date() };
  }

  /**
   * Confere o token de uma chamada ao servidor MCP. Devolve null se não
   * existe, venceu, foi revogado, o usuário foi desativado ou não sobrou área.
   */
  async authenticate(token: string | undefined): Promise<AiIdentity | null> {
    if (!token?.startsWith(TOKEN_PREFIX) || token.length > 100) return null;
    const row = await this.tokens.findOne({
      where: { token_hash: hashToken(token) },
    });
    if (!row || row.revoked_at || row.expires_at <= new Date()) return null;
    const user = await this.users.findOne({ where: { id: row.user_id } });
    if (!user?.is_active) return null;
    const permissions = effectivePermissions(row.permissions, user.permissions);
    if (permissions.length === 0) return null;

    const now = Date.now();
    if (
      !row.last_used_at ||
      now - row.last_used_at.getTime() > LAST_USED_RESOLUTION_MS
    ) {
      await this.tokens.update(row.id, { last_used_at: new Date(now) });
    }
    return {
      tokenId: row.id,
      tokenName: row.name,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      permissions,
    };
  }

  private toPublic(row: AiAccessToken) {
    const status = row.revoked_at
      ? 'revoked'
      : row.expires_at <= new Date()
        ? 'expired'
        : 'active';
    return {
      id: row.id,
      name: row.name,
      prefix: row.prefix,
      permissions: row.permissions,
      expires_at: row.expires_at,
      last_used_at: row.last_used_at,
      revoked_at: row.revoked_at,
      created_at: row.created_at,
      status,
    };
  }
}
