import { Check } from 'lucide-react';

export const steps = ['Contrato', 'Remuneração', 'Detalhes', 'Resultado'];

export function Stepper({ current }: { current: number }) {
  return (
    <nav aria-label="Etapas da simulação" className="flex items-center gap-2" data-testid="nav-stepper">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <div className="flex min-w-0 flex-1 items-center gap-2" key={step}>
            <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-colors ${done ? 'border-primary bg-primary text-primary-foreground' : active ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-card text-muted-foreground'}`} aria-current={active ? 'step' : undefined}>
              {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
            </div>
            <span className={`hidden truncate text-[11px] font-medium sm:block ${active ? 'text-foreground' : 'text-muted-foreground'}`}>{step}</span>
            {index < steps.length - 1 && <div className={`h-px min-w-2 flex-1 ${done ? 'bg-primary/60' : 'bg-border'}`} />}
          </div>
        );
      })}
    </nav>
  );
}