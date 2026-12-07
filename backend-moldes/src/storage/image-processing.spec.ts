import sharp from 'sharp';
import {
  buildVariants,
  mainKeyOf,
  MAX_IMAGE_SIDE,
  processImage,
  UnreadableImageError,
  variantKey,
} from './image-processing';

// Foto sintética com ruído, para o arquivo não comprimir a quase nada.
const photo = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      noise: { type: 'gaussian', mean: 128, sigma: 40 },
    },
  });

// Processar imagem é pesado em máquinas pequenas; o padrão de 5 s não basta.
jest.setTimeout(30_000);

describe('processImage', () => {
  it('reduz foto grande para caber em 2000 px e converte para WebP', async () => {
    const original = await photo(2800, 2100).jpeg({ quality: 95 }).toBuffer();

    const result = await processImage(original);
    const meta = await sharp(result.buffer).metadata();

    expect(meta.format).toBe('webp');
    expect([result.width, result.height]).toEqual([MAX_IMAGE_SIDE, 1500]);
    expect(result.buffer.length).toBeLessThan(original.length);
  });

  it('aceita um tamanho máximo menor, para logos', async () => {
    const original = await photo(1200, 500).png().toBuffer();

    const result = await processImage(original, 600);

    expect([result.width, result.height]).toEqual([600, 250]);
  });

  it('preserva a transparência', async () => {
    const original = await sharp({
      create: {
        width: 400,
        height: 200,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();

    const result = await processImage(original, 600);

    expect((await sharp(result.buffer).metadata()).hasAlpha).toBe(true);
  });

  it('não amplia foto que já é pequena', async () => {
    const original = await photo(800, 600).png().toBuffer();

    const result = await processImage(original);

    expect([result.width, result.height]).toEqual([800, 600]);
  });

  it('gira a foto conforme a orientação gravada pela câmera', async () => {
    // Orientação 6: a câmera gravou deitada uma foto tirada em pé.
    const original = await photo(1200, 800)
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();

    const result = await processImage(original);

    expect([result.width, result.height]).toEqual([800, 1200]);
  });

  it('descarta os metadados da foto', async () => {
    const original = await photo(600, 400)
      .withExif({ IFD0: { Copyright: 'dado que não deve ir para o site' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const result = await processImage(original);

    expect((await sharp(result.buffer).metadata()).exif).toBeUndefined();
  });

  it('recusa arquivo que não é imagem', async () => {
    await expect(processImage(Buffer.from('isto não é foto'))).rejects.toThrow(
      UnreadableImageError,
    );
  });

  it('recusa SVG, mesmo sendo um formato que a biblioteca lê', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    );

    await expect(processImage(svg)).rejects.toThrow(UnreadableImageError);
  });
});

describe('versões menores', () => {
  it('deriva o nome da versão a partir do nome da principal', () => {
    const key = '0b9c4f1e-2f6a-4c55-9d1a-3e2f1a0b9c4f.webp';

    expect(variantKey(key, 'sm')).toBe(
      '0b9c4f1e-2f6a-4c55-9d1a-3e2f1a0b9c4f-sm.webp',
    );
    expect(mainKeyOf(variantKey(key, 'md'))).toBe(key);
    // O UUID termina em hexadecimal, então a principal nunca parece versão.
    expect(mainKeyOf(key)).toBeNull();
  });

  it('gera 1000 px e 400 px de uma foto grande', async () => {
    const main = await processImage(await photo(2000, 1500).jpeg().toBuffer());

    const variants = await buildVariants(main);
    const sizes = await Promise.all(
      variants.map(async (v) => {
        const meta = await sharp(v.buffer).metadata();
        return [v.suffix, meta.format, meta.width, meta.height];
      }),
    );

    expect(sizes).toEqual([
      ['md', 'webp', 1000, 750],
      ['sm', 'webp', 400, 300],
    ]);
  });

  it('não gera versão do mesmo tamanho ou maior que a foto', async () => {
    const main = await processImage(await photo(900, 600).png().toBuffer());

    const variants = await buildVariants(main);

    expect(variants.map((v) => v.suffix)).toEqual(['sm']);
  });
});
