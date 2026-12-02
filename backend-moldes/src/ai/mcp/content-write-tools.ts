import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  CreateClientDto,
  UpdateClientDto,
} from '../../clients/dto/save-client.dto';
import type { Collection } from '../../collections/entities/collection.entity';
import {
  CreateCollectionDto,
  UpdateCollectionDto,
} from '../../collections/dto/save-collection.dto';
import { SaveNewsDto } from '../../news/dto/save-news.dto';
import { NEWS_CATEGORIES } from '../../news/news.constants';
import { slugify } from '../../news/news.service';
import { UpdateSettingsDto } from '../../settings/dto/update-settings.dto';
import type { TranslatableTypeName } from '../../translations/translatable';
import {
  McpContext,
  recordAi,
  requireArea,
  runTool,
  ToolError,
  uniqueSlug,
} from './mcp-context';
import {
  clientView,
  collectionView,
  newsSummary,
  TYPE_AREA,
} from './read-tools';
import { validateDto } from './validate-dto';

/*
 * FERRAMENTAS DE ESCRITA: CATEGORIAS, NOTÍCIAS, CLIENTES, TEXTOS DO SITE E TRADUÇÕES
 *
 * O mesmo caminho das de produtos (product-write-tools.ts):
 *   requireArea → argumentos em português viram o formulário do painel →
 *   validateDto → serviço do painel → recordAi ("via IA").
 *
 * Diferenças por área:
 *   - Notícias: no painel, salvar regrava todos os campos (SaveNewsDto). Aqui a
 *     edição junta o que veio com o que já existe, para a IA não apagar o
 *     texto sem querer.
 *   - Textos do site: só os TEXTOS. Contatos (WhatsApp, telefone, e-mail,
 *     Instagram, endereço) ficam só no painel: um número trocado por engano
 *     mandaria os pedidos de orçamento para o lugar errado.
 *   - Exclusões: destructiveHint e o nome (ou título) exato para confirmar.
 */

const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;
const DESTRUCTIVE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
} as const;

/**
 * Confere o nome digitado para excluir, ignorando maiúsculas e espaços nas
 * pontas. `found` já vem com artigo e gênero: "a categoria encontrada".
 */
function assertSameName(typed: string, actual: string, found: string) {
  if (typed.trim().toLowerCase() !== actual.trim().toLowerCase()) {
    throw new ToolError(
      `O nome não confere: ${found} se chama "${actual}". Nada foi excluído.`,
    );
  }
}

/** Textos do site que a IA pode alterar (sem contatos). Chave → explicação para o modelo. */
const SITE_TEXTS = {
  heroBadge: 'Selo pequeno acima do título da página inicial',
  heroTitle: 'Título da página inicial (primeira parte)',
  heroHighlight:
    'Destaque do título da página inicial (segunda parte, em itálico)',
  heroText: 'Texto abaixo do título da página inicial',
  homeStoryText: 'Resumo da história na página inicial',
  aboutTitle: 'Título da página Sobre nós',
  aboutIntro: 'Introdução da página Sobre nós',
  aboutStoryTitle: 'Título da história, na página Sobre nós',
  aboutStory:
    'História completa (parágrafos separados por uma linha em branco)',
  footerText: 'Texto do rodapé',
  businessHours: 'Horário de atendimento',
} as const;

