import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { AiPermission } from '../ai-permissions';
import type { McpServices } from './mcp-context';
import { buildMcpServer } from './mcp-server';

const post = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Lançamento de Páscoa',
  slug: 'lancamento-de-pascoa',
  excerpt: 'Novos moldes',
  content: 'Texto original da notícia.',
  category: 'lancamentos',
  tags: ['pascoa'],
  status: 'draft',
  published_at: null,
};

function setup(permissions: AiPermission[]) {
  const services = {
    collections: {
      findAll: jest
        .fn()
        .mockResolvedValue([
          { id: 'c-1', name: 'Páscoa', slug: 'pascoa', is_active: true },
        ]),
      create: jest.fn((dto: Record<string, unknown>) =>
        Promise.resolve({ id: 'c-new', ...dto }),
      ),
      update: jest.fn(),
      remove: jest.fn(),
    },
    news: {
      findOneForAdmin: jest.fn().mockResolvedValue(post),
      create: jest.fn(),
      update: jest.fn((id: string, dto: Record<string, unknown>) =>
        Promise.resolve({ ...post, ...dto, id }),
      ),
      remove: jest.fn(),
    },
    clients: {
      create: jest.fn((dto: Record<string, unknown>) =>
        Promise.resolve({ id: 'cl-1', ...dto }),
      ),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
    settings: { update: jest.fn().mockResolvedValue({}) },
    translations: {
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 't-1', entity_type: 'news', field: 'title' }),
      review: jest.fn().mockResolvedValue({ text: 'Easter launch' }),
    },
    audit: { record: jest.fn() },
    products: { findAll: jest.fn().mockResolvedValue([]) },
  };
  const server = buildMcpServer({
    identity: {
      tokenId: 't',
      tokenName: 'Gemini',
      userId: 'u',
      userName: 'Ana',
      userEmail: 'a@b.com',
      permissions,
    },
    services: services as unknown as McpServices,
  });
  return { server, services };
}

async function connect(server: ReturnType<typeof setup>['server']) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'teste', version: '1.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

describe('ferramentas de escrita: conteúdo', () => {
  it('todas as exclusões são destrutivas', async () => {
    const { server } = setup(['collections', 'news', 'clients', 'settings']);
    const { tools } = await (await connect(server)).listTools();
    for (const name of [
      'excluir_categoria',
      'excluir_noticia',
      'excluir_cliente',
    ]) {
      expect(
        tools.find((t) => t.name === name)?.annotations?.destructiveHint,
      ).toBe(true);
    }
  });

  it('categoria nova fica fora do site, com endereço sem repetir', async () => {
    const { server, services } = setup(['collections']);
    await (
      await connect(server)
    ).callTool({ name: 'criar_categoria', arguments: { nome: 'Páscoa' } });
    expect(services.collections.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Páscoa',
        slug: 'pascoa-2',
        is_active: false,
      }),
    );
  });

  it('excluir categoria exige o nome exato', async () => {
    const { server, services } = setup(['collections']);
    const r = await (
      await connect(server)
    ).callTool({
      name: 'excluir_categoria',
      arguments: { categoria: 'pascoa', confirmar_nome: 'Natal' },
    });
    expect(r.isError).toBe(true);
    expect(services.collections.remove).not.toHaveBeenCalled();
  });

  it('editar notícia mantém o que não veio (não apaga o texto)', async () => {
    const { server, services } = setup(['news']);
    await (
      await connect(server)
    ).callTool({
      name: 'editar_noticia',
      arguments: {
        id: post.id,
        titulo: 'Lançamentos de Páscoa',
        publicar: true,
      },
    });
    expect(services.news.update).toHaveBeenCalledWith(
      post.id,
      expect.objectContaining({
        title: 'Lançamentos de Páscoa',
        content: 'Texto original da notícia.',
        excerpt: 'Novos moldes',
        tags: ['pascoa'],
        status: 'published',
      }),
    );
  });

  it('cliente: tipo em português vira o do painel e fica fora do site', async () => {
    const { server, services } = setup(['clients']);
    await (
      await connect(server)
    ).callTool({
      name: 'criar_cliente',
      arguments: {
        nome: 'Doceria Bom Gosto',
        tipo: 'parceiro',
        link: 'https://exemplo.com',
      },
    });
    expect(services.clients.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Doceria Bom Gosto',
        type: 'partner',
        is_active: false,
      }),
    );
  });

  it('textos do site: contatos não passam (o WhatsApp é descartado)', async () => {
    const { server, services } = setup(['settings']);
    const client = await connect(server);
    const onlyContact = await client.callTool({
      name: 'editar_textos_do_site',
      arguments: { whatsappNumber: '5511000000000' },
    });
    expect(onlyContact.isError).toBe(true);
    expect(services.settings.update).not.toHaveBeenCalled();

    await client.callTool({
      name: 'editar_textos_do_site',
      arguments: {
        heroTitle: 'Moldes profissionais',
        whatsappNumber: '5511000000000',
      },
    });
    expect(services.settings.update).toHaveBeenCalledWith({
      heroTitle: 'Moldes profissionais',
    });
  });

  it('revisar tradução exige a área do conteúdo e marca quem revisou', async () => {
    const denied = setup(['products']);
    const r = await (
      await connect(denied.server)
    ).callTool({
      name: 'revisar_traducao',
      arguments: { id: '22222222-2222-4222-8222-222222222222' },
    });
    expect(r.isError).toBe(true);
    expect(denied.services.translations.review).not.toHaveBeenCalled();

    const allowed = setup(['news']);
    await (
      await connect(allowed.server)
    ).callTool({
      name: 'revisar_traducao',
      arguments: {
        id: '22222222-2222-4222-8222-222222222222',
        texto: 'Easter launch',
      },
    });
    expect(allowed.services.translations.review).toHaveBeenCalledWith(
      't-1',
      'Easter launch',
      'Ana (via IA)',
    );
    expect(allowed.services.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'review',
        area: 'translations',
        via: 'IA · Gemini',
      }),
    );
  });
});
