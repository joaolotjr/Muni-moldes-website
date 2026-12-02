import { Writable } from 'stream';
import pino from 'pino';
import type { IncomingMessage, ServerResponse } from 'http';
import { loggerParams, REDACT_PATHS, requestId } from './logging';

const fakeRes = () => {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader: (k: string, v: string) => (headers[k] = v),
  } as unknown as ServerResponse & {
    headers: Record<string, string>;
  };
};

describe('registros', () => {
  it('usa o X-Request-Id que veio do proxy, se for seguro, e devolve na resposta', () => {
    const res = fakeRes();
    const id = requestId(
      {
        headers: { 'x-request-id': 'abc12345-proxy' },
      } as unknown as IncomingMessage,
      res,
    );
    expect(id).toBe('abc12345-proxy');
    expect(
      (res as unknown as { headers: Record<string, string> }).headers[
        'X-Request-Id'
      ],
    ).toBe('abc12345-proxy');
  });

  it('gera um id novo quando o recebido é estranho', () => {
    const id = requestId(
      { headers: { 'x-request-id': '<script>' } } as unknown as IncomingMessage,
      fakeRes(),
    );
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('apaga senha, código do 2FA, cookie e token', () => {
    const lines: string[] = [];
    const stream = new Writable({
      write: (chunk, _e, done) => (lines.push(String(chunk)), done()),
    });
    const logger = pino(
      { redact: { paths: REDACT_PATHS, censor: '[apagado]' } },
      stream,
    );
    logger.info({
      req: {
        headers: {
          cookie: 'mm_session=SEGREDO',
          authorization: 'Bearer SEGREDO',
        },
      },
      body: {
        email: 'a@b.com',
        password: 'SEGREDO',
        code: '123456',
        token: 'SEGREDO',
      },
    });
    const line = lines.join('');
    expect(line).not.toContain('SEGREDO');
    expect(line).not.toContain('123456');
    expect(line).toContain('a@b.com');
  });

  it('registra o id de quem está logado (nunca o e-mail)', () => {
    const { customProps } = loggerParams({ NODE_ENV: 'production' })
      .pinoHttp as {
      customProps: (req: unknown, res: unknown) => Record<string, unknown>;
    };
    const user = {
      userId: 'u-1',
      email: 'ana@b.com',
      name: 'Ana',
      permissions: [],
    };
    expect(customProps({ user }, {})).toEqual({ user_id: 'u-1' });
    expect(customProps({}, {})).toEqual({});
  });

  it('em produção, JSON puro; em desenvolvimento, texto legível', () => {
    const prod = loggerParams({ NODE_ENV: 'production' }).pinoHttp as {
      transport?: unknown;
      level: string;
    };
    const dev = loggerParams({ NODE_ENV: 'development' }).pinoHttp as {
      transport?: unknown;
      level: string;
    };
    expect(prod.transport).toBeUndefined();
    expect(prod.level).toBe('info');
    expect(dev.transport).toBeDefined();
    expect(
      loggerParams({ NODE_ENV: 'production', LOG_LEVEL: 'warn' }).pinoHttp,
    ).toMatchObject({ level: 'warn' });
  });
});
