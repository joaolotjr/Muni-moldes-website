import { isTargetLang, type TargetLang } from './translatable';

/**
 * Língua pedida pelo site em `?lang=`. Português (ou nada) devolve null: o
 * conteúdo sai como está gravado. Língua desconhecida também cai no português.
 */
export function requestedLang(value: unknown): TargetLang | null {
  const lang = typeof value === 'string' ? value.toLowerCase() : undefined;
  return isTargetLang(lang) ? lang : null;
}
