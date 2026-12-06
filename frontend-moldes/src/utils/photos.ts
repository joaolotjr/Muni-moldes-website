import { API_URL } from '../services/api';

/**
 * O servidor guarda cada foto em três tamanhos, com nomes derivados do nome da
 * principal: `<uuid>.webp` (até 2000 px), `<uuid>-md.webp` (1000 px) e
 * `<uuid>-sm.webp` (400 px). Se uma versão menor não existir (foto antiga, logo
 * pequeno), o servidor entrega a principal no lugar, então nunca quebra.
 */
const VARIANTS = [
  { suffix: 'sm', width: 400 },
  { suffix: 'md', width: 1000 },
] as const;
const MAIN_WIDTH = 2000;

// Só as fotos enviadas pelo painel têm versões menores.
const UPLOADED = /^\/uploads\/[a-zA-Z0-9-]+\.webp$/;

export type PhotoSize = (typeof VARIANTS)[number]['suffix'];

/** Endereço completo de uma versão da foto: `photoUrl(url, 'sm')`. */
export function photoUrl(url: string, size?: PhotoSize): string {
  if (!size || !UPLOADED.test(url)) return `${API_URL}${url}`;
  return `${API_URL}${url.replace(/\.webp$/, `-${size}.webp`)}`;
}

/** Valor do atributo `srcset`, ou undefined para imagens sem versões menores. */
export function photoSrcSet(url: string): string | undefined {
  if (!UPLOADED.test(url)) return undefined;
  return [
    ...VARIANTS.map((v) => `${photoUrl(url, v.suffix)} ${v.width}w`),
    `${photoUrl(url)} ${MAIN_WIDTH}w`,
  ].join(', ');
}
