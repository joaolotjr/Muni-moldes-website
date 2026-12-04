/**
 * Ajuda para editar o <head> da página (título, meta e link). As páginas usam
 * pelo hook usePageMeta; o I18nProvider, para a língua e o hreflang.
 */

/** Cria ou atualiza <meta name|property="..." content="...">. Conteúdo vazio remove. */
export function setMeta(attr: 'name' | 'property', key: string, content: string | null | undefined) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!content) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Cria ou atualiza <link rel="..." href="...">. Endereço vazio remove. */
export function setLink(rel: string, href: string | null | undefined) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!href) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

/**
 * Texto para a descrição do Google: sem quebras nem espaços repetidos, cortado
 * no fim de uma palavra perto de `max` caracteres (o Google mostra ~155).
 */
export function summarize(text: string | null | undefined, max = 155): string {
  const clean = (text ?? '').replace(/[*_#>`[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}
