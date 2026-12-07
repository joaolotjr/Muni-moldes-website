import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { ACCEPTED_IMAGES, imageFormData, imageRejection } from '../../utils/images';
import { useToast } from '../../contexts/ToastContext';
import { pathAfterSave } from '../../utils/translations';
import { clientTypeLabels, type Client, type ClientType } from '../../types';

const labelClass = 'label-caps';
/** Igual a TESTIMONIAL_MAX_LENGTH no backend. */
const TESTIMONIAL_MAX = 400;

const emptyForm = {
  name: '',
  type: 'client' as ClientType,
  city: '',
  link: '',
  testimonial: '',
  testimonial_author: '',
  testimonial_role: '',
  is_active: true,
};

export function ClientForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loadingClient, setLoadingClient] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  // Logo: o gravado, o escolhido agora (ainda não enviado) e o pedido de remoção.
  const [savedLogo, setSavedLogo] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  const update = (changes: Partial<typeof emptyForm>) => setForm((current) => ({ ...current, ...changes }));

  const logoPreview = useMemo(() => (logoFile ? URL.createObjectURL(logoFile) : null), [logoFile]);
  useEffect(() => () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);
  const shownLogo = logoPreview ?? (removeLogo || !savedLogo ? null : `${API_URL}${savedLogo}`);

  useEffect(() => {
    if (!id) return;
    api
      .get<Client>(`/clients/${id}`)
      .then(({ data }) => {
        setSavedLogo(data.logo_url);
        setForm({
          name: data.name,
          type: data.type,
          city: data.city ?? '',
          link: data.link ?? '',
          testimonial: data.testimonial ?? '',
          testimonial_author: data.testimonial_author ?? '',
          testimonial_role: data.testimonial_role ?? '',
          is_active: data.is_active,
        });
      })
      .catch(() => {
        showToast('Erro ao carregar o cadastro.', 'error');
        navigate('/admin/clientes');
      })
      .finally(() => setLoadingClient(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rejection = imageRejection(file);
    if (rejection) return showToast(rejection, 'error');
    setLogoFile(file);
    setRemoveLogo(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return showToast('Digite o nome.', 'error');
    const link = form.link.trim();
    if (link && !/^https?:\/\//i.test(link)) {
      return showToast('O link deve ser um endereço completo, começando com https://', 'error');
    }

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      type: form.type,
      city: form.city.trim() || null,
      link: link || null,
      testimonial: form.testimonial.trim() || null,
      testimonial_author: form.testimonial_author.trim() || null,
      testimonial_role: form.testimonial_role.trim() || null,
      is_active: form.is_active,
    };

    let clientId = id;
    try {
      if (clientId) {
        await api.put(`/clients/${clientId}`, payload);
      } else {
        const { data } = await api.post<Client>('/clients', payload);
        clientId = data.id;
      }
    } catch (error) {
      setSaving(false);
      return showToast(apiErrorMessage(error, 'Erro ao salvar o cadastro.'), 'error');
    }

    // Os dados já foram salvos; o logo vai em uma segunda chamada.
    try {
      if (logoFile) {
        await api.post(`/clients/${clientId}/logo`, await imageFormData(logoFile));
      } else if (removeLogo && savedLogo) {
        await api.delete(`/clients/${clientId}/logo`);
      }
      showToast(id ? 'Cadastro salvo!' : 'Cadastro criado!', 'success');
      navigate(await pathAfterSave('client', clientId!, '/admin/clientes'));
    } catch (error) {
      showToast(`O cadastro foi salvo, mas o logo não: ${apiErrorMessage(error, 'erro no envio.')}`, 'error');
      navigate(`/admin/clientes/${clientId}`, { replace: true });
    } finally {
      setSaving(false);
    }
  };

  if (loadingClient) {
    return <p className="py-20 text-center text-ink-soft">Carregando cadastro...</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-white">
      <header className="flex items-start justify-between gap-4 border-b border-line bg-surface-low px-5 py-5 sm:px-8 sm:py-6">
        <div>
          <p className="eyebrow">Conteúdo</p>
          <h1 className="heading-2 mt-1">{id ? 'Editar cadastro' : 'Novo cliente ou parceiro'}</h1>
          <p className="mt-2 text-sm leading-[1.65] text-ink-soft">
            Antes de publicar, tenha a autorização da empresa para usar o nome, o logo e o depoimento.
          </p>
        </div>
        <Link to="/admin/clientes" aria-label="Fechar" className="icon-btn text-ink-soft">
          <X className="h-5 w-5" />
        </Link>
      </header>

      <div className="flex flex-col gap-6 p-5 sm:p-8">
        <div className="grid gap-6 sm:grid-cols-[1fr_12rem]">
          <div>
            <label htmlFor="client-name" className={labelClass}>Nome da empresa</label>
            <input
              id="client-name"
              type="text"
              required
              maxLength={150}
              value={form.name}
              onChange={(e) => update({ name: e.target.value })}
              placeholder="Ex.: Doceria Bom Gosto"
              className="input bg-surface"
            />
          </div>
          <div>
            <label htmlFor="client-type" className={labelClass}>Tipo</label>
            <select
              id="client-type"
              value={form.type}
              onChange={(e) => update({ type: e.target.value as ClientType })}
              className="input cursor-pointer bg-surface"
            >
              {Object.entries(clientTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="client-city" className={labelClass}>Cidade e estado</label>
            <input
              id="client-city"
              type="text"
              maxLength={120}
              value={form.city}
              onChange={(e) => update({ city: e.target.value })}
              placeholder="Ex.: Belo Horizonte, MG"
              className="input bg-surface"
            />
          </div>
          <div>
            <label htmlFor="client-link" className={labelClass}>Site ou Instagram</label>
            <input
              id="client-link"
              type="url"
              inputMode="url"
              maxLength={300}
              value={form.link}
              onChange={(e) => update({ link: e.target.value })}
              placeholder="https://instagram.com/..."
              className="input bg-surface"
            />
          </div>
        </div>

        <div className="border-t border-line-soft pt-6">
          <p className={labelClass}>Logo</p>
          <p className="mb-4 ml-1 text-[13px] text-outline">
            De preferência em PNG com fundo transparente. A imagem é reduzida automaticamente.
          </p>
          <input ref={logoInput} type="file" accept={ACCEPTED_IMAGES.join(',')} onChange={handleLogo} className="sr-only" tabIndex={-1} aria-label="Escolher o logo" />
          {/* Fundo claro do site, para ver como o logo fica de verdade */}
          <div className="flex h-36 items-center justify-center rounded-xl border border-line bg-surface p-6">
            {shownLogo ? (
              <img src={shownLogo} alt="Pré-visualização do logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-outline">
                <ImagePlus className="h-8 w-8" strokeWidth={1.5} />
                Sem logo: o site mostra o nome da empresa.
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => logoInput.current?.click()} className="btn btn-outline btn-plain min-h-11 px-4 py-2">
              <ImagePlus className="h-4 w-4" />
              {shownLogo ? 'Trocar logo' : 'Escolher logo'}
            </button>
            {shownLogo && (
              <button
                type="button"
                onClick={() => (logoFile ? setLogoFile(null) : setRemoveLogo(true))}
                className="btn btn-plain min-h-11 px-4 py-2 text-[#ba1a1a] hover:bg-[#ffdad6]"
              >
                <Trash2 className="h-4 w-4" />
                {logoFile ? 'Desfazer' : 'Remover logo'}
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-line-soft pt-6">
          <label htmlFor="client-testimonial" className={labelClass}>Depoimento (opcional)</label>
          <textarea
            id="client-testimonial"
            rows={4}
            maxLength={TESTIMONIAL_MAX}
            value={form.testimonial}
            onChange={(e) => update({ testimonial: e.target.value })}
            placeholder="O que o cliente disse sobre os moldes, com as palavras dele."
            className="input resize-y bg-surface"
          />
          <p className="ml-1 mt-2 text-[13px] text-outline">
            {form.testimonial.length}/{TESTIMONIAL_MAX} caracteres. Use só o que a pessoa autorizou publicar.
          </p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="client-author" className={labelClass}>Quem disse</label>
              <input
                id="client-author"
                type="text"
                maxLength={150}
                value={form.testimonial_author}
                onChange={(e) => update({ testimonial_author: e.target.value })}
                placeholder="Ex.: Ana Souza"
                className="input bg-surface"
              />
            </div>
            <div>
              <label htmlFor="client-role" className={labelClass}>Cargo ou função</label>
              <input
                id="client-role"
                type="text"
                maxLength={150}
                value={form.testimonial_role}
                onChange={(e) => update({ testimonial_role: e.target.value })}
                placeholder="Ex.: Confeiteira e proprietária"
                className="input bg-surface"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-line-soft pt-6">
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
            <span>
              <span className="block font-medium">Mostrar no site</span>
              <span className="block text-sm text-ink-soft">Desligado, o cadastro fica guardado mas não aparece.</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={form.is_active}
              onChange={(e) => update({ is_active: e.target.checked })}
              className="peer sr-only"
            />
            <span className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-secondary peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary" />
          </label>
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-3 px-5 pb-6 sm:flex-row sm:items-center sm:justify-end sm:px-10 sm:pb-10">
        <Link to="/admin/clientes" className="btn btn-plain text-ink-soft hover:bg-surface-low hover:text-ink">
          Cancelar
        </Link>
        <button type="submit" disabled={saving} className="btn btn-primary btn-plain disabled:pointer-events-none disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {id ? 'Salvar cadastro' : 'Criar cadastro'}
        </button>
      </footer>
    </form>
  );
}
