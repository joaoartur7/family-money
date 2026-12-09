"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { setActiveSpaceCookie } from "@/lib/session";
import { createFamilySpace, findFamilyByInvite, generateInviteCode } from "@/lib/spaces";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action";
import { cancelSubscriptionsForSpaces, getFamilyAccess } from "@/lib/billing/service";

const DELETE_FAMILY_WORD = "EXCLUIR";

const NOT_PREMIUM_JOIN =
  "Esta família está sem o Premium e não pode receber membros. Peça ao host para assinar o Premium.";

const NameSchema = z.object({
  name: z.string().trim().min(2, { error: "Informe um nome para a família." }).max(50, { error: "Nome muito longo." }),
});

function revalidateAll() {
  revalidatePath("/", "layout");
}

/** Cria uma família; quem cria é o host. */
export async function createFamilyAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  if (!ctx.canCreateFamily) {
    return fail("Criar uma família é um recurso do Premium. Assine na página Plano para criar a sua.");
  }
  const parsed = NameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return fail("Revise o nome.", zodFieldErrors(parsed.error.issues));
  const space = await createFamilySpace(ctx.user.id, parsed.data.name);
  await setActiveSpaceCookie(space.id);
  revalidateAll();
  return ok(`Família "${space.name}" criada. Compartilhe o código de convite!`);
}

/** Entra em uma família usando o código de convite. */
export async function joinFamilyAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ctx = await getContext();
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return fail("Informe o código.", { code: "Informe o código de convite." });
  const family = await findFamilyByInvite(code);
  if (!family) return fail("Código inválido ou desativado.", { code: "Código não encontrado." });

  const already = await db.membership.findUnique({
    where: { userId_spaceId: { userId: ctx.user.id, spaceId: family.id } },
  });
  const access = await getFamilyAccess(family.id);
  if (!access.premium && already?.role !== "HOST") return fail(NOT_PREMIUM_JOIN);
  if (!already) {
    await db.membership.create({ data: { userId: ctx.user.id, spaceId: family.id, role: "MEMBER" } });
  }
  await setActiveSpaceCookie(family.id);
  revalidateAll();
  return ok(already ? `Você já faz parte de "${family.name}".` : `Bem-vindo(a) à família "${family.name}"!`);
}

async function requireFamilyHost() {
  const ctx = await getContext();
  if (!ctx.isFamily) return { ctx, error: fail("Abra uma família para gerenciar membros.") };
  if (!ctx.isHost) return { ctx, error: fail("Apenas o host da família pode fazer isso.") };
  return { ctx, error: null };
}

export async function renameFamilyAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  const parsed = NameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return fail("Revise o nome.", zodFieldErrors(parsed.error.issues));
  await db.space.update({ where: { id: ctx.spaceId }, data: { name: parsed.data.name } });
  revalidateAll();
  return ok("Nome atualizado.");
}

export async function regenerateInviteAction(): Promise<ActionResult> {
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  await db.space.update({ where: { id: ctx.spaceId }, data: { inviteCode: await generateInviteCode() } });
  revalidateAll();
  return ok("Novo código gerado.");
}

export async function disableInviteAction(): Promise<ActionResult> {
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  await db.space.update({ where: { id: ctx.spaceId }, data: { inviteCode: null } });
  revalidateAll();
  return ok("Convites desativados.");
}

export async function removeMemberAction(userId: string): Promise<ActionResult> {
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  if (userId === ctx.user.id) return fail("Você não pode remover a si mesmo.");
  const membership = await db.membership.findUnique({ where: { userId_spaceId: { userId, spaceId: ctx.spaceId } } });
  if (!membership) return fail("Membro não encontrado.");
  await db.membership.delete({ where: { id: membership.id } });
  revalidateAll();
  return ok("Membro removido.");
}

/** Passa o papel de host para outro membro (o host atual vira membro). */
export async function transferHostAction(userId: string): Promise<ActionResult> {
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  if (userId === ctx.user.id) return fail("Você já é o host.");
  const target = await db.membership.findUnique({ where: { userId_spaceId: { userId, spaceId: ctx.spaceId } } });
  if (!target) return fail("Membro não encontrado.");
  await db.$transaction([
    db.membership.update({ where: { id: target.id }, data: { role: "HOST" } }),
    db.membership.update({ where: { id: ctx.membership.id }, data: { role: "MEMBER" } }),
  ]);
  revalidateAll();
  return ok("Host transferido.");
}

export async function leaveFamilyAction(): Promise<ActionResult> {
  const ctx = await getContext();
  if (!ctx.isFamily) return fail("Você está no espaço pessoal.");
  if (ctx.isHost) {
    return fail(
      ctx.members.length > 1
        ? "Transfira o papel de host para outro membro antes de sair."
        : "Você é o único membro. Exclua a família se não for mais usá-la.",
    );
  }
  await db.membership.delete({ where: { id: ctx.membership.id } });
  const personal = ctx.memberships.find((m) => m.space.type === "PERSONAL");
  if (personal) await setActiveSpaceCookie(personal.spaceId);
  revalidateAll();
  return ok();
}

/** Exclui a família. Exige que o host tenha digitado "EXCLUIR", em maiúsculas, para confirmar. */
export async function deleteFamilyAction(confirmation?: string): Promise<ActionResult> {
  if (typeof confirmation !== "string" || confirmation.trim() !== DELETE_FAMILY_WORD) {
    return fail(`Digite "${DELETE_FAMILY_WORD}", em letras maiúsculas, para confirmar a exclusão.`);
  }
  const { ctx, error } = await requireFamilyHost();
  if (error) return error;
  if (!(await cancelSubscriptionsForSpaces([ctx.spaceId]))) {
    return fail("Não foi possível cancelar a assinatura desta família agora. Tente novamente em instantes.");
  }
  await db.space.delete({ where: { id: ctx.spaceId } });
  const personal = ctx.memberships.find((m) => m.space.type === "PERSONAL");
  if (personal) await setActiveSpaceCookie(personal.spaceId);
  revalidateAll();
  return ok();
}
