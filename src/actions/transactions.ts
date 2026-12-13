"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { lockedReason } from "@/lib/limits";
import { syncRecurrences } from "@/lib/recurrences";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { formatBRL, splitInstallments } from "@/lib/money";
import { addMonths, addMonthsToISODate, dateFromISO, invoiceMonthFor, isRangeDate, todayISO } from "@/lib/dates";
import { dateField, moneyField } from "@/lib/form-fields";
import { defaultFirstDue, pixInstallmentPlan } from "@/lib/pix-installments";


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

    // Cobrança de uma assinatura ou conta fixa ativa: os próximos meses também usam os novos dados.
    // Numa parcela de financiamento, a mudança vale só para ela.
    if (existing.recurrenceId) {
      await db.recurrence.updateMany({
        where: { id: existing.recurrenceId, active: true, kind: { not: "FINANCING" } },
        data: {
          description: base.description,
          amountCents: data.amount,
          categoryId,
          memberId,
          notes: base.notes,
          cardId: card?.id ?? null,
          accountId: card ? null : accountId,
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
        // Mudou de cartão para conta: deixa de ser parcela. Parcelas do Pix parcelado e de
        // financiamentos continuam parcelas.
        ...(!card && existing.cardId && !existing.recurrenceId
          ? { installmentGroupId: null, installmentNumber: null, installmentTotal: null }
          : {}),
      },
    });
    revalidateAll();
    return ok(data.type === "INCOME" ? "Receita atualizada." : "Despesa atualizada.");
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
    await syncRecurrences(ctx.spaceId, { fixed: ctx.premium });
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
    return ok(`Despesa criada em ${parts.length}x.`);
  }

  // Pix parcelado: uma despesa "a pagar" por mês na conta (as que vencem até hoje já entram pagas).
  if (accountId && data.type === "EXPENSE" && data.installments > 1) {
    // Vencimento da 1ª parcela escolhido pela pessoa (padrão: um mês depois da compra).
    const firstDue = (formData.get("firstDue") as string) || defaultFirstDue(data.date);
    if (!isRangeDate(firstDue)) return fail("Revise os campos destacados.", { firstDue: "Informe uma data válida." });
    if (firstDue < data.date) {
      return fail("Revise os campos destacados.", { firstDue: "O 1º vencimento não pode ser antes da compra." });
    }
    const groupId = randomUUID();
    const parts = pixInstallmentPlan(data.amount, data.installments, firstDue, todayISO());
    await db.transaction.createMany({
      data: parts.map((p) => ({
        ...base,
        spaceId: ctx.spaceId,
        amountCents: p.amountCents,
        date: dateFromISO(p.date),
        accountId,
        installmentGroupId: groupId,
        installmentNumber: p.number,
        installmentTotal: parts.length,
        paid: p.paid,
        createdById: ctx.user.id,
      })),
    });
    revalidateAll();
    return ok(`Despesa criada em ${parts.length}x no Pix.`);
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
  return ok(data.type === "INCOME" ? "Receita criada." : "Despesa criada.");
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
  } else if (tx.partOfId) {
    // Parte de um pagamento parcial: o valor volta para o lançamento original, se ele
    // ainda estiver a pagar (assim o total continua o mesmo).
    await db.$transaction([
      db.transaction.updateMany({
        where: { id: tx.partOfId, spaceId: ctx.spaceId, paid: false },
        data: { amountCents: { increment: tx.amountCents } },
      }),
      db.transaction.delete({ where: { id } }),
    ]);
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

const PartSchema = z.object({
  id: z.string().min(1),
  amount: moneyField,
});

/**
 * Paga (ou recebe) só uma parte de um lançamento pendente: a parte vira um
 * lançamento pago, ligado ao original, e o original fica com o que falta.
 * O total do mês não muda.
 */
export async function payPartAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = PartSchema.safeParse({ id: formData.get("id") ?? "", amount: formData.get("amount") ?? "" });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const { id, amount } = parsed.data;

  const tx = await db.transaction.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!tx || tx.type === "TRANSFER") return fail("Lançamento não encontrado.");
  const income = tx.type === "INCOME";
  if (tx.cardId) return fail("Compras no cartão são quitadas pelo pagamento da fatura.");
  if (tx.paid) return fail(income ? "Este lançamento já foi recebido." : "Este lançamento já foi pago.");
  const blocked = await lockedReason({ accounts: [tx.accountId] });
  if (blocked) return fail(blocked);

  if (amount > tx.amountCents) {
    const msg = `O valor passa do que falta ${income ? "receber" : "pagar"} (${formatBRL(tx.amountCents)}).`;
    return fail(msg, { amount: msg });
  }
  // O valor todo: é o mesmo que marcar como pago.
  if (amount === tx.amountCents) {
    await db.transaction.update({ where: { id }, data: { paid: true } });
    revalidateAll();
    return ok(income ? "Recebimento registrado." : "Pagamento registrado.");
  }

  const done = await db.$transaction(async (trx) => {
    // Só desconta se o lançamento continua pendente e com saldo (evita corrida entre cliques).
    const { count } = await trx.transaction.updateMany({
      where: { id, spaceId: ctx.spaceId, paid: false, amountCents: { gt: amount } },
      data: { amountCents: { decrement: amount } },
    });
    if (!count) return false;
    await trx.transaction.create({
      data: {
        spaceId: ctx.spaceId,
        type: tx.type,
        description: tx.description,
        amountCents: amount,
        date: tx.date,
        paid: true,
        categoryId: tx.categoryId,
        accountId: tx.accountId,
        memberId: tx.memberId,
        partOfId: tx.id,
        createdById: ctx.user.id,
      },
    });
    return true;
  });
  if (!done) return fail("O lançamento mudou enquanto você registrava. Confira e tente de novo.");

  revalidateAll();
  const left = formatBRL(tx.amountCents - amount);
  return ok(income ? `Recebimento parcial registrado. Falta receber ${left}.` : `Pagamento parcial registrado. Falta pagar ${left}.`);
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
  return ok("Transferência criada.");
}

/** Encerra uma assinatura, conta fixa ou financiamento: o que já foi lançado continua no histórico. */
export async function cancelRecurrenceAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const rec = await db.recurrence.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!rec) return fail("Gasto fixo não encontrado.");
  if (!canModify(ctx, rec.createdById)) return fail("Apenas o host ou quem criou pode encerrar este gasto fixo.");
  if (rec.active) await db.recurrence.update({ where: { id }, data: { active: false, canceledAt: new Date() } });
  revalidateAll();
  return ok(
    rec.kind === "SUBSCRIPTION"
      ? "Assinatura cancelada. Os próximos meses não serão lançados."
      : rec.kind === "FINANCING"
        ? "Financiamento encerrado. As próximas parcelas não serão lançadas."
        : rec.type === "INCOME"
          ? "Receita fixa encerrada. Os próximos meses não serão lançados."
          : "Gasto fixo encerrado. Os próximos meses não serão lançados.",
  );
}
