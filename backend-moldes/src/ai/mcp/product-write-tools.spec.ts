import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { AiPermission } from '../ai-permissions';
import type { McpServices } from './mcp-context';
import { buildMcpServer } from './mcp-server';

const existing = {
  id: 'p-1',
  name: 'Bombom coração',
  slug: 'bombom-coracao',
  code: 'MM-0001',
  is_active: true,
  images: [],
  collections: [],
};

function setup(permissions: AiPermission[] = ['products']) {
  const products = {
    findAll: jest.fn().mockResolvedValue([existing]),
    create: jest.fn((dto: Record<string, unknown>) =>
      Promise.resolve({ id: 'p-new', collections: [], ...dto }),
    ),
    update: jest.fn((id: string, dto: Record<string, unknown>) =>
      Promise.resolve({ ...existing, ...dto, id }),
    ),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const services = { products, audit } as unknown as McpServices;
  const server = buildMcpServer({
    identity: {
      tokenId: 't',
      tokenName: 'Claude Code',
      userId: 'u',
      userName: 'Ana',
      userEmail: 'a@b.com',
      permissions,
    },
    services,
  });
  return { server, products, audit };
}

async function connect(server: ReturnType<typeof setup>['server']) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'teste', version: '1.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

const text = (r: unknown) =>
  (r as { content: { text: string }[] }).content[0].text;

describe('ferramentas de escrita: produtos', () => {
  it('excluir é marcado como destrutivo; criar e editar não', async () => {
    const { server } = setup();
    const { tools } = await (await connect(server)).listTools();
    const hint = (name: string) =>
      tools.find((t) => t.name === name)?.annotations?.destructiveHint;
    expect(hint('excluir_produto')).toBe(true);
    expect(hint('criar_produto')).toBe(false);
    expect(hint('editar_produto')).toBe(false);
  });

  it('cria como rascunho, com endereço sem repetir, código em maiúsculas e registro "via IA"', async () => {
    const { server, products, audit } = setup();
    const client = await connect(server);
    const result = await client.callTool({
      name: 'criar_produto',
      arguments: { nome: 'Bombom Coração', codigo: 'mm-0099', cavidades: 12 },
    });
    expect(result.isError).toBeFalsy();
    expect(products.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bombom Coração',
        slug: 'bombom-coracao-2',
        code: 'MM-0099',
        cavities: 12,
        is_active: false,
      }),
    );
    expect(text(result)).toContain('rascunho');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'create',
        area: 'products',
        via: 'IA · Claude Code',
        user: expect.objectContaining({ id: 'u' }),
      }),
    );
  });

  it('publica só quando pedido', async () => {
    const { server, products } = setup();
    await (
      await connect(server)
    ).callTool({
      name: 'criar_produto',
      arguments: { nome: 'Novo', publicar: true },
    });
    expect(products.create).toHaveBeenCalledWith(
      expect.objectContaining({ is_active: true }),
    );
  });

  it('as regras do formulário do painel valem para a IA', async () => {
    const { server, products } = setup();
    const result = await (
      await connect(server)
    ).callTool({
      name: 'criar_produto',
      arguments: { nome: 'Novo', codigo: 'código com espaço' },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain(
      'O código só pode ter letras, números, ponto e hífen',
    );
    expect(products.create).not.toHaveBeenCalled();
  });

  it('edita só o que veio, achando o produto pelo código', async () => {
    const { server, products } = setup();
    await (
      await connect(server)
    ).callTool({
      name: 'editar_produto',
      arguments: {
        produto: 'mm-0001',
        no_site: false,
        material: 'silicone platinado',
      },
    });
    expect(products.update).toHaveBeenCalledWith('p-1', {
      material: 'silicone platinado',
      is_active: false,
    });
  });

  it('editar sem nenhum campo é recusado', async () => {
    const { server, products } = setup();
    const result = await (
      await connect(server)
    ).callTool({ name: 'editar_produto', arguments: { produto: 'p-1' } });
    expect(result.isError).toBe(true);
    expect(products.update).not.toHaveBeenCalled();
  });

  it('excluir exige o nome exato do produto', async () => {
    const { server, products, audit } = setup();
    const client = await connect(server);
    const wrong = await client.callTool({
      name: 'excluir_produto',
      arguments: { produto: 'bombom-coracao', confirmar_nome: 'Pirulito urso' },
    });
    expect(wrong.isError).toBe(true);
    expect(text(wrong)).toContain('Nada foi excluído');
    expect(products.remove).not.toHaveBeenCalled();

    const right = await client.callTool({
      name: 'excluir_produto',
      arguments: {
        produto: 'bombom-coracao',
        confirmar_nome: ' bombom coração ',
      },
    });
    expect(right.isError).toBeFalsy();
    expect(products.remove).toHaveBeenCalledWith('p-1');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'delete', target: 'Bombom coração' }),
    );
  });

  it('sem a área Produtos, nada é gravado', async () => {
    const { server, products } = setup(['news']);
    const result = await (
      await connect(server)
    ).callTool({ name: 'criar_produto', arguments: { nome: 'Novo' } });
    expect(result.isError).toBe(true);
    expect(products.create).not.toHaveBeenCalled();
  });
});
