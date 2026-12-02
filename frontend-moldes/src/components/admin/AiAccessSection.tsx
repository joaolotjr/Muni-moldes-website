import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Check, Copy, Loader2, Plus } from 'lucide-react';
import { api, API_URL } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useSessionUser } from '../../services/session';
import { permissionLabel, type Permission } from '../../config/permissions';
import type { AiToken } from '../../types';

/** Áreas que a IA pode usar (igual a AI_PERMISSIONS no backend). "Usuários" nunca. */
const AI_AREAS: Permission[] = ['products', 'collections', 'news', 'settings', 'clients'];
const VALIDITY = [30, 60, 90];
const MCP_URL = `${API_URL}/mcp`;

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
const dateTimeFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const statusLabel: Record<AiToken['status'], { text: string; className: string }> = {
  active: { text: 'Ativo', className: 'bg-secondary-soft text-secondary-dark' },
  expired: { text: 'Vencido', className: 'border border-line bg-surface text-outline' },
  revoked: { text: 'Revogado', className: 'border border-line bg-surface text-outline' },
};

/** Bloco de texto com botão de copiar (token e comandos de configuração). */
function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold tracking-[0.05em] text-ink-soft">{label}</p>
        <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-primary">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-surface-low px-3 py-2 font-mono text-[13px] leading-relaxed">{text}</pre>
    </div>
  );
}

/**
 * Minha conta > Acesso por IA: tokens pessoais para conectar assistentes
 * (Claude Code, Gemini CLI...) ao servidor MCP do painel. Ver docs/MCP.md.
 */
