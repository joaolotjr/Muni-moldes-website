import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { TRANSLATIONS_CHANGED } from '../utils/translations';
import type { TranslationSummary } from '../types';

/**
 * Resumo das traduções (contagens e cota). Atualiza quando alguma tela avisa que
 * mudou algo e, com `refreshMs`, de tempos em tempos.
 */
export function useTranslationSummary(enabled: boolean, refreshMs?: number) {
  const [summary, setSummary] = useState<TranslationSummary | null>(null);

  const load = useCallback(() => {
    if (!enabled) return;
    api
      .get<TranslationSummary>('/translations/summary')
      .then(({ data }) => setSummary(data))
      .catch(() => undefined);
  }, [enabled]);

  useEffect(() => {
    load();
    window.addEventListener(TRANSLATIONS_CHANGED, load);
    const timer = refreshMs ? window.setInterval(load, refreshMs) : undefined;
    return () => {
      window.removeEventListener(TRANSLATIONS_CHANGED, load);
      if (timer) window.clearInterval(timer);
    };
  }, [load, refreshMs]);

  return { summary, reload: load };
}
