import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { api } from '../../services/api';
import { formatNewsDate, newsCategories } from '../../config/news';
import { NewsCover } from '../../components/public/NewsCover';
import { PageHeader } from '../../components/public/PageHeader';
import type { NewsPost } from '../../types';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18n } from '../../i18n/I18nContext';

const PAGE_SIZE = 6;

function Meta({ post, featured = false }: { post: NewsPost; featured?: boolean }) {
  const { m } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className={`chip ${featured ? 'bg-secondary-soft text-secondary-dark' : 'bg-surface-low text-ink-soft'}`}>
        {m.news.categoryLabels[post.category] ?? post.category}
      </span>
      <time dateTime={post.published_at ?? undefined} className="font-mono text-xs text-outline">
        {formatNewsDate(post.published_at, 'long', m.locale)}
      </time>
    </div>
  );
}

const readMoreClass =
  'mt-auto flex items-center gap-1 pt-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-primary';

export function News() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const { m, lp } = useI18n();
  const t = m.news;
  usePageMeta({ title: m.meta.news, description: m.meta.newsDescription });

  const activeCategory = searchParams.get('categoria') || '';

  useEffect(() => {
    api
      .get<NewsPost[]>('/news')
      .then((res) => setPosts(res.data))
      .catch((error) => {
        console.error('Error fetching news', error);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const countByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
    return counts;
  }, [posts]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return posts.filter(
      (post) =>
        (!activeCategory || post.category === activeCategory) &&
        (!term || `${post.title} ${post.excerpt} ${post.tags.join(' ')}`.toLowerCase().includes(term)),
    );
  }, [posts, activeCategory, search]);

  const selectCategory = (value: string) => {
    setVisible(PAGE_SIZE);
    setSearchParams(value ? { categoria: value } : {});
  };

  const filters = [
    { value: '', label: t.all, count: posts.length },
    ...newsCategories
      .map((category) => ({
        ...category,
        label: t.categoryLabels[category.value] ?? category.label,
        count: countByCategory.get(category.value) ?? 0,
      }))
      .filter((category) => category.count > 0 || category.value === activeCategory),
  ];

  const [featured, ...rest] = filtered;
  const shown = rest.slice(0, visible);

  return (
    <div className="flex-1">
      <PageHeader eyebrow={t.eyebrow} title={t.title}>
        {t.text}
      </PageHeader>

      <div className="container-page grid items-start gap-6 py-8 sm:py-12 lg:grid-cols-12 lg:gap-10">
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-3 lg:space-y-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisible(PAGE_SIZE);
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="field h-11 bg-white pl-10 text-base sm:text-sm"
            />
          </div>

          <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden" aria-label={t.filterLabel}>
            {filters.map((filter) => {
              const active = activeCategory === filter.value;
              return (
                <li key={filter.value} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => selectCategory(filter.value)}
                    aria-pressed={active}
                    className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-cocoa bg-cocoa text-surface'
                        : 'border-line bg-white text-ink-soft'
                    }`}
                  >
                    {filter.label}
                    <span className={`font-mono text-[10px] ${active ? 'text-primary-soft' : 'text-outline'}`}>
                      {filter.count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-hidden rounded-xl border border-line bg-white lg:block">
            <h2 className="border-b border-line-soft px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-outline">
              {t.categories}
            </h2>
            <ul className="divide-y divide-line-soft">
              {filters.map((filter) => {
                const active = activeCategory === filter.value;
                return (
                  <li key={filter.value}>
                    <button
                      type="button"
                      onClick={() => selectCategory(filter.value)}
                      aria-pressed={active}
                      className={`flex min-h-11 w-full items-center justify-between px-4 text-left text-sm transition-colors ${
                        active ? 'bg-cocoa font-semibold text-surface' : 'text-ink-soft hover:bg-surface-low hover:text-ink'
                      }`}
                    >
                      {filter.label}
                      <span className={`font-mono text-xs ${active ? 'text-primary-soft' : 'text-outline'}`}>
                        {filter.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        <div className="min-w-0 space-y-6 lg:col-span-9">
          {loading ? (
            <>
              <div className="h-72 animate-pulse rounded-xl border border-line bg-white md:h-80" />
              <div className="grid gap-5 md:grid-cols-2">
                <div className="h-72 animate-pulse rounded-xl border border-line bg-white" />
                <div className="h-72 animate-pulse rounded-xl border border-line bg-white" />
              </div>
            </>
          ) : !featured ? (
            <div className="card px-6 py-14 text-center">
              <h2 className="heading-3">
                {failed ? t.failedTitle : posts.length === 0 ? t.noneTitle : t.emptyTitle}
              </h2>
              <p className="mx-auto mt-3.5 max-w-md text-[15px] leading-[1.7] text-ink-soft">
                {failed ? t.failedText : posts.length === 0 ? t.noneText : t.emptyText}
              </p>
              {posts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    selectCategory('');
                  }}
                  className="btn btn-outline mt-6"
                >
                  {m.common.clearFilters}
                </button>
              )}
            </div>
          ) : (
            <>
              <article className="card group relative flex flex-col overflow-hidden transition-colors hover:border-primary/65 md:min-h-[340px] md:flex-row">
                <NewsCover url={featured.cover_image_url} sizes="(min-width: 768px) 50vw, 100vw" className="h-48 sm:h-60 md:h-auto md:w-1/2" />
                <div className="flex flex-col justify-center p-6 sm:p-8 md:w-1/2 md:p-10">
                  <Meta post={featured} featured />
                  <h2 className="heading-2 mt-4 transition-colors group-hover:text-primary">
                    <Link to={lp(`/noticias/${featured.slug}`)} className="after:absolute after:inset-0">
                      {featured.title}
                    </Link>
                  </h2>
                  {featured.excerpt && <p className="mt-4 line-clamp-3 text-[15px] leading-[1.7] text-ink-soft sm:text-base">{featured.excerpt}</p>}
                  <span className={readMoreClass}>
                    {t.readMore}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </article>

              {shown.length > 0 && (
                <div className="grid gap-5 md:grid-cols-2">
                  {shown.map((post) => (
                    <article key={post.id} className="card group relative flex flex-col overflow-hidden transition-colors hover:border-primary/65">
                      <NewsCover url={post.cover_image_url} className="h-44 sm:h-52" />
                      <div className="flex flex-1 flex-col p-6">
                        <Meta post={post} />
                        <h3 className="heading-3 mt-3.5 line-clamp-2 transition-colors group-hover:text-primary">
                          <Link to={lp(`/noticias/${post.slug}`)} className="after:absolute after:inset-0">
                            {post.title}
                          </Link>
                        </h3>
                        {post.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-[1.7] text-ink-soft">{post.excerpt}</p>}
                        <span className={readMoreClass}>
                          {t.readMore}
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {rest.length > visible && (
                <div className="flex justify-center pt-2">
                  <button type="button" onClick={() => setVisible((count) => count + PAGE_SIZE)} className="btn btn-outline w-full sm:w-auto">
                    {t.loadMore}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
