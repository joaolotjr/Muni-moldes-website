export type ProductBadge = 'new' | 'bestseller';

export const badgeLabels: Record<ProductBadge, string> = {
  new: 'Lançamento',
  bestseller: 'Mais vendido',
};

export interface Collection {
  id: string;
  name: string;
  slug: string;
  sort_order?: number;
  /** Foto de capa enviada pelo painel. Sem ela, o site usa a capa automática. */
  cover_url?: string | null;
  // Campos de visibilidade, usados no painel.
  is_active?: boolean;
  active_from?: string | null;
  active_until?: string | null;
}

export interface ProductImage {
  id: string;
  image_url: string;
  is_cover?: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  dimensions: string | null;
  /** Peso aproximado do molde. */
  final_weight: string | null;
  /** Código de referência, ex.: MM-0142. */
  code?: string | null;
  cavities?: number | null;
  material?: string | null;
  /** Peso da peça pronta, ex.: "20 g por cavidade". */
  piece_weight?: string | null;
  min_order?: number | null;
  /** Categoria principal. */
  collection: Collection | null;
  /** Todas as categorias, incluindo a principal. */
  collections?: Collection[];
  /** Aparece em "Destaques" na home e primeiro no catálogo. */
  is_featured?: boolean;
  badge?: ProductBadge | null;
  /** Ordem no catálogo: menor vem antes. */
  sort_order?: number;
  created_at?: string;
  images: ProductImage[];
  // Campos de visibilidade, usados no painel.
  collection_id?: string | null;
  is_active?: boolean;
  active_from?: string | null;
  active_until?: string | null;
}

export type NewsCategory = 'lancamentos' | 'eventos' | 'tutoriais' | 'novidades';
export type NewsStatus = 'draft' | 'published';

export interface NewsPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  /** Só vem na notícia aberta e no painel; a listagem do site não traz o texto. */
  content?: string;
  category: NewsCategory;
  tags: string[];
  cover_image_url: string | null;
  status?: NewsStatus;
  published_at: string | null;
  author_name: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  permissions: import('./config/permissions').Permission[];
  is_active: boolean;
  created_at: string;
  two_factor_enabled?: boolean;
}

export interface AuditLog {
  id: string;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
  action: string;
  area: string;
  target: string | null;
  ip: string | null;
  /** Por onde foi feito, quando não foi pelo painel (ex.: "IA · Claude Code no notebook"). */
  via?: string | null;
}

export type ClientType = 'client' | 'partner';

export const clientTypeLabels: Record<ClientType, string> = {
  client: 'Cliente',
  partner: 'Parceiro',
};

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  logo_url: string | null;
  city: string | null;
  link: string | null;
  testimonial: string | null;
  testimonial_author: string | null;
  testimonial_role: string | null;
  is_active: boolean;
  sort_order: number;
}

/** Situação de uma tradução (igual ao backend, em translations/entities). */
export type TranslationStatus = 'pending' | 'auto' | 'reviewed' | 'stale';
export type TranslatableType = 'product' | 'collection' | 'news' | 'settings' | 'client';

export const translationStatusLabels: Record<TranslationStatus, string> = {
  auto: 'A revisar',
  stale: 'Português mudou',
  pending: 'Na fila',
  reviewed: 'Revisada',
};

export interface Translation {
  id: string;
  entity_type: TranslatableType;
  entity_id: string;
  field: string;
  lang: string;
  /** Texto em português que gerou a tradução. */
  source_text: string;
  text: string | null;
  status: TranslationStatus;
  last_error: string | null;
  attempts: number;
  reviewed_by: string | null;
  updated_at: string;
  entity_title: string | null;
  type_label: string;
  field_label: string;
}

export interface TranslationSummary {
  counts: Record<TranslationStatus, number>;
  /** Falso enquanto a chave da DeepL não estiver configurada no servidor. */
  enabled: boolean;
  usage: { used: number; limit: number } | null;
  error?: string;
}

/** Situação da verificação em duas etapas de quem está logado (GET /auth/2fa). */
export interface TwoFactorStatus {
  enabled: boolean;
  /** Obrigatória para administradores (permissão "Usuários"). */
  required: boolean;
  /** Falso se o servidor não tem a chave configurada (só em desenvolvimento). */
  available: boolean;
  recovery_codes_left: number;
}

/** Início da configuração: QR code e a chave para digitar à mão. */
export interface TwoFactorSetupData {
  secret: string;
  otpauth_url: string;
  qr_svg: string;
}

/** Acesso por IA (token pessoal para o servidor MCP). O token só vem na criação. */
export interface AiToken {
  id: string;
  name: string;
  /** Começo do token, para reconhecer qual é (mm_ab12...). */
  prefix: string;
  permissions: import('./config/permissions').Permission[];
  expires_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
  status: 'active' | 'expired' | 'revoked';
  /** Só na resposta da criação. */
  token?: string;
}
