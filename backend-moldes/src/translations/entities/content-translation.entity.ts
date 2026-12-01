import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Situação de uma tradução:
 * - pending: o português mudou e a tradução ainda não foi feita (falha, cota, sem chave);
 * - auto: traduzida automaticamente, aguardando revisão no painel;
 * - reviewed: aprovada ou corrigida por alguém do painel;
 * - stale: estava revisada, mas o português mudou depois; o texto revisado é mantido.
 */
export const TRANSLATION_STATUSES = [
  'pending',
  'auto',
  'reviewed',
  'stale',
] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

/** Tradução de um campo de um conteúdo do site. O original em português fica na própria entidade. */
@Entity('content_translations')
@Index(['entity_type', 'entity_id', 'field', 'lang'], { unique: true })
@Index(['status'])
export class ContentTranslation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** product, collection, news, settings ou client (ver translatable.ts). */
  @Column({ type: 'varchar', length: 30 })
  entity_type: string;

  /** Id do conteúdo; "site" para as configurações. */
  @Column({ type: 'varchar', length: 64 })
  entity_id: string;

  @Column({ type: 'varchar', length: 60 })
  field: string;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  lang: string;

  /** Texto em português que gerou (ou foi revisado junto com) esta tradução. */
  @Column({ type: 'text' })
  source_text: string;

  /** Texto traduzido. Vazio enquanto pendente: o site mostra o português. */
  @Column({ type: 'text', nullable: true })
  text: string | null;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status: TranslationStatus;

  /** Último erro ao traduzir, para aparecer no painel. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  last_error: string | null;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  /** Nome de quem revisou por último. */
  @Column({ type: 'varchar', length: 150, nullable: true })
  reviewed_by: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
