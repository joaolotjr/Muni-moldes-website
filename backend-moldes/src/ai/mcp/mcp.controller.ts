import {
  Controller,
  Delete,
  Get,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { AuditService } from '../../audit/audit.service';
import { ClientsService } from '../../clients/clients.service';
import { CollectionsService } from '../../collections/collections.service';
import { NewsService } from '../../news/news.service';
import { ProductsService } from '../../products/products.service';
import { SettingsService } from '../../settings/settings.service';
import { TranslationsService } from '../../translations/translations.service';
import { AiTokensService } from '../ai-tokens.service';
import { buildMcpServer } from './mcp-server';
import type { McpServices } from './mcp-context';

/** Lê o token do cabeçalho "Authorization: Bearer mm_...". */
function bearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
}

/**
 * O endereço /mcp, que os assistentes de IA chamam.
 *
 * Como funciona uma chamada:
 * 1. O assistente manda um POST com uma mensagem JSON-RPC (o "idioma" do MCP),
 *    por exemplo {"method": "tools/list"} ou {"method": "tools/call", ...}.
 * 2. Conferimos o token (AiTokensService.authenticate). Sem token válido: 401.
 * 3. Montamos o servidor MCP com a identidade do token (buildMcpServer).
 * 4. O "transporte" Streamable HTTP do SDK oficial lê a mensagem, entrega ao
 *    servidor e escreve a resposta. Com enableJsonResponse, a resposta é um
 *    JSON simples (sem fluxo de eventos), o suficiente para ferramentas rápidas.
 *
 * Limite próprio: 120 chamadas por minuto por IP, separado do painel.
 */
@Throttle({ default: { limit: 120, ttl: 60_000 } })
@Controller('mcp')
export class McpController {
  private readonly services: McpServices;

  constructor(
    private readonly tokens: AiTokensService,
    products: ProductsService,
    collections: CollectionsService,
    news: NewsService,
    settings: SettingsService,
    clients: ClientsService,
    translations: TranslationsService,
    audit: AuditService,
  ) {
    this.services = {
      products,
      collections,
      news,
      settings,
      clients,
      translations,
      audit,
    };
  }

  @Post()
  async handle(@Req() req: Request, @Res() res: Response) {
    const identity = await this.tokens.authenticate(bearer(req));
    if (!identity) {
      // WWW-Authenticate avisa o cliente MCP de que falta (ou falhou) a autenticação.
      res
        .status(HttpStatus.UNAUTHORIZED)
        .set('WWW-Authenticate', 'Bearer realm="muni-moldes"')
        .json({
          error: 'invalid_token',
          message:
            'Token ausente, inválido, vencido ou revogado. Crie um em Painel > Minha conta > Acesso por IA.',
        });
      return;
    }

    const server = buildMcpServer({ identity, services: this.services });
    // sessionIdGenerator: undefined = modo sem sessão (cada POST é independente).
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    // Quando a resposta termina, libera o servidor e o transporte daquela chamada.
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    // req.body já chega convertido de JSON pelo Nest.
    await transport.handleRequest(req, res, req.body);
  }

  // Sem sessão, não há fluxo de eventos para abrir (GET) nem sessão para encerrar (DELETE).
  @Get()
  get(@Res() res: Response) {
    this.notAllowed(res);
  }

  @Delete()
  remove(@Res() res: Response) {
    this.notAllowed(res);
  }

  private notAllowed(res: Response) {
    res
      .status(HttpStatus.METHOD_NOT_ALLOWED)
      .set('Allow', 'POST')
      .json({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Use POST: este servidor não mantém sessões.',
        },
        id: null,
      });
  }
}
