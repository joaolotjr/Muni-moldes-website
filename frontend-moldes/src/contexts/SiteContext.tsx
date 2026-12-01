import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import { buildSite, mergeSettings, type Site, type SiteSettings } from '../config/site';
import { useI18n } from '../i18n/I18nContext';
import type { Lang } from '../i18n/paths';

/** Uma cópia por língua: o inglês vem traduzido pela API. */
const cacheKey = (lang: Lang) => (lang === 'pt' ? 'site_settings' : `site_settings_${lang}`);

interface SiteContextType {
  site: Site;
  settings: SiteSettings;
  /** Falso só na primeira visita, enquanto as configurações ainda não chegaram. */
  ready: boolean;
  /** Aplica o que o painel acabou de salvar, sem precisar recarregar a página. */
  applySettings: (stored: unknown) => void;
}

const SiteContext = createContext<SiteContextType | undefined>(undefined);

function readCache(lang: Lang): unknown {
  try {
    const raw = localStorage.getItem(cacheKey(lang));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Carrega contato e textos do site (Painel > Configurações). A última resposta fica guardada
 * no navegador, então nas visitas seguintes a página abre na hora e é atualizada em seguida.
 */
export function SiteProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  // O que veio do banco (ou do cache) para a língua atual; os padrões entram no merge.
  const [stored, setStored] = useState<{ lang: Lang; data: unknown }>(() => ({ lang, data: readCache(lang) }));
  const [ready, setReady] = useState(stored.data !== null);

  // Trocou de língua: usa o cache da outra língua até a resposta chegar.
  if (stored.lang !== lang) setStored({ lang, data: readCache(lang) });

  const applySettings = useCallback(
    (data: unknown) => {
      setStored({ lang, data });
      try {
        localStorage.setItem(cacheKey(lang), JSON.stringify(data));
      } catch {
        // Sem espaço ou navegação privada: segue sem guardar.
      }
    },
    [lang],
  );

  useEffect(() => {
    // A língua vai no endereço da página; o cliente da API acrescenta ?lang=en.
    api
      .get('/settings')
      .then((res) => applySettings(res.data))
      .catch((error) => console.error('Error fetching site settings', error))
      // Se a API falhar, o site abre com os dados guardados ou com os padrões.
      .finally(() => setReady(true));
  }, [applySettings]);

  const settings = useMemo(() => mergeSettings(stored.data, lang), [stored, lang]);
  const value = useMemo(
    () => ({ site: buildSite(settings, lang), settings, ready, applySettings }),
    [settings, lang, ready, applySettings],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSiteContext() {
  const context = useContext(SiteContext);
  if (!context) throw new Error('useSiteContext must be used within SiteProvider');
  return context;
}

/** Contato, textos e links de WhatsApp do site. */
// eslint-disable-next-line react-refresh/only-export-components
export function useSite(): Site {
  return useSiteContext().site;
}
