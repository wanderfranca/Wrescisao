import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'wouter';
import { useAuth, useClerk, useUser } from '@clerk/react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
  UserRoundX,
  UsersRound,
  X,
} from 'lucide-react';

type MasterUser = {
  id: string | number;
  clerkUserId?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  cpf?: string | null;
  isBlocked?: boolean | null;
  deletedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

type Employment = {
  id: string | number;
  profileId: string | number;
  companyName?: string | null;
  admission?: string | null;
  currentFgtsBalance?: number | string | null;
  hasFgtsLoan?: boolean | null;
  fgtsBlockedAmount?: number | string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

type Simulation = {
  id: string | number;
  profileId: string | number;
  employmentId?: string | number | null;
  data?: unknown;
  result?: unknown;
  createdAt?: string | null;
};

type MasterPayload = {
  users?: MasterUser[];
  employments?: Employment[];
  simulations?: Simulation[];
};

type ApiKeySummary = { id: string; profileId: string; name: string; keyPrefix: string; dailyLimit: number | null; revokedAt?: string | null; createdAt?: string; lastUsedAt?: string | null };
type ApiSettingsPayload = { settings: { dailyLimit: number; timezone: string }; keys: ApiKeySummary[] };

type UserDraft = {
  name: string;
  email: string;
  phone: string;
  cpf: string;
};

type Filter = 'all' | 'active' | 'blocked' | 'deleted';
type ActionType = 'change_email' | 'change_password' | 'send_reset';

const emptyDraft: UserDraft = { name: '', email: '', phone: '', cpf: '' };

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
    },
  });
  const text = await response.text();
  let payload: T | { error?: string; message?: string } = {} as T;
  try {
    payload = text ? JSON.parse(text) : ({} as T);
  } catch {
    payload = { message: text } as { message: string };
  }
  if (!response.ok) {
    const errorPayload = payload as { error?: string; message?: string };
    throw new Error(errorPayload.error || errorPayload.message || 'Não foi possível concluir a operação.');
  }
  return payload as T;
}

function displayName(user: Pick<MasterUser, 'name' | 'email'>) {
  return user.name?.trim() || user.email?.split('@')[0] || 'Usuário sem nome';
}

function initials(user: Pick<MasterUser, 'name' | 'email'>) {
  const source = displayName(user).split(/\s+/).filter(Boolean);
  return source.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'WR';
}

function formatDate(value?: string | null, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date).replace('.', '');
}

function formatCurrency(value?: number | string | null) {
  const number = Number(value || 0);
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(number) ? number : 0);
}

