import path from "node:path";
import PDFDocument from "pdfkit";
import { SITE } from "@/lib/site";
import { formatDate } from "@/lib/dates";
import { formatBRL, formatBRLCompact } from "@/lib/money";
import { periodLabel, type ReportData, type ReportPeriod } from "./data";

/*
 * Relatório em PDF (A4) com o mesmo conteúdo da página Relatórios:
 * resumo, receitas x despesas por mês, categorias, membros (família),
 * histórico mensal e maiores despesas. Fonte Geist, a mesma do app.
 */

/** Fontes ficam no projeto (incluídas no deploy pelo next.config). */
const ASSETS = path.join(process.cwd(), "src/lib/report/assets");
const FONT = {
  regular: path.join(ASSETS, "Geist-Regular.ttf"),
  medium: path.join(ASSETS, "Geist-Medium.ttf"),
  semibold: path.join(ASSETS, "Geist-SemiBold.ttf"),
} as const;
type FontName = keyof typeof FONT;

// A4 em pontos.
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 40;
const CONTENT_W = PAGE_W - M * 2;
/** Onde o conteúdo termina; abaixo fica o rodapé. */
const BOTTOM = PAGE_H - 54;

// Tokens do tema claro do app (globals.css).
const C = {
  fg: "#18181b",
  muted: "#6b6b73",
  subtle: "#9a9aa2",
  border: "#e6e7ea",
  borderStrong: "#d4d5d9",
  surface2: "#f3f4f5",
  primary: "#0d9488",
  income: "#0f766e",
  danger: "#dc2626",
  chartIncome: "#0d9488",
  chartExpense: "#e8622a",
  chartGrid: "#ececee",
  warningSoft: "#fdf6ec",
  chartAxis: "#c2c2c2",
};

type Doc = PDFKit.PDFDocument;
type TextOpts = { font?: FontName; size?: number; color?: string; width?: number; align?: "left" | "right" | "center"; tabular?: boolean };

export type ReportPdfMeta = { spaceName: string; period: ReportPeriod; generatedAt?: Date };

export async function renderReportPdf(report: ReportData, meta: ReportPdfMeta): Promise<Buffer> {
  const label = periodLabel(meta.period);
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: true,
    // Fonte padrão do documento: evita carregar as fontes embutidas do PDFKit.
    font: FONT.regular,
    lang: "pt-BR",
    displayTitle: true,
    info: {
      Title: `Relatório financeiro – ${meta.spaceName} – ${label}`,
      Author: SITE.name,
      Creator: SITE.name,
      Subject: `Relatório financeiro de ${label}`,
    },
  });
  for (const [name, file] of Object.entries(FONT)) doc.registerFont(name, file);

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const w = new Writer(doc);
  drawHeader(w, meta.spaceName, label, meta.generatedAt ?? new Date());
  drawSummary(w, report);
  drawCashflow(w, report);
  drawBreakdown(w, {
    title: "Despesas por categoria",
    empty: "Sem despesas no período.",
    total: report.totals.expense,
    color: C.chartExpense,
    rows: report.expenseCats.map((c) => ({ label: c.name, value: c.totalCents, dot: c.color })),
    otherLabel: "Outras categorias",
  });
  drawBreakdown(w, {
    title: "Receitas por origem",
    empty: "Sem receitas no período.",
    total: report.totals.income,
    color: C.chartIncome,
    rows: report.incomeCats.map((c) => ({ label: c.name, value: c.totalCents, dot: c.color })),
    otherLabel: "Outras origens",
  });
  if (report.members.length) {
    drawBreakdown(w, {
      title: "Despesas por membro",
      description: "Quem é responsável por cada gasto da família",
      empty: "Sem despesas no período.",
      total: report.members.reduce((s, m) => s + m.value, 0),
      color: C.chartExpense,
      rows: report.members.map((m) => ({ label: m.label, value: m.value, dot: m.color })),
      otherLabel: "Outros membros",
    });
  }
  drawHistory(w, report);
  drawTopExpenses(w, report);
  drawFooters(doc, `${SITE.name} · ${meta.spaceName} · ${label}`);

  doc.end();
  return done;
}

