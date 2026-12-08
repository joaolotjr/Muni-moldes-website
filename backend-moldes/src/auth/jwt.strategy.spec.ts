import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const usersService = { findById: jest.fn() };
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'segredo' } as unknown as ConfigService,
    usersService as unknown as UsersService,
  );

  it('devolve os dados atuais do usuário, com as permissões do banco', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      name: 'Ana',
      email: 'ana@b.com',
      permissions: ['news'],
      is_active: true,
      session_version: 2,
    });

    await expect(strategy.validate({ sub: 'user-1', v: 2 })).resolves.toEqual({
      userId: 'user-1',
      name: 'Ana',
      email: 'ana@b.com',
      permissions: ['news'],
      sessionVersion: 2,
    });
  });

  it('recusa token de antes de sair ou trocar a senha (versão antiga)', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      is_active: true,
      session_version: 3,
    });

    await expect(strategy.validate({ sub: 'user-1', v: 2 })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('token de antes desta mudança (sem versão) vale enquanto a conta está na versão 0', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      is_active: true,
      session_version: 0,
      permissions: [],
    });
    await expect(strategy.validate({ sub: 'user-1' })).resolves.toBeDefined();

    usersService.findById.mockResolvedValue({
      id: 'user-1',
      is_active: true,
      session_version: 1,
    });
    await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('recusa o token do login pendente (2FA) como sessão', async () => {
    await expect(
      strategy.validate({ sub: 'user-1', purpose: 'verify' }),
    ).rejects.toThrow();
    await expect(
      strategy.validate({ sub: 'user-1', purpose: 'setup' }),
    ).rejects.toThrow();
  });

  it('recusa usuário desativado', async () => {
    usersService.findById.mockResolvedValue({ id: 'user-1', is_active: false });

    await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('recusa usuário que não existe mais', async () => {
    usersService.findById.mockResolvedValue(undefined);

    await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