function hasValue(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function ApiAccessPanel({ users }: { users: MasterUser[] }) {
  const [payload, setPayload] = useState<ApiSettingsPayload | null>(null);
  const [limit, setLimit] = useState('30');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [profileId, setProfileId] = useState('');
  const [keyName, setKeyName] = useState('Integração IA');
  const [secret, setSecret] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await apiRequest<ApiSettingsPayload>('/api/master/api-settings');
      setPayload(next);
      setLimit(String(next.settings.dailyLimit));
      setTimezone(next.settings.timezone);
      if (!profileId && users[0]) setProfileId(String(users[0].id));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Não foi possível carregar a configuração da API.');
    }
  }, [profileId, users]);

  useEffect(() => { void load(); }, [load]);

  const saveSettings = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/master/api-settings', { method: 'PATCH', body: JSON.stringify({ dailyLimit: Number(limit), timezone }) });
      setStatus('Limite diário atualizado.');
      await load();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Não foi possível salvar o limite.');
    } finally { setBusy(false); }
  };

  const createKey = async () => {
    if (!profileId) return setStatus('Selecione um perfil para vincular a chave.');
    setBusy(true);
    try {
      const result = await apiRequest<{ secret: string; warning: string }>('/api/master/api-keys', { method: 'POST', body: JSON.stringify({ profileId, name: keyName }) });
      setSecret(result.secret);
      setStatus(result.warning);
      await load();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Não foi possível criar a chave.');
    } finally { setBusy(false); }
  };

  const revoke = async (id: string) => {
    setBusy(true);
    try { await apiRequest(`/api/master/api-keys/${id}`, { method: 'DELETE' }); setStatus('Chave revogada.'); await load(); }
    catch (error) { setStatus(error instanceof Error ? error.message : 'Não foi possível revogar a chave.'); }
    finally { setBusy(false); }
  };

  return <section className="mb-6 rounded-2xl border border-primary/25 bg-card/65 p-5 shadow-md sm:p-6" data-testid="panel-master-api">
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">integração / IA</p><h2 className="mt-2 font-serif text-2xl font-bold text-foreground">API de consultas pessoais</h2><p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">Cada chave só pode consultar os dados do perfil ao qual foi vinculada. O limite abaixo vale por chave, por dia, no fuso escolhido.</p></div><span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">docs/ai-api.md · OpenAPI</span></div>
    <div className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_auto]"><label className="block"><span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Consultas diárias padrão</span><input type="number" min="1" max="100000" value={limit} onChange={(event) => setLimit(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground" /></label><label className="block"><span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Fuso horário</span><input value={timezone} onChange={(event) => setTimezone(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground" /></label><button onClick={() => void saveSettings()} disabled={busy} className="mt-auto h-10 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-50">Salvar limite</button></div>
    <div className="mt-6 border-t border-border pt-5"><div className="flex flex-col gap-3 md:flex-row md:items-end"><label className="block flex-1"><span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Perfil da chave</span><select value={profileId} onChange={(event) => setProfileId(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground"><option value="">Selecione um perfil</option>{users.filter((item) => !item.deletedAt).map((item) => <option key={String(item.id)} value={String(item.id)}>{displayName(item)} · {item.email}</option>)}</select></label><label className="block flex-1"><span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Nome da integração</span><input value={keyName} onChange={(event) => setKeyName(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground" /></label><button onClick={() => void createKey()} disabled={busy || !profileId} className="h-10 rounded-lg border border-primary/50 px-4 text-xs font-bold text-primary disabled:opacity-50">Criar chave</button></div></div>
    {secret && <div className="mt-4 rounded-xl border border-chart-3/30 bg-chart-3/10 p-4"><p className="text-xs font-semibold text-chart-3">Copie esta chave agora; ela não será exibida novamente.</p><div className="mt-2 flex gap-2"><code className="min-w-0 flex-1 break-all rounded-lg bg-background/70 p-2 text-[11px] text-foreground">{secret}</code><button onClick={() => void navigator.clipboard?.writeText(secret)} className="shrink-0 rounded-lg border border-chart-3/40 px-3 text-xs font-bold text-chart-3">Copiar</button></div></div>}
    {status && <p className="mt-4 text-xs text-primary" role="status">{status}</p>}
    <div className="mt-5 space-y-2">{(payload?.keys || []).map((key) => <div key={key.id} className="flex flex-col gap-2 rounded-xl border border-border bg-background/25 p-3 sm:flex-row sm:items-center"><span className="min-w-0 flex-1"><strong className="block text-xs text-foreground">{key.name}</strong><span className="text-[11px] text-muted-foreground">{key.keyPrefix}... · {key.revokedAt ? 'revogada' : `último uso: ${formatDate(key.lastUsedAt, true)}`}</span></span><button onClick={() => void revoke(key.id)} disabled={busy || Boolean(key.revokedAt)} className="self-start rounded-lg border border-destructive/30 px-3 py-1.5 text-[10px] font-bold text-destructive disabled:opacity-40 sm:self-auto">Revogar</button></div>)}</div>
  </section>;
}

function simulationLabel(simulation: Simulation) {
  const result = hasValue(simulation.result) ? simulation.result : {};
  const data = hasValue(simulation.data) ? simulation.data : {};
  const label = result.total ?? result.grossTotal ?? result.valorLiquido ?? data.reason ?? data.motivo;
  if (typeof label === 'number') return formatCurrency(label);
  if (typeof label === 'string' && label.length < 42) return label;
  return 'Simulação de rescisão';
}

function SkeletonPanel() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(280px,0.84fr)_minmax(0,1.56fr)]" data-testid="loading-master">
      <div className="rounded-2xl border border-border bg-card/70 p-4">
        <div className="mb-5 h-10 animate-pulse rounded-xl bg-muted" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-muted/70" />)}
        </div>
      </div>
      <div className="rounded-2xl border border-border bg-card/70 p-6">
        <div className="h-8 w-2/5 animate-pulse rounded bg-muted" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-muted/70" />)}
        </div>
      </div>
    </div>
  );
}

