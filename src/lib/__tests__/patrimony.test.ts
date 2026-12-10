import { describe, expect, it } from "vitest";
import { financedKind, financingPaidCount, isPaidOff, paidOffValue } from "@/lib/patrimony-rules";

describe("financiamento quitado vira patrimônio", () => {
  it("só quando todas as parcelas estão pagas", () => {
    expect(isPaidOff(12, 0, 11)).toBe(false);
    expect(isPaidOff(12, 0, 12)).toBe(true);
    // Parcelas pagas antes de cadastrar no app também contam.
    expect(isPaidOff(360, 340, 20)).toBe(true);
    expect(isPaidOff(360, 340, 19)).toBe(false);
  });

  it("sem número de parcelas não é quitado", () => {
    expect(isPaidOff(0, 0, 5)).toBe(false);
  });

  it("conta de parcelas pagas não passa do total", () => {
    expect(financingPaidCount(12, 10, 5)).toBe(12);
    expect(financingPaidCount(12, 2, 3)).toBe(5);
  });

  it("valor do bem: o do cadastro; sem ele, o que foi pago", () => {
    expect(paidOffValue(250_000_00, 180_000_00)).toBe(250_000_00);
    expect(paidOffValue(null, 180_000_00)).toBe(180_000_00);
    expect(paidOffValue(0, 180_000_00)).toBe(180_000_00);
  });

  it("tipo do bem", () => {
    expect(financedKind("HOUSE")).toBe("PROPERTY");
    expect(financedKind("LAND")).toBe("PROPERTY");
    expect(financedKind("CAR")).toBe("VEHICLE");
    expect(financedKind("MOTORCYCLE")).toBe("VEHICLE");
    expect(financedKind("OTHER")).toBe("OTHER");
    expect(financedKind(null)).toBe("OTHER");
  });
});
