import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import {
  addMonths,
  dateFromISO,
  dayRange,
  invoiceDates,
  invoiceMonthFor,
  invoiceStatus,
  monthOf,
  monthRange,
  todayISO,
  type InvoiceStatus,
} from "@/lib/dates";

/* ------------------------------------------------------------------ */
/* Contas                                                               */
/* ------------------------------------------------------------------ */

/**
 * Saldo de cada conta = saldo inicial + receitas − despesas − transferências
 * enviadas + transferências recebidas − pagamentos de fatura.
 * Só lançamentos marcados como pagos/recebidos entram no saldo.
 */
export async function getAccountsWithBalances(spaceId: string) {
  const [accounts, byType, transfersIn, payments] = await Promise.all([
    db.account.findMany({ where: { spaceId }, orderBy: [{ archived: "asc" }, { createdAt: "asc" }] }),
    db.transaction.groupBy({
      by: ["accountId", "type"],
      where: { spaceId, paid: true, accountId: { not: null } },
      _sum: { amountCents: true },
    }),
    db.transaction.groupBy({
      by: ["toAccountId"],
      where: { spaceId, paid: true, type: "TRANSFER", toAccountId: { not: null } },
      _sum: { amountCents: true },
    }),
    db.invoicePayment.groupBy({ by: ["accountId"], where: { spaceId }, _sum: { amountCents: true } }),
  ]);

  const delta = new Map<string, number>();
  const add = (id: string | null, v: number) => {
    if (!id) return;
    delta.set(id, (delta.get(id) ?? 0) + v);
  };
  for (const row of byType) {
    const v = row._sum.amountCents ?? 0;
    add(row.accountId, row.type === "INCOME" ? v : -v);
  }
  for (const row of transfersIn) add(row.toAccountId, row._sum.amountCents ?? 0);
  for (const row of payments) add(row.accountId, -(row._sum.amountCents ?? 0));

  return accounts.map((a) => ({ ...a, balanceCents: a.initialBalanceCents + (delta.get(a.id) ?? 0) }));
}

export type AccountWithBalance = Awaited<ReturnType<typeof getAccountsWithBalances>>[number];

/* ------------------------------------------------------------------ */
/* Cartões de crédito                                                   */
/* ------------------------------------------------------------------ */

export type InvoiceSummary = {
  month: string;
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  closingISO: string;
  dueISO: string;
  status: InvoiceStatus;
};

export async function getCardsSummary(spaceId: string, today = todayISO()) {
  const [cards, charges, payments] = await Promise.all([
    db.creditCard.findMany({
      where: { spaceId },
      include: {
        holder: { select: { id: true, name: true, color: true } },
        paymentAccount: { select: { id: true, name: true } },
      },
      orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
    }),
    db.transaction.groupBy({
      by: ["cardId", "invoiceMonth"],
      where: { spaceId, type: "EXPENSE", cardId: { not: null } },
      _sum: { amountCents: true },
    }),
    db.invoicePayment.groupBy({ by: ["cardId", "month"], where: { spaceId }, _sum: { amountCents: true } }),
  ]);

  return cards.map((card) => {
    const months = new Map<string, { total: number; paid: number }>();
    for (const row of charges) {
      if (row.cardId !== card.id || !row.invoiceMonth) continue;
      const m = months.get(row.invoiceMonth) ?? { total: 0, paid: 0 };
      m.total += row._sum.amountCents ?? 0;
      months.set(row.invoiceMonth, m);
    }
    for (const row of payments) {
      if (row.cardId !== card.id) continue;
      const m = months.get(row.month) ?? { total: 0, paid: 0 };
      m.paid += row._sum.amountCents ?? 0;
      months.set(row.month, m);
    }

    const toSummary = (month: string): InvoiceSummary => {
      const m = months.get(month) ?? { total: 0, paid: 0 };
      const { closingISO, dueISO } = invoiceDates(month, card.closingDay, card.dueDay);
      return {
        month,
        totalCents: m.total,
        paidCents: m.paid,
        remainingCents: Math.max(0, m.total - m.paid),
        closingISO,
        dueISO,
        status: invoiceStatus({
          invoiceMonth: month,
          closingDay: card.closingDay,
          dueDay: card.dueDay,
          totalCents: m.total,
          paidCents: m.paid,
          today,
        }),
      };
    };

    let totalCharges = 0;
    let totalPaid = 0;
    for (const m of months.values()) {
      totalCharges += m.total;
      totalPaid += m.paid;
    }
    const usedCents = Math.max(0, totalCharges - totalPaid);
    const openMonth = invoiceMonthFor(today, card.closingDay, card.dueDay);
    const current = toSummary(openMonth);

    // Fatura que pede atenção: a mais antiga fechada/vencida ainda não paga.
    const due = [...months.keys()]
      .filter((m) => m < openMonth)
      .sort()
      .map(toSummary)
      .find((inv) => inv.remainingCents > 0);

    return {
      ...card,
      usedCents,
      availableCents: Math.max(0, card.limitCents - usedCents),
      current,
      due: due ?? null,
      invoiceFor: toSummary,
    };
  });
}