export function registerContentWriteTools(server: McpServer, ctx: McpContext) {
  const { collections, news, clients, settings, translations } = ctx.services;

  // ---------------------------------------------------------------- categorias

  const findCollection = async (key: string): Promise<Collection> => {
    const all = await collections.findAll(false);
    const found = all.find(
      (c) => c.id === key.trim() || c.slug === key.trim().toLowerCase(),
    );
    if (!found)
      throw new ToolError(`Nenhuma categoria com id ou endereço "${key}".`);
    return found;
  };

  server.registerTool(
    'criar_categoria',
    {
      title: 'Criar categoria',
      description:
        'Cria uma categoria (linha de produto). Fica fora do site a menos que publicar seja true.',
      inputSchema: {
        nome: z.string().min(1).max(100),
        publicar: z.boolean().default(false),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'collections');
        const existing = await collections.findAll(false);
        const dto = await validateDto(CreateCollectionDto, {
          name: args.nome,
          slug: uniqueSlug(
            slugify(args.nome),
            existing.map((c) => c.slug),
          ),
          is_active: args.publicar,
        });
        const created = await collections.create(dto);
        await recordAi(ctx, {
          action: 'create',
          area: 'collections',
          target: created.name,
          targetId: created.id,
        });
        return {
          resultado: args.publicar
            ? 'Categoria criada e publicada.'
            : 'Categoria criada fora do site.',
          categoria: collectionView(created),
        };
      }),
  );

  server.registerTool(
    'editar_categoria',
    {
      title: 'Editar categoria',
      description:
        'Renomeia, publica ou tira do site uma categoria. O endereço (URL) não muda.',
      inputSchema: {
        categoria: z
          .string()
          .min(1)
          .max(120)
          .describe('Id ou endereço (slug) da categoria.'),
        nome: z.string().min(1).max(100).optional(),
        no_site: z.boolean().optional(),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'collections');
        const current = await findCollection(args.categoria);
        const changes = {
          ...(args.nome !== undefined ? { name: args.nome } : {}),
          ...(args.no_site !== undefined ? { is_active: args.no_site } : {}),
        };
        if (!Object.keys(changes).length)
          throw new ToolError('Nada para alterar: envie nome ou no_site.');
        const updated = await collections.update(
          current.id,
          await validateDto(UpdateCollectionDto, changes),
        );
        await recordAi(ctx, {
          action: 'update',
          area: 'collections',
          target: updated.name,
          targetId: updated.id,
        });
        return {
          resultado: 'Categoria alterada.',
          categoria: collectionView(updated),
        };
      }),
  );

  server.registerTool(
    'excluir_categoria',
    {
      title: 'Excluir categoria',
      description:
        'Apaga uma categoria, sem volta. Confirme com a pessoa antes. Não é possível se ela for a categoria principal de algum produto.',
      inputSchema: {
        categoria: z
          .string()
          .min(1)
          .max(120)
          .describe('Id ou endereço (slug).'),
        confirmar_nome: z
          .string()
          .min(1)
          .max(100)
          .describe('Nome exato da categoria.'),
      },
      annotations: DESTRUCTIVE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'collections');
        const current = await findCollection(args.categoria);
        assertSameName(
          args.confirmar_nome,
          current.name,
          'a categoria encontrada',
        );
        await collections.remove(current.id);
        await recordAi(ctx, {
          action: 'delete',
          area: 'collections',
          target: current.name,
          targetId: current.id,
        });
        return { resultado: `Categoria "${current.name}" excluída.` };
      }),
  );

  // ---------------------------------------------------------------- notícias

  const newsCategory = z
    .enum(NEWS_CATEGORIES)
    .describe('lancamentos, eventos, tutoriais ou novidades.');

  server.registerTool(
    'criar_noticia',
    {
      title: 'Criar notícia',
      description:
        'Escreve uma notícia em português. O texto aceita Markdown simples (negrito, itálico, títulos, listas, links). Fica como rascunho a menos que publicar seja true.',
      inputSchema: {
        titulo: z.string().min(1).max(200),
        texto: z
          .string()
          .min(1)
          .max(50000)
          .describe('Corpo da notícia, em Markdown simples.'),
        resumo: z
          .string()
          .max(160)
          .optional()
          .describe('Uma frase para a listagem (até 160 caracteres).'),
        categoria: newsCategory,
        tags: z.array(z.string().max(30)).max(10).optional(),
        publicar: z.boolean().default(false),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'news');
        const dto = await validateDto(SaveNewsDto, {
          title: args.titulo,
          content: args.texto,
          excerpt: args.resumo ?? '',
          category: args.categoria,
          tags: args.tags ?? [],
          status: args.publicar ? 'published' : 'draft',
        });
        const created = await news.create(dto, ctx.identity.userName);
        await recordAi(ctx, {
          action: 'create',
          area: 'news',
          target: created.title,
          targetId: created.id,
        });
        return {
          resultado: args.publicar
            ? 'Notícia publicada.'
            : 'Notícia salva como rascunho.',
          noticia: newsSummary(created),
        };
      }),
  );

  server.registerTool(
    'editar_noticia',
    {
      title: 'Editar notícia',
      description:
        'Altera uma notícia. Só os campos enviados mudam. publicar=true publica; false volta para rascunho.',
      inputSchema: {
        id: z.string().uuid(),
        titulo: z.string().min(1).max(200).optional(),
        texto: z.string().min(1).max(50000).optional(),
        resumo: z.string().max(160).optional(),
        categoria: newsCategory.optional(),
        tags: z.array(z.string().max(30)).max(10).optional(),
        publicar: z.boolean().optional(),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'news');
        const current = await news.findOneForAdmin(args.id);
        // O painel regrava todos os campos ao salvar: junta o que veio com o que já existe.
        const dto = await validateDto(SaveNewsDto, {
          title: args.titulo ?? current.title,
          content: args.texto ?? current.content,
          excerpt: args.resumo ?? current.excerpt,
          category: args.categoria ?? current.category,
          tags: args.tags ?? current.tags,
          status:
            args.publicar === undefined
              ? current.status
              : args.publicar
                ? 'published'
                : 'draft',
        });
        const updated = await news.update(current.id, dto);
        await recordAi(ctx, {
          action: 'update',
          area: 'news',
          target: updated.title,
          targetId: updated.id,
        });
        return {
          resultado: 'Notícia alterada.',
          noticia: newsSummary(updated),
        };
      }),
  );

  server.registerTool(
    'excluir_noticia',
    {
      title: 'Excluir notícia',
      description:
        'Apaga uma notícia e a imagem dela, sem volta. Confirme com a pessoa antes.',
      inputSchema: {
        id: z.string().uuid(),
        confirmar_titulo: z
          .string()
          .min(1)
          .max(200)
          .describe('Título exato da notícia.'),
      },
      annotations: DESTRUCTIVE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'news');
        const current = await news.findOneForAdmin(args.id);
        assertSameName(
          args.confirmar_titulo,
          current.title,
          'a notícia encontrada',
        );
        await news.remove(current.id);
        await recordAi(ctx, {
          action: 'delete',
          area: 'news',
          target: current.title,
          targetId: current.id,
        });
        return { resultado: `Notícia "${current.title}" excluída.` };
      }),
  );

  // ---------------------------------------------------------------- clientes e parceiros

  const clientFields = {
    cidade: z.string().max(120).optional().describe('Ex.: Belo Horizonte, MG.'),
    link: z
      .string()
      .max(300)
      .optional()
      .describe('Site ou Instagram, com https://.'),
    depoimento: z
      .string()
      .max(400)
      .optional()
      .describe('Só o que a pessoa autorizou publicar.'),
    autor_do_depoimento: z.string().max(150).optional(),
    cargo_do_autor: z.string().max(150).optional(),
  };
  const clientDto = (args: Record<string, unknown>) => {
    const map: Record<string, string> = {
      nome: 'name',
      cidade: 'city',
      link: 'link',
      depoimento: 'testimonial',
      autor_do_depoimento: 'testimonial_author',
      cargo_do_autor: 'testimonial_role',
      no_site: 'is_active',
    };
    const out: Record<string, unknown> = {};
    for (const [from, to] of Object.entries(map))
      if (args[from] !== undefined) out[to] = args[from];
    if (args.tipo !== undefined)
      out.type = args.tipo === 'parceiro' ? 'partner' : 'client';
    return out;
  };

  server.registerTool(
    'criar_cliente',
    {
      title: 'Criar cliente ou parceiro',
      description:
        'Cadastra um cliente ou parceiro para a página inicial. Use só com autorização da empresa para o nome e o depoimento. Fica fora do site a menos que no_site seja true. O logo é enviado pelo painel.',
      inputSchema: {
        nome: z.string().min(1).max(150),
        tipo: z.enum(['cliente', 'parceiro']).default('cliente'),
        ...clientFields,
        no_site: z.boolean().default(false),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'clients');
        const created = await clients.create(
          await validateDto(CreateClientDto, clientDto(args)),
        );
        await recordAi(ctx, {
          action: 'create',
          area: 'clients',
          target: created.name,
          targetId: created.id,
        });
        return { resultado: 'Cadastro criado.', cliente: clientView(created) };
      }),
  );

  server.registerTool(
    'editar_cliente',
    {
      title: 'Editar cliente ou parceiro',
      description:
        'Altera um cadastro. Só os campos enviados mudam. no_site mostra ou oculta na página inicial.',
      inputSchema: {
        id: z.string().uuid(),
        nome: z.string().min(1).max(150).optional(),
        tipo: z.enum(['cliente', 'parceiro']).optional(),
        ...clientFields,
        no_site: z.boolean().optional(),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'clients');
        const current = await clients.findOne(args.id);
        const changes = clientDto(args);
        if (!Object.keys(changes).length)
          throw new ToolError('Nada para alterar: envie ao menos um campo.');
        const updated = await clients.update(
          current.id,
          await validateDto(UpdateClientDto, changes),
        );
        await recordAi(ctx, {
          action: 'update',
          area: 'clients',
          target: updated.name,
          targetId: updated.id,
        });
        return {
          resultado: 'Cadastro alterado.',
          cliente: clientView(updated),
        };
      }),
  );

  server.registerTool(
    'excluir_cliente',
    {
      title: 'Excluir cliente ou parceiro',
      description:
        'Apaga um cadastro e o logo, sem volta. Confirme com a pessoa antes. Para só ocultar, use editar_cliente com no_site=false.',
      inputSchema: {
        id: z.string().uuid(),
        confirmar_nome: z
          .string()
          .min(1)
          .max(150)
          .describe('Nome exato do cadastro.'),
      },
      annotations: DESTRUCTIVE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'clients');
        const current = await clients.findOne(args.id);
        assertSameName(
          args.confirmar_nome,
          current.name,
          'o cadastro encontrado',
        );
        await clients.remove(current.id);
        await recordAi(ctx, {
          action: 'delete',
          area: 'clients',
          target: current.name,
          targetId: current.id,
        });
        return { resultado: `Cadastro "${current.name}" excluído.` };
      }),
  );

  // ---------------------------------------------------------------- textos do site

  server.registerTool(
    'editar_textos_do_site',
    {
      title: 'Editar textos do site',
      description:
        'Altera textos da página inicial, Sobre nós, rodapé e horário. Só os campos enviados mudam. Contatos (WhatsApp, telefone, e-mail, Instagram, endereço) só pelo painel.',
      inputSchema: Object.fromEntries(
        Object.entries(SITE_TEXTS).map(([key, label]) => [
          key,
          z.string().max(3000).optional().describe(label),
        ]),
      ) as Record<keyof typeof SITE_TEXTS, z.ZodOptional<z.ZodString>>,
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'settings');
        const changes = Object.fromEntries(
          Object.entries(args).filter(([, v]) => v !== undefined),
        );
        if (!Object.keys(changes).length)
          throw new ToolError('Nada para alterar: envie ao menos um texto.');
        await settings.update(await validateDto(UpdateSettingsDto, changes));
        await recordAi(ctx, {
          action: 'update',
          area: 'settings',
          target: Object.keys(changes).join(', '),
        });
        return {
          resultado: `Textos alterados: ${Object.keys(changes).join(', ')}.`,
        };
      }),
  );

  // ---------------------------------------------------------------- traduções

  server.registerTool(
    'revisar_traducao',
    {
      title: 'Revisar tradução',
      description:
        'Aprova uma tradução para o inglês (veja listar_traducoes), com o texto corrigido se enviado. Tradução aprovada não é trocada por outra automática.',
      inputSchema: {
        id: z.string().uuid().describe('Id da tradução (de listar_traducoes).'),
        texto: z
          .string()
          .min(1)
          .max(20000)
          .optional()
          .describe('Texto em inglês corrigido. Sem ele, aprova como está.'),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        const row = await translations.findOne(args.id);
        requireArea(ctx, TYPE_AREA[row.entity_type as TranslatableTypeName]);
        const reviewed = await translations.review(
          row.id,
          args.texto,
          `${ctx.identity.userName} (via IA)`,
        );
        await recordAi(ctx, {
          action: 'review',
          area: 'translations',
          target: row.field,
          targetId: row.id,
        });
        return { resultado: 'Tradução aprovada.', ingles: reviewed.text };
      }),
  );
}
