import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ImageOff,
  Maximize2,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { useSite } from '../../contexts/SiteContext';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { ProductCard } from '../../components/public/ProductCard';
import type { Product } from '../../types';
import { collectionsOf, productCover, secondaryCollectionsOf } from '../../utils/products';
import { useQuote } from '../../contexts/QuoteContext';
import { useToast } from '../../contexts/ToastContext';
import { useI18n } from '../../i18n/I18nContext';
import { JsonLd } from '../../components/public/JsonLd';
import { productLd } from '../../utils/structuredData';
import { usePageMeta } from '../../hooks/usePageMeta';
import { clampQuantity, MAX_QUANTITY } from '../../utils/quote';
import { Photo } from '../../components/Photo';
import { NotFound } from '../../components/public/NotFound';

const QUICK_STEPS = [5, 10, 25, 50];

export function ProductDetails() {
  const { slug } = useParams();
  const site = useSite();
  const { m, lp } = useI18n();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Última troca na tela cheia: de qual foto saiu e para que lado foi.
  const [slide, setSlide] = useState<{ from: number; dir: 1 | -1 } | null>(null);
  const swipeStart = useRef<number | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  const { add, has, items, count } = useQuote();
  const { showToast } = useToast();
  const [quantityInput, setQuantityInput] = useState<string | null>(null);

  const cover = product ? productCover(product) : null;
  usePageMeta(
    product
      ? {
          title: product.code ? `${product.name} (${product.code})` : product.name,
          description: product.description || m.meta.productDescription(product.name, product.code, product.cavities),
          image: cover ? `${API_URL}${cover}` : null,
          type: 'product',
        }
      : { title: loading ? null : m.product.notFoundTitle, noindex: !loading },
  );

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setQuantityInput(null);
      setActiveIndex(0);
      setLightboxOpen(false);
      try {
        const res = await api.get<Product>(`/products/${slug}`);
        setProduct(res.data);

        const ids = new Set(collectionsOf(res.data).map((c) => c.id));
        if (ids.size > 0) {
          try {
            const all = await api.get<Product[]>('/products?public=true');
            const principalId = res.data.collection?.id;
            setRelated(
              all.data
                .filter((p) => p.id !== res.data.id && collectionsOf(p).some((c) => ids.has(c.id)))
                .sort((a, b) => Number(b.collection?.id === principalId) - Number(a.collection?.id === principalId))
                .slice(0, 4),
            );
          } catch {
            setRelated([]);
          }
        } else {
          setRelated([]);
        }
      } catch (error) {
        console.error('Error fetching product details', error);
        setProduct(null);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [slug]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  const scrollToImage = (index: number) => {
    setActiveIndex(index);
    const el = carouselRef.current;
    if (!el) return;
    // Com a tela cheia aberta, a galeria por trás pula direto: a rolagem suave
    // passaria pelas fotos do meio (trocando a foto da tela cheia no caminho)
    // e redesenharia a página escondida a cada quadro.
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: index * el.clientWidth, behavior: reduce || lightboxOpen ? 'auto' : 'smooth' });
  };

  /** Anda uma foto na tela cheia (dir 1 = próxima, -1 = anterior), dando a volta. */
  const stepPhoto = (dir: 1 | -1) => {
    const total = product?.images?.length ?? 0;
    if (total < 2) return;
    setSlide({ from: activeIndex, dir });
    scrollToImage((activeIndex + dir + total) % total);
  };

  if (loading) {
    return (
      <div className="container-page grid min-w-0 flex-1 gap-6 py-6 lg:grid-cols-12 lg:gap-14 lg:py-12">
        <div className="aspect-square min-w-0 animate-pulse rounded-xl border border-line bg-white lg:col-span-7" />
        <div className="min-w-0 space-y-4 lg:col-span-5">
          <div className="h-4 w-32 animate-pulse rounded bg-surface-high" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-surface-high" />
          <div className="h-32 animate-pulse rounded-xl bg-surface-mid" />
        </div>
      </div>
    );
  }

  if (!product) {
    return <NotFound title={m.product.notFoundTitle} text={m.product.notFoundText} />;
  }

  const images = product.images ?? [];
  const currentImage = images[activeIndex]?.image_url ?? null;

  const quickHighlights = [
    { label: m.product.specs.cavities, value: product.cavities ? String(product.cavities) : null },
    { label: m.product.specs.dimensions, value: product.dimensions },
    { label: m.product.specs.pieceWeight, value: product.piece_weight },
    { label: m.product.specs.minOrder, value: product.min_order ? m.common.units(product.min_order) : null },
  ].filter((item) => item.value);

  const specs = [
    { label: m.product.specs.code, value: product.code },
    { label: m.product.specs.line, value: product.collection?.name },
    { label: m.product.specs.dimensions, value: product.dimensions },
    { label: m.product.specs.cavities, value: product.cavities ? String(product.cavities) : null },
    { label: m.product.specs.pieceWeight, value: product.piece_weight },
    { label: m.product.specs.material, value: product.material },
    { label: m.product.specs.moldWeight, value: product.final_weight ? m.product.approx(product.final_weight) : null },
    { label: m.product.specs.minOrder, value: product.min_order ? m.common.units(product.min_order) : null },
  ].filter((spec) => spec.value);

  const alsoIn = secondaryCollectionsOf(product);
  const inList = has(product.id);
  const numericQty = clampQuantity(
    Number(quantityInput ?? items.find((item) => item.productId === product.id)?.quantity ?? product.min_order ?? 1),
  );
  const displayQty =
    quantityInput ??
    String(items.find((item) => item.productId === product.id)?.quantity ?? product.min_order ?? 1);

  const adjustQty = (delta: number) => {
    const next = clampQuantity(numericQty + delta);
    setQuantityInput(String(next));
  };

  const handleAddToList = () => {
    const qty = clampQuantity(Number(displayQty));
    add(product, qty);
    setQuantityInput(String(qty));
    showToast(inList ? m.product.updated : m.product.added, 'success');
  };

  const origin = window.location.origin;

  return (
    <div className="container-page min-w-0 flex-1 pb-24 pt-4 sm:pb-20 sm:pt-8 lg:pt-12">
      <JsonLd
        data={productLd({
          origin,
          url: origin + lp(`/molde/${product.slug}`),
          product,
          images: images.map((image) => `${API_URL}${image.image_url}`),
          description: product.description || product.name,
          breadcrumb: [
            { name: m.nav.catalog, url: lp('/catalogo') },
            ...(product.collection
              ? [{ name: product.collection.name, url: lp(`/catalogo?colecao=${product.collection.slug}`) }]
              : []),
            { name: product.name, url: lp(`/molde/${product.slug}`) },
          ],
        })}
      />

      {/* Breadcrumb técnico */}
      <nav
        className="mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-outline lg:mb-8"
        aria-label={m.product.breadcrumb}
      >
        <Link to={lp('/catalogo')} className="hover:text-primary">{m.nav.catalog}</Link>
        {product.collection && (
          <>
            <span>/</span>
            <Link to={lp(`/catalogo?colecao=${product.collection.slug}`)} className="hover:text-primary">
              {product.collection.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="min-w-0 truncate text-ink">{product.code || product.name}</span>
      </nav>

      <div className="grid gap-7 lg:grid-cols-12 lg:gap-12">
        {/* Galeria com swipe mobile e zoom tela cheia */}
        <div className="min-w-0 lg:col-span-7">
          <div className="relative overflow-hidden rounded-xl border border-line bg-white">
            {images.length > 0 ? (
              <>
                <div
                  ref={carouselRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    if (!el.clientWidth) return;
                    const idx = Math.round(el.scrollLeft / el.clientWidth);
                    if (idx !== activeIndex) setActiveIndex(idx);
                  }}
                  className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
                >
                  {images.map((img, index) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setActiveIndex(index);
                        setSlide(null);
                        setLightboxOpen(true);
                      }}
                      aria-label={m.product.zoomOpen}
                      className="flex aspect-square w-full shrink-0 snap-center items-center justify-center bg-white lg:aspect-[4/3]"
                    >
                      <Photo
                        url={img.image_url}
                        sizes="(min-width: 1024px) 50vw, 100vw"
                        alt={product.name}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>

                {/* Selo + contador + botão de zoom */}
                {product.badge && m.badges[product.badge] && (
                  <span
                    className={`chip absolute left-3 top-3 ${
                      product.badge === 'bestseller' ? 'bg-primary text-white' : 'bg-cocoa text-surface'
                    }`}
                  >
                    {m.badges[product.badge]}
                  </span>
                )}

                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  {images.length > 1 && (
                    <span className="rounded-md bg-cocoa/85 px-2.5 py-1 font-mono text-[11px] font-medium text-surface">
                      {String(activeIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={m.product.zoomOpen}
                    className="flex h-9 w-9 items-center justify-center rounded-md bg-cocoa/85 text-surface transition hover:bg-cocoa"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => scrollToImage((activeIndex - 1 + images.length) % images.length)}
                      aria-label={m.product.viewPhoto(((activeIndex - 1 + images.length) % images.length) + 1)}
                      className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-line bg-white/90 text-ink transition hover:border-primary hover:text-primary md:flex"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToImage((activeIndex + 1) % images.length)}
                      aria-label={m.product.viewPhoto(((activeIndex + 1) % images.length) + 1)}
                      className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-line bg-white/90 text-ink transition hover:border-primary hover:text-primary md:flex"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="flex aspect-square flex-col items-center justify-center gap-2 bg-surface-low text-outline/60 lg:aspect-[4/3]">
                <ImageOff className="h-8 w-8" strokeWidth={1.5} />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em]">{m.common.photoSoon}</span>
              </div>
            )}
          </div>

          {/* Miniaturas */}
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
              {images.map((img, index) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => scrollToImage(index)}
                  aria-label={m.product.viewPhoto(index + 1)}
                  aria-pressed={activeIndex === index}
                  className={`aspect-square overflow-hidden rounded-lg border-2 bg-white transition ${
                    activeIndex === index ? 'border-primary' : 'border-line hover:border-ink-soft'
                  }`}
                >
                  <Photo url={img.image_url} sizes="96px" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Ficha técnica e bloco de orçamento B2B */}
        <div className="min-w-0 lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            {product.code && (
              <span className="rounded-md bg-cocoa px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary-soft">
                {product.code}
              </span>
            )}
            {product.collection && (
              <Link
                to={lp(`/catalogo?colecao=${product.collection.slug}`)}
                className="eyebrow hover:underline"
              >
                {product.collection.name}
              </Link>
            )}
          </div>

          <h1 className="heading-1 mt-3.5">{product.name}</h1>

          {product.description && (
            <p className="mt-5 whitespace-pre-wrap text-[15px] leading-[1.75] text-ink-soft sm:text-base sm:leading-[1.8]">
              {product.description}
            </p>
          )}

          {/* Resumo rápido de especificações (bento técnico) */}
          {quickHighlights.length > 0 && (
            <div className="mt-7 grid grid-cols-2 gap-3">
              {quickHighlights.map((item) => (
                <div key={item.label} className="min-w-0 rounded-lg border border-line bg-surface-low px-4 py-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-outline">{item.label}</p>
                  <p className="mt-1.5 break-words font-mono text-sm font-semibold text-ink">{item.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Bloco de adição à lista de orçamento */}
          <div className="mt-7 rounded-xl border border-line bg-white p-5 sm:p-6">
            <label htmlFor="quote-quantity" className="field-label">{m.product.quantity}</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-2.5">
              <div className="flex w-fit shrink-0 items-center overflow-hidden rounded-lg border border-line bg-surface-low">
                <button
                  type="button"
                  onClick={() => adjustQty(-1)}
                  disabled={numericQty <= 1}
                  aria-label={m.quote.decrease(product.name)}
                  className="flex h-11 w-10 items-center justify-center text-ink-soft hover:bg-white hover:text-primary disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="quote-quantity"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_QUANTITY}
                  value={displayQty}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  onBlur={() => setQuantityInput(String(clampQuantity(Number(displayQty))))}
                  className="h-11 w-16 border-x border-line bg-white text-center font-mono text-base font-semibold text-ink [appearance:textfield] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => adjustQty(1)}
                  aria-label={m.quote.increase(product.name)}
                  className="flex h-11 w-10 items-center justify-center text-ink-soft hover:bg-white hover:text-primary"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button type="button" onClick={handleAddToList} className="btn btn-primary w-full min-w-0 px-4 sm:flex-1">
                <ClipboardList className="h-4 w-4 shrink-0" />
                <span className="truncate">{inList ? m.product.updateInList : m.product.addToList}</span>
              </button>
            </div>

            {/* Atalhos rápidos de quantidade para atacado */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => adjustQty(step)}
                  className="rounded-md border border-line bg-surface-low px-2.5 py-1.5 font-mono text-xs font-medium text-ink-soft transition hover:border-primary hover:bg-white hover:text-primary active:scale-95"
                >
                  +{step}
                </button>
              ))}
            </div>

            {product.min_order && Number(displayQty) < product.min_order && (
              <p className="mt-3 rounded-lg bg-[#fff4e5] px-3 py-2 text-xs font-medium text-[#8a5300]">
                {m.common.minOrder(product.min_order)}
              </p>
            )}

            {inList && (
              <Link
                to={lp('/orcamento')}
                className="mt-3 inline-flex min-h-10 items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-secondary hover:underline"
              >
                {m.product.viewList(count)} →
              </Link>
            )}

            <div className="mt-5 border-t border-line-soft pt-5">
              <a
                href={site.productQuoteLink(product)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline w-full"
              >
                <WhatsAppIcon className="h-4 w-4 text-whatsapp" />
                {m.product.quoteOnly}
              </a>
              <p className="mt-3 text-xs leading-[1.65] text-ink-soft">{m.product.multiHint}</p>
            </div>
          </div>

          {/* Tabela técnica completa */}
          {specs.length > 0 && (
            <div className="mt-8">
              <h2 className="eyebrow">{m.product.specsTitle}</h2>
              <dl className="mt-3.5 divide-y divide-line-soft overflow-hidden rounded-xl border border-line bg-white">
                {specs.map((spec) => (
                  <div key={spec.label} className="flex items-baseline justify-between gap-4 px-4 py-3.5 text-sm">
                    <dt className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-outline">{spec.label}</dt>
                    <dd className="min-w-0 break-words text-right font-medium text-ink">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {alsoIn.length > 0 && (
            <p className="mt-5 text-xs text-ink-soft">
              {m.product.alsoIn}{' '}
              {alsoIn.map((collection, index) => (
                <span key={collection.id}>
                  {index > 0 && ', '}
                  <Link to={lp(`/catalogo?colecao=${collection.slug}`)} className="font-semibold text-primary hover:underline">
                    {collection.name}
                  </Link>
                </span>
              ))}
            </p>
          )}

          <Link to={lp('/catalogo')} className="btn btn-secondary mt-6 w-full">
            <ArrowLeft className="h-4 w-4" />
            {m.common.backToCatalog}
          </Link>
        </div>
      </div>

      {/* Relacionados */}
      {related.length > 0 && product.collection && (
        <section className="mt-16 border-t border-line pt-12 lg:mt-20 lg:pt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{product.collection.name}</p>
              <h2 className="heading-2 mt-2">{m.product.relatedTitle}</h2>
            </div>
            <Link
              to={lp(`/catalogo?colecao=${product.collection.slug}`)}
              className="hidden shrink-0 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary hover:underline sm:block"
            >
              {m.product.viewLine}
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Barra de ação fixa no celular (acima da navegação inferior) */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center overflow-hidden rounded-lg border border-line bg-white">
            <button
              type="button"
              onClick={() => adjustQty(-1)}
              disabled={numericQty <= 1}
              aria-label={m.quote.decrease(product.name)}
              className="flex h-11 w-9 items-center justify-center text-ink-soft disabled:opacity-30"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-10 text-center font-mono text-sm font-semibold tabular-nums text-ink">
              {numericQty}
            </span>
            <button
              type="button"
              onClick={() => adjustQty(1)}
              aria-label={m.quote.increase(product.name)}
              className="flex h-11 w-9 items-center justify-center text-ink-soft"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button type="button" onClick={handleAddToList} className="btn btn-primary h-11 min-w-0 flex-1 px-3 text-xs">
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span className="truncate">{inList ? m.product.updateInList : m.product.addToList}</span>
          </button>
        </div>
      </div>

      {/* Lightbox tela cheia */}
      {lightboxOpen && currentImage && (
        <div
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-cocoa/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label={m.product.zoomClose}
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-lg border border-cocoa-line bg-cocoa-soft text-surface"
          >
            <X className="h-5 w-5" />
          </button>
          {/* Todas as fotos ficam carregadas e empilhadas; trocar só mostra outra.
              Mesmo tamanho da galeria no celular, então já vêm do cache. */}
          <div
            className="grid w-full max-w-5xl touch-pan-y place-items-center overflow-hidden"
            style={{ '--from': `${(slide?.dir ?? 1) * 40}px` } as CSSProperties}
            onTouchStart={(e) => {
              swipeStart.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (swipeStart.current === null) return;
              const dx = e.changedTouches[0].clientX - swipeStart.current;
              swipeStart.current = null;
              if (Math.abs(dx) > 40) stepPhoto(dx < 0 ? 1 : -1);
            }}
          >
            {images.map((img, index) => {
              const shown = index === activeIndex;
              const leaving = !shown && slide?.from === index;
              return (
                <Photo
                  // Mesma <img> sempre (nada recarrega); a animação começa quando a classe muda.
                  key={img.id}
                  url={img.image_url}
                  sizes="(min-width: 1024px) 90vw, 100vw"
                  alt={shown ? product.name : ''}
                  aria-hidden={!shown}
                  loading="eager"
                  draggable={false}
                  className={`col-start-1 row-start-1 h-auto max-h-[78vh] w-full select-none rounded-lg object-contain ${
                    shown ? (slide ? 'photo-in' : '') : leaving ? 'photo-out pointer-events-none' : 'invisible'
                  }`}
                />
              );
            })}
          </div>
          {images.length > 1 && (
            <div className="mt-4 flex items-center gap-4">
              <button
                type="button"
                onClick={() => stepPhoto(-1)}
                aria-label={m.product.viewPhoto(((activeIndex - 1 + images.length) % images.length) + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-cocoa-line bg-cocoa-soft text-surface"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="font-mono text-xs text-surface/80">
                {String(activeIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => stepPhoto(1)}
                aria-label={m.product.viewPhoto(((activeIndex + 1) % images.length) + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-cocoa-line bg-cocoa-soft text-surface"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
