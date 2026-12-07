import { useCallback, useEffect, useRef, useState } from 'react';
import { api, logout } from '../services/api';
import {
  getIdleMs,
  getLastActivity,
  getSessionAge,
  getSessionUser,
  saveSession,
  touchActivity,
  type SessionResponse,
} from '../services/session';

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'] as const;
// Confere a cada segundo, para a contagem regressiva do aviso andar certinho.
const CHECK_EVERY_MS = 1_000;
/** Quanto antes de sair o aviso aparece. */
export const WARN_BEFORE_MS = 60_000;
const ACTIVITY_THROTTLE_MS = 2_000;
const REFRESH_AFTER_MS = 60_000;

/**
 * Encerra a sessão depois do tempo de inatividade (5 minutos por padrão).
 *
 * Atividade é mexer o mouse, tocar, rolar ou digitar em qualquer aba do painel.
 * Enquanto houver atividade, a sessão (um cookie HttpOnly) é renovada em
 * segundo plano; sem atividade ela vence sozinha no servidor, um minuto depois
 * desse prazo.
 *
 * Devolve quantos segundos faltam quando está no último minuto (para o aviso
 * em IdleWarning.tsx) e `stayConnected`, para quem está lendo a tela sem mexer.
 */
export function useIdleLogout() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  // A função de renovação mora dentro do efeito; o botão do aviso usa esta ref.
  const renewRef = useRef<() => void>(() => undefined);

  const stayConnected = useCallback(() => {
    touchActivity();
    setSecondsLeft(null);
    renewRef.current();
  }, []);

  useEffect(() => {
    let lastWrite = 0;
    let refreshing = false;

    const expired = () => Date.now() - getLastActivity() >= getIdleMs();

    // Voltou depois de muito tempo com a aba fechada: a sessão já não vale.
    if (getLastActivity() > 0 && expired()) {
      logout('inatividade');
      return;
    }
    touchActivity();

    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_THROTTLE_MS) return;
      // Quem ficou ausente além do limite não "revive" a sessão ao mexer o mouse.
      if (expired()) return;
      lastWrite = now;
      touchActivity();
      void refreshIfNeeded();
    };

    const refreshIfNeeded = async () => {
      if (refreshing || getSessionAge() < REFRESH_AFTER_MS) return;
      // Só renova se a pessoa usou o painel depois da última renovação.
      if (Date.now() - getLastActivity() > getSessionAge()) return;
      refreshing = true;
      try {
        const { data } = await api.post<SessionResponse>('/auth/refresh');
        saveSession(data);
      } catch {
        // 401 já encerra a sessão no interceptador; falha de rede tenta de novo depois.
      } finally {
        refreshing = false;
      }
    };

    renewRef.current = () => void refreshIfNeeded();

    const check = () => {
      if (!getSessionUser()) return;
      if (expired()) {
        logout('inatividade');
        return;
      }
      // A última atividade vale para todas as abas do painel (localStorage).
      const remaining = getIdleMs() - (Date.now() - getLastActivity());
      setSecondsLeft(remaining <= WARN_BEFORE_MS ? Math.ceil(remaining / 1000) : null);
      void refreshIfNeeded();
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(check, CHECK_EVERY_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  return { secondsLeft, stayConnected };
}
