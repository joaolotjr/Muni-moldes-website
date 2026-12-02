import { useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import type { TwoFactorSetupData } from '../../types';
import { CodeInput } from './CodeInput';

interface Props<T> {
  /** Rota que gera o QR code (no login ou na Minha conta). */
  startPath: string;
  /** Rota que confere o primeiro código e liga o 2FA. */
  confirmPath: string;
  onConfirmed: (result: T) => void;
  /** Erro que obriga a recomeçar (ex.: login pendente vencido). */
  onFatal?: (message: string) => void;
}

/** Configuração do aplicativo autenticador: QR code, chave para digitar e o primeiro código. */
export function TwoFactorSetup<T>({ startPath, confirmPath, onConfirmed, onFatal }: Props<T>) {
  const [data, setData] = useState<TwoFactorSetupData | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api
      .post<TwoFactorSetupData>(startPath)
      .then(({ data }) => setData(data))
      .catch((err) => (onFatal ?? setError)(apiErrorMessage(err, 'Não foi possível começar a configuração.')));
    // Uma vez ao abrir: cada chamada gera um segredo novo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const { data: result } = await api.post<T>(confirmPath, { code });
      onConfirmed(result);
    } catch (err) {
      setError(apiErrorMessage(err, 'Código incorreto.'));
      setCode('');
    } finally {
      setSending(false);
    }
  };

  if (!data) {
    return error ? (
      <p role="alert" className="text-sm text-[#93000a]">{error}</p>
    ) : (
      <p className="flex items-center gap-2 py-6 text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" /> Gerando o código QR...</p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <ol className="flex flex-col gap-4 text-sm leading-relaxed text-ink-soft">
        <li>
          <span className="font-semibold text-ink">1. Instale um aplicativo autenticador</span> no celular, se ainda
          não tiver: Google Authenticator, Microsoft Authenticator, 1Password ou Aegis.
        </li>
        <li>
          <span className="font-semibold text-ink">2. Leia o código QR</span> com o aplicativo.
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(data.qr_svg)}`}
            alt="Código QR para o aplicativo autenticador"
            className="mx-auto mt-3 h-48 w-48 rounded-lg border border-line bg-white p-2"
          />
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-primary">Não consigo ler o código QR</summary>
            <p className="mt-1">No aplicativo, escolha digitar a chave e use:</p>
            <p className="mt-2 select-all break-all rounded-lg bg-surface-low px-3 py-2 text-center font-mono text-base tracking-wider text-ink">{data.secret}</p>
          </details>
        </li>
        <li>
          <label htmlFor="setup-code" className="font-semibold text-ink">3. Digite o código de 6 dígitos</label> que
          aparece no aplicativo.
        </li>
      </ol>
      <CodeInput id="setup-code" value={code} onChange={setCode} required autoFocus />
      {error && <p role="alert" className="-mt-2 text-sm text-[#93000a]">{error}</p>}
      <button type="submit" disabled={sending || code.replace(/\s/g, '').length !== 6} className="btn btn-primary btn-plain w-full disabled:pointer-events-none disabled:opacity-60">
        {sending && <Loader2 className="h-4 w-4 animate-spin" />}
        Ativar
      </button>
    </form>
  );
}
