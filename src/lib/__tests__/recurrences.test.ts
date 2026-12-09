import { describe, expect, it, vi } from "vitest";

// Só as funções puras são testadas; o banco não é usado.
vi.mock("@/lib/db", () => ({ db: {} }));

import { MAX_BACKFILL_MONTHS, monthsToGenerate, occurrenceDate } from "@/lib/recurrences";

describe("assinaturas no cartão", () => {
  it("lança do mês da primeira cobrança até o mês atual", () => {
    expect(monthsToGenerate("2026-10", null, "2026-12")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(monthsToGenerate("2026-12", null, "2026-12")).toEqual(["2026-12"]);
  });

  it("continua do mês seguinte ao último lançado", () => {
    expect(monthsToGenerate("2026-01", "2026-11", "2027-01")).toEqual(["2026-12", "2027-01"]);
    expect(monthsToGenerate("2026-01", "2026-12", "2026-12")).toEqual([]);
  });

  it("não lança nada para uma assinatura que começa no futuro", () => {
    expect(monthsToGenerate("2027-03", null, "2026-12")).toEqual([]);
  });

  it("limita quantos meses antigos são lançados", () => {
    const months = monthsToGenerate("2015-01", null, "2026-12");
    expect(months).toHaveLength(MAX_BACKFILL_MONTHS);
    expect(months.at(-1)).toBe("2026-12");
  });

  it("cobra no mesmo dia da primeira, ou no último dia do mês", () => {
    expect(occurrenceDate("2026-10-15", "2026-10")).toBe("2026-10-15");
    expect(occurrenceDate("2026-10-15", "2027-02")).toBe("2027-02-15");
    expect(occurrenceDate("2026-01-31", "2026-02")).toBe("2026-02-28");
    expect(occurrenceDate("2026-01-31", "2026-04")).toBe("2026-04-30");
    expect(occurrenceDate("2026-01-31", "2026-05")).toBe("2026-05-31");
  });
});
