import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import type { TwoFactorStatus } from '../../types';
import { CodeInput } from './CodeInput';
import { RecoveryCodes } from './RecoveryCodes';
import { TwoFactorSetup } from './TwoFactorSetup';

type Mode = 'idle' | 'setup' | 'codes' | 'newCodes' | 'disable';

/** Verificação em duas etapas na Minha conta: ativar, gerar códigos novos, desativar. */
export function TwoFactorSection() {
  const { showToast } = useToast();
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get<TwoFactorStatus>('/auth/2fa')
      .then(({ data }) => setStatus(data))
      .catch(() => setStatus(null));

  useEffect(() => {
    void load();
  }, []);

  const finish = () => {
    setMode('idle');
    setCodes([]);
    setCode('');
    void load();
  };

  /** Ações que pedem o código do aplicativo para confirmar. */
  const submitWithCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'newCodes') {
        const { data } = await api.post<{ recovery_codes: string[] }>('/auth/2fa/recovery-codes', { code });
        setCodes(data.recovery_codes);
        setMode('codes');
      } else {
        await api.post('/auth/2fa/disable', { code });
        showToast('Verificação em duas etapas desativada.', 'success');
        finish();
      }
    } catch (error) {
      showToast(apiErrorMessage(error, 'Código incorreto.'), 'error');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  if (!status) return null;

  return (
    <section className="panel flex flex-col gap-5" aria-labelledby="two-factor-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="two-factor-title" className="heading-3">Verificação em duas etapas</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Além da senha, o login pede um código do aplicativo autenticador do seu celular. Quem descobrir a
            sua senha não entra sem o celular.
          </p>
        </div>
        <span
          className={`status-chip ${status.enabled ? 'bg-secondary-soft text-secondary-dark' : 'border border-line bg-surface text-outline'}`}
        >
          {status.enabled ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
          {status.enabled ? 'Ativa' : 'Desativada'}
        </span>
      </div>

      {!status.available ? (
        <p className="rounded-lg bg-surface-low px-4 py-3 text-sm text-ink-soft">
          O servidor ainda não está configurado para a verificação em duas etapas (falta a chave
          TOTP_ENCRYPTION_KEY).
        </p>
      ) : mode === 'setup' ? (
        <TwoFactorSetup<{ recovery_codes: string[] }>
          startPath="/auth/2fa/setup"
          confirmPath="/auth/2fa/confirm"
          onConfirmed={(result) => {
            setCodes(result.recovery_codes);
            setMode('codes');
            showToast('Verificação em duas etapas ativada!', 'success');
          }}
        />
      ) : mode === 'codes' ? (
        <RecoveryCodes codes={codes} doneLabel="Concluir" onDone={finish} />
      ) : mode === 'newCodes' || mode === 'disable' ? (
        <form onSubmit={submitWithCode} className="flex flex-col gap-4">
          <label htmlFor="two-factor-code" className="text-sm text-ink-soft">
            {mode === 'newCodes'
              ? 'Para gerar novos códigos de recuperação, digite o código do aplicativo. Os códigos antigos deixam de valer.'
              : 'Para desativar, digite o código do aplicativo.'}
          </label>
          <CodeInput id="two-factor-code" value={code} onChange={setCode} required autoFocus />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={finish} className="btn btn-plain flex-1 text-ink-soft hover:bg-surface-low">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy || code.replace(/\s/g, '').length !== 6}
              className={`btn btn-plain flex-1 disabled:pointer-events-none disabled:opacity-60 ${
                mode === 'disable' ? 'bg-[#ba1a1a] text-white hover:bg-[#93000a]' : 'btn-primary'
              }`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'newCodes' ? 'Gerar novos códigos' : 'Desativar'}
            </button>
          </div>
        </form>
      ) : status.enabled ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">
            {status.recovery_codes_left === 1
              ? 'Resta 1 código de recuperação.'
              : `Restam ${status.recovery_codes_left} códigos de recuperação.`}
            {status.required && ' Como administrador, a verificação é obrigatória para você.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setMode('newCodes')} className="btn btn-outline btn-plain min-h-11 px-4 py-2">
              Gerar novos códigos de recuperação
            </button>
            {!status.required && (
              <button
                type="button"
                onClick={() => setMode('disable')}
                className="btn btn-plain min-h-11 px-4 py-2 text-[#ba1a1a] hover:bg-[#ffdad6]"
              >
                Desativar
              </button>
            )}
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setMode('setup')} className="btn btn-primary btn-plain self-start">
          <ShieldCheck className="h-4 w-4" />
          Ativar
        </button>
      )}
    </section>
  );
}
