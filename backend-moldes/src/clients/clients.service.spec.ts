import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StorageService } from '../storage/storage.service';
import { ClientsService } from './clients.service';
import { translationsProvider } from '../translations/translations.mock';
import { Client } from './entities/client.entity';

describe('ClientsService', () => {
  let service: ClientsService;
  const queryBuilder = {
    select: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };
  const manager = { update: jest.fn() };
  const repository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data) => ({ ...data })),
    merge: jest.fn((target, source) => Object.assign(target, source)),
    save: jest.fn((client) => Promise.resolve({ id: 'cli-1', ...client })),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
    manager: {
      transaction: jest.fn((work: (m: typeof manager) => Promise<void>) =>
        work(manager),
      ),
    },
  };
  const storage = { removeByUrl: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientsService,
        { provide: getRepositoryToken(Client), useValue: repository },
        { provide: StorageService, useValue: storage },
        translationsProvider(),
      ],
    }).compile();
    service = module.get(ClientsService);
  });

  describe('findAll', () => {
    it('no site lista só os ativos, na ordem definida', async () => {
      await service.findAll(true);

      expect(repository.find).toHaveBeenCalledWith({
        where: { is_active: true },
        order: { sort_order: 'ASC', name: 'ASC' },
      });
    });

    it('no painel lista todos', async () => {
      await service.findAll(false);

      expect(repository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });
  });

  it('create coloca o novo cadastro no fim da ordem', async () => {
    queryBuilder.getRawOne.mockResolvedValue({ max: 2 });

    const saved = await service.create({ name: 'Doceria', type: 'partner' });

    expect(saved).toMatchObject({
      name: 'Doceria',
      type: 'partner',
      sort_order: 3,
    });
  });

  it('o primeiro cadastro fica na posição 0', async () => {
    queryBuilder.getRawOne.mockResolvedValue({ max: null });

    await service.create({ name: 'Doceria' });

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sort_order: 0 }),
    );
  });

  it('update altera só o que foi enviado', async () => {
    repository.findOne.mockResolvedValue({
      id: 'cli-1',
      name: 'Antigo',
      city: 'BH',
    });

    const saved = await service.update('cli-1', { name: 'Novo' });

    expect(saved).toMatchObject({ name: 'Novo', city: 'BH' });
  });

  it('responde 404 para cadastro inexistente', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(service.update('x', { name: 'y' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('remove apaga o cadastro e o logo', async () => {
    const client = { id: 'cli-1', logo_url: '/uploads/logo.webp' };
    repository.findOne.mockResolvedValue(client);

    await service.remove('cli-1');

    expect(repository.remove).toHaveBeenCalledWith(client);
    expect(storage.removeByUrl).toHaveBeenCalledWith('/uploads/logo.webp');
  });

  describe('logo', () => {
    it('troca o logo e apaga o anterior', async () => {
      repository.findOne.mockResolvedValue({
        id: 'cli-1',
        logo_url: '/uploads/velho.webp',
      });

      const saved = await service.setLogo('cli-1', '/uploads/novo.webp');

      expect(saved.logo_url).toBe('/uploads/novo.webp');
      expect(storage.removeByUrl).toHaveBeenCalledWith('/uploads/velho.webp');
    });

    it('remover o logo limpa o campo e apaga o arquivo', async () => {
      repository.findOne.mockResolvedValue({
        id: 'cli-1',
        logo_url: '/uploads/velho.webp',
      });

      const saved = await service.removeLogo('cli-1');

      expect(saved.logo_url).toBeNull();
      expect(storage.removeByUrl).toHaveBeenCalledWith('/uploads/velho.webp');
    });
  });

  describe('reorder', () => {
    beforeEach(() => {
      repository.find.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    });

    it('grava a posição recebida', async () => {
      await service.reorder(['b', 'a']);

      expect(manager.update.mock.calls).toEqual([
        [Client, { id: 'b' }, { sort_order: 0 }],
        [Client, { id: 'a' }, { sort_order: 1 }],
      ]);
    });

    it.each([[['a']], [['a', 'x']], [['a', 'b', 'c']]])(
      'recusa lista que não tem exatamente todos: %j',
      async (ids) => {
        await expect(service.reorder(ids)).rejects.toThrow(BadRequestException);
        expect(manager.update).not.toHaveBeenCalled();
      },
    );
  });
});
