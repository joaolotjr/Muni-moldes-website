import { getSessionUser } from '../services/session';

/**
 * Rascunhos dos formulários longos (produto e notícia), guardados neste
 * navegador para não perder o que foi digitado se o painel sair por
 * inatividade ou a aba fechar. Item 5.2 do plano.
 *
 * Cada rascunho é de uma pessoa (o id entra na chave): quem entrar depois no
 * mesmo navegador não vê o texto de outra. Ao sair pelo botão "Sair", todos
 * são apagados; ao sair por inatividade, ficam, para serem recuperados.
 */
const PREFIX = 'draft:';

export interface StoredDraft<T> {
  savedAt: number;
  value: T;
}

export function draftKey(form: string, id: string | undefined): string | null {
  const user = getSessionUser();
  return user ? `${PREFIX}${user.id}:${form}:${id ?? 'novo'}` : null;
}

export function readDraft<T>(key: string): StoredDraft<T> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as StoredDraft<T>) : null;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // Navegador sem espaço ou em modo privado: segue sem rascunho.
  }
}

export function removeDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignora
  }
}

/** Apaga todos os rascunhos deste navegador (ao sair pelo botão). */
export function clearAllDrafts(): void {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignora
  }
}
