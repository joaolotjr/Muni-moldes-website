import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { siteName } from '../config/site';
import { useI18n } from '../i18n/I18nContext';
import { setLink, setMeta, summarize } from '../utils/head';

export interface PageMeta {
  /** Título da página, sem o nome do site (ele é acrescentado). Vazio: título padrão do site. */
  title?: string | null;
  /** Descrição para o Google; é resumida em ~155 caracteres. Vazio: descrição padrão. */
  description?: string | null;
  /** Foto para compartilhamento (endereço completo ou começando com /). */
  image?: string | null;
  /** "article" para notícias; o resto é "website". */
  type?: 'website' | 'article' | 'product';
  /** Página que não deve aparecer no Google (ex.: lista de orçamento do visitante). */
  noindex?: boolean;
}

/**
 * Título, descrição e dados de compartilhamento da página (item 4.1 do plano).
 *
 * - <title> e <meta name="description">: o que aparece no resultado do Google.
 * - <link rel="canonical">: o endereço "oficial" da página, sem ?filtros, para o
 *   Google não tratar /catalogo?colecao=x e /catalogo como páginas repetidas.
 * - og:*: título, descrição e foto usados por redes sociais e mensageiros que
 *   leem o JavaScript. O WhatsApp não lê; isso é o item 4.2 (depende da hospedagem).
 */
export function usePageMeta({ title, description, image, type = 'website', noindex = false }: PageMeta) {
  const { m } = useI18n();
  const { pathname } = useLocation();

  useEffect(() => {
    const fullTitle = title ? `${title} | ${siteName}` : m.meta.title;
    const desc = summarize(description) || m.meta.description;
    const url = window.location.origin + pathname;
    const imageUrl = image ? (/^https?:/.test(image) ? image : window.location.origin + image) : null;

    document.title = fullTitle;
    setMeta('name', 'description', desc);
    setMeta('name', 'robots', noindex ? 'noindex, follow' : null);
    setLink('canonical', url);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', imageUrl);
    setMeta('name', 'twitter:card', imageUrl ? 'summary_large_image' : 'summary');
  }, [title, description, image, type, noindex, pathname, m]);
}
