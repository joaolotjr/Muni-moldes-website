import { describe, expect, it } from 'vitest';
import { isoToLocalInput, localInputToIso } from './dates';

describe('datas do campo datetime-local', () => {
  it('vazio ou inválido vira campo vazio', () => {
    expect(isoToLocalInput(null)).toBe('');
    expect(isoToLocalInput(undefined)).toBe('');
    expect(isoToLocalInput('não é data')).toBe('');
    expect(localInputToIso('')).toBeNull();
  });

  it('ida e volta preservam o mesmo instante, em qualquer fuso', () => {
    const iso = '2026-12-24T18:30:00.000Z';
    const local = isoToLocalInput(iso);

    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(localInputToIso(local)).toBe(iso);
  });
});
