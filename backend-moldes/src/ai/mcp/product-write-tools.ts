import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { slugify } from '../../news/news.service';
import {
  CreateProductDto,
  UpdateProductDto,
} from '../../products/dto/save-product.dto';
import {
  McpContext,
  recordAi,
  requireArea,
  runTool,
  ToolError,
  uniqueSlug,
} from './mcp-context';
import { findProduct, productDetail } from './read-tools';
import { validateDto } from './validate-dto';

/*
 * FERRAMENTAS DE ESCRITA: PRODUTOS
 *
 * O caminho de cada chamada:
 *   1. requireArea: o token precisa da área "Produtos".
 *   2. Os argumentos (em português) viram os campos do formulário do painel
 *      (CreateProductDto/UpdateProductDto) e passam por validateDto: mesmas
 *      regras e mensagens que o painel mostra.
 *   3. ProductsService grava: as mesmas regras de categorias, datas e a
 *      tradução automática para o inglês.
 *   4. recordAi registra no registro de atividades, em nome do dono do token,
 *      com "via IA · <nome do acesso>".
 *
 * Segurança (decisão #19):
 *   - criar_produto cria como RASCUNHO (fora do site), a não ser que peça para publicar;
 *   - excluir_produto tem destructiveHint (o assistente pede confirmação à
 *     pessoa) e ainda exige o nome exato do produto.
 */

/** Ferramenta que altera dados, mas não apaga. */
const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;
/** Ferramenta que apaga: o cliente deve pedir confirmação à pessoa antes. */
const DESTRUCTIVE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
} as const;

/** Campos do produto que a IA pode preencher (nomes em português, como o resto das ferramentas). */
const productFields = {
  descricao: z
    .string()
    .max(5000)
    .optional()
    .describe('Descrição para o cliente, em português.'),
  codigo: z
    .string()
    .max(30)
    .optional()
    .describe('Código de referência, ex.: MM-0021. Vazio remove.'),
  categoria_principal_id: z
    .string()
    .uuid()
    .optional()
    .describe('Id da categoria principal (veja listar_categorias).'),
  categorias_ids: z
    .array(z.string().uuid())
    .max(5)
    .optional()
    .describe(
      'Todas as categorias do produto (até 5). A principal entra mesmo que não esteja aqui.',
    ),
  dimensoes: z.string().max(100).optional().describe('Ex.: 28 x 14 cm.'),
  cavidades: z.number().int().min(1).max(500).optional(),
  material: z.string().max(100).optional().describe('Ex.: silicone platinado.'),
  peso_da_peca: z
    .string()
    .max(50)
    .optional()
    .describe('Peso da peça pronta, ex.: 12 g por cavidade.'),
  peso_do_molde: z
    .string()
    .max(50)
    .optional()
    .describe('Peso aproximado do molde.'),
  pedido_minimo: z
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .optional()
    .describe('Em unidades.'),
  destaque: z
    .boolean()
    .optional()
    .describe('Aparece entre os destaques da página inicial.'),
};

type ProductArgs = {
  [K in keyof typeof productFields]?: z.infer<(typeof productFields)[K]>;
};

/** Argumentos em português → campos do formulário do painel. Só os que vieram. */
function toDtoFields(args: ProductArgs): Record<string, unknown> {
  const map: Record<keyof ProductArgs, string> = {
    descricao: 'description',
    codigo: 'code',
    categoria_principal_id: 'collection_id',
    categorias_ids: 'collection_ids',
    dimensoes: 'dimensions',
    cavidades: 'cavities',
    material: 'material',
    peso_da_peca: 'piece_weight',
    peso_do_molde: 'final_weight',
    pedido_minimo: 'min_order',
    destaque: 'is_featured',
  };
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(map) as [
    keyof ProductArgs,
    string,
  ][]) {
    if (args[key] !== undefined) out[field] = args[key];
  }
  return out;
}

