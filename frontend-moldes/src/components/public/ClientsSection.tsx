import { useEffect, useState } from 'react';
import { Quote } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { useI18n } from '../../i18n/I18nContext';
import type { Client } from '../../types';

/** Quantos depoimentos aparecem na home, no máximo. */
const MAX_TESTIMONIALS = 2;

function sectionTitle(clients: Client[], titles: { both: string; partners: string; clients: string }) {
  const hasClients = clients.some((client) => client.type === 'client');
  const hasPartners = clients.some((client) => client.type === 'partner');
  if (hasClients && hasPartners) return titles.both;
  return hasPartners ? titles.partners : titles.clients;
}

/** Um logo (ou, sem ele, o nome) com o link do cliente quando houver. */
function ClientMark({ client }: { client: Client }) {
  const content = client.logo_url ? (
    <img
      src={`${API_URL}${client.logo_url}`}
      alt={client.name}
      loading="lazy"
      className="max-h-full max-w-full object-contain"
    />
  ) : (
    <span className="text-center font-serif text-base font-semibold leading-snug text-ink-soft">{client.name}</span>
  );
  const className =
    'flex h-24 items-center justify-center rounded-xl border border-line-soft bg-white px-5 py-4 transition-colors';
  return client.link ? (
    <a
      href={client.link}
      target="_blank"
      rel="noopener noreferrer"
      title={client.city ? `${client.name} · ${client.city}` : client.name}
      className={`${className} hover:border-primary-soft`}
    >
      {content}
    </a>
  ) : (
    <div title={client.city ? `${client.name} · ${client.city}` : client.name} className={className}>
      {content}
    </div>
  );
}

/**
 * Faixa de clientes e parceiros da home. Só aparece quando há cadastro ativo;
 * a API devolve os ativos, na ordem definida no painel.
 */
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

  return (
    <section className="container-page py-14 sm:py-24" aria-labelledby="clients-title">
      <div className="text-center">
        <h2 id="clients-title" className="heading-2">{sectionTitle(clients, m.clients)}</h2>
        <div className="mx-auto mt-4 h-1 w-20 rounded-full bg-primary-soft" />
      </div>

      {/* Centralizado: com poucos cadastros, os logos não ficam encostados à esquerda. */}
      <ul className="mx-auto mt-10 flex max-w-5xl flex-wrap justify-center gap-3 sm:mt-14 sm:gap-5">
        {clients.map((client) => (
          <li key={client.id} className="w-[calc(50%-0.375rem)] sm:w-52">
            <ClientMark client={client} />
          </li>
        ))}
      </ul>

      {testimonials.length > 0 && (
        <div
          className={`mx-auto mt-10 grid gap-5 sm:mt-14 ${testimonials.length > 1 ? 'max-w-5xl md:grid-cols-2' : 'max-w-2xl'}`}
        >
          {testimonials.map((client) => (
            <figure key={client.id} className="card flex flex-col p-6 sm:p-8">
              <Quote className="h-6 w-6 text-primary-soft" aria-hidden="true" />
              <blockquote className="mt-4 flex-1 font-serif text-lg leading-relaxed text-ink">
                {client.testimonial}
              </blockquote>
              <figcaption className="mt-5 text-sm text-ink-soft">
                {client.testimonial_author && <span className="font-semibold text-ink">{client.testimonial_author}</span>}
                {client.testimonial_author && (client.testimonial_role || client.name) && ' · '}
                {[client.testimonial_role, client.name].filter(Boolean).join(', ')}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
