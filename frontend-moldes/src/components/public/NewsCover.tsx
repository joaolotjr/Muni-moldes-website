import { Newspaper } from 'lucide-react';
import { Photo } from '../Photo';

/** Imagem de destaque da notícia, com um fundo neutro quando não há imagem. */
export function NewsCover({
  url,
  alt = '',
  className = '',
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
}: {
  url: string | null;
  alt?: string;
  className?: string;
  /** Largura que a imagem ocupa na tela (atributo `sizes`). */
  sizes?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-surface-mid ${className}`}>
      {url ? (
        <Photo
          url={url}
          sizes={sizes}
          alt={alt}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-outline/40">
          <Newspaper className="h-10 w-10" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}
