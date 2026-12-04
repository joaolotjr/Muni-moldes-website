import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { useI18n } from '../../i18n/I18nContext';
import { useSite } from '../../contexts/SiteContext';

// Faixa editorial de orçamento em verde-sálvia escuro, com contraste frente ao rodapé cacau.
export function QuoteBand() {
  const site = useSite();
  const { m, lp } = useI18n();
  return (
    <section className="border-t border-line bg-secondary-dark text-surface">
      <div className="container-page py-12 sm:py-16 lg:py-20">
        <div className="grid items-center gap-8 border border-white/15 bg-white/[0.03] p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-secondary-soft">
              {site.heroBadge || m.intro.tagline}
            </p>
            <h2 className="heading-2 mt-3.5 text-surface">{m.quoteBand.title}</h2>
            <p className="mt-4 max-w-xl text-[15px] leading-[1.7] text-surface/80 sm:text-base sm:leading-[1.75]">
              {m.quoteBand.text}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col">
            <a
              href={site.quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-surface text-cocoa hover:bg-primary-pale"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {m.common.askQuote}
            </a>
            <Link
              to={lp('/catalogo')}
              className="btn border-white/30 text-surface hover:border-surface hover:bg-white/10"
            >
              {m.common.viewCatalog}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
