/**
 * Conversão do Markdown simples das notícias (negrito, itálico, links, títulos e
 * listas) para um HTML mínimo e de volta. A DeepL preserva marcações HTML, mas
 * pode desarrumar os símbolos do Markdown; por isso o texto vai como HTML.
 *
 * Cada linha é traduzida separada. O marcador do começo da linha (##, -, 1.)
 * fica fora da tradução e é devolvido como estava.
 */

const BLOCK_PREFIX = /^(\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s*)?)(.*)$/;

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const unescapeHtml = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** Markdown de uma linha (sem o marcador de bloco) para HTML. */
export function inlineMarkdownToHtml(text: string): string {
  let html = escapeHtml(text);
  // Links primeiro: o endereço não é traduzido.
  html = html.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_m, label: string, url: string) => `<a href="${url}">${label}</a>`,
  );
  html = html.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  html = html.replace(/__([^_]+)__/g, '<b>$1</b>');
  html = html.replace(/\*([^*]+)\*/g, '<i>$1</i>');
  html = html.replace(/(^|[^\w])_([^_]+)_(?!\w)/g, '$1<i>$2</i>');
  return html;
}

/** HTML devolvido pela tradução de volta para Markdown. */
export function htmlToInlineMarkdown(html: string): string {
  let text = html;
  text = text.replace(
    /<a href="([^"]*)">([\s\S]*?)<\/a>/g,
    (_m, url: string, label: string) => `[${label}](${unescapeHtml(url)})`,
  );
  text = text.replace(/<(b|strong)>([\s\S]*?)<\/\1>/g, '**$2**');
  text = text.replace(/<(i|em)>([\s\S]*?)<\/\1>/g, '*$2*');
  text = text.replace(/<[^>]+>/g, '');
  return unescapeHtml(text);
}

export interface MarkdownPart {
  prefix: string;
  html: string;
}

/** Divide o Markdown em linhas traduzíveis. Linhas vazias viram partes sem texto. */
export function splitMarkdown(markdown: string): MarkdownPart[] {
  return markdown.split('\n').map((line) => {
    const [, prefix, rest] = BLOCK_PREFIX.exec(line) ?? [line, '', line];
    return { prefix, html: rest.trim() ? inlineMarkdownToHtml(rest) : '' };
  });
}

/** Junta as linhas traduzidas de volta, com os marcadores originais. */
export function joinMarkdown(
  parts: MarkdownPart[],
  translated: string[],
): string {
  let next = 0;
  return parts
    .map((part) =>
      part.html
        ? part.prefix + htmlToInlineMarkdown(translated[next++])
        : part.prefix,
    )
    .join('\n');
}
