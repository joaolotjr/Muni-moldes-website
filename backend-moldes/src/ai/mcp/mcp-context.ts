import { ClientsService } from '../../clients/clients.service';
import { CollectionsService } from '../../collections/collections.service';
import { NewsService } from '../../news/news.service';
import { ProductsService } from '../../products/products.service';
import { SettingsService } from '../../settings/settings.service';
import { TranslationsService } from '../../translations/translations.service';
import type { AiPermission } from '../ai-permissions';
import type { AiIdentity } from '../ai-tokens.service';

/**
 * Os serviços do site que as ferramentas MCP usam. São os MESMOS que o painel
 * usa: uma ferramenta "criar produto" passa pelas mesmas validações, regras e
 * tradução automática que o botão "Salvar" do painel. A IA nunca fala direto
 * com o banco.
 */
export interface McpServices {
  products: ProductsService;
  collections: CollectionsService;
  news: NewsService;
  settings: SettingsService;
  clients: ClientsService;
  translations: TranslationsService;
}

/**
 * Tudo o que uma ferramenta precisa saber durante uma chamada: quem está
 * chamando (identidade do token, com as áreas liberadas) e os serviços.
 */
export interface McpContext {
  identity: AiIdentity;
  services: McpServices;
}

/** Nome das áreas como aparecem no painel, para mensagens e orientações. */
export const AREA_LABELS: Record<AiPermission, string> = {
  products: 'Produtos',
  collections: 'Categorias',
  news: 'Notícias',
  settings: 'Configurações (textos do site)',
  clients: 'Clientes e parceiros',
};
