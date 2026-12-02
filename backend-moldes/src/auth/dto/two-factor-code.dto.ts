import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Código de 6 dígitos do aplicativo ou código de recuperação (XXXX-XXXX). */
export class TwoFactorCodeDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Digite o código.' })
  @MaxLength(20, { message: 'Código inválido.' })
  code: string;
}
