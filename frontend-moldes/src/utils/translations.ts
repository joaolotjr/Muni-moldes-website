import type { Permission } from '../config/permissions';
import { api } from '../services/api';
import type { TranslatableType, Translation, TranslationSummary } from '../types';

/** Permissão necessária para revisar cada tipo (igual a translatable.ts no backend). */
export const translatablePermissions: Record<TranslatableType, Permission> = {
  product: 'products',
  collection: 'collections',
  news: 'news',
  settings: 'settings',
  client: 'clients',
};

export const canReviewTranslations = (permissions: Permission[] | undefined) =>
  Object.values(translatablePermissions).some((p) => permissions?.includes(p));

/** Onde editar o conteúdo em português. */
export function editPath(type: TranslatableType, id: string): string {
  switch (type) {
    case 'product':
      return `/admin/produtos/${id}`;
    case 'collection':
      return `/admin/colecoes/${id}`;
    case 'news':
      return `/admin/noticias/${id}`;
    case 'client':
      return `/admin/clientes/${id}`;
    case 'settings':
      return '/admin/configuracoes';
  }
}

export function reviewPath(type: TranslatableType, id: string, back: string): string {
  return `/admin/traducoes/${type}/${encodeURIComponent(id)}?voltar=${encodeURIComponent(back)}`;
}

/** Só aceita voltar para dentro do painel. */
export function safeBackPath(value: string | null): string | null {
  return value && /^\/admin(\/[\w\-/]*)?$/.test(value) ? value : null;
}

/** Avisa o menu lateral para atualizar o número de traduções a revisar. */
export const TRANSLATIONS_CHANGED = 'translations:changed';
export const notifyTranslationsChanged = () => window.dispatchEvent(new Event(TRANSLATIONS_CHANGED));

/**
 * Depois de salvar: se o conteúdo tem tradução a conferir, devolve o endereço da
 * versão em inglês; senão, `fallback`. Qualquer falha aqui não atrapalha quem salvou.
 */
export async function pathAfterSave(type: TranslatableType, id: string, fallback: string): Promise<string> {
  try {
    const [{ data: summary }, { data: rows }] = await Promise.all([
      api.get<TranslationSummary>('/translations/summary'),
      api.get<Translation[]>('/translations', { params: { type, entity_id: id } }),
    ]);
    notifyTranslationsChanged();
    if (!summary.enabled) return fallback;
    return rows.some((row) => row.status !== 'reviewed') ? reviewPath(type, id, fallback) : fallback;
  } catch {
    return fallback;
  }
}