export type CardSummary = Awaited<ReturnType<typeof getCardsSummary>>[number];

/* ------------------------------------------------------------------ */
/* Totais e séries                                                      */
/* ------------------------------------------------------------------ */

/** Totais de receitas e despesas de um mês (pagos, pendentes e quantidades). */
export async function getMonthTotals(spaceId: string, month: string, extra: Prisma.TransactionWhereInput = {}) {
  return getRangeTotals(spaceId, monthRange(month), extra);
}

/** Totais de receitas e despesas no intervalo [start, end). */
export async function getRangeTotals(spaceId: string, range: { start: Date; end: Date }, extra: Prisma.TransactionWhereInput = {}) {
  const rows = await db.transaction.groupBy({
    by: ["type", "paid"],
    where: { spaceId, date: { gte: range.start, lt: range.end }, type: { in: ["INCOME", "EXPENSE"] }, ...extra },
    _sum: { amountCents: true },
    _count: { _all: true },
  });
  const out = {
    income: 0,
    expense: 0,
    incomePending: 0,
    expensePending: 0,
    incomeCount: 0,
    expenseCount: 0,
    incomePendingCount: 0,
    expensePendingCount: 0,
  };
  for (const r of rows) {
    const v = r._sum.amountCents ?? 0;
    if (r.type === "INCOME") {
      out.income += v;
      out.incomeCount += r._count._all;
      if (!r.paid) {
        out.incomePending += v;
        out.incomePendingCount += r._count._all;
      }
    } else {
      out.expense += v;
      out.expenseCount += r._count._all;
      if (!r.paid) {
        out.expensePending += v;
        out.expensePendingCount += r._count._all;
      }
    }
  }
  return out;
}

export async function getMonthlySeries(spaceId: string, months: string[], extra: Prisma.TransactionWhereInput = {}) {
  if (months.length === 0) return [];
  const start = monthRange(months[0]).start;
  const end = monthRange(months[months.length - 1]).end;
  const txs = await db.transaction.findMany({
    where: { spaceId, date: { gte: start, lt: end }, type: { in: ["INCOME", "EXPENSE"] }, ...extra },
    select: { type: true, amountCents: true, date: true },
  });
  const map = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0 }]));
  for (const t of txs) {
    const row = map.get(monthOf(t.date));
    if (!row) continue;
    if (t.type === "INCOME") row.income += t.amountCents;
    else row.expense += t.amountCents;
  }
  return months.map((m) => {
    const r = map.get(m)!;
    return { ...r, net: r.income - r.expense };
  });
}

/**
 * Períodos de um gráfico (dias ou meses) dentro de [start, end). `keyOf` diz
 * em qual período cai cada data (ex.: `monthOf` ou `toISODate`).
 */
export type SeriesBuckets = { keys: string[]; start: Date; end: Date; keyOf: (date: Date) => string };

/** Receitas e despesas em cada período (dia ou mês) do intervalo. */
export async function getFlowSeries(spaceId: string, b: SeriesBuckets, extra: Prisma.TransactionWhereInput = {}) {
  if (b.keys.length === 0) return [];
  const txs = await db.transaction.findMany({
    where: { spaceId, date: { gte: b.start, lt: b.end }, type: { in: ["INCOME", "EXPENSE"] }, ...extra },
    select: { type: true, amountCents: true, date: true },
  });
  const map = new Map(b.keys.map((key) => [key, { key, income: 0, expense: 0 }]));
  for (const t of txs) {
    const row = map.get(b.keyOf(t.date));
    if (!row) continue;
    if (t.type === "INCOME") row.income += t.amountCents;
    else row.expense += t.amountCents;
  }
  return b.keys.map((key) => {
    const r = map.get(key)!;
    return { ...r, net: r.income - r.expense };
  });
}

