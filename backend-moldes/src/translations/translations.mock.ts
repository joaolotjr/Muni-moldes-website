import { TranslationsService } from './translations.service';

/**
 * Substituto do TranslationsService nos testes dos outros módulos. A versão
 * traduzida devolve o mesmo conteúdo, para os testes não dependerem das traduções.
 */
export function translationsMock() {
  const same = <T>(_type: unknown, value: T) => Promise.resolve(value);
  return {
    sync: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    overlay: jest.fn(same),
    overlayOne: jest.fn(same),
    overlayProducts: jest.fn(<T>(value: T) => Promise.resolve(value)),
    overlaySettings: jest.fn(<T>(value: T) => Promise.resolve(value)),
  };
}

export const translationsProvider = () => ({
  provide: TranslationsService,
  useValue: translationsMock(),
});
