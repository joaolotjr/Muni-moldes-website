import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { usePageMeta } from '../../hooks/usePageMeta';

interface NotFoundProps {
  /** Título próprio (ex.: "Molde não encontrado"). Sem ele: "Página não encontrada". */
  title?: string;
  /** Texto próprio. Sem ele, o texto genérico de endereço errado. */
  text?: string;
}

/**
 * Tela de "não encontrado" do site público (item 5.1 do plano). Usada para
 * endereço desconhecido e para molde ou notícia que não existe.
 *
 * Marca a página como noindex: o Google não deve guardar endereços quebrados.
 * Antes, endereço desconhecido redirecionava para a home sem avisar, e o
 * Google via conteúdo repetido em vários endereços.
 */
export function NotFound({ title, text }: NotFoundProps) {
  const { m, lp } = useI18n();
  const t = m.notFound;
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  usePageMeta({ title: title ?? t.title, noindex: true });

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `${lp('/catalogo')}?q=${encodeURIComponent(q)}` : lp('/catalogo'));
  };

  const shortcuts = [
    { to: lp('/catalogo'), label: m.nav.catalog },
    { to: lp('/noticias'), label: m.nav.news },
    { to: lp('/contato'), label: m.nav.contact },
    { to: lp('/'), label: m.nav.home },
  ];

  return (
    <div className="container-page flex flex-1 flex-col justify-center py-14 sm:py-20">
      <div className="max-w-xl">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="heading-1 mt-3">{title ?? t.title}</h1>
        <p className="mt-4 text-[15px] leading-[1.7] text-ink-soft sm:text-base">{text ?? t.text}</p>

        <form onSubmit={onSearch} role="search" className="mt-7 flex max-w-md gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="field h-11 bg-white pl-10 text-base sm:text-sm"
            />
          </div>
          <button type="submit" className="btn btn-primary h-11">
            {t.search}
          </button>
        </form>

        <nav aria-label={t.shortcuts} className="mt-9">
          <p className="label-caps">{t.shortcuts}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {shortcuts.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex min-h-11 items-center justify-between rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary"
                >
                  {item.label}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
