export type Reason = 'sem-justa' | 'pedido' | 'acordo' | 'justa' | 'experiencia' | 'experiencia-empregador' | 'experiencia-empregado' | 'falecimento';
export type Notice = 'trabalhado' | 'indenizado' | 'dispensado' | 'descontado' | 'nao-aplica';

export type SimulationData = {
  reason: Reason;
  notice: Notice;
  admission: string;
  termination: string;
  salary: number;
  variablePay: number;
  vacationDays: number;
  dependents: number;
  fgtsBalance: number;
  includeFgts: boolean;
  thirteenthPaid: boolean;
  expectedContractEnd?: string;
};

export type CalculationResult = {
  salaryBalance: number;
  noticePay: number;
  accruedVacation: number;
  proportionalVacation: number;
  thirteenth: number;
  experienceCompensation: number;
  fgtsFine: number;
  grossTotal: number;
  deductions: number;
  netTotal: number;
  totalWithFgts: number;
  monthsWorked: number;
  confidence: 'boa' | 'aproximada';
  rows: { label: string; formula: string; value: number; note?: string }[];
};

export const reasonOptions: { value: Reason; title: string; description: string }[] = [
  { value: 'sem-justa', title: 'Dispensa sem justa causa', description: 'A empresa decidiu encerrar o contrato.' },
  { value: 'pedido', title: 'Pedido de demissão', description: 'Você decidiu sair da empresa.' },
  { value: 'justa', title: 'Justa causa', description: 'Rescisão motivada por falta grave.' },
  { value: 'experiencia', title: 'Término da experiência', description: 'O contrato chegou ao fim previsto.' },
  { value: 'experiencia-empregador', title: 'Experiência encerrada pela empresa', description: 'A empresa encerrou antes do prazo.' },
  { value: 'experiencia-empregado', title: 'Experiência encerrada por você', description: 'Você encerrou antes do prazo.' },
  { value: 'falecimento', title: 'Falecimento do empregado', description: 'Encerramento por falecimento.' },
];

export const comparisonReasons = ['pedido', 'sem-justa', 'acordo', 'justa'] as const satisfies readonly Reason[];

const comparisonTitles: Record<(typeof comparisonReasons)[number], string> = {
  pedido: 'Pedido de demissão',
  'sem-justa': 'Dispensa sem justa causa',
  acordo: 'Acordo entre as partes',
  justa: 'Justa causa',
};

export type ScenarioComparison = {
  reason: Reason;
  title: string;
  result: CalculationResult;
};

export function formatBRL(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

export function formatDateBR(value: string) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR').format(date);
}

export function monthsBetween(start: string, end: string) {
  const from = new Date(`${start}T12:00:00`);
  const to = new Date(`${end}T12:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return 0;
  return Math.max(1, Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.4375)));
}

export function calculate(data: SimulationData): CalculationResult {
  const base = data.salary + data.variablePay;
  const months = monthsBetween(data.admission, data.termination);
  const workedDays = Math.max(1, Math.min(30, new Date(`${data.termination}T12:00:00`).getDate()));
  const salaryBalance = (base / 30) * workedDays;
  const noticePay = data.notice === 'indenizado' && data.reason !== 'justa' && !data.reason.startsWith('experiencia') && data.reason !== 'falecimento' ? base : 0;
  const accruedVacation = data.vacationDays > 0 ? (base / 30) * data.vacationDays + base / 3 * (data.vacationDays / 30) : 0;
  const vacationMonths = Math.max(0, months % 12);
  const proportionalVacation = !['justa', 'experiencia-empregado'].includes(data.reason) ? (base / 12) * vacationMonths * 1.3333 : 0;
  const thirteenth = data.thirteenthPaid || data.reason === 'justa' ? 0 : (base / 12) * Math.max(1, vacationMonths);
  const expectedEnd = data.expectedContractEnd ? new Date(`${data.expectedContractEnd}T12:00:00`) : null;
  const termination = new Date(`${data.termination}T12:00:00`);
  const remainingDays = expectedEnd && expectedEnd > termination ? Math.ceil((expectedEnd.getTime() - termination.getTime()) / 86400000) : 0;
  const experienceCompensation = data.reason === 'experiencia-empregador' ? (base / 30) * remainingDays / 2 : 0;
  const inss = Math.min(grossTotalPlaceholder(base, workedDays, data.notice), 908.85);
  const deductions = inss + (data.notice === 'descontado' ? base : 0);
  const fgtsFine = data.includeFgts && data.reason === 'sem-justa' ? data.fgtsBalance * 0.4 : data.includeFgts && data.reason === 'acordo' ? data.fgtsBalance * 0.2 : 0;
  const grossTotal = salaryBalance + noticePay + accruedVacation + proportionalVacation + thirteenth + experienceCompensation;
  const rows = [
    { label: 'Saldo de salário', formula: `${workedDays} dias × ${formatBRL(base / 30)}`, value: salaryBalance },
    ...(noticePay ? [{ label: 'Aviso prévio indenizado', formula: '1 salário médio', value: noticePay }] : []),
    ...(accruedVacation ? [{ label: 'Férias vencidas + 1/3', formula: `${data.vacationDays} dias + adicional constitucional`, value: accruedVacation }] : []),
    ...(proportionalVacation ? [{ label: 'Férias proporcionais + 1/3', formula: `${vacationMonths}/12 avos`, value: proportionalVacation }] : []),
    ...(thirteenth ? [{ label: '13º salário proporcional', formula: `${Math.max(1, vacationMonths)}/12 avos`, value: thirteenth }] : []),
    ...(experienceCompensation ? [{ label: 'Indenização por rescisão antecipada', formula: `${remainingDays} dias restantes ÷ 2`, value: experienceCompensation, note: 'Estimativa baseada no período restante.' }] : []),
  ];
  return {
    salaryBalance, noticePay, accruedVacation, proportionalVacation, thirteenth, experienceCompensation, fgtsFine,
    grossTotal, deductions, netTotal: Math.max(0, grossTotal - deductions), totalWithFgts: grossTotal + fgtsFine, monthsWorked: months,
    confidence: data.includeFgts && data.variablePay === 0 ? 'boa' : 'aproximada',
    rows,
  };
}

export function compareScenarios(data: SimulationData): ScenarioComparison[] {
  return comparisonReasons.map((reason) => {
    const notice: Notice = reason === 'pedido' ? 'trabalhado' : reason === 'justa' ? 'nao-aplica' : 'indenizado';
    const scenarioData = { ...data, reason, notice };
    return {
      reason,
      title: comparisonTitles[reason],
      result: calculate(scenarioData),
    };
  });
}

export function initialSimulation(): SimulationData {
  return {
    reason: 'sem-justa', notice: 'indenizado', admission: '2021-02-08',
    termination: new Date().toISOString().slice(0, 10), salary: 0, variablePay: 0,
    vacationDays: 0, dependents: 0, fgtsBalance: 0, includeFgts: false, thirteenthPaid: false,
  };
}

function grossTotalPlaceholder(base: number, workedDays: number, notice: Notice) {
  return (base / 30) * workedDays + (notice === 'indenizado' ? base : 0);
}