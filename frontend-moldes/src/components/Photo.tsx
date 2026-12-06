import type { ImgHTMLAttributes } from 'react';
import { photoSrcSet, photoUrl } from '../utils/photos';

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes'> & {
  /** Endereço guardado no banco, como `/uploads/<uuid>.webp`. */
  url: string;
  /**
   * Largura que a foto ocupa na tela, no formato do atributo `sizes`
   * (ex.: "(min-width: 1024px) 300px, 50vw"). Com ela o navegador escolhe a
   * menor versão que fica nítida, já contando a densidade da tela.
   */
  sizes: string;
};

/**
 * Foto enviada pelo painel, servida no tamanho certo para cada tela.
 * Carrega só quando chega perto da tela (`loading="lazy"`), a menos que se
 * passe `loading="eager"` para fotos do topo da página.
 */
export function Photo({ url, sizes, alt = '', loading = 'lazy', ...rest }: PhotoProps) {
  const srcSet = photoSrcSet(url);
  return (
    <img
      src={photoUrl(url)}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={loading}
      decoding="async"
      {...rest}
    />
  );
}
