import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { formatNewsDate } from '../../config/news';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { Markdown } from '../../components/public/Markdown';
import { QuoteBand } from '../../components/public/QuoteBand';
import { useI18n } from '../../i18n/I18nContext';
import { JsonLd } from '../../components/public/JsonLd';
import { articleLd } from '../../utils/structuredData';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { NewsPost } from '../../types';
import { Photo } from '../../components/Photo';

export function NewsArticle() {
  const { slug } = useParams();
  const [post, setPost] = useState<NewsPost | null>(null);
  const [loading, setLoading] = useState(true);
  const { m, lp } = useI18n();
  const t = m.news;
  usePageMeta(
    post
      ? {
          title: post.title,
          description: post.excerpt || post.content,
          image: post.cover_image_url ? `${API_URL}${post.cover_image_url}` : null,
          type: 'article',
        }
      : { title: loading ? null : t.notFoundTitle, noindex: !loading },
  );

  useEffect(() => {
    let cancelled = false;
    const fetchPost = async () => {
      setLoading(true);
      try {
        const res = await api.get<NewsPost>(`/news/${slug}`);
        if (!cancelled) setPost(res.data);
      } catch (error) {
        console.error('Error fetching news article', error);
        if (!cancelled) setPost(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchPost();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="container-page flex-1 py-10 sm:py-16">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="h-4 w-40 animate-pulse rounded bg-surface-high" />
          <div className="h-12 w-4/5 animate-pulse rounded bg-surface-high" />
          <div className="aspect-[16/9] animate-pulse rounded-xl border border-line bg-white" />
          <div className="h-40 animate-pulse rounded bg-surface-mid" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container-page flex flex-1 flex-col items-start justify-center py-20">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="heading-1 mt-3">{t.notFoundTitle}</h1>
        <p className="mt-4 max-w-md text-ink-soft">{t.notFoundText}</p>
        <Link to={lp('/noticias')} className="btn btn-primary mt-8">
          <ArrowLeft className="h-4 w-4" />
          {t.viewAll}
        </Link>
      </div>
    );
  }

  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${post.title}\n${window.location.href}`)}`;
  const origin = window.location.origin;

  return (
    <div className="flex-1">
      <JsonLd
        data={articleLd(
          origin,
          origin + lp(`/noticias/${post.slug}`),
          post,
          post.cover_image_url ? `${API_URL}${post.cover_image_url}` : null,
        )}
      />
      <article className="container-page pb-14 pt-6 sm:pb-20 sm:pt-10">
        <div className="mx-auto max-w-3xl">
          <Link
            to={lp('/noticias')}
            className="inline-flex min-h-10 items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-soft hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.allNews}
          </Link>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Link to={lp(`/noticias?categoria=${post.category}`)} className="chip bg-secondary-soft text-secondary-dark">
              {t.categoryLabels[post.category] ?? post.category}
            </Link>
            <time dateTime={post.published_at ?? undefined} className="font-mono text-xs text-outline">
              {formatNewsDate(post.published_at, 'long', m.locale)}
            </time>
          </div>

          <h1 className="heading-1 mt-5">{post.title}</h1>
          {post.excerpt && <p className="mt-5 text-base leading-[1.75] text-ink-soft sm:text-lg sm:leading-[1.8]">{post.excerpt}</p>}
        </div>

        {post.cover_image_url && (
          <div className="mx-auto mt-7 max-w-4xl overflow-hidden rounded-xl border border-line bg-white p-2 sm:mt-10">
            <Photo
              url={post.cover_image_url}
              sizes="(min-width: 896px) 896px, 100vw"
              loading="eager"
              className="max-h-[30rem] w-full rounded-lg object-cover"
            />
          </div>
        )}

        <div className="mx-auto mt-8 max-w-3xl sm:mt-10">
          <Markdown text={post.content ?? ''} />

          {post.tags.length > 0 && (
            <ul className="mt-10 flex flex-wrap gap-2" aria-label={t.tags}>
              {post.tags.map((tag) => (
                <li key={tag} className="chip bg-surface-low text-ink-soft">
                  {tag}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-xs text-ink-soft">
              {post.author_name ? t.publishedBy(post.author_name) : t.publishedBySite}
            </p>
            <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              <WhatsAppIcon className="h-4 w-4" />
              {t.share}
            </a>
          </div>
        </div>
      </article>

      <QuoteBand />
    </div>
  );
}
