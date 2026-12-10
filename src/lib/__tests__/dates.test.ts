import { describe, expect, it } from "vitest";
import {
  addMonths,
  addMonthsToISODate,
  daysInMonth,
  diffInDays,
  invoiceDates,
  invoiceMonthFor,
  invoiceStatus,
  isValidISODate,
  isValidMonth,
  monthLabel,
  resolveDateRange,
  monthsBetween,
  todayISO,
} from "@/lib/dates";

describe("meses", () => {
  it("addMonths atravessa anos nos dois sentidos", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-05", -17)).toBe("2024-12");
    expect(addMonths("2026-05", 0)).toBe("2026-05");
    expect(addMonths("2026-05", 24)).toBe("2028-05");
  });

  it("monthsBetween é inclusivo", () => {
    expect(monthsBetween("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthsBetween("2026-05", "2026-05")).toEqual(["2026-05"]);
    expect(monthsBetween("2026-06", "2026-05")).toEqual([]);
  });

  it("addMonthsToISODate limita ao fim do mês", () => {
    expect(addMonthsToISODate("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsToISODate("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsToISODate("2026-03-15", -3)).toBe("2025-12-15");
  });

  it("validações", () => {
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-13")).toBe(false);
    expect(isValidMonth("26-12")).toBe(false);
    expect(isValidISODate("2026-02-28")).toBe(true);
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("2028-02-29")).toBe(true);
    expect(isValidISODate("2026-13-01")).toBe(false);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it("rótulos e diferenças", () => {
    expect(monthLabel("2026-12")).toBe("dezembro de 2026");
    expect(diffInDays("2026-12-05", "2026-12-10")).toBe(5);
    expect(diffInDays("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("todayISO usa o fuso do app (São Paulo, UTC−3)", () => {
    // 02:00 UTC do dia 6 ainda é dia 5 em São Paulo.
    expect(todayISO(new Date("2026-12-06T02:00:00Z"))).toBe("2026-12-05");
    expect(todayISO(new Date("2026-12-06T04:00:00Z"))).toBe("2026-12-06");
  });
});

describe("faturas de cartão", () => {
  it("fecha dia 3, vence dia 10 (vence no mês do fechamento)", () => {
    expect(invoiceMonthFor("2026-12-02", 3, 10)).toBe("2026-12");
    expect(invoiceMonthFor("2026-12-03", 3, 10)).toBe("2027-01");
    expect(invoiceMonthFor("2026-12-20", 3, 10)).toBe("2027-01");
    expect(invoiceDates("2027-01", 3, 10)).toEqual({ closingISO: "2027-01-03", dueISO: "2027-01-10" });
  });

  it("fecha dia 25, vence dia 5 (vence no mês seguinte ao fechamento)", () => {
    expect(invoiceMonthFor("2026-12-24", 25, 5)).toBe("2027-01");
    expect(invoiceMonthFor("2026-12-25", 25, 5)).toBe("2027-02");
    expect(invoiceDates("2027-01", 25, 5)).toEqual({ closingISO: "2026-12-25", dueISO: "2027-01-05" });
  });

  it("dias de fechamento/vencimento maiores que o mês são limitados ao último dia", () => {
    expect(invoiceMonthFor("2026-02-27", 31, 8)).toBe("2026-03");
    expect(invoiceMonthFor("2026-02-28", 31, 8)).toBe("2026-04");
    expect(invoiceDates("2026-03", 31, 8)).toEqual({ closingISO: "2026-02-28", dueISO: "2026-03-08" });
    expect(invoiceDates("2026-02", 10, 31).dueISO).toBe("2026-02-28");
  });

  it("toda compra cai entre o fechamento anterior e o fechamento da sua fatura", () => {
    const configs = [
      [3, 10],
      [25, 5],
      [31, 8],
      [1, 28],
      [15, 15 + 7],
      [28, 2],
    ] as const;
    for (const [closing, due] of configs) {
      for (let day = 0; day < 400; day++) {
        const d = new Date(Date.UTC(2026, 0, 1 + day, 12));
        const iso = d.toISOString().slice(0, 10);
        const invoice = invoiceMonthFor(iso, closing, due);
        const current = invoiceDates(invoice, closing, due);
        const previous = invoiceDates(addMonths(invoice, -1), closing, due);
        expect(iso < current.closingISO, `${iso} antes do fechamento ${current.closingISO}`).toBe(true);
        expect(iso >= previous.closingISO, `${iso} depois do fechamento anterior ${previous.closingISO}`).toBe(true);
        expect(current.dueISO > current.closingISO).toBe(true);
      }
    }
  });

  describe("invoiceStatus (fecha 3, vence 10)", () => {
    const base = { closingDay: 3, dueDay: 10, totalCents: 50000, paidCents: 0 };

    it("aberta, fechada e vencida", () => {
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-11-20" })).toBe("open");
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-05" })).toBe("closed");
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-10" })).toBe("closed");
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-11" })).toBe("overdue");
    });

    it("futura, paga e vazia", () => {
      expect(invoiceStatus({ ...base, invoiceMonth: "2027-02", today: "2026-12-05" })).toBe("future");
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-20", paidCents: 50000 })).toBe("paid");
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-20", totalCents: 0 })).toBe("empty");
    });

    it("pagamento parcial continua vencido", () => {
      expect(invoiceStatus({ ...base, invoiceMonth: "2026-12", today: "2026-12-20", paidCents: 20000 })).toBe("overdue");
    });
  });

  describe("resolveDateRange (Despesas/Receitas e relatórios: de/até)", () => {
    const today = "2026-12-10";

    it("usa as datas pedidas e troca se vierem invertidas", () => {
      expect(resolveDateRange("2026-03-15", "2026-05-10", 10, today)).toEqual({ from: "2026-03-15", to: "2026-05-10" });
      expect(resolveDateRange("2026-05-10", "2026-03-15", 10, today)).toEqual({ from: "2026-03-15", to: "2026-05-10" });
    });

    it("sem datas válidas: do dia 1 do mês até hoje", () => {
      expect(resolveDateRange(undefined, undefined, 10, today)).toEqual({ from: "2026-12-01", to: "2026-12-10" });
      expect(resolveDateRange("2026-02-30", "abc", 10, today)).toEqual({ from: "2026-12-01", to: "2026-12-10" });
      expect(resolveDateRange(undefined, "2026-07-20", 10, today)).toEqual({ from: "2026-07-01", to: "2026-07-20" });
      expect(resolveDateRange("1969-12-31", "2026-07-20", 10, today).from).toBe("2026-07-01");
    });

    it("corta o começo para caber no máximo de anos", () => {
      expect(resolveDateRange("1990-01-01", "2026-05-10", 10, today).from).toBe("2016-05-11");
      expect(resolveDateRange("2020-01-01", "2026-05-10", 1, today).from).toBe("2025-05-11");
    });
  });
});
