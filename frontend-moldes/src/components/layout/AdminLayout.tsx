import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ExternalLink, FolderTree, LayoutDashboard, Menu, Package } from 'lucide-react';
import { useIdleLogout } from '../../hooks/useIdleLogout';
import { useSessionUser } from '../../services/session';
import { usePageMeta } from '../../hooks/usePageMeta';
import { AdminSidebar } from './AdminSidebar';
import { IdleWarning } from '../admin/IdleWarning';
import { SkipLink } from './SkipLink';

function initials(name: string | null | undefined) {
  if (!name) return 'AD';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? '')).toUpperCase();
}

const sectionTitles: Array<{ prefix: string; label: string }> = [
  { prefix: '/admin/produtos', label: 'Produtos' },
  { prefix: '/admin/colecoes', label: 'Categorias' },
  { prefix: '/admin/noticias', label: 'Notícias' },
  { prefix: '/admin/clientes', label: 'Clientes e parceiros' },
  { prefix: '/admin/configuracoes', label: 'Configurações' },
  { prefix: '/admin/traducoes', label: 'Traduções' },
  { prefix: '/admin/usuarios', label: 'Usuários' },
  { prefix: '/admin/atividades', label: 'Atividades' },
  { prefix: '/admin/minha-conta', label: 'Minha conta' },
];

export function AdminLayout() {
  usePageMeta({ title: 'Painel administrativo', noindex: true });
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const user = useSessionUser();
  const idle = useIdleLogout();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const userName = user.name;
  const currentSection =
    sectionTitles.find((item) => location.pathname.startsWith(item.prefix))?.label ?? 'Visão geral';

  const canProducts = user.permissions.includes('products');
  const canCollections = user.permissions.includes('collections');

  return (
    <div className="flex h-dvh overflow-hidden bg-surface font-sans text-ink antialiased selection:bg-primary-soft/50 selection:text-primary-dark">
      <SkipLink label="Pular para o conteúdo" />
      <IdleWarning secondsLeft={idle.secondsLeft} onStay={idle.stayConnected} />
      {/* Menu lateral em cacau: fixo no desktop, gaveta no celular */}
      <div className="hidden md:flex">
        <AdminSidebar />
      </div>
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu do painel">
          <AdminSidebar onNavigate={() => setMenuOpen(false)} />
          <button
            type="button"
            aria-label="Fechar menu"
            className="flex-1 bg-cocoa/55 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur-md md:h-[68px] md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink active:scale-95 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 leading-tight">
              <p className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-outline md:block">
                Painel administrativo
              </p>
              <p className="truncate font-serif text-base font-semibold text-ink md:text-lg">
                {currentSection}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ver site (abre em nova aba)"
              className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-soft transition-colors hover:border-primary hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline" aria-hidden="true">Ver site</span>
            </a>
            <Link
              to="/admin/minha-conta"
              title={`${userName} · Minha conta`}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-cocoa font-mono text-xs font-semibold text-primary-soft transition hover:bg-cocoa-soft"
            >
              {/* Nome para o leitor de tela: "Minha conta: AE" (inclui o que aparece na tela). */}
              <span className="sr-only">Minha conta: </span>
              {initials(userName)}
            </Link>
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="flex-1 overflow-y-auto bg-surface focus:outline-none">
          <div className="mx-auto max-w-[1280px] px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:px-8 md:pb-12 md:pt-8">
            <Suspense fallback={<p className="py-10 text-center text-ink-soft">Carregando...</p>}>
              <Outlet />
            </Suspense>
          </div>
        </main>

        {/* Barra inferior mobile-first para acesso rápido na zona do polegar */}
        <nav
          aria-label="Atalhos do painel"
          className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
        >
          <div
            className="grid h-16"
            style={{ gridTemplateColumns: `repeat(${2 + Number(canProducts) + Number(canCollections)}, minmax(0, 1fr))` }}
          >
            <NavLink
              to="/admin"
              end
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'font-semibold text-primary before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primary'
                    : 'text-ink-soft'
                }`
              }
            >
              <LayoutDashboard className="h-5 w-5" strokeWidth={1.85} />
              <span>Painel</span>
            </NavLink>

            {canProducts && (
              <NavLink
                to="/admin/produtos"
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'font-semibold text-primary before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primary'
                      : 'text-ink-soft'
                  }`
                }
              >
                <Package className="h-5 w-5" strokeWidth={1.85} />
                <span>Produtos</span>
              </NavLink>
            )}

            {canCollections && (
              <NavLink
                to="/admin/colecoes"
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'font-semibold text-primary before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primary'
                      : 'text-ink-soft'
                  }`
                }
              >
                <FolderTree className="h-5 w-5" strokeWidth={1.85} />
                <span>Categorias</span>
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-soft"
            >
              <Menu className="h-5 w-5" strokeWidth={1.85} />
              <span>Menu</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
