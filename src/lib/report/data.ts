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
  addMonths,
  capitalize,
  currentMonth,
  dayRange,
  daysBetween,
  diffInDays,
  formatDate,
  formatLongDay,
  isRangeDate,
  isValidMonth,
  lastDayOfMonth,
  monthAbbr,
  monthLabel,
  monthOf,
  monthShortLabel,
  resolveDateRange,
  dateFromISO,
  todayISO,
  monthsBetween,
  toISODate,
} from "@/lib/dates";

/** Períodos dos relatórios, na ordem da tela. */
export const REPORT_PERIODS = [
  { value: "mes", label: "1 mês" },
  { value: String(FREE_LIMITS.reportMonths), label: `${FREE_LIMITS.reportMonths} meses` },
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
  { value: "ano", label: "Este ano" },
  { value: "total", label: "Total" },
  { value: "personalizado", label: "Personalizado" },
] as const;

/** O único período liberado no plano Grátis (os últimos meses). */
export const FREE_REPORT_PERIOD = String(FREE_LIMITS.reportMonths);

/** Período do relatório: de `from` até `to`, datas "YYYY-MM-DD" (inclusive). */
export type ReportPeriod = { key: string; from: string; to: string };

type Param = string | string[] | null | undefined;
/** Parâmetros de URL: ?periodo=3|6|12|ano|total|mes|personalizado, &mes=YYYY-MM, &de=&ate=YYYY-MM-DD. */
export type ReportPeriodParams = { periodo?: Param; mes?: Param; de?: Param; ate?: Param };

const firstValue = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? undefined;

/** Data aceita em relatórios e exportações ("YYYY-MM-DD", de 1970 a 2100). */
export const isReportDate = isRangeDate;

function wholeMonths(key: string, fromMonth: string, toMonth: string): ReportPeriod {
  return { key, from: `${fromMonth}-01`, to: lastDayOfMonth(toMonth) };
}

/**
 * "Total": a conta inteira, do mês do primeiro lançamento até o mês atual (o
 * que vem depois ainda não foi pago nem recebido; os pendentes futuros entram
 * no quadro "A pagar / A receber"). Sem lançamentos: só o mês atual.
 */
export function totalPeriodBounds(first: string | null, today = todayISO()) {
  const month = today.slice(0, 7);
  const firstMonth = first && isRangeDate(first) ? first.slice(0, 7) : month;
  return { from: `${firstMonth < month ? firstMonth : month}-01`, to: lastDayOfMonth(month) };
}

/** Começo e fim do período "Total" do espaço (desde o primeiro lançamento). */
export async function getTotalBounds(spaceId: string) {
  const r = await db.transaction.aggregate({
    // Datas antes de 1970 (digitadas errado) não esticam o relatório.
    where: { spaceId, date: { gte: dateFromISO("1970-01-01") } },
    _min: { date: true },
  });
  return totalPeriodBounds(r._min.date ? toISODate(r._min.date) : null);
}

/**
 * Período pedido na URL. No plano Grátis, sempre os últimos meses liberados.
 * Personalizado: datas inválidas viram o mês atual até hoje; invertidas são
 * trocadas; mais de 10 anos é cortado no começo. Total: `totalBounds` (veja
 * `loadReportPeriod`).
 */
export function resolveReportPeriod(
  params: ReportPeriodParams,
  limited: boolean,
  totalBounds?: { from: string; to: string },
): ReportPeriod {
  const month = currentMonth();
  if (limited) return wholeMonths(FREE_REPORT_PERIOD, freeHistoryStart(month), month);
  const v = firstValue(params.periodo);
  if (v === "ano") return wholeMonths("ano", `${month.slice(0, 4)}-01`, month);
  if (v === "total") return { key: "total", ...(totalBounds ?? totalPeriodBounds(null)) };
  if (v === "mes") {
    const m = firstValue(params.mes);
    const chosen = isValidMonth(m) && isReportDate(`${m}-01`) ? m : month;
    return wholeMonths("mes", chosen, chosen);
  }
  if (v === "personalizado") {
    return { key: "personalizado", ...resolveDateRange(firstValue(params.de), firstValue(params.ate)) };
  }
  const n = v === "3" ? 3 : v === "12" ? 12 : 6;
  return wholeMonths(String(n), addMonths(month, -(n - 1)), month);
}

/** Como `resolveReportPeriod`, buscando no banco o começo e o fim do período "Total". */
export async function loadReportPeriod(spaceId: string, params: ReportPeriodParams, limited: boolean) {
  const wantsTotal = !limited && firstValue(params.periodo) === "total";
  return resolveReportPeriod(params, limited, wantsTotal ? await getTotalBounds(spaceId) : undefined);
}

