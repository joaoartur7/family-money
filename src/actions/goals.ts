"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { validOwner } from "@/lib/member-view";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { dateFromISO, isValidISODate } from "@/lib/dates";
import { atLimit, getPlanLimits, limitReachedMessage, lockedReason } from "@/lib/limits";

const GoalSchema = z.object({
  name: z.string().trim().min(1, { error: "Dê um nome para a meta." }).max(60),
  type: z.enum(["RESERVE", "TRAVEL", "PURCHASE", "OTHER"]),
  target: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe o valor da meta." });
      return z.NEVER;
    }
    return cents;
  }),
  deadline: z
    .string()
    .optional()
    .refine((v) => !v || isValidISODate(v), { message: "Data inválida." }),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0d9488"),
  ownerId: z.string().optional(),
});

export async function saveGoalAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;
  const parsed = GoalSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    target: formData.get("target") ?? "",
    deadline: (formData.get("deadline") as string) || undefined,
    color: formData.get("color") || undefined,
    ownerId: (formData.get("ownerId") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const data = {
    name: d.name,
    type: d.type,
    targetCents: d.target,
    deadline: d.deadline ? dateFromISO(d.deadline) : null,
    color: d.color,
    // Responsável só existe na família e precisa ser membro dela; vazio = meta da família.
    ownerId: ctx.isFamily ? validOwner(ctx, d.ownerId) : null,
  };
  if (id) {
    const goal = await db.goal.findFirst({ where: { id, spaceId: ctx.spaceId } });
    if (!goal) return fail("Meta não encontrada.");
    if (!canModify(ctx, goal.createdById)) return fail("Apenas o host ou quem criou pode editar esta meta.");
    const blocked = await lockedReason({ goals: [id] });
    if (blocked) return fail(blocked);
    await db.goal.update({ where: { id }, data });
  } else {
    if (atLimit(await getPlanLimits(), "goals")) return fail(limitReachedMessage("goals"));
    const initial = parseMoneyToCents((formData.get("initial") as string) || "");
    await db.goal.create({
      data: {
        ...data,
        spaceId: ctx.spaceId,
        createdById: ctx.user.id,
        contributions:
          initial && initial > 0
            ? { create: { amountCents: initial, date: new Date(), note: "Valor inicial", userId: ctx.user.id } }
            : undefined,
      },
    });
  }
  revalidatePath("/", "layout");
  return ok(id ? "Meta atualizada." : "Meta criada.");
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const goal = await db.goal.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!goal) return fail("Meta não encontrada.");
  if (!canModify(ctx, goal.createdById)) return fail("Sem permissão para excluir esta meta.");
  await db.goal.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}

const ContributionSchema = z.object({
  goalId: z.string().min(1),
  direction: z.enum(["deposit", "withdraw"]),
  amount: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero." });
      return z.NEVER;
    }
    return cents;
  }),
  date: z.string().refine(isValidISODate, { message: "Data inválida." }),
  note: z.string().trim().max(120).optional(),
});

export async function addContributionAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = ContributionSchema.safeParse({
    goalId: formData.get("goalId"),
    direction: formData.get("direction") ?? "deposit",
    amount: formData.get("amount") ?? "",
    date: formData.get("date"),
    note: (formData.get("note") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const goal = await db.goal.findFirst({ where: { id: d.goalId, spaceId: ctx.spaceId }, include: { contributions: true } });
  if (!goal) return fail("Meta não encontrada.");
  const blocked = await lockedReason({ goals: [goal.id] });
  if (blocked) return fail(blocked);

  const saved = goal.contributions.reduce((s, c) => s + c.amountCents, 0);
  if (d.direction === "withdraw" && d.amount > saved) {
    return fail("O resgate é maior que o valor guardado.", { amount: "Valor maior que o guardado." });
  }

  await db.goalContribution.create({
    data: {
      goalId: goal.id,
      amountCents: d.direction === "withdraw" ? -d.amount : d.amount,
      date: dateFromISO(d.date),
      note: d.note ?? null,
      userId: ctx.user.id,
    },
  });
  revalidatePath("/", "layout");
  return ok(d.direction === "withdraw" ? "Resgate registrado." : "Depósito registrado.");
}

export async function deleteContributionAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const c = await db.goalContribution.findFirst({ where: { id, goal: { spaceId: ctx.spaceId } } });
  if (!c) return fail("Movimentação não encontrada.");
  if (!canModify(ctx, c.userId)) return fail("Sem permissão para excluir esta movimentação.");
  const blocked = await lockedReason({ goals: [c.goalId] });
  if (blocked) return fail(blocked);
  await db.goalContribution.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}
