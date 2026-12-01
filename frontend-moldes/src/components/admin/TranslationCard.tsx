import { useState } from 'react';
import { Check, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { notifyTranslationsChanged } from '../../utils/translations';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { translationStatusLabels, type Translation, type TranslationStatus } from '../../types';

const statusTone: Record<TranslationStatus, string> = {
  auto: 'bg-primary-soft/40 text-primary-dark',
  stale: 'bg-[#ffdad6] text-[#93000a]',
  pending: 'bg-surface-high text-ink-soft',
  reviewed: 'bg-secondary-soft/50 text-secondary',
};

const labelClass = 'mb-2 block text-[13px] font-semibold tracking-[0.05em] text-ink-soft';

interface Props {
  row: Translation;
  /** Falso sem a chave da DeepL: "Traduzir de novo" fica desligado. */
  autoEnabled: boolean;
  onUpdated: (row: Translation) => void;
  /** Esconde o nome do conteúdo quando a tela já mostra (versão em inglês de um item). */
  showTitle?: boolean;
}

/**
 * Um campo: o português ao lado da tradução, que pode ser corrigida e aprovada.
 * Use `key={row.id + row.updated_at}` para recomeçar quando a tradução mudar no servidor.
 */
export function TranslationCard({ row, autoEnabled, onUpdated, showTitle = false }: Props) {
  const [text, setText] = useState(row.text ?? '');
  const [busy, setBusy] = useState<'review' | 'retranslate' | null>(null);
  const [writing, setWriting] = useState(false);
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const dirty = text.trim() !== (row.text ?? '').trim();
  const long = row.source_text.length > 180 || row.source_text.includes('\n');
  const rows = long ? Math.min(14, Math.max(5, Math.ceil(row.source_text.length / 70))) : 2;
  const fieldId = `translation-${row.id}`;

  const review = async () => {
    setBusy('review');
    try {
      const { data } = await api.put<Translation>(`/translations/${row.id}`, dirty ? { text } : {});
      onUpdated({ ...row, ...data });
      setText(data.text ?? '');
      notifyTranslationsChanged();
      showToast(dirty ? 'Correção salva e aprovada.' : 'Tradução aprovada.', 'success');
    } catch (error) {
      showToast(apiErrorMessage(error, 'Erro ao salvar a tradução.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const retranslate = async () => {
    setBusy('retranslate');
    try {
      const { data } = await api.post<Translation>(`/translations/${row.id}/retranslate`);
      onUpdated({ ...row, ...data });
      setText(data.text ?? '');
      notifyTranslationsChanged();
      if (data.status === 'pending') showToast('Pedido na fila. A tradução aparece em instantes.', 'success');
    } catch (error) {
      showToast(apiErrorMessage(error, 'Erro ao pedir a tradução.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const askRetranslate = () => {
    if (row.status !== 'reviewed' && row.status !== 'stale') return void retranslate();
    confirm({
      title: 'Traduzir de novo',
      message: 'A tradução revisada será trocada por uma nova tradução automática, que precisará ser revisada outra vez.',
      confirmText: 'Traduzir de novo',
      onConfirm: retranslate,
    });
  };

  return (
    <article className="rounded-xl border border-line bg-white p-4 sm:p-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {showTitle && row.entity_title && <span className="text-ink-soft">{row.entity_title} · </span>}
          {row.field_label}
        </h3>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone[row.status]}`}>
          {translationStatusLabels[row.status]}
        </span>
      </header>

      {row.status === 'stale' && (
        <p className="mb-4 rounded-lg bg-surface-mid px-4 py-3 text-sm text-ink-soft">
          O português foi alterado depois desta revisão. O site continua mostrando o inglês abaixo até você
          aprovar de novo ou pedir uma nova tradução.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className={labelClass}>Português</p>
          <p className="whitespace-pre-wrap rounded-lg bg-surface px-4 py-3 text-[15px] leading-relaxed">{row.source_text}</p>
        </div>
        <div>
          <label htmlFor={fieldId} className={labelClass}>Inglês</label>
          {row.status === 'pending' && !text && !writing ? (
            <p className="flex min-h-12 items-center gap-2 rounded-lg border border-dashed border-line px-4 py-3 text-sm text-ink-soft">
              {autoEnabled && row.attempts < 5 && <Loader2 className="h-4 w-4 animate-spin" />}
              {autoEnabled ? 'Aguardando a tradução automática.' : 'Tradução automática desligada.'}
              <button type="button" onClick={() => setWriting(true)} className="ml-auto font-semibold text-primary hover:underline">
                Escrever
              </button>
            </p>
          ) : (
            <textarea
              id={fieldId}
              rows={rows}
              lang="en"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="input resize-y bg-white text-[15px] leading-relaxed"
            />
          )}
        </div>
      </div>

      {row.last_error && row.status === 'pending' && (
        <p className="mt-3 text-sm text-[#93000a]">Última tentativa falhou: {row.last_error}</p>
      )}

      <footer className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {row.reviewed_by && row.status === 'reviewed' && !dirty && (
          <span className="mr-auto text-sm text-ink-soft">Revisada por {row.reviewed_by}</span>
        )}
        <button
          type="button"
          onClick={askRetranslate}
          disabled={!autoEnabled || busy !== null}
          title={autoEnabled ? 'Pedir outra tradução automática' : 'A tradução automática está desligada'}
          className="btn btn-outline btn-plain min-h-11 px-4 py-2 disabled:pointer-events-none disabled:opacity-50"
        >
          {busy === 'retranslate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Traduzir de novo
        </button>
        <button
          type="button"
          onClick={review}
          disabled={busy !== null || !text.trim() || (row.status === 'reviewed' && !dirty)}
          className="btn btn-primary btn-plain min-h-11 px-4 py-2 disabled:pointer-events-none disabled:opacity-50"
        >
          {busy === 'review' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {dirty ? 'Salvar correção' : 'Aprovar'}
        </button>
      </footer>
    </article>
  );
}
