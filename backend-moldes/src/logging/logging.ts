import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type { Params } from 'nestjs-pino';
import type { AuthUser } from '../auth/permissions';

/** Cabeçalho do código do pedido: vem do proxy, se houver, e volta na resposta. */
export const REQUEST_ID_HEADER = 'x-request-id';

/** Aceita só ids "comportados" vindos de fora; o resto é trocado por um novo. */
const SAFE_ID = /^[\w-]{8,64}$/;

/**
 * Campos apagados dos registros. Cobrem cabeçalhos de sessão e qualquer corpo
 * ou objeto registrado com senha, código do 2FA ou chave.
 */
export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  '*.password',
  '*.current_password',
  '*.new_password',
  '*.code',
  '*.token',
  '*.secret',
  '*.apiKey',
];

export function requestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const id =
    typeof incoming === 'string' && SAFE_ID.test(incoming)
      ? incoming
      : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

/**
 * Registros da API (pino). Em produção, uma linha JSON por evento, pronta
 * para Loki/Grafana; em desenvolvimento, texto legível no terminal.
 * Cada pedido ganha um request_id, que aparece em todas as linhas dele e
 * volta no cabeçalho X-Request-Id da resposta.
 */
export function loggerParams(env: NodeJS.ProcessEnv = process.env): Params {
  const production = env.NODE_ENV === 'production';
  return {
    pinoHttp: {
      level: env.LOG_LEVEL || (production ? 'info' : 'debug'),
      genReqId: requestId,
      redact: { paths: REDACT_PATHS, censor: '[apagado]' },
      // A verificação de saúde roda a cada 30 s e só polui os registros.
      autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
      // Nível pelo resultado: 5xx é erro, 4xx é aviso.
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500
          ? 'error'
          : res.statusCode >= 400
            ? 'warn'
            : 'info',
      // Quem fez o pedido (id, nunca o e-mail), quando estava logado.
      customProps: (req) => {
        const user = (req as IncomingMessage & { user?: AuthUser }).user;
        return user ? { user_id: user.userId } : {};
      },
      // O suficiente para investigar, sem cabeçalhos inteiros.
      serializers: {
        req: (req: {
          id: string;
          method: string;
          url: string;
          remoteAddress?: string;
        }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
          ip: req.remoteAddress,
        }),
        res: (res: { statusCode: number }) => ({ status: res.statusCode }),
      },
      customAttributeKeys: { reqId: 'request_id', responseTime: 'duration_ms' },
      // Toda linha registrada durante o pedido (inclusive erros nos serviços)
      // leva só o request_id, em vez de repetir o pedido inteiro.
      quietReqLogger: true,
      transport: production
        ? undefined
        : {
            target: 'pino-pretty',
            options: {
              singleLine: true,
              translateTime: 'SYS:HH:MM:ss',
              ignore: 'pid,hostname',
            },
          },
    },
  };
}
