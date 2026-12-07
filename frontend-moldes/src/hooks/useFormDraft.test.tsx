import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveSession } from '../services/session';
import { sessionUser } from '../test/factories';
import { clearAllDrafts, draftKey } from '../utils/drafts';
import { useFormDraft } from './useFormDraft';

type Form = { title: string };

function setup(initial: Form, ready = true) {
  const onRestore = vi.fn();
  const hook = renderHook((props: { value: Form; ready: boolean }) =>
    useFormDraft({ form: 'noticia', id: 'n-1', value: props.value, ready: props.ready, onRestore }),
  { initialProps: { value: initial, ready } });
  return { ...hook, onRestore };
}

describe('rascunho dos formulários', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    saveSession({ idle_minutes: 5, user: sessionUser() });
  });
  afterEach(() => vi.useRealTimers());

  const stored = () => localStorage.getItem(draftKey('noticia', 'n-1')!);

  it('a chave leva quem está logado', () => {
    expect(draftKey('noticia', undefined)).toBe('draft:u-1:noticia:novo');
  });

  it('grava só quando o formulário difere do salvo, e apaga ao voltar a ficar igual', () => {
    const { rerender } = setup({ title: 'Salvo' });

    rerender({ value: { title: 'Salvo e editado' }, ready: true });
    act(() => vi.advanceTimersByTime(1000));
    expect(JSON.parse(stored()!).value).toEqual({ title: 'Salvo e editado' });

    rerender({ value: { title: 'Salvo' }, ready: true });
    act(() => vi.advanceTimersByTime(1000));
    expect(stored()).toBeNull();
  });

  it('ao voltar, oferece o rascunho e só grava de novo depois da decisão', () => {
    localStorage.setItem(draftKey('noticia', 'n-1')!, JSON.stringify({ savedAt: 1, value: { title: 'Rascunho' } }));
    const { result, rerender, onRestore } = setup({ title: 'Salvo' });

    expect(result.current.draft?.value).toEqual({ title: 'Rascunho' });

    // Digitar antes de decidir não apaga o rascunho guardado.
    rerender({ value: { title: 'Outra coisa' }, ready: true });
    act(() => vi.advanceTimersByTime(1000));
    expect(JSON.parse(stored()!).value).toEqual({ title: 'Rascunho' });

    act(() => result.current.restore());
    expect(onRestore).toHaveBeenCalledWith({ title: 'Rascunho' });
    expect(result.current.draft).toBeNull();
  });

  it('descartar apaga o rascunho', () => {
    localStorage.setItem(draftKey('noticia', 'n-1')!, JSON.stringify({ savedAt: 1, value: { title: 'Rascunho' } }));
    const { result } = setup({ title: 'Salvo' });

    act(() => result.current.discard());

    expect(stored()).toBeNull();
    expect(result.current.draft).toBeNull();
  });

  it('espera o item carregar antes de comparar', () => {
    localStorage.setItem(draftKey('noticia', 'n-1')!, JSON.stringify({ savedAt: 1, value: { title: 'Salvo' } }));
    const { result, rerender } = setup({ title: '' }, false);
    expect(result.current.draft).toBeNull();

    // Carregou igual ao rascunho: não há o que recuperar.
    rerender({ value: { title: 'Salvo' }, ready: true });
    expect(result.current.draft).toBeNull();
  });

  it('sair pelo botão apaga os rascunhos de todos', () => {
    localStorage.setItem('draft:u-1:produto:novo', '{}');
    localStorage.setItem('draft:u-2:noticia:n-9', '{}');
    clearAllDrafts();
    expect(Object.keys(localStorage).filter((key) => key.startsWith('draft:'))).toEqual([]);
  });
});
