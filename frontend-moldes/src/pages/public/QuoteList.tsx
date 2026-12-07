import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ImageOff, Minus, Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { useSite } from '../../contexts/SiteContext';
import { useQuote } from '../../contexts/QuoteContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { clampQuantity, MAX_QUANTITY, quoteMessageFor } from '../../utils/quote';
import { useI18n } from '../../i18n/I18nContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Product } from '../../types';
import { Photo } from '../../components/Photo';

export function QuoteList() {
  const site = useSite();
  const { items, customer, setCustomer, setQuantity, remove, clear, sync } = useQuote();
  const { confirm } = useConfirm();
  const [removedNames, setRemovedNames] = useState<string[]>([]);
  const { m, lp } = useI18n();
  const t = m.quote;
  usePageMeta({ title: m.meta.quote, noindex: true });

  useEffect(() => {
    if (items.length === 0) return;
    api
      .get<Product[]>('/products?public=true')
      .then(({ data }) => {
        const removed = sync(data);
        if (removed.length) setRemovedNames(removed.map((item) => item.name));
      })
      .catch(() => {
        // Sem conexão com a API, a lista segue como está.
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const message = useMemo(
    () => quoteMessageFor(items, customer, site.whatsappLink, m.whatsapp),
    [items, customer, site, m],
  );

  const handleSend = () => {
    window.open(message.link, '_blank', 'noopener');
    confirm({
      title: t.sentTitle,
      message: t.sentText,
      confirmText: t.clearList,
      cancelText: t.keep,
      onConfirm: clear,
    });
  };

  if (items.length === 0) {
    return (
      <div className="container-page flex-1 py-12 sm:py-20">
        <div className="card mx-auto max-w-xl px-6 py-14 text-center sm:px-10">
          <p className="eyebrow">{m.quoteList.label}</p>
          <h1 className="heading-2 mt-3">{t.emptyTitle}</h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-[1.7] text-ink-soft sm:text-base">{t.emptyText}</p>
          {removedNames.length > 0 && (
            <p className="mx-auto mt-4 max-w-md text-xs leading-[1.6] text-ink-soft">
              {t.removed(removedNames.join(', '))}
            </p>
          )}
          <Link to={lp('/catalogo')} className="btn btn-primary mt-8">
            {m.common.viewCatalog}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1">
      <header className="border-b border-line bg-surface-low">
        <div className="container-page py-7 sm:py-11">
          <Link
            to={lp('/catalogo')}
            className="inline-flex min-h-10 items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.keepChoosing}
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="heading-1">{t.title}</h1>
              <p className="mt-3 max-w-2xl text-[15px] leading-[1.7] text-ink-soft sm:text-base sm:leading-[1.75]">{t.text}</p>
            </div>
            <div className="rounded-lg border border-line bg-white px-4 py-2.5 font-mono text-xs font-semibold text-ink">
              {t.summary(items.length, total)}
            </div>
          </div>
        </div>
      </header>

      <div className="container-page pb-14 pt-6 sm:pb-20 sm:pt-8">
        {removedNames.length > 0 && (
          <p role="status" className="mb-6 rounded-lg border border-line bg-surface-low px-4 py-3 text-sm text-ink-soft">
            {t.removed(removedNames.join(', '))}
          </p>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <section className="lg:col-span-7" aria-label={t.itemsLabel}>
            <ul className="card divide-y divide-line-soft overflow-hidden">
              {items.map((item) => {
                const belowMin = item.minOrder !== null && item.quantity < item.minOrder;
                return (
                  <li key={item.productId} className="flex gap-3.5 p-4 sm:gap-4 sm:p-5">
                    <Link
                      to={lp(`/molde/${item.slug}`)}
                      className="h-18 w-18 shrink-0 overflow-hidden rounded-lg border border-line-soft bg-surface-low sm:h-20 sm:w-20"
                    >
                      {item.image ? (
                        <Photo url={item.image} sizes="80px" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center text-outline/60">
                          <ImageOff className="h-5 w-5" strokeWidth={1.5} />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      {item.code && (
                        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-outline">
                          {item.code}
                        </p>
                      )}
                      <Link
                        to={lp(`/molde/${item.slug}`)}
                        className="mt-1 block line-clamp-2 font-serif text-base font-semibold leading-[1.35] hover:text-primary sm:text-lg"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-3.5 flex flex-wrap items-center gap-2">
                        <div className="flex items-center overflow-hidden rounded-lg border border-line bg-surface-low">
                          <button
                            type="button"
                            onClick={() => setQuantity(item.productId, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            aria-label={t.decrease(item.name)}
                            className="flex h-10 w-10 items-center justify-center text-ink-soft hover:bg-white hover:text-primary disabled:opacity-30"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={MAX_QUANTITY}
                            value={item.quantity}
                            onChange={(e) => setQuantity(item.productId, clampQuantity(Number(e.target.value)))}
                            aria-label={t.quantityOf(item.name)}
                            className="h-10 w-14 border-x border-line bg-white text-center font-mono text-sm font-semibold [appearance:textfield] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() => setQuantity(item.productId, item.quantity + 1)}
                            aria-label={t.increase(item.name)}
                            className="flex h-10 w-10 items-center justify-center text-ink-soft hover:bg-white hover:text-primary"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setQuantity(item.productId, item.quantity + 10)}
                          className="h-10 rounded-lg border border-line bg-white px-2.5 font-mono text-xs font-medium text-ink-soft hover:border-primary hover:text-primary"
                        >
                          +10
                        </button>

                        <button
                          type="button"
                          onClick={() => remove(item.productId)}
                          className="ml-auto inline-flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-ink-soft hover:text-[#ba1a1a]"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="hidden sm:inline">{t.remove}</span>
                        </button>
                      </div>
                      {belowMin && (
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#8a5300]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {m.common.minOrder(item.minOrder ?? 0)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-ink-soft">
              <p className="font-mono">{t.summary(items.length, total)}</p>
              <button
                type="button"
                onClick={() =>
                  confirm({
                    title: t.clearList,
                    message: t.clearConfirm,
                    confirmText: t.clear,
                    cancelText: m.common.cancel,
                    onConfirm: clear,
                  })
                }
                className="min-h-10 rounded-lg px-2 font-semibold hover:text-[#ba1a1a]"
              >
                {t.clearList}
              </button>
            </div>
          </section>

          <section className="card p-6 sm:p-8 lg:sticky lg:top-24 lg:col-span-5" aria-labelledby="quote-contact">
            <h2 id="quote-contact" className="heading-3">{t.yourDetails}</h2>
            <p className="mt-2 text-sm leading-[1.65] text-ink-soft">{t.detailsText}</p>
            <div className="mt-6 grid gap-5">
              <div>
                <label htmlFor="quote-name" className="field-label">{t.name}</label>
                <input id="quote-name" type="text" autoComplete="name" value={customer.name} onChange={(e) => setCustomer({ name: e.target.value })} className="field" />
              </div>
              <div>
                <label htmlFor="quote-company" className="field-label">{t.company}</label>
                <input id="quote-company" type="text" autoComplete="organization" value={customer.company} onChange={(e) => setCustomer({ company: e.target.value })} className="field" />
              </div>
              <div>
                <label htmlFor="quote-city" className="field-label">{t.city}</label>
                <input id="quote-city" type="text" value={customer.city} onChange={(e) => setCustomer({ city: e.target.value })} className="field" />
              </div>
              <div>
                <label htmlFor="quote-notes" className="field-label">{t.notes}</label>
                <textarea
                  id="quote-notes"
                  rows={3}
                  maxLength={500}
                  value={customer.notes}
                  onChange={(e) => setCustomer({ notes: e.target.value })}
                  placeholder={t.notesPlaceholder}
                  className="field resize-y"
                />
              </div>
            </div>

            {message.compact && (
              <p role="status" className="mt-5 rounded-lg border border-line bg-surface-low px-4 py-3 text-xs text-ink-soft">
                {message.tooLong ? t.tooLong : t.compact}
              </p>
            )}

            <button type="button" onClick={handleSend} className="btn btn-whatsapp mt-6 w-full py-3.5">
              <WhatsAppIcon className="h-5 w-5" />
              {m.common.sendWhatsApp}
            </button>
            <p className="mt-3.5 text-center text-xs leading-[1.6] text-outline">{t.footnote}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
