import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  hotp,
  otpauthUrl,
  totpCode,
  verifyTotp,
} from './totp';
import {
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  parseKey,
} from './secret-box';

// Vetores de teste do apêndice B da RFC 6238 (SHA-1, segredo "12345678901234567890").
const RFC_SECRET = Buffer.from('12345678901234567890');
const RFC_VECTORS: [number, string][] = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1111111111, '14050471'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
  [20000000000, '65353130'],
];

describe('TOTP', () => {
  it.each(RFC_VECTORS)(
    'confere com a RFC 6238 em t=%i',
    (seconds, expected) => {
      expect(hotp(RFC_SECRET, Math.floor(seconds / 30), 8)).toBe(expected);
    },
  );

  it('base32 vai e volta', () => {
    const data = Buffer.from('Muni Moldes 2FA!');
    expect(base32Decode(base32Encode(data))).toEqual(data);
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
  });

  it('segredo novo tem 32 caracteres base32 (160 bits)', () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpSecret()).not.toBe(secret);
  });

  describe('verifyTotp', () => {
    const secret = base32Encode(RFC_SECRET);
    const now = 1_111_111_111_000;
    const step = Math.floor(now / 30_000);

    it('aceita o código atual e devolve o intervalo', () => {
      expect(verifyTotp(secret, totpCode(secret, now), null, now)).toBe(step);
    });

    it('aceita o intervalo anterior e o seguinte, mas não mais longe', () => {
      expect(
        verifyTotp(secret, totpCode(secret, now - 30_000), null, now),
      ).toBe(step - 1);
      expect(
        verifyTotp(secret, totpCode(secret, now + 30_000), null, now),
      ).toBe(step + 1);
      expect(
        verifyTotp(secret, totpCode(secret, now - 90_000), null, now),
      ).toBeNull();
    });

    it('recusa código já usado', () => {
      const code = totpCode(secret, now);
      expect(verifyTotp(secret, code, step, now)).toBeNull();
    });

    it('aceita espaços, recusa formato errado', () => {
      const code = totpCode(secret, now);
      expect(
        verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`, null, now),
      ).toBe(step);
      expect(verifyTotp(secret, '12345', null, now)).toBeNull();
      expect(verifyTotp(secret, 'abcdef', null, now)).toBeNull();
    });
  });

  it('monta o endereço otpauth para o QR code', () => {
    expect(otpauthUrl('ABC', 'ana@example.com', 'Muni Moldes')).toBe(
      'otpauth://totp/Muni%20Moldes%3Aana%40example.com?secret=ABC&issuer=Muni+Moldes&algorithm=SHA1&digits=6&period=30',
    );
  });
});

describe('secret-box', () => {
  const key = Buffer.alloc(32, 7);

  it('cifra e decifra; cada cifra é diferente', () => {
    const a = encryptSecret('SEGREDO', key);
    expect(a).not.toContain('SEGREDO');
    expect(encryptSecret('SEGREDO', key)).not.toBe(a);
    expect(decryptSecret(a, key)).toBe('SEGREDO');
  });

  it('recusa com a chave errada ou texto adulterado', () => {
    const stored = encryptSecret('SEGREDO', key);
    expect(() => decryptSecret(stored, Buffer.alloc(32, 8))).toThrow();
    const parts = stored.split(':');
    parts[3] = Buffer.from('outro').toString('base64');
    expect(() => decryptSecret(parts.join(':'), key)).toThrow();
  });

  it('chave: vazia é null; tamanho errado é erro', () => {
    expect(parseKey(undefined)).toBeNull();
    expect(parseKey('  ')).toBeNull();
    expect(parseKey(Buffer.alloc(32).toString('base64'))).toHaveLength(32);
    expect(() => parseKey(Buffer.alloc(16).toString('base64'))).toThrow(
      '32 bytes',
    );
  });

  it('resumo do código de recuperação ignora hífen, espaço e caixa', () => {
    expect(hashRecoveryCode('abcd-efgh', key)).toBe(
      hashRecoveryCode('ABCD EFGH', key),
    );
    expect(hashRecoveryCode('ABCD-EFGH', key)).not.toBe(
      hashRecoveryCode('ABCD-EFGI', key),
    );
  });
});
