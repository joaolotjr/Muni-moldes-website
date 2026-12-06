import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import type { Collection, Product } from '../../types';
import { countByCollectionId } from '../../utils/products';
import { Photo } from '../../components/Photo';

export function CollectionsList() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    Promise.all([api.get<Collection[]>('/collections'), api.get<Product[]>('/products')])
      .then(([collectionsRes, productsRes]) => {
        setCollections(collectionsRes.data);
        setProducts(productsRes.data);
      })
      .catch(() => showToast('Erro ao carregar as categorias.', 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const countByCollection = useMemo(() => countByCollectionId(products), [products]);
  const principalCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      if (product.collection) counts.set(product.collection.id, (counts.get(product.collection.id) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const [savingOrder, setSavingOrder] = useState(false);

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= collections.length) return;
    const previous = collections;
    const next = [...collections];
    [next[index], next[target]] = [next[target], next[index]];
    setCollections(next);
    setSavingOrder(true);
    try {
      await api.put('/collections/order', { ids: next.map((c) => c.id) });
    } catch (error) {
      setCollections(previous);
      showToast(apiErrorMessage(error, 'Erro ao salvar a ordem.'), 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDelete = (collection: Collection) => {
    const linked = countByCollection.get(collection.id) ?? 0;
    confirm({
      title: 'Excluir categoria',
      message:
        linked > 0
          ? `"${collection.name}" é categoria adicional de ${linked === 1 ? '1 produto' : `${linked} produtos`}. Ao excluir, ela sai desses produtos, que continuam nas outras categorias. Continuar?`
          : `Tem certeza que deseja excluir a categoria "${collection.name}"?`,
      confirmText: 'Excluir',
      onConfirm: async () => {
        try {
          await api.delete(`/collections/${collection.id}`);
          setCollections((current) => current.filter((item) => item.id !== collection.id));
          showToast('Categoria excluída.', 'success');
        } catch (error) {
          showToast(apiErrorMessage(error, 'Erro ao excluir a categoria.'), 'error');
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Catálogo</p>
          <h1 className="heading-2 mt-1.5">Gerenciamento de categorias</h1>
          <p className="mt-2 text-sm leading-[1.7] text-ink-soft sm:text-base">
            As categorias organizam os moldes; no site elas aparecem como linhas de produto.
          </p>
        </div>
        <Link to="/admin/colecoes/nova" className="btn btn-primary btn-plain w-full md:w-auto">
          <Plus className="h-4 w-4" />
          Nova categoria
        </Link>
      </header>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="hidden grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-line bg-surface-low px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-outline sm:grid">
          <div>Nome da categoria</div>
          <div className="text-right">Produtos</div>
          <div className="w-40 text-right">Ações</div>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-ink-soft">Carregando categorias...</p>
        ) : collections.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-serif text-lg font-semibold">Nenhuma categoria cadastrada ainda</p>
            <p className="mt-2.5 text-sm leading-[1.7] text-ink-soft">Crie a primeira em "Nova categoria".</p>
          </div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {collections.map((collection, index) => {
              const count = countByCollection.get(collection.id) ?? 0;
              const principalOf = principalCount.get(collection.id) ?? 0;
              const active = collection.is_active !== false;
              return (
                <li
                  key={collection.id}
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-low/75 sm:grid sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4 sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-soft bg-surface-low text-primary">
                      {collection.cover_url ? (
                        <Photo url={collection.cover_url} sizes="96px" className="h-full w-full object-cover" />
                      ) : (
                        <FolderTree className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <Link to={`/admin/colecoes/${collection.id}`} className="block truncate text-[15px] font-semibold leading-snug hover:text-primary">
                        {collection.name}
                      </Link>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-outline">
                        /{collection.slug}
                        {!active && <span className="ml-2 font-semibold text-primary">· Inativa</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:contents">
                    <span className={`status-chip border border-line bg-surface-low ${count === 0 ? 'text-outline/70' : 'text-ink-soft'}`}>
                      {count} {count === 1 ? 'item' : 'itens'}
                    </span>
                    <div className="flex justify-end gap-1 sm:w-40">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0 || savingOrder}
                        aria-label={`Subir ${collection.name}`}
                        title="Subir na ordem"
                        className="icon-btn"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === collections.length - 1 || savingOrder}
                        aria-label={`Descer ${collection.name}`}
                        title="Descer na ordem"
                        className="icon-btn"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <Link to={`/admin/colecoes/${collection.id}`} aria-label={`Editar ${collection.name}`} title="Editar" className="icon-btn">
                        <Pencil className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(collection)}
                        disabled={principalOf > 0}
                        aria-label={`Excluir ${collection.name}`}
                        title={
                          principalOf > 0
                            ? 'É a categoria principal de algum produto: troque a principal desses produtos antes'
                            : 'Excluir categoria'
                        }
                        className="icon-btn hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