export function AiAccessSection() {
  const user = useSessionUser();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const available = AI_AREAS.filter((area) => user?.permissions.includes(area));

  const [tokens, setTokens] = useState<AiToken[]>([]);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<AiToken | null>(null);
  const [name, setName] = useState('');
  const [areas, setAreas] = useState<Permission[]>([]);
  const [days, setDays] = useState(30);

  const load = () =>
    api
      .get<AiToken[]>('/ai-tokens')
      .then(({ data }) => setTokens(data))
      .catch(() => setTokens([]));

  useEffect(() => {
    void load();
  }, []);

  const startCreating = () => {
    setName('');
    setAreas(available);
    setDays(30);
    setCreating(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (areas.length === 0) return showToast('Escolha pelo menos uma área.', 'error');
    setSaving(true);
    try {
      const { data } = await api.post<AiToken>('/ai-tokens', { name: name.trim(), permissions: areas, days });
      setCreated(data);
      setCreating(false);
      void load();
    } catch (error) {
      showToast(apiErrorMessage(error, 'Erro ao criar o acesso.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const revoke = (token: AiToken) =>
    confirm({
      title: 'Revogar acesso',
      message: `O assistente que usa "${token.name}" perde o acesso na hora. Não dá para desfazer: para voltar, crie um acesso novo.`,
      confirmText: 'Revogar',
      onConfirm: async () => {
        try {
          await api.delete(`/ai-tokens/${token.id}`);
          showToast('Acesso revogado.', 'success');
          void load();
        } catch (error) {
          showToast(apiErrorMessage(error, 'Erro ao revogar.'), 'error');
        }
      },
    });

  return (
    <section className="panel flex flex-col gap-5" aria-labelledby="ai-access-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ai-access-title" className="heading-3">Acesso por IA</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Conecte um assistente de IA (Claude Code, Gemini CLI e outros compatíveis com MCP) ao painel. Ele
            age em seu nome, só nas áreas que você escolher, e nunca mexe em usuários.
          </p>
        </div>
        {!creating && !created && available.length > 0 && (
          <button type="button" onClick={startCreating} className="btn btn-primary btn-plain min-h-11 px-4 py-2">
            <Plus className="h-4 w-4" />
            Novo acesso
          </button>
        )}
      </div>

      {available.length === 0 && (
        <p className="rounded-lg bg-surface-low px-4 py-3 text-sm text-ink-soft">
          Seu usuário não tem nenhuma área de conteúdo liberada, então não há o que liberar para a IA.
        </p>
      )}

      {created?.token && (
        <div className="flex flex-col gap-4 rounded-xl border border-secondary/40 bg-secondary-soft/20 p-4 sm:p-5">
          <p className="font-semibold">Acesso "{created.name}" criado</p>
          <p className="text-sm text-ink-soft">
            Copie o token agora: <strong>ele não aparece de novo</strong>. Trate como uma senha e não envie em
            conversas ou e-mails.
          </p>
          <CopyBlock label="Token" text={created.token} />
          <CopyBlock label="Endereço do servidor MCP" text={MCP_URL} />
          <CopyBlock
            label="Claude Code (cole no terminal)"
            text={`claude mcp add --transport http muni-moldes ${MCP_URL} --header "Authorization: Bearer ${created.token}"`}
          />
          <CopyBlock
            label="Gemini CLI (~/.gemini/settings.json)"
            text={JSON.stringify(
              { mcpServers: { 'muni-moldes': { httpUrl: MCP_URL, headers: { Authorization: `Bearer ${created.token}` } } } },
              null,
              2,
            )}
          />
          <button type="button" onClick={() => setCreated(null)} className="btn btn-outline btn-plain self-start">
            Já copiei, fechar
          </button>
        </div>
      )}

      {creating && (
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl border border-line bg-surface-low p-4 sm:p-5">
          <div>
            <label htmlFor="ai-name" className="mb-2 ml-1 block text-[13px] font-semibold tracking-[0.05em] text-ink-soft">
              Nome do acesso
            </label>
            <input
              id="ai-name"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Claude Code no notebook"
              className="input bg-white"
            />
          </div>
          <fieldset>
            <legend className="mb-2 ml-1 text-[13px] font-semibold tracking-[0.05em] text-ink-soft">Áreas liberadas</legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {available.map((area) => (
                <label key={area} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={areas.includes(area)}
                    onChange={(e) =>
                      setAreas((current) => (e.target.checked ? [...current, area] : current.filter((a) => a !== area)))
                    }
                    className="h-5 w-5 accent-primary"
                  />
                  {permissionLabel(area)}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="ai-days" className="mb-2 ml-1 block text-[13px] font-semibold tracking-[0.05em] text-ink-soft">
              Validade
            </label>
            <select id="ai-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="input w-auto cursor-pointer bg-white">
              {VALIDITY.map((value) => (
                <option key={value} value={value}>{value} dias</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCreating(false)} className="btn btn-plain text-ink-soft hover:bg-white">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-plain disabled:pointer-events-none disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Criar acesso
            </button>
          </div>
        </form>
      )}

      {tokens.length > 0 && (
        <ul className="divide-y divide-line-soft rounded-xl border border-line">
          {tokens.map((token) => (
            <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <Bot className="mt-0.5 h-5 w-5 shrink-0 text-outline" />
                <div className="min-w-0">
                  <p className="font-medium">
                    {token.name}{' '}
                    <span className={`status-chip ml-1 align-middle ${statusLabel[token.status].className}`}>
                      {statusLabel[token.status].text}
                    </span>
                  </p>
                  <p className="text-sm text-ink-soft">
                    <span className="font-mono">{token.prefix}…</span> · {token.permissions.map(permissionLabel).join(', ')}
                  </p>
                  <p className="text-[13px] text-outline">
                    {token.status === 'revoked' && token.revoked_at
                      ? `Revogado em ${dateFormat.format(new Date(token.revoked_at))}`
                      : `${token.status === 'active' ? 'Vence em' : 'Venceu em'} ${dateFormat.format(new Date(token.expires_at))}`}
                    {' · '}
                    {token.last_used_at ? `último uso ${dateTimeFormat.format(new Date(token.last_used_at))}` : 'nunca usado'}
                  </p>
                </div>
              </div>
              {token.status === 'active' && (
                <button
                  type="button"
                  onClick={() => revoke(token)}
                  className="btn btn-plain min-h-11 px-4 py-2 text-[#ba1a1a] hover:bg-[#ffdad6]"
                >
                  Revogar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="text-[13px] text-outline">
        Como conectar e o que a IA consegue fazer: guia docs/MCP.md do projeto.
      </p>
    </section>
  );
}
