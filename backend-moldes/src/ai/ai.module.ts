import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule } from '../clients/clients.module';
import { CollectionsModule } from '../collections/collections.module';
import { NewsModule } from '../news/news.module';
import { ProductsModule } from '../products/products.module';
import { SettingsModule } from '../settings/settings.module';
import { User } from '../users/entities/user.entity';
import { AiTokensController } from './ai-tokens.controller';
import { AiTokensService } from './ai-tokens.service';
import { AiAccessToken } from './entities/ai-token.entity';
import { McpController } from './mcp/mcp.controller';

/**
 * Painel pela IA (item 9.2 do plano): tokens de acesso pessoais e o servidor
 * MCP em /mcp. Importa os módulos de conteúdo para usar os mesmos serviços do
 * painel (o TranslationsModule é global e não precisa ser importado).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([AiAccessToken, User]),
    ProductsModule,
    CollectionsModule,
    NewsModule,
    SettingsModule,
    ClientsModule,
  ],
  controllers: [AiTokensController, McpController],
  providers: [AiTokensService],
  exports: [AiTokensService],
})
export class AiModule {}
