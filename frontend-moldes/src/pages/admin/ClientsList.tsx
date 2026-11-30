import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Handshake, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { clientTypeLabels, type Client, type ClientType } from '../../types';

export function ClientsList() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'' | ClientType>('');
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    api
      .get<Client[]>('/clients')
      .then(({ data }) => setClients(data))
      .catch((error) => showToast(apiErrorMessage(error, 'Erro ao carregar os cadastros.'), 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(
    () => (typeFilter ? clients.filter((client) => client.type === typeFilter) : clients),
    [clients, typeFilter],
  );

  // A ordem vale para a lista inteira; com filtro ativo, as setas ficam desligadas.
  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (typeFilter || target < 0 || target >= clients.length) return;
    const previous = clients;
    const next = [...clients];
    [next[index], next[target]] = [next[target], next[index]];
    setClients(next);
    setSavingOrder(true);
    try {
      await api.put('/clients/order', { ids: next.map((client) => client.id) });
    } catch (error) {
      setClients(previous);
      showToast(apiErrorMessage(error, 'Erro ao salvar a ordem.'), 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDelete = (client: Client) => {
    confirm({
      title: 'Excluir cadastro',
      message: `Tem certeza que deseja excluir "${client.name}"? Ele sai do site na hora.`,
      confirmText: 'Excluir',
      onConfirm: async () => {
        try {
          await api.delete(`/clients/${client.id}`);
          setClients((current) => current.filter((item) => item.id !== client.id));
          showToast('Cadastro excluído.', 'success');
        } catch (error) {
          showToast(apiErrorMessage(error, 'Erro ao excluir o cadastro.'), 'error');
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 md:gap-10">
      <header className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="heading-2">Clientes e parceiros</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Aparecem no site na ordem abaixo. Cadastre só quem autorizou o uso do nome, do logo e do depoimento.
          </p>
        </div>
        <Link to="/admin/clientes/novo" className="btn btn-primary btn-plain w-full md:w-auto">
          <Plus className="h-5 w-5" />
          Novo cadastro
        </Link>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
        {([['', 'Todos'], ['client', 'Clientes'], ['partner', 'Parceiros']] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTypeFilter(value)}
            aria-pressed={typeFilter === value}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
              typeFilter === value ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-primary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-soft">
        {loading ? (
          <p className="px-6 py-10 text-center text-ink-soft">Carregando cadastros...</p>
        ) : visible.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-serif text-lg font-semibold">
              {clients.length === 0 ? 'Nenhum cliente ou parceiro cadastrado ainda' : 'Nenhum cadastro deste tipo'}
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              Enquanto não houver cadastro ativo, a seção não aparece no site.
            </p>
          </div>
        ) : (
          <ul>
            {visible.map((client) => {
              const index = clients.findIndex((item) => item.id === client.id);
              return (
                <li
                  key={client.id}
                  className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-surface-mid sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-soft bg-surface p-1.5">
                      {client.logo_url ? (
                        <img src={`${API_URL}${client.logo_url}`} alt="" className="max-h-full max-w-full object-contain" />
                      ) : (
                        <Handshake className="h-5 w-5 text-outline" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <Link to={`/admin/clientes/${client.id}`} className="block truncate font-medium hover:text-primary">
                        {client.name}
                      </Link>
                      <p className="truncate text-sm text-ink-soft">
                        {clientTypeLabels[client.type]}
                        {client.city && ` · ${client.city}`}
                        {client.testimonial && ' · com depoimento'}
                        {!client.is_active && <span className="ml-1 font-semibold text-outline">· Inativo</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={Boolean(typeFilter) || index === 0 || savingOrder}
                      aria-label={`Subir ${client.name}`}
                      title={typeFilter ? 'Tire o filtro para mudar a ordem' : 'Subir na ordem'}
                      className="icon-btn"
                    >
                      <ArrowUp className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={Boolean(typeFilter) || index === clients.length - 1 || savingOrder}
                      aria-label={`Descer ${client.name}`}
                      title={typeFilter ? 'Tire o filtro para mudar a ordem' : 'Descer na ordem'}
                      className="icon-btn"
                    >
                      <ArrowDown className="h-5 w-5" />
                    </button>
                    <Link to={`/admin/clientes/${client.id}`} aria-label={`Editar ${client.name}`} title="Editar" className="icon-btn">
                      <Pencil className="h-5 w-5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(client)}
                      aria-label={`Excluir ${client.name}`}
                      title="Excluir"
                      className="icon-btn hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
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
