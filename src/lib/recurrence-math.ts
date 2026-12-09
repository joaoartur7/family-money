import {
  addMonths,
  addMonthsToISODate,
  daysInMonth,
  monthsBetween,
  splitMonth,
} from "@/lib/dates";

/**
 * Contas dos gastos que se repetem todo mês (assinaturas, contas do mês e
 * financiamentos). Funções puras: usadas no servidor e nos formulários.
 */

/** No máximo quantos meses para trás são lançados de uma vez. */
export const MAX_BACKFILL_MONTHS = 24;

/** Maior número de parcelas aceito num financiamento (50 anos). */
export const MAX_FINANCING_INSTALLMENTS = 600;

/** Meses que ainda faltam lançar (do mês seguinte ao último até o atual). */
export function monthsToGenerate(startMonth: string, lastMonth: string | null, currentMonth: string) {
  const floor = addMonths(currentMonth, -(MAX_BACKFILL_MONTHS - 1));
  let from = lastMonth ? addMonths(lastMonth, 1) : startMonth;
  if (from < startMonth) from = startMonth;
  if (from < floor) from = floor;
  return monthsBetween(from, currentMonth);
}

/** Quantos meses separam `month` do mês inicial (0 no próprio mês inicial). */
export function monthIndex(startMonth: string, month: string) {
  const a = splitMonth(startMonth);
  const b = splitMonth(month);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

/** Data da cobrança num mês: o dia da primeira cobrança (ou o último dia do mês). */
export function occurrenceDate(startISO: string, month: string) {
  return addMonthsToISODate(startISO, monthIndex(startISO.slice(0, 7), month));
}

/** "2027-02" + dia 31 -> "2027-02-28" */
export function dateInMonth(month: string, day: number) {
  const { year, month: m } = splitMonth(month);
  return `${month}-${String(Math.min(Math.max(1, day), daysInMonth(year, m))).padStart(2, "0")}`;
}

type AmountRule = { amountCents: number; installmentMode?: string | null; monthlyDecreaseCents?: number | null };

/** Valor da cobrança `index` meses depois da primeira (no SAC, cai um pouco todo mês). */
export function amountAt(r: AmountRule, index: number) {
  if (r.installmentMode === "SAC" && r.monthlyDecreaseCents) {
    return Math.max(1, r.amountCents - Math.max(0, index) * r.monthlyDecreaseCents);
  }
  return r.amountCents;
}

/**
 * Quanto a parcela cai por mês no SAC: a amortização (valor financiado ÷
 * parcelas) vezes os juros do mês. Juros em centésimos de % ao ano.
 */
export function sacMonthlyDecrease(financedCents: number, installments: number, annualRateBp: number) {
  if (financedCents <= 0 || installments <= 0 || annualRateBp <= 0) return 0;
  const monthlyRate = Math.pow(1 + annualRateBp / 10000, 1 / 12) - 1;
  return Math.round((financedCents / installments) * monthlyRate);
}

type FinancingRule = AmountRule & { installmentTotal: number; paidInstallmentsBefore: number };

/** Número da parcela que vence `index` meses depois da primeira lançada. */
export function installmentNumberAt(paidInstallmentsBefore: number, index: number) {
  return paidInstallmentsBefore + 1 + index;
}

/** Soma das parcelas de número `fromNumber` até a última. */
export function remainingFrom(r: FinancingRule, fromNumber: number) {
  let total = 0;
  for (let n = Math.max(fromNumber, r.paidInstallmentsBefore + 1); n <= r.installmentTotal; n++) {
    total += amountAt(r, n - r.paidInstallmentsBefore - 1);
  }
  return total;
}

/**
 * Sugestão de quanto já foi pago: entrada + parcelas pagas. No SAC as
 * parcelas antigas eram maiores, então cada uma soma a queda mensal.
 */
export function suggestedPaidBefore(params: {
  downPaymentCents: number;
  paidInstallments: number;
  nextAmountCents: number;
  monthlyDecreaseCents: number;
}) {
  const { downPaymentCents, paidInstallments: k, nextAmountCents: v, monthlyDecreaseCents: d } = params;
  return downPaymentCents + k * v + Math.round((d * k * (k + 1)) / 2);
}

/** "9,5" ou "9.5%" -> 950 (centésimos de %). */
export function parsePercentToBp(input: string | null | undefined): number | null {
  if (!input) return null;
  const clean = input.replace(/[%\s]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
