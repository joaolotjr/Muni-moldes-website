import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Client } from '../../clients/entities/client.entity';
import type { Collection } from '../../collections/entities/collection.entity';
import type { NewsPost } from '../../news/entities/news-post.entity';
import type { Product } from '../../products/entities/product.entity';
import {
  TRANSLATABLE,
  type TranslatableTypeName,
} from '../../translations/translatable';
import type { TranslationStatus } from '../../translations/entities/content-translation.entity';
import { McpContext, requireArea, runTool, ToolError } from './mcp-context';

/*
 * ANATOMIA DE UMA FERRAMENTA MCP (server.registerTool)
 *
 *   server.registerTool(
 *     'buscar_produtos',                 // nome: o que o modelo chama
 *     {
 *       title: 'Buscar produtos',        // nome amigável, mostrado pelo cliente
 *       description: '...',              // o modelo lê isto para decidir QUANDO usar
 *       inputSchema: { busca: z.string()... },  // parâmetros (zod vira JSON Schema)
 *       annotations: { readOnlyHint: true },     // dicas de comportamento
 *     },
 *     async (args) => resultado,         // o que acontece na chamada
 *   );
 *
 * - inputSchema: o SDK valida os argumentos antes de chamar a função. Um
 *   "limite: 1000" é recusado sem rodar nada. O .describe() de cada campo vira
 *   a explicação que o modelo vê.
 * - annotations: readOnlyHint diz ao cliente que a ferramenta só lê (alguns
 *   clientes nem pedem confirmação). destructiveHint, nas ferramentas que
 *   apagam (PR 5), faz o cliente pedir confirmação à pessoa.
 * - resultado: { content: [{ type: 'text', text }] }. Devolvemos JSON em
 *   texto, que o modelo lê bem. Erro: { isError: true, content: [...] }; o
 *   modelo vê a mensagem e pode explicar ou tentar de outro jeito.
 * - runTool(): executa, formata e transforma qualquer erro em mensagem legível.
 * - requireArea(): confere se o token tem a área antes de tocar em qualquer dado.
 *
 * Os nomes dos campos devolvidos ficam em português (codigo, nome, no_site...):
 * o modelo conversa com a pessoa em português e não precisa traduzir.
 */

/** Todas as ferramentas deste arquivo só leem: nada muda no site. */
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: false,
} as const;

/** Produto resumido para listas: o suficiente para escolher, sem textos longos. */
export function productSummary(p: Product) {
  return {
    id: p.id,
    codigo: p.code,
    nome: p.name,
    endereco: p.slug,
    categoria_principal: p.collection?.name ?? null,
    categorias: (p.collections ?? []).map((c) => c.name),
    no_site: p.is_active,
    destaque: p.is_featured,
    fotos: p.images?.length ?? 0,
  };
}

/** Acha um produto pelo id, pelo endereço (slug) ou pelo código; erro legível se não achar. */
export async function findProduct(
  ctx: McpContext,
  key: string,
): Promise<Product> {
  const all = await ctx.services.products.findAll(undefined, false);
  const wanted = key.trim().toLowerCase();
  const found = all.find(
    (p) =>
      p.id === key.trim() ||
      p.slug === wanted ||
      (p.code ?? '').toLowerCase() === wanted,
  );
  if (!found)
    throw new ToolError(`Nenhum produto com id, endereço ou código "${key}".`);
  return found;
}

export function productDetail(p: Product) {
  return {
    ...productSummary(p),
    descricao: p.description,
    dimensoes: p.dimensions,
    cavidades: p.cavities,
    material: p.material,
    peso_da_peca: p.piece_weight,
    peso_do_molde: p.final_weight,
    pedido_minimo: p.min_order,
    selo: p.badge,
    visivel_de: p.active_from,
    visivel_ate: p.active_until,
    categoria_principal_id: p.collection_id,
    categorias_ids: (p.collections ?? []).map((c) => c.id),
    fotos_enderecos: (p.images ?? []).map((i) => i.image_url),
    criado_em: p.created_at,
  };
}

