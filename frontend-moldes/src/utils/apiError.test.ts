import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage, requestCode } from './apiError';

const httpError = (status: number, data: unknown, headers: Record<string, string> = {}) =>
  new AxiosError('falhou', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    data,
    headers,
  } as AxiosResponse);

describe('apiErrorMessage', () => {
  it('usa a mensagem da API em erro de validação', () => {
    expect(apiErrorMessage(httpError(400, { message: 'Código já usado.' }), 'Erro.')).toBe('Código já usado.');
  });

  it('junta a lista de validações', () => {
    const error = httpError(400, { message: ['Nome obrigatório', 'Endereço inválido'] });
    expect(apiErrorMessage(error, 'Erro.')).toBe('Nome obrigatório. Endereço inválido');
  });

  it('erro do servidor: troca a mensagem genérica pela alternativa com o código do pedido', () => {
    const error = httpError(500, { message: 'Internal server error' }, { 'x-request-id': 'a1b2c3d4-e5f6-7890' });

    expect(requestCode(error)).toBe('a1b2c3d4');
    expect(apiErrorMessage(error, 'Erro ao salvar.')).toBe(
      'Erro ao salvar. Se o erro continuar, informe o código a1b2c3d4.',
    );
  });

  it('erro 4xx não mostra código', () => {
    expect(requestCode(httpError(404, {}, { 'x-request-id': 'a1b2c3d4' }))).toBeNull();
  });

  it('erro do próprio navegador mantém o texto', () => {
    expect(apiErrorMessage(new Error('Foto grande demais.'), 'Erro.')).toBe('Foto grande demais.');
  });

  it('sem nada aproveitável, usa a alternativa', () => {
    expect(apiErrorMessage('???', 'Erro ao carregar.')).toBe('Erro ao carregar.');
  });
});
