import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession, SPACE_COOKIE } from "@/lib/session";

/** Usuário logado (ou null). Deduplicado por requisição. */
export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  return db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, color: true, createdAt: true },
  });
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

async function loadContext() {
  const user = await getCurrentUser();
  if (!user) return null;

  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { space: true },
    orderBy: { joinedAt: "asc" },
  });
  if (memberships.length === 0) return null;

  const store = await cookies();
  const preferred = store.get(SPACE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.spaceId === preferred) ??
    memberships.find((m) => m.space.type === "PERSONAL") ??
    memberships[0];

  const members = await db.membership.findMany({
    where: { spaceId: active.spaceId },
    include: { user: { select: { id: true, name: true, email: true, color: true } } },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
  });

  return {
    user,
    memberships,
    membership: active,
    space: active.space,
    spaceId: active.spaceId,
    isHost: active.role === "HOST",
    isFamily: active.space.type === "FAMILY",
    members: members.map((m) => ({ ...m.user, role: m.role, joinedAt: m.joinedAt })),
  };
}

/**
 * Contexto do usuário logado: usuário, espaço ativo (pessoal ou família),
 * papel no espaço e membros. Redireciona para o login se não houver sessão válida.
 */
export const getContext = cache(async () => {
  const ctx = await loadContext();
  // Sessão inválida (ex.: usuário removido): /sair limpa os cookies.
  if (!ctx) redirect("/sair");
  return ctx;
});

export type AppContext = Awaited<ReturnType<typeof getContext>>;
export type SpaceMember = AppContext["members"][number];

/** Host pode tudo; demais membros podem alterar o que eles mesmos criaram. */
export function canModify(ctx: AppContext, createdById: string | null | undefined) {
  return ctx.isHost || (!!createdById && createdById === ctx.user.id);
}
