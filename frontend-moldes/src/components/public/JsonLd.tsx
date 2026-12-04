/**
 * Bloco <script type="application/ld+json"> com dados estruturados para o
 * Google (ver utils/structuredData.ts). Invisível para quem visita.
 * O "<" é escapado para um texto cadastrado nunca fechar o <script>.
 */
export function JsonLd({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
