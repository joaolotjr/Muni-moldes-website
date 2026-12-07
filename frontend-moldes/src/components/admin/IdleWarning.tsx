import { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';

interface IdleWarningProps {
  /** Segundos até sair. null: nada a mostrar. */
  secondsLeft: number | null;
  onStay: () => void;
}

/**
 * Aviso do último minuto antes de o painel sair por inatividade (item 5.2).
 * Qualquer movimento já renova a sessão e fecha o aviso; o botão serve para
 * quem está só lendo a tela.
 */
export function IdleWarning({ secondsLeft, onStay }: IdleWarningProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const open = secondsLeft !== null;

  // Foco no botão: Enter ou espaço já mantêm a sessão.
  useEffect(() => {
    if (open) buttonRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-title"
        aria-describedby="idle-text"
        className="relative w-full max-w-sm rounded-xl bg-white p-6 text-center font-sans text-ink shadow-xl"
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft/50 text-primary">
          <Clock className="h-6 w-6" />
        </span>
        <h2 id="idle-title" className="mt-4 font-serif text-xl font-semibold">
          Você ainda está aí?
        </h2>
        <p id="idle-text" className="mt-2 text-ink-soft">
          Por segurança, o painel vai sair por falta de atividade em
        </p>
        <p className="mt-3 font-mono text-3xl font-semibold tabular-nums" aria-live="off">
          {minutes}:{seconds}
        </p>
        <button ref={buttonRef} type="button" onClick={onStay} className="btn btn-primary mt-6 w-full">
          Continuar conectado
        </button>
        <p className="mt-3 text-xs text-outline">
          O que você digitou em produtos e notícias fica guardado neste navegador.
        </p>
      </div>
    </div>
  );
}
