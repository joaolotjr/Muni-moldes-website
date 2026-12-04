import { useEffect, useMemo, useState, useCallback, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Factory, MessagesSquare, Package } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { useSite } from '../../contexts/SiteContext';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { IntroSplash } from '../../components/public/IntroSplash';
import { INTRO_HERO_OFFSET_MS, shouldShowIntro } from '../../utils/intro';
import { ProductCard } from '../../components/public/ProductCard';
import { QuoteBand } from '../../components/public/QuoteBand';
import type { Collection, Product } from '../../types';
import { collectionCover, countByCollectionId } from '../../utils/products';
import { useI18n } from '../../i18n/I18nContext';
import { JsonLd } from '../../components/public/JsonLd';
import { organizationLd } from '../../utils/structuredData';
import { usePageMeta } from '../../hooks/usePageMeta';
import { ClientsSection } from '../../components/public/ClientsSection';

// Ícone e cor de cada diferencial; os textos estão em i18n (home.differentials), na mesma ordem.
const differentialStyles = [
  { icon: Factory, tone: 'bg-secondary-soft/50 text-secondary' },
  { icon: Package, tone: 'bg-primary-soft/25 text-primary' },
  { icon: MessagesSquare, tone: 'bg-surface-high text-ink-soft' },
];

// Fundos alternados dos cartões de linha, nos tons do logo.
const collectionTones = [
  'bg-primary-pale text-primary-dark',
  'bg-secondary-soft text-secondary-dark',
  'bg-surface-high text-ink',
];
// Com foto, a mesma cor vira um véu escuro, mais forte embaixo, onde fica o nome.
const collectionVeils = [
  'from-primary-dark/90 via-primary-dark/45 to-primary-dark/15',
  'from-secondary-dark/90 via-secondary-dark/45 to-secondary-dark/15',
  'from-ink/85 via-ink/40 to-ink/10',
];