export const collectionView = (c: Collection) => ({
  id: c.id,
  nome: c.name,
  endereco: c.slug,
  no_site: c.is_active,
  tem_capa_propria: Boolean(c.cover_url),
  visivel_de: c.active_from,
  visivel_ate: c.active_until,
});

export const newsSummary = (n: NewsPost) => ({
  id: n.id,
  titulo: n.title,
  endereco: n.slug,
  situacao: n.status === 'published' ? 'publicada' : 'rascunho',
  categoria: n.category,
  publicada_em: n.published_at,
  resumo: n.excerpt,
});

export const clientView = (c: Client) => ({
  id: c.id,
  nome: c.name,
  tipo: c.type === 'partner' ? 'parceiro' : 'cliente',
  cidade: c.city,
  link: c.link,
  depoimento: c.testimonial,
  autor_do_depoimento: c.testimonial_author,
  cargo_do_autor: c.testimonial_role,
  no_site: c.is_active,
  tem_logo: Boolean(c.logo_url),
});

const STATUS_BY_LABEL: Record<string, TranslationStatus> = {
  a_revisar: 'auto',
  portugues_mudou: 'stale',
  na_fila: 'pending',
  revisada: 'reviewed',
};
export const TYPE_AREA: Record<
  TranslatableTypeName,
  McpContext['identity']['permissions'][number]
> = {
  product: 'products',
  collection: 'collections',
  news: 'news',
  settings: 'settings',
  client: 'clients',
};

