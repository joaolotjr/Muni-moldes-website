import { useEffect, useMemo, useState, useCallback, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Factory, MessagesSquare, Package, Search } from 'lucide-react';
import { api } from '../../services/api';
import { useSite } from '../../contexts/SiteContext';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { IntroSplash } from '../../components/public/IntroSplash';
import { INTRO_HERO_OFFSET_MS, shouldShowIntro } from '../../utils/intro';
import { ProductCard } from '../../components/public/ProductCard';
import { QuoteBand } from '../../components/public/QuoteBand';
import type { Collection, Product } from '../../types';
import { collectionCover, countByCollectionId, productCover } from '../../utils/products';
import { useI18n } from '../../i18n/I18nContext';
import { JsonLd } from '../../components/public/JsonLd';
import { organizationLd } from '../../utils/structuredData';
import { usePageMeta } from '../../hooks/usePageMeta';
import { ClientsSection } from '../../components/public/ClientsSection';
import { Photo } from '../../components/Photo';

const differentialIcons = [Factory, Package, MessagesSquare];

const collectionTones = [
  'bg-cocoa text-surface',
  'bg-secondary-dark text-surface',
  'bg-primary-dark text-surface',
];

const collectionVeils = [
  'from-cocoa/95 via-cocoa/45 to-cocoa/10',
  'from-secondary-dark/95 via-secondary-dark/45 to-secondary-dark/10',
  'from-primary-dark/95 via-primary-dark/45 to-primary-dark/10',
];

