/**
 * Dados estruturados (JSON-LD, schema.org) para o Google — item 4.4 do plano.
 * Funções puras: recebem os dados da página e devolvem o objeto que o
 * componente <JsonLd> coloca na página. Endereços sempre completos.
 *
 * Observação: o Google só mostra o produto com destaque visual (preço,
 * estrelas) quando há "offers" ou avaliações; como o site não mostra preço,
 * estes dados servem para o Google entender o catálogo e montar o caminho
 * (breadcrumb) no resultado.
 */
import { siteName } from '../config/site';
import type { NewsPost, Product } from '../types';

/** Endereço completo a partir de um caminho ou endereço (fotos da API, páginas). */
export function absoluteUrl(origin: string, pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return origin.replace(/\/$/, '') + (pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`);
}

interface OrganizationInput {
  origin: string;
  url: string;
  description: string;
  whatsappNumber: string;
  email?: string;
  instagramUrl?: string;
  addressLines: string[];
}

/** A empresa: nome, logo, contato e redes. Vai na página inicial. */
export function organizationLd(input: OrganizationInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: siteName,
    url: input.url,
    logo: absoluteUrl(input.origin, '/logo.png'),
    description: input.description,
    ...(input.email ? { email: input.email } : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'sales',
      telephone: `+${input.whatsappNumber}`,
      availableLanguage: ['Portuguese', 'English'],
    },
    ...(input.instagramUrl ? { sameAs: [input.instagramUrl] } : {}),
    ...(input.addressLines.length
      ? { address: { '@type': 'PostalAddress', streetAddress: input.addressLines.join(', '), addressCountry: 'BR' } }
      : {}),
  };
}

interface ProductInput {
  origin: string;
  url: string;
  product: Product;
  /** Endereços das fotos (como a API devolve: /uploads/... ou completos). */
  images: string[];
  description: string;
  /** Caminho: Catálogo → Categoria → Produto, com nome e endereço de cada passo. */
  breadcrumb: { name: string; url: string }[];
}

/** O produto e o caminho até ele. Vai na página do molde. */
export function productLd({ origin, url, product, images, description, breadcrumb }: ProductInput) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      url,
      description,
      ...(product.code ? { sku: product.code, mpn: product.code } : {}),
      ...(images.length ? { image: images.map((image) => absoluteUrl(origin, image)) } : {}),
      brand: { '@type': 'Brand', name: siteName },
      manufacturer: { '@type': 'Organization', name: siteName },
      ...(product.collection ? { category: product.collection.name } : {}),
      ...(product.material ? { material: product.material } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumb.map((step, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: step.name,
        item: absoluteUrl(origin, step.url),
      })),
    },
  ];
}

/** A notícia. Vai na página da notícia. */
export function articleLd(origin: string, url: string, post: NewsPost, image: string | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title.slice(0, 110),
    url,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(image ? { image: [absoluteUrl(origin, image)] } : {}),
    ...(post.published_at ? { datePublished: post.published_at } : {}),
    ...(post.updated_at ? { dateModified: post.updated_at } : {}),
    author: post.author_name
      ? { '@type': 'Person', name: post.author_name }
      : { '@type': 'Organization', name: siteName },
    publisher: { '@type': 'Organization', name: siteName, logo: { '@type': 'ImageObject', url: absoluteUrl(origin, '/logo.png') } },
  };
}
