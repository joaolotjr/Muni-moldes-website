import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SiteSettings } from './entities/site-settings.entity';
import { translationsProvider } from '../translations/translations.mock';
import { SettingsService } from './settings.service';
import { StorageService } from '../storage/storage.service';

describe('SettingsService', () => {
  let service: SettingsService;
  const repository = { findOne: jest.fn(), save: jest.fn() };
  const storage = { removeByUrl: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        { provide: getRepositoryToken(SiteSettings), useValue: repository },
        translationsProvider(),
        { provide: StorageService, useValue: storage },
      ],
    }).compile();

    service = module.get(SettingsService);
  });

  describe('get', () => {
    it('devolve objeto vazio enquanto nada foi salvo', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.get()).resolves.toEqual({});
    });

    it('devolve o que foi salvo', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { email: 'a@b.com' },
      });

      await expect(service.get()).resolves.toEqual({ email: 'a@b.com' });
      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('update', () => {
    it('cria a linha única na primeira vez', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.update({ email: 'a@b.com' })).resolves.toEqual({
        email: 'a@b.com',
      });
      expect(repository.save).toHaveBeenCalledWith({
        id: 1,
        data: { email: 'a@b.com' },
      });
    });

    it('altera só os campos enviados e mantém os outros', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { email: 'a@b.com', businessHours: '9h às 18h' },
      });

      const data = await service.update({
        email: 'novo@b.com',
        address: 'Rua A, 1',
      });

      expect(data).toEqual({
        email: 'novo@b.com',
        businessHours: '9h às 18h',
        address: 'Rua A, 1',
      });
    });

    it('aceita campo vazio, que esconde a informação no site', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { instagramHandle: '@muni' },
      });

      await expect(service.update({ instagramHandle: '' })).resolves.toEqual({
        instagramHandle: '',
      });
    });

    it('ignora campos não enviados (undefined)', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { email: 'a@b.com' },
      });

      await expect(service.update({ email: undefined })).resolves.toEqual({
        email: 'a@b.com',
      });
    });
  });

  describe('foto da página Sobre nós', () => {
    it('troca a foto, mantém os textos e apaga a anterior', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { heroTitle: 'Moldes', aboutImageUrl: '/uploads/antiga.webp' },
      });
      await expect(
        service.setAboutImage('/uploads/nova.webp'),
      ).resolves.toEqual({
        heroTitle: 'Moldes',
        aboutImageUrl: '/uploads/nova.webp',
      });
      expect(repository.save).toHaveBeenCalledWith({
        id: 1,
        data: { heroTitle: 'Moldes', aboutImageUrl: '/uploads/nova.webp' },
      });
      expect(storage.removeByUrl).toHaveBeenCalledWith('/uploads/antiga.webp');
    });

    it('remover tira o campo e apaga o arquivo', async () => {
      repository.findOne.mockResolvedValue({
        id: 1,
        data: { heroTitle: 'Moldes', aboutImageUrl: '/uploads/antiga.webp' },
      });
      await expect(service.removeAboutImage()).resolves.toEqual({
        heroTitle: 'Moldes',
      });
      expect(storage.removeByUrl).toHaveBeenCalledWith('/uploads/antiga.webp');
    });
  });
});
