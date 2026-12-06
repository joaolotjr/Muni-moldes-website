import { Link, NavLink } from 'react-router-dom';
import {
  FolderTree,
  Handshake,
  History,
  Languages,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Package,
  Settings,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { logout } from '../../services/api';
import { useSessionUser } from '../../services/session';
import type { Permission } from '../../config/permissions';
import { useTranslationSummary } from '../../hooks/useTranslationSummary';
import { canReviewTranslations } from '../../utils/translations';

interface NavItem {
  name: string;
  path: string;
  icon: LucideIcon;
  exact: boolean;
  group: 'catalog' | 'system';
  permission?: Permission;
  translations?: boolean;
}

const navItems: NavItem[] = [
  { name: 'Painel', path: '/admin', icon: LayoutDashboard, exact: true, group: 'catalog' },
  { name: 'Produtos', path: '/admin/produtos', icon: Package, exact: false, group: 'catalog', permission: 'products' },
  { name: 'Categorias', path: '/admin/colecoes', icon: FolderTree, exact: false, group: 'catalog', permission: 'collections' },
  { name: 'Notícias', path: '/admin/noticias', icon: Newspaper, exact: false, group: 'catalog', permission: 'news' },
  { name: 'Clientes e parceiros', path: '/admin/clientes', icon: Handshake, exact: false, group: 'catalog', permission: 'clients' },
  { name: 'Configurações', path: '/admin/configuracoes', icon: Settings, exact: false, group: 'system', permission: 'settings' },
  { name: 'Traduções', path: '/admin/traducoes', icon: Languages, exact: false, group: 'system', translations: true },
  { name: 'Usuários', path: '/admin/usuarios', icon: Users, exact: false, group: 'system', permission: 'users' },
  { name: 'Atividades', path: '/admin/atividades', icon: History, exact: false, group: 'system', permission: 'users' },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useSessionUser();
  const reviewsTranslations = canReviewTranslations(user?.permissions);
  const visibleItems = navItems.filter((item) =>
    item.translations
      ? reviewsTranslations
      : !item.permission || user?.permissions.includes(item.permission),
  );

  const catalogItems = visibleItems.filter((item) => item.group === 'catalog');
  const systemItems = visibleItems.filter((item) => item.group === 'system');

  const { summary } = useTranslationSummary(reviewsTranslations, 60_000);
  const toReview = summary ? summary.counts.auto + summary.counts.stale : 0;

  const renderGroup = (label: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div>
        <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-surface/45">
          {label}
        </p>
        <div className="flex flex-col gap-1">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary text-white'
                    : 'text-surface/75 hover:bg-cocoa-soft hover:text-surface'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
              <span className="truncate">{item.name}</span>
              {item.translations && toReview > 0 && (
                <span
                  className="ml-auto rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cocoa"
                  aria-label={`${toReview} a revisar`}
                >
                  {toReview}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    );
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-cocoa-line bg-cocoa text-surface">
      <div className="flex h-16 items-center justify-between gap-3 border-b border-cocoa-line px-4 md:h-[68px] md:px-5">
        <Link to="/admin" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          <img src="/logo-192.webp" alt="" className="h-9 w-9 shrink-0 rounded-full bg-surface p-0.5" />
          <div className="min-w-0 leading-none">
            <span className="block truncate font-serif text-base font-bold tracking-[0.05em] text-surface">
              Muni Moldes
            </span>
            <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.18em] text-primary-soft">
              Painel da fábrica
            </span>
          </div>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Fechar menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-surface/70 hover:bg-cocoa-soft hover:text-surface md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5" aria-label="Painel">
        {renderGroup('Operação', catalogItems)}
        {renderGroup('Sistema', systemItems)}
      </nav>

      <div className="border-t border-cocoa-line p-3">
        {user && (
          <Link
            to="/admin/minha-conta"
            onClick={onNavigate}
            className="mb-2 flex items-center gap-3 rounded-lg border border-cocoa-line bg-cocoa-soft/70 px-3 py-2.5 transition-colors hover:border-primary-soft/60"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-surface">{user.name}</p>
              <p className="truncate font-mono text-[10px] text-surface/55">{user.email}</p>
            </div>
          </Link>
        )}
        <button
          type="button"
          onClick={() => logout()}
          className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-surface/70 transition-colors hover:bg-[#5c2323] hover:text-[#ffd6d6]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Sair
        </button>
      </div>
    </aside>
  );
}
