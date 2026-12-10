"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { CATEGORY_ICON_KEYS } from "@/lib/defaults";

const CategorySchema = z.object({
  name: z.string().trim().min(1, { error: "Informe um nome." }).max(40),
  kind: z.enum(["INCOME", "EXPENSE"]),
  icon: z.enum(CATEGORY_ICON_KEYS).default("tag"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#64748b"),
});

export async function saveCategoryAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const id = (formData.get("id") as string) || null;
  const parsed = CategorySchema.safeParse({
    name: formData.get("name"),
    kind: formData.get("kind"),
    icon: formData.get("icon") || undefined,
    color: formData.get("color") || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;

  const duplicate = await db.category.findFirst({
    where: { spaceId: ctx.spaceId, kind: d.kind, name: d.name, NOT: id ? { id } : undefined },
    select: { id: true },
  });
  if (duplicate) return fail("Já existe uma categoria com este nome.", { name: "Nome já usado." });

  if (id) {
    if (!ctx.isHost) return fail("Apenas o host pode editar categorias.");
    const cat = await db.category.findFirst({ where: { id, spaceId: ctx.spaceId } });
    if (!cat) return fail("Categoria não encontrada.");
    // O tipo (receita/despesa) não muda depois de criado.
    await db.category.update({ where: { id }, data: { name: d.name, icon: d.icon, color: d.color } });
  } else {
    await db.category.create({ data: { ...d, spaceId: ctx.spaceId } });
  }
  revalidatePath("/", "layout");
  return ok(id ? "Categoria atualizada." : "Categoria criada.");
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const ctx = await getContext();
  if (!ctx.isHost) return fail("Apenas o host pode excluir categorias.");
  const cat = await db.category.findFirst({ where: { id, spaceId: ctx.spaceId } });
  if (!cat) return fail("Categoria não encontrada.");
  // Lançamentos ficam "Sem categoria"; limites da categoria são removidos.
  await db.category.delete({ where: { id } });
  revalidatePath("/", "layout");
  return ok();
}
