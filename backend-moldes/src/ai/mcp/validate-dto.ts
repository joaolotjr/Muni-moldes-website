import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate } from 'class-validator';
import { ToolError } from './mcp-context';

/**
 * Passa os dados de uma ferramenta pelo MESMO formulário (DTO) que o painel
 * usa, com as mesmas regras e mensagens. Nas rotas HTTP isso é feito pelo
 * ValidationPipe do Nest; nas ferramentas MCP, que não passam por rota, é aqui.
 * Campo fora do formulário é recusado, como no painel.
 */
export async function validateDto<T extends object>(
  cls: ClassConstructor<T>,
  data: object,
): Promise<T> {
  const instance = plainToInstance(cls, data);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length) {
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    throw new ToolError(`Dados recusados: ${messages.join('. ')}.`);
  }
  return instance;
}
