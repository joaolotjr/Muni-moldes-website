import { History } from 'lucide-react';

const when = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

interface DraftNoticeProps {
  draft: { savedAt: number } | null;
  onRestore: () => void;
  onDiscard: () => void;
}

/** Aviso de rascunho não salvo no topo do formulário, com recuperar e descartar. */
export function DraftNotice({ draft, onRestore, onDiscard }: DraftNoticeProps) {
  if (!draft) return null;
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-soft/15 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex gap-3">
        <History className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="font-medium">Há alterações não salvas de {when.format(draft.savedAt)}.</p>
          <p className="text-sm text-ink-soft">
            Ficaram guardadas neste navegador. Fotos escolhidas e não enviadas não entram no rascunho.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={onDiscard} className="btn btn-outline min-h-10 px-4 text-xs">
          Descartar
        </button>
        <button type="button" onClick={onRestore} className="btn btn-primary min-h-10 px-4 text-xs">
          Recuperar
        </button>
      </div>
    </div>
  );
}
