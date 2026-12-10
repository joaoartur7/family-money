import { db } from "@/lib/db";
import { canModify, type AppContext } from "@/lib/auth";
import { getAccountsWithBalances } from "@/lib/finance";
import { remainingFrom } from "@/lib/recurrence-math";
import { toISODate } from "@/lib/dates";
import { financedKind, financingPaidCount, isPaidOff, paidOffValue } from "@/lib/patrimony-rules";

/**
 * Financiamentos do espaço e quanto já foi pago de cada um. Os quitados que
 * ainda não viraram bem entram no patrimônio aqui, sozinhos (uma vez só: se a
 * pessoa remover o bem depois, ele não volta).
 */
async function loadFinancings(spaceId: string) {
  const recs = await db.recurrence.findMany({
    where: { spaceId, kind: "FINANCING" },
    select: {
      id: true,
      description: true,
      active: true,
      assetType: true,
      totalValueCents: true,
      amountCents: true,
      installmentMode: true,
      monthlyDecreaseCents: true,
      installmentTotal: true,
      paidInstallmentsBefore: true,
      paidBeforeCents: true,
      memberId: true,
      createdById: true,
      asset: { select: { id: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!recs.length) return [];
  const paid = await db.transaction.groupBy({
    by: ["recurrenceId"],
    where: { spaceId, recurrenceId: { in: recs.map((r) => r.id) }, paid: true },
    _count: { _all: true },
    _sum: { amountCents: true },
    _max: { date: true },
  });
  const byId = new Map(paid.map((p) => [p.recurrenceId, p]));

  const items = recs.map((r) => {
    const agg = byId.get(r.id);
    const total = r.installmentTotal ?? 0;
    const before = r.paidInstallmentsBefore ?? 0;
    const paidCount = financingPaidCount(total, before, agg?._count._all ?? 0);
    const paidCents = (r.paidBeforeCents ?? 0) + (agg?._sum.amountCents ?? 0);
    return {
      ...r,
      total,
      paidCount,
      paidCents,
      paidOff: isPaidOff(total, before, agg?._count._all ?? 0),
      lastPaidAt: agg?._max.date ?? null,
      remainingCents: remainingFrom({ ...r, installmentTotal: total, paidInstallmentsBefore: before }, paidCount + 1),
    };
  });

  const toCreate = items.filter((f) => f.paidOff && !f.asset);
  if (toCreate.length) {
    await db.asset.createMany({
      data: toCreate.map((f) => ({
        spaceId,
        name: f.description,
        kind: financedKind(f.assetType),
        valueCents: paidOffValue(f.totalValueCents, f.paidCents),
        acquiredAt: f.lastPaidAt ?? new Date(),
        ownerId: f.memberId,
        recurrenceId: f.id,
        createdById: f.createdById,
      })),
      skipDuplicates: true,
    });
  }
  return items;
}

/**
 * Patrimônio do espaço (ou de um membro da família): saldo das contas, bens e
 * itens de valor, e os financiamentos que ainda estão sendo pagos.
 */
export async function getPatrimony(ctx: AppContext, memberId: string | null) {
  const financings = await loadFinancings(ctx.spaceId);
  const [allAccounts, assets] = await Promise.all([
    getAccountsWithBalances(ctx.spaceId),
    db.asset.findMany({
      where: { spaceId: ctx.spaceId, removedAt: null, ...(memberId ? { ownerId: memberId } : {}) },
      orderBy: [{ valueCents: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  // Contas: as ativas e as arquivadas que ainda têm saldo.
  const accounts = allAccounts.filter(
    (a) => (!a.archived || a.balanceCents !== 0) && (!memberId || a.ownerId === memberId),
  );
  const inProgress = financings.filter((f) => f.active && !f.paidOff && (!memberId || f.memberId === memberId));

  const accountsCents = accounts.reduce((s, a) => s + a.balanceCents, 0);
  const assetsCents = assets.reduce((s, a) => s + a.valueCents, 0);
  return {
    accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      institution: a.institution,
      color: a.color,
      archived: a.archived,
      ownerId: a.ownerId,
      balanceCents: a.balanceCents,
    })),
    assets: assets.map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      valueCents: a.valueCents,
      acquiredAt: a.acquiredAt ? toISODate(a.acquiredAt) : null,
      notes: a.notes,
      ownerId: a.ownerId,
      /** Veio de um financiamento quitado. */
      fromFinancing: !!a.recurrenceId,
      canEdit: canModify(ctx, a.createdById),
    })),
    financings: inProgress.map((f) => ({
      id: f.id,
      name: f.description,
      kind: financedKind(f.assetType),
      totalValueCents: f.totalValueCents,
      paidCount: f.paidCount,
      total: f.total,
      paidCents: f.paidCents,
      remainingCents: f.remainingCents,
      ownerId: f.memberId,
    })),
    totals: { accountsCents, assetsCents, totalCents: accountsCents + assetsCents },
  };
}

export type Patrimony = Awaited<ReturnType<typeof getPatrimony>>;
export type AssetItem = Patrimony["assets"][number];
