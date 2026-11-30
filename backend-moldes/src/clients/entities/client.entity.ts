import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export const CLIENT_TYPES = ['client', 'partner'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

/** Cliente ou parceiro exibido no site, cadastrado pelo painel. */
@Entity('clients')
export class Client {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  /** "client" (cliente) ou "partner" (parceiro). */
  @Column({ type: 'varchar', length: 20, default: 'client' })
  type: ClientType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logo_url: string | null;

  /** Cidade e estado, ex.: "Belo Horizonte, MG". */
  @Column({ type: 'varchar', length: 120, nullable: true })
  city: string | null;

  /** Site ou Instagram. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  link: string | null;

  /** Depoimento curto, só com autorização do cliente. */
  @Column({ type: 'text', nullable: true })
  testimonial: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  testimonial_author: string | null;

  /** Cargo ou função de quem deu o depoimento. */
  @Column({ type: 'varchar', length: 150, nullable: true })
  testimonial_role: string | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  /** Ordem de exibição: menor vem antes. */
  @Column({ type: 'int', default: 0 })
  sort_order: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
