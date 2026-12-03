import { MESSAGES } from '../i18n/messages';
import { localizePath, type Lang } from '../i18n/paths';

// Dados de contato e textos do site.
//
// Os valores de `defaultSettings` são o ponto de partida: valem enquanto ninguém alterar
// o campo em Painel > Configurações. O que for salvo lá fica no banco e passa a valer
// no lugar do padrão. ATENÇÃO: os contatos abaixo são de exemplo.

export const siteName = 'Muni Moldes';

/**
 * Tudo o que o painel pode alterar. As chaves são as mesmas do UpdateSettingsDto no backend
 * (backend-moldes/src/settings/dto); ao criar um campo novo, inclua nos dois lugares.
 */
export interface SiteSettings {
  // Contato
  /** Só dígitos, com código do país (55) e DDD. */
  whatsappNumber: string;
  phoneDisplay: string;
  email: string;
  instagramHandle: string;
  businessHours: string;
  /** Uma linha do endereço por linha de texto. */
  address: string;
  // Página inicial
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroText: string;
  homeStoryText: string;
  // Quem somos
  aboutTitle: string;
  aboutIntro: string;
  aboutStoryTitle: string;
  /** Parágrafos separados por uma linha em branco. */
  aboutStory: string;
  // Rodapé
  footerText: string;
  /**
   * Foto da página "Sobre nós" (/uploads/...). Muda só pelo envio de foto em
   * Configurações; vazio mostra a logo. Não vai no formulário de textos.
   */
  aboutImageUrl: string;
}

export const defaultSettings: SiteSettings = {
  whatsappNumber: '5511999999999',
  phoneDisplay: '(11) 99999-9999',
  email: 'contato@munimoldes.com.br',
  instagramHandle: '@munimoldes',
  businessHours: 'Segunda a sexta, das 9h às 18h',
  address: 'Rua dos Confeiteiros, 123\nBairro Doce, São Paulo, SP\nCEP 00000-000',

  heroBadge: 'Fábrica de moldes · Atacado e revenda',
  heroTitle: 'Moldes para chocolate e confeitaria,',
  heroHighlight: 'direto da fábrica.',
  heroText:
    'Catálogo completo para confeitarias, lojistas e revendedores. Escolha os modelos e peça o orçamento da quantidade que você precisa.',
  homeStoryText:
    'A Muni Moldes começou com a Mariluci, confeiteira que passou a fabricar os próprios moldes por não encontrar no mercado a qualidade que precisava. Hoje a fábrica produz para quem vive da confeitaria e conhece a diferença que um bom molde faz na produção.',

  aboutTitle: 'Moldes feitos por quem conhece a rotina da confeitaria.',
  aboutIntro:
    'A Muni Moldes nasceu dentro de uma cozinha e hoje fabrica moldes para confeitarias, lojistas e revendedores.',
  aboutStoryTitle: 'A história da Mariluci',
  aboutStory: [
    'A história da Muni Moldes não começou em uma fábrica, e sim em uma cozinha. A Mariluci, confeiteira, queria criar doces com detalhes únicos e percebeu que faltavam no mercado moldes que fossem bonitos, bem acabados e duráveis.',
    'Ela passou a testar e produzir os próprios moldes de silicone. O que era uma ferramenta para uso próprio chamou a atenção de outras confeiteiras, e os pedidos começaram a chegar.',
    'Hoje a Muni Moldes é uma fábrica dedicada a moldes para confeitaria e artesanato, com o mesmo cuidado no detalhe que deu origem a tudo.',
  ].join('\n\n'),

  footerText:
    'Fábrica de moldes para chocolate e confeitaria. Atendemos pedidos em quantidade para confeitarias, lojistas e revendedores.',
  aboutImageUrl: '',
};

/**
 * Textos padrão em inglês, usados no site em inglês enquanto o campo não for
 * editado no painel. Depois de editado, vale a tradução automática do que foi
 * escrito em português (a API devolve com ?lang=en). Contatos não mudam.
 */
