import { PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { Trim, TrimToNull } from '../../common/validation';
import { CLIENT_TYPES } from '../entities/client.entity';
import type { ClientType } from '../entities/client.entity';

export const TESTIMONIAL_MAX_LENGTH = 400;

/** Dados enviados pelo painel ao criar um cliente ou parceiro. */
export class CreateClientDto {
  @Trim()
  @IsString({ message: 'O nome é obrigatório' })
  @IsNotEmpty({ message: 'O nome é obrigatório' })
  @MaxLength(150, { message: 'O nome pode ter até 150 caracteres' })
  name: string;

  @IsOptional()
  @IsIn(CLIENT_TYPES, { message: 'Escolha cliente ou parceiro' })
  type?: ClientType;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(120, { message: 'A cidade pode ter até 120 caracteres' })
  city?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'O link deve ser um endereço completo, começando com https://' },
  )
  @MaxLength(300, { message: 'O link pode ter até 300 caracteres' })
  link?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(TESTIMONIAL_MAX_LENGTH, {
    message: `O depoimento pode ter até ${TESTIMONIAL_MAX_LENGTH} caracteres`,
  })
  testimonial?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(150, {
    message: 'O autor do depoimento pode ter até 150 caracteres',
  })
  testimonial_author?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(150, { message: 'O cargo pode ter até 150 caracteres' })
  testimonial_role?: string | null;

  @IsOptional()
  @IsBoolean({ message: 'O campo "ativo" deve ser verdadeiro ou falso' })
  is_active?: boolean;
}

/** Na alteração, todos os campos são opcionais: só o que vier é alterado. */
export class UpdateClientDto extends PartialType(CreateClientDto) {}