/**
 * Evolução do patrimônio: saldos iniciais + (receitas − despesas) acumuladas
 * até o fim de cada período (o último termina no fim do intervalo).
 * Transferências e pagamentos de fatura se anulam.
 */
export async function getNetWorthSeries(spaceId: string, b: SeriesBuckets) {
  if (b.keys.length === 0) return [];
  const paidFlows = { spaceId, paid: true, type: { in: ["INCOME" as const, "EXPENSE" as const] } };
  const [initial, before, txs] = await Promise.all([
    db.account.aggregate({ where: { spaceId }, _sum: { initialBalanceCents: true } }),
    db.transaction.groupBy({ by: ["type"], where: { ...paidFlows, date: { lt: b.start } }, _sum: { amountCents: true } }),
    db.transaction.findMany({
      where: { ...paidFlows, date: { gte: b.start, lt: b.end } },
      select: { type: true, amountCents: true, date: true },
    }),
  ]);
  let running = initial._sum.initialBalanceCents ?? 0;
  for (const r of before) running += r.type === "INCOME" ? (r._sum.amountCents ?? 0) : -(r._sum.amountCents ?? 0);
  const delta = new Map(b.keys.map((key) => [key, 0]));
  for (const t of txs) {
    const key = b.keyOf(t.date);
    if (delta.has(key)) delta.set(key, delta.get(key)! + (t.type === "INCOME" ? t.amountCents : -t.amountCents));
  }
  return b.keys.map((key) => {
    running += delta.get(key)!;
    return { key, value: running };
  });
}

/**
 * Saldo somado de algumas contas no fim de cada período (ex.: as contas de que
 * um membro é titular): saldos iniciais + receitas − despesas − transferências
 * enviadas + recebidas − pagamentos de fatura, só o que foi pago/recebido.
 */
export async function getAccountsBalanceSeries(spaceId: string, accountIds: string[], b: SeriesBuckets) {
  if (b.keys.length === 0) return [];
  if (accountIds.length === 0) return b.keys.map((key) => ({ key, value: 0 }));
  const ids = new Set(accountIds);
  const [initial, txs, payments] = await Promise.all([
    db.account.aggregate({ where: { spaceId, id: { in: accountIds } }, _sum: { initialBalanceCents: true } }),
    db.transaction.findMany({
      where: {
        spaceId,
        paid: true,
        date: { lt: b.end },
        OR: [{ accountId: { in: accountIds } }, { toAccountId: { in: accountIds } }],
      },
      select: { type: true, amountCents: true, date: true, accountId: true, toAccountId: true },
    }),
    db.invoicePayment.findMany({
      where: { spaceId, accountId: { in: accountIds }, date: { lt: b.end } },
      select: { amountCents: true, date: true },
    }),
  ]);

  const delta = new Map(b.keys.map((key) => [key, 0]));
  let running = initial._sum.initialBalanceCents ?? 0;
  const add = (date: Date, v: number) => {
    if (date < b.start) running += v;
    else {
      const key = b.keyOf(date);
      if (delta.has(key)) delta.set(key, delta.get(key)! + v);
    }
  };
  for (const t of txs) {
    const fromMine = t.accountId != null && ids.has(t.accountId);
    const toMine = t.toAccountId != null && ids.has(t.toAccountId);
    if (t.type === "INCOME" && fromMine) add(t.date, t.amountCents);
    else if (t.type === "EXPENSE" && fromMine) add(t.date, -t.amountCents);
    else if (t.type === "TRANSFER") add(t.date, (toMine ? t.amountCents : 0) - (fromMine ? t.amountCents : 0));
  }
  for (const p of payments) add(p.date, -p.amountCents);
  return b.keys.map((key) => {
    running += delta.get(key)!;
    return { key, value: running };
  });
}

export type CategorySlice = {
  id: string | null;
  name: string;
  color: string;
  icon: string;
  totalCents: number;
  count: number;
};

