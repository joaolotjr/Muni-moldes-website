import { useState, type FormEvent, type ReactNode } from 'react';
import { Clock, Globe, Mail, MapPin, Send } from 'lucide-react';
import { PageHeader } from '../../components/public/PageHeader';
import { InstagramIcon } from '../../components/icons/InstagramIcon';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { useI18n } from '../../i18n/I18nContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useSite } from '../../contexts/SiteContext';

function Channel({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-secondary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-outline">{label}</p>
        <div className="mt-1.5 text-[15px] leading-[1.6] text-ink">{children}</div>
      </div>
    </div>
  );
}

export function Contact() {
  const site = useSite();
  const { m } = useI18n();
  const t = m.contact;
  usePageMeta({ title: m.meta.contact, description: m.meta.contactDescription });
  const subjects = t.subjects;
  const [form, setForm] = useState({ name: '', company: '', city: '', subject: subjects[0], message: '' });

  const update = (field: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setForm((current) => ({ ...current, [field]: e.target.value }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const w = t.whatsapp;
    const lines = [w.greeting(form.name)];
    if (form.company) lines.push(`${w.company}: ${form.company}`);
    if (form.city) lines.push(`${w.city}: ${form.city}`);
    lines.push(`${w.subject}: ${form.subject}`, '', form.message);
    window.open(site.whatsappLink(lines.join('\n')), '_blank', 'noopener');
  };

  return (
    <div className="flex-1">
      <PageHeader eyebrow={t.eyebrow} title={t.title}>
        {t.text}
      </PageHeader>

      <section className="container-page grid items-start gap-6 py-8 sm:py-14 lg:grid-cols-12 lg:gap-10">
        {/* No celular os canais vêm primeiro: o WhatsApp é o caminho mais curto */}
        <div className="rounded-xl border border-line bg-surface-low p-6 sm:p-8 lg:order-2 lg:col-span-5">
          <h2 className="heading-3">{t.channels}</h2>
          <div className="mt-6 space-y-6">
            {site.email && (
              <Channel icon={<Mail className="h-4 w-4" />} label={m.footer.email}>
                <a href={`mailto:${site.email}`} className="break-all hover:text-primary">{site.email}</a>
              </Channel>
            )}
            {site.instagramUrl && (
              <Channel icon={<InstagramIcon className="h-4 w-4" />} label="Instagram">
                <a href={site.instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                  {site.instagramHandle}
                </a>
              </Channel>
            )}
            {site.businessHours && (
              <Channel icon={<Clock className="h-4 w-4" />} label={t.hours}>
                <p>{site.businessHours}</p>
              </Channel>
            )}
            {site.addressLines.length > 0 && (
              <Channel icon={<MapPin className="h-4 w-4" />} label={t.factory}>
                <p className="leading-relaxed">
                  {site.addressLines.map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </p>
              </Channel>
            )}
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <a
              href={site.quoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp w-full py-3.5"
            >
              <WhatsAppIcon className="h-5 w-5" />
              {t.talkWhatsApp} · {site.phoneDisplay}
            </a>
          </div>
          {t.international && (
            <div className="mt-6 flex gap-3.5 rounded-lg border border-line bg-white p-5">
              <Globe className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
              <div>
                <h3 className="text-sm font-semibold">{t.international.title}</h3>
                <p className="mt-1.5 text-xs leading-[1.65] text-ink-soft">{t.international.text}</p>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card p-6 sm:p-8 lg:order-1 lg:col-span-7">
          <h2 className="heading-3">{t.formTitle}</h2>
          <p className="mt-2 text-sm leading-[1.7] text-ink-soft">{t.formText}</p>

          <div className="mt-7 grid gap-5 sm:grid-cols-2 sm:gap-6">
            <div>
              <label htmlFor="name" className="field-label">{t.name}</label>
              <input id="name" type="text" required value={form.name} onChange={update('name')} className="field" autoComplete="name" placeholder={t.namePlaceholder} />
            </div>
            <div>
              <label htmlFor="company" className="field-label">
                {t.company} <span className="font-sans font-normal normal-case tracking-normal text-ink-soft">{m.common.optional}</span>
              </label>
              <input id="company" type="text" value={form.company} onChange={update('company')} className="field" autoComplete="organization" />
            </div>
            <div>
              <label htmlFor="city" className="field-label">
                {t.city} <span className="font-sans font-normal normal-case tracking-normal text-ink-soft">{m.common.optional}</span>
              </label>
              <input id="city" type="text" value={form.city} onChange={update('city')} className="field" autoComplete="address-level2" />
            </div>
            <div>
              <label htmlFor="subject" className="field-label">{t.subject}</label>
              <select id="subject" value={form.subject} onChange={update('subject')} className="field">
                {subjects.map((subject) => (
                  <option key={subject}>{subject}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="message" className="field-label">{t.message}</label>
              <textarea
                id="message"
                rows={5}
                required
                value={form.message}
                onChange={update('message')}
                placeholder={t.messagePlaceholder}
                className="field resize-y"
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary mt-6 w-full sm:w-auto sm:px-8">
            {m.common.sendWhatsApp}
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
