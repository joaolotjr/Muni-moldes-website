/**
 * Endereços do site nas duas línguas. O português fica na raiz e o inglês
 * ganha o prefixo /en, com o primeiro trecho traduzido (/catalogo ↔ /en/catalog).
 * O endereço do produto e da notícia (slug) e os filtros (?colecao=) são iguais
 * nas duas línguas.
 */
export type Lang = 'pt' | 'en';
export const LANGS: Lang[] = ['pt', 'en'];
export const EN_PREFIX = '/en';

/** Primeiro trecho do endereço: português → inglês. */
export const SEGMENTS: Record<string, string> = {
  catalogo: 'catalog',
  molde: 'mold',
  sobre: 'about',
  noticias: 'news',
  contato: 'contact',
  orcamento: 'quote',
};
const SEGMENTS_EN = Object.fromEntries(Object.entries(SEGMENTS).map(([pt, en]) => [en, pt]));

export function langFromPath(pathname: string): Lang {
  return pathname === EN_PREFIX || pathname.startsWith(`${EN_PREFIX}/`) ? 'en' : 'pt';
}

/** Separa caminho de "?busca#âncora". */
function split(path: string): [string, string] {
  const index = path.search(/[?#]/);
  return index === -1 ? [path, ''] : [path.slice(0, index), path.slice(index)];
}

/** Converte um endereço em português ("/catalogo?colecao=x") para a língua pedida. */
export function localizePath(ptPath: string, lang: Lang): string {
  if (lang === 'pt') return ptPath;
  const [path, rest] = split(ptPath);
  const parts = path.split('/').filter(Boolean);
  if (parts.length && SEGMENTS[parts[0]]) parts[0] = SEGMENTS[parts[0]];
  return `${EN_PREFIX}${parts.length ? `/${parts.join('/')}` : ''}${rest}`;
}

/** O mesmo endereço na outra língua. Fora do site público (painel), devolve o próprio. */
export function switchLangPath(pathWithSearch: string, to: Lang): string {
  const [path, rest] = split(pathWithSearch);
  const from = langFromPath(path);
  if (from === to) return pathWithSearch;
  if (path.startsWith('/admin')) return pathWithSearch;
  if (to === 'en') return localizePath(pathWithSearch, 'en');
  const parts = path.slice(EN_PREFIX.length).split('/').filter(Boolean);
  if (parts.length && SEGMENTS_EN[parts[0]]) parts[0] = SEGMENTS_EN[parts[0]];
  return `/${parts.join('/')}${rest}`;
}

/** É uma página do site público (onde a troca de língua faz sentido)? */
export function isPublicPath(pathname: string): boolean {
  return !pathname.startsWith('/admin');
}
