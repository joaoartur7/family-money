import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Só as funções de período são testadas aqui; o banco e a sessão não são usados.
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ getContext: vi.fn() }));

import {
  isReportDate,
  periodFileName,
  periodLabel,
  periodQuery,
  periodTransactionsQuery,
  resolveReportPeriod,
  totalPeriodBounds,
} from "@/lib/report/data";

beforeAll(() => {
  vi.useFakeTimers();
  // 10/12/2026, meio da tarde em São Paulo.
  vi.setSystemTime(new Date("2026-12-10T18:00:00Z"));
});
afterAll(() => vi.useRealTimers());

describe("período dos relatórios", () => {
  it("atalhos cobrem meses inteiros até o fim do mês atual", () => {
    expect(resolveReportPeriod({ periodo: "3" }, false)).toEqual({ key: "3", from: "2026-10-01", to: "2026-12-31" });
    expect(resolveReportPeriod({}, false)).toEqual({ key: "6", from: "2026-07-01", to: "2026-12-31" });
    expect(resolveReportPeriod({ periodo: "ano" }, false)).toEqual({ key: "ano", from: "2026-01-01", to: "2026-12-31" });
  });

  it("no plano Grátis, sempre os últimos 3 meses", () => {
    expect(resolveReportPeriod({ periodo: "personalizado", de: "2020-01-01", ate: "2026-12-01" }, true)).toEqual({
      key: "3",
      from: "2026-10-01",
      to: "2026-12-31",
    });
  });

  it("um mês: o mês escolhido inteiro, ou o atual se for inválido", () => {
    expect(resolveReportPeriod({ periodo: "mes", mes: "2026-02" }, false)).toEqual({ key: "mes", from: "2026-02-01", to: "2026-02-28" });
    expect(resolveReportPeriod({ periodo: "mes", mes: "2026-13" }, false)).toEqual({ key: "mes", from: "2026-12-01", to: "2026-12-31" });
    expect(resolveReportPeriod({ periodo: "mes", mes: "0001-01" }, false).from).toBe("2026-12-01");
    expect(resolveReportPeriod({ periodo: "mes", mes: ["2026-05", "2026-06"] }, false).from).toBe("2026-05-01");
  });

  it("personalizado: as datas pedidas, trocadas se vierem invertidas", () => {
    expect(resolveReportPeriod({ periodo: "personalizado", de: "2026-03-15", ate: "2026-05-10" }, false)).toEqual({
      key: "personalizado",
      from: "2026-03-15",
      to: "2026-05-10",
    });
    expect(resolveReportPeriod({ periodo: "personalizado", de: "2026-05-10", ate: "2026-03-15" }, false)).toMatchObject({
      from: "2026-03-15",
      to: "2026-05-10",
    });
  });

  it("personalizado sem datas válidas: do dia 1 do mês até hoje", () => {
    expect(resolveReportPeriod({ periodo: "personalizado" }, false)).toEqual({ key: "personalizado", from: "2026-12-01", to: "2026-12-10" });
    expect(resolveReportPeriod({ periodo: "personalizado", de: "2026-02-30", ate: "x" }, false)).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-10",
    });
  });

  it("personalizado com mais de 10 anos é cortado no começo", () => {
    expect(resolveReportPeriod({ periodo: "personalizado", de: "1990-01-01", ate: "2026-05-10" }, false).from).toBe("2016-05-11");
  });

  it("só aceita datas de 1970 a 2100", () => {
    expect(isReportDate("2026-12-10")).toBe(true);
    expect(isReportDate("1969-12-31")).toBe(false);
    expect(isReportDate("2101-01-01")).toBe(false);
    expect(isReportDate("2026-02-29")).toBe(false);
  });

  it("nomes, links e arquivos", () => {
    const may = { key: "mes", from: "2026-05-01", to: "2026-05-31" };
    const half = { key: "6", from: "2026-07-01", to: "2026-12-31" };
    const custom = { key: "personalizado", from: "2026-03-15", to: "2026-05-10" };
    expect(periodLabel(may)).toBe("Maio de 2026");
    expect(periodLabel(half)).toBe("Julho de 2026 – dezembro de 2026");
    expect(periodLabel(custom)).toBe("15/03/2026 – 10/05/2026");
    expect(periodLabel({ key: "personalizado", from: "2026-03-15", to: "2026-03-15" })).toBe("15/03/2026");
    expect(periodQuery(may)).toBe("periodo=mes&mes=2026-05");
    expect(periodQuery(half)).toBe("periodo=6");
    expect(periodQuery(custom)).toBe("periodo=personalizado&de=2026-03-15&ate=2026-05-10");
    expect(periodFileName(may)).toBe("2026-05");
    expect(periodFileName(half)).toBe("2026-07_2026-12");
    expect(periodFileName(custom)).toBe("2026-03-15_2026-05-10");
  });

  it("total: do mês do primeiro lançamento até o mês atual", () => {
    expect(totalPeriodBounds("2024-03-15", "2026-12-10")).toEqual({ from: "2024-03-01", to: "2026-12-31" });
    expect(totalPeriodBounds(null, "2026-12-10")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(totalPeriodBounds("2027-05-01", "2026-12-10")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    const bounds = { from: "2024-03-01", to: "2026-12-31" };
    expect(resolveReportPeriod({ periodo: "total" }, false, bounds)).toEqual({ key: "total", ...bounds });
    // No Grátis, continua nos últimos meses.
    expect(resolveReportPeriod({ periodo: "total" }, true, bounds).key).toBe("3");
  });

  it("total: nome, link, arquivo e link para Despesas/Receitas", () => {
    const total = { key: "total", from: "2024-03-01", to: "2026-12-31" };
    expect(periodLabel(total)).toBe("Todo o período (março de 2024 – dezembro de 2026)");
    expect(periodQuery(total)).toBe("periodo=total");
    expect(periodFileName(total)).toBe("total");
    expect(periodTransactionsQuery(total)).toBe("ver=total");
    expect(periodTransactionsQuery({ key: "mes", from: "2026-05-01", to: "2026-05-31" })).toBe("mes=2026-05");
    expect(periodTransactionsQuery({ key: "6", from: "2026-07-01", to: "2026-12-31" })).toBe("ver=personalizado&de=2026-07-01&ate=2026-12-31");
  });
});

describe("nome da conta no relatório", () => {
  it("não repete 'Conta'", async () => {
    const { accountLabel } = await import("@/lib/report/data");
    expect(accountLabel("Conta conjunta")).toBe("Conta conjunta");
    expect(accountLabel("conta Ana")).toBe("conta Ana");
    expect(accountLabel("Nubank")).toBe("Conta Nubank");
    expect(accountLabel("Contabilidade")).toBe("Conta Contabilidade");
  });
});
