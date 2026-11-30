import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

/** Ordem nova: todos os ids, na ordem desejada. */
export class ReorderClientsDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ArrayUnique({ message: 'Cadastro repetido na lista' })
  @IsUUID(undefined, { each: true, message: 'Cadastro inválido' })
  ids: string[];
}
