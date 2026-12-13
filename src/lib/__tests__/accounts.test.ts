import { describe, expect, it } from "vitest";
import { ACCOUNT_TYPE_LABEL, BANK_ACCOUNT_TYPES, CASH_ACCOUNT_TYPES, isCashAccount } from "@/lib/defaults";

describe("dinheiro em espécie", () => {
  it("dinheiro vivo, carteira e cofrinho são dinheiro", () => {
    expect(isCashAccount("CASH")).toBe(true);
    expect(isCashAccount("WALLET")).toBe(true);
    expect(isCashAccount("PIGGY_BANK")).toBe(true);
  });

  it("contas de banco não são", () => {
    for (const t of ["CHECKING", "SAVINGS", "INVESTMENT", "OTHER"] as const) expect(isCashAccount(t)).toBe(false);
  });

  it("todo tipo de conta aparece uma vez no formulário", () => {
    const all = [...BANK_ACCOUNT_TYPES, ...CASH_ACCOUNT_TYPES].sort();
    expect(all).toEqual(Object.keys(ACCOUNT_TYPE_LABEL).sort());
  });
});
