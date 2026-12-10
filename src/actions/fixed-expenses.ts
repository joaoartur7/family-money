"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { lockedReason } from "@/lib/limits";
import { FIXED_PREMIUM_MESSAGE } from "@/lib/billing/plans";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { dateFromISO, invoiceMonthFor, isValidMonth, todayISO, toISODate, addMonths } from "@/lib/dates";
import { dateField, moneyField, optionalMoneyField } from "@/lib/form-fields";
import {
  MAX_FINANCING_INSTALLMENTS,
  amountAt,
  dateInMonth,
  monthIndex,
  occurrenceDate,
  parsePercentToBp,
  sacMonthlyDecrease,
  suggestedPaidBefore,
  syncRecurrences,
} from "@/lib/recurrences";

const CommonSchema = z.object({
  description: z.string().trim().min(1, { error: "Informe um nome." }).max(120, { error: "Nome muito longo." }),
  amount: moneyField,
  categoryId: z.string().optional(),
  source: z.string().min(1, { error: "Escolha a conta." }),
  memberId: z.string().optional(),
  notes: z.string().trim().max(500, { error: "Observação muito longa." }).optional(),
});

const BillSchema = z.object({
  dueDay: z.coerce.number({ error: "Escolha o dia." }).int().min(1, { error: "Escolha o dia." }).max(31, { error: "Escolha o dia." }),
  startMonth: z.string().optional(),
});

const FinancingSchema = z.object({
  assetType: z.enum(["HOUSE", "CAR", "MOTORCYCLE", "LAND", "OTHER"], { error: "Escolha o que está financiando." }),
  totalValue: moneyField,
  downPayment: optionalMoneyField,
  paidBefore: optionalMoneyField,
  annualRate: z.string().optional(),
});

const NewFinancingSchema = z.object({
  installmentTotal: z.coerce
    .number({ error: "Informe o número de parcelas." })
    .int({ error: "Informe um número inteiro." })
    .min(1, { error: "Informe o número de parcelas." })
    .max(MAX_FINANCING_INSTALLMENTS, { error: `No máximo ${MAX_FINANCING_INSTALLMENTS} parcelas.` }),
  paidInstallments: z.coerce.number({ error: "Informe um número." }).int({ error: "Informe um número inteiro." }).min(0, { error: "Informe um número." }),
  installmentMode: z.enum(["FIXED", "SAC", "ADJUSTABLE"], { error: "Escolha como funcionam as parcelas." }),
  nextDueDate: dateField,
});

function revalidateAll() {
  revalidatePath("/", "layout");
}

const str = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v : undefined;
};

