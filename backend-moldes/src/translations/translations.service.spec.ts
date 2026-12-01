import { DataSource } from 'typeorm';
import { FakeTranslationsRepository } from './fake-translations-repository';
import { TranslationsService } from './translations.service';
import {
  TranslationProvider,
  TranslationQuotaError,
  TranslationUnavailableError,
} from './translation-provider';
import type { ContentTranslation } from './entities/content-translation.entity';

/** Tradutor falso: põe "EN:" na frente de cada texto. */
function fakeProvider(): jest.Mocked<TranslationProvider> & {
  enabled: boolean;
} {
  return {
    enabled: true,
    translate: jest.fn((texts: string[]) =>
      Promise.resolve(texts.map((t) => `EN:${t}`)),
    ),
    usage: jest.fn().mockResolvedValue({ used: 10, limit: 500_000 }),
  };
}

describe('TranslationsService', () => {
  let repo: FakeTranslationsRepository;
  let provider: ReturnType<typeof fakeProvider>;
  let service: TranslationsService;
  const entities: Record<string, unknown[]> = {};
  const dataSource = {
    getRepository: (entity: { name: string }) => ({
      find: () => Promise.resolve(entities[entity.name] ?? []),
      findOne: () => Promise.resolve((entities[entity.name] ?? [])[0] ?? null),
      findBy: () => Promise.resolve(entities[entity.name] ?? []),
    }),
  } as unknown as DataSource;

  beforeEach(() => {
    repo = new FakeTranslationsRepository();
    provider = fakeProvider();
    for (const key of Object.keys(entities)) delete entities[key];
    service = new TranslationsService(repo as never, provider, dataSource);
  });

  /** Salva e espera a fila terminar. */
  const save = async (source: Record<string, unknown>, id = 'p1') => {
    await service.sync('product', id, source);
    await service.processPending();
  };

  describe('ao salvar', () => {
    it('traduz os campos traduzíveis e ignora os demais', async () => {
      await save({ name: 'Molde coração', code: 'MC-01', description: '' });
      expect(repo.rows).toHaveLength(1);
      expect(repo.get('name')).toMatchObject({
        source_text: 'Molde coração',
        text: 'EN:Molde coração',
        status: 'auto',
      });
    });

    it('não traduz de novo quando o português não mudou', async () => {
      await save({ name: 'Molde coração' });
      await save({ name: '  Molde coração  ' });
      expect(provider.translate).toHaveBeenCalledTimes(1);
    });

    it('refaz a tradução automática quando o português muda', async () => {
      await save({ name: 'Molde coração' });
      await save({ name: 'Molde estrela' });
      expect(repo.get('name')).toMatchObject({
        text: 'EN:Molde estrela',
        status: 'auto',
      });
    });

    it('mantém o texto revisado e marca como desatualizado quando o português muda', async () => {
      await save({ name: 'Molde coração' });
      await service.review(repo.get('name')!.id, 'Heart mold', 'Ana');
      await save({ name: 'Molde coração grande' });
      expect(repo.get('name')).toMatchObject({
        text: 'Heart mold',
        status: 'stale',
        source_text: 'Molde coração grande',
      });
      expect(provider.translate).toHaveBeenCalledTimes(1);
    });

    it('apaga a tradução quando o campo fica vazio', async () => {
      await save({ name: 'Molde', description: 'Silicone' });
      await save({ description: '' });
      expect(repo.get('description')).toBeUndefined();
      expect(repo.get('name')).toBeDefined();
    });

    it('não toca nos campos que não vieram', async () => {
      await save({ name: 'Molde', description: 'Silicone' });
      await save({ name: 'Molde novo' });
      expect(repo.get('description')?.text).toBe('EN:Silicone');
    });

    it('não derruba a gravação quando o registro da tradução falha', async () => {
      jest.spyOn(repo, 'find').mockRejectedValueOnce(new Error('banco fora'));
      await expect(
        service.sync('product', 'p1', { name: 'Molde' }),
      ).resolves.toBeUndefined();
    });

    it('apaga as traduções do conteúdo excluído', async () => {
      await save({ name: 'A' }, 'p1');
      await save({ name: 'B' }, 'p2');
      await service.remove('product', 'p1');
      expect(repo.rows.map((r) => r.entity_id)).toEqual(['p2']);
    });
  });

  describe('fila', () => {
    it('ao iniciar, traduz o que já estava na fila', async () => {
      provider.enabled = false;
      await save({ name: 'Molde' });
      provider.enabled = true;
      await service.onApplicationBootstrap();
      await service.processPending();
      service.onModuleDestroy();
      expect(repo.get('name')).toMatchObject({
        status: 'auto',
        text: 'EN:Molde',
      });
    });

    it('sem chave, fica tudo pendente', async () => {
      provider.enabled = false;
      await save({ name: 'Molde' });
      expect(provider.translate).not.toHaveBeenCalled();
      expect(repo.get('name')).toMatchObject({ status: 'pending', text: null });
    });

    it('falha passageira: continua pendente, com o erro e a tentativa contada', async () => {
      provider.translate.mockRejectedValueOnce(
        new TranslationUnavailableError('DeepL respondeu 503'),
      );
      await save({ name: 'Molde' });
      expect(repo.get('name')).toMatchObject({
        status: 'pending',
        attempts: 1,
        last_error: 'DeepL respondeu 503',
      });
      await service.processPending();
      expect(repo.get('name')).toMatchObject({
        status: 'auto',
        last_error: null,
      });
    });

    it('cota esgotada: para de tentar até o mês virar', async () => {
      provider.translate.mockRejectedValueOnce(
        new TranslationQuotaError('DeepL respondeu 456'),
      );
      await save({ name: 'Molde' });
      await service.processPending();
      expect(provider.translate).toHaveBeenCalledTimes(1);
      expect(repo.get('name')?.status).toBe('pending');
    });

    it('desiste depois de 5 tentativas', async () => {
      provider.translate.mockRejectedValue(
        new TranslationUnavailableError('fora do ar'),
      );
      await save({ name: 'Molde' });
      for (let i = 0; i < 6; i++) await service.processPending();
      expect(provider.translate).toHaveBeenCalledTimes(5);
    });

    it('descarta o resultado se o português mudou durante a tradução', async () => {
      let release!: () => void;
      provider.translate.mockImplementationOnce(
        (texts) =>
          new Promise(
            (resolve) => (release = () => resolve(texts.map((t) => `EN:${t}`))),
          ),
      );
      await service.sync('product', 'p1', { name: 'Molde velho' });
      const first = service.processPending();
      await new Promise((r) => setImmediate(r));
      await service.sync('product', 'p1', { name: 'Molde novo' });
      release();
      await first;
      await service.processPending();
      expect(repo.get('name')).toMatchObject({
        text: 'EN:Molde novo',
        status: 'auto',
      });
    });

    it('notícias: traduz o Markdown linha a linha, como HTML', async () => {
      await service.sync('news', 'n1', {
        content: '## Novidade\n\nMolde **novo**',
      });
      await service.processPending();
      expect(provider.translate).toHaveBeenCalledWith(
        ['Novidade', 'Molde <b>novo</b>'],
        'en',
        { html: true },
      );
      expect(repo.get('content', 'n1')?.text).toBe(
        '## EN:Novidade\n\nEN:Molde **novo**',
      );
    });
  });

  describe('leitura no site', () => {
    it('troca os campos traduzidos e mantém o português no resto', async () => {
      await save({ name: 'Molde', description: 'Silicone' });
      await repo.update(
        { field: 'description' },
        { status: 'pending', text: null },
      );
      const [product] = await service.overlay(
        'product',
        [{ id: 'p1', name: 'Molde', description: 'Silicone', code: 'X' }],
        'en',
      );
      expect(product).toEqual({
        id: 'p1',
        name: 'EN:Molde',
        description: 'Silicone',
        code: 'X',
      });
    });

    it('não altera o objeto original', async () => {
      await save({ name: 'Molde' });
      const original = { id: 'p1', name: 'Molde' };
      await service.overlay('product', [original], 'en');
      expect(original.name).toBe('Molde');
    });

    it('traduz também o nome das categorias do produto', async () => {
      await save({ name: 'Molde' });
      await service.sync('collection', 'c1', { name: 'Páscoa' });
      await service.processPending();
      const [product] = await service.overlayProducts(
        [
          {
            id: 'p1',
            name: 'Molde',
            collection: { id: 'c1', name: 'Páscoa' } as never,
            collections: [{ id: 'c1', name: 'Páscoa' } as never],
          },
        ],
        'en',
      );
      expect(product.collection?.name).toBe('EN:Páscoa');
      expect(product.collections?.[0].name).toBe('EN:Páscoa');
    });

    it('textos do site', async () => {
      await service.sync('settings', 'site', {
        heroTitle: 'Moldes artesanais',
        whatsappNumber: '5531',
      });
      await service.processPending();
      const data = await service.overlaySettings(
        { heroTitle: 'Moldes artesanais', whatsappNumber: '5531' },
        'en',
      );
      expect(data).toEqual({
        heroTitle: 'EN:Moldes artesanais',
        whatsappNumber: '5531',
      });
    });
  });

  describe('painel', () => {
    it('aprova com o texto corrigido e registra quem revisou', async () => {
      await save({ name: 'Molde' });
      const row = await service.review(repo.get('name')!.id, ' Mold ', 'Ana');
      expect(row).toMatchObject({
        text: 'Mold',
        status: 'reviewed',
        reviewed_by: 'Ana',
      });
    });

    it('não aprova uma tradução sem texto', async () => {
      provider.enabled = false;
      await save({ name: 'Molde' });
      await expect(
        service.review(repo.get('name')!.id, undefined, 'Ana'),
      ).rejects.toThrow('Não há texto traduzido');
    });

    it('pedir nova tradução descarta a atual e traduz de novo', async () => {
      await save({ name: 'Molde' });
      await service.review(repo.get('name')!.id, 'Mould', 'Ana');
      provider.translate.mockResolvedValueOnce(['Mold']);
      const row = await service.retranslate(repo.get('name')!.id);
      expect(row).toMatchObject({ text: 'Mold', status: 'auto' });
    });

    it('conta por situação só os tipos permitidos', async () => {
      await save({ name: 'Molde' });
      await service.sync('news', 'n1', { title: 'Notícia' });
      provider.enabled = false;
      await service.sync('news', 'n2', { title: 'Outra' });
      expect(await service.counts(['news'])).toEqual({
        pending: 1,
        auto: 1,
        reviewed: 0,
        stale: 0,
      });
      expect(await service.counts([])).toEqual({
        pending: 0,
        auto: 0,
        reviewed: 0,
        stale: 0,
      });
    });

    it('lista com o nome do conteúdo', async () => {
      entities.Product = [{ id: 'p1', name: 'Molde coração' }];
      await save({ name: 'Molde coração' });
      const [row] = await service.list({ types: ['product'] });
      expect(
        (row as ContentTranslation & { entity_title: string }).entity_title,
      ).toBe('Molde coração');
    });

    it('de um conteúdo só, na ordem dos campos e com os rótulos', async () => {
      await save({ description: 'Silicone', name: 'Molde' }, 'p1');
      await save({ name: 'Outro' }, 'p2');
      const rows = await service.list({ types: ['product'], entityId: 'p1' });
      expect(rows.map((r) => [r.field, r.field_label, r.type_label])).toEqual([
        ['name', 'Nome', 'Produto'],
        ['description', 'Descrição', 'Produto'],
      ]);
    });

    it('a conferência geral põe na fila o conteúdo ainda sem tradução', async () => {
      entities.Product = [{ id: 'p1', name: 'Molde', description: 'Silicone' }];
      entities.SiteSettings = [{ id: 1, data: { heroTitle: 'Moldes' } }];
      expect(await service.backfill()).toEqual({ queued: 2 });
      await service.processPending();
      expect(repo.rows).toHaveLength(3);
      expect(await service.backfill()).toEqual({ queued: 0 });
    });
  });
});