export default function Master() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [payload, setPayload] = useState<MasterPayload>({ users: [], employments: [], simulations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionDialog, setActionDialog] = useState<ActionType | null>(null);
  const [actionEmail, setActionEmail] = useState('');
  const [actionPassword, setActionPassword] = useState('');

  const role = user?.publicMetadata?.role;
  const isMaster = role === 'master';
  const users = payload.users || [];
  const employments = payload.employments || [];
  const simulations = payload.simulations || [];
  const selectedUser = users.find((item) => String(item.id) === selectedId) || null;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await apiRequest<MasterPayload>('/api/master/users');
      setPayload({
        users: next.users || [],
        employments: next.employments || [],
        simulations: next.simulations || [],
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar os dados.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSignedIn && isMaster) void loadData();
  }, [isSignedIn, isMaster, loadData]);

  useEffect(() => {
    if (selectedId && users.some((item) => String(item.id) === selectedId)) return;
    const firstVisible = users.find((item) => !item.deletedAt) || users[0];
    setSelectedId(firstVisible ? String(firstVisible.id) : null);
  }, [selectedId, users]);

  useEffect(() => {
    if (!selectedUser) {
      setDraft(emptyDraft);
      setEditing(false);
      return;
    }
    setDraft({
      name: selectedUser.name || '',
      email: selectedUser.email || '',
      phone: selectedUser.phone || '',
      cpf: selectedUser.cpf || '',
    });
    setActionEmail(selectedUser.email || '');
    setEditing(false);
  }, [selectedUser]);

  const filteredUsers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    return users.filter((item) => {
      const matchesFilter = filter === 'all'
        || (filter === 'deleted' && Boolean(item.deletedAt))
        || (filter === 'blocked' && Boolean(item.isBlocked) && !item.deletedAt)
        || (filter === 'active' && !item.isBlocked && !item.deletedAt);
      if (!matchesFilter) return false;
      if (!normalized) return true;
      return [item.name, item.email, item.cpf, item.phone, item.clerkUserId]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('pt-BR')
        .includes(normalized);
    });
  }, [filter, query, users]);

  const selectedEmployments = selectedUser
    ? employments.filter((item) => String(item.profileId) === String(selectedUser.id))
    : [];
  const selectedSimulations = selectedUser
    ? simulations.filter((item) => String(item.profileId) === String(selectedUser.id))
    : [];

  const activeCount = users.filter((item) => !item.deletedAt && !item.isBlocked).length;
  const blockedCount = users.filter((item) => !item.deletedAt && item.isBlocked).length;
  const deletedCount = users.filter((item) => item.deletedAt).length;

  const patchUserInState = (id: string | number, updates: Partial<MasterUser>) => {
    setPayload((current) => ({
      ...current,
      users: (current.users || []).map((item) => String(item.id) === String(id) ? { ...item, ...updates } : item),
    }));
  };

  const saveUser = async () => {
    if (!selectedUser) return;
    if (!draft.name.trim() || !draft.email.trim()) {
      setNotice({ type: 'error', text: 'Nome e e-mail são obrigatórios.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const response = await apiRequest<{ user?: MasterUser }>(`/api/master/users/${selectedUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      patchUserInState(selectedUser.id, response.user || draft);
      setEditing(false);
      setNotice({ type: 'success', text: 'Perfil atualizado com segurança.' });
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError instanceof Error ? requestError.message : 'Não foi possível salvar o perfil.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleBlock = async (target: MasterUser) => {
    const actionId = `block-${target.id}`;
    setBusyAction(actionId);
    setNotice(null);
    try {
      const response = await apiRequest<{ user?: MasterUser }>(`/api/master/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isBlocked: !target.isBlocked }),
      });
      patchUserInState(target.id, response.user || { isBlocked: !target.isBlocked });
      setNotice({ type: 'success', text: target.isBlocked ? 'Acesso liberado.' : 'Acesso bloqueado.' });
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError instanceof Error ? requestError.message : 'Não foi possível alterar o acesso.' });
    } finally {
      setBusyAction(null);
    }
  };

  const deleteUser = async () => {
    if (!selectedUser) return;
    setBusyAction(`delete-${selectedUser.id}`);
    setNotice(null);
    try {
      await apiRequest(`/api/master/users/${selectedUser.id}`, { method: 'DELETE' });
      patchUserInState(selectedUser.id, { deletedAt: new Date().toISOString() });
      setConfirmDelete(false);
      setNotice({ type: 'success', text: 'Usuário removido da operação. O registro foi preservado.' });
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError instanceof Error ? requestError.message : 'Não foi possível remover o usuário.' });
    } finally {
      setBusyAction(null);
    }
  };

  const runAction = async () => {
    if (!selectedUser || !actionDialog) return;
    if (actionDialog === 'change_email' && !actionEmail.trim()) {
      setNotice({ type: 'error', text: 'Informe o novo e-mail.' });
      return;
    }
    const action = actionDialog;
    setBusyAction(`action-${action}`);
    setNotice(null);
    try {
      const response = await apiRequest<{ message?: string; user?: MasterUser }>(`/api/master/users/${selectedUser.id}/actions`, {
        method: 'POST',
        body: JSON.stringify(action === 'change_email' ? { action, email: actionEmail.trim() } : action === 'change_password' ? { action, password: actionPassword } : { action }),
      });
      if (response.user) setPayload((current) => ({ ...current, users: (current.users || []).map((item) => String(item.id) === String(selectedUser.id) ? { ...item, ...response.user } : item) }));
      if (action === 'change_email') patchUserInState(selectedUser.id, { email: actionEmail.trim() });
      setActionDialog(null);
      setActionPassword('');
      setNotice({ type: 'success', text: response.message || actionSuccessMessage(action) });
    } catch (requestError) {
      setNotice({ type: 'error', text: requestError instanceof Error ? requestError.message : 'A ação não pôde ser concluída.' });
    } finally {
      setBusyAction(null);
    }
  };

  if (!isLoaded) {
    return <div className="instrument-shell flex min-h-[100dvh] items-center justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando" /></div>;
  }

  if (!isSignedIn) {
    return (
      <div className="instrument-shell grain flex min-h-[100dvh] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
          <ShieldCheck className="mx-auto h-9 w-9 text-primary" />
          <h1 className="mt-5 font-serif text-2xl font-bold text-foreground">Área restrita</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Entre com uma conta autorizada para acessar a operação do W Rescisão.</p>
          <Link href="/sign-in" className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground" data-testid="link-master-sign-in">Entrar</Link>
        </div>
      </div>
    );
  }

  if (!isMaster) {
    return (
      <div className="instrument-shell grain flex min-h-[100dvh] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-destructive/30 bg-card p-8 text-center shadow-lg">
          <Ban className="mx-auto h-9 w-9 text-destructive" />
          <h1 className="mt-5 font-serif text-2xl font-bold text-foreground">Acesso não autorizado</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Esta área é exclusiva para a equipe master. Se você acredita que isso é um engano, fale com um administrador.</p>
          <div className="mt-6 flex items-center justify-center gap-4">
            <Link href="/" className="text-sm text-primary hover:underline" data-testid="link-master-home">Voltar ao início</Link>
            <button onClick={() => signOut({ redirectUrl: '/' })} className="text-sm text-muted-foreground hover:text-foreground" data-testid="button-master-sign-out-denied">Sair</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="instrument-shell grain min-h-[100dvh]">
      <header className="border-b border-border/80 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground" data-testid="link-master-back">
            <ArrowLeft className="h-4 w-4" /> Voltar ao produto
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-foreground">{user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Operador master'}</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-primary">sessão protegida</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-xs font-bold text-primary" data-testid="avatar-master">{initials({ name: user?.fullName, email: user?.primaryEmailAddress?.emailAddress })}</div>
            <button onClick={() => signOut({ redirectUrl: '/' })} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground" data-testid="button-master-sign-out">
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] px-5 pb-16 pt-7 sm:px-8 lg:pt-9">
        <div className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-primary">operação / master</p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Pessoas e históricos</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Uma visão segura dos perfis persistidos, vínculos e simulações que sustentam o W Rescisão.</p>
          </div>
          <button onClick={() => void loadData()} disabled={loading} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-border bg-card/60 px-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60 lg:self-auto" data-testid="button-refresh-master">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar dados
          </button>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Pessoas no cadastro" value={users.length} icon={<UsersRound className="h-4 w-4" />} accent="text-primary" testId="stat-total-users" />
          <StatCard label="Acesso ativo" value={activeCount} icon={<UserRoundCheck className="h-4 w-4" />} accent="text-chart-3" testId="stat-active-users" />
          <StatCard label="Em observação" value={blockedCount} icon={<UserRoundX className="h-4 w-4" />} accent="text-accent" testId="stat-blocked-users" />
          <StatCard label="Removidos" value={deletedCount} icon={<Trash2 className="h-4 w-4" />} accent="text-muted-foreground" testId="stat-deleted-users" />
        </div>
        <ApiAccessPanel users={users} />

        {notice && (
          <div className={`mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${notice.type === 'success' ? 'border-chart-3/30 bg-chart-3/10 text-chart-3' : 'border-destructive/30 bg-destructive/10 text-destructive'}`} role="status" data-testid="status-master-operation">
            {notice.type === 'success' ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1">{notice.text}</span>
            <button onClick={() => setNotice(null)} aria-label="Fechar aviso" className="opacity-70 hover:opacity-100" data-testid="button-dismiss-master-notice"><X className="h-4 w-4" /></button>
          </div>
        )}

        {loading ? <SkeletonPanel /> : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-card/70 p-10 text-center" data-testid="state-master-error">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
            <h2 className="mt-4 font-semibold text-foreground">Os dados não chegaram</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{error}</p>
            <button onClick={() => void loadData()} className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground" data-testid="button-retry-master"><RefreshCw className="h-3.5 w-3.5" /> Tentar novamente</button>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/40 p-14 text-center" data-testid="state-master-empty">
            <UsersRound className="mx-auto h-9 w-9 text-muted-foreground" />
            <h2 className="mt-4 font-serif text-xl font-bold text-foreground">Nenhuma pessoa persistida</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Quando os primeiros perfis forem criados, eles aparecerão aqui para acompanhamento operacional.</p>
          </div>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.58fr)]">
            <section className="overflow-hidden rounded-2xl border border-border bg-card/65 shadow-md" aria-label="Lista de pessoas">
              <div className="border-b border-border p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Buscar por nome, e-mail, CPF..." className="h-10 w-full rounded-xl border border-input bg-background/65 pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15" data-testid="input-search-master-users" />
                </div>
                <div className="mt-3 flex items-center gap-1 overflow-x-auto pb-0.5">
                  {([
                    ['all', `Todos ${users.length}`],
                    ['active', `Ativos ${activeCount}`],
                    ['blocked', `Bloqueados ${blockedCount}`],
                    ['deleted', `Removidos ${deletedCount}`],
                  ] as [Filter, string][]).map(([value, label]) => (
                    <button key={value} onClick={() => setFilter(value)} className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${filter === value ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`} data-testid={`button-filter-${value}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="max-h-[620px] overflow-y-auto p-2">
                {filteredUsers.length === 0 ? (
                  <div className="px-5 py-12 text-center" data-testid="state-master-filter-empty">
                    <Search className="mx-auto h-6 w-6 text-muted-foreground" />
                    <p className="mt-3 text-sm font-semibold text-foreground">Nenhum resultado</p>
                    <p className="mt-1 text-xs text-muted-foreground">Tente outro termo ou filtro.</p>
                  </div>
                ) : filteredUsers.map((item) => {
                  const itemId = String(item.id);
                  const isSelected = itemId === selectedId;
                  return (
                    <div key={itemId} onClick={() => setSelectedId(itemId)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedId(itemId); }} role="button" tabIndex={0} className={`group mb-1 flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${isSelected ? 'border-primary/35 bg-primary/10' : 'border-transparent hover:border-border hover:bg-muted/60'} ${item.deletedAt ? 'opacity-60' : ''}`} data-testid={`row-master-user-${itemId}`}>
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${item.deletedAt ? 'bg-muted text-muted-foreground' : item.isBlocked ? 'bg-accent/15 text-accent' : 'bg-primary/12 text-primary'}`} data-testid={`avatar-master-user-${itemId}`}>{initials(item)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-foreground" data-testid={`text-master-user-name-${itemId}`}>{displayName(item)}</p>
                          {item.isBlocked && !item.deletedAt && <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-accent">bloqueado</span>}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground" data-testid={`text-master-user-email-${itemId}`}>{item.email || 'Sem e-mail'}</p>
                        <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">{item.deletedAt ? 'removido' : `desde ${formatDate(item.createdAt)}`}</p>
                      </div>
                      <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isSelected ? 'translate-x-0.5 text-primary' : 'group-hover:translate-x-0.5'}`} />
                    </div>
                  );
                })}
              </div>
            </section>

            {selectedUser ? (
              <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card/65 shadow-md" data-testid={`panel-master-user-${selectedUser.id}`}>
                <div className="border-b border-border bg-card/45 p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold ${selectedUser.deletedAt ? 'bg-muted text-muted-foreground' : 'bg-primary/15 text-primary'}`} data-testid={`avatar-selected-user-${selectedUser.id}`}>{initials(selectedUser)}</div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-serif text-2xl font-bold tracking-tight text-foreground" data-testid={`text-selected-user-${selectedUser.id}`}>{displayName(selectedUser)}</h2>
                          <StatusPill user={selectedUser} />
                        </div>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{selectedUser.email || 'Sem e-mail cadastrado'}</p>
                        <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground/70">ID #{selectedUser.id} · criado em {formatDate(selectedUser.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!selectedUser.deletedAt && <button onClick={() => setEditing((current) => !current)} className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${editing ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'}`} data-testid="button-edit-master-user"><Pencil className="h-3.5 w-3.5" /> {editing ? 'Cancelar' : 'Editar'}</button>}
                      <button onClick={() => setConfirmDelete(true)} disabled={Boolean(selectedUser.deletedAt)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-35" aria-label="Remover usuário" data-testid="button-delete-master-user"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  {editing ? (
                    <div className="rounded-xl border border-primary/25 bg-primary/5 p-4" data-testid="form-edit-master-user">
                      <div className="mb-4 flex items-start gap-2">
                        <Pencil className="mt-0.5 h-4 w-4 text-primary" />
                        <div><h3 className="text-sm font-semibold text-foreground">Editar dados persistidos</h3><p className="mt-1 text-xs text-muted-foreground">Estas informações atualizam o perfil operacional do usuário.</p></div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Nome completo"><input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="master-input" data-testid="input-master-user-name" /></Field>
                        <Field label="E-mail"><input type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} className="master-input" data-testid="input-master-user-email" /></Field>
                        <Field label="Telefone"><input value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} placeholder="(11) 99999-9999" className="master-input" data-testid="input-master-user-phone" /></Field>
                        <Field label="CPF"><input value={draft.cpf} onChange={(event) => setDraft({ ...draft, cpf: event.target.value })} placeholder="000.000.000-00" className="master-input" data-testid="input-master-user-cpf" /></Field>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <button onClick={() => void saveUser()} disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-60" data-testid="button-save-master-user">{saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Salvar alterações</button>
                        <button onClick={() => setEditing(false)} className="h-10 rounded-lg px-4 text-xs font-semibold text-muted-foreground hover:text-foreground" data-testid="button-cancel-edit-master-user">Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <InfoTile label="E-mail" value={selectedUser.email || 'Não informado'} icon={<Mail className="h-4 w-4" />} testId="tile-master-email" />
                        <InfoTile label="Telefone" value={selectedUser.phone || 'Não informado'} icon={<CircleUserRound className="h-4 w-4" />} testId="tile-master-phone" />
                        <InfoTile label="CPF" value={selectedUser.cpf || 'Não informado'} icon={<ShieldCheck className="h-4 w-4" />} testId="tile-master-cpf" />
                        <InfoTile label="Última alteração" value={formatDate(selectedUser.updatedAt, true)} icon={<Clock3 className="h-4 w-4" />} testId="tile-master-updated" />
                      </div>
                      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(260px,.8fr)]">
                        <div>
                          <SectionHeading title="Acesso e segurança" eyebrow="conta" />
                          <div className="mt-3 divide-y divide-border rounded-xl border border-border bg-background/25">
                            {!selectedUser.deletedAt && (
                              <ActionRow icon={selectedUser.isBlocked ? <UserRoundCheck className="h-4 w-4" /> : <Ban className="h-4 w-4" />} title={selectedUser.isBlocked ? 'Desbloquear acesso' : 'Bloquear acesso'} description={selectedUser.isBlocked ? 'Permitir que a pessoa volte a entrar no produto.' : 'Impedir novos acessos sem apagar o histórico.'} actionLabel={selectedUser.isBlocked ? 'Desbloquear' : 'Bloquear'} onClick={() => void toggleBlock(selectedUser)} disabled={busyAction === `block-${selectedUser.id}`} testId="button-toggle-master-block" />
                            )}
                            <ActionRow icon={<Mail className="h-4 w-4" />} title="Alterar e-mail" description="Atualizar o endereço principal no Clerk." actionLabel="Alterar" onClick={() => { setActionEmail(selectedUser.email || ''); setActionDialog('change_email'); }} disabled={Boolean(selectedUser.deletedAt)} testId="button-change-master-email" />
                            <ActionRow icon={<KeyRound className="h-4 w-4" />} title="Redefinir senha" description="Definir uma nova senha administrativa para a conta." actionLabel="Iniciar" onClick={() => setActionDialog('change_password')} disabled={Boolean(selectedUser.deletedAt)} testId="button-change-master-password" />
                            <ActionRow icon={<RefreshCw className="h-4 w-4" />} title="Enviar link de redefinição" description="Disparar um link seguro para o e-mail da pessoa." actionLabel="Enviar" onClick={() => setActionDialog('send_reset')} disabled={Boolean(selectedUser.deletedAt)} testId="button-send-master-reset" />
                          </div>
                        </div>
                        <div>
                          <SectionHeading title="Registro" eyebrow="rastro operacional" />
                          <div className="mt-3 rounded-xl border border-border bg-background/25 p-4">
                            <DetailLine label="Clerk user ID" value={selectedUser.clerkUserId || 'Não vinculado'} mono />
                            <DetailLine label="Criado em" value={formatDate(selectedUser.createdAt, true)} />
                            <DetailLine label="Atualizado em" value={formatDate(selectedUser.updatedAt, true)} />
                            <DetailLine label="Removido em" value={formatDate(selectedUser.deletedAt, true)} last />
                            <button onClick={() => { if (selectedUser.clerkUserId) void navigator.clipboard?.writeText(selectedUser.clerkUserId).then(() => setNotice({ type: 'success', text: 'Clerk user ID copiado.' })); }} disabled={!selectedUser.clerkUserId} className="mt-4 inline-flex items-center gap-2 text-[11px] font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40" data-testid="button-copy-clerk-id"><Copy className="h-3.5 w-3.5" /> Copiar ID</button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="mt-7 grid gap-6 xl:grid-cols-2">
                    <div>
                      <SectionHeading title="Vínculos empregatícios" eyebrow={`${selectedEmployments.length} ${selectedEmployments.length === 1 ? 'registro' : 'registros'}`} />
                      <div className="mt-3 space-y-2">
                        {selectedEmployments.length === 0 ? <EmptySection icon={<BriefcaseIcon />} text="Nenhum vínculo persistido para esta pessoa." testId="state-master-employments-empty" /> : selectedEmployments.map((employment) => (
                          <div key={String(employment.id)} className="rounded-xl border border-border bg-background/25 p-4" data-testid={`card-master-employment-${employment.id}`}>
                            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-foreground">{employment.companyName || 'Empresa não informada'}</p><p className="mt-1 text-xs text-muted-foreground">Admissão: {formatDate(employment.admission)}</p></div><span className="rounded-md bg-primary/10 px-2 py-1 font-mono text-[10px] text-primary">{formatCurrency(employment.currentFgtsBalance)}</span></div>
                            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground"><span>FGTS bloqueado: {formatCurrency(employment.fgtsBlockedAmount)}</span><span>{employment.hasFgtsLoan ? 'Empréstimo FGTS' : 'Sem empréstimo FGTS'}</span></div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <SectionHeading title="Histórico de simulações" eyebrow={`${selectedSimulations.length} ${selectedSimulations.length === 1 ? 'simulação' : 'simulações'}`} />
                      <div className="mt-3 space-y-2">
                        {selectedSimulations.length === 0 ? <EmptySection icon={<Clock3 className="h-5 w-5" />} text="Nenhuma simulação registrada para esta pessoa." testId="state-master-simulations-empty" /> : selectedSimulations.slice(0, 5).map((simulation) => (
                          <div key={String(simulation.id)} className="flex items-center gap-3 rounded-xl border border-border bg-background/25 p-4" data-testid={`card-master-simulation-${simulation.id}`}>
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Clock3 className="h-4 w-4" /></div>
                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-foreground">{simulationLabel(simulation)}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(simulation.createdAt, true)} · ID #{simulation.id}</p></div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </div>
                        ))}
                        {selectedSimulations.length > 5 && <p className="pt-1 text-center text-[11px] text-muted-foreground">+ {selectedSimulations.length - 5} registros anteriores</p>}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card/40 p-14 text-center" data-testid="state-master-select-user">
                <CircleUserRound className="mx-auto h-9 w-9 text-muted-foreground" />
                <h2 className="mt-4 font-serif text-xl font-bold text-foreground">Selecione uma pessoa</h2>
                <p className="mt-2 text-sm text-muted-foreground">Escolha um registro à esquerda para consultar os detalhes.</p>
              </div>
            )}
          </div>
        )}
      </main>

      {confirmDelete && selectedUser && (
        <Modal title="Remover pessoa?" onClose={() => setConfirmDelete(false)} testId="dialog-delete-master-user">
          <div className="flex gap-3 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>O perfil será removido das visões operacionais, mas o histórico persistido será preservado. Esta ação não pode ser desfeita por aqui.</p></div>
          <p className="mt-4 text-sm text-muted-foreground">Você está removendo <strong className="text-foreground">{displayName(selectedUser)}</strong>.</p>
          <div className="mt-6 flex justify-end gap-2"><button onClick={() => setConfirmDelete(false)} className="h-10 rounded-lg px-4 text-xs font-semibold text-muted-foreground hover:text-foreground" data-testid="button-cancel-delete-master-user">Cancelar</button><button onClick={() => void deleteUser()} disabled={busyAction === `delete-${selectedUser.id}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-destructive px-4 text-xs font-bold text-destructive-foreground disabled:opacity-60" data-testid="button-confirm-delete-master-user">{busyAction === `delete-${selectedUser.id}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Remover registro</button></div>
        </Modal>
      )}

      {actionDialog && selectedUser && (
        <Modal title={actionDialogTitle(actionDialog)} onClose={() => setActionDialog(null)} testId={`dialog-master-action-${actionDialog}`}>
          {actionDialog === 'change_email' ? (
            <Field label="Novo e-mail"><input autoFocus type="email" value={actionEmail} onChange={(event) => setActionEmail(event.target.value)} className="master-input" data-testid="input-action-master-email" /></Field>
          ) : actionDialog === 'change_password' ? (
            <Field label="Nova senha"><input autoFocus type="password" minLength={8} value={actionPassword} onChange={(event) => setActionPassword(event.target.value)} placeholder="Ao menos 8 caracteres" className="master-input" data-testid="input-action-master-password" /></Field>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">{actionDescription(actionDialog, selectedUser.email || '')}</p>
          )}
          <div className="mt-6 flex justify-end gap-2"><button onClick={() => setActionDialog(null)} className="h-10 rounded-lg px-4 text-xs font-semibold text-muted-foreground hover:text-foreground" data-testid="button-cancel-master-action">Cancelar</button><button onClick={() => void runAction()} disabled={busyAction === `action-${actionDialog}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-60" data-testid="button-confirm-master-action">{busyAction === `action-${actionDialog}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Confirmar</button></div>
        </Modal>
      )}
    </div>
  );
}

function actionSuccessMessage(action: ActionType) {
  if (action === 'change_email') return 'E-mail alterado com sucesso.';
  if (action === 'change_password') return 'Senha alterada com sucesso.';
  return 'Link de redefinição enviado.';
}

function actionDialogTitle(action: ActionType) {
  if (action === 'change_email') return 'Alterar e-mail';
  if (action === 'change_password') return 'Alterar senha';
  return 'Enviar redefinição';
}

function actionDescription(action: ActionType, email: string) {
  if (action === 'change_password') return 'Defina uma nova senha para esta conta. As sessões anteriores serão encerradas pelo Clerk.';
  return `Enviaremos um link seguro de redefinição para ${email || 'o endereço cadastrado'}.`;
}

function StatCard({ label, value, icon, accent, testId }: { label: string; value: number; icon: ReactNode; accent: string; testId: string }) {
  return <div className="rounded-2xl border border-border bg-card/65 p-4 shadow-sm" data-testid={testId}><div className={`flex items-center gap-2 text-xs font-semibold ${accent}`}>{icon}<span>{label}</span></div><p className="mt-3 font-mono text-2xl font-medium tracking-tight text-foreground" data-testid={`${testId}-value`}>{value.toLocaleString('pt-BR')}</p></div>;
}

function StatusPill({ user }: { user: MasterUser }) {
  if (user.deletedAt) return <span className="rounded-md bg-muted px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">removido</span>;
  if (user.isBlocked) return <span className="rounded-md bg-accent/15 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-accent">bloqueado</span>;
  return <span className="rounded-md bg-chart-3/15 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-chart-3">ativo</span>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-muted-foreground">{label}</span>{children}</label>;
}

function InfoTile({ label, value, icon, testId }: { label: string; value: string; icon: ReactNode; testId: string }) {
  return <div className="min-w-0 rounded-xl border border-border bg-background/25 p-3" data-testid={testId}><div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-[10px] font-semibold uppercase tracking-[0.1em]">{label}</span></div><p className="mt-2 truncate text-sm font-semibold text-foreground" title={value} data-testid={`${testId}-value`}>{value}</p></div>;
}

function SectionHeading({ title, eyebrow }: { title: string; eyebrow: string }) {
  return <div className="flex items-baseline justify-between gap-3"><h3 className="font-semibold text-foreground">{title}</h3><span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{eyebrow}</span></div>;
}

function ActionRow({ icon, title, description, actionLabel, onClick, disabled, testId }: { icon: ReactNode; title: string; description: string; actionLabel: string; onClick: () => void; disabled?: boolean; testId: string }) {
  return <div className="flex items-center gap-3 p-3.5"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-foreground">{title}</p><p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{description}</p></div><button onClick={onClick} disabled={disabled} className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-[10px] font-bold text-primary transition-colors hover:border-primary/40 hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-45" data-testid={testId}>{disabled ? <Loader2 className="h-3 w-3 animate-spin" /> : actionLabel}</button></div>;
}

function DetailLine({ label, value, mono = false, last = false }: { label: string; value: string; mono?: boolean; last?: boolean }) {
  return <div className={`flex items-start justify-between gap-4 py-2.5 ${last ? '' : 'border-b border-border/70'}`}><span className="text-[11px] text-muted-foreground">{label}</span><span className={`max-w-[65%] break-all text-right text-[11px] font-semibold text-foreground ${mono ? 'font-mono' : ''}`}>{value}</span></div>;
}

function EmptySection({ icon, text, testId }: { icon: ReactNode; text: string; testId: string }) {
  return <div className="rounded-xl border border-dashed border-border bg-background/15 px-4 py-7 text-center" data-testid={testId}><div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">{icon}</div><p className="mt-3 text-xs text-muted-foreground">{text}</p></div>;
}

function Modal({ title, children, onClose, testId }: { title: string; children: ReactNode; onClose: () => void; testId: string }) {
  return <div className="fixed inset-0 z-30 flex items-end justify-center bg-background/75 p-3 backdrop-blur-sm sm:items-center" role="presentation" data-testid={testId}><div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6" role="dialog" aria-modal="true" aria-label={title}><div className="flex items-start justify-between gap-4"><h2 className="font-serif text-xl font-bold text-foreground">{title}</h2><button onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Fechar janela" data-testid={`${testId}-close`}><X className="h-4 w-4" /></button></div><div className="mt-5">{children}</div></div></div>;
}

function BriefcaseIcon() {
  return <MoreHorizontal className="h-5 w-5" />;
}