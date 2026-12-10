"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { addMonths, isValidMonth } from "@/lib/dates";

const BudgetSchema = z.object({
  categoryId: z.string().min(1, { error: "Escolha uma categoria." }),
  month: z.string().refine(isValidMonth, { message: "Mês inválido." }),
  limit: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe um limite maior que zero." });
      return z.NEVER;
    }
    return cents;
  }),
});

/** Cria ou atualiza o limite de uma categoria no mês. */
export async function saveBudgetAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = BudgetSchema.safeParse({
    categoryId: formData.get("categoryId") ?? "",
    month: formData.get("month"),
    limit: formData.get("limit") ?? "",
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const category = await db.category.findFirst({
    where: { id: d.categoryId, spaceId: ctx.spaceId, kind: "EXPENSE" },
    select: { id: true },
  });
  if (!category) return fail("Categoria inválida.", { categoryId: "Categoria inválida." });

  const existing = await db.budget.findUnique({
    where: { spaceId_categoryId_month: { spaceId: ctx.spaceId, categoryId: d.categoryId, month: d.month } },
  });
  if (existing) {
    if (!canModify(ctx, existing.createdById)) return fail("Apenas o host ou quem criou pode alterar este limite.");
    await db.budget.update({ where: { id: existing.id }, data: { limitCents: d.limit } });
  } else {
    await db.budget.create({
      data: { spaceId: ctx.spaceId, categoryId: d.categoryId, month: d.month, limitCents: d.limit, createdById: ctx.user.id },
    });
  }
  revalidatePath("/", "layout");
  return ok(existing ? "Limite atualizado." : "Limite criado.");
}

export async function deleteBudgetAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const budget = await db.budget.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!budget) return fail("Limite não encontrado.");
  if (!canModify(ctx, budget.createdById)) return fail("Sem permissão para remover este limite.");
  await db.budget.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}

/** Copia os limites do mês anterior para o mês informado (sem sobrescrever). */
export async function copyPreviousBudgetsAction(month: string): Promise<ActionResult> {
  const ctx = await getContext();
  if (!isValidMonth(month)) return fail("Mês inválido.");
  const previous = await db.budget.findMany({ where: { spaceId: ctx.spaceId, month: addMonths(month, -1) } });
  if (previous.length === 0) return fail("Não há limites definidos no mês anterior.");
  const current = await db.budget.findMany({ where: { spaceId: ctx.spaceId, month }, select: { categoryId: true } });
  const taken = new Set(current.map((b) => b.categoryId));
  const toCreate = previous.filter((b) => !taken.has(b.categoryId));
  if (toCreate.length === 0) return fail("Todos os limites do mês anterior já existem neste mês.");
  await db.budget.createMany({
    data: toCreate.map((b) => ({
      spaceId: ctx.spaceId,
      categoryId: b.categoryId,
      month,
      limitCents: b.limitCents,
      createdById: ctx.user.id,
    })),
  });
  revalidatePath("/", "layout");
  return ok(`${toCreate.length} limite(s) copiado(s).`);
}
