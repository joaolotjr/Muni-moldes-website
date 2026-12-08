import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';
import type { Permission } from '../../auth/permissions';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password_hash: string;

  // Áreas do painel liberadas para este usuário.
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  permissions: Permission[];

  // Conta desativada não entra no painel, mas continua cadastrada.
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  // ---- Verificação em duas etapas (ver auth/two-factor)

  /**
   * Segredo do aplicativo autenticador, cifrado. Preenchido já na configuração
   * (antes de confirmar); só vale quando totp_enabled_at está preenchido.
   * select: false: nunca sai do banco sem ser pedido.
   */
  @Column({ type: 'text', nullable: true, select: false })
  totp_secret: string | null;

  /** Quando o 2FA foi ativado. Vazio: desligado. */
  @Column({ type: 'timestamptz', nullable: true })
  totp_enabled_at: Date | null;

  /** Último intervalo de 30 s aceito: o mesmo código não vale duas vezes. */
  @Column({ type: 'integer', nullable: true, select: false })
  totp_last_step: number | null;

  /**
   * Versão das sessões da conta: vai dentro do token. Sair ou trocar a senha
   * soma 1, e todo token emitido antes deixa de valer na hora, em qualquer
   * aparelho (item 1.3 do plano).
   */
  @Column({ type: 'integer', default: 0 })
  session_version: number;
}
