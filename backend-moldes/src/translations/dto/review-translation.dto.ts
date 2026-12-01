import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  TRANSLATION_STATUSES,
  type TranslationStatus,
} from '../entities/content-translation.entity';
import { TRANSLATABLE, type TranslatableTypeName } from '../translatable';

/** Aprovação no painel; com `text`, grava a tradução corrigida. */
export class ReviewTranslationDto {
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  text?: string;
}

export class ListTranslationsQuery {
  @IsOptional()
  @IsIn(TRANSLATION_STATUSES, { message: 'Situação inválida' })
  status?: TranslationStatus;

  @IsOptional()
  @IsIn(Object.keys(TRANSLATABLE), { message: 'Tipo de conteúdo inválido' })
  type?: TranslatableTypeName;

  /** Traduções de um conteúdo só (usar junto com `type`). */
  @IsOptional()
  @Matches(/^[\w-]{1,64}$/, { message: 'Conteúdo inválido' })
  entity_id?: string;
}