export async function getCategoryBreakdown(
  spaceId: string,
  range: { start: Date; end: Date },
  type: "INCOME" | "EXPENSE",
  extra: Prisma.TransactionWhereInput = {},
): Promise<CategorySlice[]> {
  const [rows, categories] = await Promise.all([
    db.transaction.groupBy({
      by: ["categoryId"],
      where: { spaceId, type, date: { gte: range.start, lt: range.end }, ...extra },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    db.category.findMany({ where: { spaceId } }),
  ]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  return rows
    .map((r) => {
      const c = r.categoryId ? byId.get(r.categoryId) : undefined;
      return {
        id: r.categoryId,
        name: c?.name ?? "Sem categoria",
        color: c?.color ?? "#9a9aa2",
        icon: c?.icon ?? "tag",
        totalCents: r._sum.amountCents ?? 0,
        count: r._count._all,
      };
    })
    .filter((r) => r.totalCents > 0)
    .sort((a, b) => b.totalCents - a.totalCents);
}

export async function getMemberBreakdown(
  spaceId: string,
  range: { start: Date; end: Date },
  extra: Prisma.TransactionWhereInput = {},
) {
  const rows = await db.transaction.groupBy({
    by: ["memberId", "type"],
    where: { spaceId, date: { gte: range.start, lt: range.end }, type: { in: ["INCOME", "EXPENSE"] }, ...extra },
    _sum: { amountCents: true },
  });
  const out = new Map<string | null, { income: number; expense: number }>();
  for (const r of rows) {
    const cur = out.get(r.memberId) ?? { income: 0, expense: 0 };
    if (r.type === "INCOME") cur.income += r._sum.amountCents ?? 0;
    else cur.expense += r._sum.amountCents ?? 0;
    out.set(r.memberId, cur);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Lançamentos                                                          */
/* ------------------------------------------------------------------ */

export const transactionInclude = {
  category: { select: { id: true, name: true, icon: true, color: true } },
  account: { select: { id: true, name: true, color: true } },
  toAccount: { select: { id: true, name: true, color: true } },
  card: { select: { id: true, name: true, color: true } },
  member: { select: { id: true, name: true, color: true } },
  recurrence: { select: { id: true, active: true, kind: true } },
  /** Partes já pagas/recebidas deste lançamento (pagamento parcial). */
  parts: { where: { paid: true }, select: { amountCents: true } },
  partOf: { select: { paid: true } },
} satisfies Prisma.TransactionInclude;

export type TransactionRow = Prisma.TransactionGetPayload<{ include: typeof transactionInclude }>;

export type TransactionQuery = {
  type?: "INCOME" | "EXPENSE" | "TRANSFER";
  month?: string;
  categoryId?: string;
  memberId?: string;
  source?: string; // "acc:<id>" | "card:<id>"
  /** Só lançamentos que saem ou entram nestas contas (ex.: transferências de um membro). */
  accountIds?: string[];
  q?: string;
  status?: "paid" | "pending";
  /** Apenas lançamentos até esta data ("YYYY-MM-DD"), ex.: para ignorar parcelas futuras. */
  until?: string;
  /** Período personalizado: de `from` a `to` ("YYYY-MM-DD"), inclusive. */
  range?: { from: string; to: string };
};

export function transactionWhere(spaceId: string, opts: TransactionQuery): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { spaceId };
  if (opts.type) where.type = opts.type;
  if (opts.range) {
    const { start, end } = dayRange(opts.range.from, opts.range.to);
    where.date = { gte: start, lt: end };
  } else if (opts.month) {
    const { start, end } = monthRange(opts.month);
    where.date = { gte: start, lt: end };
  } else if (opts.until) {
    where.date = { lte: dateFromISO(opts.until) };
  }
  if (opts.categoryId) where.categoryId = opts.categoryId === "none" ? null : opts.categoryId;
  if (opts.memberId) where.memberId = opts.memberId;
  if (opts.source?.startsWith("acc:")) where.accountId = opts.source.slice(4);
  if (opts.source?.startsWith("card:")) where.cardId = opts.source.slice(5);
  if (opts.accountIds) where.OR = [{ accountId: { in: opts.accountIds } }, { toAccountId: { in: opts.accountIds } }];
  if (opts.q) where.description = { contains: opts.q, mode: "insensitive" };
  if (opts.status === "paid") where.paid = true;
  if (opts.status === "pending") where.paid = false;
  return where;
}

export async function listTransactions(
  spaceId: string,
  opts: TransactionQuery & {
    take?: number;
    /** "asc": mais antigos primeiro (ex.: o que falta pagar, do mais atrasado). Padrão: mais recentes. */
    order?: "asc" | "desc";
  },
) {
  const order = opts.order ?? "desc";
  return db.transaction.findMany({
    where: transactionWhere(spaceId, opts),
    include: transactionInclude,
    orderBy: [{ date: order }, { createdAt: order }],
    take: opts.take,
  });
}

/** Quantos lançamentos atendem aos filtros e a soma dos valores. */
export async function summarizeTransactions(spaceId: string, opts: TransactionQuery) {
  const r = await db.transaction.aggregate({
    where: transactionWhere(spaceId, opts),
    _sum: { amountCents: true },
    _count: { _all: true },
  });
  return { count: r._count._all, sumCents: r._sum.amountCents ?? 0 };
}

/** Contas a pagar/receber pendentes: vencidas ou nos próximos `days` dias. */
export async function getUpcomingPending(spaceId: string, days = 30, today = todayISO()) {
  const limit = dateFromISO(today);
  limit.setUTCDate(limit.getUTCDate() + days);
  return db.transaction.findMany({
    where: { spaceId, paid: false, type: { in: ["INCOME", "EXPENSE"] }, date: { lte: limit } },
    include: transactionInclude,
    orderBy: { date: "asc" },
    take: 8,
  });
}

/* ------------------------------------------------------------------ */
/* Orçamento                                                            */
/* ------------------------------------------------------------------ */

export async function getBudgetOverview(spaceId: string, month: string) {
  const range = monthRange(month);
  const [budgets, spentRows, categories] = await Promise.all([
    db.budget.findMany({ where: { spaceId, month }, include: { category: true } }),
    db.transaction.groupBy({
      by: ["categoryId"],
      where: { spaceId, type: "EXPENSE", date: { gte: range.start, lt: range.end } },
      _sum: { amountCents: true },
    }),
    db.category.findMany({ where: { spaceId, kind: "EXPENSE" }, orderBy: { name: "asc" } }),
  ]);
  const spent = new Map(spentRows.map((r) => [r.categoryId, r._sum.amountCents ?? 0]));

  const items = budgets
    .map((b) => {
      const spentCents = spent.get(b.categoryId) ?? 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        createdById: b.createdById,
        category: b.category,
        limitCents: b.limitCents,
        spentCents,
        pct: b.limitCents > 0 ? (spentCents / b.limitCents) * 100 : 0,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const budgeted = new Set(budgets.map((b) => b.categoryId));
  const unbudgeted = categories
    .filter((c) => !budgeted.has(c.id) && (spent.get(c.id) ?? 0) > 0)
    .map((c) => ({ category: c, spentCents: spent.get(c.id) ?? 0 }))
    .sort((a, b) => b.spentCents - a.spentCents);
  const uncategorized = spent.get(null) ?? 0;

  const totalLimit = items.reduce((s, i) => s + i.limitCents, 0);
  const totalSpentBudgeted = items.reduce((s, i) => s + i.spentCents, 0);
  const totalSpent = [...spent.values()].reduce((s, v) => s + v, 0);

  return { items, unbudgeted, uncategorized, totalLimit, totalSpentBudgeted, totalSpent, categories };
}

/* ------------------------------------------------------------------ */
/* Metas                                                                */
/* ------------------------------------------------------------------ */

export async function getGoals(spaceId: string) {
  const goals = await db.goal.findMany({
    where: { spaceId },
    include: {
      contributions: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: { user: { select: { id: true, name: true, color: true } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return goals.map((g) => {
    const savedCents = g.contributions.reduce((s, c) => s + c.amountCents, 0);
    return { ...g, savedCents, pct: g.targetCents > 0 ? (savedCents / g.targetCents) * 100 : 0 };
  });
}

export type GoalWithProgress = Awaited<ReturnType<typeof getGoals>>[number];

/** Quanto guardar por mês para atingir a meta até o prazo. */
export function monthlyNeeded(goal: { targetCents: number; savedCents: number; deadline: Date | null }, today = todayISO()) {
  if (!goal.deadline) return null;
  const remaining = goal.targetCents - goal.savedCents;
  if (remaining <= 0) return 0;
  const from = today.slice(0, 7);
  const to = monthOf(goal.deadline);
  let months = 0;
  let cur = from;
  while (cur < to && months < 600) {
    cur = addMonths(cur, 1);
    months++;
  }
  return Math.ceil(remaining / Math.max(1, months));
}

/** Variação percentual entre dois valores (null quando não comparável). */
export function pctChange(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
