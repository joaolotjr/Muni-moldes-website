import { Module } from '@nestjs/common';
import { NewsModule } from '../news/news.module';
import { ProductsModule } from '../products/products.module';
import { SeoController } from './seo.controller';

/** sitemap.xml e robots.txt (Seção 4 do plano: ser encontrado no Google). */
@Module({
  imports: [ProductsModule, NewsModule],
  controllers: [SeoController],
})
export class SeoModule {}
