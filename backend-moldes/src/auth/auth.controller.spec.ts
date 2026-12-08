import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthUser } from './permissions';
import { JwtService } from '@nestjs/jwt';
import { TwoFactorService } from './two-factor/two-factor.service';

describe('AuthController', () => {
  let controller: AuthController;
  const authService = {
    validateUser: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
  };
  const usersService = {
    changeOwnPassword: jest.fn().mockResolvedValue(4),
    findById: jest.fn(),
    endAllSessions: jest.fn(),
  };
  const twoFactor = {
    needsCode: jest.fn().mockReturnValue(false),
    needsSetup: jest.fn().mockReturnValue(false),
    verifyLogin: jest.fn(),
    status: jest.fn().mockResolvedValue({ recovery_codes_left: 9 }),
    startSetup: jest.fn(),
    confirmSetup: jest.fn(),
  };
  const jwt = new JwtService({ secret: 'segredo-de-teste' });
  const audit = { record: jest.fn() };
  const req = { ip: '10.0.0.7' } as Request;
  const res = { cookie: jest.fn(), clearCookie: jest.fn() };
  const response = res as unknown as Response;
  const current: AuthUser = {
    userId: 'user-1',
    name: 'Ana',
    email: 'ana@b.com',
    permissions: ['news'],
  };
  const session = {
    token: 'token-secreto',
    tokenMinutes: 6,
    body: { idle_minutes: 5, user: { id: 'user-1' } },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    twoFactor.needsCode.mockReturnValue(false);
    twoFactor.needsSetup.mockReturnValue(false);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: UsersService, useValue: usersService },
        { provide: AuditService, useValue: audit },
        { provide: TwoFactorService, useValue: twoFactor },
        { provide: JwtService, useValue: jwt },
      ],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthController);
  });

  describe('login', () => {
    const user = { id: 'user-1', name: 'Ana', email: 'ana@b.com' };

    it('põe o token em cookie HttpOnly e não o devolve no corpo', async () => {
      authService.validateUser.mockResolvedValue(user);
      authService.login.mockReturnValue(session);

      const body = await controller.login(
        { email: 'ana@b.com', password: 'segredo123' },
        req,
        response,
      );

      expect(body).toEqual(session.body);
      expect(JSON.stringify(body)).not.toContain('token-secreto');
      expect(res.cookie).toHaveBeenCalledWith(
        'mm_session',
        'token-secreto',
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'strict',
          maxAge: 6 * 60_000,
        }),
      );
    });

    it('registra o login com usuário e IP', async () => {
      authService.validateUser.mockResolvedValue(user);
      authService.login.mockReturnValue(session);

      await controller.login(
        { email: 'ana@b.com', password: 'segredo123' },
        req,
        response,
      );

      expect(audit.record).toHaveBeenCalledWith({
        action: 'login',
        area: 'auth',
        user,
        ip: '10.0.0.7',
      });
    });

    it('responde 401, não cria cookie e registra a tentativa que falhou', async () => {
      authService.validateUser.mockResolvedValue(null);

      await expect(
        controller.login(
          { email: 'ana@b.com', password: 'errada' },
          req,
          response,
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(res.cookie).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith({
        action: 'login_failed',
        area: 'auth',
        user: { email: 'ana@b.com' },
        ip: '10.0.0.7',
      });
    });
  });

  it('refresh renova o cookie de quem está logado', () => {
    authService.refresh.mockReturnValue(session);

    expect(controller.refresh(current, response)).toEqual(session.body);
    expect(authService.refresh).toHaveBeenCalledWith(current);
    expect(res.cookie).toHaveBeenCalledWith(
      'mm_session',
      'token-secreto',
      expect.objectContaining({ httpOnly: true }),
    );
  });

  describe('logout', () => {
    it('botão Sair: apaga o cookie, encerra as sessões em todos os aparelhos e registra', async () => {
      await controller.logout(current, req, response, '1');

      expect(usersService.endAllSessions).toHaveBeenCalledWith('user-1');

      expect(res.clearCookie).toHaveBeenCalledWith(
        'mm_session',
        expect.objectContaining({ httpOnly: true }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'logout', area: 'auth' }),
      );
    });

    it('saída por inatividade: só apaga o cookie deste navegador', async () => {
      await controller.logout(current, req, response);

      expect(res.clearCookie).toHaveBeenCalled();
      expect(usersService.endAllSessions).not.toHaveBeenCalled();
    });

    it('apaga o cookie mesmo com a sessão já vencida', async () => {
      await controller.logout(undefined, req, response, '1');

      expect(res.clearCookie).toHaveBeenCalled();
      expect(usersService.endAllSessions).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  it('me devolve os dados de quem está logado, com a situação do 2FA', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      permissions: ['news'],
      totp_enabled_at: null,
    });
    twoFactor.status.mockResolvedValueOnce({
      enabled: false,
      required: false,
      available: true,
      recovery_codes_left: 0,
    });
    await expect(controller.me(current)).resolves.toEqual({
      id: 'user-1',
      name: 'Ana',
      email: 'ana@b.com',
      permissions: ['news'],
      two_factor: {
        enabled: false,
        required: false,
        available: true,
        recovery_codes_left: 0,
      },
    });
  });

  it('changePassword troca a senha e mantém esta sessão com um cookie novo', async () => {
    authService.refresh.mockReturnValue(session);
    await controller.changePassword(
      current,
      { current_password: 'atual1234', new_password: 'novasenha1' },
      response,
    );

    // As outras sessões caem (versão nova); esta recebe um token já com ela.
    expect(authService.refresh).toHaveBeenCalledWith({
      ...current,
      sessionVersion: 4,
    });
    expect(res.cookie).toHaveBeenCalledWith(
      'mm_session',
      session.token,
      expect.objectContaining({ httpOnly: true }),
    );

    expect(usersService.changeOwnPassword).toHaveBeenCalledWith(
      'user-1',
      'atual1234',
      'novasenha1',
    );
  });

  describe('login com verificação em duas etapas', () => {
    const user = {
      id: 'user-1',
      name: 'Ana',
      email: 'ana@b.com',
      permissions: ['users'],
      is_active: true,
    };
    const cookieNamed = (name: string) =>
      res.cookie.mock.calls.find(([cookie]) => cookie === name);
    const withPending = (purpose: string, sub = 'user-1') =>
      ({
        ip: '10.0.0.7',
        headers: { cookie: `mm_2fa=${jwt.sign({ sub, purpose })}` },
      }) as unknown as Request;

    it('com 2FA ativo, a senha certa não abre sessão: pede o código', async () => {
      authService.validateUser.mockResolvedValue(user);
      twoFactor.needsCode.mockReturnValue(true);
      const body = await controller.login(
        { email: 'ana@b.com', password: 'segredo123' },
        req,
        response,
      );
      expect(body).toEqual({ two_factor: 'verify' });
      expect(cookieNamed('mm_session')).toBeUndefined();
      expect(cookieNamed('mm_2fa')?.[2]).toMatchObject({
        httpOnly: true,
        path: '/auth/login',
        maxAge: 5 * 60_000,
      });
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('administrador sem 2FA vai para a configuração, sem sessão', async () => {
      authService.validateUser.mockResolvedValue(user);
      twoFactor.needsSetup.mockReturnValue(true);
      const body = await controller.login(
        { email: 'ana@b.com', password: 'segredo123' },
        req,
        response,
      );
      expect(body).toEqual({ two_factor: 'setup' });
      expect(cookieNamed('mm_session')).toBeUndefined();
    });

    it('código certo abre a sessão e apaga o cookie pendente', async () => {
      usersService.findById.mockResolvedValue(user);
      twoFactor.verifyLogin.mockResolvedValue('totp');
      authService.login.mockReturnValue(session);
      const body = await controller.loginTwoFactor(
        { code: '123456' },
        withPending('verify'),
        response,
      );
      expect(body).toEqual(session.body);
      expect(cookieNamed('mm_session')).toBeDefined();
      expect(res.clearCookie).toHaveBeenCalledWith(
        'mm_2fa',
        expect.objectContaining({ path: '/auth/login' }),
      );
    });

    it('código errado: 401 e registro da tentativa', async () => {
      usersService.findById.mockResolvedValue(user);
      twoFactor.verifyLogin.mockResolvedValue(null);
      await expect(
        controller.loginTwoFactor(
          { code: '000000' },
          withPending('verify'),
          response,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'login_2fa_failed' }),
      );
      expect(cookieNamed('mm_session')).toBeUndefined();
    });

    it('código de recuperação: entra, registra e informa quantos sobram', async () => {
      usersService.findById.mockResolvedValue(user);
      twoFactor.verifyLogin.mockResolvedValue('recovery');
      authService.login.mockReturnValue(session);
      const body = await controller.loginTwoFactor(
        { code: 'ABCD-EFGH' },
        withPending('verify'),
        response,
      );
      expect(body).toMatchObject({ recovery_codes_left: 9 });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'recovery_code_used' }),
      );
    });

    it('sem cookie pendente, ou com o de outra finalidade, manda entrar de novo', async () => {
      await expect(
        controller.loginTwoFactor({ code: '123456' }, req, response),
      ).rejects.toThrow('O tempo para concluir o login acabou');
      await expect(
        controller.loginTwoFactor(
          { code: '123456' },
          withPending('setup'),
          response,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(twoFactor.verifyLogin).not.toHaveBeenCalled();
    });

    it('cookie pendente vencido não vale', async () => {
      const expired = jwt.sign(
        { sub: 'user-1', purpose: 'verify' },
        { expiresIn: '-1s' },
      );
      const old = {
        ip: '1',
        headers: { cookie: `mm_2fa=${expired}` },
      } as unknown as Request;
      await expect(
        controller.loginTwoFactor({ code: '123456' }, old, response),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('configuração no login: confirma, abre a sessão e devolve os códigos de recuperação', async () => {
      usersService.findById.mockResolvedValue(user);
      twoFactor.confirmSetup.mockResolvedValue(['AAAA-BBBB']);
      authService.login.mockReturnValue(session);
      const body = await controller.loginSetupConfirm(
        { code: '123456' },
        withPending('setup'),
        response,
      );
      expect(body).toEqual({ ...session.body, recovery_codes: ['AAAA-BBBB'] });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'two_factor_enabled' }),
      );
    });
  });
});
