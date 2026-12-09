import { db } from "@/lib/db";
import { addMonths, addMonthsToISODate, dateFromISO, invoiceMonthFor, monthsBetween, todayISO, toISODate } from "@/lib/dates";

/**
 * Assinaturas no cartão (streaming, academia...): cada uma gera uma cobrança
 * por mês, no mesmo dia da primeira, até ser cancelada. As cobranças são
 * lançadas até o mês atual; os meses seguintes entram quando chegarem, para
 * não ocupar o limite do cartão antes da hora.
 */

/** No máximo quantos meses para trás uma assinatura nova é lançada. */
export const MAX_BACKFILL_MONTHS = 24;

/** Meses que ainda faltam lançar (do mês seguinte ao último até o atual). */
export function monthsToGenerate(startMonth: string, lastMonth: string | null, currentMonth: string) {
  const floor = addMonths(currentMonth, -(MAX_BACKFILL_MONTHS - 1));
  let from = lastMonth ? addMonths(lastMonth, 1) : startMonth;
  if (from < floor) from = floor;
  return monthsBetween(from, currentMonth);
}

/** Data da cobrança num mês: o dia da primeira cobrança (ou o último dia do mês). */
export function occurrenceDate(startISO: string, month: string) {
  const startMonth = startISO.slice(0, 7);
  const [sy, sm] = startMonth.split("-").map(Number);
  const [y, m] = month.split("-").map(Number);
  return addMonthsToISODate(startISO, (y - sy) * 12 + (m - sm));
}

/** Lança as cobranças pendentes das assinaturas ativas do espaço. Idempotente. */
export async function syncRecurrences(spaceId: string, today = todayISO()) {
  const current = today.slice(0, 7);
  const due = await db.recurrence.findMany({
    where: { spaceId, active: true, OR: [{ lastMonth: null }, { lastMonth: { lt: current } }] },
    include: { card: { select: { closingDay: true, dueDay: true } } },
  });
  for (const r of due) {
    const startISO = toISODate(r.startDate);
    const months = monthsToGenerate(startISO.slice(0, 7), r.lastMonth, current);
    if (months.length === 0) continue;
    const rows = months.map((month) => {
      const date = occurrenceDate(startISO, month);
      return {
        spaceId: r.spaceId,
        type: r.type,
        description: r.description,
        amountCents: r.amountCents,
        date: dateFromISO(date),
        paid: true,
        notes: r.notes,
        categoryId: r.categoryId,
        cardId: r.cardId,
        invoiceMonth: invoiceMonthFor(date, r.card.closingDay, r.card.dueDay),
        recurrenceId: r.id,
        recurrenceMonth: month,
        memberId: r.memberId,
        createdById: r.createdById,
      };
    });
    // skipDuplicates + índice único (assinatura, mês): duas abas ao mesmo tempo não duplicam a cobrança.
    await db.$transaction([
      db.transaction.createMany({ data: rows, skipDuplicates: true }),
      db.recurrence.update({ where: { id: r.id }, data: { lastMonth: current } }),
    ]);
  }
}
