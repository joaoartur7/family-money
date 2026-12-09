"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { lockedReason } from "@/lib/limits";
import { syncRecurrences } from "@/lib/recurrences";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents, splitInstallments } from "@/lib/money";
import { addMonths, addMonthsToISODate, dateFromISO, invoiceMonthFor, isValidISODate } from "@/lib/dates";

const moneyField = z
  .string()
  .transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0) {
      ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero." });
      return z.NEVER;
    }
    if (cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Valor muito alto." });
      return z.NEVER;
    }
    return cents;
  });

const dateField = z.string().refine(isValidISODate, { message: "Informe uma data válida." });

const TransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  description: z.string().trim().min(1, { error: "Informe uma descrição." }).max(120, { error: "Descrição muito longa." }),
  amount: moneyField,
  date: dateField,
  categoryId: z.string().optional(),
  source: z.string().min(1, { error: "Escolha a conta ou o cartão." }),
  installments: z.coerce.number().int().min(1).max(48).default(1),
  paid: z.boolean(),
  memberId: z.string().optional(),
  notes: z.string().trim().max(500, { error: "Observação muito longa." }).optional(),
});

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function saveTransactionAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;

  // "Assinatura" no parcelamento: a compra se repete todo mês no cartão.
  const subscription = formData.get("installments") === "assinatura";
  const parsed = TransactionSchema.safeParse({
    type: formData.get("type"),
    description: formData.get("description"),
    amount: formData.get("amount") ?? "",
    date: formData.get("date"),
    categoryId: (formData.get("categoryId") as string) || undefined,
    source: formData.get("source") ?? "",
    installments: subscription ? 1 : formData.get("installments") || 1,
    paid: formData.get("paid") === "on",
    memberId: (formData.get("memberId") as string) || undefined,
    notes: (formData.get("notes") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const data = parsed.data;

  // Referências precisam pertencer ao espaço ativo.
  const [kind, refId] = data.source.split(":");
  let accountId: string | null = null;
  let card: { id: string; closingDay: number; dueDay: number } | null = null;
  if (kind === "acc") {
    const acc = await db.account.findFirst({ where: { id: refId, spaceId: ctx.spaceId }, select: { id: true } });
    if (!acc) return fail("Conta inválida.", { source: "Conta inválida." });
    accountId = acc.id;
  } else if (kind === "card" && data.type === "EXPENSE") {
    card = await db.creditCard.findFirst({
      where: { id: refId, spaceId: ctx.spaceId },
      select: { id: true, closingDay: true, dueDay: true },
    });
    if (!card) return fail("Cartão inválido.", { source: "Cartão inválido." });
  } else {
    return fail("Escolha a conta ou o cartão.", { source: "Escolha a conta ou o cartão." });
  }

  let categoryId: string | null = null;
  if (data.categoryId) {
    const cat = await db.category.findFirst({
      where: { id: data.categoryId, spaceId: ctx.spaceId, kind: data.type },
      select: { id: true },
    });
    if (!cat) return fail("Categoria inválida.", { categoryId: "Categoria inválida." });
    categoryId = cat.id;
  }

  const memberId =
    data.memberId && ctx.members.some((m) => m.id === data.memberId) ? data.memberId : ctx.user.id;

  const base = {
    type: data.type,
    description: data.description,
    categoryId,
    memberId,
    notes: data.notes ?? null,
  };

  if (id) {
    const existing = await db.transaction.findFirst({ where: { id, spaceId: ctx.spaceId } });
    if (!existing) return fail("Lançamento não encontrado.");
    if (!canModify(ctx, existing.createdById)) return fail("Apenas o host ou quem criou pode editar este lançamento.");
    const blocked = await lockedReason({
      accounts: [accountId, existing.accountId, existing.toAccountId],
      cards: [card?.id, existing.cardId],
    });
    if (blocked) return fail(blocked);

    // Cobrança de uma assinatura ativa: as próximas também usam os novos dados.
    if (existing.recurrenceId) {
      await db.recurrence.updateMany({
        where: { id: existing.recurrenceId, active: true },
        data: {
          description: base.description,
          amountCents: data.amount,
          categoryId,
          memberId,
          notes: base.notes,
          ...(card ? { cardId: card.id } : {}),
        },
      });
    }

    await db.transaction.update({
      where: { id },
      data: {
        ...base,
        amountCents: data.amount,
        date: dateFromISO(data.date),
        accountId,
        cardId: card?.id ?? null,
        toAccountId: null,
        invoiceMonth: card ? invoiceMonthFor(data.date, card.closingDay, card.dueDay) : null,
        paid: card ? true : data.paid,
        // Mudou de cartão para conta: deixa de ser parcela.
        ...(card ? {} : { installmentGroupId: null, installmentNumber: null, installmentTotal: null }),
      },
    });
    revalidateAll();
    return ok("Lançamento atualizado.");
  }

  const blocked = await lockedReason({ accounts: [accountId], cards: [card?.id] });
  if (blocked) return fail(blocked);

  if (card && subscription) {
    await db.recurrence.create({
      data: {
        ...base,
        spaceId: ctx.spaceId,
        amountCents: data.amount,
        cardId: card.id,
        startDate: dateFromISO(data.date),
        createdById: ctx.user.id,
      },
    });
    await syncRecurrences(ctx.spaceId);
    revalidateAll();
    return ok("Assinatura criada: a cobrança entra na fatura todo mês.");
  }

  if (card && data.installments > 1) {
    const groupId = randomUUID();
    const parts = splitInstallments(data.amount, data.installments);
    const firstInvoice = invoiceMonthFor(data.date, card.closingDay, card.dueDay);
    await db.transaction.createMany({
      data: parts.map((amountCents, i) => ({
        ...base,
        spaceId: ctx.spaceId,
        amountCents,
        date: dateFromISO(addMonthsToISODate(data.date, i)),
        cardId: card.id,
        invoiceMonth: addMonths(firstInvoice, i),
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        installmentTotal: parts.length,
        paid: true,
        createdById: ctx.user.id,
      })),
    });
    revalidateAll();
    return ok(`Compra lançada em ${parts.length}x.`);
  }

  await db.transaction.create({
    data: {
      ...base,
      spaceId: ctx.spaceId,
      amountCents: data.amount,
      date: dateFromISO(data.date),
      accountId,
      cardId: card?.id ?? null,
      invoiceMonth: card ? invoiceMonthFor(data.date, card.closingDay, card.dueDay) : null,
      paid: card ? true : data.paid,
      createdById: ctx.user.id,
    },
  });
  revalidateAll();
  return ok("Lançamento salvo.");
}

export async function deleteTransactionAction(id: string, scope: "one" | "group" = "one"): Promise<ActionResult> {
  const ctx = await getContext();
  const tx = await db.transaction.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!tx) return fail("Lançamento não encontrado.");
  if (!canModify(ctx, tx.createdById)) return fail("Apenas o host ou quem criou pode excluir este lançamento.");
  const blocked = await lockedReason({ accounts: [tx.accountId, tx.toAccountId], cards: [tx.cardId] });
  if (blocked) return fail(blocked);

  if (scope === "group" && tx.installmentGroupId) {
    await db.transaction.deleteMany({ where: { spaceId: ctx.spaceId, installmentGroupId: tx.installmentGroupId } });
  } else {
    await db.transaction.delete({ where: { id } });
  }
  revalidateAll();
  return ok();
}

export async function togglePaidAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const tx = await db.transaction.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!tx) return fail("Lançamento não encontrado.");
  if (tx.cardId) return fail("Compras no cartão são quitadas pelo pagamento da fatura.");
  const blocked = await lockedReason({ accounts: [tx.accountId, tx.toAccountId] });
  if (blocked) return fail(blocked);
  await db.transaction.update({ where: { id }, data: { paid: !tx.paid } });
  revalidateAll();
  return ok();
}

