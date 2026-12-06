import { useEffect, useState, type CSSProperties } from 'react';
import { Quote } from 'lucide-react';
import { api } from '../../services/api';
import { useI18n } from '../../i18n/I18nContext';
import type { Client } from '../../types';
import { Photo } from '../Photo';

const MAX_TESTIMONIALS = 2;

function sectionTitle(clients: Client[], titles: { both: string; partners: string; clients: string }) {
  const hasClients = clients.some((client) => client.type === 'client');
  const hasPartners = clients.some((client) => client.type === 'partner');
  if (hasClients && hasPartners) return titles.both;
  return hasPartners ? titles.partners : titles.clients;
}

function ClientMark({ client, decorative = false }: { client: Client; decorative?: boolean }) {
  const content = client.logo_url ? (
    <Photo
      url={client.logo_url}
      sizes="208px"
      alt={decorative ? '' : client.name}
      className="max-h-full max-w-full object-contain"
    />
  ) : (
    <span className="text-center font-serif text-sm font-semibold leading-snug text-ink-soft sm:text-base">
      {client.name}
    </span>
  );
  const className =
    'flex h-20 w-44 shrink-0 items-center justify-center rounded-lg border border-line bg-white px-4 py-3 transition-colors sm:h-24 sm:w-52 sm:px-5';
  return client.link ? (
    <a
      href={client.link}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={decorative ? -1 : undefined}
      title={client.city ? `${client.name} · ${client.city}` : client.name}
      className={`${className} hover:border-primary`}
    >
      {content}
    </a>
  ) : (
    <div title={client.city ? `${client.name} · ${client.city}` : client.name} className={className}>
      {content}
    </div>
  );
}

export function ClientsSection() {
  const [clients, setClients] = useState<Client[]>([]);
  const { m } = useI18n();

  useEffect(() => {
    api
      .get<Client[]>('/clients')
      .then(({ data }) => setClients(data))
      .catch(() => setClients([]));
  }, []);

  if (clients.length === 0) return null;

  const testimonials = clients.filter((client) => client.testimonial).slice(0, MAX_TESTIMONIALS);

  // Com 2+ cadastros, monta uma faixa larga o bastante para girar sem buracos mesmo em telas grandes.
  const useMarquee = clients.length > 1;
  const repeatCount = useMarquee ? Math.max(1, Math.ceil(6 / clients.length)) : 1;
  const trackItems = Array.from({ length: repeatCount }, (_, cycle) =>
    clients.map((client) => ({ client, key: `${cycle}-${client.id}` })),
  ).flat();
  const marqueeDuration = Math.max(30, trackItems.length * 6);

  return (
    <section className="border-t border-line bg-surface-low" aria-labelledby="clients-title">
      <div className="container-page pt-12 sm:pt-20">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">{m.intro.tagline}</p>
            <h2 id="clients-title" className="heading-2 mt-2">{sectionTitle(clients, m.clients)}</h2>
          </div>
        </div>
      </div>

      {/* Carrossel lento contínuo (pausa ao passar o mouse/foco; estático se só houver 1 item) */}
      {useMarquee ? (
        <div className="clients-marquee relative mt-7 overflow-hidden py-1 sm:mt-10">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-linear-to-r from-surface-low to-transparent sm:w-20"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-linear-to-l from-surface-low to-transparent sm:w-20"
            aria-hidden="true"
          />
          <div
            className="clients-marquee-track motion-reduce:mx-auto motion-reduce:w-auto motion-reduce:max-w-[1280px] motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-3 motion-reduce:px-4"
            style={{ '--marquee-duration': `${marqueeDuration}s` } as CSSProperties}
          >
            <ul className="flex shrink-0 items-center gap-3 pr-3 sm:gap-4 sm:pr-4">
              {trackItems.map(({ client, key }, index) => (
                <li key={key} aria-hidden={index >= clients.length || undefined}>
                  <ClientMark client={client} decorative={index >= clients.length} />
                </li>
              ))}
            </ul>
            <ul className="flex shrink-0 items-center gap-3 pr-3 motion-reduce:hidden sm:gap-4 sm:pr-4" aria-hidden="true">
              {trackItems.map(({ client, key }) => (
                <li key={`dup-${key}`}>
                  <ClientMark client={client} decorative />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="container-page mt-7 sm:mt-10">
          <ul className="flex justify-center">
            {clients.map((client) => (
              <li key={client.id}>
                <ClientMark client={client} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="container-page pb-12 sm:pb-20">
        {testimonials.length > 0 && (
          <div className={`mt-8 grid gap-4 sm:mt-12 ${testimonials.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'}`}>
            {testimonials.map((client) => (
              <figure key={client.id} className="card flex flex-col border-l-4 border-l-primary p-6 sm:p-8">
                <Quote className="h-5 w-5 text-primary-soft" aria-hidden="true" />
                <blockquote className="mt-4 flex-1 font-serif text-base leading-[1.7] text-ink sm:text-lg sm:leading-[1.75]">
                  “{client.testimonial}”
                </blockquote>
                <figcaption className="mt-5 border-t border-line-soft pt-3.5 font-mono text-xs leading-relaxed text-ink-soft">
                  {client.testimonial_author && <span className="font-semibold text-ink">{client.testimonial_author}</span>}
                  {client.testimonial_author && (client.testimonial_role || client.name) && ' · '}
                  {[client.testimonial_role, client.name].filter(Boolean).join(', ')}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
