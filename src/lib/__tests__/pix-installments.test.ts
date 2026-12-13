import { describe, expect, it } from "vitest";
import { pixInstallmentPlan } from "@/lib/pix-installments";

describe("Pix parcelado", () => {
  it("divide o total e a 1ª parcela no mês seguinte", () => {
    const plan = pixInstallmentPlan(600_00, 3, "2026-12-15", true, "2026-12-15");
    expect(plan.map((p) => p.date)).toEqual(["2027-01-15", "2027-02-15", "2027-03-15"]);
    expect(plan.map((p) => p.amountCents)).toEqual([200_00, 200_00, 200_00]);
    expect(plan.every((p) => !p.paid)).toBe(true);
  });

  it("1ª parcela na data da compra já entra paga se for hoje", () => {
    const plan = pixInstallmentPlan(100_00, 3, "2026-12-15", false, "2026-12-15");
    expect(plan.map((p) => p.date)).toEqual(["2026-12-15", "2027-01-15", "2027-02-15"]);
    expect(plan.map((p) => p.paid)).toEqual([true, false, false]);
    // Centavos que sobram vão para a 1ª parcela, e a soma bate com o total.
    expect(plan.map((p) => p.amountCents)).toEqual([33_34, 33_33, 33_33]);
    expect(plan.reduce((s, p) => s + p.amountCents, 0)).toBe(100_00);
  });

  it("compra antiga: parcelas que já venceram entram pagas", () => {
    const plan = pixInstallmentPlan(400_00, 4, "2026-09-10", true, "2026-12-15");
    expect(plan.map((p) => p.paid)).toEqual([true, true, true, false]);
  });

  it("dia 31 cai no último dia dos meses mais curtos", () => {
    const plan = pixInstallmentPlan(300_00, 3, "2027-01-31", true, "2027-01-31");
    expect(plan.map((p) => p.date)).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
  });
});
