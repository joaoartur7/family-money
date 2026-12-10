/**
 * Datas no Prospéra System.
 *
 * - Datas de lançamentos são guardadas ao meio-dia UTC ("YYYY-MM-DDT12:00:00Z"),
 *   o que evita que o dia "mude" ao exibir em fusos diferentes.
 * - Meses são representados como "YYYY-MM".
 */

export const APP_TIMEZONE = process.env.APP_TIMEZONE || "America/Sao_Paulo";

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Data de hoje ("YYYY-MM-DD") no fuso do app. */
export function todayISO(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA já formata como YYYY-MM-DD
}

export function currentMonth(now: Date = new Date()) {
  return todayISO(now).slice(0, 7);
}

export function isValidMonth(value: unknown): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Lê um mês de searchParams, caindo para o mês atual se inválido. */
export function parseMonthParam(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value;
  return isValidMonth(v) ? v : currentMonth();
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function splitMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { year: y, month: m };
}

export function addMonths(month: string, delta: number) {
  const { year, month: m } = splitMonth(month);
  const index = year * 12 + (m - 1) + delta;
  const y = Math.floor(index / 12);
  const mm = (index % 12) + 1;
  return `${y}-${pad(mm)}`;
}

/** Lista de meses de `from` até `to` (inclusive). */
export function monthsBetween(from: string, to: string) {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard++ < 600) {
    out.push(cur);
    cur = addMonths(cur, 1);
  }
  return out;
}

/** Intervalo [start, end) em UTC que cobre o mês inteiro. */
export function monthRange(month: string) {
  const { year, month: m } = splitMonth(month);
  return {
    start: new Date(Date.UTC(year, m - 1, 1)),
    end: new Date(Date.UTC(year, m, 1)),
  };
}

/** "2026-12-05" -> Date(2026-12-05T12:00:00Z) */
export function dateFromISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function toISODate(date: Date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function monthOf(date: Date) {
  return toISODate(date).slice(0, 7);
}

/** Soma meses a uma data ISO mantendo o dia (limitado ao fim do mês). */
export function addMonthsToISODate(iso: string, delta: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const target = addMonths(`${y}-${pad(m)}`, delta);
  const { year, month } = splitMonth(target);
  return `${target}-${pad(Math.min(d, daysInMonth(year, month)))}`;
}

/** "2026-12-05" + n dias -> "YYYY-MM-DD". */
export function addDaysISO(iso: string, delta: number) {
  return toISODate(new Date(dateFromISO(iso).getTime() + delta * 86_400_000));
}

/** Último dia do mês: "2026-02" -> "2026-02-28". */
export function lastDayOfMonth(month: string) {
  const { year, month: m } = splitMonth(month);
  return `${month}-${pad(daysInMonth(year, m))}`;
}

/** Intervalo [start, end) em UTC que cobre os dias de `from` até `to` (inclusive). */
export function dayRange(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return { start: new Date(Date.UTC(y1, m1 - 1, d1)), end: new Date(Date.UTC(y2, m2 - 1, d2 + 1)) };
}

/** Intervalo que cobre qualquer data: "toda a conta", sem começo nem fim. */
export const ALL_TIME = {
  start: new Date("0001-01-01T00:00:00.000Z"),
  end: new Date("9999-12-31T23:59:59.999Z"),
};

/** Data "YYYY-MM-DD" válida entre 1970 e 2100 (o que os filtros de período aceitam). */
export function isRangeDate(value: unknown): value is string {
  return isValidISODate(value) && value >= "1970-01-01" && value <= "2100-12-31";
}

/**
 * Período de/até vindo da URL. Sem "até" válido: hoje; sem "de" válido: dia 1
 * do mês do "até". Datas invertidas são trocadas e o período é cortado no
 * começo para caber em `maxYears` anos.
 */
export function resolveDateRange(de: unknown, ate: unknown, maxYears = 10, today = todayISO()) {
  let to = isRangeDate(ate) ? ate : today;
  let from = isRangeDate(de) ? de : `${to.slice(0, 7)}-01`;
  if (from > to) [from, to] = [to, from];
  const earliest = addDaysISO(addMonthsToISODate(to, -12 * maxYears), 1);
  if (from < earliest) from = earliest;
  return { from, to };
}

/** Dias de `from` até `to` (inclusive), como "YYYY-MM-DD". */
export function daysBetween(from: string, to: string) {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard++ < 4000) {
    out.push(cur);
    cur = addDaysISO(cur, 1);
  }
  return out;
}

