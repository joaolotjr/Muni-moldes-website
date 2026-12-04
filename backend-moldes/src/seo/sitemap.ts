/**
 * sitemap.xml e robots.txt (item 4.3 do plano). Funções puras: recebem o
 * endereço do site e a lista de páginas e devolvem o texto. Os endereços em
 * inglês seguem i18n/paths.ts do frontend (/catalogo ↔ /en/catalog).
 */

/** Primeiro trecho do endereço: português → inglês (igual a SEGMENTS no frontend). */
const SEGMENTS: Record<string, string> = {
  catalogo: 'catalog',
  molde: 'mold',
  sobre: 'about',
  noticias: 'news',
  contato: 'contact',
  orcamento: 'quote',
};

export function englishPath(ptPath: string): string {
  const parts = ptPath.split('/').filter(Boolean);
  if (parts.length && SEGMENTS[parts[0]]) parts[0] = SEGMENTS[parts[0]];
  return `/en${parts.length ? `/${parts.join('/')}` : ''}`;
}

export interface SitemapPage {
  /** Endereço em português, ex.: /molde/bombom-coracao. */
  path: string;
  /** Última alteração conhecida. */
  lastmod?: Date | null;
}

const escapeXml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Cada página entra duas vezes (português e inglês), e cada entrada aponta
 * para as duas versões com xhtml:link hreflang, como o Google recomenda.
 */
export function buildSitemap(siteUrl: string, pages: SitemapPage[]): string {
  const base = siteUrl.replace(/\/$/, '');
  const entries: string[] = [];
  for (const page of pages) {
    const pt = base + (page.path === '/' ? '/' : page.path);
    const en = base + englishPath(page.path);
    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="pt-BR" href="${escapeXml(pt)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="en-US" href="${escapeXml(en)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(pt)}"/>`,
    ].join('\n');
    const lastmod = page.lastmod
      ? `\n    <lastmod>${page.lastmod.toISOString().slice(0, 10)}</lastmod>`
      : '';
    for (const loc of [pt, en]) {
      entries.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod}\n${alternates}\n  </url>`,
      );
    }
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/** Libera o site; bloqueia o painel e a lista de orçamento de cada visitante. */
export function buildRobots(siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /orcamento',
    'Disallow: /en/quote',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}
