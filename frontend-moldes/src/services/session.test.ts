import { describe, expect, it } from 'vitest';
import { sessionUser } from '../test/factories';
import { clearSession, getIdleMs, getSessionUser, saveSession } from './session';

describe('sessão no navegador', () => {
  it('guarda e lê quem está logado, sem token', () => {
    saveSession({ idle_minutes: 15, user: sessionUser() });

    expect(getSessionUser()).toEqual(sessionUser());
    expect(getIdleMs()).toBe(15 * 60_000);
    // O token fica num cookie HttpOnly; nada parecido com ele vai para o localStorage.
    expect(Object.keys(localStorage).some((key) => /token/i.test(key))).toBe(false);
  });

  it('sem tempo informado, usa 5 minutos', () => {
    expect(getIdleMs()).toBe(5 * 60_000);
  });

  it('dado corrompido não derruba a tela', () => {
    localStorage.setItem('session_user', '{quebrado');
    expect(getSessionUser()).toBeNull();
  });

  it('sair apaga tudo, inclusive chaves de versões antigas', () => {
    saveSession({ idle_minutes: 5, user: sessionUser() });
    localStorage.setItem('token', 'antigo');

    clearSession();

    expect(getSessionUser()).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