/** Cria ou edita um gasto fixo: conta do mês (água, luz, aluguel...) ou financiamento (casa, carro...). */
export async function saveFixedExpenseAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  if (!ctx.premium) return fail(FIXED_PREMIUM_MESSAGE);
  const id = str(formData, "id") ?? null;
  const existing = id ? await db.recurrence.findFirst({ where: { id, spaceId: ctx.spaceId } }) : null;
  if (id && !existing) return fail("Gasto fixo não encontrado.");
  if (existing && !canModify(ctx, existing.createdById)) return fail("Apenas o host ou quem criou pode editar este gasto fixo.");
  // Receita fixa (salário, aluguel recebido...) ou gasto fixo.
  const type = existing ? (existing.type === "INCOME" ? "INCOME" : "EXPENSE") : formData.get("type") === "INCOME" ? "INCOME" : "EXPENSE";
  const kind = existing?.kind ?? (formData.get("kind") === "FINANCING" && type === "EXPENSE" ? "FINANCING" : "BILL");

  const common = CommonSchema.safeParse({
    description: formData.get("description") ?? "",
    amount: formData.get("amount") ?? "",
    categoryId: str(formData, "categoryId"),
    source: formData.get("source") ?? "",
    memberId: str(formData, "memberId"),
    notes: str(formData, "notes"),
  });
  const bill = kind === "FINANCING" ? null : BillSchema.safeParse({ dueDay: formData.get("dueDay"), startMonth: str(formData, "startMonth") });
  const financing =
    kind === "FINANCING"
      ? FinancingSchema.safeParse({
          assetType: formData.get("assetType") ?? "",
          totalValue: formData.get("totalValue") ?? "",
          downPayment: str(formData, "downPayment"),
          paidBefore: str(formData, "paidBefore"),
          annualRate: str(formData, "annualRate"),
        })
      : null;
  const newFinancing =
    kind === "FINANCING" && !existing
      ? NewFinancingSchema.safeParse({
          installmentTotal: formData.get("installmentTotal") ?? "",
          paidInstallments: formData.get("paidInstallments") || 0,
          installmentMode: formData.get("installmentMode") ?? "",
          nextDueDate: formData.get("nextDueDate") ?? "",
        })
      : null;

  const issues = [
    ...(common.success ? [] : common.error.issues),
    ...(bill && !bill.success ? bill.error.issues : []),
    ...(financing && !financing.success ? financing.error.issues : []),
    ...(newFinancing && !newFinancing.success ? newFinancing.error.issues : []),
  ];
  if (issues.length || !common.success) return fail("Revise os campos destacados.", zodFieldErrors(issues));
  const data = common.data;

  // Conta ou cartão (financiamento só em conta), sempre do espaço ativo.
  const [sourceKind, refId] = data.source.split(":");
  let accountId: string | null = null;
  let card: { id: string; closingDay: number; dueDay: number } | null = null;
  if (sourceKind === "acc") {
    const acc = await db.account.findFirst({ where: { id: refId, spaceId: ctx.spaceId }, select: { id: true } });
    if (!acc) return fail("Conta inválida.", { source: "Conta inválida." });
    accountId = acc.id;
  } else if (sourceKind === "card" && kind !== "FINANCING" && type === "EXPENSE") {
    card = await db.creditCard.findFirst({
      where: { id: refId, spaceId: ctx.spaceId },
      select: { id: true, closingDay: true, dueDay: true },
    });
    if (!card) return fail("Cartão inválido.", { source: "Cartão inválido." });
  } else {
    return fail("Escolha a conta.", { source: "Escolha a conta." });
  }

  let categoryId: string | null = null;
  if (data.categoryId) {
    const cat = await db.category.findFirst({
      where: { id: data.categoryId, spaceId: ctx.spaceId, kind: type },
      select: { id: true },
    });
    if (!cat) return fail("Categoria inválida.", { categoryId: "Categoria inválida." });
    categoryId = cat.id;
  }
  const memberId = data.memberId && ctx.members.some((m) => m.id === data.memberId) ? data.memberId : ctx.user.id;

  const blocked = await lockedReason({
    accounts: [accountId, existing?.accountId],
    cards: [card?.id, existing?.cardId],
  });
  if (blocked) return fail(blocked);

  const current = todayISO().slice(0, 7);
  const common_ = {
    description: data.description,
    categoryId,
    memberId,
    notes: data.notes ?? null,
    accountId: card ? null : accountId,
    cardId: card?.id ?? null,
  };

  // Financiamento: valor do bem, entrada, juros e quanto já foi pago.
  let financingData: {
    assetType: "HOUSE" | "CAR" | "MOTORCYCLE" | "LAND" | "OTHER";
    totalValueCents: number;
    downPaymentCents: number | null;
    annualRateBp: number | null;
  } | null = null;
  if (financing?.success) {
    const f = financing.data;
    if (f.downPayment != null && f.downPayment >= f.totalValue) {
      return fail("Revise os campos destacados.", { downPayment: "A entrada precisa ser menor que o valor total." });
    }
    const mode = existing?.installmentMode ?? (newFinancing?.success ? newFinancing.data.installmentMode : null);
    let annualRateBp: number | null = null;
    if (mode === "SAC") {
      annualRateBp = parsePercentToBp(f.annualRate);
      if (annualRateBp == null || annualRateBp <= 0 || annualRateBp > 10000) {
        return fail("Revise os campos destacados.", { annualRate: "Informe os juros ao ano (ex.: 9,5)." });
      }
    }
    financingData = { assetType: f.assetType, totalValueCents: f.totalValue, downPaymentCents: f.downPayment, annualRateBp };
  }

  if (existing) {
    const startISO = toISODate(existing.startDate);
    const startMonth = startISO.slice(0, 7);
    const installmentTotal = existing.installmentTotal ?? 0;

    let monthlyDecreaseCents = existing.monthlyDecreaseCents;
    if (existing.kind === "FINANCING" && financingData && existing.installmentMode === "SAC" && financingData.annualRateBp) {
      monthlyDecreaseCents = sacMonthlyDecrease(
        financingData.totalValueCents - (financingData.downPaymentCents ?? 0),
        installmentTotal,
        financingData.annualRateBp,
      );
    }
    // O valor digitado é o deste mês: no SAC, a primeira parcela lançada era maior.
    const currentIndex = Math.max(0, monthIndex(startMonth, current));
    const amountCents =
      existing.installmentMode === "SAC" && monthlyDecreaseCents ? data.amount + currentIndex * monthlyDecreaseCents : data.amount;
    const startDate = bill?.success ? dateFromISO(dateInMonth(startMonth, bill.data.dueDay)) : existing.startDate;

    const updated = await db.recurrence.update({
      where: { id: existing.id },
      data: {
        ...common_,
        amountCents,
        startDate,
        monthlyDecreaseCents,
        ...(financingData
          ? {
              assetType: financingData.assetType,
              totalValueCents: financingData.totalValueCents,
              downPaymentCents: financingData.downPaymentCents,
              annualRateBp: financingData.annualRateBp,
              paidBeforeCents: financing?.success ? (financing.data.paidBefore ?? existing.paidBeforeCents) : existing.paidBeforeCents,
            }
          : {}),
      },
    });

    // Lançamentos deste mês em diante que ainda não foram pagos passam a usar os novos dados.
    const upcoming = await db.transaction.findMany({
      where: {
        recurrenceId: existing.id,
        recurrenceMonth: { gte: current },
        OR: [{ paid: false }, { cardId: { not: null } }],
      },
      select: { id: true, recurrenceMonth: true, parts: { select: { amountCents: true } } },
    });
    const newStartISO = toISODate(updated.startDate);
    await db.$transaction(
      upcoming.map((t) => {
        const month = t.recurrenceMonth!;
        const date = occurrenceDate(newStartISO, month);
        // Se parte já foi paga (pagamento parcial), o lançamento fica só com o que falta.
        const partsPaid = t.parts.reduce((s, p) => s + p.amountCents, 0);
        const left = Math.max(0, amountAt(updated, monthIndex(startMonth, month)) - partsPaid);
        return db.transaction.update({
          where: { id: t.id },
          data: {
            ...common_,
            amountCents: left,
            date: dateFromISO(date),
            invoiceMonth: card ? invoiceMonthFor(date, card.closingDay, card.dueDay) : null,
            paid: card || left === 0 ? true : false,
          },
        });
      }),
    );
    revalidateAll();
    return ok(kind === "FINANCING" ? "Financiamento atualizado." : type === "INCOME" ? "Receita fixa atualizada." : "Gasto fixo atualizado.");
  }

  if (kind === "FINANCING") {
    if (!newFinancing?.success || !financingData) return fail("Revise os campos destacados.");
    const n = newFinancing.data;
    if (n.paidInstallments >= n.installmentTotal) {
      return fail("Revise os campos destacados.", { paidInstallments: "Todas as parcelas já foram pagas." });
    }
    const monthlyDecreaseCents =
      n.installmentMode === "SAC" && financingData.annualRateBp
        ? sacMonthlyDecrease(
            financingData.totalValueCents - (financingData.downPaymentCents ?? 0),
            n.installmentTotal,
            financingData.annualRateBp,
          )
        : null;
    const paidBeforeCents =
      financing?.success && financing.data.paidBefore != null
        ? financing.data.paidBefore
        : suggestedPaidBefore({
            downPaymentCents: financingData.downPaymentCents ?? 0,
            paidInstallments: n.paidInstallments,
            nextAmountCents: data.amount,
            monthlyDecreaseCents: monthlyDecreaseCents ?? 0,
          });
    await db.recurrence.create({
      data: {
        ...common_,
        spaceId: ctx.spaceId,
        kind: "FINANCING",
        amountCents: data.amount,
        startDate: dateFromISO(n.nextDueDate),
        installmentTotal: n.installmentTotal,
        paidInstallmentsBefore: n.paidInstallments,
        installmentMode: n.installmentMode,
        monthlyDecreaseCents,
        paidBeforeCents,
        ...financingData,
        createdById: ctx.user.id,
      },
    });
    await syncRecurrences(ctx.spaceId);
    revalidateAll();
    return ok("Financiamento cadastrado. A parcela aparece todo mês até a última.");
  }

  // Conta do mês: começa neste mês ou no próximo (ou no mês escolhido, até um ano para trás ou para a frente).
  const b = bill!.success ? bill!.data : null;
  if (!b) return fail("Revise os campos destacados.");
  const startMonth = b.startMonth && isValidMonth(b.startMonth) ? b.startMonth : current;
  if (startMonth < addMonths(current, -12) || startMonth > addMonths(current, 12)) {
    return fail("Revise os campos destacados.", { startMonth: "Escolha um mês próximo." });
  }
  await db.recurrence.create({
    data: {
      ...common_,
      spaceId: ctx.spaceId,
      kind: "BILL",
      type,
      amountCents: data.amount,
      startDate: dateFromISO(dateInMonth(startMonth, b.dueDay)),
      createdById: ctx.user.id,
    },
  });
  await syncRecurrences(ctx.spaceId);
  revalidateAll();
  return ok(
    type === "INCOME" ? "Receita fixa criada. Ela aparece todo mês até você encerrar." : "Gasto fixo criado. Ele aparece todo mês até você encerrar.",
  );
}
