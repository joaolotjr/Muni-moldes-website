import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ExternalLink, Languages } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import { useSessionUser } from '../../services/session';
import { useTranslationSummary } from '../../hooks/useTranslationSummary';
import { TranslationCard } from '../../components/admin/TranslationCard';
import { TranslationStatusNotice } from '../../components/admin/TranslationStatusNotice';
import { editPath, translatablePermissions } from '../../utils/translations';
import {
  translationStatusLabels,
  type TranslatableType,
  type Translation,
  type TranslationStatus,
} from '../../types';

const tabs: TranslationStatus[] = ['auto', 'stale', 'pending', 'reviewed'];

const typeLabels: Record<TranslatableType, string> = {
  product: 'Produtos',
  collection: 'Categorias',
  news: 'Notícias',
  settings: 'Textos do site',
  client: 'Clientes e parceiros',
};

const emptyMessages: Record<TranslationStatus, string> = {
  auto: 'Nenhuma tradução esperando revisão.',
  stale: 'Nenhuma tradução revisada com o português alterado depois.',
  pending: 'Nada na fila de tradução.',
  reviewed: 'Nenhuma tradução revisada ainda.',
};

export function TranslationsReview() {
  const user = useSessionUser();
  const { showToast } = useToast();
  const { summary } = useTranslationSummary(true);
  const [status, setStatus] = useState<TranslationStatus>('auto');
  const [type, setType] = useState<'' | TranslatableType>('');
  const [rows, setRows] = useState<Translation[]>([]);
  const [loading, setLoading] = useState(true);

  const allowedTypes = useMemo(
    () =>
      (Object.keys(translatablePermissions) as TranslatableType[]).filter((t) =>
        user?.permissions.includes(translatablePermissions[t]),
      ),
    [user],
  );

  const changeStatus = (next: TranslationStatus) => {
    if (next === status) return;
    setLoading(true);
    setStatus(next);
  };
  const changeType = (next: '' | TranslatableType) => {
    setLoading(true);
    setType(next);
  };

  useEffect(() => {
    api
      .get<Translation[]>('/translations', { params: { status, type: type || undefined } })
      .then(({ data }) => setRows(data))
      .catch((error) => showToast(apiErrorMessage(error, 'Erro ao carregar as traduções.'), 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, type]);

  const groups = useMemo(() => {
    const map = new Map<string, Translation[]>();
    for (const row of rows) {
      const key = `${row.entity_type}:${row.entity_id}`;
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return [...map.values()];
  }, [rows]);

  const updateRow = (updated: Translation) =>
    setRows((current) => current.map((row) => (row.id === updated.id ? updated : row)));

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header>
        <p className="eyebrow">Sistema</p>
        <h1 className="heading-2 mt-1.5">Traduções</h1>
        <p className="mt-2 max-w-3xl text-sm leading-[1.7] text-ink-soft sm:text-base">
          O site em inglês usa a tradução automática do que é escrito em português. Confira cada texto e
          corrija o que precisar: o que você aprovar não é trocado por outra tradução automática.
        </p>
      </header>

      <TranslationStatusNotice summary={summary} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0" role="tablist" aria-label="Situação">
          {tabs.map((tab) => {
            const active = status === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => changeStatus(tab)}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-cocoa bg-cocoa text-surface'
                    : 'border-line bg-white text-ink-soft hover:border-primary hover:text-primary'
                }`}
              >
                {translationStatusLabels[tab]}
                {summary && (
                  <span className={`font-mono text-[11px] ${active ? 'text-primary-soft' : 'text-outline'}`}>
                    {summary.counts[tab]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {allowedTypes.length > 1 && (
          <div className="relative w-full sm:w-52">
            <select
              value={type}
              onChange={(e) => changeType(e.target.value as '' | TranslatableType)}
              aria-label="Filtrar por tipo de conteúdo"
              className="input h-10 appearance-none bg-white py-2 pr-9 text-sm"
            >
              <option value="">Todos os tipos</option>
              {allowedTypes.map((t) => (
                <option key={t} value={t}>{typeLabels[t]}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
          </div>
        )}
      </div>

      {loading ? (
        <p className="py-12 text-center text-sm text-ink-soft">Carregando traduções...</p>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-line bg-white px-6 py-14 text-center">
          <Languages className="h-7 w-7 text-outline" />
          <p className="mt-3 font-serif text-lg font-semibold">{emptyMessages[status]}</p>
        </div>
      ) : (
        groups.map((group) => {
          const first = group[0];
          return (
            <section key={`${first.entity_type}:${first.entity_id}`} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold sm:text-xl">
                  <span className="mr-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-outline">
                    {first.type_label}
                  </span>
                  {first.entity_title ?? 'Conteúdo excluído'}
                </h2>
                <Link
                  to={editPath(first.entity_type, first.entity_id)}
                  className="inline-flex min-h-10 items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-[0.08em] text-primary hover:underline"
                >
                  Editar em português
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
              {group.map((row) => (
                <TranslationCard
                  key={`${row.id}:${row.updated_at}`}
                  row={row}
                  autoEnabled={summary?.enabled ?? false}
                  onUpdated={updateRow}
                />
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