/* ------------------------------------------------------------------ */
/* Escrita com controle de página                                      */
/* ------------------------------------------------------------------ */

class Writer {
  y = M;
  constructor(readonly doc: Doc) {}

  /** Garante espaço vertical; se não couber, começa outra página. */
  ensure(height: number) {
    if (this.y + height > BOTTOM) {
      this.doc.addPage();
      this.y = M;
    }
  }

  text(str: string, x: number, y: number, o: TextOpts = {}) {
    const size = o.size ?? 9;
    const font = o.font ?? "regular";
    const width = o.width;
    const value = width ? fit(this.doc, str, width, font, size) : str;
    this.doc
      .font(font)
      .fontSize(size)
      .fillColor(o.color ?? C.fg)
      .text(value, x, y, {
        width,
        align: o.align ?? "left",
        lineBreak: false,
        features: o.tabular ? ["tnum"] : undefined,
      });
  }

  /** Título de seção; `keepWith` é a altura do conteúdo que deve ficar na mesma página. */
  section(title: string, description?: string, keepWith = 0) {
    this.ensure((description ? 57 : 43) + keepWith);
    this.y += 22;
    this.text(title, M, this.y, { font: "semibold", size: 12 });
    this.y += 17;
    if (description) {
      this.text(description, M, this.y, { size: 8.5, color: C.muted, width: CONTENT_W });
      this.y += 14;
    }
    this.y += 4;
  }
}

/** Corta o texto com reticências para caber na largura. */
function fit(doc: Doc, str: string, width: number, font: FontName, size: number) {
  doc.font(font).fontSize(size);
  if (doc.widthOfString(str) <= width) return str;
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (doc.widthOfString(str.slice(0, mid).trimEnd() + "…") <= width) lo = mid;
    else hi = mid - 1;
  }
  return str.slice(0, lo).trimEnd() + "…";
}

/** Maior tamanho de fonte (até `max`) em que o texto cabe na largura. */
function fitSize(doc: Doc, str: string, width: number, font: FontName, max: number, min = 8) {
  let size = max;
  doc.font(font);
  while (size > min && doc.fontSize(size).widthOfString(str) > width) size -= 0.5;
  return size;
}

function pct(value: number, total: number) {
  if (!total) return "0%";
  const p = (value / total) * 100;
  return `${p < 1 && p > 0 ? "<1" : p.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
}

/* ------------------------------------------------------------------ */
/* Blocos                                                              */
/* ------------------------------------------------------------------ */

function drawLogoMark(doc: Doc, x: number, y: number, size: number) {
  doc.save();
  doc.translate(x, y).scale(size / 48);
  const grad = doc.linearGradient(6, 4, 44, 46);
  grad.stop(0, "#2dd4bf").stop(0.55, "#0d9488").stop(1, "#115e59");
  doc.roundedRect(0, 0, 48, 48, 14).fill(grad);
  doc.path("M10 22.5 L24 11 L38 22.5").lineWidth(3.4).lineCap("round").lineJoin("round").stroke("#ffffff");
  doc.fillOpacity(0.7).roundedRect(15.25, 30, 4.5, 6.5, 2.25).fill("#ffffff");
  doc.fillOpacity(0.85).roundedRect(21.75, 26, 4.5, 10.5, 2.25).fill("#ffffff");
  doc.fillOpacity(1).roundedRect(28.25, 22.5, 4.5, 14, 2.25).fill("#ffffff");
  doc.restore();
}

function generatedLabel(date: Date) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: process.env.APP_TIMEZONE || "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} às ${get("hour")}:${get("minute")}`;
}

