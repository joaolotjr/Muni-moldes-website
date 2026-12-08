import type { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Request, Response } from 'express';
import { isProduction } from '../../security';

/**
 * Entre a senha e o código do 2FA, a pessoa ainda não tem sessão: só este
 * cookie, válido por 5 minutos, que serve apenas para as rotas /auth/login/2fa*.
 * O token leva "purpose", e o JwtStrategy recusa qualquer token com purpose:
 * ele nunca vale como sessão.
 */
export const PENDING_COOKIE = 'mm_2fa';
export const PENDING_MINUTES = 5;

/** verify: já tem 2FA, falta o código. setup: administrador sem 2FA, precisa configurar. */
export type PendingPurpose = 'verify' | 'setup';

interface PendingPayload {
  sub: string;
  purpose: PendingPurpose;
}

function cookieOptions(): CookieOptions {
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : isProduction();
  // Caminho "/": atrás do proxy a API fica em /api/auth/login, e um cookie
  // preso a /auth/login nunca voltaria do navegador. Continua só para a API
  // (HttpOnly), só deste site (SameSite=Strict) e vale poucos minutos.
  return { httpOnly: true, sameSite: 'strict', secure, path: '/' };
}

export function setPendingCookie(
  res: Response,
  jwt: JwtService,
  userId: string,
  purpose: PendingPurpose,
) {
  const token = jwt.sign({ sub: userId, purpose } satisfies PendingPayload, {
    expiresIn: `${PENDING_MINUTES}m`,
  });
  res.cookie(PENDING_COOKIE, token, {
    ...cookieOptions(),
    maxAge: PENDING_MINUTES * 60_000,
  });
}

export function clearPendingCookie(res: Response) {
  res.clearCookie(PENDING_COOKIE, cookieOptions());
}

/** Id do usuário do login pendente, se o cookie existe, é válido e tem a finalidade pedida. */
export function readPending(
  req: Request,
  jwt: JwtService,
  purpose: PendingPurpose,
): string | null {
  const header = req.headers?.cookie ?? '';
  const raw = header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PENDING_COOKIE}=`))
    ?.slice(PENDING_COOKIE.length + 1);
  if (!raw) return null;
  try {
    const payload = jwt.verify<PendingPayload>(decodeURIComponent(raw));
    return payload.purpose === purpose ? payload.sub : null;
  } catch {
    return null;
  }
}
