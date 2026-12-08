import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { ACCEPTED_IMAGES, imageFormData, imageRejection } from '../../utils/images';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { Photo } from '../Photo';

interface Props {
  /** Endereço atual (/uploads/...) ou vazio. */
  url: string;
  /** Configurações devolvidas pela API depois de trocar ou remover. */
  onChange: (settings: Record<string, string>) => void;
}

/**
 * Foto da página "Sobre nós". Envia na hora (não depende do botão Salvar dos
 * textos): a API reduz, converte para WebP e apaga a foto anterior.
 */
export function AboutImageField({ url, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rejection = imageRejection(file);
    if (rejection) return showToast(rejection, 'error');
    setBusy('upload');
    try {
      const { data } = await api.post<Record<string, string>>('/settings/about-image', await imageFormData(file));
      onChange(data);
      showToast('Foto da página "Sobre nós" atualizada.', 'success');
    } catch (error) {
      showToast(apiErrorMessage(error, 'Erro ao enviar a foto.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const remove = () =>
    confirm({
      title: 'Remover foto',
      message: 'A página "Sobre nós" volta a mostrar a logo no lugar da foto.',
      confirmText: 'Remover',
      onConfirm: async () => {
        setBusy('remove');
        try {
          const { data } = await api.delete<Record<string, string>>('/settings/about-image');
          onChange(data);
          showToast('Foto removida.', 'success');
        } catch (error) {
          showToast(apiErrorMessage(error, 'Erro ao remover a foto.'), 'error');
        } finally {
          setBusy(null);
        }
      },
    });

  return (
    <div>
      <p className="label-caps">Foto da página</p>
      <p className="mb-3 text-[13px] text-outline">
        Aparece ao lado do título. De preferência horizontal, com a fábrica, a bancada ou os moldes. Sem foto, o
        site mostra a logo.
      </p>
      <input ref={input} type="file" accept={ACCEPTED_IMAGES.join(',')} onChange={upload} className="sr-only" tabIndex={-1} aria-label="Escolher a foto da página Sobre nós" />
      <div className="relative aspect-[16/9] max-w-xl overflow-hidden rounded-xl border border-line bg-surface">
        {url ? (
          <Photo url={url} sizes="320px" alt="Foto atual da página Sobre nós" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-outline">
            <img src="/logo-192.webp" alt="" className="h-16 w-16 opacity-60" />
            Sem foto: o site mostra a logo.
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy !== null}
          className="btn btn-outline btn-plain min-h-11 px-4 py-2 disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" />
          {url ? 'Trocar foto' : 'Escolher foto'}
        </button>
        {url && (
          <button
            type="button"
            onClick={remove}
            disabled={busy !== null}
            className="btn btn-plain min-h-11 px-4 py-2 text-[#ba1a1a] hover:bg-[#ffdad6] disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            Remover
          </button>
        )}
      </div>
    </div>
  );
}
