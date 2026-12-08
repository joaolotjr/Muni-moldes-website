import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Put,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';
import { Auth, CurrentUser, OptionalAuth } from './auth.decorator';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import type { AuthUser } from './permissions';
import { clearSessionCookie, setSessionCookie } from './session-cookie';
import { TwoFactorCodeDto } from './dto/two-factor-code.dto';
import {
  clearPendingCookie,
  readPending,
  setPendingCookie,
} from './two-factor/pending-login';
import { TwoFactorService } from './two-factor/two-factor.service';

// Tentativas de login por IP: 10 a cada 15 minutos; ao estourar, bloqueia por 15 minutos.
const LOGIN_WINDOW_MS = 15 * 60_000;
export const LOGIN_MAX_ATTEMPTS = 10;
const LOGIN_THROTTLE = {
  default: {
    limit: LOGIN_MAX_ATTEMPTS,
    ttl: LOGIN_WINDOW_MS,
    blockDuration: LOGIN_WINDOW_MS,
  },
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly audit: AuditService,
    private readonly twoFactor: TwoFactorService,
    private readonly jwt: JwtService,
  ) {}

  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.validateUser(
      loginDto.email,
      loginDto.password,
    );
    if (!user) {
      await this.audit.record({
        action: 'login_failed',
        area: 'auth',
        user: { email: loginDto.email },
        ip: req.ip,
      });
      throw new UnauthorizedException('Credenciais inválidas');
    }

    // Segundo passo: com 2FA ativo, falta o código; administrador sem 2FA,
    // configura antes de entrar. Nos dois casos ainda não há sessão.
    if (this.twoFactor.needsCode(user)) {
      setPendingCookie(res, this.jwt, user.id, 'verify');
      return { two_factor: 'verify' };
    }
    if (this.twoFactor.needsSetup(user)) {
      setPendingCookie(res, this.jwt, user.id, 'setup');
      return { two_factor: 'setup' };
    }

    return this.startSession(user, req, res);
  }

  /** Segundo passo do login: código do aplicativo ou de recuperação. */
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login/2fa')
  async loginTwoFactor(
    @Body() dto: TwoFactorCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.pendingUser(req, 'verify');
    const method = await this.twoFactor.verifyLogin(user.id, dto.code);
    if (!method) {
      await this.audit.record({
        action: 'login_2fa_failed',
        area: 'auth',
        user: { id: user.id, name: user.name, email: user.email },
        ip: req.ip,
      });
      throw new UnauthorizedException('Código incorreto.');
    }
    clearPendingCookie(res);
    if (method === 'recovery') {
      await this.audit.record({
        action: 'recovery_code_used',
        area: 'auth',
        user: { id: user.id, name: user.name, email: user.email },
        ip: req.ip,
      });
    }
    const body = await this.startSession(user, req, res);
    return method === 'recovery'
      ? {
          ...body,
          recovery_codes_left: (await this.twoFactor.status(user))
            .recovery_codes_left,
        }
      : body;
  }

  /** Administrador sem 2FA, no meio do login: QR code para configurar. */
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login/2fa/setup')
  async loginSetup(@Req() req: Request) {
    const user = await this.pendingUser(req, 'setup');
    return this.twoFactor.startSetup(user.id);
  }

  /** Confirma o primeiro código, liga o 2FA e já entra no painel. */
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login/2fa/setup/confirm')
  async loginSetupConfirm(
    @Body() dto: TwoFactorCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.pendingUser(req, 'setup');
    const recoveryCodes = await this.twoFactor.confirmSetup(user.id, dto.code);
    clearPendingCookie(res);
    await this.audit.record({
      action: 'two_factor_enabled',
      area: 'auth',
      user: { id: user.id, name: user.name, email: user.email },
      ip: req.ip,
    });
    const body = await this.startSession(user, req, res);
    return { ...body, recovery_codes: recoveryCodes };
  }

  // ---- 2FA da própria conta (Painel > Minha conta)

  @Auth()
  @Get('2fa')
  async twoFactorStatus(@CurrentUser() current: AuthUser) {
    return this.twoFactor.status(await this.userOrFail(current.userId));
  }

  @Throttle(LOGIN_THROTTLE)
  @Auth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/setup')
  twoFactorSetup(@CurrentUser() current: AuthUser) {
    return this.twoFactor.startSetup(current.userId);
  }

  @Throttle(LOGIN_THROTTLE)
  @Auth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/confirm')
  async twoFactorConfirm(
    @CurrentUser() current: AuthUser,
    @Body() dto: TwoFactorCodeDto,
    @Req() req: Request,
  ) {
    const recoveryCodes = await this.twoFactor.confirmSetup(
      current.userId,
      dto.code,
    );
    await this.recordOwn('two_factor_enabled', current, req);
    return { recovery_codes: recoveryCodes };
  }

  @Throttle(LOGIN_THROTTLE)
  @Auth()
  @HttpCode(HttpStatus.OK)
  @Post('2fa/recovery-codes')
  async twoFactorNewCodes(
    @CurrentUser() current: AuthUser,
    @Body() dto: TwoFactorCodeDto,
    @Req() req: Request,
  ) {
    const recoveryCodes = await this.twoFactor.regenerateRecoveryCodes(
      current.userId,
      dto.code,
    );
    await this.recordOwn('recovery_codes_regenerated', current, req);
    return { recovery_codes: recoveryCodes };
  }

  @Throttle(LOGIN_THROTTLE)
  @Auth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('2fa/disable')
  async twoFactorDisable(
    @CurrentUser() current: AuthUser,
    @Body() dto: TwoFactorCodeDto,
    @Req() req: Request,
  ) {
    await this.twoFactor.disableOwn(current.userId, dto.code);
    await this.recordOwn('two_factor_disabled', current, req);
  }

  private async startSession(
    user: {
      id: string;
      name: string;
      email: string;
      session_version?: number;
      permissions: AuthUser['permissions'];
    },
    req: Request,
    res: Response,
  ) {
    const session = this.authService.login(user);
    setSessionCookie(res, session.token, session.tokenMinutes);
    await this.audit.record({
      action: 'login',
      area: 'auth',
      user: { id: user.id, name: user.name, email: user.email },
      ip: req.ip,
    });
    return session.body;
  }

  /** Usuário do login pendente; sem cookie válido, manda entrar de novo. */
  private async pendingUser(req: Request, purpose: 'verify' | 'setup') {
    const id = readPending(req, this.jwt, purpose);
    const user = id ? await this.usersService.findById(id) : undefined;
    if (!user || !user.is_active) {
      throw new UnauthorizedException(
        'O tempo para concluir o login acabou. Digite o e-mail e a senha de novo.',
      );
    }
    return user;
  }

  private async userOrFail(id: string) {
    const user = await this.usersService.findById(id);
    if (!user) throw new UnauthorizedException('Sessão encerrada.');
    return user;
  }

  private recordOwn(action: string, user: AuthUser, req: Request) {
    return this.audit.record({
      action,
      area: 'auth',
      user: { id: user.userId, name: user.name, email: user.email },
      ip: req.ip,
    });
  }

  // Renova a sessão de quem está ativo no painel.
  @Auth()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = this.authService.refresh(user);
    setSessionCookie(res, session.token, session.tokenMinutes);
    return session.body;
  }

  // Funciona mesmo com a sessão já vencida: o que importa é apagar o cookie.
  @OptionalAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Query('todos') everywhere?: string,
  ) {
    clearSessionCookie(res);
    if (user) {
      // Botão "Sair" (?todos=1): encerra a sessão em todos os aparelhos, e uma
      // cópia do token deixa de valer. A saída por inatividade só apaga o
      // cookie deste navegador, para não derrubar o celular de quem esqueceu
      // uma aba aberta no computador.
      if (everywhere === '1')
        await this.usersService.endAllSessions(user.userId);
      await this.audit.record({
        action: 'logout',
        area: 'auth',
        user: { id: user.userId, name: user.name, email: user.email },
        ip: req.ip,
      });
    }
  }

  @Auth()
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return {
      id: user.userId,
      name: user.name,
      email: user.email,
      permissions: user.permissions,
      two_factor: await this.twoFactor.status(
        await this.userOrFail(user.userId),
      ),
    };
  }

  // Troca da própria senha, para qualquer usuário logado.
  @Auth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Put('password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const sessionVersion = await this.usersService.changeOwnPassword(
      user.userId,
      dto.current_password,
      dto.new_password,
    );
    // A troca encerra as sessões nos outros aparelhos; esta continua com um
    // cookie novo, já com a versão nova.
    const session = this.authService.refresh({ ...user, sessionVersion });
    setSessionCookie(res, session.token, session.tokenMinutes);
  }
}
