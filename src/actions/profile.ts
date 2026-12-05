"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";

const ProfileSchema = z.object({
  name: z.string().trim().min(2, { error: "Informe seu nome." }).max(60),
  email: z.email({ error: "E-mail inválido." }).trim().toLowerCase(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export async function updateProfileAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = ProfileSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    color: formData.get("color"),
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  if (d.email !== ctx.user.email) {
    const taken = await db.user.findUnique({ where: { email: d.email }, select: { id: true } });
    if (taken) return fail("Este e-mail já está em uso.", { email: "E-mail já em uso." });
  }
  await db.user.update({ where: { id: ctx.user.id }, data: d });
  revalidatePath("/", "layout");
  return ok("Perfil atualizado.");
}

const PasswordSchema = z.object({
  current: z.string().min(1, { error: "Informe a senha atual." }),
  next: z
    .string()
    .min(8, { error: "A nova senha precisa ter pelo menos 8 caracteres." })
    .regex(/[a-zA-Z]/, { error: "Use pelo menos uma letra." })
    .regex(/[0-9]/, { error: "Use pelo menos um número." }),
});

export async function changePasswordAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const parsed = PasswordSchema.safeParse({ current: formData.get("current"), next: formData.get("next") });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const user = await db.user.findUnique({ where: { id: ctx.user.id } });
  if (!user || !(await bcrypt.compare(parsed.data.current, user.passwordHash))) {
    return fail("Senha atual incorreta.", { current: "Senha incorreta." });
  }
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(parsed.data.next, 10) } });
  return ok("Senha alterada.");
}
