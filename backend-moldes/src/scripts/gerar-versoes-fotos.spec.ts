import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import sharp from 'sharp';
import { StorageService } from '../storage/storage.service';
import { generateMissingVariants } from './gerar-versoes-fotos';

jest.setTimeout(30_000);

describe('gerar versões das fotos antigas', () => {
  let dir: string;
  let storage: StorageService;
  const webp = (width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: '#a65' } })
      .webp()
      .toBuffer();

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'muni-variants-'));
    jest.spyOn(process, 'cwd').mockReturnValue(dir);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    storage = new StorageService(new ConfigService({}));
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it('gera só o que falta e pode rodar de novo sem refazer', async () => {
    await storage.save('antiga.webp', await webp(2000, 1500), 'image/webp');
    await storage.save('logo.webp', await webp(600, 200), 'image/webp');
    await storage.save('nova.webp', await webp(2000, 1500), 'image/webp');
    await storage.save('nova-md.webp', await webp(1000, 750), 'image/webp');
    await storage.save('nova-sm.webp', await webp(400, 300), 'image/webp');
    const quiet = () => undefined;

    const first = await generateMissingVariants(storage, quiet);

    expect(first).toEqual({ created: 3, photos: 2 });
    const keys = await storage.listKeys();
    expect(keys).toEqual(
      expect.arrayContaining([
        'antiga-md.webp',
        'antiga-sm.webp',
        'logo-sm.webp',
      ]),
    );
    expect(keys).not.toContain('logo-md.webp');
    const sm = await sharp(join(dir, 'uploads', 'antiga-sm.webp')).metadata();
    expect([sm.width, sm.height]).toEqual([400, 300]);

    await expect(generateMissingVariants(storage, quiet)).resolves.toEqual({
      created: 0,
      photos: 0,
    });
  });
});