function drawHeader(w: Writer, spaceName: string, label: string, generatedAt: Date) {
  const { doc } = w;
  const mark = 26;
  drawLogoMark(doc, M, w.y, mark);
  doc.font("semibold").fontSize(13.5);
  const brandY = w.y + (mark - 13.5) / 2 - 0.5;
  const first = "Prospéra";
  w.text(first, M + mark + 8, brandY, { font: "semibold", size: 13.5 });
  w.text("System", M + mark + 8 + doc.font("semibold").fontSize(13.5).widthOfString(first), brandY, {
    font: "semibold",
    size: 13.5,
    color: C.primary,
  });
  w.text(`Gerado em ${generatedLabel(generatedAt)}`, M, w.y + (mark - 8) / 2, {
    size: 8,
    color: C.subtle,
    width: CONTENT_W,
    align: "right",
  });
  w.y += mark + 22;

  w.text("Relatório financeiro", M, w.y, { font: "semibold", size: 21 });
  w.y += 28;
  w.text(`${spaceName} · ${label}`, M, w.y, { size: 10.5, color: C.muted, width: CONTENT_W });
  w.y += 26;
}

function drawSummary(w: Writer, report: ReportData) {
  const { doc } = w;
  const { income, expense, net, savingsRate, avgExpense, avgUnit } = report.totals;
  const tiles = [
    { label: "Receitas no período", value: formatBRL(income), hint: "Só o que já foi recebido" },
    { label: "Despesas no período", value: formatBRL(expense), hint: `Média de ${formatBRL(avgExpense)}/${avgUnit}` },
    {
      label: "Resultado",
      value: formatBRL(net),
      hint: net >= 0 ? "Sobrou no período" : "Faltou no período",
      color: net < 0 ? C.danger : C.fg,
    },
    {
      label: "Taxa de poupança",
      value: savingsRate == null ? "—" : `${savingsRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
      hint: "Quanto das receitas sobrou",
    },
  ];
  const gap = 10;
  const tileW = (CONTENT_W - gap * (tiles.length - 1)) / tiles.length;
  const tileH = 62;
  w.ensure(tileH);
  tiles.forEach((t, i) => {
    const x = M + i * (tileW + gap);
    doc.roundedRect(x, w.y, tileW, tileH, 8).lineWidth(0.75).fillAndStroke("#ffffff", C.border);
    const inner = tileW - 20;
    w.text(t.label, x + 10, w.y + 10, { size: 8, color: C.muted, width: inner });
    const size = fitSize(doc, t.value, inner, "semibold", 14);
    w.text(t.value, x + 10, w.y + 23 + (14 - size) / 2, { font: "semibold", size, color: t.color ?? C.fg, tabular: true });
    w.text(t.hint, x + 10, w.y + 44, { size: 7.5, color: C.subtle, width: inner });
  });
  w.y += tileH;
  drawPending(w, report);
}

/** Faixa com o que ainda falta receber e pagar no período (fora dos totais). */
function drawPending(w: Writer, report: ReportData) {
  const { doc } = w;
  const { income, expense } = report.pending;
  const h = 46;
  w.ensure(h + 10);
  w.y += 10;
  doc.roundedRect(M, w.y, CONTENT_W, h, 8).lineWidth(0.75).fillAndStroke(C.warningSoft, C.border);
  const half = (CONTENT_W - 20) / 2;
  const parts = [
    { label: "A receber", data: income, late: ["atrasada", "atrasadas"] },
    { label: "A pagar", data: expense, late: ["vencida", "vencidas"] },
  ];
  parts.forEach((p, i) => {
    const x = M + 10 + i * (half + 10);
    w.text(p.label, x, w.y + 9, { size: 8, color: C.muted });
    w.text(formatBRL(p.data.cents), x, w.y + 9, { font: "semibold", size: 11, width: half - 6, align: "right", tabular: true });
    const detail =
      p.data.count === 0
        ? "Nada pendente no período"
        : `${p.data.count} ${p.data.count === 1 ? "lançamento" : "lançamentos"}` +
          (p.data.overdue > 0 ? ` · ${p.data.overdue} ${p.data.overdue === 1 ? p.late[0] : p.late[1]}` : "");
    w.text(detail, x, w.y + 22, { size: 7.5, color: p.data.overdue > 0 ? C.danger : C.subtle, width: half - 6 });
  });
  w.text("Ainda não entram nos totais, gráficos e tabelas, que contam só o que já foi recebido ou pago.", M + 10, w.y + 33, {
    size: 7,
    color: C.subtle,
    width: CONTENT_W - 20,
  });
  w.y += h;
}

/** Escala do eixo: 0 até um valor "redondo" acima do máximo, em ~4 passos. */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 2500, 5000, 7500, 10000];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * mag).find((s) => s >= raw) ?? 10 * mag;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  return ticks;
}

/** Barra com as pontas de cima arredondadas, apoiada na linha de base. */
function barPath(doc: Doc, x: number, baseY: number, width: number, height: number, radius: number) {
  if (height <= 0) return;
  const r = Math.min(radius, width / 2, height);
  const top = baseY - height;
  doc
    .moveTo(x, baseY)
    .lineTo(x, top + r)
    .quadraticCurveTo(x, top, x + r, top)
    .lineTo(x + width - r, top)
    .quadraticCurveTo(x + width, top, x + width, top + r)
    .lineTo(x + width, baseY)
    .closePath();
}

function drawCashflow(w: Writer, report: ReportData) {
  const { doc } = w;
  const chartH = 200;
  w.section("Receitas x despesas", report.granularity === "day" ? "Recebido e pago por dia" : "Recebido e pago por mês", chartH + 20);

  // Legenda (duas séries).
  let lx = M;
  for (const s of [
    { label: "Receitas", color: C.chartIncome },
    { label: "Despesas", color: C.chartExpense },
  ]) {
    doc.roundedRect(lx, w.y + 1.5, 8, 8, 2).fill(s.color);
    w.text(s.label, lx + 12, w.y + 0.5, { size: 8.5, color: C.muted });
    lx += 12 + doc.font("regular").fontSize(8.5).widthOfString(s.label) + 16;
  }
  w.y += 20;

  const max = Math.max(0, ...report.series.flatMap((s) => [s.income, s.expense]));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const axisW = 54;
  const plotX = M + axisW;
  const plotW = CONTENT_W - axisW;
  const plotTop = w.y + 4;
  const baseY = w.y + chartH - 22;
  const plotH = baseY - plotTop;

  // Grade discreta e rótulos do eixo.
  for (const t of ticks) {
    const y = baseY - (t / top) * plotH;
    doc
      .moveTo(plotX, y)
      .lineTo(plotX + plotW, y)
      .lineWidth(t === 0 ? 0.75 : 0.5)
      .stroke(t === 0 ? C.chartAxis : C.chartGrid);
    w.text(formatBRLCompact(t), M, y - 4, { size: 7.5, color: C.muted, width: axisW - 8, align: "right", tabular: true });
  }

  const n = Math.max(1, report.series.length);
  const groupW = plotW / n;
  const barW = Math.max(3, Math.min(20, (groupW * 0.62 - 2) / 2));
  // Com muitos dias, só alguns rótulos no eixo (o primeiro, o último e a cada `step`).
  const step = Math.max(1, Math.ceil(n / 16));
  report.series.forEach((s, i) => {
    const cx = plotX + groupW * i + groupW / 2;
    const hIncome = (s.income / top) * plotH;
    const hExpense = (s.expense / top) * plotH;
    barPath(doc, cx - barW - 1, baseY, barW, hIncome, 3);
    doc.fill(C.chartIncome);
    barPath(doc, cx + 1, baseY, barW, hExpense, 3);
    doc.fill(C.chartExpense);
    if (i % step === 0 || i === n - 1) {
      const labelW = Math.max(groupW, 32);
      w.text(s.label, cx - labelW / 2, baseY + 7, { size: 7.5, color: C.muted, width: labelW, align: "center" });
    }
  });
  w.y += chartH;
}

type BreakdownRow = { label: string; value: number; dot?: string | null };

function drawBreakdown(
  w: Writer,
  o: { title: string; description?: string; empty: string; total: number; color: string; rows: BreakdownRow[]; otherLabel: string },
) {
  const { doc } = w;
  // Mantém o título com pelo menos 3 linhas (ou a lista toda, se for curta).
  w.section(o.title, o.description, 19 * Math.min(Math.max(o.rows.length, 1), 3));
  if (!o.rows.length) {
    w.ensure(18);
    w.text(o.empty, M, w.y, { size: 9, color: C.muted });
    w.y += 16;
    return;
  }

  // Até 12 linhas; o resto vira "Outras".
  const limit = 12;
  const rows = o.rows.length > limit ? [...o.rows.slice(0, limit - 1), { label: o.otherLabel, value: o.rows.slice(limit - 1).reduce((s, r) => s + r.value, 0), dot: null }] : o.rows;
  const maxValue = Math.max(...rows.map((r) => r.value), 1);
  const nameW = 170;
  const valueW = 92;
  const pctW = 36;
  const barX = M + 14 + nameW + 10;
  const barW = CONTENT_W - (14 + nameW + 10) - valueW - pctW - 14;
  const rowH = 19;

  for (const r of rows) {
    w.ensure(rowH);
    const cy = w.y + rowH / 2;
    doc.circle(M + 4, cy, 3.5).fill(r.dot || C.subtle);
    w.text(r.label, M + 14, cy - 5, { size: 9, width: nameW });
    doc.roundedRect(barX, cy - 3, barW, 6, 3).fill(C.surface2);
    const fill = Math.max(r.value > 0 ? 4 : 0, (r.value / maxValue) * barW);
    if (fill > 0) doc.roundedRect(barX, cy - 3, fill, 6, 3).fill(o.color);
    w.text(formatBRL(r.value), barX + barW + 10, cy - 5, { size: 9, width: valueW, align: "right", tabular: true });
    w.text(pct(r.value, o.total), barX + barW + 10 + valueW, cy - 5, { size: 8.5, color: C.muted, width: pctW, align: "right", tabular: true });
    w.y += rowH;
  }
}

type Column = { label: string; width: number; align?: "left" | "right" };

function tableHeader(w: Writer, cols: Column[]) {
  const { doc } = w;
  const h = 22;
  doc.rect(M, w.y, CONTENT_W, h).fill(C.surface2);
  let x = M;
  for (const c of cols) {
    w.text(c.label, x + 8, w.y + 7, { font: "medium", size: 8, color: C.muted, width: c.width - 16, align: c.align });
    x += c.width;
  }
  w.y += h;
}

function drawHistory(w: Writer, report: ReportData) {
  const { doc } = w;
  // No relatório de um membro, a última coluna é o saldo das contas de que ele
  // é titular (sem contas, fica "—").
  const balances = !!report.account || !report.member || report.member.hasAccounts;
  const daily = report.granularity === "day";
  // Dia a dia, só os dias com lançamentos.
  const rows = daily ? report.series.filter((s) => s.income || s.expense) : report.series;
  const what = report.account ? "saldo da conta" : report.member ? "saldo das contas do membro" : "patrimônio";
  w.section(
    daily ? "Histórico diário" : "Histórico mensal",
    daily ? `Os dias com lançamentos; ${what} no fim de cada dia` : `Valores dos gráficos, mês a mês; ${what} no fim de cada mês`,
    22 + 20 * 3,
  );
  const cols: Column[] = [
    { label: daily ? "Dia" : "Mês", width: 155 },
    { label: "Receitas", width: 90, align: "right" },
    { label: "Despesas", width: 90, align: "right" },
    { label: "Resultado", width: 90, align: "right" },
    {
      label: report.account ? "Saldo da conta" : report.member ? "Saldo das contas" : "Patrimônio",
      width: CONTENT_W - 155 - 270,
      align: "right",
    },
  ];
  const rowH = 20;
  const netWorth = new Map(balances ? report.netWorth.map((n) => [n.key, n.value]) : []);
  w.ensure(22 + rowH * 2);
  tableHeader(w, cols);

  const drawRow = (cells: { text: string; color?: string }[], bold = false) => {
    let x = M;
    cells.forEach((cell, i) => {
      const c = cols[i];
      w.text(cell.text, x + 8, w.y + 6, {
        font: bold ? "semibold" : i === 0 ? "medium" : "regular",
        size: 9,
        color: cell.color ?? C.fg,
        width: c.width - 16,
        align: c.align,
        tabular: i > 0,
      });
      x += c.width;
    });
  };

  for (const s of rows) {
    if (w.y + rowH > BOTTOM) {
      doc.addPage();
      w.y = M;
      tableHeader(w, cols);
    }
    const nw = netWorth.get(s.key);
    drawRow([
      { text: daily ? s.fullLabel.replace(/-feira/, "") : s.fullLabel },
      { text: formatBRL(s.income), color: C.income },
      { text: formatBRL(s.expense) },
      { text: formatBRL(s.net), color: s.net < 0 ? C.danger : C.fg },
      { text: nw == null ? "—" : formatBRL(nw), color: nw != null && nw < 0 ? C.danger : C.fg },
    ]);
    w.y += rowH;
    doc.moveTo(M, w.y).lineTo(M + CONTENT_W, w.y).lineWidth(0.5).stroke(C.border);
  }

  w.ensure(rowH + 2);
  doc.rect(M, w.y, CONTENT_W, rowH + 2).fill(C.surface2);
  doc.moveTo(M, w.y).lineTo(M + CONTENT_W, w.y).lineWidth(0.75).stroke(C.borderStrong);
  const { income, expense, net } = report.totals;
  const last = balances ? report.netWorth[report.netWorth.length - 1]?.value : undefined;
  w.y += 1;
  drawRow(
    [
      { text: "Total" },
      { text: formatBRL(income), color: C.income },
      { text: formatBRL(expense) },
      { text: formatBRL(net), color: net < 0 ? C.danger : C.fg },
      { text: last == null ? "—" : formatBRL(last), color: last != null && last < 0 ? C.danger : C.fg },
    ],
    true,
  );
  w.y += rowH + 1;
}

function drawTopExpenses(w: Writer, report: ReportData) {
  const { doc } = w;
  // A lista é curta (até 8): fica inteira na mesma página que o título.
  w.section("Maiores despesas", "Os maiores gastos já pagos no período", report.topExpenses.length ? 22 + 20 * report.topExpenses.length : 18);
  if (!report.topExpenses.length) {
    w.ensure(18);
    w.text("Sem despesas no período.", M, w.y, { size: 9, color: C.muted });
    w.y += 16;
    return;
  }
  const cols: Column[] = [
    { label: "#", width: 26 },
    { label: "Data", width: 70 },
    { label: "Descrição", width: CONTENT_W - 26 - 70 - 140 - 100 },
    { label: "Categoria", width: 140 },
    { label: "Valor", width: 100, align: "right" },
  ];
  const rowH = 20;
  w.ensure(22 + rowH * 2);
  tableHeader(w, cols);
  report.topExpenses.forEach((t, i) => {
    if (w.y + rowH > BOTTOM) {
      doc.addPage();
      w.y = M;
      tableHeader(w, cols);
    }
    const description = t.installmentTotal ? `${t.description} · ${t.installmentNumber}/${t.installmentTotal}` : t.description;
    const cells = [
      { text: String(i + 1), color: C.subtle },
      { text: formatDate(t.date), color: C.muted },
      { text: description, font: "medium" as const },
      { text: t.category?.name ?? "Sem categoria", color: C.muted },
      { text: formatBRL(t.amountCents), font: "semibold" as const },
    ];
    let x = M;
    cells.forEach((cell, j) => {
      const c = cols[j];
      w.text(cell.text, x + 8, w.y + 6, {
        font: "font" in cell ? cell.font : "regular",
        size: 9,
        color: cell.color ?? C.fg,
        width: c.width - 16,
        align: c.align,
        tabular: j !== 2 && j !== 3,
      });
      x += c.width;
    });
    w.y += rowH;
    doc.moveTo(M, w.y).lineTo(M + CONTENT_W, w.y).lineWidth(0.5).stroke(C.border);
  });
}

function drawFooters(doc: Doc, left: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const y = PAGE_H - 34;
    doc.moveTo(M, y - 8).lineTo(M + CONTENT_W, y - 8).lineWidth(0.5).stroke(C.border);
    const pageLabel = `Página ${i + 1} de ${range.count}`;
    doc.font("regular").fontSize(7.5);
    const pageW = doc.widthOfString(pageLabel);
    doc.fillColor(C.subtle).text(fit(doc, left, CONTENT_W - pageW - 20, "regular", 7.5), M, y, { lineBreak: false });
    doc.fillColor(C.subtle).text(pageLabel, M + CONTENT_W - pageW, y, { lineBreak: false });
  }
}
