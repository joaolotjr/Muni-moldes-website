import { Controller, Get, Header } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import { NewsService } from '../news/news.service';
import { ProductsService } from '../products/products.service';
import { isProduction } from '../security';
import { buildRobots, buildSitemap, type SitemapPage } from './sitemap';

/** Páginas fixas do site (em português; o inglês é derivado). */
const STATIC_PAGES = ['/', '/catalogo', '/sobre', '/noticias', '/contato'];

/**
 * /sitemap.xml e /robots.txt, gerados a partir do banco a cada pedido (o
 * catálogo é pequeno). Em produção, o proxy da frente repassa esses dois
 * endereços do site para a API (ver docs/PLANO.md, item 2.3).
 */
@SkipThrottle()
@Controller()
export class SeoController {
  private readonly siteUrl: string;

  constructor(
    config: ConfigService,
    private readonly products: ProductsService,
    private readonly news: NewsService,
  ) {
    const url = config.get<string>('SITE_URL')?.trim();
    if (!url && isProduction()) {
      throw new Error(
        'SITE_URL é obrigatório em produção. Ex.: SITE_URL=https://www.munimoldes.com.br',
      );
    }
    this.siteUrl = url || 'http://localhost:3000';
  }

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  async sitemap(): Promise<string> {
    // Só o que está visível no site: produtos ativos e no período, notícias publicadas.
    const [products, posts] = await Promise.all([
      this.products.findAll(undefined, true),
      this.news.findPublished(),
    ]);
    const pages: SitemapPage[] = [
      ...STATIC_PAGES.map((path) => ({ path })),
      ...products.map((p) => ({
        path: `/molde/${p.slug}`,
        lastmod: p.created_at,
      })),
      ...posts.map((n) => ({
        path: `/noticias/${n.slug}`,
        lastmod: n.published_at,
      })),
    ];
    return buildSitemap(this.siteUrl, pages);
  }

  @Get('robots.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=86400')
  robots(): string {
    return buildRobots(this.siteUrl);
  }
}