export function Home() {
  const site = useSite();
  const { m, lp } = useI18n();
  // Página inicial: título e descrição padrão do site (i18n meta.title/description).
  usePageMeta({});
  const differentials = m.home.differentials.map((text, index) => ({ ...differentialStyles[index], ...text }));
  const steps = m.home.steps;
  // Decidido uma vez, na montagem: a abertura não volta ao navegar entre páginas.
  const [introVisible, setIntroVisible] = useState(shouldShowIntro);
  const [heroOffset] = useState(() => (introVisible ? INTRO_HERO_OFFSET_MS : 0));
  const hideIntro = useCallback(() => setIntroVisible(false), []);
  const cascade = (ms: number, rise?: number) =>
    ({ '--d': `${ms}ms`, ...(rise ? { '--rise': `${rise}px` } : {}) }) as CSSProperties;
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [collectionsRes, productsRes] = await Promise.all([
          api.get<Collection[]>('/collections?public=true'),
          api.get<Product[]>('/products?public=true'),
        ]);
        setCollections(collectionsRes.data);
        setProducts(productsRes.data);
      } catch (error) {
        console.error('Error fetching data for home', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const countByCollection = useMemo(() => countByCollectionId(products), [products]);

  const featuredProducts = useMemo(() => products.filter((p) => p.is_featured).slice(0, 6), [products]);
  // Os destaques já aparecem acima; aqui entram os mais novos que não são destaque.
  const latestProducts = useMemo(
    () =>
      [...products]
        .filter((p) => !p.is_featured)
        .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
        .slice(0, 6),
    [products],
  );

  return (
    <div className="flex-1">
      <JsonLd
        data={organizationLd({
          origin: window.location.origin,
          url: window.location.origin + lp('/'),
          description: site.footerText,
          whatsappNumber: site.whatsappNumber,
          email: site.email,
          instagramUrl: site.instagramUrl,
          addressLines: site.addressLines,
        })}
      />
      {introVisible && <IntroSplash onDone={hideIntro} />}

      {/* Abertura */}
      <section
        className="overflow-hidden bg-surface-low"
        style={{ '--hero-offset': `${heroOffset}ms` } as CSSProperties}
      >
        <div className="container-page grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
          <div>
            {site.heroBadge && (
              <span className="hero-cascade chip bg-secondary-soft px-4 py-1.5 text-[11px] text-secondary-dark" style={cascade(0, 8)}>
                {site.heroBadge}
              </span>
            )}
            <h1 className="heading-1 mt-5 sm:mt-6">
              <span className="hero-cascade block" style={cascade(150, 18)}>
                {site.heroTitle}
              </span>{' '}
              <span className="hero-cascade block font-normal italic text-primary" style={cascade(400, 18)}>
                {site.heroHighlight}
              </span>
            </h1>
            <p className="hero-cascade mt-5 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg" style={cascade(700, 12)}>
              {site.heroText}
            </p>
            <div className="hero-cascade mt-8 flex flex-col gap-3 sm:flex-row sm:gap-4" style={cascade(950, 10)}>
              <Link to={lp('/catalogo')} className="btn btn-primary sm:px-10 sm:py-4">
                {m.home.exploreCatalog}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={site.quoteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline sm:px-10 sm:py-4"
              >
                <WhatsAppIcon className="h-4 w-4" />
                {m.common.requestQuote}
              </a>
            </div>
          </div>

          {/* Selo da marca com amostras de cor, a partir do tablet */}
          <div
            className="hero-cascade relative mx-auto hidden h-80 w-80 md:block lg:h-[26rem] lg:w-[26rem]"
            style={{ ...cascade(300, 24), '--dur': '1100ms' } as CSSProperties}
            aria-hidden="true"
          >
            <div className="absolute inset-6 flex items-center justify-center rounded-full bg-white shadow-soft">
              <img src="/logo.png" alt="" className="h-3/4 w-3/4 object-contain" />
            </div>
            <div className="absolute right-0 top-2 h-20 w-20 rounded-full bg-linear-to-br from-primary-soft to-primary shadow-lift" />
            <div className="absolute bottom-4 left-0 h-14 w-14 rounded-full bg-linear-to-br from-[#accec5] to-secondary shadow-lift" />
          </div>
        </div>
      </section>

      {/* Diferenciais */}
      <section className="container-page py-14 sm:py-24">
        <div className="text-center">
          <h2 className="heading-2">{m.home.whyTitle}</h2>
          <div className="mx-auto mt-4 h-1 w-20 rounded-full bg-primary-soft" />
        </div>
        <div className="mt-10 grid gap-4 sm:mt-16 md:grid-cols-3 md:gap-8">
          {differentials.map((item) => (
            <div key={item.title} className="card flex gap-4 p-5 md:block md:p-10">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full md:mb-6 md:h-14 md:w-14 ${item.tone}`}>
                <item.icon className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="heading-3">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft md:mt-4 md:text-base">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Como comprar */}
      <section className="bg-surface-high/40">
        <div className="container-page py-14 sm:py-24">
          <div className="text-center">
            <h2 className="heading-2">{m.home.howTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-ink-soft">{m.home.howText}</p>
          </div>
          <ol className="mt-10 grid gap-6 sm:mt-16 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4 sm:block sm:text-center">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-serif text-xl font-semibold text-white sm:mx-auto sm:mb-6 sm:h-16 sm:w-16 sm:text-2xl">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-serif text-lg font-semibold sm:text-xl">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft sm:mt-3">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Linhas e últimos moldes */}
      {(loading || collections.length > 0 || latestProducts.length > 0) && (
        <section className="bg-surface-low">
          <div className="container-page py-14 sm:py-24">
            <div className="flex items-end justify-between gap-6">
              <div>
                <h2 className="heading-2">{m.home.linesTitle}</h2>
                <p className="mt-2 text-ink-soft">{m.home.linesText}</p>
              </div>
              <Link
                to={lp('/catalogo')}
                className="group hidden shrink-0 items-center gap-1 border-b border-primary-soft pb-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-primary sm:flex"
              >
                {m.common.viewFullCatalog}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {loading ? (
              <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-6 lg:grid-cols-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface-high sm:h-44" />
                ))}
              </div>
            ) : (
              <>
                {collections.length > 0 && (
                  <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-6 lg:grid-cols-3">
                    {collections.slice(0, 6).map((collection, index) => {
                      const count = countByCollection.get(collection.id) ?? 0;
                      const cover = collectionCover(collection, products);
                      const tone = index % collectionTones.length;
                      return (
                        <li key={collection.id}>
                          <Link
                            to={lp(`/catalogo?colecao=${collection.slug}`)}
                            className={`group relative isolate flex h-32 flex-col justify-between overflow-hidden rounded-2xl p-4 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift sm:h-44 sm:p-7 ${
                              cover ? 'bg-ink text-white' : collectionTones[tone]
                            }`}
                          >
                            {cover && (
                              <>
                                <img
                                  src={`${API_URL}${cover}`}
                                  alt=""
                                  loading="lazy"
                                  className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                                />
                                <span className={`absolute inset-0 -z-10 bg-linear-to-t ${collectionVeils[tone]}`} aria-hidden="true" />
                              </>
                            )}
                            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-80">
                              {m.common.molds(count)}
                            </span>
                            <span className="flex items-end justify-between gap-2">
                              <span className="font-serif text-lg font-semibold leading-tight sm:text-2xl">
                                {collection.name}
                              </span>
                              <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {featuredProducts.length > 0 && (
                  <>
                    <h3 className="heading-3 mt-12 sm:mt-16">{m.home.featured}</h3>
                    <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-6 lg:grid-cols-3">
                      {featuredProducts.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                  </>
                )}

                {latestProducts.length > 0 && (
                  <>
                    <h3 className="heading-3 mt-12 sm:mt-16">{m.home.latest}</h3>
                    <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-6 lg:grid-cols-3">
                      {latestProducts.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            <Link to={lp('/catalogo')} className="btn btn-outline mt-8 w-full sm:hidden">
              {m.common.viewFullCatalog}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      {/* Clientes e parceiros (só aparece com cadastro ativo) */}
      <ClientsSection />

      {/* Nossa história */}
      <section className="container-page py-14 sm:py-24 lg:py-32">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-20">
          <div className="lg:w-5/12">
            <div className="mx-auto flex aspect-[4/3] max-w-md items-center justify-center rounded-2xl bg-white shadow-soft lg:aspect-square">
              <img src="/logo.png" alt={m.common.logoAlt} className="h-3/5 object-contain" />
            </div>
          </div>
          <div className="lg:w-7/12">
            <p className="eyebrow">{m.home.storyEyebrow}</p>
            <h2 className="heading-2 mt-4">
              {m.home.storyTitle} <span className="italic">{m.home.storyTitleHighlight}</span>
            </h2>
            <p className="mt-6 whitespace-pre-line text-base leading-relaxed text-ink-soft sm:text-lg">
              {site.homeStoryText}
            </p>
            <Link
              to={lp('/sobre')}
              className="group mt-8 inline-flex items-center gap-1 border-b border-primary-soft pb-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-primary"
            >
              {m.home.meetFactory}
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      <QuoteBand />
    </div>
  );
}
