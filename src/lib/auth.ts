import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession, SPACE_COOKIE } from "@/lib/session";
import { billingMode } from "@/lib/billing/config";
import { resolveAccess } from "@/lib/billing/access";
import { syncRecurrences } from "@/lib/recurrences";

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

  const rows = await db.membership.findMany({
    where: { userId: user.id },
    include: { space: { include: { plan: true } } },
    orderBy: { joinedAt: "asc" },
  });
  if (rows.length === 0) return null;

  // O Premium é de cada pessoa (a assinatura fica no espaço Pessoal dela).
  // Uma família é Premium quando o host dela tem o Premium.
  const billing = billingMode();
  const familyIds = rows.filter((r) => r.space.type === "FAMILY").map((r) => r.spaceId);
  const hosts = familyIds.length
    ? await db.membership.findMany({
        where: { spaceId: { in: familyIds }, role: "HOST" },
        select: {
          spaceId: true,
          user: {
            select: {
              memberships: {
                where: { space: { type: "PERSONAL" } },
                select: { space: { select: { plan: true } } },
                orderBy: { joinedAt: "asc" },
                take: 1,
              },
            },
          },
        },
      })
    : [];
  const hostPlan = new Map(hosts.map((h) => [h.spaceId, h.user.memberships[0]?.space.plan ?? null]));
  const personal = rows.find((r) => r.space.type === "PERSONAL");
  /** Assinatura da própria pessoa. */
  const ownAccess = resolveAccess(personal?.space.plan ?? null, billing);

  // Família sem Premium: só o host continua usando; os membros ficam bloqueados
  // até o host assinar de novo (os dados são mantidos).
  const memberships = rows.map(({ space, ...m }) => {
    const access = space.type === "FAMILY" ? resolveAccess(hostPlan.get(m.spaceId) ?? null, billing) : null;
    return { ...m, space, access, locked: Boolean(access && !access.premium && m.role !== "HOST") };
  });
  const available = memberships.filter((m) => !m.locked);
  // Premium vale para a pessoa em tudo: na família assinante e no espaço Pessoal.
  // Sem cobrança configurada, ninguém tem limites.
  const premium = !billing || ownAccess.premium || memberships.some((m) => m.access?.premium);

  const store = await cookies();
  const preferred = store.get(SPACE_COOKIE)?.value;
  const active =
    available.find((m) => m.spaceId === preferred) ??
    available.find((m) => m.space.type === "PERSONAL") ??
    available[0];
  if (!active) return null;

  // Lança as cobranças do mês (assinaturas e, no Premium, gastos e receitas fixos) antes de qualquer leitura.
  try {
    await syncRecurrences(active.spaceId, { fixed: premium });
  } catch (error) {
    console.error("[assinaturas] falha ao lançar cobranças", error);
  }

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
    /** Plano da família ativa, que é o do host (null no espaço Pessoal). */
    access: active.access,
    /** Assinatura da própria pessoa. */
    ownAccess,
    /** Criar família é do Premium: precisa da assinatura da própria pessoa. */
    canCreateFamily: !billing || ownAccess.premium,
    /** Sem limites do plano Grátis (Premium em alguma família, ou cobrança desligada). */
    premium,
    /** Espaços que a pessoa usa; os limites do plano Grátis somam todos eles. */
    usableSpaceIds: available.map((m) => m.spaceId),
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
