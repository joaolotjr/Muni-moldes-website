import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { MESSAGES } from './messages';
import { setMeta } from '../utils/head';
import type { Messages } from './pt';
import { isPublicPath, langFromPath, LANGS, localizePath, switchLangPath, type Lang } from './paths';

interface I18nContextType {
  lang: Lang;
  /** Textos fixos na língua da página. */
  m: Messages;
  /** Endereço em português ("/catalogo") convertido para a língua da página. */
  lp: (ptPath: string) => string;
  /** Para onde o seletor de língua leva: a página inicial da língua escolhida. */
  switchTo: (lang: Lang) => string;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

/**
 * Língua da página, tirada do endereço (/en/... é inglês). Também ajusta o
 * <html lang>, o og:locale e as ligações hreflang entre as versões.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const lang = langFromPath(location.pathname);

  const value = useMemo<I18nContextType>(
    () => ({
      lang,
      m: MESSAGES[lang],
      lp: (ptPath) => localizePath(ptPath, lang),
      // Decisão do João: trocar de língua leva à página inicial, não à mesma página.
      // As ligações hreflang abaixo continuam apontando a mesma página na outra língua.
      switchTo: (to) => localizePath('/', to),
    }),
    [lang],
  );

  useEffect(() => {
    const m = MESSAGES[lang];
    document.documentElement.lang = m.locale;
    // Título e descrição ficam com cada página (hooks/usePageMeta): este efeito
    // roda depois dos das páginas e sobrescreveria o título delas.
    setMeta('property', 'og:locale', m.locale.replace('-', '_'));

    // hreflang: as duas versões da mesma página, e o português como padrão.
    document.head.querySelectorAll('link[data-hreflang]').forEach((el) => el.remove());
    if (!isPublicPath(location.pathname)) return;
    const origin = window.location.origin;
    const links: [string, string][] = [
      ...LANGS.map((l) => [MESSAGES[l].locale, switchLangPath(location.pathname, l)] as [string, string]),
      ['x-default', switchLangPath(location.pathname, 'pt')],
    ];
    for (const [hreflang, path] of links) {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = hreflang;
      link.href = origin + path;
      link.dataset.hreflang = '';
      document.head.appendChild(link);
    }
  }, [lang, location.pathname]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used within I18nProvider');
  return context;
}
