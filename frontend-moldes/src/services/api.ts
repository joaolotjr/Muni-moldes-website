import axios from 'axios';
import { clearSession } from './session';
import { clearAllDrafts } from '../utils/drafts';

// Sem VITE_API_URL, usa o mesmo endereço pelo qual o site foi aberto (localhost, IP da rede etc.).
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:3333`;

export const api = axios.create({
  baseURL: API_URL,
  // A sessão do painel vai em cookie HttpOnly; sem isto o navegador não o envia.
  withCredentials: true,
});

// No site em inglês (/en/...), as leituras pedem o conteúdo traduzido. A API
// devolve o português quando ainda não há tradução. O painel nunca passa por aqui.
api.interceptors.request.use((config) => {
  const path = window.location.pathname;
  const english = path === '/en' || path.startsWith('/en/');
  if (english && (config.method ?? 'get').toLowerCase() === 'get') {
    config.params = { ...(config.params ?? {}), lang: 'en' };
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // No próprio login, o 401 é só "credenciais inválidas": a tela mostra a mensagem.
    const isLoginAttempt = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginAttempt) {
      logout('expirada');
    }
    return Promise.reject(error);
  }
);

export type LogoutReason = 'inatividade' | 'expirada';

/** Encerra a sessão e volta para o login. O motivo vira um aviso na tela. */
export const logout = (reason?: LogoutReason) => {
  // Pede à API para apagar o cookie. keepalive deixa o pedido terminar mesmo
  // com a página mudando; se falhar, o cookie vence sozinho em poucos minutos.
  // Pelo botão "Sair" (sem motivo), a API encerra a sessão em todos os aparelhos.
  const everywhere = reason ? '' : '?todos=1';
  void fetch(`${API_URL}/auth/logout${everywhere}`, { method: 'POST', credentials: 'include', keepalive: true }).catch(
    () => undefined,
  );
  clearSession();
  // Saiu pelo botão: apaga os rascunhos. Saiu por inatividade ou sessão vencida:
  // mantém, para a pessoa recuperar o que digitou ao entrar de novo.
  if (!reason) clearAllDrafts();
  if (window.location.pathname === '/admin/login') return;
  window.location.href = `/admin/login?motivo=${reason ?? 'saiu'}`;
};