/** Ferramentas de leitura. Nenhuma altera nada. */
export function registerReadTools(server: McpServer, ctx: McpContext) {
  const { services } = ctx;

  server.registerTool(
    'buscar_produtos',
    {
      title: 'Buscar produtos',
      description:
        'Lista os moldes do catálogo, inclusive os que não aparecem no site. Filtra por texto (nome ou código), categoria, situação e falta de foto.',
      inputSchema: {
        busca: z
          .string()
          .max(100)
          .optional()
          .describe('Parte do nome ou do código.'),
        categoria: z
          .string()
          .max(220)
          .optional()
          .describe('Endereço (slug) da categoria, ex.: pascoa.'),
        situacao: z.enum(['todos', 'no_site', 'fora_do_site']).default('todos'),
        sem_foto: z
          .boolean()
          .default(false)
          .describe('Só os produtos sem nenhuma foto.'),
        limite: z.number().int().min(1).max(100).default(50),
      },
      annotations: READ_ONLY,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'products');
        const term = args.busca?.trim().toLowerCase();
        const all = await services.products.findAll(
          args.categoria || undefined,
          false,
        );
        const found = all.filter(
          (p) =>
            (!term ||
              p.name.toLowerCase().includes(term) ||
              (p.code ?? '').toLowerCase().includes(term)) &&
            (args.situacao === 'todos' ||
              p.is_active === (args.situacao === 'no_site')) &&
            (!args.sem_foto || !p.images?.length),
        );
        return {
          total: found.length,
          produtos: found.slice(0, args.limite).map(productSummary),
        };
      }),
  );

  server.registerTool(
    'ver_produto',
    {
      title: 'Ver produto',
      description:
        'Ficha completa de um molde, pelo id, pelo endereço (slug) ou pelo código.',
      inputSchema: {
        produto: z
          .string()
          .min(1)
          .max(220)
          .describe('Id, endereço (slug) ou código.'),
      },
      annotations: READ_ONLY,
    },
    ({ produto }) =>
      runTool(async () => {
        requireArea(ctx, 'products');
        return productDetail(await findProduct(ctx, produto));
      }),
  );

  server.registerTool(
    'listar_categorias',
    {
      title: 'Listar categorias',
      description:
        'Todas as categorias (linhas de produto), na ordem do site, com o id para usar ao cadastrar produtos.',
      inputSchema: {},
      annotations: READ_ONLY,
    },
    () =>
      runTool(async () => {
        if (
          !ctx.identity.permissions.some(
            (p) => p === 'collections' || p === 'products',
          )
        ) {
          requireArea(ctx, 'collections');
        }
        return (await services.collections.findAll(false)).map(collectionView);
      }),
  );

  server.registerTool(
    'listar_noticias',
    {
      title: 'Listar notícias',
      description:
        'Notícias do site, publicadas e rascunhos, das mais novas para as mais antigas.',
      inputSchema: {
        situacao: z.enum(['todas', 'publicada', 'rascunho']).default('todas'),
      },
      annotations: READ_ONLY,
    },
    ({ situacao }) =>
      runTool(async () => {
        requireArea(ctx, 'news');
        const all = (await services.news.findAllForAdmin()).map(newsSummary);
        return situacao === 'todas'
          ? all
          : all.filter((n) => n.situacao === situacao);
      }),
  );

  server.registerTool(
    'ver_noticia',
    {
      title: 'Ver notícia',
      description: 'Uma notícia completa, com o texto em Markdown.',
      inputSchema: { id: z.string().uuid() },
      annotations: READ_ONLY,
    },
    ({ id }) =>
      runTool(async () => {
        requireArea(ctx, 'news');
        const n = await services.news.findOneForAdmin(id);
        return {
          ...newsSummary(n),
          texto: n.content,
          tags: n.tags,
          autor: n.author_name,
        };
      }),
  );

  server.registerTool(
    'ver_textos_do_site',
    {
      title: 'Ver textos do site',
      description:
        'Textos e contatos de Configurações (topo da página inicial, Sobre nós, rodapé, WhatsApp, e-mail). Campo ausente usa o texto padrão do site.',
      inputSchema: {},
      annotations: READ_ONLY,
    },
    () =>
      runTool(async () => {
        requireArea(ctx, 'settings');
        return services.settings.get();
      }),
  );

  server.registerTool(
    'listar_clientes',
    {
      title: 'Listar clientes e parceiros',
      description:
        'Clientes e parceiros exibidos (ou guardados) na página inicial, com depoimentos.',
      inputSchema: {},
      annotations: READ_ONLY,
    },
    () =>
      runTool(async () => {
        requireArea(ctx, 'clients');
        return (await services.clients.findAll(false)).map(clientView);
      }),
  );

  server.registerTool(
    'listar_traducoes',
    {
      title: 'Listar traduções',
      description:
        'Traduções para o inglês do conteúdo do site, por situação: a_revisar (automática, ninguém conferiu), portugues_mudou (revisada, mas o português mudou depois), na_fila, revisada.',
      inputSchema: {
        situacao: z
          .enum(['a_revisar', 'portugues_mudou', 'na_fila', 'revisada'])
          .default('a_revisar'),
        tipo: z
          .enum(
            Object.keys(TRANSLATABLE) as [
              TranslatableTypeName,
              ...TranslatableTypeName[],
            ],
          )
          .optional(),
      },
      annotations: READ_ONLY,
    },
    ({ situacao, tipo }) =>
      runTool(async () => {
        const allowed = (
          Object.keys(TYPE_AREA) as TranslatableTypeName[]
        ).filter((t) => ctx.identity.permissions.includes(TYPE_AREA[t]));
        if (tipo) requireArea(ctx, TYPE_AREA[tipo]);
        const rows = await services.translations.list({
          types: tipo ? [tipo] : allowed,
          status: STATUS_BY_LABEL[situacao],
        });
        return rows.slice(0, 100).map((r) => ({
          id: r.id,
          conteudo: `${r.type_label}: ${r.entity_title ?? '(excluído)'}`,
          campo: r.field_label,
          portugues: r.source_text,
          ingles: r.text,
        }));
      }),
  );
}
