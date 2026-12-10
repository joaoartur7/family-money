"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { canModify, getContext } from "@/lib/auth";
import { validOwner } from "@/lib/member-view";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { dateFromISO, isValidISODate } from "@/lib/dates";

const AssetSchema = z.object({
  name: z.string().trim().min(1, { error: "Dê um nome para o item." }).max(60),
  kind: z.enum(["PROPERTY", "VEHICLE", "JEWELRY", "ELECTRONICS", "ART", "INVESTMENT", "OTHER"]),
  value: z.string().transform((v, ctx) => {
    const cents = parseMoneyToCents(v);
    if (cents == null || cents <= 0 || cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Informe quanto vale o item." });
      return z.NEVER;
    }
    return cents;
  }),
  acquiredAt: z
    .string()
    .optional()
    .refine((v) => !v || isValidISODate(v), { message: "Data inválida." }),
  notes: z.string().trim().max(200).optional(),
  ownerId: z.string().optional(),
});

/** Cria ou edita um bem / item de valor do patrimônio. */
export async function saveAssetAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;
  const parsed = AssetSchema.safeParse({
    name: formData.get("name"),
    kind: formData.get("kind") || "OTHER",
    value: formData.get("value") ?? "",
    acquiredAt: (formData.get("acquiredAt") as string) || undefined,
    notes: (formData.get("notes") as string) || undefined,
    ownerId: (formData.get("ownerId") as string) || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const data = {
    name: d.name,
    kind: d.kind,
    valueCents: d.value,
    acquiredAt: d.acquiredAt ? dateFromISO(d.acquiredAt) : null,
    notes: d.notes || null,
    // Dono só existe na família e precisa ser membro dela; vazio = bem da família.
    ownerId: ctx.isFamily ? validOwner(ctx, d.ownerId) : null,
  };
  if (id) {
    const asset = await db.asset.findFirst({ where: { id, spaceId: ctx.spaceId, removedAt: null } });
    if (!asset) return fail("Item não encontrado.");
    if (!canModify(ctx, asset.createdById)) return fail("Apenas o host ou quem cadastrou pode editar este item.");
    await db.asset.update({ where: { id }, data });
  } else {
    await db.asset.create({ data: { ...data, spaceId: ctx.spaceId, createdById: ctx.user.id } });
  }
  revalidatePath("/", "layout");
  return ok(id ? "Item atualizado." : "Item adicionado ao patrimônio.");
}

/**
 * Tira um item do patrimônio (vendido, perdido...). O que veio de um
 * financiamento quitado só fica marcado como removido, para não voltar sozinho.
 */
export async function removeAssetAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  const asset = await db.asset.findFirst({ where: { id, spaceId: ctx.spaceId, removedAt: null } });
  if (!asset) return fail("Item não encontrado.");
  if (!canModify(ctx, asset.createdById)) return fail("Apenas o host ou quem cadastrou pode remover este item.");
  if (asset.recurrenceId) await db.asset.update({ where: { id }, data: { removedAt: new Date() } });
  else await db.asset.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok("Item removido do patrimônio.");
}
