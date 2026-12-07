import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { product } from '../test/factories';
import { QuoteProvider, useQuote } from './QuoteContext';

const wrapper = ({ children }: { children: ReactNode }) => <QuoteProvider>{children}</QuoteProvider>;
const renderList = () => renderHook(() => useQuote(), { wrapper });

describe('lista de orçamento', () => {
  it('adiciona com o pedido mínimo como quantidade inicial', () => {
    const { result } = renderList();

    act(() => result.current.add(product({ min_order: 24 })));

    expect(result.current.count).toBe(1);
    expect(result.current.items[0]).toMatchObject({ productId: 'p-1', code: 'MM-0001', quantity: 24, minOrder: 24 });
    expect(result.current.has('p-1')).toBe(true);
  });

  it('adicionar de novo não duplica; com quantidade, substitui', () => {
    const { result } = renderList();
    act(() => result.current.add(product()));
    act(() => result.current.add(product()));
    expect(result.current.items[0].quantity).toBe(1);

    act(() => result.current.add(product(), 80));
    expect(result.current.count).toBe(1);
    expect(result.current.items[0].quantity).toBe(80);
  });

  it('quantidade fica entre 1 e o máximo', () => {
    const { result } = renderList();
    act(() => result.current.add(product()));
    act(() => result.current.setQuantity('p-1', -3));
    expect(result.current.items[0].quantity).toBe(1);
  });

  it('fica guardada no navegador e volta ao abrir de novo', () => {
    const first = renderList();
    act(() => first.result.current.add(product(), 30));
    act(() => first.result.current.setCustomer({ name: 'Ana' }));
    first.unmount();

    const { result } = renderList();
    expect(result.current.items[0].quantity).toBe(30);
    expect(result.current.customer.name).toBe('Ana');
  });

  it('sincroniza com o catálogo: atualiza nomes e tira o que saiu', () => {
    const { result } = renderList();
    act(() => result.current.add(product()));
    act(() => result.current.add(product({ id: 'p-2', name: 'Pirulito' })));

    let removed: ReturnType<typeof result.current.sync> = [];
    act(() => {
      removed = result.current.sync([product({ name: 'Bombom coração (novo nome)' })]);
    });

    expect(removed.map((item) => item.productId)).toEqual(['p-2']);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].name).toBe('Bombom coração (novo nome)');
  });
});
