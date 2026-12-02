import type { InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  onChange: (value: string) => void;
  /** Código de recuperação (letras e hífen) em vez dos 6 dígitos do aplicativo. */
  recovery?: boolean;
}

/** Campo do código do 2FA: teclado numérico no celular e preenchimento automático do sistema. */
export function CodeInput({ value, onChange, recovery = false, className = '', ...props }: Props) {
  return (
    <input
      type="text"
      inputMode={recovery ? 'text' : 'numeric'}
      autoComplete="one-time-code"
      autoCapitalize={recovery ? 'characters' : 'none'}
      spellCheck={false}
      maxLength={recovery ? 12 : 7}
      placeholder={recovery ? 'XXXX-XXXX' : '000000'}
      value={value}
      onChange={(e) => onChange(recovery ? e.target.value.toUpperCase() : e.target.value.replace(/[^\d ]/g, ''))}
      className={`w-full rounded-lg border border-line bg-surface-low px-4 py-3.5 text-center font-mono text-2xl tracking-[0.3em] text-ink shadow-sm placeholder:text-ink-soft/30 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${className}`}
      {...props}
    />
  );
}
