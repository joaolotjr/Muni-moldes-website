import type { Permission } from '../auth/permissions';

/** Como o texto é enviado ao tradutor: texto simples ou Markdown (notícias). */
export type TextFormat = 'text' | 'markdown';

export interface TranslatableType {
  /** Permissão necessária para revisar as traduções deste tipo. */
  permission: Permission;
  /** Rótulo no painel. */
  label: string;
  fields: Record<string, { label: string; format: TextFormat }>;
}

/**
 * O que é traduzido para o inglês. Código, medidas puramente numéricas, nomes de
 * clientes, endereço e contatos ficam de fora: são iguais nas duas línguas.
 */
export const TRANSLATABLE = {
  product: {
    permission: 'products',
    label: 'Produto',
    fields: {
      name: { label: 'Nome', format: 'text' },
      description: { label: 'Descrição', format: 'text' },
      dimensions: { label: 'Dimensões', format: 'text' },
      material: { label: 'Material', format: 'text' },
      piece_weight: { label: 'Peso da peça pronta', format: 'text' },
      final_weight: { label: 'Peso do molde', format: 'text' },
    },
  },
  collection: {
    permission: 'collections',
    label: 'Categoria',
    fields: { name: { label: 'Nome', format: 'text' } },
  },
  news: {
    permission: 'news',
    label: 'Notícia',
    fields: {
      title: { label: 'Título', format: 'text' },
      excerpt: { label: 'Resumo', format: 'text' },
      content: { label: 'Texto', format: 'markdown' },
    },
  },
  settings: {
    permission: 'settings',
    label: 'Textos do site',
    fields: {
      businessHours: { label: 'Horário de atendimento', format: 'text' },
      heroBadge: { label: 'Selo do topo', format: 'text' },
      heroTitle: { label: 'Título do topo', format: 'text' },
      heroHighlight: { label: 'Destaque do título', format: 'text' },
      heroText: { label: 'Texto do topo', format: 'text' },
      homeStoryText: { label: 'História na página inicial', format: 'text' },
      aboutTitle: { label: 'Título do Sobre nós', format: 'text' },
      aboutIntro: { label: 'Introdução do Sobre nós', format: 'text' },
      aboutStoryTitle: { label: 'Título da história', format: 'text' },
      aboutStory: { label: 'História', format: 'text' },
      footerText: { label: 'Texto do rodapé', format: 'text' },
    },
  },
  client: {
    permission: 'clients',
    label: 'Cliente ou parceiro',
    fields: {
      testimonial: { label: 'Depoimento', format: 'text' },
      testimonial_role: {
        label: 'Cargo de quem deu o depoimento',
        format: 'text',
      },
    },
  },
} as const satisfies Record<string, TranslatableType>;

export type TranslatableTypeName = keyof typeof TRANSLATABLE;

/** As configurações do site são uma linha só; este é o id usado nas traduções. */
export const SETTINGS_ENTITY_ID = 'site';

/** Línguas para as quais o conteúdo é traduzido (o original é português). */
export const TARGET_LANGS = ['en'] as const;
export type TargetLang = (typeof TARGET_LANGS)[number];

export function isTargetLang(value: unknown): value is TargetLang {
  return (
    typeof value === 'string' &&
    (TARGET_LANGS as readonly string[]).includes(value)
  );
}
