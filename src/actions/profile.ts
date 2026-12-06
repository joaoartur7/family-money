"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { cancelSubscriptionsForSpaces } from "@/lib/billing/service";
import { deleteSession } from "@/lib/session";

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

/**
 * Exclui a conta do usuário logado (direito de eliminação da LGPD).
 * - Apaga o espaço Pessoal e as famílias em que ele é o único membro.
 * - Nas famílias com outros membros, os lançamentos continuam, sem vínculo com a conta.
 * - Bloqueia se ele for host de uma família com outros membros (precisa transferir antes).
 */
export async function deleteAccountAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const password = String(formData.get("password") ?? "");
  if (!password) return fail("Informe sua senha.", { password: "Informe sua senha." });

  const user = await db.user.findUnique({ where: { id: ctx.user.id }, select: { id: true, passwordHash: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return fail("Senha incorreta.", { password: "Senha incorreta." });
  }

  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    select: {
      role: true,
      spaceId: true,
      space: { select: { name: true, type: true, _count: { select: { memberships: true } } } },
    },
  });

  const hostOfShared = memberships.filter(
    (m) => m.space.type === "FAMILY" && m.role === "HOST" && m.space._count.memberships > 1,
  );
  if (hostOfShared.length > 0) {
    const names = hostOfShared.map((m) => m.space.name).join(", ");
    return fail(
      `Você é host de ${names}. Antes de excluir a conta, transfira o papel de host para outro membro na página Família.`,
    );
  }

  const spacesToDelete = memberships
    .filter((m) => m.space.type === "PERSONAL" || m.space._count.memberships <= 1)
    .map((m) => m.spaceId);

  if (!(await cancelSubscriptionsForSpaces(spacesToDelete))) {
    return fail("Não foi possível cancelar a assinatura da sua família agora. Tente novamente em instantes.");
  }

  await db.$transaction([
    db.space.deleteMany({ where: { id: { in: spacesToDelete } } }),
    db.user.delete({ where: { id: user.id } }),
  ]);

  await deleteSession();
  redirect("/entrar?conta=excluida");
}
