import { db } from "@/lib/db";
import type { AppContext } from "@/lib/auth";
import { getPlanLimits, isLocked } from "@/lib/limits";

/** Dados serializáveis usados pelos formulários (selects de conta, cartão, categoria, membro). */
export async function getFormOptions(ctx: AppContext) {
  const [categories, allAccounts, allCards, limits] = await Promise.all([
    db.category.findMany({
      where: { spaceId: ctx.spaceId },
      select: { id: true, name: true, icon: true, color: true, kind: true },
      orderBy: { name: "asc" },
    }),
    db.account.findMany({
      where: { spaceId: ctx.spaceId, archived: false },
      select: { id: true, name: true, color: true, type: true },
      orderBy: { createdAt: "asc" },
    }),
    db.creditCard.findMany({
      where: { spaceId: ctx.spaceId, archived: false },
      select: { id: true, name: true, color: true, closingDay: true, dueDay: true },
      orderBy: { createdAt: "asc" },
    }),
    getPlanLimits(),
  ]);
  // Contas e cartões bloqueados pelo plano Grátis não aparecem para novos lançamentos.
  const accounts = allAccounts.filter((a) => !isLocked(limits, "accounts", a.id));
  const cards = allCards.filter((c) => !isLocked(limits, "cards", c.id));
  // "Outros"/"Outras receitas" por último.
  categories.sort((a, b) => {
    const ao = /^outr/i.test(a.name) ? 1 : 0;
    const bo = /^outr/i.test(b.name) ? 1 : 0;
    return ao - bo || a.name.localeCompare(b.name, "pt-BR");
  });
  return {
    categories,
    accounts,
    cards,
    members: ctx.members.map((m) => ({ id: m.id, name: m.name, color: m.color })),
    isFamily: ctx.isFamily,
    isHost: ctx.isHost,
    currentUserId: ctx.user.id,
  };
}

export type FormOptions = Awaited<ReturnType<typeof getFormOptions>>;
