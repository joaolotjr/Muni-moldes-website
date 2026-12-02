import type { Permission } from '../auth/permissions';

/**
 * Áreas que a IA pode usar (decisão #19): conteúdo do site. Usuários,
 * permissões, registro de atividades e acessos ficam de fora sempre, mesmo
 * para administradores.
 */
export const AI_PERMISSIONS = [
  'products',
  'collections',
  'news',
  'settings',
  'clients',
] as const satisfies readonly Permission[];
export type AiPermission = (typeof AI_PERMISSIONS)[number];

export function isAiPermission(value: string): value is AiPermission {
  return (AI_PERMISSIONS as readonly string[]).includes(value);
}

/** O que o token pode fazer agora: o que ele pediu, dentro do que o usuário ainda tem. */
export function effectivePermissions(
  tokenPermissions: readonly string[],
  userPermissions: readonly string[],
): AiPermission[] {
  return tokenPermissions
    .filter(isAiPermission)
    .filter((p) => userPermissions.includes(p));
}
