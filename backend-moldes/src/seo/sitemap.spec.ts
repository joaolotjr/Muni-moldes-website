import { buildRobots, buildSitemap, englishPath } from './sitemap';

describe('sitemap', () => {
  it('traduz o primeiro trecho do endereço para o inglês', () => {
    expect(englishPath('/')).toBe('/en');
    expect(englishPath('/catalogo')).toBe('/en/catalog');
    expect(englishPath('/molde/bombom-coracao')).toBe(
      '/en/mold/bombom-coracao',
    );
    expect(englishPath('/noticias/nova-linha')).toBe('/en/news/nova-linha');
  });

  it('cada página entra em português e em inglês, apontando uma para a outra', () => {
    const xml = buildSitemap('https://www.munimoldes.com.br/', [
      { path: '/' },
      {
        path: '/molde/bombom-coracao',
        lastmod: new Date('2026-11-20T10:00:00Z'),
      },
    ]);
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml.match(/<url>/g)).toHaveLength(4);
    expect(xml).toContain('<loc>https://www.munimoldes.com.br/</loc>');
    expect(xml).toContain('<loc>https://www.munimoldes.com.br/en</loc>');
    expect(xml).toContain(
      '<loc>https://www.munimoldes.com.br/en/mold/bombom-coracao</loc>',
    );
    expect(xml).toContain('<lastmod>2026-11-20</lastmod>');
    expect(xml).toContain(
      'hreflang="en-US" href="https://www.munimoldes.com.br/en/mold/bombom-coracao"',
    );
    expect(xml).toContain(
      'hreflang="x-default" href="https://www.munimoldes.com.br/molde/bombom-coracao"',
    );
  });

  it('escapa caracteres especiais do XML', () => {
    const xml = buildSitemap('https://a.com', [{ path: '/molde/a&b' }]);
    expect(xml).toContain('/molde/a&amp;b');
    expect(xml).not.toContain('a&b<');
  });

  it('robots.txt bloqueia painel e lista de orçamento e aponta o sitemap', () => {
    const robots = buildRobots('https://www.munimoldes.com.br');
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /orcamento');
    expect(robots).toContain('Disallow: /en/quote');
    expect(robots).toContain(
      'Sitemap: https://www.munimoldes.com.br/sitemap.xml',
    );
  });
});
