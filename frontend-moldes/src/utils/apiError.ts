import { isAxiosError } from 'axios';

/**
 * Código do pedido (X-Request-Id) em erros do servidor, encurtado para 8
 * caracteres. Com ele, quem cuida do sistema acha o pedido nos registros
 * (a busca pelo começo do código basta).
 */
export function requestCode(error: unknown): string | null {
  if (!isAxiosError(error) || !error.response || error.response.status < 500) return null;
  const id = error.response.headers?.['x-request-id'];
  return typeof id === 'string' && id ? id.slice(0, 8) : null;
}

/** Mensagem de erro devolvida pela API (texto ou lista de validações), ou a alternativa. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const message = isAxiosError(error) ? error.response?.data?.message : undefined;
  const code = requestCode(error);
  const withCode = (text: string) => (code ? `${text} Se o erro continuar, informe o código ${code}.` : text);
  if (Array.isArray(message)) return message.join('. ');
  // Em erro do servidor, a mensagem da API é genérica ("Internal server error"): vale a alternativa.
  if (typeof message === 'string' && !code) return message;
  // Erro gerado no próprio navegador (ex.: foto grande demais), que já traz o texto pronto.
  if (!isAxiosError(error) && error instanceof Error && error.message) return error.message;
  return withCode(fallback);
}
