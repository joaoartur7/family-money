import type { AppContext } from "@/lib/auth";
import { FREE_LIMITS } from "@/lib/billing/plans";
import { db } from "@/lib/db";
import {
  getAccountsBalanceSeries,
  getCategoryBreakdown,
  getFlowSeries,
  getMemberBreakdown,
  getNetWorthSeries,
  transactionInclude,
  type SeriesBuckets,
} from "@/lib/finance";
import type { MemberView } from "@/lib/member-view";
import { freeHistoryStart } from "@/lib/limits";
import {
  addDaysISO,
  addMonths,
  addMonthsToISODate,
  capitalize,
  currentMonth,
  dayRange,
  daysBetween,
  diffInDays,
  formatDate,
  formatLongDay,
  isValidISODate,
  isValidMonth,
  lastDayOfMonth,
  monthAbbr,
  monthLabel,
  monthOf,
  monthShortLabel,
  monthsBetween,
  toISODate,
  todayISO,
} from "@/lib/dates";

/** Períodos dos relatórios. O primeiro é o único liberado no plano Grátis. */
export const REPORT_PERIODS = [
  { value: String(FREE_LIMITS.reportMonths), label: `${FREE_LIMITS.reportMonths} meses` },
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
  { value: "ano", label: "Este ano" },
  { value: "mes", label: "Um mês" },
  { value: "personalizado", label: "Personalizado" },
] as const;

/** Período do relatório: de `from` até `to`, datas "YYYY-MM-DD" (inclusive). */
export type ReportPeriod = { key: string; from: string; to: string };

type Param = string | string[] | null | undefined;
/** Parâmetros de URL: ?periodo=3|6|12|ano|mes|personalizado, &mes=YYYY-MM, &de=&ate=YYYY-MM-DD. */
export type ReportPeriodParams = { periodo?: Param; mes?: Param; de?: Param; ate?: Param };

const firstValue = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? undefined;

/** Data aceita em relatórios e exportações ("YYYY-MM-DD", de 1970 a 2100). */
export function isReportDate(value: unknown): value is string {
  return isValidISODate(value) && value >= "1970-01-01" && value <= "2100-12-31";
}

/** Maior período personalizado aceito, em anos. */
const MAX_CUSTOM_YEARS = 10;

function wholeMonths(key: string, fromMonth: string, toMonth: string): ReportPeriod {
  return { key, from: `${fromMonth}-01`, to: lastDayOfMonth(toMonth) };
}

/**
 * Período pedido na URL. No plano Grátis, sempre os últimos meses liberados.
 * Personalizado: datas inválidas viram o mês atual até hoje; invertidas são
 * trocadas; mais de 10 anos é cortado no começo.
 */
export function resolveReportPeriod(params: ReportPeriodParams, limited: boolean): ReportPeriod {
  const month = currentMonth();
  if (limited) return wholeMonths(String(FREE_LIMITS.reportMonths), freeHistoryStart(month), month);
  const v = firstValue(params.periodo);
  if (v === "ano") return wholeMonths("ano", `${month.slice(0, 4)}-01`, month);
  if (v === "mes") {
    const m = firstValue(params.mes);
    const chosen = isValidMonth(m) && isReportDate(`${m}-01`) ? m : month;
    return wholeMonths("mes", chosen, chosen);
  }
  if (v === "personalizado") {
    const de = firstValue(params.de);
    const ate = firstValue(params.ate);
    let to = isReportDate(ate) ? ate : todayISO();
    let from = isReportDate(de) ? de : `${to.slice(0, 7)}-01`;
    if (from > to) [from, to] = [to, from];
    const earliest = addDaysISO(addMonthsToISODate(to, -12 * MAX_CUSTOM_YEARS), 1);
    if (from < earliest) from = earliest;
    return { key: "personalizado", from, to };
  }
  const n = v === "3" ? 3 : v === "12" ? 12 : 6;
  return wholeMonths(String(n), addMonths(month, -(n - 1)), month);
}

/** O período cobre só meses inteiros (do dia 1 ao último dia)? */
export function isWholeMonths(period: ReportPeriod) {
  return period.from.endsWith("-01") && period.to === lastDayOfMonth(period.to.slice(0, 7));
}

/** "Maio de 2026", "Julho de 2026 – dezembro de 2026" ou "15/03/2026 – 10/05/2026". */
export function periodLabel(period: ReportPeriod) {
  if (isWholeMonths(period)) {
    const a = period.from.slice(0, 7);
    const b = period.to.slice(0, 7);
    return a === b ? capitalize(monthLabel(a)) : `${capitalize(monthLabel(a))} – ${monthLabel(b)}`;
  }
  return period.from === period.to ? formatDate(period.from) : `${formatDate(period.from)} – ${formatDate(period.to)}`;
}

/** Parâmetros de URL do período (links, PDF), sem o "?". */
export function periodQuery(period: ReportPeriod) {
  if (period.key === "mes") return `periodo=mes&mes=${period.from.slice(0, 7)}`;
  if (period.key === "personalizado") return `periodo=personalizado&de=${period.from}&ate=${period.to}`;
  return `periodo=${period.key}`;
}

