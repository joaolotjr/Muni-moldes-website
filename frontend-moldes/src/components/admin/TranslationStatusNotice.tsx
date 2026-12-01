import { AlertTriangle } from 'lucide-react';
import type { TranslationSummary } from '../../types';

const number = new Intl.NumberFormat('pt-BR');

/** Aviso de tradução desligada, ou o consumo da cota do mês. */
export function TranslationStatusNotice({ summary }: { summary: TranslationSummary | null }) {
  if (!summary) return null;
  if (!summary.enabled) {
    return (
      <div className="flex gap-3 rounded-xl border border-line bg-surface-mid px-5 py-4 text-sm">
        <AlertTriangle className="h-5 w-5 shrink-0 text-primary" />
        <p>
          <span className="font-semibold">A tradução automática está desligada.</span> Falta configurar a chave
          da DeepL no servidor. Até lá, o site em inglês mostra o texto em português, e você pode escrever as
          traduções à mão.
        </p>
      </div>
    );
  }
  if (!summary.usage) return null;
  const { used, limit } = summary.usage;
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <span className="font-semibold">Cota de tradução deste mês</span>
        <span className="text-ink-soft">
          {number.format(used)} de {number.format(limit)} caracteres ({percent}%)
        </span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-surface-high"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Cota de tradução usada"
      >
        <div className={`h-full rounded-full ${percent >= 90 ? 'bg-[#ba1a1a]' : 'bg-secondary'}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