export function Home() {
  const site = useSite();
  const navigate = useNavigate();
  const { m, lp } = useI18n();
  usePageMeta({});

  const differentials = m.home.differentials.map((text, index) => ({
    icon: differentialIcons[index],
    number: String(index + 1).padStart(2, '0'),
    ...text,
  }));
  const steps = m.home.steps;

  // Decidido uma vez na montagem: a abertura não volta ao navegar entre páginas.
  const [introVisible, setIntroVisible] = useState(shouldShowIntro);
  const [heroOffset] = useState(() => (introVisible ? INTRO_HERO_OFFSET_MS : 0));
  const hideIntro = useCallback(() => setIntroVisible(false), []);
  const cascade = (ms: number, rise?: number) =>
    ({ '--d': `${ms}ms`, ...(rise ? { '--rise': `${rise}px` } : {}) }) as CSSProperties;

  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickSearch, setQuickSearch] = useState('');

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
  const featuredProducts = useMemo(() => {
    const marked = products.filter((p) => p.is_featured);
    if (marked.length === 0) return [];
    const filled =
      marked.length < 4
        ? [...marked, ...products.filter((p) => !p.is_featured).slice(0, 4 - marked.length)]
        : marked;
    return filled.slice(0, 4);
  }, [products]);
  const latestProducts = useMemo(() => {
    const featuredIds = new Set(featuredProducts.map((p) => p.id));
    return [...products]
      .filter((p) => !featuredIds.has(p.id))
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      .slice(0, 6);
  }, [products, featuredProducts]);

  // Fotos reais dos moldes para dar presença visual imediata no Hero (mobile e desktop).
  const showcaseProducts = useMemo(() => {
    const withPhoto = [...featuredProducts, ...products.filter((p) => !p.is_featured)].filter((p) =>
      Boolean(productCover(p)),
    );
    const seen = new Set<string>();
    return withPhoto.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    }).slice(0, 3);
  }, [featuredProducts, products]);

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `${lp('/catalogo')}?q=${encodeURIComponent(q)}` : lp('/catalogo'));
  };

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

      {/* 1. Abertura Editorial em Cacau Escuro + Busca B2B imediata */}
      <section
        className="overflow-hidden border-b border-cocoa-line bg-cocoa text-surface"
        style={{ '--hero-offset': `${heroOffset}ms` } as CSSProperties}
      >
        <div className="container-page grid items-center gap-10 py-11 sm:py-16 lg:grid-cols-12 lg:gap-14 lg:py-22">
          <div className="lg:col-span-7">
            <div className="hero-cascade flex flex-wrap items-center gap-x-3 gap-y-2.5" style={cascade(0, 8)}>
              {site.heroBadge && (
                <span className="inline-flex items-center gap-2 rounded-md border border-cocoa-line bg-cocoa-soft px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-primary-soft sm:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary-soft" aria-hidden="true" />
                  {site.heroBadge}
                </span>
              )}
              {!loading && products.length > 0 && (
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-surface/60 sm:text-[11px]">
                  {m.home.catalogStats(products.length, collections.length)}
                </span>
              )}
            </div>

            <h1 className="heading-1 mt-6 text-surface sm:mt-7">
              <span className="hero-cascade block" style={cascade(140, 16)}>
                {site.heroTitle}
              </span>{' '}
              <span className="hero-cascade mt-1 block font-normal italic text-primary-soft" style={cascade(340, 16)}>
                {site.heroHighlight}
              </span>
            </h1>

            <p className="hero-cascade mt-5 max-w-xl text-[15px] leading-[1.7] text-surface/80 sm:mt-6 sm:text-base sm:leading-[1.75]" style={cascade(540, 10)}>
              {site.heroText}
            </p>

            {/* Busca rápida B2B já na primeira dobra */}
            <form onSubmit={handleQuickSearch} className="hero-cascade mt-7 max-w-lg sm:mt-8" style={cascade(680, 10)}>
              <div className="flex overflow-hidden rounded-lg border border-cocoa-line bg-cocoa-soft focus-within:border-primary-soft">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-surface/45" />
                  <input
                    type="search"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder={m.home.searchPlaceholder}
                    aria-label={m.catalog.searchLabel}
                    className="h-12 w-full bg-transparent pl-10 pr-3 text-base text-surface placeholder:text-surface/45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-soft sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 bg-primary px-4 font-mono text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-primary-dark sm:px-5"
                >
                  {m.home.searchAction}
                </button>
              </div>
            </form>

            <div className="hero-cascade mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:items-center sm:gap-3.5" style={cascade(820, 10)}>
              <Link to={lp('/catalogo')} className="btn w-full bg-surface text-cocoa hover:bg-primary-pale sm:w-auto sm:px-7">
                {m.home.exploreCatalog}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={site.quoteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn w-full border-cocoa-line bg-transparent text-surface hover:border-primary-soft hover:text-primary-soft sm:w-auto sm:px-7"
              >
                <WhatsAppIcon className="h-4 w-4" />
                {m.common.requestQuote}
              </a>
            </div>
          </div>

          {/* Vitrine visual real logo na abertura (visível no mobile e no desktop) */}
          <div className="hero-cascade lg:col-span-5" style={{ ...cascade(280, 18), '--dur': '950ms' } as CSSProperties}>
            {showcaseProducts.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-2 lg:gap-3.5">
                {showcaseProducts.map((product, index) => {
                  const cover = productCover(product)!;
                  return (
                    <Link
                      key={product.id}
                      to={lp(`/molde/${product.slug}`)}
                      className={`group relative overflow-hidden rounded-xl border border-cocoa-line bg-cocoa-soft ${
                        index === 0 ? 'aspect-square lg:col-span-2 lg:aspect-[16/10]' : 'aspect-square lg:aspect-[4/3]'
                      }`}
                    >
                      <Photo
                        url={cover}
                        sizes={index === 0 ? '(min-width: 1024px) 40vw, 33vw' : '(min-width: 1024px) 20vw, 33vw'}
                        alt={product.name}
                        loading="eager"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-cocoa/95 via-cocoa/60 to-transparent p-2.5 sm:p-3.5">
                        {product.code && (
                          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary-soft sm:text-[10px]">
                            {product.code}
                          </p>
                        )}
                        <p className="mt-0.5 truncate font-serif text-xs font-semibold text-surface sm:text-sm">
                          {product.name}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="relative mx-auto flex max-w-xs items-center justify-center rounded-xl border border-cocoa-line bg-cocoa-soft p-8 lg:max-w-none lg:aspect-square">
                <img src="/logo.webp" alt={m.common.logoAlt} className="h-44 w-44 rounded-full object-contain sm:h-56 sm:w-56" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Linhas de produto — logo na 2ª dobra (carrossel mobile-first, grid no desktop) */}
      {(loading || collections.length > 0) && (
        <section className="border-b border-line bg-surface-low">
          <div className="container-page py-10 sm:py-16">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">{m.catalog.eyebrow}</p>
                <h2 className="heading-2 mt-2">{m.home.linesTitle}</h2>
              </div>
              <Link
                to={lp('/catalogo')}
                className="group inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary hover:text-primary-dark"
              >
                <span className="hidden sm:inline">{m.common.viewFullCatalog}</span>
                <span className="sm:hidden">{m.home.linesShortcut}</span>
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            {loading ? (
              <div className="mt-6 flex gap-3 overflow-hidden sm:grid sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-32 w-60 shrink-0 animate-pulse rounded-xl bg-surface-high sm:h-40 sm:w-auto" />
                ))}
              </div>
            ) : (
              <ul className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:mt-8 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 lg:gap-4">
                {collections.slice(0, 6).map((collection, index) => {
                  const count = countByCollection.get(collection.id) ?? 0;
                  const cover = collectionCover(collection, products);
                  const tone = index % collectionTones.length;
                  return (
                    <li key={collection.id} className="w-[70vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none">
                      <Link
                        to={lp(`/catalogo?colecao=${collection.slug}`)}
                        className={`group relative isolate flex h-32 flex-col justify-between overflow-hidden rounded-xl border border-line p-4 transition duration-200 hover:border-primary sm:h-40 sm:p-5 ${
                          cover ? 'bg-cocoa text-surface' : collectionTones[tone]
                        }`}
                      >
                        {cover && (
                          <>
                            <Photo
                              url={cover}
                              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 260px"
                              className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                            />
                            <span className={`absolute inset-0 -z-10 bg-linear-to-t ${collectionVeils[tone]}`} aria-hidden="true" />
                          </>
                        )}
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-surface/80">
                          {m.common.molds(count)}
                        </span>
                        <span className="flex items-end justify-between gap-2">
                          <span className="font-serif text-lg font-semibold leading-tight text-surface sm:text-xl">
                            {collection.name}
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-primary-soft transition-transform group-hover:translate-x-1" />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* 3. Moldes em destaque e lançamentos — acesso imediato ao catálogo */}
      {(loading || featuredProducts.length > 0 || latestProducts.length > 0) && (
        <section className="container-page py-10 sm:py-16">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-[3/4] animate-pulse rounded-xl border border-line bg-white" />
              ))}
            </div>
          ) : (
            <>
              {featuredProducts.length > 0 && (
                <div>
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="eyebrow">{m.catalog.sortFeatured}</p>
                      <h2 className="heading-2 mt-2">{m.home.featured}</h2>
                    </div>
                    <Link
                      to={lp('/catalogo')}
                      className="hidden items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary hover:text-primary-dark sm:inline-flex"
                    >
                      {m.common.viewFullCatalog}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-7 sm:gap-5 lg:grid-cols-4">
                    {featuredProducts.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </div>
              )}

              {latestProducts.length > 0 && (
                <div className={featuredProducts.length > 0 ? 'mt-12 border-t border-line pt-10 sm:mt-16 sm:pt-14' : ''}>
                  <div className="flex items-end justify-between gap-4">
                    <h2 className="heading-2">{m.home.latest}</h2>
                    <Link
                      to={lp('/catalogo')}
                      className="hidden items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary hover:text-primary-dark sm:inline-flex"
                    >
                      {m.common.viewFullCatalog}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-7 sm:gap-5 lg:grid-cols-3">
                    {latestProducts.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8 flex justify-center sm:hidden">
                <Link to={lp('/catalogo')} className="btn btn-cocoa w-full">
                  {m.common.viewFullCatalog}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </>
          )}
        </section>
      )}

      {/* 4. Diferenciais de fábrica — faixa arquitetônica compacta (A) */}
      <section className="border-y border-line bg-white">
        <div className="container-page py-10 sm:py-16">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">{m.intro.tagline}</p>
              <h2 className="heading-2 mt-1.5">{m.home.whyTitle}</h2>
            </div>
          </div>
          <div className="mt-6 grid divide-y divide-line overflow-hidden rounded-xl border border-line sm:mt-8 md:grid-cols-3 md:divide-x md:divide-y-0">
            {differentials.map((item) => (
              <div key={item.title} className="flex gap-4 bg-surface/55 p-5 md:block md:p-7">
                <div className="flex items-center justify-between md:mb-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-secondary">
                    <item.icon className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <span className="hidden font-mono text-xs text-outline md:inline">{item.number}</span>
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-ink">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-[1.7] text-ink-soft">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Como comprar no atacado — timeline limpa em 4 passos */}
      <section className="bg-surface-low">
        <div className="container-page py-10 sm:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow">{m.common.requestQuote}</p>
            <h2 className="heading-2 mt-2">{m.home.howTitle}</h2>
            <p className="mt-3 text-sm leading-[1.7] text-ink-soft sm:text-base">{m.home.howText}</p>
          </div>
          <ol className="mt-8 grid gap-3.5 sm:mt-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="card flex gap-4 p-5 sm:flex-col sm:gap-3.5 sm:p-6">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cocoa font-mono text-xs font-semibold text-primary-soft sm:h-10 sm:w-10">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-serif text-base font-semibold leading-snug text-ink sm:text-lg">{step.title}</h3>
                  <p className="mt-2 text-sm leading-[1.68] text-ink-soft">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6. Clientes e parceiros (dinâmico) */}
      <ClientsSection />

      {/* 7. Nossa história — usa a foto real da oficina cadastrada no painel (quando houver) */}
      <section className="border-t border-line bg-surface">
        <div className="container-page py-12 sm:py-20">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              {site.aboutImageUrl ? (
                <div className="overflow-hidden rounded-xl border border-line bg-white p-2">
                  <Photo
                    url={site.aboutImageUrl}
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    alt={m.about.photoAlt}
                    className="aspect-[4/3] w-full rounded-lg object-cover"
                  />
                </div>
              ) : (
                <div className="mx-auto flex aspect-[4/3] max-w-md items-center justify-center rounded-xl border border-line bg-white p-8 lg:aspect-square">
                  <img src="/logo.webp" alt={m.common.logoAlt} className="h-3/4 object-contain" />
                </div>
              )}
            </div>
            <div className="lg:col-span-7">
              <p className="eyebrow">{m.home.storyEyebrow}</p>
              <h2 className="heading-2 mt-2.5">
                {m.home.storyTitle} <span className="italic text-primary">{m.home.storyTitleHighlight}</span>
              </h2>
              <p className="mt-5 whitespace-pre-line text-[15px] leading-[1.75] text-ink-soft sm:mt-6 sm:text-base sm:leading-[1.8]">
                {site.homeStoryText}
              </p>
              <Link
                to={lp('/sobre')}
                className="btn btn-outline mt-7"
              >
                {m.home.meetFactory}
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <QuoteBand />
    </div>
  );
}