export function registerProductWriteTools(server: McpServer, ctx: McpContext) {
  const { products } = ctx.services;

  server.registerTool(
    'criar_produto',
    {
      title: 'Criar produto',
      description:
        'Cadastra um molde novo. Fica FORA do site (rascunho) a menos que publicar seja true; só publique se a pessoa pedir. Use listar_categorias para obter os ids das categorias. Fotos são enviadas pelo painel.',
      inputSchema: {
        nome: z
          .string()
          .min(1)
          .max(200)
          .describe('Nome do molde, ex.: Bombom coração 12 cavidades.'),
        ...productFields,
        publicar: z
          .boolean()
          .default(false)
          .describe('true: já aparece no site.'),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'products');
        const existing = await products.findAll(undefined, false);
        const dto = await validateDto(CreateProductDto, {
          name: args.nome,
          // Endereço gerado do nome, como no painel, sem repetir um que já existe.
          slug: uniqueSlug(
            slugify(args.nome),
            existing.map((p) => p.slug),
          ),
          ...toDtoFields(args),
          is_active: args.publicar,
        });
        const created = await products.create(dto);
        await recordAi(ctx, {
          action: 'create',
          area: 'products',
          target: created.name,
          targetId: created.id,
        });
        return {
          resultado: args.publicar
            ? 'Produto criado e publicado no site.'
            : 'Produto criado como rascunho (fora do site).',
          produto: productDetail(created),
        };
      }),
  );

  server.registerTool(
    'editar_produto',
    {
      title: 'Editar produto',
      description:
        'Altera um molde. Só os campos enviados mudam. no_site publica (true) ou tira do site (false). O endereço (URL) não muda, para não quebrar links já compartilhados.',
      inputSchema: {
        produto: z
          .string()
          .min(1)
          .max(220)
          .describe('Id, endereço (slug) ou código do produto.'),
        nome: z.string().min(1).max(200).optional(),
        ...productFields,
        no_site: z
          .boolean()
          .optional()
          .describe('true: aparece no site; false: fica oculto.'),
      },
      annotations: WRITE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'products');
        const current = await findProduct(ctx, args.produto);
        const changes = {
          ...(args.nome !== undefined ? { name: args.nome } : {}),
          ...toDtoFields(args),
          ...(args.no_site !== undefined ? { is_active: args.no_site } : {}),
        };
        if (Object.keys(changes).length === 0)
          throw new ToolError('Nada para alterar: envie ao menos um campo.');
        const dto = await validateDto(UpdateProductDto, changes);
        const updated = await products.update(current.id, dto);
        await recordAi(ctx, {
          action: 'update',
          area: 'products',
          target: updated.name,
          targetId: updated.id,
        });
        return {
          resultado: 'Produto alterado.',
          produto: productDetail(updated),
        };
      }),
  );

  server.registerTool(
    'excluir_produto',
    {
      title: 'Excluir produto',
      description:
        'Apaga um molde e as fotos dele, sem volta. Confirme com a pessoa antes. Para só tirar do site, use editar_produto com no_site=false.',
      inputSchema: {
        produto: z
          .string()
          .min(1)
          .max(220)
          .describe('Id, endereço (slug) ou código do produto.'),
        confirmar_nome: z
          .string()
          .min(1)
          .max(200)
          .describe('Nome exato do produto, para confirmar que é o certo.'),
      },
      annotations: DESTRUCTIVE,
    },
    (args) =>
      runTool(async () => {
        requireArea(ctx, 'products');
        const current = await findProduct(ctx, args.produto);
        if (
          args.confirmar_nome.trim().toLowerCase() !==
          current.name.trim().toLowerCase()
        ) {
          throw new ToolError(
            `O nome não confere: o produto encontrado se chama "${current.name}". Nada foi excluído.`,
          );
        }
        await products.remove(current.id);
        await recordAi(ctx, {
          action: 'delete',
          area: 'products',
          target: current.name,
          targetId: current.id,
        });
        return { resultado: `Produto "${current.name}" excluído.` };
      }),
  );
}
