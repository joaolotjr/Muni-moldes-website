import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, LessThan, Repository } from 'typeorm';
import { Client } from '../clients/entities/client.entity';
import { Collection } from '../collections/entities/collection.entity';
import { NewsPost } from '../news/entities/news-post.entity';
import { Product } from '../products/entities/product.entity';
import { SiteSettings } from '../settings/entities/site-settings.entity';
import {
  ContentTranslation,
  TRANSLATION_STATUSES,
  TranslationStatus,
} from './entities/content-translation.entity';
import { joinMarkdown, splitMarkdown } from './markdown';
import {
  SETTINGS_ENTITY_ID,
  TARGET_LANGS,
  TRANSLATABLE,
  TranslatableTypeName,
  type TargetLang,
} from './translatable';
import type { TranslationProvider } from './translation-provider';
import {
  TRANSLATION_PROVIDER,
  TranslationQuotaError,
  TranslationRejectedError,
} from './translation-provider';

/** Quantas traduções pendentes são enviadas de uma vez. */
const BATCH_SIZE = 40;
/** Intervalo da nova tentativa para o que ficou pendente. */
const RETRY_INTERVAL_MS = 5 * 60_000;
/** Depois disso, a tradução só é refeita quando alguém pedir no painel. */
const MAX_ATTEMPTS = 5;

type Source = Record<string, unknown>;

/**
 * Traduções do conteúdo do site. O português continua sendo o original, gravado
 * na própria entidade. Ao salvar, cada campo traduzível é comparado com o texto
 * que gerou a tradução; se mudou, a tradução volta para a fila e é refeita em
 * segundo plano, sem atrasar quem salvou.
 */
