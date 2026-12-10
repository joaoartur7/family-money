import { db } from "@/lib/db";
import { canModify, type AppContext } from "@/lib/auth";
import { isLocked, type PlanLimits } from "@/lib/limits";
import { todayISO, toISODate } from "@/lib/dates";
import { amountAt, installmentNumberAt, monthIndex, occurrenceDate, remainingFrom } from "@/lib/recurrence-math";

export type FixedKind = "SUBSCRIPTION" | "BILL" | "FINANCING";
export type AssetKind = "HOUSE" | "CAR" | "MOTORCYCLE" | "LAND" | "OTHER";
export type InstallmentKind = "FIXED" | "SAC" | "ADJUSTABLE";

/**
 * Situação do gasto no mês: pago, a pagar, atrasado, na fatura do cartão,
 * previsto (mês que ainda não chegou) ou sem lançamento (foi excluído).
 */
export type FixedStatus = "paid" | "pending" | "late" | "card" | "planned" | "none";

/** Dados para editar um gasto fixo. */
export type FixedInitial = {
  id: string;
  kind: FixedKind;
  type: "INCOME" | "EXPENSE";
  description: string;
  categoryId: string | null;
  source: string;
  memberId: string | null;
  notes: string | null;
  /** Valor no mês atual (ou no primeiro mês, se ainda não começou). */
  amountCents: number;
  dueDay: number;
  startDate: string;
  assetType: AssetKind | null;
  totalValueCents: number | null;
  downPaymentCents: number | null;
  installmentTotal: number | null;
  paidInstallmentsBefore: number | null;
  paidBeforeCents: number | null;
  installmentMode: InstallmentKind | null;
  annualRateBp: number | null;
};

export type FixedItem = {
  id: string;
  kind: FixedKind;
  description: string;
  category: { name: string; icon: string; color: string } | null;
  source: { kind: "acc" | "card"; name: string } | null;
  /** Lançamento do mês (para marcar como pago). */
  txId: string | null;
  /** Valor do mês (o total, mesmo que parte já tenha sido paga). */
  amountCents: number;
  /** Quanto já foi pago em partes (pagamento parcial), quando ainda falta o resto. */
  partialPaidCents: number;
  date: string;
  status: FixedStatus;
  canEdit: boolean;
  financing: {
    assetType: AssetKind | null;
    mode: InstallmentKind | null;
    number: number;
    total: number;
    paidCount: number;
    paidCents: number;
    remainingCount: number;
    remainingCents: number;
    totalValueCents: number | null;
    monthlyDecreaseCents: number | null;
  } | null;
  initial: FixedInitial;
};

