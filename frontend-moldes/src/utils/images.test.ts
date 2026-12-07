import { describe, expect, it } from 'vitest';
import { imageFormData, imageRejection, MAX_ORIGINAL_MB, shrinkImage } from './images';

const file = (name: string, type: string, bytes = 10) => new File([new Uint8Array(bytes)], name, { type });

describe('imageRejection', () => {
  it('aceita os formatos de foto', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']) {
      expect(imageRejection(file('foto', type))).toBeNull();
    }
  });

  it('recusa o que não é foto, dizendo o nome do arquivo', () => {
    expect(imageRejection(file('contrato.pdf', 'application/pdf'))).toContain('"contrato.pdf" não é uma imagem');
    expect(imageRejection(file('logo.svg', 'image/svg+xml'))).not.toBeNull();
  });

  it('recusa arquivo acima do limite', () => {
    const big = file('enorme.jpg', 'image/jpeg');
    Object.defineProperty(big, 'size', { value: (MAX_ORIGINAL_MB + 1) * 1024 * 1024 });
    expect(imageRejection(big)).toContain(`passa de ${MAX_ORIGINAL_MB} MB`);
  });
});

describe('shrinkImage', () => {
  it('não mexe em arquivo pequeno nem em GIF (pode ser animado)', async () => {
    const small = file('foto.jpg', 'image/jpeg');
    const gif = file('anim.gif', 'image/gif', 2 * 1024 * 1024);

    await expect(shrinkImage(small)).resolves.toBe(small);
    await expect(shrinkImage(gif)).resolves.toBe(gif);
  });

  it('monta o corpo do envio com o campo "file"', async () => {
    const photo = file('foto.jpg', 'image/jpeg');
    const body = await imageFormData(photo);
    expect(body.get('file')).toBeInstanceOf(File);
  });
});
