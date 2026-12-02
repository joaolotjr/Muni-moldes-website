import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

/**
 * Códigos de recuperação, mostrados uma única vez. A pessoa confirma que guardou
 * antes de seguir: sem eles e sem o celular, só outro administrador destrava a conta.
 */
export function RecoveryCodes({ codes, onDone, doneLabel = 'Continuar' }: { codes: string[]; onDone: () => void; doneLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `Muni Moldes - códigos de recuperação da verificação em duas etapas\nCada código vale uma vez.\n\n${codes.join('\n')}\n`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'muni-moldes-codigos-de-recuperacao.txt' });
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="heading-3">Guarde os códigos de recuperação</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Se perder o celular, entre com um destes códigos no lugar do código do aplicativo. Cada um vale uma
          vez. Eles não aparecem de novo: imprima, baixe ou guarde num gerenciador de senhas.
        </p>
      </div>
      <ol className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-low p-4 font-mono text-[15px] tracking-wider">
        {codes.map((code) => (
          <li key={code} className="text-center">{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn btn-outline btn-plain min-h-11 flex-1 px-4 py-2">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copiados' : 'Copiar'}
        </button>
        <button type="button" onClick={download} className="btn btn-outline btn-plain min-h-11 flex-1 px-4 py-2">
          <Download className="h-4 w-4" />
          Baixar
        </button>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5 accent-primary" />
        Guardei os códigos num lugar seguro
      </label>
      <button type="button" onClick={onDone} disabled={!saved} className="btn btn-primary btn-plain w-full disabled:pointer-events-none disabled:opacity-50">
        {doneLabel}
      </button>
    </div>
  );
}
