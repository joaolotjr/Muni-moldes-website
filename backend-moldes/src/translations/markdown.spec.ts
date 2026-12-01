import {
  htmlToInlineMarkdown,
  inlineMarkdownToHtml,
  joinMarkdown,
  splitMarkdown,
} from './markdown';

describe('markdown para tradução', () => {
  it('converte negrito, itálico e links', () => {
    expect(
      inlineMarkdownToHtml(
        'Um **molde** _novo_ e *lindo* [aqui](https://x.com/a)',
      ),
    ).toBe(
      'Um <b>molde</b> <i>novo</i> e <i>lindo</i> <a href="https://x.com/a">aqui</a>',
    );
  });

  it('escapa HTML digitado no texto', () => {
    expect(inlineMarkdownToHtml('5 < 6 & "ok"')).toBe(
      '5 &lt; 6 &amp; &quot;ok&quot;',
    );
    expect(htmlToInlineMarkdown('5 &lt; 6 &amp; &quot;ok&quot;')).toBe(
      '5 < 6 & "ok"',
    );
  });

  it('volta do HTML traduzido para Markdown', () => {
    expect(
      htmlToInlineMarkdown(
        'A <b>new</b> <i>mold</i> <a href="https://x.com/a">here</a>',
      ),
    ).toBe('A **new** *mold* [here](https://x.com/a)');
  });

  it('guarda títulos, listas e linhas vazias fora da tradução', () => {
    const source = '## Título\n\n- item um\n1. passo\n> citação';
    const parts = splitMarkdown(source);
    expect(parts.filter((p) => p.html).map((p) => p.html)).toEqual([
      'Título',
      'item um',
      'passo',
      'citação',
    ]);
    expect(joinMarkdown(parts, ['Title', 'item one', 'step', 'quote'])).toBe(
      '## Title\n\n- item one\n1. step\n> quote',
    );
  });

  it('não confunde palavras com sublinhado com itálico', () => {
    expect(inlineMarkdownToHtml('arquivo_final_v2')).toBe('arquivo_final_v2');
  });
});
