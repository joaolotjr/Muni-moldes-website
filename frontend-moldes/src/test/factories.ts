import type { Collection, Product } from '../types';
import type { SessionUser } from '../services/session';

/** Categoria de exemplo; passe só o que importa para o teste. */
export const collection = (over: Partial<Collection> = {}): Collection => ({
  id: 'c-bombons',
  name: 'Bombons',
  slug: 'bombons',
  ...over,
});

/** Produto de exemplo; passe só o que importa para o teste. */
export const product = (over: Partial<Product> = {}): Product => ({
  id: 'p-1',
  name: 'Bombom coração',
  slug: 'bombom-coracao',
  code: 'MM-0001',
  description: null,
  dimensions: null,
  final_weight: null,
  collection: null,
  images: [],
  ...over,
});

export const sessionUser = (over: Partial<SessionUser> = {}): SessionUser => ({
  id: 'u-1',
  name: 'Ana',
  email: 'ana@exemplo.com',
  permissions: ['products'],
  ...over,
});
