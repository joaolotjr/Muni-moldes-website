import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { AI_PERMISSIONS, type AiPermission } from '../ai-permissions';

export class CreateAiTokenDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2, {
    message: 'Dê um nome ao acesso (ex.: Claude Code no notebook).',
  })
  @MaxLength(80)
  name: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Escolha pelo menos uma área.' })
  @ArrayUnique()
  @IsIn(AI_PERMISSIONS, {
    each: true,
    message: 'Área não disponível para a IA.',
  })
  permissions: AiPermission[];

  /** Validade em dias. */
  @IsInt()
  @Min(1)
  @Max(90, { message: 'A validade máxima é de 90 dias.' })
  days: number;
}
