/** Serviço externo de tradução. Hoje só a DeepL; outro serviço implementa esta mesma interface. */
export interface TranslationProvider {
  /** Falso quando não há chave configurada: as traduções ficam pendentes. */
  readonly enabled: boolean;
  /**
   * Traduz do português para a língua pedida, na mesma ordem dos textos.
   * Com html=true, preserva as marcações e não traduz o que estiver com translate="no".
   */
  translate(
    texts: string[],
    target: string,
    options?: { html?: boolean },
  ): Promise<string[]>;
  /** Consumo do mês: caracteres usados e limite. */
  usage(): Promise<{ used: number; limit: number } | null>;
}

export const TRANSLATION_PROVIDER = Symbol('TRANSLATION_PROVIDER');

/** A cota do mês acabou: não adianta tentar de novo antes de o mês virar. */
export class TranslationQuotaError extends Error {}
/** Falha passageira (excesso de pedidos, serviço fora do ar, rede): tentar de novo depois. */
export class TranslationUnavailableError extends Error {}
/** Pedido recusado (chave inválida, texto inválido): tentar de novo não resolve. */
export class TranslationRejectedError extends Error {}
