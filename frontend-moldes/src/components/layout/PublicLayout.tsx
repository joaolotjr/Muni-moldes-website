import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardList, Mail, Menu, X } from 'lucide-react';
import { InstagramIcon } from '../icons/InstagramIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { useSiteContext } from '../../contexts/SiteContext';
import { useQuote } from '../../contexts/QuoteContext';
import { useI18n } from '../../i18n/I18nContext';
import { LANGS } from '../../i18n/paths';

const HINT_KEY = 'muni_lang_hint_closed';

/** Atalho para a lista de orçamento, com a quantidade de modelos escolhidos. */
function QuoteListLink({ count }: { count: number }) {
  const { m, lp } = useI18n();
  return (
    <Link
      to={lp('/orcamento')}
      aria-label={count ? m.quoteList.labelWithCount(count) : m.quoteList.label}
      title={m.quoteList.label}
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-mid hover:text-primary"
    >
      <ClipboardList className="h-6 w-6" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

/** Seletor PT | EN: leva para a mesma página na outra língua. */
function LangSwitch({ onNavigate }: { onNavigate?: () => void }) {
  const { lang, m, switchTo } = useI18n();
  return (
    <div className="flex items-center rounded-full border border-line text-xs font-semibold" role="group" aria-label={m.lang.label}>
      {LANGS.map((l) => (
        <Link
          key={l}
          to={switchTo(l)}
          onClick={onNavigate}
          lang={l === 'en' ? 'en' : 'pt-BR'}
          hrefLang={l === 'en' ? 'en' : 'pt-BR'}
          aria-current={lang === l ? 'true' : undefined}
          title={m.lang[l]}
          className={`flex h-9 min-w-11 items-center justify-center rounded-full px-3 tracking-[0.08em] transition-colors ${
            lang === l ? 'bg-primary text-white' : 'text-ink-soft hover:text-primary'
          }`}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/** Ler a preferência guardada sem quebrar em navegação privada. */
function hintClosed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * Aviso discreto na versão em português para quem tem o navegador em outra
 * língua. Não redireciona sozinho: isso atrapalharia o Google e quem quer o português.
 */
function LangHint() {
  const { lang, switchTo, m } = useI18n();
  const [closed, setClosed] = useState(hintClosed);
  const browser = (navigator.languages?.[0] ?? navigator.language ?? 'pt').toLowerCase();
  if (lang !== 'pt' || closed || browser.startsWith('pt')) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // Sem armazenamento: o aviso volta na próxima visita.
    }
  };
  return (
    <div lang="en" className="border-b border-line-soft bg-secondary-soft/60 text-sm text-secondary-dark">
      <div className="container-page flex items-center justify-between gap-3 py-2">
        <p>{m.lang.hint}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Link to={switchTo('en')} onClick={close} className="min-h-11 content-center px-2 font-semibold underline underline-offset-4">
            {m.lang.hintAction}
          </Link>
          <button type="button" onClick={close} aria-label={m.lang.hintClose} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/60">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { lang, m, lp } = useI18n();
  const navItems = [
    { to: lp('/'), label: m.nav.home, end: true },
    { to: lp('/catalogo'), label: m.nav.catalog, end: false },
    { to: lp('/sobre'), label: m.nav.about, end: false },
    { to: lp('/noticias'), label: m.nav.news, end: false },
    { to: lp('/contato'), label: m.nav.contact, end: false },
  ];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const { site, ready } = useSiteContext();
  const { count: quoteCount } = useQuote();
  const quoteUrl = site.quoteUrl;

  // Primeira visita: espera os dados de contato chegarem para não piscar valores de exemplo.
  if (!ready) {
    return <div className="min-h-screen bg-surface" aria-busy="true" />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface font-sans text-ink selection:bg-primary-soft selection:text-primary-dark">
      <LangHint />
      <header className="sticky top-0 z-40 border-b border-line-soft bg-surface shadow-soft">
        <div className="container-page flex h-16 items-center justify-between gap-4 md:h-20">
          <Link to={lp('/')} className="flex min-w-0 items-center gap-3">
            <img src="/logo.png" alt="" className="h-10 w-10 shrink-0 md:h-11 md:w-11" />
            <span className="truncate text-base font-bold uppercase tracking-[0.18em] md:text-xl">
              {site.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex lg:gap-10" aria-label={m.nav.main}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `border-b-2 pb-1 text-[15px] transition-colors duration-300 ${
                    isActive
                      ? 'border-primary-soft font-bold text-primary'
                      : 'border-transparent text-ink-soft hover:text-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LangSwitch />
            <QuoteListLink count={quoteCount} />
            <a
              href={quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary min-h-11 py-2.5"
            >
              {m.common.requestQuote}
            </a>
          </div>

          {/* No celular: atalho de orçamento e menu, com área de toque de 44px */}
          <div className="flex shrink-0 items-center gap-1 md:hidden">
            <QuoteListLink count={quoteCount} />
            <a
              href={quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={m.common.requestQuoteWhatsApp}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-white"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            <button
              type="button"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? m.nav.closeMenu : m.nav.openMenu}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="border-t border-line-soft bg-surface md:hidden" aria-label={m.nav.main}>
            <div className="container-page flex flex-col pb-5 pt-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `border-b border-line-soft py-4 font-serif text-lg ${
                      isActive ? 'font-semibold text-primary' : 'text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-5">
                <WhatsAppIcon className="h-4 w-4" />
                {m.common.requestQuote}
              </a>
              <div className="mt-5 flex justify-center">
                <LangSwitch onNavigate={() => setMobileMenuOpen(false)} />
              </div>
            </div>
          </nav>
        )}
      </header>

      <main className="flex flex-1 flex-col">
        {/* A chave recria a página ao trocar de língua, para buscar o conteúdo traduzido. */}
        <Outlet key={lang} />
      </main>

      <footer className="mt-auto border-t border-line-soft bg-surface-high">
        <div className="container-page grid gap-10 py-12 md:grid-cols-3 md:gap-12 md:py-16">
          <div>
            <p className="font-serif text-xl italic">{site.name}</p>
            <p className="mt-4 max-w-sm font-serif text-sm leading-relaxed text-ink-soft">
              {site.footerText}
            </p>
            <div className="mt-6 flex gap-2">
              <a href={quoteUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="flex h-11 w-11 items-center justify-center rounded-full text-outline transition-colors hover:bg-white hover:text-primary">
                <WhatsAppIcon className="h-5 w-5" />
              </a>
              {site.instagramUrl && (
                <a href={site.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="flex h-11 w-11 items-center justify-center rounded-full text-outline transition-colors hover:bg-white hover:text-primary">
                  <InstagramIcon className="h-5 w-5" />
                </a>
              )}
              {site.email && (
                <a href={`mailto:${site.email}`} aria-label={m.footer.email} className="flex h-11 w-11 items-center justify-center rounded-full text-outline transition-colors hover:bg-white hover:text-primary">
                  <Mail className="h-5 w-5" />
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-[2fr_3fr] gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em]">{m.footer.navigation}</p>
              <ul className="mt-5 space-y-3 text-sm">
                {navItems.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="text-ink-soft underline-offset-4 hover:underline hover:decoration-primary-soft">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em]">{m.footer.service}</p>
              <ul className="mt-5 space-y-3 text-sm text-ink-soft">
                <li>
                  <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline hover:decoration-primary-soft">
                    {site.phoneDisplay}
                  </a>
                </li>
                {site.email && (
                  <li>
                    <a href={`mailto:${site.email}`} className="text-[13px] underline-offset-4 hover:underline hover:decoration-primary-soft">
                      {site.email}
                    </a>
                  </li>
                )}
                {site.businessHours && <li>{site.businessHours}</li>}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-soft sm:p-8">
            <p className="heading-3">{m.footer.quoteTitle}</p>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{m.footer.quoteText}</p>
            <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-5 w-full">
              <WhatsAppIcon className="h-4 w-4" />
              {m.footer.callWhatsApp}
            </a>
          </div>
        </div>

        <div className="border-t border-line-soft">
          <div className="container-page flex flex-col justify-between gap-2 py-6 font-serif text-xs text-outline sm:flex-row">
            <p>&copy; {new Date().getFullYear()} {site.name}. {m.footer.rights}</p>
            <Link to="/admin" className="hover:text-ink">{m.footer.restricted}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
