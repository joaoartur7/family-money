import { describe, expect, it } from "vitest";
import { defaultFirstDue, pixInstallmentPlan } from "@/lib/pix-installments";

describe("Pix parcelado", () => {
  it("1º vencimento padrão: um mês depois da compra", () => {
    expect(defaultFirstDue("2026-12-15")).toBe("2027-01-15");
    expect(defaultFirstDue("2027-01-31")).toBe("2027-02-28");
  });

  it("divide o total e vence todo mês no dia escolhido", () => {
    const plan = pixInstallmentPlan(600_00, 3, "2027-01-05", "2026-12-15");
    expect(plan.map((p) => p.date)).toEqual(["2027-01-05", "2027-02-05", "2027-03-05"]);
    expect(plan.map((p) => p.amountCents)).toEqual([200_00, 200_00, 200_00]);
    expect(plan.every((p) => !p.paid)).toBe(true);
  });

  it("1ª parcela vencendo hoje já entra paga", () => {
    const plan = pixInstallmentPlan(100_00, 3, "2026-12-15", "2026-12-15");
    expect(plan.map((p) => p.paid)).toEqual([true, false, false]);
    // Centavos que sobram vão para a 1ª parcela, e a soma bate com o total.
    expect(plan.map((p) => p.amountCents)).toEqual([33_34, 33_33, 33_33]);
    expect(plan.reduce((s, p) => s + p.amountCents, 0)).toBe(100_00);
  });

  it("compra antiga: parcelas que já venceram entram pagas", () => {
    const plan = pixInstallmentPlan(400_00, 4, "2026-10-10", "2026-12-15");
    expect(plan.map((p) => p.paid)).toEqual([true, true, true, false]);
  });

  it("dia 31 cai no último dia dos meses mais curtos", () => {
    const plan = pixInstallmentPlan(300_00, 3, "2027-01-31", "2027-01-01");
    expect(plan.map((p) => p.date)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
  });
});
