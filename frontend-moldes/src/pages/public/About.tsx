import { QuoteBand } from '../../components/public/QuoteBand';
import { paragraphs } from '../../config/site';
import { useI18n } from '../../i18n/I18nContext';
import { API_URL } from '../../services/api';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useSite } from '../../contexts/SiteContext';
import { Photo } from '../../components/Photo';

export function About() {
  const site = useSite();
  const { m } = useI18n();
  const principles = m.about.principles;
  usePageMeta({
    title: m.meta.about,
    description: site.aboutIntro,
    image: site.aboutImageUrl ? `${API_URL}${site.aboutImageUrl}` : null,
  });
  const story = paragraphs(site.aboutStory);

  return (
    <div className="flex-1">
      {/* Abertura editorial */}
      <section className="border-b border-line bg-surface-low">
        <div className="container-page grid items-center gap-8 py-10 sm:py-14 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-6 lg:col-span-5">
            <p className="eyebrow">{m.about.eyebrow}</p>
            <h1 className="heading-1 mt-3.5">{site.aboutTitle}</h1>
            <p className="mt-5 text-[15px] leading-[1.75] text-ink-soft sm:text-base sm:leading-[1.8]">
              {site.aboutIntro}
            </p>
          </div>
          <div className="md:col-span-6 lg:col-span-7">
            {site.aboutImageUrl ? (
              <div className="overflow-hidden rounded-xl border border-line bg-white p-2">
                <Photo
                  url={site.aboutImageUrl}
                  sizes="(min-width: 1024px) 55vw, (min-width: 768px) 50vw, 100vw"
                  alt={m.about.photoAlt}
                  loading="eager"
                  className="aspect-[4/3] w-full rounded-lg object-cover md:h-[24rem]"
                />
              </div>
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-line bg-white p-8 md:h-[24rem]">
                <img src="/logo.webp" alt={m.common.logoAlt} className="h-3/4 object-contain" />
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="container-page py-10 sm:py-16">
        {/* A fundadora */}
        <section className="card p-6 sm:p-10 lg:p-14">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
            <div>
              <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-secondary">
                <span className="h-px w-6 bg-secondary" />
                {m.about.founder}
              </p>
              <h2 className="heading-2 mt-3">{site.aboutStoryTitle}</h2>
            </div>
            <div className="space-y-5 text-[15px] leading-[1.75] text-ink-soft sm:text-base sm:leading-[1.8]">
              {story.map((paragraph, index) => (
                <p
                  key={index}
                  className={`whitespace-pre-line ${
                    story.length > 1 && index === story.length - 1
                      ? 'border-l-2 border-primary pl-4 font-serif text-base text-ink sm:text-lg'
                      : ''
                  }`}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </section>

        {/* Como trabalhamos */}
        <section className="mt-12 sm:mt-16">
          <div className="max-w-2xl">
            <p className="eyebrow">{m.intro.tagline}</p>
            <h2 className="heading-2 mt-1.5">{m.about.howTitle}</h2>
            <p className="mt-2 text-sm text-ink-soft sm:text-base">{m.about.howText}</p>
          </div>
          <div className="mt-6 grid divide-y divide-line overflow-hidden rounded-xl border border-line bg-white sm:mt-8 md:grid-cols-3 md:divide-x md:divide-y-0">
            {principles.map((item, index) => (
              <div
                key={item.title}
                className={`p-6 sm:p-8 ${index === 1 ? 'bg-surface-low/80' : 'bg-white'}`}
              >
                <span className="font-mono text-xs font-semibold text-primary">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="heading-3 mt-3">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <QuoteBand />
    </div>
  );
}
