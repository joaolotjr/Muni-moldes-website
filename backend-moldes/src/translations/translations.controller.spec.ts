import { ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../auth/permissions';
import { TranslationsController } from './translations.controller';
import type { TranslationsService } from './translations.service';

const user = (permissions: AuthUser['permissions']): AuthUser => ({
  userId: 'u1',
  name: 'Ana',
  email: 'ana@example.com',
  permissions,
});

describe('TranslationsController', () => {
  const service = {
    list: jest.fn().mockResolvedValue([]),
    counts: jest.fn().mockResolvedValue({}),
    usage: jest.fn().mockResolvedValue({ enabled: true, usage: null }),
    findOne: jest.fn(),
    review: jest.fn().mockResolvedValue({}),
    retranslate: jest.fn().mockResolvedValue({}),
  };
  const controller = new TranslationsController(
    service as unknown as TranslationsService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lista só os tipos das áreas da pessoa', async () => {
    await controller.list(user(['products', 'news']), {});
    expect(service.list).toHaveBeenCalledWith({
      types: ['product', 'news'],
      status: undefined,
    });
  });

  it('filtro por tipo não libera área sem permissão', async () => {
    await controller.list(user(['products']), { type: 'news' });
    expect(service.list).toHaveBeenCalledWith({
      types: [],
      status: undefined,
      entityId: undefined,
    });
  });

  it('resumo junta contagem e consumo', async () => {
    expect(await controller.summary(user(['settings']))).toEqual({
      counts: {},
      enabled: true,
      usage: null,
    });
    expect(service.counts).toHaveBeenCalledWith(['settings']);
  });

  it('revisa com o nome de quem aprovou', async () => {
    service.findOne.mockResolvedValue({ entity_type: 'product' });
    await controller.review(user(['products']), 'id1', { text: 'Mold' });
    expect(service.review).toHaveBeenCalledWith('id1', 'Mold', 'Ana');
  });

  it('recusa revisar tradução de área sem permissão', async () => {
    service.findOne.mockResolvedValue({ entity_type: 'news' });
    await expect(
      controller.review(user(['products']), 'id1', {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      controller.retranslate(user(['products']), 'id1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.review).not.toHaveBeenCalled();
    expect(service.retranslate).not.toHaveBeenCalled();
  });
});
