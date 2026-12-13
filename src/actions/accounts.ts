"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { validOwner } from "@/lib/member-view";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { atLimit, getPlanLimits, limitReachedMessage, lockedReason } from "@/lib/limits";
import { isCashAccount } from "@/lib/defaults";

const AccountSchema = z.object({
  name: z.string().trim().min(1, { error: "Informe um nome." }).max(60),
  institution: z.string().trim().max(60).optional(),
  type: z.enum(["CHECKING", "SAVINGS", "INVESTMENT", "WALLET", "OTHER", "CASH", "PIGGY_BANK"]),
  initialBalance: z.string().transform((v, ctx) => {
    if (!v.trim()) return 0;
    const cents = parseMoneyToCents(v);
    if (cents == null || Math.abs(cents) > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Valor inválido." });
      return z.NEVER;
    }
    return cents;
  }),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0d9488"),
  ownerId: z.string().optional(),
});

export async function saveAccountAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;
  const parsed = AccountSchema.safeParse({
    name: formData.get("name"),
    institution: (formData.get("institution") as string) || undefined,
    type: formData.get("type"),
    initialBalance: formData.get("initialBalance") ?? "",
    color: formData.get("color") || undefined,
    ownerId: (formData.get("ownerId") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const data = {
    name: d.name,
    institution: d.institution ?? null,
    type: d.type,
    initialBalanceCents: d.initialBalance,
    color: d.color,
    // Titular só existe na família e precisa ser membro dela; vazio = da família.
    ownerId: ctx.isFamily ? validOwner(ctx, d.ownerId) : null,
  };

  if (id) {
    const acc = await db.account.findFirst({ where: { id, spaceId: ctx.spaceId } });
    if (!acc) return fail("Conta não encontrada.");
    if (!canModify(ctx, acc.createdById)) return fail("Apenas o host ou quem criou pode editar esta conta.");
    const blocked = await lockedReason({ accounts: [id] });
    if (blocked) return fail(blocked);
    await db.account.update({ where: { id }, data });
  } else {
    if (atLimit(await getPlanLimits(), "accounts")) return fail(limitReachedMessage("accounts"));
    await db.account.create({ data: { ...data, spaceId: ctx.spaceId, createdById: ctx.user.id } });
  }
  revalidatePath("/", "layout");
  if (id) return ok("Conta atualizada.");
  return ok(isCashAccount(d.type) ? "Dinheiro adicionado." : "Conta criada.");
}

export async function toggleArchiveAccountAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const acc = await db.account.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!acc) return fail("Conta não encontrada.");
  if (!canModify(ctx, acc.createdById)) return fail("Sem permissão para alterar esta conta.");
  // Reativar conta como cadastrar uma nova: precisa caber no plano.
  if (acc.archived && atLimit(await getPlanLimits(), "accounts")) return fail(limitReachedMessage("accounts"));
  await db.account.update({ where: { id }, data: { archived: !acc.archived } });
  revalidatePath("/", "layout");
  return ok();
}

export async function deleteAccountAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const acc = await db.account.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!acc) return fail("Conta não encontrada.");
  if (!canModify(ctx, acc.createdById)) return fail("Sem permissão para excluir esta conta.");
  await db.account.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}
