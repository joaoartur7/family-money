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

import {
  amountAt,
  dateInMonth,
  installmentNumberAt,
  monthIndex,
  parsePercentToBp,
  remainingFrom,
  sacMonthlyDecrease,
  suggestedPaidBefore,
} from "@/lib/recurrence-math";

describe("gastos fixos e financiamentos", () => {
  it("não lança meses antes do início, mesmo com um último mês antigo", () => {
    expect(monthsToGenerate("2027-01", "2026-11", "2026-12")).toEqual([]);
    expect(monthsToGenerate("2027-01", "2026-12", "2027-01")).toEqual(["2027-01"]);
  });

  it("conta meses entre dois meses", () => {
    expect(monthIndex("2026-11", "2026-11")).toBe(0);
    expect(monthIndex("2026-11", "2027-02")).toBe(3);
  });

  it("acha o dia do vencimento no mês", () => {
    expect(dateInMonth("2027-02", 31)).toBe("2027-02-28");
    expect(dateInMonth("2026-12", 5)).toBe("2026-12-05");
  });

  it("no SAC a parcela cai um pouco todo mês", () => {
    const sac = { amountCents: 100000, installmentMode: "SAC", monthlyDecreaseCents: 500 };
    expect(amountAt(sac, 0)).toBe(100000);
    expect(amountAt(sac, 3)).toBe(98500);
    expect(amountAt({ amountCents: 100000, installmentMode: "FIXED", monthlyDecreaseCents: 500 }, 3)).toBe(100000);
  });

  it("calcula a queda mensal do SAC pelos juros ao ano", () => {
    // R$ 300.000 em 360 meses a 9,5% ao ano: amortização de R$ 833,33 × juros do mês (~0,76%).
    expect(sacMonthlyDecrease(30_000_000, 360, 950)).toBe(633);
    expect(sacMonthlyDecrease(30_000_000, 360, 0)).toBe(0);
  });

  it("numera as parcelas a partir das já pagas", () => {
    expect(installmentNumberAt(12, 0)).toBe(13);
    expect(installmentNumberAt(12, 5)).toBe(18);
  });

  it("soma o que falta pagar", () => {
    const fixed = { amountCents: 100000, installmentTotal: 48, paidInstallmentsBefore: 12 };
    expect(remainingFrom(fixed, 13)).toBe(36 * 100000);
    expect(remainingFrom(fixed, 49)).toBe(0);
    const sac = { ...fixed, installmentTotal: 15, installmentMode: "SAC", monthlyDecreaseCents: 100 };
    // Parcelas 13, 14 e 15: 1000,00 + 999,00 + 998,00
    expect(remainingFrom(sac, 13)).toBe(100000 + 99900 + 99800);
  });

  it("sugere quanto já foi pago (entrada + parcelas)", () => {
    expect(suggestedPaidBefore({ downPaymentCents: 500000, paidInstallments: 2, nextAmountCents: 100000, monthlyDecreaseCents: 0 })).toBe(700000);
    // SAC: as duas parcelas anteriores eram 10 e 20 centavos maiores.
    expect(suggestedPaidBefore({ downPaymentCents: 0, paidInstallments: 2, nextAmountCents: 1000, monthlyDecreaseCents: 10 })).toBe(2030);
  });

  it("lê os juros digitados", () => {
    expect(parsePercentToBp("9,5")).toBe(950);
    expect(parsePercentToBp("12.25%")).toBe(1225);
    expect(parsePercentToBp("abc")).toBeNull();
    expect(parsePercentToBp("")).toBeNull();
  });
});
