import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logout } from '../services/api';
import { saveSession, touchActivity } from '../services/session';
import { sessionUser } from '../test/factories';
import { useIdleLogout } from './useIdleLogout';

vi.mock('../services/api', () => ({
  api: { post: vi.fn().mockResolvedValue({ data: { idle_minutes: 5, user: { id: 'u-1' } } }) },
  logout: vi.fn(),
}));

describe('saída por inatividade', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    saveSession({ idle_minutes: 5, user: sessionUser() }, { activity: true });
  });
  afterEach(() => vi.useRealTimers());

  it('sem aviso enquanto falta mais de um minuto', () => {
    const { result } = renderHook(() => useIdleLogout());
    act(() => vi.advanceTimersByTime(3 * 60_000));
    expect(result.current.secondsLeft).toBeNull();
  });

  it('no último minuto, conta os segundos', () => {
    const { result } = renderHook(() => useIdleLogout());
    act(() => vi.advanceTimersByTime(4 * 60_000 + 15_000));
    expect(result.current.secondsLeft).toBe(45);
  });

  it('"Continuar conectado" fecha o aviso e recomeça o prazo', () => {
    const { result } = renderHook(() => useIdleLogout());
    act(() => vi.advanceTimersByTime(4 * 60_000 + 30_000));
    expect(result.current.secondsLeft).not.toBeNull();

    act(() => result.current.stayConnected());
    act(() => vi.advanceTimersByTime(2_000));

    expect(result.current.secondsLeft).toBeNull();
    expect(logout).not.toHaveBeenCalled();
  });

  it('atividade em qualquer aba conta (a última atividade fica no localStorage)', () => {
    const { result } = renderHook(() => useIdleLogout());
    act(() => vi.advanceTimersByTime(4 * 60_000 + 30_000));
    act(() => {
      touchActivity();
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current.secondsLeft).toBeNull();
  });

  it('acabou o prazo: sai, avisando o motivo', () => {
    renderHook(() => useIdleLogout());
    act(() => vi.advanceTimersByTime(5 * 60_000 + 1_000));
    expect(logout).toHaveBeenCalledWith('inatividade');
  });
});
