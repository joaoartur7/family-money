"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/lib/db";
import { createSession, deleteSession, setActiveSpaceCookie } from "@/lib/session";
import { createPersonalSpace, findFamilyByInvite } from "@/lib/spaces";
import { fail, zodFieldErrors, type ActionResult } from "@/lib/action";
import { PALETTE } from "@/lib/defaults";
import { getFamilyAccess } from "@/lib/billing/service";
import { setFlash } from "@/lib/flash";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, { error: "Informe seu nome." }).max(60, { error: "Nome muito longo." }),
  email: z.email({ error: "Informe um e-mail válido." }).trim().toLowerCase(),
  password: z
    .string()
    .min(8, { error: "A senha precisa ter pelo menos 8 caracteres." })
    .regex(/[a-zA-Z]/, { error: "A senha precisa ter pelo menos uma letra." })
    .regex(/[0-9]/, { error: "A senha precisa ter pelo menos um número." }),
  inviteCode: z.string().trim().optional(),
});

const LoginSchema = z.object({
  email: z.email({ error: "Informe um e-mail válido." }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Informe sua senha." }),
});

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function registerAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = RegisterSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    inviteCode: formData.get("inviteCode") || undefined,
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));
  const { name, email, password, inviteCode } = parsed.data;

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return fail("Este e-mail já está cadastrado.", { email: "Este e-mail já está cadastrado." });

  const family = inviteCode ? await findFamilyByInvite(inviteCode) : null;
  if (inviteCode && !family) return fail("Código de convite inválido.", { inviteCode: "Código não encontrado." });
  if (family && !(await getFamilyAccess(family.id)).premium) {
    return fail("Esta família ainda não tem o plano Premium.", {
      inviteCode: "A família precisa do Premium para receber membros. Peça ao host para assinar ou crie a conta sem o convite.",
    });
  }

  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    },
  });
  const personal = await createPersonalSpace(user.id);

  let activeSpaceId = personal.id;
  if (family) {
    await db.membership.create({ data: { userId: user.id, spaceId: family.id, role: "MEMBER" } });
    activeSpaceId = family.id;
  }

  await createSession(user.id);
  await setActiveSpaceCookie(activeSpaceId);
  await setFlash(family ? `Conta criada! Você já está na família "${family.name}".` : "Conta criada! Boas-vindas ao Prospéra System.");
  redirect("/dashboard");
}

export async function loginAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return fail("Revise os campos destacados.", zodFieldErrors(parsed.error.issues));

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const valid = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !valid) return fail("E-mail ou senha incorretos.");

  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  await deleteSession();
  redirect("/entrar");
}
