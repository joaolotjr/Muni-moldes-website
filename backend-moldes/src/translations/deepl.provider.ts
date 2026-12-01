import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  TranslationProvider,
  TranslationQuotaError,
  TranslationRejectedError,
  TranslationUnavailableError,
} from './translation-provider';

const FREE_URL = 'https://api-free.deepl.com';
const PRO_URL = 'https://api.deepl.com';
const TIMEOUT_MS = 15_000;
/** A DeepL aceita até 128 KiB por pedido; este limite deixa folga. */
const MAX_BATCH_CHARS = 60_000;

/** Língua de destino na DeepL para cada língua do site. */
const DEEPL_TARGETS: Record<string, string> = { en: 'EN-US' };

/**
 * Tradução pela DeepL (plano gratuito ou pago). A chave do plano gratuito
 * termina em ":fx" e usa um endereço próprio.
 */
@Injectable()
export class DeepLProvider implements TranslationProvider {
  private readonly logger = new Logger(DeepLProvider.name);
  private readonly key: string | undefined;
  private readonly glossaryId: string | undefined;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.key = config.get<string>('DEEPL_API_KEY') || undefined;
    this.glossaryId = config.get<string>('DEEPL_GLOSSARY_ID') || undefined;
    this.baseUrl = this.key?.endsWith(':fx') ? FREE_URL : PRO_URL;
    if (!this.key) {
      this.logger.warn(
        'DEEPL_API_KEY não definida: as traduções ficam pendentes até a chave ser configurada.',
      );
    }
  }

  get enabled(): boolean {
    return Boolean(this.key);
  }

  async translate(
    texts: string[],
    target: string,
    options: { html?: boolean } = {},
  ): Promise<string[]> {
    if (texts.length === 0) return [];
    const targetLang = DEEPL_TARGETS[target];
    if (!targetLang)
      throw new TranslationRejectedError(`língua não suportada: ${target}`);

    // Pedidos menores que o limite da DeepL, mantendo a ordem.
    const result: string[] = [];
    let batch: string[] = [];
    let size = 0;
    for (const text of texts) {
      if (batch.length && size + text.length > MAX_BATCH_CHARS) {
        result.push(...(await this.request(batch, targetLang, options.html)));
        batch = [];
        size = 0;
      }
      batch.push(text);
      size += text.length;
    }
    if (batch.length)
      result.push(...(await this.request(batch, targetLang, options.html)));
    return result;
  }

  async usage(): Promise<{ used: number; limit: number } | null> {
    if (!this.key) return null;
    const res = await this.call('/v2/usage', { method: 'GET' });
    const data = (await res.json()) as {
      character_count: number;
      character_limit: number;
    };
    return { used: data.character_count, limit: data.character_limit };
  }

  private async request(
    texts: string[],
    targetLang: string,
    html?: boolean,
  ): Promise<string[]> {
    const body: Record<string, unknown> = {
      text: texts,
      source_lang: 'PT',
      target_lang: targetLang,
      preserve_formatting: true,
    };
    if (html) body.tag_handling = 'html';
    if (this.glossaryId) body.glossary_id = this.glossaryId;

    const res = await this.call('/v2/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { translations?: { text: string }[] };
    if (!data.translations || data.translations.length !== texts.length) {
      throw new TranslationUnavailableError('resposta inesperada da DeepL');
    }
    return data.translations.map((t) => t.text);
  }

  private async call(path: string, init: RequestInit): Promise<Response> {
    if (!this.key)
      throw new TranslationRejectedError('DEEPL_API_KEY não definida');
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          ...(init.headers ?? {}),
          Authorization: `DeepL-Auth-Key ${this.key}`,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new TranslationUnavailableError(
        `sem resposta da DeepL: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (res.ok) return res;

    const detail = await res.text().catch(() => '');
    const message = `DeepL respondeu ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`;
    // 456: cota do mês esgotada. 429/529/5xx: tentar de novo depois. Demais: pedido recusado.
    if (res.status === 456) throw new TranslationQuotaError(message);
    if (res.status === 429 || res.status === 529 || res.status >= 500) {
      throw new TranslationUnavailableError(message);
    }
    throw new TranslationRejectedError(message);
  }
}
