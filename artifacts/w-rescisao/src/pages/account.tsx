import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { useAuth, useClerk, useUser } from '@clerk/react';
import { ArrowLeft, Check, Plus, Save, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';
import { CurrencyInput, Field, Input } from '@/components/form-fields';

type Job = { id?: string; companyName: string; admission: string; currentFgtsBalance: number | string; hasFgtsLoan: boolean; fgtsBlockedAmount: number | string };
type Profile = { name: string; email: string; phone: string; cpf: string };

const emptyJob: Job = { companyName: '', admission: '', currentFgtsBalance: 0, hasFgtsLoan: false, fgtsBlockedAmount: 0 };

export default function Account() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [profile, setProfile] = useState<Profile>({ name: '', email: '', phone: '', cpf: '' });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [job, setJob] = useState<Job>(emptyJob);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSignedIn) return;
    fetch('/api/profile').then(async (response) => response.ok ? response.json() : null).then((payload) => {
      if (payload?.profile) setProfile(payload.profile);
      else if (user) setProfile({ name: user.fullName || '', email: user.primaryEmailAddress?.emailAddress || '', phone: '', cpf: '' });
      if (payload?.employments) setJobs(payload.employments);
      if (payload?.updatedAt) setUpdatedAt(payload.updatedAt);
    }).finally(() => setLoading(false));
  }, [isSignedIn, user]);

  if (!isLoaded) return null;
  if (!isSignedIn) return <div className="instrument-shell flex min-h-[100dvh] items-center justify-center p-6"><Link href="/sign-in" className="text-primary">Entre para acessar sua conta</Link></div>;

  const saveProfile = async () => {
    if (!consent) return setMessage('Confirme que os dados são verdadeiros e de sua responsabilidade.');
    setMessage('');
    const response = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) });
    const payload = await response.json();
    setMessage(response.ok ? 'Dados pessoais atualizados.' : payload.error || 'Não foi possível salvar.');
    if (response.ok) setUpdatedAt(new Date().toISOString());
  };
  const saveJob = async () => {
    const response = await fetch(job.id ? `/api/employments/${job.id}` : '/api/employments', { method: job.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(job) });
    const payload = await response.json();
    if (!response.ok) return setMessage(payload.error || 'Não foi possível salvar o emprego.');
    setJobs((current) => job.id ? current.map((item) => item.id === job.id ? payload.employment : item) : [payload.employment, ...current]);
    setJob(emptyJob);
    setUpdatedAt(new Date().toISOString());
    setMessage('Emprego salvo.');
  };

  return <div className="instrument-shell grain min-h-[100dvh]">
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-8"><Link href="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Voltar</Link><Brand /><button onClick={() => signOut({ redirectUrl: '/' })} className="text-xs text-muted-foreground hover:text-foreground">Sair</button></header>
    <main className="mx-auto max-w-3xl px-5 pb-20 pt-8 sm:px-8">
      <div className="mb-10"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">área segura</p><h1 className="mt-3 font-serif text-4xl font-bold tracking-tight text-foreground">Seus dados e empregos</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Mantenha seu perfil atualizado para reutilizar suas informações nas próximas estimativas.</p></div>
      {loading ? <p className="text-sm text-muted-foreground">Carregando seus dados...</p> : <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-card/50 p-5 sm:p-7"><div className="mb-6 flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 text-accent" /><div><h2 className="font-semibold text-foreground">Dados pessoais</h2><p className="mt-1 text-xs text-muted-foreground">CPF e telefone são validados antes de serem salvos.</p></div></div><div className="grid gap-5 sm:grid-cols-2"><Field label="Nome completo"><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field><Field label="E-mail"><Input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></Field><Field label="Telefone"><Input placeholder="(11) 99999-9999" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field><Field label="CPF"><Input placeholder="000.000.000-00" value={profile.cpf} onChange={(e) => setProfile({ ...profile, cpf: e.target.value })} /></Field></div><label className="mt-6 flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-muted-foreground"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-cyan-300" />Confirmo que sou responsável pelos dados informados e autorizo seu uso para minhas estimativas no W Rescisão.</label><button onClick={saveProfile} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"><Save className="h-4 w-4" /> Salvar perfil</button></section>
        <section className="rounded-2xl border border-border bg-card/50 p-5 sm:p-7"><div className="mb-6 flex items-center justify-between"><div><h2 className="font-semibold text-foreground">Empregos cadastrados</h2><p className="mt-1 text-xs text-muted-foreground">Você pode manter mais de um vínculo.</p></div><Plus className="h-5 w-5 text-accent" /></div>{jobs.map((item) => <button key={item.id} onClick={() => setJob(item)} className="mb-2 flex w-full items-center justify-between rounded-xl border border-border p-4 text-left hover:border-primary/50"><span><strong className="block text-sm text-foreground">{item.companyName}</strong><span className="text-xs text-muted-foreground">Entrada: {item.admission} · FGTS: R$ {Number(item.currentFgtsBalance).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></span><span className="text-xs text-primary">Editar</span></button>)}<div className="mt-5 grid gap-5 sm:grid-cols-2"><Field label="Empresa"><Input value={job.companyName} onChange={(e) => setJob({ ...job, companyName: e.target.value })} /></Field><Field label="Data de entrada"><Input type="date" value={job.admission} onChange={(e) => setJob({ ...job, admission: e.target.value })} /></Field><Field label="Saldo atual do FGTS"><CurrencyInput value={job.currentFgtsBalance || ''} onChange={(e) => setJob({ ...job, currentFgtsBalance: Number(e.target.value.replace(',', '.')) || 0 })} /></Field><Field label="Valor bloqueado por empréstimo FGTS"><CurrencyInput value={job.fgtsBlockedAmount || ''} onChange={(e) => setJob({ ...job, fgtsBlockedAmount: Number(e.target.value.replace(',', '.')) || 0 })} /></Field></div><label className="mt-5 flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={job.hasFgtsLoan} onChange={(e) => setJob({ ...job, hasFgtsLoan: e.target.checked })} className="accent-cyan-300" />Tenho empréstimo que bloqueia parte do FGTS</label><button onClick={saveJob} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl border border-primary/50 px-4 text-sm font-bold text-primary hover:bg-primary/10"><Check className="h-4 w-4" /> {job.id ? 'Atualizar emprego' : 'Adicionar emprego'}</button></section>
        {message && <p className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm text-primary">{message}</p>}
        {updatedAt && <p className="text-center font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">Última atualização: {new Date(updatedAt).toLocaleString('pt-BR')}</p>}
      </div>}
    </main>
  </div>;
}