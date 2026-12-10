"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { dateFromISO, isValidISODate, isValidMonth } from "@/lib/dates";
import { atLimit, getPlanLimits, limitReachedMessage, lockedReason } from "@/lib/limits";

const day = z.coerce.number().int().min(1, { error: "Dia entre 1 e 31." }).max(31, { error: "Dia entre 1 e 31." });

const CardSchema = z.object({
  name: z.string().trim().min(1, { error: "Informe um nome." }).max(60),
  brand: z.string().default("OTHER"),
  limit: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe o limite." });
      return z.NEVER;
    }
    return cents;
  }),
  closingDay: day,
  dueDay: day,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#18181b"),
  paymentAccountId: z.string().optional(),
  holderId: z.string().optional(),
});

export async function saveCardAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;
  const parsed = CardSchema.safeParse({
    name: formData.get("name"),
    brand: formData.get("brand") || undefined,
    limit: formData.get("limit") ?? "",
    closingDay: formData.get("closingDay"),
    dueDay: formData.get("dueDay"),
    color: formData.get("color") || undefined,
    paymentAccountId: (formData.get("paymentAccountId") as string) || undefined,
    holderId: (formData.get("holderId") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  if (d.closingDay === d.dueDay) {
    return fail("Fechamento e vencimento não podem ser no mesmo dia.", { dueDay: "Escolha outro dia." });
  }

  let paymentAccountId: string | null = null;
  if (d.paymentAccountId) {
    const acc = await db.account.findFirst({ where: { id: d.paymentAccountId, spaceId: ctx.spaceId }, select: { id: true } });
    paymentAccountId = acc?.id ?? null;
    const blocked = await lockedReason({ accounts: [paymentAccountId] });
    if (blocked) return fail(blocked);
  }
  const holderId = d.holderId && ctx.members.some((m) => m.id === d.holderId) ? d.holderId : null;

  const data = {
    name: d.name,
    brand: d.brand,
    limitCents: d.limit,
    closingDay: d.closingDay,
    dueDay: d.dueDay,
    color: d.color,
    paymentAccountId,
    holderId,
  };

  if (id) {
    const card = await db.creditCard.findFirst({ where: { id, spaceId: ctx.spaceId } });
    if (!card) return fail("Cartão não encontrado.");
    if (!canModify(ctx, card.createdById)) return fail("Apenas o host ou quem criou pode editar este cartão.");
    const blocked = await lockedReason({ cards: [id] });
    if (blocked) return fail(blocked);
    await db.creditCard.update({ where: { id }, data });
  } else {
    if (atLimit(await getPlanLimits(), "cards")) return fail(limitReachedMessage("cards"));
    await db.creditCard.create({ data: { ...data, spaceId: ctx.spaceId, createdById: ctx.user.id } });
  }
  revalidatePath("/", "layout");
  return ok(id ? "Cartão atualizado." : "Cartão criado.");
}

export async function deleteCardAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const card = await db.creditCard.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!card) return fail("Cartão não encontrado.");
  if (!canModify(ctx, card.createdById)) return fail("Sem permissão para excluir este cartão.");
  await db.creditCard.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}

const PaymentSchema = z.object({
  cardId: z.string().min(1),
  month: z.string().refine(isValidMonth),
  accountId: z.string().min(1, { error: "Escolha a conta de pagamento." }),
  amount: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe o valor pago." });
      return z.NEVER;
    }
    return cents;
  }),
  date: z.string().refine(isValidISODate, { message: "Data inválida." }),
});

export async function payInvoiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = PaymentSchema.safeParse({
    cardId: formData.get("cardId"),
    month: formData.get("month"),
    accountId: formData.get("accountId") ?? "",
    amount: formData.get("amount") ?? "",
    date: formData.get("date"),
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const [card, account] = await Promise.all([
    db.creditCard.findFirst({ where: { id: d.cardId, spaceId: ctx.spaceId }, select: { id: true } }),
    db.account.findFirst({ where: { id: d.accountId, spaceId: ctx.spaceId }, select: { id: true } }),
  ]);
  if (!card || !account) return fail("Cartão ou conta inválidos.");
  const blocked = await lockedReason({ cards: [card.id], accounts: [account.id] });
  if (blocked) return fail(blocked);

  await db.invoicePayment.create({
    data: {
      spaceId: ctx.spaceId,
      cardId: card.id,
      month: d.month,
      accountId: account.id,
      amountCents: d.amount,
      date: dateFromISO(d.date),
      createdById: ctx.user.id,
    },
  });
  revalidatePath("/", "layout");
  return ok("Pagamento registrado.");
}

export async function deleteInvoicePaymentAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const payment = await db.invoicePayment.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!payment) return fail("Pagamento não encontrado.");
  if (!canModify(ctx, payment.createdById)) return fail("Sem permissão para excluir este pagamento.");
  const blocked = await lockedReason({ cards: [payment.cardId], accounts: [payment.accountId] });
  if (blocked) return fail(blocked);
  await db.invoicePayment.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}
