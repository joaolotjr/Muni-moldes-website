import { describe, expect, it } from 'vitest';
import { buildSite, defaultSettings, internationalPhone, mergeSettings, paragraphs } from './site';

describe('configurações do site', () => {
  it('ignora chaves desconhecidas e valores que não são texto', () => {
    const merged = mergeSettings({ whatsappNumber: '5511912345678', heroTitle: 42, invasor: 'x' });

    expect(merged.whatsappNumber).toBe('5511912345678');
    expect(merged.heroTitle).toBe(defaultSettings.heroTitle);
    expect(merged).not.toHaveProperty('invasor');
  });

  it('sem nada salvo, usa os padrões', () => {
    expect(mergeSettings(null)).toEqual(defaultSettings);
  });

  it('quebra o texto em parágrafos pelas linhas em branco', () => {
    expect(paragraphs('Um.\n\n  Dois.\n \nTrês.')).toEqual(['Um.', 'Dois.', 'Três.']);
  });

  it('telefone internacional para o site em inglês', () => {
    expect(internationalPhone('5511999999999')).toBe('+55 11 99999-9999');
    expect(internationalPhone('551133334444')).toBe('+55 11 3333-4444');
    expect(internationalPhone('14155550100')).toBe('+14155550100');
  });
});

describe('links do WhatsApp', () => {
  const site = buildSite({ ...defaultSettings, whatsappNumber: '5511912345678', instagramHandle: '@munimoldes' });

  it('link com a mensagem codificada', () => {
    expect(site.whatsappLink()).toBe('https://wa.me/5511912345678');
    expect(site.whatsappLink('Olá & tchau')).toBe('https://wa.me/5511912345678?text=Ol%C3%A1%20%26%20tchau');
    expect(site.instagramUrl).toBe('https://www.instagram.com/munimoldes');
  });

  it('orçamento de um molde leva nome, código e o link da ficha', () => {
    const text = decodeURIComponent(
      site.productQuoteLink({ name: 'Coração', slug: 'coracao', code: 'MM-0142' }).split('?text=')[1],
    );
    expect(text).toContain('*Coração* (código MM-0142)');
    expect(text).toContain(`Link: ${window.location.origin}/molde/coracao`);
  });

  it('no site em inglês, o link da ficha é o endereço em inglês', () => {
    const en = buildSite(defaultSettings, 'en');
    const text = decodeURIComponent(en.productQuoteLink({ name: 'Heart', slug: 'coracao' }).split('?text=')[1]);
    expect(text).toContain(`${window.location.origin}/en/mold/coracao`);
  });
});
