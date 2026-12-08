import { Link } from 'react-router-dom';
import { ImageOff, Minus, Plus, Trash2 } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';
import { useQuote } from '../../contexts/QuoteContext';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { useI18n } from '../../i18n/I18nContext';
import type { Product } from '../../types';
import { Photo } from '../Photo';

interface ProductCardProps {
  product: Product;
  view?: 'grid' | 'list';
}

export function ProductCard({ product, view = 'grid' }: ProductCardProps) {
  const site = useSite();
  const { m, lp } = useI18n();
  const { items, add, setQuantity, remove } = useQuote();
  const quoteItem = items.find((item) => item.productId === product.id);
  const cover = product.images?.[0]?.image_url;

  const metaParts = [product.code, product.collection?.name].filter(Boolean);
  const specParts = [
    product.dimensions,
    product.cavities ? m.product.cavities(product.cavities) : null,
  ].filter(Boolean);

  const badgeTone =
    product.badge === 'bestseller'
      ? 'bg-primary text-white'
      : 'bg-cocoa text-surface';

  const handleDecrease = () => {
    if (!quoteItem) return;
    if (quoteItem.quantity <= 1) {
      remove(product.id);
    } else {
      setQuantity(product.id, quoteItem.quantity - 1);
    }
  };

  const actionControls = (
    <div className="flex min-w-0 items-center gap-1.5">
      {quoteItem ? (
        <div className="flex h-10 min-w-0 flex-1 items-center justify-between overflow-hidden rounded-lg border border-secondary/40 bg-secondary-soft/75 text-secondary-dark">
          <button
            type="button"
            onClick={handleDecrease}
            aria-label={quoteItem.quantity <= 1 ? m.quote.remove : m.quote.decrease(product.name)}
            className="flex h-10 w-9 items-center justify-center transition-colors hover:bg-secondary/15 active:scale-95"
          >
            {quoteItem.quantity <= 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
          </button>
          <Link
            to={lp('/orcamento')}
            aria-label={m.quoteList.label}
            className="flex flex-1 items-center justify-center font-mono text-xs font-semibold tabular-nums"
          >
            {quoteItem.quantity}
          </Link>
          <button
            type="button"
            onClick={() => setQuantity(product.id, quoteItem.quantity + 1)}
            aria-label={m.quote.increase(product.name)}
            className="flex h-10 w-9 items-center justify-center transition-colors hover:bg-secondary/15 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => add(product)}
          aria-label={m.product.addAria(product.name)}
          className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary bg-white px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary transition-colors hover:bg-primary hover:text-white active:scale-[0.98] sm:text-xs"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate sm:hidden">{m.product.add}</span>
          <span className="hidden truncate sm:inline">{m.product.addToList}</span>
        </button>
      )}
      <a
        href={site.productQuoteLink(product)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={m.product.quoteOnlyAria(product.name)}
        title={m.product.quoteOnlyTitle}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-whatsapp hover:text-whatsapp"
      >
        <WhatsAppIcon className="h-4 w-4" />
      </a>
    </div>
  );

  /* ---- Modo Lista Técnica (B2B rápido no celular e desktop) ---- */
  if (view === 'list') {
    return (
      <article className="group flex gap-3.5 rounded-xl border border-line bg-white p-3 transition-colors hover:border-primary/60 sm:items-center sm:gap-4 sm:p-4">
        <Link
          to={lp(`/molde/${product.slug}`)}
          className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-low sm:h-24 sm:w-24"
        >
          {cover ? (
            <Photo
              url={cover}
              sizes="96px"
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-outline/50">
              <ImageOff className="h-5 w-5" strokeWidth={1.5} />
            </div>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-5">
          <Link to={lp(`/molde/${product.slug}`)} className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {metaParts.length > 0 && (
                <p className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-outline">
                  {metaParts.join(' · ')}
                </p>
              )}
              {product.badge && m.badges[product.badge] && (
                <span className={`chip px-1.5 py-0.5 text-[9px] ${badgeTone}`}>
                  {m.badges[product.badge]}
                </span>
              )}
            </div>
            <h3 className="mt-1 line-clamp-1 font-serif text-[15px] font-semibold leading-[1.35] text-ink transition-colors group-hover:text-primary sm:text-lg">
              {product.name}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-normal text-ink-soft">
              {specParts.length > 0 && <span>{specParts.join(' · ')}</span>}
              {product.min_order && (
                <span className="rounded bg-surface-low px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft">
                  {m.catalog.minShort(product.min_order)}
                </span>
              )}
            </div>
          </Link>

          <div className="w-full shrink-0 sm:w-48">{actionControls}</div>
        </div>
      </article>
    );
  }

  /* ---- Modo Grade Editorial ---- */
  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white transition-colors hover:border-primary/65">
      <Link
        to={lp(`/molde/${product.slug}`)}
        className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="relative aspect-square overflow-hidden border-b border-line-soft bg-surface-low">
          {cover ? (
            <Photo
              url={cover}
              sizes="(min-width: 1024px) 300px, 50vw"
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-outline/55">
              <ImageOff className="h-6 w-6" strokeWidth={1.5} />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em]">{m.common.photoSoon}</span>
            </div>
          )}
          {product.badge && m.badges[product.badge] && (
            <span className={`chip absolute left-2 top-2 sm:left-2.5 sm:top-2.5 ${badgeTone}`}>
              {m.badges[product.badge]}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-3 pt-3 sm:px-4 sm:pt-4">
          {metaParts.length > 0 && (
            <p className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-outline">
              {metaParts.join(' · ')}
            </p>
          )}
          <h3 className="mt-1.5 line-clamp-2 font-serif text-[14px] font-semibold leading-[1.35] text-ink transition-colors group-hover:text-primary sm:text-[17px]">
            {product.name}
          </h3>
          {(specParts.length > 0 || product.min_order) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] leading-normal text-ink-soft sm:text-xs">
              {specParts.length > 0 && <span className="truncate">{specParts.join(' · ')}</span>}
              {product.min_order && (
                <span className="rounded bg-surface-low px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft">
                  {m.catalog.minShort(product.min_order)}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>

      <div className="p-2.5 pt-3 sm:p-3.5 sm:pt-4">{actionControls}</div>
    </article>
  );
}
