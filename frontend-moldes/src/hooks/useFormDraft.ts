import { useCallback, useEffect, useState } from 'react';
import { draftKey, readDraft, removeDraft, writeDraft, type StoredDraft } from '../utils/drafts';

const SAVE_AFTER_MS = 800;

interface FormDraftOptions<T> {
  /** Nome do formulário na chave ("produto", "noticia"). */
  form: string;
  /** Id do item em edição; vazio para um item novo. */
  id: string | undefined;
  /** Valores atuais do formulário (só campos de texto e escolhas; arquivos não entram). */
  value: T;
  /** true depois que o item foi carregado do servidor: o rascunho compara com isso. */
  ready: boolean;
  /** Aplica os valores do rascunho no formulário. */
  onRestore: (value: T) => void;
}

/**
 * Guarda o formulário no navegador enquanto ele difere do que está salvo, e
 * oferece a recuperação ao voltar. Devolve o rascunho encontrado (para o aviso),
 * `restore`, `discard` e `clear` (chamar depois de salvar com sucesso).
 */
export function useFormDraft<T>({ form, id, value, ready, onRestore }: FormDraftOptions<T>) {
  const key = draftKey(form, id);
  const serialized = JSON.stringify(value);
  // Versão salva do item (como chegou do servidor), para comparar.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const [pending, setPending] = useState<StoredDraft<T> | null>(null);
  const [decided, setDecided] = useState(false);

  // Quando o item termina de carregar, uma vez por chave: guarda a versão
  // salva e procura rascunho. (Ajuste de estado durante a renderização, o
  // padrão do React para estado que depende de outro valor.)
  if (ready && key && checkedKey !== key) {
    setCheckedKey(key);
    setBaseline(serialized);
    const stored = readDraft<T>(key);
    const differs = stored !== null && JSON.stringify(stored.value) !== serialized;
    setPending(differs ? stored : null);
    setDecided(!differs);
  }

  // Grava enquanto a pessoa digita. Com um rascunho ainda não decidido, espera:
  // gravar agora apagaria o texto que ela pode querer recuperar.
  useEffect(() => {
    if (!key || !decided || baseline === null) return;
    const timer = window.setTimeout(() => {
      // Igual ao salvo (ou voltou a ficar igual): nada a guardar.
      if (serialized === baseline) removeDraft(key);
      else writeDraft(key, JSON.parse(serialized) as T);
    }, SAVE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [key, decided, serialized, baseline]);

  const restore = useCallback(() => {
    if (!pending) return;
    onRestore(pending.value);
    setPending(null);
    setDecided(true);
  }, [pending, onRestore]);

  const discard = useCallback(() => {
    if (key) removeDraft(key);
    setPending(null);
    setDecided(true);
  }, [key]);

  const clear = useCallback(() => {
    if (key) removeDraft(key);
    // Depois de salvar, a página navega; isto evita regravar no meio do caminho.
    setDecided(false);
  }, [key]);

  return { draft: pending, restore, discard, clear };
}
