import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Languages } from 'lucide-react';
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

/** Todas as traduções do site, por situação, para revisar em sequência. */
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

  // A carga começa no clique do filtro (setLoading), não dentro do efeito.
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

  // Agrupadas por conteúdo, na ordem em que aparecem.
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
        <h1 className="heading-2">Traduções</h1>
        <p className="mt-2 max-w-3xl text-ink-soft">
          O site em inglês usa a tradução automática do que é escrito em português. Confira cada texto e
          corrija o que precisar: o que você aprovar não é trocado por outra tradução automática.
        </p>
      </header>

      <TranslationStatusNotice summary={summary} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Situação">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={status === tab}
              onClick={() => changeStatus(tab)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                status === tab ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-primary'
              }`}
            >
              {translationStatusLabels[tab]}
              {summary && <span className="ml-2 opacity-80">{summary.counts[tab]}</span>}
            </button>
          ))}
        </div>
        {allowedTypes.length > 1 && (
          <label className="flex items-center gap-3 text-sm text-ink-soft">
            Mostrar
            <select
              value={type}
              onChange={(e) => changeType(e.target.value as '' | TranslatableType)}
              className="input min-h-11 w-auto cursor-pointer bg-white py-2"
            >
              <option value="">Tudo</option>
              {allowedTypes.map((t) => (
                <option key={t} value={t}>{typeLabels[t]}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {loading ? (
        <p className="py-10 text-center text-ink-soft">Carregando traduções...</p>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-line bg-white px-6 py-12 text-center">
          <Languages className="h-8 w-8 text-outline" />
          <p className="mt-3 font-serif text-lg font-semibold">{emptyMessages[status]}</p>
        </div>
      ) : (
        groups.map((group) => {
          const first = group[0];
          return (
            <section key={`${first.entity_type}:${first.entity_id}`} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold">
                  <span className="mr-2 text-sm font-sans font-semibold tracking-[0.05em] text-ink-soft">{first.type_label}</span>
                  {first.entity_title ?? 'Conteúdo excluído'}
                </h2>
                <Link to={editPath(first.entity_type, first.entity_id)} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
                  Editar em português
                  <ExternalLink className="h-4 w-4" />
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
