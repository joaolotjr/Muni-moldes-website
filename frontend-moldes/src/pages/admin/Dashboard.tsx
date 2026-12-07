import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FolderTree,
  Image as ImageIcon,
  Megaphone,
  Package,
  Plus,
  PlusCircle,
  Settings,
  SquarePen,
} from 'lucide-react';
import { api } from '../../services/api';
import { useSessionUser } from '../../services/session';
import type { Permission } from '../../config/permissions';
import type { Collection, NewsPost, Product } from '../../types';
import { Photo } from '../../components/Photo';

export function Dashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [news, setNews] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const user = useSessionUser();
  const can = (permission: Permission) => user?.permissions.includes(permission) ?? false;
  const canNews = can('news');

  useEffect(() => {
    Promise.all([
      api.get<Product[]>('/products'),
      api.get<Collection[]>('/collections'),
      api.get<NewsPost[]>(canNews ? '/news/admin' : '/news'),
    ])
      .then(([productsRes, collectionsRes, newsRes]) => {
        setProducts(productsRes.data);
        setCollections(collectionsRes.data);
        setNews(newsRes.data);
      })
      .catch((error) => {
        console.error('Error fetching dashboard data', error);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  }, [canNews]);

  const activeProducts = products.filter((p) => p.is_active !== false).length;
  const publishedNews = canNews ? news.filter((post) => post.status === 'published').length : news.length;
  const firstName = user?.name.trim().split(/\s+/)[0];

  const stats = [
    {
      label: 'Total de produtos',
      value: products.length,
      sub: !loading && products.length > 0 ? `${activeProducts} ativos no site` : null,
      icon: Package,
      tone: 'bg-primary-pale text-primary-dark',
      to: '/admin/produtos',
    },
    {
      label: 'Categorias',
      value: collections.length,
      sub: !loading ? 'Linhas do catálogo' : null,
      icon: FolderTree,
      tone: 'bg-secondary-soft text-secondary-dark',
      to: '/admin/colecoes',
    },
    {
      label: 'Notícias publicadas',
      value: publishedNews,
      sub: !loading && canNews ? `${news.length} no total` : null,
      icon: Megaphone,
      tone: 'bg-surface-mid text-ink',
      to: '/admin/noticias',
    },
  ];

  const latest = [...products].reverse().slice(0, 5);

  const actions = [
    { label: 'Novo produto', icon: PlusCircle, tone: 'text-primary', to: '/admin/produtos/novo', permission: 'products' as const },
    { label: 'Nova notícia', icon: SquarePen, tone: 'text-secondary', to: '/admin/noticias/nova', permission: 'news' as const },
    { label: 'Gerenciar categorias', icon: FolderTree, tone: 'text-ink-soft', to: '/admin/colecoes', permission: 'collections' as const },
    { label: 'Configurações do site', icon: Settings, tone: 'text-ink', to: '/admin/configuracoes', permission: 'settings' as const },
  ].filter((action) => can(action.permission));

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Visão geral</p>
          <h1 className="heading-2 mt-1.5">{firstName ? `Olá, ${firstName}` : 'Painel da fábrica'}</h1>
        </div>
        {can('products') && (
          <Link to="/admin/produtos/novo" className="btn btn-primary btn-plain w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Novo produto
          </Link>
        )}
      </header>

      {failed && (
        <p role="alert" className="rounded-lg border border-[#ba1a1a]/30 bg-[#ffdad6] px-4 py-3 text-sm font-medium text-[#93000a]">
          Não foi possível carregar os dados do painel. Recarregue a página.
        </p>
      )}

      {/* Resumo em 3 blocos técnicos */}
      <section className="grid gap-3.5 sm:grid-cols-3 sm:gap-4" aria-label="Resumo">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="group flex items-start justify-between gap-4 rounded-xl border border-line bg-white p-5 transition-colors hover:border-primary"
          >
            <div className="min-w-0">
              <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-outline">
                {stat.label}
              </span>
              <span className="mt-2 block font-serif text-3xl font-semibold leading-none tabular-nums text-ink sm:text-4xl">
                {loading ? '–' : stat.value}
              </span>
              {stat.sub && (
                <span className="mt-2 block font-mono text-[11px] text-ink-soft">{stat.sub}</span>
              )}
            </div>
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${stat.tone}`}>
              <stat.icon className="h-5 w-5" strokeWidth={1.8} />
            </span>
          </Link>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Últimos produtos */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-line bg-surface-low px-5 py-4 sm:px-6">
            <h2 className="heading-3">Últimos produtos</h2>
            <Link
              to="/admin/produtos"
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-primary hover:text-primary-dark"
            >
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-ink-soft">Carregando...</p>
          ) : latest.length === 0 ? (
            <p className="p-6 text-sm text-ink-soft">Nenhum produto cadastrado ainda.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {latest.map((product) => {
                const cover = product.images?.[0]?.image_url;
                const active = product.is_active !== false;
                return (
                  <li key={product.id}>
                    <Link
                      to={`/admin/produtos/${product.id}`}
                      className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-surface-low sm:px-6"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-soft bg-white">
                        {cover ? (
                          <Photo url={cover} sizes="96px" className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-outline/50" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        {product.code && (
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-outline">
                            {product.code}
                          </p>
                        )}
                        <p className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-primary sm:text-[15px]">
                          {product.name}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-xs text-ink-soft sm:inline">
                          {product.collection?.name ?? 'Sem categoria'}
                        </span>
                        <span
                          className={`status-chip ${
                            active
                              ? 'bg-secondary-soft text-secondary-dark'
                              : 'border border-line bg-surface-low text-outline'
                          }`}
                        >
                          {active ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Ações rápidas */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-white lg:col-span-5">
          <div className="border-b border-line bg-surface-low px-5 py-4 sm:px-6">
            <h2 className="heading-3">Ações rápidas</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 sm:p-6">
            {actions.length === 0 && (
              <p className="col-span-2 text-sm leading-[1.7] text-ink-soft">
                Seu usuário ainda não tem áreas liberadas. Peça acesso a quem administra os usuários.
              </p>
            )}
            {actions.map((action) => (
              <Link
                key={action.label}
                to={action.to}
                className="group flex min-h-20 items-center gap-3.5 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-primary hover:bg-white sm:min-h-24 sm:flex-col sm:items-start sm:justify-between"
              >
                <action.icon className={`h-5 w-5 shrink-0 ${action.tone}`} strokeWidth={1.85} />
                <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-ink">
                  <span>{action.label}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
