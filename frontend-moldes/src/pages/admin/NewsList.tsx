import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { ChevronDown, ExternalLink, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../../services/api';
import { categoryLabel, formatNewsDate, newsCategories } from '../../config/news';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import type { NewsPost } from '../../types';

function initials(name: string | null) {
  if (!name) return '–';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function StatusChip({ status }: { status?: string }) {
  return status === 'published' ? (
    <span className="status-chip bg-secondary-soft text-secondary-dark">Publicado</span>
  ) : (
    <span className="status-chip border border-line bg-surface-low text-outline">Rascunho</span>
  );
}

export function NewsList() {
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    api
      .get<NewsPost[]>('/news/admin')
      .then((res) => setPosts(res.data))
      .catch(() => showToast('Erro ao carregar as notícias.', 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return posts.filter(
      (post) =>
        (!category || post.category === category) &&
        (!term || `${post.title} ${post.author_name ?? ''}`.toLowerCase().includes(term)),
    );
  }, [posts, search, category]);

  const handleDelete = (post: NewsPost) => {
    confirm({
      title: 'Excluir notícia',
      message: `Tem certeza que deseja excluir "${post.title}"? Esta ação não pode ser desfeita.`,
      confirmText: 'Excluir',
      onConfirm: async () => {
        try {
          await api.delete(`/news/${post.id}`);
          setPosts((current) => current.filter((item) => item.id !== post.id));
          showToast('Notícia excluída.', 'success');
        } catch (error) {
          const message = isAxiosError(error) ? error.response?.data?.message : undefined;
          showToast(typeof message === 'string' ? message : 'Erro ao excluir a notícia.', 'error');
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Conteúdo</p>
          <h1 className="heading-2 mt-1.5">Gerenciamento de notícias</h1>
          <p className="mt-2 text-sm leading-[1.7] text-ink-soft sm:text-base">
            Gerencie publicações e rascunhos da página de notícias do site.
          </p>
        </div>
        <Link to="/admin/noticias/nova" className="btn btn-primary btn-plain w-full md:w-auto">
          <Plus className="h-4 w-4" />
          Nova notícia
        </Link>
      </header>

      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-3.5 sm:flex-row sm:items-center sm:p-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título ou autor"
            aria-label="Buscar por título ou autor"
            className="input h-11 py-2 pl-10 pr-9 text-base sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpar busca"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-outline hover:bg-surface-low hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="relative w-full sm:ml-auto sm:w-56">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filtrar por categoria"
            className="input h-11 appearance-none bg-white py-2 pr-10 text-sm"
          >
            <option value="">Todas as categorias</option>
            {newsCategories.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="hidden items-center border-b border-line bg-surface-low px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-outline md:flex">
          <div className="min-w-0 flex-grow">Título</div>
          <div className="hidden w-44 lg:block">Autor</div>
          <div className="w-32">Publicação</div>
          <div className="w-28">Status</div>
          <div className="w-32 text-right">Ações</div>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-ink-soft">Carregando notícias...</p>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-serif text-lg font-semibold">
              {posts.length === 0 ? 'Nenhuma notícia cadastrada ainda' : 'Nenhuma notícia encontrada'}
            </p>
            <p className="mt-2.5 text-sm leading-[1.7] text-ink-soft">
              {posts.length === 0 ? 'Crie a primeira em "Nova notícia".' : 'Tente outra busca ou categoria.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {filtered.map((post) => (
              <li
                key={post.id}
                className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-low/75 md:flex-row md:items-center md:gap-0 md:px-6"
              >
                <div className="min-w-0 flex-grow md:pr-4">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-outline">
                    {categoryLabel(post.category)}
                  </p>
                  <h2 className="mt-1 font-serif text-base font-semibold leading-[1.35] transition-colors group-hover:text-primary sm:text-lg">
                    <Link to={`/admin/noticias/${post.id}`}>{post.title}</Link>
                  </h2>
                  {post.excerpt && <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-ink-soft sm:text-sm">{post.excerpt}</p>}
                </div>

                <div className="hidden w-44 shrink-0 items-center gap-2.5 text-sm text-ink-soft lg:flex">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-cocoa font-mono text-[10px] font-semibold text-primary-soft">
                    {initials(post.author_name)}
                  </span>
                  <span className="truncate">{post.author_name ?? 'Sem autor'}</span>
                </div>

                <div className="flex items-center gap-3 md:contents">
                  <div className="shrink-0 font-mono text-xs text-ink-soft md:w-32">
                    {post.status === 'published' ? formatNewsDate(post.published_at, 'short') : '—'}
                  </div>
                  <div className="shrink-0 md:w-28">
                    <StatusChip status={post.status} />
                  </div>
                  <div className="ml-auto flex shrink-0 justify-end gap-1 md:ml-0 md:w-32">
                    {post.status === 'published' && (
                      <a
                        href={`/noticias/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Ver "${post.title}" no site`}
                        title="Ver no site"
                        className="icon-btn hover:text-secondary"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <Link
                      to={`/admin/noticias/${post.id}`}
                      aria-label={`Editar "${post.title}"`}
                      title="Editar"
                      className="icon-btn"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(post)}
                      aria-label={`Excluir "${post.title}"`}
                      title="Excluir"
                      className="icon-btn hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && posts.length > 0 && (
          <div className="border-t border-line bg-surface-low px-4 py-3.5 font-mono text-xs text-ink-soft sm:px-6">
            Mostrando {filtered.length} de {posts.length} {posts.length === 1 ? 'notícia' : 'notícias'}
          </div>
        )}
      </div>
    </div>
  );
}
