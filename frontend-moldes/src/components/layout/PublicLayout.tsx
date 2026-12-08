import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  Home as HomeIcon,
  LayoutGrid,
  Mail,
  Menu,
  MessageSquare,
  X,
} from 'lucide-react';
import { InstagramIcon } from '../icons/InstagramIcon';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { useSiteContext } from '../../contexts/SiteContext';
import { useQuote } from '../../contexts/QuoteContext';
import { useI18n } from '../../i18n/I18nContext';
import { LANGS } from '../../i18n/paths';
import { SkipLink } from './SkipLink';

const HINT_KEY = 'muni_lang_hint_closed';

/** Atalho para a lista de orçamento no cabeçalho desktop, com contador monoespaçado. */
function QuoteListLink({ count }: { count: number }) {
  const { m, lp } = useI18n();
  return (
    <Link
      to={lp('/orcamento')}
      title={m.quoteList.label}
      className="relative flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-ink transition-colors hover:border-primary hover:text-primary"
    >
      <ClipboardList className="h-4 w-4" aria-hidden="true" />
      {/* Nome para o leitor de tela com o número que aparece na tela: "Lista de orçamento: 2". */}
      <span className="sr-only">{m.quoteList.label}: </span>
      <span className="font-mono text-xs font-medium">{count}</span>
    </Link>
  );
}