@Injectable()
export class TranslationsService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(TranslationsService.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | null = null;
  /** Cota do mês esgotada: não tenta de novo até esta data. */
  private pausedUntil = 0;

  constructor(
    @InjectRepository(ContentTranslation)
    private readonly repository: Repository<ContentTranslation>,
    @Inject(TRANSLATION_PROVIDER)
    private readonly provider: TranslationProvider,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap() {
    // Conteúdo criado antes das traduções (ou alterado direto no banco) entra na fila.
    await this.backfill().catch((error) =>
      this.logger.error(`Falha ao preparar as traduções: ${String(error)}`),
    );
    // O que ficou na fila de antes (sem chave, cota, falha) é traduzido já, sem
    // esperar a primeira rodada periódica.
    void this.processPending();
    this.timer = setInterval(
      () => void this.processPending(),
      RETRY_INTERVAL_MS,
    );
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  get enabled(): boolean {
    return this.provider.enabled;
  }

  // ---------------------------------------------------------------- gravação

  /**
   * Chamado depois de salvar um conteúdo. Campos que não vieram em `source` não
   * são tocados; campo vazio apaga a tradução.
   */
  async sync(
    type: TranslatableTypeName,
    id: string,
    source: object,
  ): Promise<void> {
    try {
      const changed = await this.compare(type, id, source as Source);
      if (changed) this.schedule();
    } catch (error) {
      // O conteúdo já foi salvo; a conferência geral (backfill) corrige depois.
      this.logger.error(
        `Falha ao registrar tradução de ${type} ${id}: ${String(error)}`,
      );
    }
  }

  /** Conteúdo excluído: as traduções saem junto. */
  async remove(type: TranslatableTypeName, id: string): Promise<void> {
    await this.repository
      .delete({ entity_type: type, entity_id: id })
      .catch((error) =>
        this.logger.error(
          `Falha ao apagar traduções de ${type} ${id}: ${String(error)}`,
        ),
      );
  }

  /** Confere todo o conteúdo do site e põe na fila o que faltar traduzir. */
  async backfill(): Promise<{ queued: number }> {
    let queued = 0;
    const add = async (
      type: TranslatableTypeName,
      id: string,
      source: Source,
    ) => {
      if (await this.compare(type, id, source)) queued++;
    };
    for (const p of await this.dataSource.getRepository(Product).find())
      await add('product', p.id, p as unknown as Source);
    for (const c of await this.dataSource.getRepository(Collection).find())
      await add('collection', c.id, c as unknown as Source);
    for (const n of await this.dataSource.getRepository(NewsPost).find())
      await add('news', n.id, n as unknown as Source);
    for (const c of await this.dataSource.getRepository(Client).find())
      await add('client', c.id, c as unknown as Source);
    const settings = await this.dataSource
      .getRepository(SiteSettings)
      .findOne({ where: { id: 1 } });
    if (settings) await add('settings', SETTINGS_ENTITY_ID, settings.data);
    if (queued) this.schedule();
    return { queued };
  }

  /** Grava o que mudou. Devolve true se algum campo foi para a fila. */
  private async compare(
    type: TranslatableTypeName,
    id: string,
    source: Source,
  ): Promise<boolean> {
    const fields = Object.keys(TRANSLATABLE[type].fields).filter(
      (f) => f in source,
    );
    if (fields.length === 0) return false;
    const existing = await this.repository.find({
      where: { entity_type: type, entity_id: id, field: In(fields) },
    });
    let queued = false;
    for (const lang of TARGET_LANGS) {
      for (const field of fields) {
        const raw = source[field];
        const text = typeof raw === 'string' ? raw.trim() : '';
        const row = existing.find((r) => r.field === field && r.lang === lang);
        if (!text) {
          if (row) await this.repository.delete(row.id);
          continue;
        }
        if (row && row.source_text === text) continue;
        if (row) {
          // Revisada: o texto aprovado continua no site até alguém revisar de novo.
          // Automática: o texto velho não vale mais; até traduzir, o site mostra o português.
          const status: TranslationStatus =
            row.status === 'reviewed' || row.status === 'stale'
              ? 'stale'
              : 'pending';
          await this.repository.update(row.id, {
            source_text: text,
            status,
            text: status === 'stale' ? row.text : null,
            attempts: 0,
            last_error: null,
          });
        } else {
          await this.repository.insert({
            entity_type: type,
            entity_id: id,
            field,
            lang,
            source_text: text,
            status: 'pending',
            text: null,
          });
        }
        queued = true;
      }
    }
    return queued;
  }

  // ---------------------------------------------------------------- tradução

  /** Roda a fila em segundo plano. Pedidos durante uma rodada não iniciam outra. */
  private schedule() {
    void this.processPending();
  }

  /** Traduz o que estiver na fila. Seguro chamar várias vezes: uma rodada por vez. */
  processPending(): Promise<void> {
    if (!this.running) {
      this.running = this.runQueue()
        .catch((error) =>
          this.logger.error(`Falha na fila de traduções: ${String(error)}`),
        )
        .finally(() => {
          this.running = null;
        });
    }
    return this.running;
  }

  private async runQueue(): Promise<void> {
    if (!this.provider.enabled || Date.now() < this.pausedUntil) return;
    for (;;) {
      // Só as pendentes. As revisadas com o português alterado (stale) mantêm o
      // texto aprovado até alguém revisar ou pedir uma nova tradução no painel.
      const rows = await this.repository.find({
        where: { status: 'pending', attempts: LessThan(MAX_ATTEMPTS) },
        order: { updated_at: 'ASC' },
        take: BATCH_SIZE,
      });
      if (rows.length === 0) return;
      const stop = await this.translateRows(rows);
      if (stop) return;
    }
  }

  /** Traduz um lote. Devolve true quando a fila deve parar (cota, falha geral). */
  private async translateRows(rows: ContentTranslation[]): Promise<boolean> {
    const byLang = new Map<string, ContentTranslation[]>();
    for (const row of rows)
      byLang.set(row.lang, [...(byLang.get(row.lang) ?? []), row]);

    for (const [lang, group] of byLang) {
      const plain = group.filter((r) => this.formatOf(r) === 'text');
      const markdown = group.filter((r) => this.formatOf(r) === 'markdown');
      try {
        if (plain.length) {
          const out = await this.provider.translate(
            plain.map((r) => r.source_text),
            lang,
          );
          await Promise.all(plain.map((r, i) => this.saveResult(r, out[i])));
        }
        for (const row of markdown) {
          const parts = splitMarkdown(row.source_text);
          const html = parts.filter((p) => p.html).map((p) => p.html);
          const out = await this.provider.translate(html, lang, { html: true });
          await this.saveResult(row, joinMarkdown(parts, out));
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await this.repository.increment(
          { id: In(group.map((r) => r.id)) },
          'attempts',
          1,
        );
        await this.repository.update(
          { id: In(group.map((r) => r.id)) },
          { last_error: message.slice(0, 300) },
        );
        if (error instanceof TranslationQuotaError) {
          // Só volta a tentar no começo do mês seguinte (a cota da DeepL é mensal).
          const now = new Date();
          this.pausedUntil = Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth() + 1,
            1,
          );
          this.logger.warn(
            'Cota de tradução do mês esgotada; as traduções ficam pendentes.',
          );
        } else {
          this.logger.warn(`Tradução falhou: ${message}`);
        }
        // Pedido recusado afeta só este lote; nos demais casos, espera a próxima rodada.
        return !(error instanceof TranslationRejectedError);
      }
    }
    return false;
  }

  private async saveResult(row: ContentTranslation, text: string) {
    // Se o português mudou durante a tradução, o resultado não vale mais.
    await this.repository.update(
      { id: row.id, source_text: row.source_text, status: 'pending' },
      { text, status: 'auto', last_error: null },
    );
  }

  private formatOf(row: Pick<ContentTranslation, 'entity_type' | 'field'>) {
    const type = TRANSLATABLE[row.entity_type as TranslatableTypeName];
    const fields = type?.fields as
      Record<string, { format: string }> | undefined;
    return fields?.[row.field]?.format ?? 'text';
  }

  // ---------------------------------------------------------------- leitura no site

  /**
   * Substitui os campos traduzíveis pela versão na língua pedida. Sem tradução
   * pronta, o campo fica em português. Devolve cópias; as entidades não mudam.
   */
  async overlay<T extends { id: string }>(
    type: TranslatableTypeName,
    items: T[],
    lang: TargetLang,
  ): Promise<T[]> {
    if (items.length === 0) return items;
    const map = await this.translationsFor(
      type,
      items.map((i) => i.id),
      lang,
    );
    return items.map((item) => this.apply(item, map.get(item.id)));
  }

  async overlayOne<T extends { id: string }>(
    type: TranslatableTypeName,
    item: T,
    lang: TargetLang,
  ): Promise<T> {
    const [result] = await this.overlay(type, [item], lang);
    return result;
  }

  /** Configurações do site: objeto chave → texto. */
  async overlaySettings(
    data: Record<string, string>,
    lang: TargetLang,
  ): Promise<Record<string, string>> {
    const map = await this.translationsFor(
      'settings',
      [SETTINGS_ENTITY_ID],
      lang,
    );
    return this.apply(data, map.get(SETTINGS_ENTITY_ID));
  }

  /** Produtos levam junto o nome das categorias. */
  async overlayProducts<
    T extends {
      id: string;
      collection?: Collection | null;
      collections?: Collection[];
    },
  >(items: T[], lang: TargetLang): Promise<T[]> {
    const translated = await this.overlay('product', items, lang);
    const collectionIds = new Set<string>();
    for (const p of translated) {
      if (p.collection) collectionIds.add(p.collection.id);
      for (const c of p.collections ?? []) collectionIds.add(c.id);
    }
    if (collectionIds.size === 0) return translated;
    const names = await this.translationsFor(
      'collection',
      [...collectionIds],
      lang,
    );
    return translated.map((p) => ({
      ...p,
      collection: p.collection
        ? this.apply(p.collection, names.get(p.collection.id))
        : p.collection,
      collections: p.collections?.map((c) => this.apply(c, names.get(c.id))),
    }));
  }

  private async translationsFor(
    type: TranslatableTypeName,
    ids: string[],
    lang: string,
  ) {
    const rows = await this.repository.find({
      where: {
        entity_type: type,
        entity_id: In(ids),
        lang,
        status: In(['auto', 'reviewed', 'stale']),
      },
    });
    const map = new Map<string, Map<string, string>>();
    for (const row of rows) {
      if (!row.text) continue;
      if (!map.has(row.entity_id)) map.set(row.entity_id, new Map());
      map.get(row.entity_id)!.set(row.field, row.text);
    }
    return map;
  }

  private apply<T extends object>(
    item: T,
    fields: Map<string, string> | undefined,
  ): T {
    if (!fields) return item;
    const copy = { ...item } as Record<string, unknown>;
    for (const [field, text] of fields) {
      // Só substitui o que ainda tem texto em português.
      const current = copy[field];
      if (typeof current === 'string' && current.trim()) copy[field] = text;
    }
    return copy as T;
  }

  // ---------------------------------------------------------------- painel

  async list(filters: {
    types: TranslatableTypeName[];
    status?: TranslationStatus;
    lang?: string;
    entityId?: string;
  }) {
    if (filters.types.length === 0) return [];
    const where = {
      entity_type: In(filters.types),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.lang ? { lang: filters.lang } : {}),
      ...(filters.entityId ? { entity_id: filters.entityId } : {}),
    };
    const rows = await this.repository.find({
      where,
      order: { updated_at: 'DESC' },
      take: 500,
    });
    const titles = await this.titlesFor(rows);
    const result = rows.map((row) => {
      const type = TRANSLATABLE[row.entity_type as TranslatableTypeName];
      const fields = type?.fields as
        Record<string, { label: string }> | undefined;
      return {
        ...row,
        entity_title: titles.get(`${row.entity_type}:${row.entity_id}`) ?? null,
        type_label: type?.label ?? row.entity_type,
        field_label: fields?.[row.field]?.label ?? row.field,
        field_position: fields ? Object.keys(fields).indexOf(row.field) : 0,
      };
    });
    // Um conteúdo só: na ordem dos campos do formulário.
    if (filters.entityId)
      result.sort((x, y) => x.field_position - y.field_position);
    return result;
  }

  /** Contagem por situação, para o aviso de "traduções a revisar". */
  async counts(
    types: TranslatableTypeName[],
  ): Promise<Record<TranslationStatus, number>> {
    const result: Record<TranslationStatus, number> = {
      pending: 0,
      auto: 0,
      reviewed: 0,
      stale: 0,
    };
    if (types.length === 0) return result;
    for (const status of TRANSLATION_STATUSES) {
      result[status] = await this.repository.count({
        where: { entity_type: In(types), status },
      });
    }
    return result;
  }

  async findOne(id: string): Promise<ContentTranslation> {
    const row = await this.repository.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Tradução não encontrada.');
    return row;
  }

  /** Aprova a tradução, com o texto corrigido quando enviado. */
  async review(
    id: string,
    text: string | undefined,
    reviewer: string | null,
  ): Promise<ContentTranslation> {
    const row = await this.findOne(id);
    const finalText = (text ?? row.text ?? '').trim();
    if (!finalText)
      throw new BadRequestException(
        'Não há texto traduzido para aprovar. Escreva a tradução.',
      );
    await this.repository.update(row.id, {
      text: finalText,
      status: 'reviewed',
      reviewed_by: reviewer,
      last_error: null,
    });
    return this.findOne(id);
  }

  /** Descarta a tradução atual e pede uma nova ao tradutor automático. */
  async retranslate(id: string): Promise<ContentTranslation> {
    const row = await this.findOne(id);
    await this.repository.update(row.id, {
      status: 'pending',
      text: null,
      attempts: 0,
      last_error: null,
    });
    this.pausedUntil = 0;
    await this.processPending();
    return this.findOne(id);
  }

  async usage() {
    try {
      return {
        enabled: this.provider.enabled,
        usage: await this.provider.usage(),
      };
    } catch (error) {
      return {
        enabled: this.provider.enabled,
        usage: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /** Nome de cada conteúdo, para o painel mostrar a que a tradução pertence. */
  private async titlesFor(rows: ContentTranslation[]) {
    const titles = new Map<string, string>();
    const idsOf = (type: string) => [
      ...new Set(
        rows.filter((r) => r.entity_type === type).map((r) => r.entity_id),
      ),
    ];
    const load = async <E extends { id: string }>(
      type: string,
      entity: new () => E,
      title: (e: E) => string,
    ) => {
      const ids = idsOf(type);
      if (!ids.length) return;
      const found = await this.dataSource
        .getRepository<E>(entity)
        .findBy({ id: In(ids) } as never);
      for (const e of found) titles.set(`${type}:${e.id}`, title(e));
    };
    await load('product', Product, (p) => p.name);
    await load('collection', Collection, (c) => c.name);
    await load('news', NewsPost, (n) => n.title);
    await load('client', Client, (c) => c.name);
    if (idsOf('settings').length)
      titles.set(`settings:${SETTINGS_ENTITY_ID}`, TRANSLATABLE.settings.label);
    return titles;
  }
}
