import { describe, expect, it } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('tira acentos, deixa minúsculo e troca espaços por hífen', () => {
    expect(slugify('Coração Lapidado 3D')).toBe('coracao-lapidado-3d');
  });

  it('junta símbolos repetidos e limpa as pontas', () => {
    expect(slugify('  --Pão de Mel!! (grande)--  ')).toBe('pao-de-mel-grande');
  });

  it('texto só com símbolos vira vazio', () => {
    expect(slugify('!!! ???')).toBe('');
  });
});