/** Seletor PT | EN compacto. */
function LangSwitch({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const { lang, m, switchTo } = useI18n();
  return (
    <div
      className="inline-flex items-center rounded-lg border border-line bg-white p-0.5 font-mono text-[11px] font-medium"
      role="group"
      aria-label={m.lang.label}
    >
      {LANGS.map((l) => (
        <Link
          key={l}
          to={switchTo(l)}
          onClick={onNavigate}
          lang={l === 'en' ? 'en' : 'pt-BR'}
          hrefLang={l === 'en' ? 'en' : 'pt-BR'}
          aria-current={lang === l ? 'true' : undefined}
          title={m.lang[l]}
          className={`flex items-center justify-center rounded-md tracking-[0.08em] transition-colors ${
            compact ? 'h-8 min-w-8 px-2' : 'h-8 min-w-9 px-2.5'
          } ${lang === l ? 'bg-cocoa text-surface' : 'text-ink-soft hover:text-primary'}`}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

function hintClosed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return true;
  }
}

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
    <div lang="en" className="border-b border-line bg-secondary-soft/75 text-sm text-secondary-dark">
      <div className="container-page flex items-center justify-between gap-3 py-1.5">
        <p className="text-xs sm:text-sm">{m.lang.hint}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Link to={switchTo('en')} onClick={close} className="min-h-10 content-center px-2 text-xs font-semibold underline underline-offset-4 sm:text-sm">
            {m.lang.hintAction}
          </Link>
          <button
            type="button"
            onClick={close}
            aria-label={m.lang.hintClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/60"
          >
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

  const bottomNavItems = [
    { to: lp('/'), label: m.nav.home, icon: HomeIcon, end: true, badge: 0 },
    { to: lp('/catalogo'), label: m.nav.catalog, icon: LayoutGrid, end: false, badge: 0 },
    { to: lp('/orcamento'), label: m.nav.quote, icon: ClipboardList, end: false, badge: -1 },
    { to: lp('/contato'), label: m.nav.contact, icon: MessageSquare, end: false, badge: 0 },
  ];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Fecha o drawer mobile se a rota mudar (ex.: botão voltar do navegador).
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const { site, ready } = useSiteContext();
  const { items, count: quoteCount } = useQuote();
  const totalUnits = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const quoteUrl = site.quoteUrl;

  const isQuotePage = location.pathname === lp('/orcamento');
  const isProductPage =
    location.pathname.startsWith(`${lp('/molde')}/`);
  const showFloatingBar = quoteCount > 0 && !isQuotePage && !isProductPage;

  if (!ready) {
    return <div className="min-h-screen bg-surface" aria-busy="true" />;
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-surface font-sans text-ink selection:bg-primary-soft/50 selection:text-primary-dark">
      <SkipLink label={m.nav.skipToContent} />
      <LangHint />

      {/* Cabeçalho compacto no celular (56px), editorial no desktop */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="container-page flex h-14 items-center justify-between gap-3 md:h-[72px]">
          <Link to={lp('/')} className="flex min-w-0 items-center gap-2.5">
            <img src="/logo-192.webp" alt="" className="h-9 w-9 shrink-0 md:h-11 md:w-11" />
            <div className="min-w-0 leading-none">
              <span className="block truncate font-serif text-base font-bold tracking-[0.06em] text-ink md:text-lg">
                {site.name}
              </span>
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-outline sm:block">
                {m.intro.tagline}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 md:flex lg:gap-9" aria-label={m.nav.main}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'font-semibold text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
                      : 'text-ink-soft hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <LangSwitch />
            <QuoteListLink count={quoteCount} />
            <a
              href={quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary min-h-10 px-4 py-2 text-xs"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {m.common.requestQuote}
            </a>
          </div>

          {/* Celular: seletor de idioma + menu gaveta */}
          <div className="flex shrink-0 items-center gap-2 md:hidden">
            <LangSwitch compact />
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink active:scale-95"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? m.nav.closeMenu : m.nav.openMenu}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Gaveta mobile (Sobre nós, Notícias, WhatsApp e contatos) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={m.nav.main}>
          <button
            type="button"
            aria-label={m.nav.closeMenu}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-cocoa/55 backdrop-blur-[2px]"
          />
          <nav className="fixed inset-y-0 right-0 flex w-[84%] max-w-xs flex-col border-l border-line bg-surface shadow-lift">
            <div className="flex h-14 items-center justify-between border-b border-line px-5">
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-outline">{m.nav.menu}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={m.nav.closeMenu}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-surface-low"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto px-5 py-4">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-12 items-center justify-between border-b border-line-soft font-serif text-lg ${
                      isActive ? 'font-semibold text-primary' : 'text-ink'
                    }`
                  }
                >
                  {item.label}
                  <ArrowRight className="h-4 w-4 opacity-40" />
                </NavLink>
              ))}
              <NavLink
                to={lp('/orcamento')}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-12 items-center justify-between border-b border-line-soft font-serif text-lg ${
                    isActive ? 'font-semibold text-primary' : 'text-ink'
                  }`
                }
              >
                <span>{m.quoteList.label}</span>
                <span className="rounded-md bg-primary-pale px-2 py-0.5 font-mono text-xs font-semibold text-primary-dark">
                  {quoteCount}
                </span>
              </NavLink>

              <div className="mt-6 space-y-3">
                <a
                  href={quoteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp w-full"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  {m.common.requestQuote}
                </a>
                {site.businessHours && (
                  <p className="text-center font-mono text-[11px] text-outline">{site.businessHours}</p>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-line-soft pt-5">
                <LangSwitch onNavigate={() => setMobileMenuOpen(false)} />
                <div className="flex gap-1">
                  {site.instagramUrl && (
                    <a
                      href={site.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink-soft"
                    >
                      <InstagramIcon className="h-4 w-4" />
                    </a>
                  )}
                  {site.email && (
                    <a
                      href={`mailto:${site.email}`}
                      aria-label={m.footer.email}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink-soft"
                    >
                      <Mail className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </nav>
        </div>
      )}

      <main id="conteudo" tabIndex={-1} className="flex min-w-0 flex-1 flex-col focus:outline-none">
        {/* A chave recria a página ao trocar de língua, para buscar o conteúdo traduzido. */}
        {/* Página ainda carregando (cada página é um arquivo separado): espaço
            vazio, para o rodapé não subir e descer. */}
        <Suspense fallback={<div className="min-h-[60vh] flex-1" />}>
          <Outlet key={lang} />
        </Suspense>
      </main>

      {/* Barra flutuante de resumo da lista de orçamento (thumb zone no mobile) */}
      {showFloatingBar && (
        <div className="quote-bar-enter pointer-events-none fixed inset-x-0 bottom-[68px] z-30 px-3 md:bottom-6 md:left-auto md:right-6 md:w-auto md:px-0">
          <Link
            to={lp('/orcamento')}
            className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl border border-cocoa-line bg-cocoa px-4 py-3 text-surface shadow-lift transition hover:bg-cocoa-soft"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
                <ClipboardList className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-primary-soft">
                  {m.quoteList.label}
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-surface">
                  {m.quote.summary(quoteCount, totalUnits)}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] text-cocoa">
              {m.quoteList.viewBar}
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      )}

      {/* Rodapé editorial em cacau espresso */}
      <footer className={`mt-auto border-t border-cocoa-line bg-cocoa text-surface ${showFloatingBar ? 'pb-36' : 'pb-20'} md:pb-0`}>
        <div className="container-page grid gap-10 py-12 md:grid-cols-12 md:gap-10 md:py-16">
          <div className="md:col-span-4">
            <div className="flex items-center gap-3">
              <img src="/logo-192.webp" alt="" className="h-11 w-11 rounded-full bg-surface p-0.5" />
              <div>
                <p className="font-serif text-xl font-semibold tracking-wide text-surface">{site.name}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary-soft">
                  {m.intro.tagline}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-[1.75] text-surface/75">
              {site.footerText}
            </p>
            <div className="mt-6 flex gap-2">
              <a
                href={quoteUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-cocoa-line text-surface/80 transition-colors hover:border-primary-soft hover:text-primary-soft"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
              {site.instagramUrl && (
                <a
                  href={site.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-cocoa-line text-surface/80 transition-colors hover:border-primary-soft hover:text-primary-soft"
                >
                  <InstagramIcon className="h-4 w-4" />
                </a>
              )}
              {site.email && (
                <a
                  href={`mailto:${site.email}`}
                  aria-label={m.footer.email}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-cocoa-line text-surface/80 transition-colors hover:border-primary-soft hover:text-primary-soft"
                >
                  <Mail className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 md:col-span-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary-soft">
                {m.footer.navigation}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {navItems.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="text-surface/75 transition-colors hover:text-surface">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary-soft">
                {m.footer.service}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-surface/75">
                <li>
                  <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-[13px] hover:text-surface">
                    {site.phoneDisplay}
                  </a>
                </li>
                {site.email && (
                  <li>
                    <a href={`mailto:${site.email}`} className="break-all text-[13px] hover:text-surface">
                      {site.email}
                    </a>
                  </li>
                )}
                {site.businessHours && <li className="text-xs leading-relaxed text-surface/65">{site.businessHours}</li>}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-cocoa-line bg-cocoa-soft p-6 md:col-span-4">
            <p className="font-serif text-xl font-semibold leading-snug text-surface">{m.footer.quoteTitle}</p>
            <p className="mt-3 text-sm leading-[1.7] text-surface/75">{m.footer.quoteText}</p>
            <a href={quoteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-6 w-full">
              <WhatsAppIcon className="h-4 w-4" />
              {m.footer.callWhatsApp}
            </a>
          </div>
        </div>

        <div className="border-t border-cocoa-line">
          <div className="container-page flex flex-col justify-between gap-2 py-5 font-mono text-[11px] text-surface/55 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} {site.name}. {m.footer.rights}</p>
            <Link to="/admin" className="hover:text-surface">{m.footer.restricted}</Link>
          </div>
        </div>
      </footer>

      {/* Navegação inferior fixa no celular (ergonomia App-First) */}
      <nav
        aria-label={m.nav.main}
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-4">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const badgeCount = item.badge === -1 ? quoteCount : item.badge;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'font-semibold text-primary before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primary'
                      : 'text-ink-soft'
                  }`
                }
              >
                <span className="relative">
                  <Icon className="h-5 w-5" strokeWidth={1.85} />
                  {badgeCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold text-white">
                      {badgeCount}
                    </span>
                  )}
                </span>
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
