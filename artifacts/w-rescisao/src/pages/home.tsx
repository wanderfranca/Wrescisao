import { useEffect, useState, type ReactNode } from 'react';
import { useAuth, useUser } from '@clerk/react';
import { Link } from 'wouter';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronDown, CircleHelp, Coins, FileText, History, Info, LayoutGrid, LoaderCircle, LockKeyhole, Minus, Plus, Printer, RotateCcw, Scale, Share2, WalletCards } from 'lucide-react';
import { Brand, PrivacyNote, ThemeToggle } from '@/components/brand';
import { CurrencyInput, Field, Help, Input, Toggle } from '@/components/form-fields';
import { Stepper } from '@/components/stepper';
import { calculate, compareScenarios, formatBRL, formatDateBR, initialSimulation, reasonOptions, type CalculationResult, type Reason, type ScenarioComparison, type SimulationData } from '@/lib/calculation';

type Screen = 'home' | 'simulator' | 'calculating' | 'result' | 'comparison';
type HistoryItem = { id: string; createdAt: string; data: SimulationData; result: CalculationResult };
type Draft = { screen: Screen; step: number; data: SimulationData; result: CalculationResult | null };

const STORAGE_KEY = 'w-rescisao-historico-v1';
const DRAFT_KEY = 'w-rescisao-rascunho-v1';

function readHistory(): HistoryItem[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as HistoryItem[]; } catch { return []; }
}

