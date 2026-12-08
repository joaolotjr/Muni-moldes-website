import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { saveSession, type SessionResponse } from '../../services/session';
import { useToast } from '../../contexts/ToastContext';
import { CodeInput } from '../../components/admin/CodeInput';
import { RecoveryCodes } from '../../components/admin/RecoveryCodes';
import { usePageMeta } from '../../hooks/usePageMeta';
import { TwoFactorSetup } from '../../components/admin/TwoFactorSetup';

type LoginResponse = SessionResponse | { two_factor: 'verify' | 'setup' };
type Step = 'password' | 'verify' | 'setup' | 'codes';
const FEW_RECOVERY_CODES = 3;

const logoutNotices: Record<string, string> = {
  inatividade: 'Sua sessão foi encerrada por inatividade. Entre novamente para continuar.',
  expirada: 'Sua sessão expirou. Entre novamente para continuar.',
  saiu: 'Você saiu do painel em todos os aparelhos.',
};

const inputClass =
  'w-full rounded-lg border border-line bg-white py-3 pl-11 text-base text-ink transition-colors placeholder:text-outline/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

export function Login() {
  usePageMeta({ title: 'Painel administrativo', noindex: true });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<Step>('password');
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const notice = logoutNotices[searchParams.get('motivo') ?? ''];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password });
      if ('two_factor' in data) {
        setStep(data.two_factor);
        setCode('');
        return;
      }
      saveSession(data, { activity: true });
      navigate('/admin', { replace: true });
    } catch (err) {
      const message = isAxiosError(err) ? err.response?.data?.message : undefined;
      setError(
        typeof message === 'string' ? message : 'Erro ao fazer login. Verifique suas credenciais.',
      );
    } finally {
      setLoading(false);
    }
  };

  const restart = (message: string) => {
    setStep('password');
    setPassword('');
    setCode('');
    setUseRecovery(false);
    setError(message);
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<SessionResponse & { recovery_codes_left?: number }>('/auth/login/2fa', { code });
      saveSession(data, { activity: true });
      if (data.recovery_codes_left !== undefined && data.recovery_codes_left <= FEW_RECOVERY_CODES) {
        showToast(
          `Restam ${data.recovery_codes_left} códigos de recuperação. Gere novos em Minha conta.`,
          'error',
        );
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      const message = isAxiosError(err) ? err.response?.data?.message : undefined;
      if (typeof message === 'string' && message.includes('tempo para concluir')) return restart(message);
      setError(typeof message === 'string' ? message : 'Código incorreto.');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const errorBox = error && (
    <div role="alert" className="rounded-lg border border-[#ba1a1a]/30 bg-[#ffdad6] px-4 py-3 text-center text-sm font-medium text-[#93000a]">
      {error}
    </div>
  );

  const secondStep =
    step === 'verify' ? (
      <form onSubmit={handleCode} className="flex w-full flex-col gap-5">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-line bg-surface-low text-secondary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="heading-3 mt-4">Verificação em duas etapas</h2>
          <p className="mt-2 text-sm leading-[1.65] text-ink-soft">
            {useRecovery
              ? 'Digite um dos seus códigos de recuperação. Cada um vale uma vez.'
              : 'Abra o aplicativo autenticador no celular e digite o código de 6 dígitos.'}
          </p>
        </div>
        {errorBox}
        <label htmlFor="login-code" className="sr-only">{useRecovery ? 'Código de recuperação' : 'Código do aplicativo'}</label>
        <CodeInput id="login-code" value={code} onChange={setCode} recovery={useRecovery} required autoFocus />
        <button type="submit" disabled={loading || !code.trim()} className="btn btn-primary w-full disabled:pointer-events-none disabled:opacity-70">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          Confirmar
        </button>
        <button
          type="button"
          onClick={() => {
            setUseRecovery((value) => !value);
            setCode('');
            setError('');
          }}
          className="min-h-11 text-sm font-semibold text-primary hover:underline"
        >
          {useRecovery ? 'Usar o código do aplicativo' : 'Perdi o celular: usar um código de recuperação'}
        </button>
        <button type="button" onClick={() => restart('')} className="min-h-10 text-xs font-mono uppercase tracking-[0.1em] text-ink-soft hover:text-ink">
          Entrar com outra conta
        </button>
      </form>
    ) : step === 'setup' ? (
      <div className="flex w-full flex-col gap-5">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-line bg-surface-low text-secondary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="heading-3 mt-4">Ative a verificação em duas etapas</h2>
          <p className="mt-2 text-sm leading-[1.65] text-ink-soft">
            Administradores precisam de um código do celular, além da senha, para entrar. Leva um minuto.
          </p>
        </div>
        {errorBox}
        <TwoFactorSetup<SessionResponse & { recovery_codes: string[] }>
          startPath="/auth/login/2fa/setup"
          confirmPath="/auth/login/2fa/setup/confirm"
          onFatal={restart}
          onConfirmed={(result) => {
            saveSession(result, { activity: true });
            setRecoveryCodes(result.recovery_codes);
            setStep('codes');
          }}
        />
      </div>
    ) : step === 'codes' ? (
      <RecoveryCodes codes={recoveryCodes} doneLabel="Entrar no painel" onDone={() => navigate('/admin', { replace: true })} />
    ) : null;

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-cocoa px-4 py-10 font-sans text-ink">
      {/* Moldura discreta de catálogo sobre o fundo cacau */}
      <div className="pointer-events-none fixed inset-3 rounded-xl border border-cocoa-line/60 sm:inset-6" />

      <main className="relative z-10 w-full max-w-[420px]">
        <div className="flex flex-col items-center rounded-xl border border-cocoa-line bg-surface p-6 sm:p-9">
          <div className="mb-7 flex w-full flex-col items-center text-center">
            <img src="/logo-192.webp" alt="" className="h-18 w-18 rounded-full border border-line bg-white p-1" />
            <p className="eyebrow mt-4">Painel administrativo</p>
            <h1 className="heading-2 mt-1.5">Muni Moldes</h1>
          </div>

          {secondStep ?? (
            <form onSubmit={handleLogin} className="flex w-full flex-col gap-5">
              {notice && !error && (
                <div role="status" className="rounded-lg border border-line bg-white px-4 py-3 text-center text-sm leading-relaxed text-ink-soft">
                  {notice}
                </div>
              )}
              {errorBox}

              <div>
                <label htmlFor="email" className="label-caps">E-mail</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="username"
                    inputMode="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputClass} pr-4`}
                    placeholder="admin@munimoldes.com.br"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="label-caps">Senha</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputClass} pr-12`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((show) => !show)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    aria-pressed={showPassword}
                    className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-outline hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary mt-1 w-full disabled:pointer-events-none disabled:opacity-70">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    Entrar no painel
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <div className="mt-6 text-center">
          <p className="font-mono text-[11px] text-surface/55">Acesso restrito a pessoas autorizadas.</p>
          <Link
            to="/"
            className="mt-3 inline-flex min-h-10 items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-primary-soft hover:text-surface"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao site
          </Link>
        </div>
      </main>
    </div>
  );
}