/** Trecho do nome do arquivo: "2026-05", "2026-07_2026-12" ou "2026-03-15_2026-05-10". */
export function periodFileName(period: ReportPeriod) {
  if (isWholeMonths(period)) {
    const a = period.from.slice(0, 7);
    const b = period.to.slice(0, 7);
    return a === b ? a : `${a}_${b}`;
  }
  return period.from === period.to ? period.from : `${period.from}_${period.to}`;
}

/** Até este número de dias, gráficos e histórico vão dia a dia; acima, mês a mês. */
export const DAILY_MAX_DAYS = 45;

/** Divide o período em dias ou meses, com os rótulos dos gráficos. */
function splitPeriod(period: ReportPeriod) {
  const days = diffInDays(period.from, period.to) + 1;
  const range = dayRange(period.from, period.to);
  if (days <= DAILY_MAX_DAYS) {
    const sameMonth = period.from.slice(0, 7) === period.to.slice(0, 7);
    const sameYear = period.from.slice(0, 4) === period.to.slice(0, 4);
    const buckets: SeriesBuckets = { keys: daysBetween(period.from, period.to), ...range, keyOf: toISODate };
    return {
      granularity: "day" as const,
      days,
      buckets,
      label: (k: string) => (sameMonth ? String(Number(k.slice(8))) : `${k.slice(8)}/${k.slice(5, 7)}`),
      // "Sexta-feira, 05 de dezembro" (com o ano se o período passar de um ano para o outro).
      fullLabel: (k: string) => `${capitalize(formatLongDay(k))}${sameYear ? "" : ` de ${k.slice(0, 4)}`}`,
    };
  }
  const keys = monthsBetween(period.from.slice(0, 7), period.to.slice(0, 7));
  const buckets: SeriesBuckets = { keys, ...range, keyOf: monthOf };
  return {
    granularity: "month" as const,
    days,
    buckets,
    label: (k: string) => (keys.length > 6 ? monthShortLabel(k) : monthAbbr(k)),
    fullLabel: (k: string) => capitalize(monthLabel(k)),
  };
}

/**
 * Tudo o que a página de Relatórios e o PDF mostram, para o espaço ativo.
 * Com um membro escolhido (família): só os lançamentos em que ele é o
 * responsável, e o patrimônio vira o saldo das contas de que ele é titular.
 */
export async function getReportData(ctx: AppContext, period: ReportPeriod, view?: MemberView) {
  const { granularity, days, buckets, label, fullLabel } = splitPeriod(period);
  const range = { start: buckets.start, end: buckets.end };
  const memberId = view?.memberId ?? null;
  const byMember = memberId ? { memberId } : {};
  const memberAccounts = memberId
    ? await db.account.findMany({ where: { spaceId: ctx.spaceId, ownerId: memberId }, select: { id: true } })
    : [];

  const [flows, balances, expenseCats, incomeCats, memberTotals, topExpenses] = await Promise.all([
    getFlowSeries(ctx.spaceId, buckets, byMember),
    memberId
      ? getAccountsBalanceSeries(
          ctx.spaceId,
          memberAccounts.map((a) => a.id),
          buckets,
        )
      : getNetWorthSeries(ctx.spaceId, buckets),
    getCategoryBreakdown(ctx.spaceId, range, "EXPENSE", byMember),
    getCategoryBreakdown(ctx.spaceId, range, "INCOME", byMember),
    ctx.isFamily && !memberId ? getMemberBreakdown(ctx.spaceId, range) : Promise.resolve(null),
    db.transaction.findMany({
      where: { spaceId: ctx.spaceId, type: "EXPENSE", date: { gte: range.start, lt: range.end }, ...byMember },
      include: transactionInclude,
      orderBy: { amountCents: "desc" },
      take: 8,
    }),
  ]);

  const series = flows.map((s) => ({ ...s, label: label(s.key), fullLabel: fullLabel(s.key) }));
  const netWorth = balances.map((n) => ({ ...n, label: label(n.key), fullLabel: fullLabel(n.key) }));
  const income = series.reduce((s, r) => s + r.income, 0);
  const expense = series.reduce((s, r) => s + r.expense, 0);
  const net = income - expense;
  // Média de gastos: por dia nos períodos curtos; por mês nos longos (meses
  // quebrados contam pelo número de dias).
  const perMonth = isWholeMonths(period) ? buckets.keys.length : days / 30.4375;
  const avgUnit = granularity === "day" ? ("dia" as const) : ("mês" as const);
  const avgExpense = Math.round(expense / Math.max(1, avgUnit === "dia" ? days : perMonth));

  const members = memberTotals
    ? ctx.members
        .map((m) => ({ label: m.name.split(" ")[0], value: memberTotals.get(m.id)?.expense ?? 0, color: m.color }))
        .filter((m) => m.value > 0)
        .sort((a, b) => b.value - a.value)
    : [];

  return {
    /** "day": gráficos e histórico dia a dia (até 45 dias); "month": mês a mês. */
    granularity,
    series,
    netWorth,
    /** Visão de um membro: o patrimônio é o saldo das contas dele (false se ele não for titular de nenhuma). */
    member: memberId ? { name: view!.label, hasAccounts: memberAccounts.length > 0 } : null,
    expenseCats,
    incomeCats,
    members,
    topExpenses,
    totals: {
      income,
      expense,
      net,
      savingsRate: income > 0 ? (net / income) * 100 : null,
      avgExpense,
      avgUnit,
    },
  };
}

export type ReportData = Awaited<ReturnType<typeof getReportData>>;
