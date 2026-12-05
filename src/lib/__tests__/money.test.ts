import { describe, expect, it } from "vitest";
import { centsToInput, formatBRL, formatBRLCompact, parseMoneyToCents, splitInstallments } from "@/lib/money";

describe("parseMoneyToCents", () => {
  it.each([
    ["1.234,56", 123456],
    ["1234,56", 123456],
    ["1234.56", 123456],
    ["1,234.56", 123456],
    ["R$ 1.234,56", 123456],
    ["R$1.234,56", 123456],
    ["1.234.567,89", 123456789],
    ["1234", 123400],
    ["1.234", 123400],
    ["12.5", 1250],
    ["0,1", 10],
    ["  42  ", 4200],
    ["-10,00", -1000],
  ])("%s → %i centavos", (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected);
  });

  it.each(["", "   ", "abc", "1,2,3x", "R$", "--5"])("rejeita %j", (input) => {
    expect(parseMoneyToCents(input)).toBeNull();
  });

  it("aceita null/undefined", () => {
    expect(parseMoneyToCents(null)).toBeNull();
    expect(parseMoneyToCents(undefined)).toBeNull();
  });

  it("é o inverso de centsToInput", () => {
    for (const cents of [1, 99, 100, 123456, 987654321]) {
      expect(parseMoneyToCents(centsToInput(cents))).toBe(cents);
    }
  });
});

describe("splitInstallments", () => {
  it("coloca o resto na primeira parcela", () => {
    expect(splitInstallments(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(splitInstallments(1000, 4)).toEqual([250, 250, 250, 250]);
  });

  it("a soma das parcelas é sempre o total", () => {
    for (const total of [1, 7, 999, 123457, 5_000_000]) {
      for (const n of [1, 2, 3, 7, 12, 48]) {
        const parts = splitInstallments(total, n);
        expect(parts).toHaveLength(n);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      }
    }
  });

  it("trata contagens inválidas como 1 parcela", () => {
    expect(splitInstallments(500, 0)).toEqual([500]);
    expect(splitInstallments(500, -3)).toEqual([500]);
  });
});

describe("formatação", () => {
  it("formatBRL", () => {
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(-5000)).toBe("-R$ 50,00");
  });

  it("formatBRLCompact", () => {
    expect(formatBRLCompact(95000)).toBe("R$ 950");
    expect(formatBRLCompact(1500000)).toBe("R$ 15 mil");
    expect(formatBRLCompact(1520000)).toBe("R$ 15,2 mil");
    expect(formatBRLCompact(123456789)).toBe("R$ 1,2 mi");
  });
});
