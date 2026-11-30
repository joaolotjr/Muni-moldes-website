import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthUser } from '../auth/permissions';
import { StorageService } from '../storage/storage.service';
import { ClientsController } from './clients.controller';
import { translationsProvider } from '../translations/translations.mock';
import { ClientsService } from './clients.service';

describe('ClientsController', () => {
  let controller: ClientsController;
  const service = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    setLogo: jest.fn(),
    removeLogo: jest.fn(),
  };
  const storage = { saveImage: jest.fn() };
  const user = (permissions: AuthUser['permissions']): AuthUser => ({
    userId: 'user-1',
    name: 'Ana',
    email: 'ana@b.com',
    permissions,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClientsController],
      providers: [
        { provide: ClientsService, useValue: service },
        { provide: StorageService, useValue: storage },
        translationsProvider(),
      ],
    }).compile();
    controller = module.get(ClientsController);
  });

  it('lista só os ativos para visitantes e para quem não administra clientes', () => {
    void controller.findAll(undefined);
    void controller.findAll(user(['products']));
    void controller.findAll(user(['clients']));

    expect(service.findAll.mock.calls).toEqual([[true], [true], [false]]);
  });

  it('envia o logo reduzido a 600 px e grava no cadastro', async () => {
    const file = { mimetype: 'image/png' } as Express.Multer.File;
    service.findOne.mockResolvedValue({ id: 'cli-1' });
    storage.saveImage.mockResolvedValue('/uploads/logo.webp');

    await controller.uploadLogo('cli-1', file);

    expect(storage.saveImage).toHaveBeenCalledWith(file, 600);
    expect(service.setLogo).toHaveBeenCalledWith('cli-1', '/uploads/logo.webp');
  });

  it('não guarda o arquivo se o cadastro não existe', async () => {
    service.findOne.mockRejectedValueOnce(new NotFoundException());

    await expect(
      controller.uploadLogo('x', {} as Express.Multer.File),
    ).rejects.toThrow(NotFoundException);
    expect(storage.saveImage).not.toHaveBeenCalled();
  });
});
