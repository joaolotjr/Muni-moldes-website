import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { ProductCard } from '../../components/public/ProductCard';
import { QuoteBand } from '../../components/public/QuoteBand';
import type { Collection, Product } from '../../types';
import { useI18n } from '../../i18n/I18nContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { collectionCover, collectionsOf, countByCollectionId, matchesSearch } from '../../utils/products';
import { Photo } from '../../components/Photo';

type SortKey = 'featured' | 'newest' | 'name';
type ViewMode = 'grid' | 'list';

export function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [view, setView] = useState<ViewMode>('grid');
  const { m } = useI18n();

  const activeSlug = searchParams.get('colecao') || '';
  const [sort, setSort] = useState<SortKey>('featured');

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
        console.error('Error fetching catalog data', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const countByCollection = useMemo(() => {
    const byId = countByCollectionId(products);
    return new Map(collections.map((c) => [c.slug, byId.get(c.id) ?? 0]));
  }, [products, collections]);

  const activeCollection = collections.find((c) => c.slug === activeSlug);
  const activeCover = activeCollection ? collectionCover(activeCollection, products) : null;

  usePageMeta(
    activeCollection
      ? {
          title: m.meta.collectionTitle(activeCollection.name),
          description: m.meta.collectionDescription(activeCollection.name, countByCollection.get(activeCollection.slug) ?? 0),
          image: activeCover ? `${API_URL}${activeCover}` : null,
        }
      : { title: m.meta.catalog, description: m.meta.catalogDescription },
  );

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = products.filter(
      (product) =>
        (!activeSlug || collectionsOf(product).some((c) => c.slug === activeSlug)) &&
        matchesSearch(product, term),
    );
    if (sort === 'newest') {
      return [...list].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    }
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name, m.locale));
    return list;
  }, [products, activeSlug, search, sort, m.locale]);

  const selectCollection = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('colecao', slug);
    else next.delete('colecao');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearch('');
    setSearchParams({});
  };

  const filters = [
    { slug: '', name: m.catalog.all, count: products.length },
    ...collections.map((c) => ({ slug: c.slug, name: c.name, count: countByCollection.get(c.slug) ?? 0 })),
  ];

  const hasActiveFilter = Boolean(activeSlug || search.trim());

  return (
    <div className="flex-1">
      {/* Cabeçalho compacto mobile-first com busca integrada */}
      <section className="relative isolate overflow-hidden border-b border-line bg-surface-low">
        {activeCover && (
          <>
            <Photo
              url={activeCover}
              sizes="40vw"
              className="absolute inset-y-0 right-0 -z-10 hidden h-full w-2/5 object-cover md:block"
            />
            <span
              className="absolute inset-y-0 right-0 -z-10 hidden w-2/5 bg-linear-to-r from-surface-low via-surface-low/80 to-transparent md:block"
              aria-hidden="true"
            />
          </>
        )}
        <div className="container-page py-7 sm:py-10 lg:py-12">
          <p className="eyebrow">{m.catalog.eyebrow}</p>
          <h1 className="heading-1 mt-2.5">
            {activeCollection ? activeCollection.name : m.catalog.title}
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-[1.7] text-ink-soft sm:text-base sm:leading-[1.75]">{m.catalog.text}</p>

          <div className="relative mt-5 max-w-md sm:mt-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={m.catalog.searchPlaceholder}
              aria-label={m.catalog.searchLabel}
              className="field h-11 bg-white pl-10 pr-10 text-base sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={m.catalog.clearSearch}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-outline hover:bg-surface-low hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Barra fixa mobile: pílulas de linhas + barra técnica de visualização/ordenação */}
      <div className="sticky top-14 z-30 border-b border-line bg-surface/95 backdrop-blur-md lg:hidden">
        <ul
          className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5 sm:px-6"
          aria-label={m.catalog.filterLabel}
        >
          {filters.map((filter) => {
            const active = activeSlug === filter.slug;
            return (
              <li key={filter.slug} className="shrink-0">
                <button
                  type="button"
                  onClick={() => selectCollection(filter.slug)}
                  aria-pressed={active}
                  className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-cocoa bg-cocoa text-surface'
                      : 'border-line bg-white text-ink-soft hover:border-primary hover:text-primary'
                  }`}
                >
                  <span>{filter.name}</span>
                  <span className={`font-mono text-[10px] ${active ? 'text-primary-soft' : 'text-outline'}`}>
                    {filter.count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="container-page flex gap-10 pb-14 pt-4 sm:pb-20 lg:pt-10">
        {/* Sidebar técnica no desktop */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-24">
            <p className="eyebrow">{m.catalog.line}</p>
            <ul className="mt-3 divide-y divide-line-soft overflow-hidden rounded-xl border border-line bg-white">
              {filters.map((filter) => {
                const active = activeSlug === filter.slug;
                return (
                  <li key={filter.slug}>
                    <button
                      type="button"
                      onClick={() => selectCollection(filter.slug)}
                      aria-pressed={active}
                      className={`flex min-h-11 w-full items-center justify-between px-3.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-cocoa font-semibold text-surface'
                          : 'text-ink-soft hover:bg-surface-low hover:text-ink'
                      }`}
                    >
                      <span className="truncate pr-2">{filter.name}</span>
                      <span className={`font-mono text-xs ${active ? 'text-primary-soft' : 'text-outline'}`}>
                        {filter.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {hasActiveFilter && (
              <button type="button" onClick={clearFilters} className="btn btn-outline mt-4 w-full text-xs">
                {m.common.clearFilters}
              </button>
            )}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Título só para leitor de tela: os cartões (h3) ficam abaixo de um h2. */}
          <h2 className="sr-only">{m.catalog.resultsTitle}</h2>
          {/* Toolbar técnica: contagem + alternador Grade/Lista + Ordenação */}
          <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6">
            <p className="font-mono text-xs text-ink-soft" aria-live="polite">
              {loading ? m.catalog.loading : m.catalog.showing(visibleProducts.length)}
            </p>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-line bg-white p-0.5" role="group">
                <button
                  type="button"
                  onClick={() => setView('grid')}
                  aria-label={m.catalog.viewGrid}
                  aria-pressed={view === 'grid'}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    view === 'grid' ? 'bg-cocoa text-surface' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setView('list')}
                  aria-label={m.catalog.viewList}
                  aria-pressed={view === 'list'}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    view === 'list' ? 'bg-cocoa text-surface' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>

              <label className="flex items-center gap-2">
                <span className="sr-only sm:not-sr-only sm:font-mono sm:text-[11px] sm:uppercase sm:tracking-[0.08em] sm:text-outline">
                  {m.catalog.sortBy}
                </span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="h-10 cursor-pointer rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink focus:border-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-3 sm:text-sm"
                >
                  <option value="featured">{m.catalog.sortFeatured}</option>
                  <option value="newest">{m.catalog.sortNewest}</option>
                  <option value="name">{m.catalog.sortName}</option>
                </select>
              </label>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="aspect-[3/4] animate-pulse rounded-xl border border-line bg-white" />
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="card px-6 py-14 text-center">
              <h2 className="heading-3">{m.catalog.emptyTitle}</h2>
              <p className="mx-auto mt-3.5 max-w-md text-[15px] leading-[1.7] text-ink-soft">{m.catalog.emptyText}</p>
              <button type="button" onClick={clearFilters} className="btn btn-outline mt-7">
                {m.common.clearFilters}
              </button>
            </div>
          ) : view === 'list' ? (
            <div className="flex flex-col gap-2.5 sm:gap-3">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} view="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} view="grid" />
              ))}
            </div>
          )}
        </div>
      </div>

      <QuoteBand />
    </div>
  );
}