/** "2026-12" -> "dezembro de 2026" */
export function monthLabel(month: string) {
  const { year, month: m } = splitMonth(month);
  return `${MONTH_NAMES[m - 1]} de ${year}`;
}

/** "2026-12" -> "dez/26" */
export function monthShortLabel(month: string) {
  const { year, month: m } = splitMonth(month);
  return `${MONTH_SHORT[m - 1]}/${String(year).slice(2)}`;
}

/** "2026-12" -> "Dez" */
export function monthAbbr(month: string) {
  const { month: m } = splitMonth(month);
  const s = MONTH_SHORT[m - 1];
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Formata uma data guardada (meio-dia UTC) como "05/12/2026". */
export function formatDate(date: Date | string) {
  const d = typeof date === "string" ? dateFromISO(date) : date;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(d);
}

/** "05 dez" */
export function formatDayMonth(date: Date | string) {
  const iso = typeof date === "string" ? date : toISODate(date);
  const [, m, d] = iso.split("-").map(Number);
  return `${pad(d)} ${MONTH_SHORT[m - 1]}`;
}

/** "sexta-feira, 05 de dezembro" */
export function formatLongDay(iso: string) {
  const d = dateFromISO(iso);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(d);
}

export function diffInDays(fromISO: string, toISO: string) {
  return Math.round((dateFromISO(toISO).getTime() - dateFromISO(fromISO).getTime()) / 86_400_000);
}

/* ------------------------------------------------------------------ */
/* Cartão de crédito                                                    */
/* ------------------------------------------------------------------ */

/**
 * Mês da fatura (identificada pelo mês de VENCIMENTO) em que uma compra entra.
 *
 * Regras:
 * - Compras feitas a partir do dia de fechamento entram na fatura seguinte.
 * - Se o vencimento é depois do fechamento (ex.: fecha 3, vence 10), a fatura
 *   vence no mesmo mês em que fecha; caso contrário (fecha 25, vence 5), vence
 *   no mês seguinte.
 */
export function invoiceMonthFor(purchaseISO: string, closingDay: number, dueDay: number) {
  const [y, m, d] = purchaseISO.split("-").map(Number);
  const ym = `${y}-${pad(m)}`;
  const effectiveClosing = Math.min(closingDay, daysInMonth(y, m));
  const closeMonth = d >= effectiveClosing ? addMonths(ym, 1) : ym;
  return dueDay > closingDay ? closeMonth : addMonths(closeMonth, 1);
}

/** Datas de fechamento e vencimento de uma fatura ("YYYY-MM" = mês de vencimento). */
export function invoiceDates(invoiceMonth: string, closingDay: number, dueDay: number) {
  const due = splitMonth(invoiceMonth);
  const dueISO = `${invoiceMonth}-${pad(Math.min(dueDay, daysInMonth(due.year, due.month)))}`;
  const closeMonth = dueDay > closingDay ? invoiceMonth : addMonths(invoiceMonth, -1);
  const close = splitMonth(closeMonth);
  const closingISO = `${closeMonth}-${pad(Math.min(closingDay, daysInMonth(close.year, close.month)))}`;
  return { closingISO, dueISO };
}

export type InvoiceStatus = "open" | "closed" | "overdue" | "paid" | "future" | "empty";

export function invoiceStatus(params: {
  invoiceMonth: string;
  closingDay: number;
  dueDay: number;
  totalCents: number;
  paidCents: number;
  today?: string;
}): InvoiceStatus {
  const today = params.today ?? todayISO();
  const { closingISO, dueISO } = invoiceDates(params.invoiceMonth, params.closingDay, params.dueDay);
  if (params.totalCents <= 0) return "empty";
  if (params.paidCents >= params.totalCents) return "paid";
  if (today < closingISO) {
    // Fatura ainda aberta: é a "atual" se o fechamento anterior já passou.
    const prev = invoiceDates(addMonths(params.invoiceMonth, -1), params.closingDay, params.dueDay);
    return today >= prev.closingISO ? "open" : "future";
  }
  if (today <= dueISO) return "closed";
  return "overdue";
}

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  open: "Aberta",
  closed: "Fechada",
  overdue: "Vencida",
  paid: "Paga",
  future: "Futura",
  empty: "Sem lançamentos",
};

/** Data de um instante real (ex.: renovação da assinatura) no fuso do app: "06/01/2027". */
export function formatInstant(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE }).format(date);
}
