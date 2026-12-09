import { describe, expect, it, vi } from "vitest";

// As funções testadas aqui são puras; o banco e a sessão não são usados.
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ getContext: vi.fn() }));

import { FREE_LIMITS } from "@/lib/billing/plans";
import { atLimit, freeHistoryStart, isLocked, limitNotice, splitByLimit, type PlanLimits } from "@/lib/limits";

function limits(accounts: string[], cards: string[] = [], goals: string[] = []): PlanLimits {
  return {
    limited: true,
    accounts: splitByLimit(accounts, FREE_LIMITS.accounts),
    cards: splitByLimit(cards, FREE_LIMITS.cards),
    goals: splitByLimit(goals, FREE_LIMITS.goals),
  };
}

const unlimited: PlanLimits = {
  limited: false,
  accounts: { used: 0, limit: Infinity, locked: [] },
  cards: { used: 0, limit: Infinity, locked: [] },
  goals: { used: 0, limit: Infinity, locked: [] },
};

describe("limites do plano Grátis", () => {
  it("mantém os mais antigos livres e bloqueia o excedente", () => {
    expect(splitByLimit(["a", "b", "c", "d"], 2)).toEqual({ used: 4, limit: 2, locked: ["c", "d"] });
    expect(splitByLimit(["a"], 2)).toEqual({ used: 1, limit: 2, locked: [] });
    expect(splitByLimit([], 1)).toEqual({ used: 0, limit: 1, locked: [] });
  });

  it("sabe quando chegou ao limite", () => {
    expect(atLimit(limits(["a"]), "accounts")).toBe(false);
    expect(atLimit(limits(["a", "b"]), "accounts")).toBe(true);
    expect(atLimit(limits(["a", "b", "c"]), "accounts")).toBe(true);
    expect(atLimit(limits([], ["x"]), "cards")).toBe(true);
    expect(atLimit(limits([], [], []), "goals")).toBe(false);
    expect(atLimit(unlimited, "accounts")).toBe(false);
  });

  it("identifica itens bloqueados", () => {
    const l = limits(["a", "b", "c"], ["x", "y"]);
    expect(isLocked(l, "accounts", "a")).toBe(false);
    expect(isLocked(l, "accounts", "c")).toBe(true);
    expect(isLocked(l, "cards", "y")).toBe(true);
    expect(isLocked(l, "cards", null)).toBe(false);
    expect(isLocked(unlimited, "accounts", "c")).toBe(false);
  });

  it("escreve o aviso certo para cada situação", () => {
    expect(limitNotice(unlimited, "accounts", false)).toBeNull();
    expect(limitNotice(limits(["a"]), "accounts", false)).toBeNull();
    expect(limitNotice(limits(["a", "b"]), "accounts", false)).toBe(
      "Você já usa 2 de 2 contas ativas do plano Grátis. Assine o Premium para ter contas ilimitadas.",
    );
    expect(limitNotice(limits([], ["x"]), "cards", true)).toBe(
      "Você já usa 1 de 1 cartão do plano Grátis, somando todos os seus espaços. Assine o Premium para ter cartões ilimitados.",
    );
    expect(limitNotice(limits(["a", "b", "c"]), "accounts", false)).toMatch(/^1 conta ficou bloqueada e continua visível/);
    expect(limitNotice(limits([], [], ["g", "h", "i"]), "goals", false)).toMatch(/^2 metas ficaram bloqueadas/);
  });

  it("libera só os últimos meses nos relatórios", () => {
    expect(FREE_LIMITS.reportMonths).toBe(3);
    expect(freeHistoryStart("2026-12")).toBe("2026-10");
    expect(freeHistoryStart("2027-02")).toBe("2026-12");
  });
});
