import { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { api } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import type { AuditLog } from '../../types';

const areas: Record<string, string> = {
  products: 'Produtos',
  collections: 'Categorias',
  news: 'Notícias',
  settings: 'Configurações',
  users: 'Usuários',
  clients: 'Clientes e parceiros',
  translations: 'Traduções',
  'ai-tokens': 'Acesso por IA',
  auth: 'Acesso',
};

const things: Record<string, string> = {
  products: 'o produto',
  collections: 'a categoria',
  news: 'a notícia',
  users: 'o usuário',
  clients: 'o cadastro',
};

function describe(log: AuditLog): string {
  const thing = things[log.area] ?? 'um item';
  const name = log.target ? ` "${log.target}"` : '';
  if (log.area === 'ai-tokens') {
    return log.action === 'delete' ? `Revogou o acesso por IA${name}` : `Criou o acesso por IA${name}`;
  }
  switch (log.action) {
    case 'create':
      return `Criou ${thing}${name}`;
    case 'update':
      return log.area === 'settings' ? 'Alterou as configurações do site' : `Alterou ${thing}${name}`;
    case 'delete':
      return `Excluiu ${thing}${name}`;
    case 'image_add':
      if (log.area === 'settings') return 'Trocou a foto da página "Sobre nós"';
      if (log.area === 'news') return `Trocou a imagem da notícia${name}`;
      if (log.area === 'collections') return `Trocou a foto de capa da categoria${name}`;
      if (log.area === 'clients') return `Trocou o logo de${name}`;
      return `Adicionou uma foto ao produto${name}`;
    case 'image_remove':
      if (log.area === 'settings') return 'Removeu a foto da página "Sobre nós"';
      if (log.area === 'news') return `Removeu a imagem da notícia${name}`;
      if (log.area === 'collections') return `Removeu a foto de capa da categoria${name}`;
      if (log.area === 'clients') return `Removeu o logo de${name}`;
      return `Removeu uma foto do produto${name}`;
    case 'login':
      return 'Entrou no painel';
    case 'logout':
      return 'Saiu do painel';
    case 'login_failed':
      return 'Tentativa de login com senha ou e-mail errados';
    case 'reorder':
      return log.area === 'clients' ? 'Mudou a ordem dos clientes e parceiros' : 'Mudou a ordem das categorias';
    case 'password_change':
      return 'Trocou a própria senha';
    case 'login_2fa_failed':
      return 'Errou o código da verificação em duas etapas';
    case 'recovery_code_used':
      return 'Entrou com um código de recuperação';
    case 'two_factor_enabled':
      return 'Ativou a verificação em duas etapas';
    case 'two_factor_disabled':
      return 'Desativou a verificação em duas etapas';
    case 'recovery_codes_regenerated':
      return 'Gerou novos códigos de recuperação';
    case 'two_factor_reset':
      return `Resetou a verificação em duas etapas de${name}`;
    case 'review':
      return 'Revisou uma tradução para o inglês';
    case 'retranslate':
      return 'Pediu uma nova tradução automática';
    case 'backfill':
      return 'Conferiu todo o conteúdo para tradução';
    default:
      return `${log.action}${name}`;
  }
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

export function ActivityLog() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [area, setArea] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    api
      .get<AuditLog[]>('/audit-logs', { params: { limit: 300 } })
      .then(({ data }) => setLogs(data))
      .catch((error) => showToast(apiErrorMessage(error, 'Erro ao carregar as atividades.'), 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = useMemo(() => (area ? logs.filter((log) => log.area === area) : logs), [logs, area]);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Sistema</p>
          <h1 className="heading-2 mt-1.5">Registro de atividades</h1>
          <p className="mt-2 max-w-2xl text-sm leading-[1.7] text-ink-soft sm:text-base">
            Quem entrou no painel e o que foi criado, alterado ou excluído. Mostra as 300 ações mais recentes.
          </p>
        </div>
        <div className="w-full md:w-56">
          <label htmlFor="activity-area" className="label-caps">Área</label>
          <div className="relative">
            <select id="activity-area" value={area} onChange={(e) => setArea(e.target.value)} className="input h-11 appearance-none bg-white py-2 pr-10 text-sm">
              <option value="">Todas</option>
              {Object.entries(areas).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
          </div>
        </div>
      </header>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="hidden grid-cols-[175px_1fr_2fr_130px] items-center gap-4 border-b border-line bg-surface-low px-6 py-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-outline md:grid">
          <div>Quando</div>
          <div>Quem</div>
          <div>O que fez</div>
          <div>Endereço IP</div>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-ink-soft">Carregando atividades...</p>
        ) : visible.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-ink-soft">Nenhuma atividade registrada.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {visible.map((log) => {
              const failed = log.action === 'login_failed';
              return (
                <li
                  key={log.id}
                  className="grid gap-x-4 gap-y-1.5 px-4 py-4 transition-colors hover:bg-surface-low/60 sm:px-6 md:grid-cols-[175px_1fr_2fr_130px] md:items-center"
                >
                  <time dateTime={log.created_at} className="font-mono text-xs tabular-nums text-outline">
                    {dateFormat.format(new Date(log.created_at))}
                  </time>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{log.user_name ?? 'Não identificado'}</p>
                    {log.user_email && <p className="truncate font-mono text-[11px] text-ink-soft">{log.user_email}</p>}
                  </div>
                  <p className={`text-sm leading-relaxed ${failed ? 'font-semibold text-[#93000a]' : 'text-ink'}`}>
                    {describe(log)}
                    <span className="ml-2 font-mono text-[11px] text-outline">· {areas[log.area] ?? log.area}</span>
                    {log.via && (
                      <span className="ml-2 status-chip bg-secondary-soft text-secondary-dark">
                        {log.via}
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-outline">{log.ip ?? ''}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
