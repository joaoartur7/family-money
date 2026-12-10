import { canModify, type AppContext } from "@/lib/auth";
import { toISODate } from "@/lib/dates";
import type { TransactionRow } from "@/lib/finance";
import { isLocked, type PlanLimits } from "@/lib/limits";

/** Converte lançamentos do banco para o formato usado pelos componentes de cliente. */
export function serializeTransactions(rows: TransactionRow[], ctx: AppContext, limits: PlanLimits) {
  return rows.map((t) => {
    // Lançamento em conta/cartão bloqueado pelo plano Grátis: só para consulta.
    const locked =
      isLocked(limits, "accounts", t.accountId) ||
      isLocked(limits, "accounts", t.toAccountId) ||
      isLocked(limits, "cards", t.cardId);
    return {
      id: t.id,
      type: t.type,
      description: t.description,
      amountCents: t.amountCents,
      date: toISODate(t.date),
      paid: t.paid,
      notes: t.notes,
      category: t.category ? { name: t.category.name, icon: t.category.icon, color: t.category.color } : null,
      source: t.card
        ? { kind: "card" as const, name: t.card.name, color: t.card.color }
        : t.account
          ? { kind: "account" as const, name: t.account.name, color: t.account.color }
          : null,
      toAccount: t.toAccount ? { name: t.toAccount.name } : null,
      member: t.member,
      invoiceMonth: t.invoiceMonth,
      installmentGroupId: t.installmentGroupId,
      installmentNumber: t.installmentNumber,
      installmentTotal: t.installmentTotal,
      /** Cobrança de uma assinatura no cartão. */
      recurrence: t.recurrence ? { id: t.recurrence.id, active: t.recurrence.active, kind: t.recurrence.kind } : null,
      /** Quanto deste lançamento já foi pago/recebido em partes (o valor acima é o que falta). */
      partsPaidCents: t.parts.reduce((s, p) => s + p.amountCents, 0),
      /** Esta é a parte paga de outro lançamento; `partOfPending`: o original ainda está a pagar. */
      isPart: !!t.partOfId,
      partOfPending: t.partOf ? !t.partOf.paid : false,
      locked,
      canEdit: canModify(ctx, t.createdById) && !locked,
      initial:
        t.type === "TRANSFER"
          ? null
          : {
              id: t.id,
              type: t.type as "INCOME" | "EXPENSE",
              description: t.description,
              amountCents: t.amountCents,
              date: toISODate(t.date),
              categoryId: t.categoryId,
              accountId: t.accountId,
              cardId: t.cardId,
              paid: t.paid,
              memberId: t.memberId,
              notes: t.notes,
              installmentNumber: t.installmentNumber,
              installmentTotal: t.installmentTotal,
              recurrenceKind: t.recurrence?.active ? t.recurrence.kind : null,
            },
    };
  });
}

export type TxItem = ReturnType<typeof serializeTransactions>[number];
