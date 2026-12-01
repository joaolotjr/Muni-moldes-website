import { ConfigService } from '@nestjs/config';
import { DeepLProvider } from './deepl.provider';
import {
  TranslationQuotaError,
  TranslationRejectedError,
  TranslationUnavailableError,
} from './translation-provider';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const response = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
  });

describe('DeepLProvider', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  it('fica desligado sem chave', async () => {
    const provider = new DeepLProvider(config({}));
    expect(provider.enabled).toBe(false);
    expect(await provider.usage()).toBeNull();
    await expect(provider.translate(['a'], 'en')).rejects.toBeInstanceOf(
      TranslationRejectedError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('chave do plano gratuito usa o endereço gratuito, com o glossário', async () => {
    fetchMock.mockResolvedValue(
      response(200, { translations: [{ text: 'Heart mold' }] }),
    );
    const provider = new DeepLProvider(
      config({ DEEPL_API_KEY: 'abc:fx', DEEPL_GLOSSARY_ID: 'g1' }),
    );
    expect(await provider.translate(['Molde coração'], 'en')).toEqual([
      'Heart mold',
    ]);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api-free.deepl.com/v2/translate');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'DeepL-Auth-Key abc:fx',
    );
    expect(JSON.parse(init.body as string)).toEqual({
      text: ['Molde coração'],
      source_lang: 'PT',
      target_lang: 'EN-US',
      preserve_formatting: true,
      glossary_id: 'g1',
    });
  });

  it('chave paga usa o endereço pago; HTML liga o tratamento de marcações', async () => {
    fetchMock.mockResolvedValue(
      response(200, { translations: [{ text: '<b>x</b>' }] }),
    );
    const provider = new DeepLProvider(config({ DEEPL_API_KEY: 'abc' }));
    await provider.translate(['<b>x</b>'], 'en', { html: true });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.deepl.com/v2/translate');
    expect(JSON.parse(init.body as string).tag_handling).toBe('html');
  });

  it('divide pedidos grandes mantendo a ordem', async () => {
    fetchMock.mockImplementation((_url, init: RequestInit) => {
      const { text } = JSON.parse(init.body as string) as { text: string[] };
      return Promise.resolve(
        response(200, {
          translations: text.map((t) => ({ text: t.length.toString() })),
        }),
      );
    });
    const provider = new DeepLProvider(config({ DEEPL_API_KEY: 'k:fx' }));
    const big = 'a'.repeat(40_000);
    expect(await provider.translate([big, big, 'b'], 'en')).toEqual([
      '40000',
      '40000',
      '1',
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    [456, TranslationQuotaError],
    [429, TranslationUnavailableError],
    [503, TranslationUnavailableError],
    [403, TranslationRejectedError],
    [400, TranslationRejectedError],
  ])('resposta %i vira o erro certo', async (status, errorClass) => {
    fetchMock.mockResolvedValue(response(status, 'erro'));
    const provider = new DeepLProvider(config({ DEEPL_API_KEY: 'k:fx' }));
    await expect(provider.translate(['a'], 'en')).rejects.toBeInstanceOf(
      errorClass,
    );
  });

  it('sem resposta (rede) é falha passageira', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNRESET'));
    const provider = new DeepLProvider(config({ DEEPL_API_KEY: 'k:fx' }));
    await expect(provider.translate(['a'], 'en')).rejects.toBeInstanceOf(
      TranslationUnavailableError,
    );
  });

  it('lê o consumo do mês', async () => {
    fetchMock.mockResolvedValue(
      response(200, { character_count: 1200, character_limit: 500000 }),
    );
    const provider = new DeepLProvider(config({ DEEPL_API_KEY: 'k:fx' }));
    expect(await provider.usage()).toEqual({ used: 1200, limit: 500000 });
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api-free.deepl.com/v2/usage',
    );
  });
});
