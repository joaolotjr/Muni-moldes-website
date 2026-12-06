import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';
import {
  buildVariants,
  IMAGE_VARIANTS,
  mainKeyOf,
  variantKey,
} from '../storage/image-processing';
import { StorageService } from '../storage/storage.service';
import sharp from 'sharp';

/**
 * Gera as versões menores (-md e -sm) das fotos enviadas antes de elas
 * existirem. Pode rodar mais de uma vez: pula as fotos que já têm todas as
 * versões. Não mexe no banco nem na foto principal.
 *
 *   npm run images:variants
 */

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

export async function generateMissingVariants(
  storage: StorageService,
  log: (line: string) => void = console.log,
): Promise<{ created: number; photos: number }> {
  const keys = await storage.listKeys();
  const existing = new Set(keys);
  const mains = keys.filter((k) => k.endsWith('.webp') && !mainKeyOf(k));
  let created = 0;
  let photos = 0;

  for (const key of mains) {
    const missing = IMAGE_VARIANTS.filter(
      (v) => !existing.has(variantKey(key, v.suffix)),
    ).map((v) => v.suffix);
    if (missing.length === 0) continue;

    const buffer = await readAll((await storage.get(key)).stream);
    const { width = 0, height = 0 } = await sharp(buffer).metadata();
    const variants = (await buildVariants({ buffer, width, height })).filter(
      (v) => missing.includes(v.suffix),
    );
    for (const v of variants) {
      await storage.save(variantKey(key, v.suffix), v.buffer, 'image/webp');
    }
    if (variants.length > 0) photos++;
    created += variants.length;
    log(
      `${key}: ${variants.length ? variants.map((v) => v.suffix).join(', ') : 'já é pequena, nada a gerar'}`,
    );
  }
  return { created, photos };
}

if (require.main === module) {
  const storage = new StorageService(new ConfigService());
  generateMissingVariants(storage)
    .then(({ created, photos }) =>
      console.log(`Pronto: ${created} versões novas em ${photos} fotos.`),
    )
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
