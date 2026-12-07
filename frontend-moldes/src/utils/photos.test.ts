import { describe, expect, it } from 'vitest';
import { API_URL } from '../services/api';
import { photoSrcSet, photoUrl } from './photos';

const url = '/uploads/0b9c4f1e-2f6a-4c55-9d1a-3e2f1a0b9c4f.webp';

describe('fotos em vários tamanhos', () => {
  it('monta o endereço de cada versão', () => {
    expect(photoUrl(url)).toBe(`${API_URL}${url}`);
    expect(photoUrl(url, 'sm')).toBe(`${API_URL}/uploads/0b9c4f1e-2f6a-4c55-9d1a-3e2f1a0b9c4f-sm.webp`);
  });

  it('srcset com as três larguras, da menor para a maior', () => {
    expect(photoSrcSet(url)?.split(', ').map((part) => part.split(' ')[1])).toEqual(['400w', '1000w', '2000w']);
  });

  it('imagem que não veio do painel fica sem versões', () => {
    expect(photoSrcSet('/uploads/antiga.png')).toBeUndefined();
    expect(photoUrl('/uploads/antiga.png', 'sm')).toBe(`${API_URL}/uploads/antiga.png`);
  });
});
