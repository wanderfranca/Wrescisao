import { Info } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode } from 'react';

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <div className="space-y-2"><div className="flex items-baseline justify-between gap-3"><label className="text-sm font-semibold text-foreground">{label}</label>{hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}</div>{children}{error && <p className="text-xs text-destructive" role="alert">{error}</p>}</div>;
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`h-12 w-full rounded-xl border border-input bg-background/70 px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 ${className}`} />;
}

function formatCurrencyInput(value: string | number | readonly string[] | undefined) {
  if (value === undefined || value === '' || (typeof value === 'number' && value === 0)) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const cents = Number(digits) / 100;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents);
}

export function CurrencyInput({ value, onChange, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [displayValue, setDisplayValue] = useState(() => formatCurrencyInput(value));

  useEffect(() => {
    setDisplayValue(formatCurrencyInput(value));
  }, [value]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const digits = event.target.value.replace(/\D/g, '');
    const numericValue = digits ? (Number(digits) / 100).toFixed(2) : '';
    setDisplayValue(digits ? formatCurrencyInput(digits) : '');
    onChange?.({
      ...event,
      target: { ...event.target, value: numericValue },
      currentTarget: { ...event.currentTarget, value: numericValue },
    });
  };

  return <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">R$</span><Input {...props} value={displayValue} onChange={handleChange} inputMode="numeric" autoComplete="off" className="pl-10" /></div>;
}

export function Help({ children }: { children: ReactNode }) {
  return <div className="flex items-start gap-2 rounded-lg bg-secondary/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />{children}</div>;
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (value: boolean) => void; label: string; description: string }) {
  return <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} data-testid={`toggle-${label.toLowerCase().replaceAll(' ', '-')}`} className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card/55 p-3.5 text-left transition hover:border-primary/50">
    <span><span className="block text-sm font-semibold text-foreground">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{description}</span></span>
    <span className={`relative h-6 w-11 shrink-0 rounded-full p-1 transition-colors ${checked ? 'bg-primary' : 'bg-secondary'}`}><span className={`block h-4 w-4 rounded-full bg-foreground transition-transform ${checked ? 'translate-x-5 bg-primary-foreground' : 'translate-x-0'}`} /></span>
  </button>;
}