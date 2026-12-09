import { db } from "@/lib/db";
import { dateFromISO, invoiceMonthFor, todayISO, toISODate } from "@/lib/dates";
import { amountAt, installmentNumberAt, monthIndex, monthsToGenerate, occurrenceDate } from "@/lib/recurrence-math";

export * from "@/lib/recurrence-math";

/**
 * Gastos que se repetem todo mês: assinaturas no cartão, contas do mês
 * (água, luz, aluguel...) e financiamentos (casa, carro...). Cada um gera um
 * lançamento por mês, no mesmo dia, até ser encerrado (ou, no financiamento,
 * até a última parcela). Os lançamentos são criados até o mês atual; os
 * meses seguintes entram quando chegarem.
 *
 * No cartão, a cobrança entra direto na fatura. Numa conta, fica "a pagar"
 * até a pessoa marcar como paga.
 */

/**
 * Lança as cobranças pendentes dos gastos que se repetem no espaço. Idempotente.
 *
 * `fixed: false` (plano Grátis) lança só as assinaturas no cartão: gastos e
 * receitas fixos e financiamentos são do Premium e ficam pausados, sem
 * perder nada. Quando a pessoa assina, os meses pausados são lançados.
 */
export async function syncRecurrences(spaceId: string, { fixed = true, today = todayISO() }: { fixed?: boolean; today?: string } = {}) {
  const current = today.slice(0, 7);
  const due = await db.recurrence.findMany({
    where: {
      spaceId,
      active: true,
      ...(fixed ? {} : { kind: "SUBSCRIPTION" as const }),
      OR: [{ lastMonth: null }, { lastMonth: { lt: current } }],
    },
    include: { card: { select: { closingDay: true, dueDay: true } } },
  });
  for (const r of due) {
    const startISO = toISODate(r.startDate);
    const startMonth = startISO.slice(0, 7);
    let months = monthsToGenerate(startMonth, r.lastMonth, current);
    if (months.length === 0) continue;
    const before = r.paidInstallmentsBefore ?? 0;
    const total = r.kind === "FINANCING" ? r.installmentTotal : null;
    if (total) months = months.filter((m) => installmentNumberAt(before, monthIndex(startMonth, m)) <= total);
    const rows = months.map((month) => {
      const date = occurrenceDate(startISO, month);
      const index = monthIndex(startMonth, month);
      return {
        spaceId: r.spaceId,
        type: r.type,
        description: r.description,
        amountCents: amountAt(r, index),
        date: dateFromISO(date),
        // No cartão a cobrança já entra na fatura; numa conta fica "a pagar".
        paid: Boolean(r.cardId),
        notes: r.notes,
        categoryId: r.categoryId,
        cardId: r.cardId,
        accountId: r.cardId ? null : r.accountId,
        invoiceMonth: r.card ? invoiceMonthFor(date, r.card.closingDay, r.card.dueDay) : null,
        installmentNumber: total ? installmentNumberAt(before, index) : null,
        installmentTotal: total,
        recurrenceId: r.id,
        recurrenceMonth: month,
        memberId: r.memberId,
        createdById: r.createdById,
      };
    });
    // skipDuplicates + índice único (gasto, mês): duas abas ao mesmo tempo não duplicam a cobrança.
    await db.$transaction([
      ...(rows.length ? [db.transaction.createMany({ data: rows, skipDuplicates: true })] : []),
      db.recurrence.update({ where: { id: r.id }, data: { lastMonth: current } }),
    ]);
  }
}
