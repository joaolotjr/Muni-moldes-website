import sharp from 'sharp';

/** Maior lado da foto guardada, em pixels. Suficiente para tela cheia e zoom. */
export const MAX_IMAGE_SIDE = 2000;
const WEBP_QUALITY = 82;

/**
 * Versões menores guardadas junto com cada foto, para o celular não baixar a
 * foto de 2000 px num cartão de 300 px. O nome deriva do nome da principal:
 * `<uuid>.webp` -> `<uuid>-md.webp` e `<uuid>-sm.webp`. O banco continua
 * guardando só o endereço da principal.
 */
export const IMAGE_VARIANTS = [
  { suffix: 'md', side: 1000 },
  { suffix: 'sm', side: 400 },
] as const;

export type ImageVariantSuffix = (typeof IMAGE_VARIANTS)[number]['suffix'];

const VARIANT_KEY = /^(.+)-(sm|md)(\.[a-z0-9]+)$/i;

/** `abc.webp` + `sm` -> `abc-sm.webp`. */
export function variantKey(key: string, suffix: ImageVariantSuffix): string {
  const dot = key.lastIndexOf('.');
  return `${key.slice(0, dot)}-${suffix}${key.slice(dot)}`;
}

/** `abc-sm.webp` -> `abc.webp`; devolve null se não for nome de versão menor. */
export function mainKeyOf(key: string): string | null {
  const match = VARIANT_KEY.exec(key);
  return match ? match[1] + match[3] : null;
}

// Formatos que o sharp identifica e que aceitamos como foto. SVG fica de fora.
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'heif']);

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
}

export interface ImageVariantFile {
  suffix: ImageVariantSuffix;
  buffer: Buffer;
}

/** Lançado quando o arquivo não é uma imagem que conseguimos ler. */
export class UnreadableImageError extends Error {}

/**
 * Prepara a foto para o site: gira conforme a orientação gravada pela câmera,
 * reduz para no máximo 2000 px no maior lado, converte para WebP e descarta os
 * metadados (inclusive a localização que o celular grava na foto).
 *
 * O tipo é conferido pelo conteúdo do arquivo, não pelo nome nem pelo que o
 * navegador declarou.
 */
export async function processImage(
  input: Buffer,
  maxSide: number = MAX_IMAGE_SIDE,
): Promise<ProcessedImage> {
  try {
    const image = sharp(input, { failOn: 'error' });
    const { format } = await image.metadata();
    if (!format || !ACCEPTED_FORMATS.has(format)) {
      throw new UnreadableImageError(`formato não aceito: ${format}`);
    }

    const { data, info } = await image
      .rotate()
      .resize({
        width: maxSide,
        height: maxSide,
        fit: 'inside',
        withoutEnlargement: true,
      })
      // O WebP mantém a transparência (logos em PNG com fundo transparente).
      .webp({ quality: WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true });

    return { buffer: data, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof UnreadableImageError) throw error;
    throw new UnreadableImageError(
      error instanceof Error ? error.message : String(error),
    );
  }
}

/**
 * Gera as versões menores a partir da foto já processada (girada, sem
 * metadados). Só gera as que ficam de fato menores que a principal: um logo de
 * 600 px não ganha versão "md" de 1000 px. Quando a versão não existe, o
 * endereço dela entrega a principal (ver uploads.controller.ts).
 */
export async function buildVariants(
  main: ProcessedImage,
): Promise<ImageVariantFile[]> {
  const longest = Math.max(main.width, main.height);
  const wanted = IMAGE_VARIANTS.filter((v) => v.side < longest);
  return Promise.all(
    wanted.map(async ({ suffix, side }) => ({
      suffix,
      buffer: await sharp(main.buffer)
        .resize({ width: side, height: side, fit: 'inside' })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer(),
    })),
  );
}