/** Gastos (ou receitas) fixos ativos do espaço e a situação de cada um no mês. */
export async function getFixedExpenses(
  ctx: AppContext,
  month: string,
  limits: PlanLimits,
  type: "INCOME" | "EXPENSE" = "EXPENSE",
  /** Filtro por membro na família (null = família toda). */
  memberId: string | null = null,
) {
  const today = todayISO();
  const current = today.slice(0, 7);
  const recs = await db.recurrence.findMany({
    where: { spaceId: ctx.spaceId, active: true, type, ...(memberId ? { memberId } : {}) },
    include: {
      category: { select: { name: true, icon: true, color: true } },
      account: { select: { name: true } },
      card: { select: { name: true } },
      transactions: {
        where: { recurrenceMonth: month },
        select: { id: true, paid: true, amountCents: true, date: true, parts: { select: { amountCents: true, paid: true } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const financingIds = recs.filter((r) => r.kind === "FINANCING").map((r) => r.id);
  const paid = financingIds.length
    ? await db.transaction.groupBy({
        by: ["recurrenceId"],
        where: { spaceId: ctx.spaceId, recurrenceId: { in: financingIds }, paid: true },
        _count: { _all: true },
        _sum: { amountCents: true },
      })
    : [];
  const paidById = new Map(paid.map((p) => [p.recurrenceId, p]));
  // Partes pagas de parcelas do financiamento (pagamento parcial) também contam no "já pagou".
  const partRows = financingIds.length
    ? await db.transaction.findMany({
        where: { spaceId: ctx.spaceId, paid: true, partOf: { recurrenceId: { in: financingIds } } },
        select: { amountCents: true, partOf: { select: { recurrenceId: true } } },
      })
    : [];
  const partsById = new Map<string, number>();
  for (const p of partRows) {
    const rid = p.partOf?.recurrenceId;
    if (rid) partsById.set(rid, (partsById.get(rid) ?? 0) + p.amountCents);
  }

  const items: FixedItem[] = [];
  for (const r of recs) {
    const startISO = toISODate(r.startDate);
    const startMonth = startISO.slice(0, 7);
    if (month < startMonth) continue;
    const index = monthIndex(startMonth, month);
    const before = r.paidInstallmentsBefore ?? 0;
    const total = r.kind === "FINANCING" ? (r.installmentTotal ?? 0) : 0;
    const number = installmentNumberAt(before, index);
    if (r.kind === "FINANCING" && number > total) continue;

    const tx = r.transactions[0] ?? null;
    // Pagamento parcial: o lançamento ficou com o que falta; as partes pagas somam ao total.
    const partsCents = tx ? tx.parts.reduce((s, p) => s + p.amountCents, 0) : 0;
    const partialPaidCents = tx ? tx.parts.reduce((s, p) => s + (p.paid ? p.amountCents : 0), 0) : 0;
    const date = tx ? toISODate(tx.date) : occurrenceDate(startISO, month);
    const status: FixedStatus = tx
      ? r.cardId
        ? "card"
        : tx.paid
          ? "paid"
          : date < today
            ? "late"
            : "pending"
      : month > current
        ? "planned"
        : "none";

    const locked = isLocked(limits, "accounts", r.accountId) || isLocked(limits, "cards", r.cardId);

    let financing: FixedItem["financing"] = null;
    if (r.kind === "FINANCING") {
      const agg = paidById.get(r.id);
      const paidCount = Math.min(total, before + (agg?._count._all ?? 0));
      const rule = { ...r, installmentTotal: total, paidInstallmentsBefore: before };
      financing = {
        assetType: r.assetType,
        mode: r.installmentMode,
        number,
        total,
        paidCount,
        paidCents: (r.paidBeforeCents ?? 0) + (agg?._sum.amountCents ?? 0) + (partsById.get(r.id) ?? 0),
        remainingCount: total - paidCount,
        remainingCents: remainingFrom(rule, paidCount + 1),
        totalValueCents: r.totalValueCents,
        monthlyDecreaseCents: r.monthlyDecreaseCents,
      };
    }

    items.push({
      id: r.id,
      kind: r.kind,
      description: r.description,
      category: r.category,
      source: r.card ? { kind: "card", name: r.card.name } : r.account ? { kind: "acc", name: r.account.name } : null,
      txId: tx?.id ?? null,
      amountCents: tx ? tx.amountCents + partsCents : amountAt(r, index),
      partialPaidCents,
      date,
      status,
      canEdit: canModify(ctx, r.createdById) && !locked,
      financing,
      initial: {
        id: r.id,
        kind: r.kind,
        type,
        description: r.description,
        categoryId: r.categoryId,
        source: r.cardId ? `card:${r.cardId}` : `acc:${r.accountId}`,
        memberId: r.memberId,
        notes: r.notes,
        amountCents: amountAt(r, Math.max(0, monthIndex(startMonth, current))),
        dueDay: r.startDate.getUTCDate(),
        startDate: startISO,
        assetType: r.assetType,
        totalValueCents: r.totalValueCents,
        downPaymentCents: r.downPaymentCents,
        installmentTotal: r.installmentTotal,
        paidInstallmentsBefore: r.paidInstallmentsBefore,
        paidBeforeCents: r.paidBeforeCents,
        installmentMode: r.installmentMode,
        annualRateBp: r.annualRateBp,
      },
    });
  }

  items.sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description, "pt-BR"));

  const counted = items.filter((i) => i.status !== "none");
  const totalCents = counted.reduce((s, i) => s + i.amountCents, 0);
  const paidCents = counted.reduce(
    (s, i) => s + (i.status === "paid" || i.status === "card" ? i.amountCents : i.partialPaidCents),
    0,
  );
  return {
    items,
    summary: {
      totalCents,
      paidCents,
      pendingCents: totalCents - paidCents,
      lateCount: items.filter((i) => i.status === "late").length,
    },
  };
}

export type FixedExpenses = Awaited<ReturnType<typeof getFixedExpenses>>;
