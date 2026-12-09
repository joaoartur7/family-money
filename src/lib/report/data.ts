import type { AppContext } from "@/lib/auth";
import { FREE_LIMITS } from "@/lib/billing/plans";
import { db } from "@/lib/db";
import { getCategoryBreakdown, getMemberBreakdown, getMonthlySeries, getNetWorthSeries, transactionInclude } from "@/lib/finance";
import { freeHistoryStart } from "@/lib/limits";
import { addMonths, capitalize, currentMonth, monthLabel, monthRange, monthsBetween } from "@/lib/dates";

/** Períodos dos relatórios. O primeiro é o único liberado no plano Grátis. */
export const REPORT_PERIODS = [
  { value: String(FREE_LIMITS.reportMonths), label: `${FREE_LIMITS.reportMonths} meses` },
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
  { value: "ano", label: "Este ano" },
] as const;

export type ReportPeriod = { key: string; from: string; to: string };

/** Período pedido (?periodo=); no plano Grátis, sempre os últimos meses liberados. */
export function resolveReportPeriod(value: string | string[] | undefined | null, limited: boolean): ReportPeriod {
  const month = currentMonth();
  if (limited) return { key: String(FREE_LIMITS.reportMonths), from: freeHistoryStart(month), to: month };
  const v = Array.isArray(value) ? value[0] : value;
  if (v === "ano") return { key: "ano", from: `${month.slice(0, 4)}-01`, to: month };
  const n = v === "3" ? 3 : v === "12" ? 12 : 6;
  return { key: String(n), from: addMonths(month, -(n - 1)), to: month };
}

export function periodLabel(period: ReportPeriod) {
  return `${capitalize(monthLabel(period.from))} – ${monthLabel(period.to)}`;
}

/** Tudo o que a página de Relatórios e o PDF mostram, para o espaço ativo. */
export async function getReportData(ctx: AppContext, period: ReportPeriod) {
  const months = monthsBetween(period.from, period.to);
  const range = { start: monthRange(period.from).start, end: monthRange(period.to).end };

  const [series, netWorth, expenseCats, incomeCats, byMember, topExpenses] = await Promise.all([
    getMonthlySeries(ctx.spaceId, months),
    getNetWorthSeries(ctx.spaceId, months),
    getCategoryBreakdown(ctx.spaceId, range, "EXPENSE"),
    getCategoryBreakdown(ctx.spaceId, range, "INCOME"),
    ctx.isFamily ? getMemberBreakdown(ctx.spaceId, range) : Promise.resolve(null),
    db.transaction.findMany({
      where: { spaceId: ctx.spaceId, type: "EXPENSE", date: { gte: range.start, lt: range.end } },
      include: transactionInclude,
      orderBy: { amountCents: "desc" },
      take: 8,
    }),
  ]);

  const income = series.reduce((s, r) => s + r.income, 0);
  const expense = series.reduce((s, r) => s + r.expense, 0);
  const net = income - expense;

  const members = byMember
    ? ctx.members
        .map((m) => ({ label: m.name.split(" ")[0], value: byMember.get(m.id)?.expense ?? 0, color: m.color }))
        .filter((m) => m.value > 0)
        .sort((a, b) => b.value - a.value)
    : [];

  return {
    months,
    series,
    netWorth,
    expenseCats,
    incomeCats,
    members,
    topExpenses,
    totals: {
      income,
      expense,
      net,
      savingsRate: income > 0 ? (net / income) * 100 : null,
      avgExpense: Math.round(expense / Math.max(1, months.length)),
    },
  };
}

export type ReportData = Awaited<ReturnType<typeof getReportData>>;
