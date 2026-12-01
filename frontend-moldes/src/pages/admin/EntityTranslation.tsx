import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import { useTranslationSummary } from '../../hooks/useTranslationSummary';
import { TranslationCard } from '../../components/admin/TranslationCard';
import { TranslationStatusNotice } from '../../components/admin/TranslationStatusNotice';
import { editPath, safeBackPath } from '../../utils/translations';
import type { TranslatableType, Translation } from '../../types';

/** Intervalo e limite da espera pela tradução automática logo depois de salvar. */
const POLL_MS = 2500;
const MAX_POLLS = 12;

/** Versão em inglês de um conteúdo, mostrada logo depois de salvar em português. */
export function EntityTranslation() {
  const { type, id } = useParams<{ type: TranslatableType; id: string }>();
  const [params] = useSearchParams();
  const back = safeBackPath(params.get('voltar')) ?? '/admin/traducoes';
  const { showToast } = useToast();
  const { summary } = useTranslationSummary(true);
  const [rows, setRows] = useState<Translation[] | null>(null);
  const [polls, setPolls] = useState(0);

  useEffect(() => {
    if (!type || !id) return;
    api
      .get<Translation[]>('/translations', { params: { type, entity_id: id } })
      .then(({ data }) => setRows(data))
      .catch((error) => {
        showToast(apiErrorMessage(error, 'Erro ao carregar a versão em inglês.'), 'error');
        setRows([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id, polls]);

  // Enquanto a tradução automática trabalha, busca de novo por alguns segundos.
  const waiting = Boolean(summary?.enabled && rows?.some((row) => row.status === 'pending' && row.attempts < 5));
  useEffect(() => {
    if (!waiting || polls >= MAX_POLLS) return;
    const timer = window.setTimeout(() => setPolls((n) => n + 1), POLL_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, polls]);

  const updateRow = (updated: Translation) =>
    setRows((current) => current?.map((row) => (row.id === updated.id ? updated : row)) ?? null);

  const title = rows?.[0]?.entity_title;
  const toReview = rows?.filter((row) => row.status !== 'reviewed').length ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold tracking-[0.05em] text-ink-soft">Salvo em português</p>
          <h1 className="heading-2 mt-1">Versão em inglês{title ? `: ${title}` : ''}</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Confira como o texto aparece no site em inglês. Corrija o que precisar e aprove; o que ficar sem
            revisão já aparece no site assim mesmo.
          </p>
        </div>
        <Link to={back} className="btn btn-primary btn-plain w-full shrink-0 md:w-auto">
          {toReview === 0 ? <Check className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
          {toReview === 0 ? 'Concluir' : 'Revisar depois'}
        </Link>
      </header>

      <TranslationStatusNotice summary={summary} />

      {rows === null ? (
        <p className="py-10 text-center text-ink-soft">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-line bg-white px-6 py-10 text-center text-ink-soft">
          Este conteúdo não tem texto para traduzir.{' '}
          {type && id && (
            <Link to={editPath(type, id)} className="font-semibold text-primary hover:underline">Voltar à edição</Link>
          )}
        </p>
      ) : (
        rows.map((row) => (
          <TranslationCard
            key={`${row.id}:${row.updated_at}`}
            row={row}
            autoEnabled={summary?.enabled ?? false}
            onUpdated={updateRow}
          />
        ))
      )}
    </div>
  );
}
