import { canModify, type AppContext } from "@/lib/auth";
import { toISODate } from "@/lib/dates";
import type { TransactionRow } from "@/lib/finance";

/** Converte lançamentos do banco para o formato usado pelos componentes de cliente. */
export function serializeTransactions(rows: TransactionRow[], ctx: AppContext) {
  return rows.map((t) => ({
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
    canEdit: canModify(ctx, t.createdById),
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
          },
  }));
}

export type TxItem = ReturnType<typeof serializeTransactions>[number];
