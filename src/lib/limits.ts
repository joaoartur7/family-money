import { cache } from "react";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { FREE_LIMITS, type LimitKind } from "@/lib/billing/plans";
import { addMonths, currentMonth } from "@/lib/dates";

/**
 * Limites do plano Grátis. Valem para quem não tem Premium e somam todos os
 * espaços que a pessoa usa (o Pessoal e as famílias sem Premium em que é host).
 *
 * Itens além do limite (ex.: depois que o Premium acaba) não são apagados:
 * os mais antigos continuam livres e os excedentes ficam bloqueados, só para
 * consulta, até a pessoa assinar ou excluir/arquivar o que sobra.
 */
export type KindUsage = { used: number; limit: number; locked: string[] };
export type PlanLimits = { limited: boolean } & Record<LimitKind, KindUsage>;

/** Os `limit` primeiros (mais antigos) ficam livres; o resto fica bloqueado. */
export function splitByLimit(orderedIds: string[], limit: number): KindUsage {
  return { used: orderedIds.length, limit, locked: orderedIds.slice(limit) };
}

const NONE: KindUsage = { used: 0, limit: Infinity, locked: [] };
const UNLIMITED: PlanLimits = { limited: false, accounts: NONE, cards: NONE, goals: NONE };

export const getPlanLimits = cache(async (): Promise<PlanLimits> => {
  const ctx = await getContext();
  if (ctx.premium) return UNLIMITED;

  const inSpaces = { spaceId: { in: ctx.usableSpaceIds } };
  const orderBy = [{ createdAt: "asc" as const }, { id: "asc" as const }];
  const [accounts, cards, goals] = await Promise.all([
    db.account.findMany({ where: { ...inSpaces, archived: false }, select: { id: true }, orderBy }),
    db.creditCard.findMany({ where: { ...inSpaces, archived: false }, select: { id: true }, orderBy }),
    db.goal.findMany({ where: inSpaces, select: { id: true }, orderBy }),
  ]);
  return {
    limited: true,
    accounts: splitByLimit(accounts.map((a) => a.id), FREE_LIMITS.accounts),
    cards: splitByLimit(cards.map((c) => c.id), FREE_LIMITS.cards),
    goals: splitByLimit(goals.map((g) => g.id), FREE_LIMITS.goals),
  };
});

export function isLocked(limits: PlanLimits, kind: LimitKind, id: string | null | undefined) {
  return !!id && limits[kind].locked.includes(id);
}

/** Já usou tudo o que o plano Grátis permite (não pode cadastrar mais). */
export function atLimit(limits: PlanLimits, kind: LimitKind) {
  return limits.limited && limits[kind].used >= limits[kind].limit;
}

const COPY: Record<LimitKind, { quota: string; locked: string }> = {
  accounts: {
    quota: `até ${FREE_LIMITS.accounts} contas ativas`,
    locked: "Esta conta está bloqueada no plano Grátis. Assine o Premium para voltar a usá-la.",
  },
  cards: {
    quota: `${FREE_LIMITS.cards} cartão de crédito`,
    locked: "Este cartão está bloqueado no plano Grátis. Assine o Premium para voltar a usá-lo.",
  },
  goals: {
    quota: `${FREE_LIMITS.goals} meta`,
    locked: "Esta meta está bloqueada no plano Grátis. Assine o Premium para voltar a usá-la.",
  },
};

export function limitReachedMessage(kind: LimitKind) {
  return `No plano Grátis você pode ter ${COPY[kind].quota}. Assine o Premium para ter mais.`;
}

export function lockedMessage(kind: LimitKind) {
  return COPY[kind].locked;
}

type Refs = Partial<Record<LimitKind, (string | null | undefined)[]>>;

/** Mensagem de erro se alguma referência estiver bloqueada; null se estiver tudo livre. */
export async function lockedReason(refs: Refs): Promise<string | null> {
  const limits = await getPlanLimits();
  if (!limits.limited) return null;
  for (const kind of ["accounts", "cards", "goals"] as const) {
    if (refs[kind]?.some((id) => isLocked(limits, kind, id))) return lockedMessage(kind);
  }
  return null;
}

/** Primeiro mês que o plano Grátis mostra nos relatórios e gráficos. */
export function freeHistoryStart(month = currentMonth()) {
  return addMonths(month, -(FREE_LIMITS.reportMonths - 1));
}

const NOUN: Record<LimitKind, { one: string; many: string; gender: "a" | "o"; active: [string, string]; fix: string }> = {
  accounts: { one: "conta", many: "contas", gender: "a", active: ["conta ativa", "contas ativas"], fix: "Arquive ou exclua as que sobraram" },
  cards: { one: "cartão", many: "cartões", gender: "o", active: ["cartão", "cartões"], fix: "Exclua os que sobraram" },
  goals: { one: "meta", many: "metas", gender: "a", active: ["meta", "metas"], fix: "Exclua as que sobraram" },
};

/** Texto do aviso de limite numa página (null quando não há o que avisar). */
export function limitNotice(limits: PlanLimits, kind: LimitKind, multipleSpaces: boolean): string | null {
  if (!limits.limited) return null;
  const { used, limit, locked } = limits[kind];
  const n = NOUN[kind];
  const quota = `${limit} ${n.active[limit === 1 ? 0 : 1]}`;
  const where = multipleSpaces ? ", somando todos os seus espaços" : "";
  if (locked.length) {
    const what =
      locked.length > 1
        ? `${locked.length} ${n.many} ficaram bloquead${n.gender}s e continuam visíveis`
        : `1 ${n.one} ficou bloquead${n.gender} e continua visível`;
    return `${what} só para consulta, por passar do limite do plano Grátis (${quota}${where}). ${n.fix} ou assine o Premium para liberar.`;
  }
  if (used >= limit) {
    return `Você já usa ${used} de ${quota} do plano Grátis${where}. Assine o Premium para ter ${n.many} ilimitad${n.gender}s.`;
  }
  return null;
}
