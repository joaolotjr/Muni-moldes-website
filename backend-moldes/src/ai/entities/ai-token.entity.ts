import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Permission } from '../../auth/permissions';
import { User } from '../../users/entities/user.entity';

/**
 * Token de acesso pessoal para assistentes de IA (servidor MCP). Pertence a
 * um usuário e vale só para as áreas escolhidas, sempre dentro das permissões
 * que ele tem no momento. O token em si nunca é gravado: só o resumo.
 */
@Entity('ai_access_tokens')
@Index(['user_id'])
export class AiAccessToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Onde é usado, para reconhecer na lista (ex.: "Claude Code no notebook"). */
  @Column({ type: 'varchar', length: 80 })
  name: string;

  /** SHA-256 do token, em hexadecimal. */
  @Index({ unique: true })
  @Column({ type: 'char', length: 64, select: false })
  token_hash: string;

  /** Começo do token, para a pessoa reconhecer qual é (mm_ab12...). */
  @Column({ type: 'varchar', length: 12 })
  prefix: string;

  /** Áreas liberadas para a IA (nunca "users"). */
  @Column({ type: 'text', array: true })
  permissions: Permission[];

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  last_used_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  revoked_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