export const defaultSettingsEn: Partial<SiteSettings> = {
  businessHours: 'Monday to Friday, 9 am to 6 pm (Brasília time)',
  heroBadge: 'Mold factory · Wholesale and resale',
  heroTitle: 'Molds for chocolate and confectionery,',
  heroHighlight: 'straight from the factory.',
  heroText:
    'A complete catalog for confectioners, retailers and resellers. Pick the models and request a quote for the quantity you need.',
  homeStoryText:
    "Muni Moldes began with Mariluci, a confectioner who started making her own molds because she couldn't find the quality she needed on the market. Today the factory produces for people who make a living from confectionery and know the difference a good mold makes in production.",
  aboutTitle: 'Molds made by people who know the confectionery routine.',
  aboutIntro:
    'Muni Moldes was born in a kitchen and today manufactures molds for confectioners, retailers and resellers.',
  aboutStoryTitle: "Mariluci's story",
  aboutStory: [
    "The Muni Moldes story didn't start in a factory, but in a kitchen. Mariluci, a confectioner, wanted to create sweets with unique details and realized the market lacked molds that were beautiful, well finished and durable.",
    'She began testing and producing her own silicone molds. What started as a tool for her own use caught the attention of other confectioners, and the orders started coming in.',
    'Today Muni Moldes is a factory dedicated to molds for confectionery and crafts, with the same attention to detail that started it all.',
  ].join('\n\n'),
  footerText:
    'Mold factory for chocolate and confectionery. We handle bulk orders for confectioners, retailers and resellers.',
};

const DEFAULTS: Record<Lang, SiteSettings> = {
  pt: defaultSettings,
  en: { ...defaultSettings, ...defaultSettingsEn },
};

/**
 * Junta o que veio do banco com os padrões da língua, ignorando chaves
 * desconhecidas ou de tipo errado.
 */
export function mergeSettings(stored: unknown, lang: Lang = 'pt'): SiteSettings {
  const result = { ...DEFAULTS[lang] };
  if (stored && typeof stored === 'object') {
    for (const key of Object.keys(defaultSettings) as (keyof SiteSettings)[]) {
      const value = (stored as Record<string, unknown>)[key];
      if (typeof value === 'string') result[key] = value;
    }
  }
  return result;
}

/** Quebra um texto em parágrafos (separados por linha em branco). */
export function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
}

/**
 * Telefone no formato internacional, a partir do número do WhatsApp:
 * 5511999999999 → +55 11 99999-9999. Usado no site em inglês.
 */
export function internationalPhone(digits: string): string {
  const match = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(digits);
  return match ? `+55 ${match[1]} ${match[2]}-${match[3]}` : `+${digits}`;
}

/** Configurações mais os dados derivados e os links de WhatsApp, prontos para as páginas. */
export function buildSite(settings: SiteSettings, lang: Lang = 'pt') {
  const m = MESSAGES[lang];
  const whatsappLink = (message?: string) => {
    const base = `https://wa.me/${settings.whatsappNumber}`;
    return message ? `${base}?text=${encodeURIComponent(message)}` : base;
  };
  const handle = settings.instagramHandle.replace(/^@/, '');

  return {
    ...settings,
    phoneDisplay: lang === 'en' ? internationalPhone(settings.whatsappNumber) : settings.phoneDisplay,
    name: siteName,
    instagramUrl: handle ? `https://www.instagram.com/${handle}` : '',
    addressLines: settings.address.split('\n').map((line) => line.trim()).filter(Boolean),
    whatsappLink,
    /** Link de orçamento geral. */
    quoteUrl: whatsappLink(m.whatsapp.general),
    /** Mensagem de orçamento já com o nome, o código e o link do molde, na língua da página. */
    productQuoteLink: (product: { name: string; slug: string; code?: string | null }) =>
      whatsappLink(
        m.whatsapp.product(
          product.name,
          product.code,
          `${window.location.origin}${localizePath(`/molde/${product.slug}`, lang)}`,
        ),
      ),
  };
}

export type Site = ReturnType<typeof buildSite>;
