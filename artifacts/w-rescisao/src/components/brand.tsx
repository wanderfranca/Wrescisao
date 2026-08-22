import { ArrowUpRight, ShieldCheck } from 'lucide-react';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" data-testid="brand-w-rescisao">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-[11px] bg-primary text-primary-foreground shadow-[0_8px_24px_hsl(var(--primary)/.2)]">
        <span className="font-serif text-xl font-bold leading-none">W</span>
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-accent" />
      </div>
      {!compact && <div><div className="font-serif text-[15px] font-bold tracking-tight text-foreground">W Rescisão</div><div className="font-mono text-[9px] uppercase tracking-[.16em] text-muted-foreground">clareza no fim do contrato</div></div>}
    </div>
  );
}

export function PrivacyNote({ subtle = false }: { subtle?: boolean }) {
  return (
    <div className={`flex items-start gap-2.5 ${subtle ? 'text-[11px]' : 'rounded-xl border border-border/70 bg-card/50 px-3.5 py-3 text-xs'} text-muted-foreground`} data-testid="status-privacy">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.8} />
      <span>Seus dados ficam só neste dispositivo. Não pedimos nome, CPF ou login.</span>
    </div>
  );
}

export function ExternalMark() {
  return <ArrowUpRight className="h-4 w-4" aria-hidden="true" />;
}