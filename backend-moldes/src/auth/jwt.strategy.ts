import { Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { AuthUser } from './permissions';
import { sessionTokenFromRequest } from './session-cookie';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      // O token vem só do cookie de sessão (ver session-cookie.ts).
      jwtFromRequest: sessionTokenFromRequest,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Consulta o usuário a cada requisição: quem foi desativado, excluído ou teve
  // as permissões alteradas sente o efeito na hora, sem esperar o token vencer.
  async validate(payload: {
    sub: string;
    purpose?: string;
    v?: number;
  }): Promise<AuthUser> {
    // Token do login pendente (2FA) nunca vale como sessão.
    if (payload.purpose) throw new UnauthorizedException('Sessão inválida.');
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.is_active) {
      throw new UnauthorizedException('Sessão encerrada.');
    }
    // Saiu ou trocou a senha depois que este token foi emitido. Tokens de
    // antes desta mudança não têm `v`: valem como versão 0.
    if ((payload.v ?? 0) !== (user.session_version ?? 0)) {
      throw new UnauthorizedException('Sessão encerrada.');
    }
    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      permissions: user.permissions,
      sessionVersion: user.session_version ?? 0,
    };
  }
}