/** O período cobre só meses inteiros (do dia 1 ao último dia)? */
export function isWholeMonths(period: ReportPeriod) {
  return period.from.endsWith("-01") && period.to === lastDayOfMonth(period.to.slice(0, 7));
}

/** "Maio de 2026", "Julho de 2026 – dezembro de 2026" ou "15/03/2026 – 10/05/2026". */
export function periodLabel(period: ReportPeriod): string {
  if (period.key === "total") return `Todo o período (${periodLabel({ ...period, key: "" }).toLowerCase()})`;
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

/** Link para Despesas ou Receitas com os mesmos lançamentos do período (ex.: o que falta pagar). */
export function periodTransactionsQuery(period: ReportPeriod) {
  if (period.key === "total") return "ver=total";
  if (period.key === "mes") return `mes=${period.from.slice(0, 7)}`;
  return `ver=personalizado&de=${period.from}&ate=${period.to}`;
}

/** Trecho do nome do arquivo: "2026-05", "2026-07_2026-12" ou "2026-03-15_2026-05-10". */
export function periodFileName(period: ReportPeriod) {
  if (period.key === "total") return "total";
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

/** Filtro por conta nos relatórios (?conta=<id>). */
export const ACCOUNT_PARAM = "conta";

export type AccountFilter = {
  /** Conta escolhida; null = todas. */
  account: { id: string; name: string } | null;
  /** Opções do seletor; null quando o espaço não tem contas. */
  options: { value: string; label: string }[] | null;
};

/** "Conta conjunta" fica como está; "Nubank" vira "Conta Nubank". */
export function accountLabel(name: string) {
  return /^conta\b/i.test(name.trim()) ? name : `Conta ${name}`;
}

/** Conta pedida na URL (precisa ser do espaço) e as opções do seletor. */
export async function resolveAccountFilter(spaceId: string, raw: Param): Promise<AccountFilter> {
  const accounts = await db.account.findMany({
    where: { spaceId },
    select: { id: true, name: true, archived: true },
    orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
  });
  const value = firstValue(raw);
  const found = (value && accounts.find((a) => a.id === value)) || null;
  return {
    account: found ? { id: found.id, name: found.name } : null,
    options: accounts.length
      ? [
          { value: "", label: "Todas as contas" },
          ...accounts.map((a) => ({ value: a.id, label: a.archived ? `${a.name} (arquivada)` : a.name })),
        ]
      : null,
  };
}

/**
 * Tudo o que a página de Relatórios e o PDF mostram, para o espaço ativo.
 * Com um membro escolhido (família): só os lançamentos em que ele é o
 * responsável, e o patrimônio vira o saldo das contas de que ele é titular.
 * Com uma conta escolhida: só as receitas e despesas lançadas nela (compras no
 * cartão ficam de fora) e o gráfico do patrimônio vira o saldo da conta.
 */
export async function getReportData(
  ctx: AppContext,
  period: ReportPeriod,
  view?: MemberView,
  account: AccountFilter["account"] = null,
) {
  const { granularity, days, buckets, label, fullLabel } = splitPeriod(period);
  const range = { start: buckets.start, end: buckets.end };
  const memberId = view?.memberId ?? null;
  const byMember = { ...(memberId ? { memberId } : {}), ...(account ? { accountId: account.id } : {}) };
  const memberAccounts = memberId
    ? await db.account.findMany({ where: { spaceId: ctx.spaceId, ownerId: memberId }, select: { id: true } })
    : [];

  // Receitas e despesas do relatório: só o que já foi recebido/pago. Num
  // pagamento parcial, a parte paga é um lançamento pago e o resto fica
  // pendente, então só a parte paga entra. O pendente aparece à parte.
  const done = { ...byMember, paid: true };
  // No "Total", o quadro de pendentes pega tudo o que falta, inclusive o que vence depois.
  const isTotal = period.key === "total";
  const pendingWhere = { spaceId: ctx.spaceId, paid: false, type: { in: ["INCOME" as const, "EXPENSE" as const] }, ...byMember };
  const [flows, balances, expenseCats, incomeCats, memberTotals, topExpenses, pendingRows, overdueRows] = await Promise.all([
    getFlowSeries(ctx.spaceId, buckets, done),
    account
      ? getAccountsBalanceSeries(ctx.spaceId, [account.id], buckets)
      : memberId
        ? getAccountsBalanceSeries(
            ctx.spaceId,
            memberAccounts.map((a) => a.id),
            buckets,
          )
        : getNetWorthSeries(ctx.spaceId, buckets),
    getCategoryBreakdown(ctx.spaceId, range, "EXPENSE", done),
    getCategoryBreakdown(ctx.spaceId, range, "INCOME", done),
    ctx.isFamily && !memberId
      ? getMemberBreakdown(ctx.spaceId, range, { paid: true, ...(account ? { accountId: account.id } : {}) })
      : Promise.resolve(null),
    db.transaction.findMany({
      where: { spaceId: ctx.spaceId, type: "EXPENSE", date: { gte: range.start, lt: range.end }, ...done },
      include: transactionInclude,
      orderBy: { amountCents: "desc" },
      take: 8,
    }),
    db.transaction.groupBy({
      by: ["type"],
      where: { ...pendingWhere, date: isTotal ? undefined : { gte: range.start, lt: range.end } },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    db.transaction.groupBy({
      by: ["type"],
      where: { ...pendingWhere, date: { gte: isTotal ? undefined : range.start, lt: dateFromISO(todayISO()) } },
      _count: { _all: true },
    }),
  ]);

  // O que ainda falta receber/pagar no período (e quanto disso já venceu).
  const pendingOf = (type: "INCOME" | "EXPENSE") => {
    const row = pendingRows.find((r) => r.type === type);
    return {
      cents: row?._sum.amountCents ?? 0,
      count: row?._count._all ?? 0,
      overdue: overdueRows.find((r) => r.type === type)?._count._all ?? 0,
    };
  };
  const pending = { income: pendingOf("INCOME"), expense: pendingOf("EXPENSE") };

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
    /** Relatório de uma conta: o gráfico do patrimônio mostra o saldo dela. */
    account,
    expenseCats,
    incomeCats,
    members,
    topExpenses,
    /** Pendentes do período (fora dos totais): a receber e a pagar. */
    pending,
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

/** Quantos lançamentos a lista de uma categoria mostra (os mais recentes). */
export const CATEGORY_TRANSACTIONS_LIMIT = 200;

/** Lançamento da lista de uma categoria nos Relatórios. */
export type CategoryTransaction = {
  id: string;
  /** "YYYY-MM-DD". */
  date: string;
  description: string;
  amountCents: number;
  category: string | null;
  /** Conta ou "Cartão X". */
  source: string | null;
  /** Responsável (na família toda). */
  member: string | null;
  /** "2/10" nas parcelas. */
  installment: string | null;
};

/**
 * Os lançamentos que formam uma linha de "Despesas por categoria" ou "Receitas
 * por origem": os mesmos filtros dos totais do relatório (período, só o que já
 * foi pago/recebido, membro e conta). `categoryIds`: null = sem categoria.
 */
export async function getCategoryTransactions(
  ctx: AppContext,
  period: ReportPeriod,
  type: "INCOME" | "EXPENSE",
  categoryIds: (string | null)[],
  view?: MemberView,
  account: AccountFilter["account"] = null,
) {
  const range = dayRange(period.from, period.to);
  const ids = categoryIds.filter((id): id is string => !!id);
  const where = {
    spaceId: ctx.spaceId,
    type,
    paid: true,
    date: { gte: range.start, lt: range.end },
    ...(view?.memberId ? { memberId: view.memberId } : {}),
    ...(account ? { accountId: account.id } : {}),
    OR: [...(ids.length ? [{ categoryId: { in: ids } }] : []), ...(categoryIds.includes(null) ? [{ categoryId: null }] : [])],
  };
  const [rows, sum] = await Promise.all([
    db.transaction.findMany({
      where,
      select: {
        id: true,
        date: true,
        description: true,
        amountCents: true,
        installmentNumber: true,
        installmentTotal: true,
        category: { select: { name: true } },
        account: { select: { name: true } },
        card: { select: { name: true } },
        member: { select: { name: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: CATEGORY_TRANSACTIONS_LIMIT,
    }),
    db.transaction.aggregate({ where, _sum: { amountCents: true }, _count: { _all: true } }),
  ]);
  const showMember = ctx.isFamily && !view?.memberId;
  const items: CategoryTransaction[] = rows.map((t) => ({
    id: t.id,
    date: toISODate(t.date),
    description: t.description,
    amountCents: t.amountCents,
    category: t.category?.name ?? null,
    source: t.card ? `Cartão ${t.card.name}` : (t.account?.name ?? null),
    member: showMember && t.member ? t.member.name.split(" ")[0] : null,
    installment: t.installmentTotal ? `${t.installmentNumber}/${t.installmentTotal}` : null,
  }));
  return { items, count: sum._count._all, totalCents: sum._sum.amountCents ?? 0 };
}

export type CategoryTransactions = Awaited<ReturnType<typeof getCategoryTransactions>>;