const TransferSchema = z.object({
  fromId: z.string().min(1, { error: "Escolha a conta de origem." }),
  toId: z.string().min(1, { error: "Escolha a conta de destino." }),
  amount: moneyField,
  date: dateField,
  description: z.string().trim().max(120).optional(),
});

export async function saveTransferAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = TransferSchema.safeParse({
    fromId: formData.get("fromId") ?? "",
    toId: formData.get("toId") ?? "",
    amount: formData.get("amount") ?? "",
    date: formData.get("date"),
    description: (formData.get("description") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  if (d.fromId === d.toId) return fail("As contas precisam ser diferentes.", { toId: "Escolha outra conta." });

  const accounts = await db.account.findMany({
    where: { id: { in: [d.fromId, d.toId] }, spaceId: ctx.spaceId },
    select: { id: true },
  });
  if (accounts.length !== 2) return fail("Conta inválida.");
  const blocked = await lockedReason({ accounts: [d.fromId, d.toId] });
  if (blocked) return fail(blocked);

  await db.transaction.create({
    data: {
      spaceId: ctx.spaceId,
      type: "TRANSFER",
      description: d.description || "Transferência entre contas",
      amountCents: d.amount,
      date: dateFromISO(d.date),
      accountId: d.fromId,
      toAccountId: d.toId,
      paid: true,
      memberId: ctx.user.id,
      createdById: ctx.user.id,
    },
  });
  revalidateAll();
  return ok("Transferência registrada.");
}

/** Cancela uma assinatura no cartão: as cobranças já lançadas continuam no histórico. */
export async function cancelRecurrenceAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const rec = await db.recurrence.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!rec) return fail("Assinatura não encontrada.");
  if (!canModify(ctx, rec.createdById)) return fail("Apenas o host ou quem criou pode cancelar esta assinatura.");
  if (rec.active) await db.recurrence.update({ where: { id }, data: { active: false, canceledAt: new Date() } });
  revalidateAll();
  return ok("Assinatura cancelada. Os próximos meses não serão lançados.");
}
