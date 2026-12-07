import { describe, expect, it } from 'vitest';
import { collection, product } from '../test/factories';
import { collectionCover, collectionsOf, countByCollectionId, matchesSearch, productCover } from './products';

const bombons = collection();
const pascoa = collection({ id: 'c-pascoa', name: 'Páscoa', slug: 'pascoa' });

describe('produtos e categorias', () => {
  it('resposta antiga só com a categoria principal ainda conta', () => {
    expect(collectionsOf(product({ collection: bombons }))).toEqual([bombons]);
    expect(collectionsOf(product())).toEqual([]);
  });

  it('um produto conta em todas as suas categorias', () => {
    const counts = countByCollectionId([
      product({ collections: [bombons, pascoa] }),
      product({ id: 'p-2', collections: [bombons] }),
    ]);
    expect(counts.get('c-bombons')).toBe(2);
    expect(counts.get('c-pascoa')).toBe(1);
  });

  it('busca pelo nome ou pelo código, sem diferenciar maiúsculas', () => {
    const p = product({ name: 'Coração Lapidado', code: 'MM-0142' });
    expect(matchesSearch(p, 'coração')).toBe(true);
    expect(matchesSearch(p, 'mm-0142')).toBe(true);
    expect(matchesSearch(p, '   ')).toBe(true);
    expect(matchesSearch(p, 'urso')).toBe(false);
  });

  it('capa do produto: a marcada como capa, senão a primeira', () => {
    const images = [
      { id: 'a', image_url: '/uploads/a.webp' },
      { id: 'b', image_url: '/uploads/b.webp', is_cover: true },
    ];
    expect(productCover(product({ images }))).toBe('/uploads/b.webp');
    expect(productCover(product({ images: images.slice(0, 1) }))).toBe('/uploads/a.webp');
    expect(productCover(product())).toBeNull();
  });

  describe('capa da categoria', () => {
    it('a enviada pelo painel tem preferência', () => {
      expect(collectionCover({ ...bombons, cover_url: '/uploads/capa.webp' }, [])).toBe('/uploads/capa.webp');
    });

    it('sem ela, a foto de um produto que tem a categoria como principal vem primeiro', () => {
      const secondary = product({
        id: 'p-sec',
        collection: pascoa,
        collections: [pascoa, bombons],
        images: [{ id: 's', image_url: '/uploads/secundaria.webp' }],
      });
      const principal = product({
        id: 'p-prin',
        collection: bombons,
        collections: [bombons],
        images: [{ id: 'p', image_url: '/uploads/principal.webp' }],
      });
      expect(collectionCover(bombons, [secondary, principal])).toBe('/uploads/principal.webp');
    });

    it('nenhum produto com foto: sem capa', () => {
      expect(collectionCover(bombons, [product({ collections: [bombons] })])).toBeNull();
    });
  });
});
