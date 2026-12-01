import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { MESSAGES } from './messages';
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

/** Cria ou atualiza uma tag do <head>. */
function upsertHead(selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
}

/**
 * Língua da página, tirada do endereço (/en/... é inglês). Também ajusta o
 * <html lang>, o título, a descrição e as ligações hreflang entre as versões.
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
    document.title = m.meta.title;
    upsertHead(
      'meta[name="description"]',
      () => Object.assign(document.createElement('meta'), { name: 'description' }),
      (el) => el.setAttribute('content', m.meta.description),
    );
    upsertHead(
      'meta[property="og:locale"]',
      () => {
        const el = document.createElement('meta');
        el.setAttribute('property', 'og:locale');
        return el;
      },
      (el) => el.setAttribute('content', m.locale.replace('-', '_')),
    );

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
