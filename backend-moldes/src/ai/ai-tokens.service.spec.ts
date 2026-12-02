import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuthUser } from '../auth/permissions';
import { effectivePermissions } from './ai-permissions';
import { AiTokensService, hashToken } from './ai-tokens.service';
import { CreateAiTokenDto } from './dto/create-ai-token.dto';

const owner: AuthUser = {
  userId: 'u-1',
  name: 'Ana',
  email: 'ana@b.com',
  permissions: ['products', 'news', 'users'],
};

describe('AiTokensService', () => {
  let saved: Record<string, unknown> | null;
  const tokens = {
    count: jest.fn().mockResolvedValue(0),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: Record<string, unknown>) => {
      saved = {
        id: 't-1',
        created_at: new Date(),
        last_used_at: null,
        revoked_at: null,
        ...v,
      };
      return Promise.resolve(saved);
    }),
    findOne: jest.fn(),
    update: jest.fn(),
    find: jest.fn(),
  };
  const users = { findOne: jest.fn() };
  const service = new AiTokensService(tokens as never, users as never);

  beforeEach(() => {
    jest.clearAllMocks();
    saved = null;
  });

  it('cria um token mm_..., mostra uma vez e guarda só o resumo', async () => {
    const result = await service.create(owner, {
      name: 'Claude Code',
      permissions: ['products'],
      days: 30,
    });
    expect(result.token).toMatch(/^mm_[A-Za-z0-9_-]{43}$/);
    expect(saved?.token_hash).toBe(hashToken(result.token));
    expect(JSON.stringify(saved)).not.toContain(result.token);
    expect(result.prefix).toBe(result.token.slice(0, 10));
    expect((saved?.expires_at as Date).getTime()).toBeGreaterThan(
      Date.now() + 29 * 86_400_000,
    );
  });

  it('não libera área que a própria pessoa não tem', async () => {
    await expect(
      service.create(owner, { name: 'x', permissions: ['clients'], days: 30 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('limita a 10 acessos ativos', async () => {
    tokens.count.mockResolvedValueOnce(10);
    await expect(
      service.create(owner, { name: 'x', permissions: ['news'], days: 30 }),
    ).rejects.toThrow('Limite de 10');
  });

  describe('authenticate', () => {
    const valid = {
      id: 't-1',
      user_id: 'u-1',
      name: 'Claude Code',
      permissions: ['products', 'news'],
      expires_at: new Date(Date.now() + 86_400_000),
      revoked_at: null,
      last_used_at: null,
    };
    const user = {
      id: 'u-1',
      name: 'Ana',
      email: 'ana@b.com',
      is_active: true,
      permissions: ['products', 'users'],
    };

    it('token válido: só as áreas que o token pediu e o usuário ainda tem', async () => {
      tokens.findOne.mockResolvedValue(valid);
      users.findOne.mockResolvedValue(user);
      await expect(service.authenticate('mm_abc')).resolves.toMatchObject({
        userId: 'u-1',
        tokenName: 'Claude Code',
        permissions: ['products'],
      });
      expect(tokens.findOne).toHaveBeenCalledWith({
        where: { token_hash: hashToken('mm_abc') },
      });
      expect(tokens.update).toHaveBeenCalledWith('t-1', {
        last_used_at: expect.any(Date),
      });
    });

    it.each([
      ['sem token', undefined, valid, user],
      ['formato errado', 'abc', valid, user],
      ['não existe', 'mm_x', null, user],
      ['revogado', 'mm_x', { ...valid, revoked_at: new Date() }, user],
      [
        'vencido',
        'mm_x',
        { ...valid, expires_at: new Date(Date.now() - 1000) },
        user,
      ],
      ['usuário desativado', 'mm_x', valid, { ...user, is_active: false }],
      [
        'usuário perdeu as áreas',
        'mm_x',
        valid,
        { ...user, permissions: ['users'] },
      ],
    ])('recusa: %s', async (_label, token, row, owner) => {
      tokens.findOne.mockResolvedValue(row);
      users.findOne.mockResolvedValue(owner);
      await expect(service.authenticate(token)).resolves.toBeNull();
    });
  });
});

describe('áreas da IA', () => {
  it('nunca inclui "users", mesmo que o usuário tenha', () => {
    expect(
      effectivePermissions(['users', 'products'], ['users', 'products']),
    ).toEqual(['products']);
  });

  it('o formulário recusa "users" e validade acima de 90 dias', async () => {
    const dto = plainToInstance(CreateAiTokenDto, {
      name: 'x y',
      permissions: ['users'],
      days: 120,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property).sort()).toEqual([
      'days',
      'permissions',
    ]);
  });
});
