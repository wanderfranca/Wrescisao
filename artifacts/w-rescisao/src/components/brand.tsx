import { ArrowUpRight, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" data-testid="brand-w-rescisao">
      <div className="neon-logo relative flex h-10 w-10 items-center justify-center rounded-[12px] text-primary-foreground" aria-label="Logo WRescisão">
        <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="neon-w-gradient" x1="5" y1="4" x2="35" y2="36" gradientUnits="userSpaceOnUse">
              <stop stopColor="#7CF7FF" />
              <stop offset=".55" stopColor="#28E1F2" />
              <stop offset="1" stopColor="#A78BFA" />
            </linearGradient>
          </defs>
          <path d="M7 8.5 12.4 31h3.8L20 17.2 23.8 31h3.8L33 8.5" fill="none" stroke="url(#neon-w-gradient)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.2" />
          <path d="M30.5 5.5v4M28.5 7.5h4" stroke="#A78BFA" strokeLinecap="round" strokeWidth="1.4" />
        </svg>
        <span className="relative z-10 font-serif text-[17px] font-bold leading-none text-white">W</span>
      </div>
      {!compact && <div><div className="font-serif text-[15px] font-bold tracking-tight text-foreground">WRescisão</div><div className="font-mono text-[9px] uppercase tracking-[.16em] text-muted-foreground">clareza no fim do contrato</div></div>}
    </div>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted ? resolvedTheme !== 'light' : true;
  return <button
    type="button"
    onClick={() => setTheme(isDark ? 'light' : 'dark')}
    aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
    title={isDark ? 'Tema claro' : 'Tema escuro'}
    className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-foreground"
    data-testid="button-theme-toggle"
  >
    {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
  </button>;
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