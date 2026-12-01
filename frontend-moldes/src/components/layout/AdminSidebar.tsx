import { NavLink } from 'react-router-dom';
import { FolderTree, Handshake, History, Languages, LayoutDashboard, LogOut, Newspaper, Package, Settings, Users, type LucideIcon } from 'lucide-react';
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
  /** Sem permissão definida, o item aparece para qualquer usuário logado. */
  permission?: Permission;
  /** Aparece para quem pode revisar traduções de alguma área. */
  translations?: boolean;
}

const navItems: NavItem[] = [
  { name: 'Painel', path: '/admin', icon: LayoutDashboard, exact: true },
  { name: 'Produtos', path: '/admin/produtos', icon: Package, exact: false, permission: 'products' },
  { name: 'Categorias', path: '/admin/colecoes', icon: FolderTree, exact: false, permission: 'collections' },
  { name: 'Notícias', path: '/admin/noticias', icon: Newspaper, exact: false, permission: 'news' },
  { name: 'Configurações', path: '/admin/configuracoes', icon: Settings, exact: false, permission: 'settings' },
  { name: 'Clientes e parceiros', path: '/admin/clientes', icon: Handshake, exact: false, permission: 'clients' },
  { name: 'Traduções', path: '/admin/traducoes', icon: Languages, exact: false, translations: true },
  { name: 'Usuários', path: '/admin/usuarios', icon: Users, exact: false, permission: 'users' },
  { name: 'Atividades', path: '/admin/atividades', icon: History, exact: false, permission: 'users' },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useSessionUser();
  const reviewsTranslations = canReviewTranslations(user?.permissions);
  const visibleItems = navItems.filter((item) =>
    item.translations
      ? reviewsTranslations
      : !item.permission || user?.permissions.includes(item.permission),
  );
  // Número de traduções a revisar, atualizado a cada minuto e a cada revisão.
  const { summary } = useTranslationSummary(reviewsTranslations, 60_000);
  const toReview = summary ? summary.counts.auto + summary.counts.stale : 0;

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-line/30 bg-white">
      <div className="flex h-16 items-center justify-center gap-3 border-b border-line/30 px-6 md:h-20">
        <img src="/logo.png" alt="" className="h-9 w-9" />
        <span className="font-serif text-xl font-semibold tracking-tight text-primary">Muni Moldes</span>
      </div>

      <nav className="flex flex-1 flex-col gap-2 p-4" aria-label="Painel">
        {visibleItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.exact}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-4 rounded-lg px-4 text-[13px] font-semibold tracking-[0.05em] transition-colors ${
                isActive ? 'bg-primary-soft text-primary-dark' : 'text-ink-soft hover:bg-line-soft'
              }`
            }
          >
            <item.icon className="h-5 w-5" />
            {item.name}
            {item.translations && toReview > 0 && (
              <span
                className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white"
                aria-label={`${toReview} a revisar`}
              >
                {toReview}
              </span>
            )}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => logout()}
          className="mt-auto flex min-h-11 items-center gap-4 rounded-lg px-4 text-[13px] font-semibold tracking-[0.05em] text-ink-soft transition-colors hover:bg-[#ffdad6] hover:text-[#93000a]"
        >
          <LogOut className="h-5 w-5" />
          Sair
        </button>
      </nav>
    </aside>
  );
}