function saveHistory(item: HistoryItem) {
  const next = [item, ...readHistory()].slice(0, 8);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

function readDraft(): Draft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as Draft | null;
    return saved?.data && saved.screen !== 'calculating' ? saved : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const { isSignedIn } = useAuth();
  const [screen, setScreen] = useState<Screen>(() => readDraft()?.screen || 'simulator');
  const [step, setStep] = useState(() => readDraft()?.step || 0);
  const [data, setData] = useState<SimulationData>(() => readDraft()?.data || initialSimulation());
  const [result, setResult] = useState<CalculationResult | null>(() => readDraft()?.result || null);
  const [comparisons, setComparisons] = useState<ScenarioComparison[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => setHistory(readHistory()), []);
  useEffect(() => {
    if (screen !== 'home') localStorage.setItem(DRAFT_KEY, JSON.stringify({ screen, step, data, result } satisfies Draft));
  }, [screen, step, data, result]);
  useEffect(() => {
    if (screen !== 'calculating') return;
    const timer = window.setTimeout(() => {
      const next = calculate(data);
      setResult(next);
       saveHistory({ id: `${Date.now()}`, createdAt: new Date().toISOString(), data, result: next });
       if (isSignedIn) {
         fetch('/api/simulations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, result: next }) }).catch(() => undefined);
       }
      setHistory(readHistory());
      setScreen('result');
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [screen, data, isSignedIn]);

  const update = <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => setData((current) => ({ ...current, [key]: value }));
  const start = (from?: HistoryItem) => {
    setData(from ? from.data : initialSimulation());
    setResult(from ? from.result : null);
    setStep(from ? 3 : 0);
    setScreen(from ? 'result' : 'simulator');
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reset = () => {
    localStorage.removeItem(DRAFT_KEY);
    setData(initialSimulation()); setResult(null); setStep(0); setErrors({}); setScreen('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goNext = () => {
    const nextErrors: Record<string, string> = {};
    if (step === 0) {
      if (!data.admission) nextErrors.admission = 'Informe a data de admissão.';
      if (!data.termination) nextErrors.termination = 'Informe a data de desligamento.';
      if (data.admission && data.termination && data.termination < data.admission) nextErrors.termination = 'A saída deve acontecer depois da admissão.';
    }
    if (step === 1 && data.salary <= 0) nextErrors.salary = 'Informe um salário maior que zero.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (step < 2) { setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else setScreen('calculating');
  };
  const goBack = () => {
    if (step === 0) setScreen('home');
    else { setStep(step - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  if (screen === 'home') return <Landing history={history} onStart={() => start()} onOpenHistory={start} />;
  if (screen === 'calculating') return <Calculating />;
  if (screen === 'result' && result) return <Result data={data} result={result} onNew={reset} onHome={() => setScreen('home')} onCompare={() => { setComparisons(compareScenarios(data)); setScreen('comparison'); window.scrollTo({ top: 0 }); }} />;
  if (screen === 'comparison' && result) return <Comparison data={data} comparisons={comparisons} onBack={() => setScreen('result')} />;

  return <Simulator data={data} step={step} errors={errors} update={update} onBack={goBack} onNext={goNext} />;
}

function TopBar({ back, onBack, label }: { back?: boolean; onBack?: () => void; label?: string }) {
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  return <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
    <div className="flex items-center gap-3">{back && <button onClick={onBack} aria-label="Voltar" data-testid="button-back" className="focus-ring mr-1 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><ArrowLeft className="h-4 w-4" /></button>}<Link href="/" aria-label="Voltar ao início" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"><Brand /></Link></div>
    <div className="flex items-center gap-2">{label && label !== 'estimativa concluída' && <span className="hidden rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground sm:block">{label}</span>}<ThemeToggle />{isSignedIn ? <Link href="/conta" className="rounded-lg border border-primary/40 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10">{user?.firstName || 'Minha conta'}</Link> : <div className="flex items-center gap-2"><Link href="/sign-in" className="text-xs font-semibold text-muted-foreground hover:text-foreground">Entrar</Link><Link href="/sign-up" className="rounded-lg border border-primary/40 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10">Criar conta</Link></div>}</div>
  </header>;
}

function Landing({ history, onStart, onOpenHistory }: { history: HistoryItem[]; onStart: () => void; onOpenHistory: (item: HistoryItem) => void }) {
  return <div className="instrument-shell grain min-h-[100dvh]">
    <TopBar />
    <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <section className="grid items-end gap-12 pb-20 pt-12 sm:pt-20 lg:grid-cols-[1.1fr_.9fr] lg:gap-20">
        <div className="rise-in">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[.13em] text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> cálculo no seu tempo</div>
          <h1 className="max-w-2xl font-serif text-[clamp(3rem,9vw,6.6rem)] font-bold leading-[.92] tracking-[-.065em] text-foreground">Entenda o que<br /><span className="text-primary">fica para você.</span></h1>
           <p className="mt-8 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">Uma estimativa clara das verbas da sua rescisão CLT — sem juridiquês. Use sem cadastro ou crie uma conta para guardar empregos e histórico com segurança.</p>
          <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center"><button onClick={onStart} data-testid="button-start-simulation" className="focus-ring group inline-flex h-13 items-center gap-4 rounded-xl bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-[0_14px_32px_hsl(var(--primary)/.2)] transition hover:-translate-y-0.5">Começar estimativa <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button><span className="font-mono text-[10px] uppercase tracking-[.1em] text-muted-foreground">leva cerca de 2 minutos</span></div>
        </div>
        <div className="rise-in-delay relative">
          <div className="absolute -inset-4 rounded-[2rem] border border-primary/10" />
          <div className="relative overflow-hidden rounded-[1.35rem] border border-border bg-card/70 p-5 shadow-2xl backdrop-blur sm:p-7">
            <div className="mb-8 flex items-center justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">visão geral</p><p className="mt-1 text-sm font-semibold text-foreground">Sua rescisão, por partes</p></div><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent"><LayoutGrid className="h-4 w-4" /></div></div>
            <div className="space-y-3"><MockRow label="Saldo de salário" value="R$ 2.416,67" width="77%" /><MockRow label="Férias proporcionais" value="R$ 1.066,67" width="44%" /><MockRow label="13º proporcional" value="R$ 800,00" width="31%" /><div className="my-5 border-t border-dashed border-border" /><div className="flex items-end justify-between"><span className="text-xs text-muted-foreground">estimativa total</span><strong className="font-mono text-2xl font-medium tracking-tight text-accent">R$ 6.890,34</strong></div></div>
            <div className="mt-7 flex items-center gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5 text-accent" /> feito localmente, neste dispositivo</div>
          </div>
        </div>
      </section>
      <section className="grid border-y border-border py-7 sm:grid-cols-3 sm:divide-x sm:divide-border">
        <Feature icon={<Scale />} title="Explicado" text="Cada verba vem com a conta por trás." />
        <Feature icon={<LockKeyhole />} title="Privado" text="Nada sai do seu navegador." />
        <Feature icon={<WalletCards />} title="Sem surpresas" text="O FGTS aparece separado do total." />
      </section>
      <section className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[.75fr_1.25fr]">
        <div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">para decidir com calma</p><h2 className="mt-4 max-w-sm font-serif text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Uma calculadora que mostra o caminho.</h2><p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">Você responde o que sabe. A gente organiza o resto em uma leitura simples — inclusive o que pode mudar o resultado.</p></div>
        <div className="grid gap-3 sm:grid-cols-2"><InfoBlock number="01" title="Motivo da saída" text="As verbas mudam conforme a forma de encerramento." /><InfoBlock number="02" title="Datas e remuneração" text="Datas no calendário brasileiro e média do que você recebe." /><InfoBlock number="03" title="Detalhes opcionais" text="Férias, dependentes e saldo do FGTS deixam a estimativa mais próxima." /><InfoBlock number="04" title="Memória de cálculo" text="Abra cada item e veja exatamente como chegamos ao valor." /></div>
      </section>
      <HistorySection history={history} onOpen={onOpenHistory} />
      <footer className="flex flex-col gap-4 border-t border-border pt-7 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><PrivacyNote subtle /><span>W Rescisão · estimativa, não aconselhamento jurídico</span></footer>
    </main>
  </div>;
}

function MockRow({ label, value, width }: { label: string; value: string; width: string }) {
  return <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><div className="mb-1.5 flex justify-between gap-2 text-[11px]"><span className="truncate text-muted-foreground">{label}</span><span className="font-mono text-foreground">{value}</span></div><div className="h-1 rounded-full bg-secondary"><div className="h-1 rounded-full bg-primary/75" style={{ width }} /></div></div></div>;
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="flex gap-3 py-2 sm:px-6 first:pl-0 last:pr-0"><div className="mt-0.5 text-accent [&>svg]:h-4 [&>svg]:w-4">{icon}</div><div><p className="text-sm font-semibold text-foreground">{title}</p><p className="mt-1 text-xs text-muted-foreground">{text}</p></div></div>;
}

function InfoBlock({ number, title, text }: { number: string; title: string; text: string }) {
  return <div className="rounded-xl border border-border bg-card/35 p-4"><span className="font-mono text-[10px] text-primary">{number}</span><p className="mt-4 text-sm font-semibold text-foreground">{title}</p><p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{text}</p></div>;
}

function HistorySection({ history, onOpen }: { history: HistoryItem[]; onOpen: (item: HistoryItem) => void }) {
  return <section className="border-t border-border py-10"><div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2"><History className="h-4 w-4 text-accent" /><h2 className="text-sm font-semibold text-foreground">Suas últimas estimativas</h2></div>{history.length > 0 && <span className="font-mono text-[10px] text-muted-foreground">{history.length} salvas neste dispositivo</span>}</div>{history.length === 0 ? <div className="rounded-xl border border-dashed border-border p-6 text-center"><p className="text-sm text-muted-foreground">Suas simulações aparecerão aqui depois do primeiro cálculo.</p></div> : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{history.slice(0, 3).map((item) => <button key={item.id} onClick={() => onOpen(item)} data-testid={`button-history-${item.id}`} className="focus-ring flex items-center justify-between rounded-xl border border-border bg-card/40 p-4 text-left transition hover:border-primary/50"><span><span className="block text-xs font-semibold text-foreground">{reasonOptions.find((r) => r.value === item.data.reason)?.title}</span><span className="mt-1 block font-mono text-[10px] text-muted-foreground">{formatDateBR(item.data.termination)} · {formatBRL(item.result.grossTotal)}</span></span><ArrowRight className="h-4 w-4 text-muted-foreground" /></button>)}</div>}</section>;
}

function Simulator({ data, step, errors, update, onBack, onNext }: { data: SimulationData; step: number; errors: Record<string, string>; update: <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => void; onBack: () => void; onNext: () => void }) {
  const headings = [
    ['Primeiro, o contexto.', 'O motivo da saída define quais verbas entram na conta.'],
    ['Agora, sua remuneração.', 'Use o valor bruto mensal. Se variar, coloque uma média.'],
    ['Só mais alguns detalhes.', 'São opcionais, mas ajudam a aproximar a estimativa.'],
  ];
  return <div className="instrument-shell grain min-h-[100dvh]"><TopBar back={step === 0} onBack={onBack} label={`etapa ${String(step + 1).padStart(2, '0')} de 03`} /><main className="mx-auto max-w-3xl px-5 pb-20 pt-4 sm:px-8 sm:pt-10"><Stepper current={step} /><div className="mt-12 max-w-2xl rise-in"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">passo {String(step + 1).padStart(2, '0')}</p><h1 className="mt-4 font-serif text-4xl font-bold leading-tight tracking-[-.04em] text-foreground sm:text-5xl">{headings[step][0]}</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{headings[step][1]}</p></div><div className="mt-9">{step === 0 && <ContractStep data={data} errors={errors} update={update} />}{step === 1 && <PayStep data={data} errors={errors} update={update} />}{step === 2 && <DetailsStep data={data} update={update} />}</div><div className="mt-10 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between"><button onClick={onBack} data-testid="button-previous-step" className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Voltar</button><button onClick={onNext} data-testid={step === 2 ? 'button-calculate' : 'button-next-step'} className="focus-ring group inline-flex h-12 items-center justify-center gap-3 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-[0_10px_25px_hsl(var(--primary)/.15)] hover:-translate-y-0.5">{step === 2 ? 'Calcular minha estimativa' : 'Continuar'}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button></div><p className="mt-5 text-center text-[11px] text-muted-foreground"><LockKeyhole className="mr-1 inline h-3 w-3 text-accent" />Nada é enviado. Você pode fechar e voltar quando quiser.</p></main></div>;
}

function ContractStep({ data, errors, update }: { data: SimulationData; errors: Record<string, string>; update: <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => void }) {
  const chooseReason = (reason: Reason) => {
    update('reason', reason);
    update('notice', reason === 'pedido' ? 'trabalhado' : ['justa', 'experiencia', 'experiencia-empregador', 'experiencia-empregado', 'falecimento'].includes(reason) ? 'nao-aplica' : 'indenizado');
  };
  return <div className="space-y-8"><div><p className="mb-3 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">Por que o contrato terminou?</p><div className="grid gap-2 sm:grid-cols-2">{reasonOptions.map((option) => <button key={option.value} onClick={() => chooseReason(option.value)} data-testid={`card-reason-${option.value}`} className={`focus-ring group rounded-xl border p-4 text-left transition ${data.reason === option.value ? 'border-primary bg-primary/10 shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'border-border bg-card/45 hover:border-primary/50'}`}><div className="flex items-start justify-between gap-3"><span className={`h-4 w-4 rounded-full border-2 ${data.reason === option.value ? 'border-primary bg-primary ring-2 ring-primary/20' : 'border-muted-foreground/50'}`} />{data.reason === option.value && <Check className="h-4 w-4 text-primary" />}</div><p className="mt-4 text-sm font-semibold text-foreground">{option.title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{option.description}</p></button>)}</div></div><div className="grid gap-5 sm:grid-cols-2"><Field label="Data de admissão" hint="dd/mm/aaaa" error={errors.admission}><Input aria-label="Data de admissão" data-testid="input-admission" type="date" value={data.admission} onChange={(e) => update('admission', e.target.value)} /></Field><Field label="Data de desligamento" hint="dd/mm/aaaa" error={errors.termination}><Input aria-label="Data de desligamento" data-testid="input-termination" type="date" value={data.termination} onChange={(e) => update('termination', e.target.value)} /></Field></div>{data.reason.startsWith('experiencia') && <Field label="Data originalmente prevista para término" hint="obrigatória na rescisão antecipada"><Input aria-label="Data originalmente prevista para término" type="date" value={data.expectedContractEnd || ''} onChange={(e) => update('expectedContractEnd', e.target.value)} /></Field>}<NoticeChoice reason={data.reason} notice={data.notice} update={update} /></div>;
}

function NoticeChoice({ reason, notice, update }: { reason: Reason; notice: SimulationData['notice']; update: <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => void }) {
  const options: { value: SimulationData['notice']; title: string; text: string }[] = reason === 'pedido' ? [{ value: 'trabalhado', title: 'Vou trabalhar o aviso', text: 'O período será cumprido antes de sair.' }, { value: 'descontado', title: 'Pode ser descontado', text: 'A empresa pode descontar o período não cumprido.' }] : ['justa', 'experiencia', 'experiencia-empregador', 'experiencia-empregado', 'falecimento'].includes(reason) ? [] : [{ value: 'indenizado', title: 'Será indenizado', text: 'A empresa paga o período sem você trabalhar.' }, { value: 'trabalhado', title: 'Será trabalhado', text: 'Você permanece trabalhando durante o aviso.' }];
  if (!options.length) return <Help>Na justa causa, o aviso prévio não costuma entrar na rescisão.</Help>;
  return <div><p className="mb-3 text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">Sobre o aviso prévio</p><div className="grid gap-2 sm:grid-cols-2">{options.map((option) => <button key={option.value} onClick={() => update('notice', option.value)} data-testid={`card-notice-${option.value}`} className={`focus-ring rounded-xl border p-4 text-left transition ${notice === option.value ? 'border-accent bg-accent/10' : 'border-border bg-card/45 hover:border-accent/50'}`}><p className="text-sm font-semibold text-foreground">{option.title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{option.text}</p></button>)}</div><p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground"><CircleHelp className="h-3.5 w-3.5 text-accent" />Se não tiver certeza, escolha a opção mais provável.</p></div>;
}

function PayStep({ data, errors, update }: { data: SimulationData; errors: Record<string, string>; update: <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => void }) {
  return <div className="space-y-6"><div className="rounded-xl border border-primary/25 bg-primary/5 p-4"><div className="flex gap-3"><Coins className="mt-0.5 h-5 w-5 text-primary" /><div><p className="text-sm font-semibold text-foreground">Salário bruto mensal</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Informe apenas o salário fixo, antes dos descontos de INSS e IR. Valores variáveis entram no campo abaixo.</p></div></div></div><Field label="Salário bruto fixo" hint="obrigatório" error={errors.salary}><CurrencyInput aria-label="Salário bruto mensal fixo" data-testid="input-salary" placeholder="0,00" value={data.salary || ''} onChange={(e) => update('salary', Number(e.target.value.replace(',', '.')) || 0)} /></Field><Field label="Média mensal de comissões e variáveis" hint="opcional"><CurrencyInput aria-label="Média mensal de comissões e variáveis" data-testid="input-variable-pay" placeholder="Ex.: 450,00" value={data.variablePay || ''} onChange={(e) => update('variablePay', Number(e.target.value.replace(',', '.')) || 0)} /></Field><Help>Informe somente a média de comissões, horas extras ou adicionais habituais. Esse valor será somado ao salário fixo automaticamente — não repita o salário aqui.</Help></div>;
}

function DetailsStep({ data, update }: { data: SimulationData; update: <K extends keyof SimulationData>(key: K, value: SimulationData[K]) => void }) {
  return <div className="space-y-5"><div className="grid gap-5 sm:grid-cols-2"><Field label="Dias de férias vencidas" hint="opcional"><Input aria-label="Dias de férias vencidas" data-testid="input-vacation-days" type="number" min="0" max="60" placeholder="0" value={data.vacationDays || ''} onChange={(e) => update('vacationDays', Number(e.target.value) || 0)} /></Field><Field label="Dependentes no IR" hint="opcional"><div className="flex h-12 items-center justify-between rounded-xl border border-input bg-background/70 px-3.5"><button type="button" onClick={() => update('dependents', Math.max(0, data.dependents - 1))} aria-label="Remover dependente" data-testid="button-remove-dependent" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Minus className="h-4 w-4" /></button><span className="font-mono text-sm text-foreground" data-testid="text-dependent-count">{data.dependents}</span><button type="button" onClick={() => update('dependents', Math.min(12, data.dependents + 1))} aria-label="Adicionar dependente" data-testid="button-add-dependent" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"><Plus className="h-4 w-4" /></button></div></Field></div><Toggle checked={data.includeFgts} onChange={(value) => update('includeFgts', value)} label="Incluir FGTS na estimativa" description="Adiciona a multa rescisória em uma linha separada." />{data.includeFgts && <div className="rise-in"><Field label="Saldo do FGTS" hint="consulte no app FGTS"><CurrencyInput aria-label="Saldo do FGTS" data-testid="input-fgts-balance" placeholder="0,00" value={data.fgtsBalance || ''} onChange={(e) => update('fgtsBalance', Number(e.target.value.replace(',', '.')) || 0)} /></Field></div>}<Toggle checked={data.thirteenthPaid} onChange={(value) => update('thirteenthPaid', value)} label="13º deste ano já foi pago" description="Marcamos para não contar essa parcela novamente." /><Help>Não sabe algum campo? Tudo bem. Deixe em branco e veja o nível de confiança no resultado.</Help></div>;
}

function Calculating() {
  return <div className="instrument-shell grain flex min-h-[100dvh] flex-col"><TopBar label="processando localmente" /><main className="flex flex-1 items-center justify-center px-5 pb-20"><div className="w-full max-w-sm text-center rise-in"><div className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 text-primary"><LoaderCircle className="h-7 w-7 animate-spin" /></div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">organizando os valores</p><h1 className="mt-4 font-serif text-3xl font-bold tracking-tight text-foreground">Sua memória de cálculo está quase pronta.</h1><div className="mt-9 space-y-2 text-left"><SkeletonLine width="84%" /><SkeletonLine width="62%" /><SkeletonLine width="73%" /></div><p className="mt-8 text-xs text-muted-foreground">Nenhum dado foi enviado. Esta conta acontece no seu navegador.</p></div></main></div>;
}

function SkeletonLine({ width }: { width: string }) { return <div className="h-3 animate-pulse rounded-full bg-secondary" style={{ width }} />; }

function Comparison({ data, comparisons, onBack }: { data: SimulationData; comparisons: ScenarioComparison[]; onBack: () => void }) {
  const selected = comparisons.find((item) => item.reason === data.reason);
  return <div className="instrument-shell grain min-h-[100dvh]"><TopBar back onBack={onBack} label="comparação educativa" /><main className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:px-8 sm:pt-10">
    <div className="rise-in"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">quatro possibilidades</p><h1 className="mt-4 max-w-3xl font-serif text-4xl font-bold leading-tight tracking-[-.04em] text-foreground sm:text-5xl">Veja como o motivo da saída<br /><span className="text-primary">muda a estimativa.</span></h1><p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">Usamos exatamente as mesmas datas, remuneração e detalhes que você informou. A modalidade original fica marcada para facilitar a leitura.</p></div>
    <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-4">{comparisons.map((item) => <article key={item.reason} className={`rounded-2xl border p-5 ${item.reason === data.reason ? 'border-primary bg-primary/10 shadow-[0_12px_35px_hsl(var(--primary)/.1)]' : 'border-border bg-card/55'}`}><div className="flex min-h-12 items-start justify-between gap-3"><h2 className="text-sm font-bold leading-snug text-foreground">{item.title}</h2>{item.reason === data.reason && <span className="shrink-0 rounded-full border border-primary/40 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-primary">informado</span>}</div><p className="mt-5 font-mono text-2xl font-medium tracking-tight text-accent">{formatBRL(item.result.netTotal)}</p><p className="mt-1 text-[11px] text-muted-foreground">valor líquido estimado</p><div className="mt-5 space-y-3 border-t border-border pt-4"><CompareRow label="Verbas brutas" value={item.result.grossTotal} /><CompareRow label="Descontos" value={-item.result.deductions} muted={!item.result.deductions} /><CompareRow label="Aviso prévio" value={item.result.noticePay} muted={!item.result.noticePay} /><CompareRow label="Férias + 13º" value={item.result.accruedVacation + item.result.proportionalVacation + item.result.thirteenth} /></div><div className="mt-5 flex items-center justify-between border-t border-dashed border-accent/30 pt-3"><span className="text-[11px] text-muted-foreground">Multa FGTS</span><strong className="font-mono text-sm text-accent">{formatBRL(item.result.fgtsFine)}</strong></div></article>)}</div>
    {selected && <div className="mt-6 rounded-xl border border-border bg-card/40 p-4 text-xs leading-relaxed text-muted-foreground"><Info className="mr-2 inline h-4 w-4 text-accent" />O cenário marcado usa o motivo escolhido originalmente. Esta comparação é educativa: verbas reais podem depender de documentos, convenções coletivas, saldo efetivo e regras aplicáveis ao caso.</div>}
    <div className="mt-8 flex justify-center"><button onClick={onBack} className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold text-foreground hover:bg-secondary"><ArrowLeft className="h-4 w-4" /> Voltar ao resultado</button></div>
  </main></div>;
}

function CompareRow({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return <div className={`flex items-center justify-between gap-2 text-xs ${muted ? 'opacity-45' : ''}`}><span className="text-muted-foreground">{label}</span><span className="font-mono text-foreground">{formatBRL(value)}</span></div>;
}

function Result({ data, result, onNew, onHome, onCompare }: { data: SimulationData; result: CalculationResult; onNew: () => void; onHome: () => void; onCompare: () => void }) {
  const [memoryOpen, setMemoryOpen] = useState(false);
  const share = async () => {
    const text = `Minha estimativa de rescisão: ${formatBRL(result.grossTotal)} + ${formatBRL(result.fgtsFine)} de multa do FGTS.`;
    if (navigator.share) await navigator.share({ title: 'Minha estimativa · W Rescisão', text }).catch(() => undefined);
    else { await navigator.clipboard?.writeText(text); alert('Resumo copiado para a área de transferência.'); }
  };
  return <div className="instrument-shell grain min-h-[100dvh]"><TopBar back onBack={onHome} label="estimativa concluída" /><main className="mx-auto max-w-3xl px-5 pb-20 pt-4 sm:px-8 sm:pt-10"><Stepper current={3} /><div className="mt-12 rise-in"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-primary">resultado da estimativa</p><h1 className="mt-4 max-w-2xl font-serif text-4xl font-bold leading-tight tracking-[-.04em] text-foreground sm:text-5xl">Agora você sabe<br /><span className="text-primary">o tamanho da saída.</span></h1><p className="mt-3 text-sm text-muted-foreground">Uma leitura aproximada com base nas informações que você trouxe.</p></div><section className="mt-9 overflow-hidden rounded-2xl border border-primary/35 bg-card shadow-[0_20px_60px_hsl(var(--background)/.35)]"><div className="border-b border-border bg-primary/10 p-5 sm:p-7"><div className="flex items-center justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">valor líquido estimado</p><p className="mt-2 font-mono text-3xl font-medium tracking-tight text-foreground sm:text-4xl" data-testid="text-gross-total">{formatBRL(result.netTotal)}</p></div><div className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 font-mono text-[10px] text-accent">estimativa</div></div><p className="mt-3 text-xs text-muted-foreground">Depois dos descontos estimados. Verbas brutas: {formatBRL(result.grossTotal)}.</p></div><div className="space-y-3 p-5 sm:p-7"><ResultRow label="Vencimentos" value={result.grossTotal} /><ResultRow label="Descontos estimados" value={-result.deductions} muted={!result.deductions} /><ResultRow label="Saldo de salário" value={result.salaryBalance} /><ResultRow label="Aviso prévio" value={result.noticePay} muted={!result.noticePay} /><ResultRow label="Férias vencidas e proporcionais" value={result.accruedVacation + result.proportionalVacation} /><ResultRow label="13º salário proporcional" value={result.thirteenth} /></div>{result.fgtsFine > 0 && <div className="flex items-center justify-between border-t border-dashed border-accent/35 bg-accent/5 px-5 py-4 sm:px-7"><span><span className="block text-sm font-semibold text-accent">Multa rescisória do FGTS</span><span className="mt-1 block text-[11px] text-muted-foreground">não incluída nas verbas acima</span></span><strong className="font-mono text-lg text-accent" data-testid="text-fgts-fine">{formatBRL(result.fgtsFine)}</strong></div>}</section><div className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-card/40 p-4"><div className={`mt-0.5 h-2.5 w-2.5 rounded-full ${result.confidence === 'boa' ? 'bg-chart-3' : 'bg-accent'}`} /><div><p className="text-xs font-semibold text-foreground">Nível de confiança: {result.confidence === 'boa' ? 'bom' : 'aproximado'}</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{result.confidence === 'boa' ? 'Você informou o saldo do FGTS e não há remuneração variável.' : 'Incluímos o que você informou. O valor real pode mudar com médias, descontos e convenções.'}</p></div></div><Memory result={result} open={memoryOpen} onToggle={() => setMemoryOpen(!memoryOpen)} /><div className="mt-8 grid gap-2 sm:grid-cols-4"><button onClick={() => window.print()} data-testid="button-print-result" className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-secondary"><Printer className="h-4 w-4" /> Imprimir</button><button onClick={share} data-testid="button-share-result" className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-secondary"><Share2 className="h-4 w-4" /> Compartilhar</button><button onClick={onCompare} data-testid="button-compare-scenarios" className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-accent/50 text-xs font-bold text-accent hover:bg-accent/10"><Scale className="h-4 w-4" /> Comparar cenários</button><button onClick={onNew} data-testid="button-new-simulation" className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-xs font-bold text-primary-foreground hover:-translate-y-0.5"><RotateCcw className="h-4 w-4" /> Nova simulação</button></div><p className="mt-8 flex justify-center text-center text-[11px] text-muted-foreground"><Info className="mr-1.5 h-3.5 w-3.5 text-accent" />Isto é uma estimativa educativa, não substitui orientação profissional.</p></main></div>;
}

function ResultRow({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return <div className={`flex items-center gap-3 text-sm ${muted ? 'opacity-45' : ''}`}><span className="shrink-0 text-muted-foreground">{label}</span><span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-muted-foreground/35" /><span className="shrink-0 font-mono text-foreground">{formatBRL(value)}</span></div>;
}

function Memory({ result, open, onToggle }: { result: CalculationResult; open: boolean; onToggle: () => void }) {
  return <><section className="mt-4 overflow-hidden rounded-xl border border-border bg-card/35"><button onClick={onToggle} data-testid="button-toggle-memory" aria-expanded={open} className="focus-ring flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-secondary/50"><span><span className="flex items-center gap-2 text-sm font-semibold text-foreground"><FileText className="h-4 w-4 text-accent" /> Memória de cálculo</span><span className="mt-1 block text-[11px] text-muted-foreground">Veja de onde saiu cada número.</span></span><ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} /></button>{open && <div className="border-t border-border px-4 pb-4 rise-in"><div className="divide-y divide-border">{result.rows.map((row) => <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="text-xs font-semibold text-foreground">{row.label}</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{row.formula}</p></div><span className="font-mono text-sm text-accent">{formatBRL(row.value)}</span></div>)}</div><div className="mt-2 flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />A conta considera regras gerais da CLT e pode não refletir acordos coletivos, descontos ou situações específicas.</div></div>}</section><div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 p-4 text-center"><p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-accent"><AlertTriangle className="h-4 w-4 animate-pulse text-orange-500" aria-hidden="true" />Aviso importante</p><p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">O site W RESCISÃO é um serviço gratuito de referência e verificação de cálculos. Não substitui um profissional habilitado. Ao utilizá-lo, você o faz por sua conta e risco, e reconhece que não nos responsabilizamos por danos resultantes dessa utilização.</p></div></>;
}