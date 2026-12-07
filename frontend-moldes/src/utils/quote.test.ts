import { describe, expect, it } from 'vitest';
import { buildQuoteMessage, clampQuantity, emptyCustomer, MAX_QUANTITY, quoteMessageFor, type QuoteItem } from './quote';

const item = (over: Partial<QuoteItem> = {}): QuoteItem => ({
  productId: 'p-1',
  slug: 'bombom-coracao',
  name: 'Bombom coração',
  code: 'MM-0001',
  image: null,
  quantity: 50,
  minOrder: null,
  ...over,
});

describe('clampQuantity', () => {
  it('arredonda e mantém entre 1 e o máximo', () => {
    expect(clampQuantity(12.6)).toBe(13);
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-5)).toBe(1);
    expect(clampQuantity(Number.NaN)).toBe(1);
    expect(clampQuantity(10 ** 9)).toBe(MAX_QUANTITY);
  });
});

describe('mensagem de orçamento do WhatsApp', () => {
  it('lista os moldes, o total e os dados preenchidos', () => {
    const message = buildQuoteMessage(
      [item(), item({ productId: 'p-2', name: 'Pirulito urso', code: null, quantity: 30 })],
      { ...emptyCustomer, name: ' Ana ', city: 'Campinas', notes: 'Entrega em janeiro' },
    );

    expect(message).toBe(
      [
        'Olá! Gostaria de um orçamento destes moldes:',
        '',
        '1. MM-0001 Bombom coração — 50 un.',
        '2. Pirulito urso — 30 un.',
        '',
        'Total: 2 modelos, 80 unidades.',
        '',
        'Nome: Ana',
        'Cidade: Campinas',
        '',
        'Observações: Entrega em janeiro',
      ].join('\n'),
    );
  });

  it('link longo demais: usa a forma compacta, só com código e quantidade', () => {
    const items = Array.from({ length: 40 }, (_, i) =>
      item({ productId: `p-${i}`, code: `MM-${String(i).padStart(4, '0')}`, name: 'Nome comprido de molde artesanal' }),
    );
    const toLink = (text: string) => `https://wa.me/5511999999999?text=${encodeURIComponent(text)}`;

    const result = quoteMessageFor(items, emptyCustomer, toLink);

    expect(result.compact).toBe(true);
    expect(decodeURIComponent(result.link)).toContain('MM-0000 x50');
    expect(decodeURIComponent(result.link)).not.toContain('Nome comprido');
  });

  it('lista curta continua completa', () => {
    const result = quoteMessageFor([item()], emptyCustomer, (text) => text);
    expect(result).toMatchObject({ compact: false, tooLong: false });
  });
});
