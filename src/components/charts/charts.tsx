"use client";

import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartTheme } from "@/components/charts/use-chart-theme";
import { ChartTooltipBox, LegendKey } from "@/components/charts/chart-tooltip";
import { formatBRL, formatBRLCompact } from "@/lib/money";

type TooltipArgs = {
  active?: boolean;
  label?: string | number;
  payload?: readonly { value?: unknown; name?: unknown; dataKey?: unknown; payload?: Record<string, unknown> }[];
};

/** Domínio "redondo" para o eixo Y (centavos), com folga acima e abaixo. */
function niceDomain(values: number[]): [number, number] {
  if (values.length === 0) return [0, 100];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, Math.abs(max) * 0.1, 100_00);
  const step = niceStep(span / 4);
  return [Math.floor((min - span * 0.08) / step) * step, Math.ceil((max + span * 0.08) / step) * step];
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

function niceTicks([lo, hi]: [number, number]) {
  const step = niceStep((hi - lo) / 4);
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1; v += step) ticks.push(v);
  return ticks;
}

/* ------------------------------------------------------------------ */
/* Receitas x despesas por mês (colunas agrupadas)                      */
/* ------------------------------------------------------------------ */

/**
 * Rótulos do eixo X: em séries longas (ex.: dia a dia), um a cada N, com
 * espaçamento regular; nas curtas, o padrão do Recharts.
 */
function tickInterval(count: number) {
  return count > 12 ? Math.ceil(count / 10) - 1 : undefined;
}

export function CashflowChart({
  data,
  height = 260,
}: {
  data: { label: string; fullLabel: string; income: number; expense: number }[];
  height?: number;
}) {
  const t = useChartTheme();
  return (
    <div>
      <LegendKey
        items={[
          { label: "Receitas", color: t.income },
          { label: "Despesas", color: t.expense },
        ]}
      />
      <div className="mt-3" style={{ height }} role="img" aria-label="Gráfico de colunas de receitas e despesas por mês">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={t.grid} />
            <XAxis
              dataKey="label"
              interval={tickInterval(data.length)}
              tickLine={false}
              axisLine={{ stroke: t.axis }}
              tick={{ fill: t.text, fontSize: 12 }}
              dy={6}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: t.text, fontSize: 11 }}
              tickFormatter={(v: number) => formatBRLCompact(v)}
              width={72}
            />
            <Tooltip
              cursor={{ fill: t.grid, opacity: 0.5 }}
              content={({ active, payload }: TooltipArgs) =>
                active && payload?.length ? (
                  <ChartTooltipBox
                    title={String(payload[0].payload?.fullLabel ?? "")}
                    rows={[
                      { name: "Receitas", value: Number(payload[0].payload?.income ?? 0), color: t.income, kind: "box" },
                      { name: "Despesas", value: Number(payload[0].payload?.expense ?? 0), color: t.expense, kind: "box" },
                      {
                        name: "Saldo",
                        value: Number(payload[0].payload?.income ?? 0) - Number(payload[0].payload?.expense ?? 0),
                        color: "transparent",
                      },
                    ]}
                  />
                ) : null
              }
            />
            <Bar dataKey="income" name="Receitas" fill={t.income} radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar dataKey="expense" name="Despesas" fill={t.expense} radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Evolução do patrimônio (área, série única)                           */
/* ------------------------------------------------------------------ */

export function NetWorthChart({
  data,
  height = 260,
}: {
  data: { label: string; fullLabel: string; value: number }[];
  height?: number;
}) {
  const t = useChartTheme();
  const last = data[data.length - 1];
  const domain = niceDomain(data.map((d) => d.value));
  return (
    <div style={{ height }} role="img" aria-label="Gráfico de área da evolução do patrimônio">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="nw-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={t.line} stopOpacity={0.14} />
              <stop offset="100%" stopColor={t.line} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis
            dataKey="label"
            interval={tickInterval(data.length)}
            tickLine={false}
            axisLine={{ stroke: t.axis }}
            tick={{ fill: t.text, fontSize: 12 }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: t.text, fontSize: 11 }}
            tickFormatter={(v: number) => formatBRLCompact(v)}
            width={84}
            domain={domain}
            ticks={niceTicks(domain)}
          />
          <Tooltip
            cursor={{ stroke: t.axis, strokeWidth: 1 }}
            content={({ active, payload }: TooltipArgs) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  title={String(payload[0].payload?.fullLabel ?? "")}
                  rows={[{ name: "Patrimônio", value: Number(payload[0].value ?? 0), color: t.line }]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={t.line}
            strokeWidth={2}
            fill="url(#nw-fill)"
            dot={false}
            activeDot={{ r: 5, stroke: t.surface, strokeWidth: 2, fill: t.line }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      {last ? <span className="sr-only">Valor atual: {formatBRL(last.value)}</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Despesas por categoria (rosca + legenda com valores)                 */
/* ------------------------------------------------------------------ */

export function CategoryDonut({
  data,
  total,
  centerLabel = "Total",
  maxSlices = 6,
  height = 220,
  layout = "side",
  legend,
}: {
  data: { name: string; color: string; totalCents: number }[];
  total: number;
  centerLabel?: string;
  maxSlices?: number;
  height?: number;
  /** "side": rosca ao lado da legenda; "stack": rosca acima da legenda (cards estreitos). */
  layout?: "side" | "stack";
  /** Legenda própria no lugar da padrão (ex.: linhas que abrem os lançamentos). */
  legend?: ReactNode;
}) {
  const t = useChartTheme();
  // Mais que `maxSlices` categorias: o restante vira "Outras".
  const head = data.slice(0, maxSlices);
  const rest = data.slice(maxSlices).reduce((s, d) => s + d.totalCents, 0);
  const slices = rest > 0 ? [...head, { name: "Outras", color: "#9a9aa2", totalCents: rest }] : head;

  return (
    <div
      className={
        legend
          ? // Legenda própria: ao lado da rosca só quando o card é largo; num card estreito, embaixo.
            "grid items-start gap-5 @xl:grid-cols-[200px_1fr] @xl:gap-6"
          : layout === "side"
            ? "grid items-center gap-6 sm:grid-cols-[200px_1fr]"
            : "flex flex-col gap-5"
      }
    >
      <div className="relative mx-auto w-full max-w-[200px]" style={{ height, width: height }} role="img" aria-label="Gráfico de rosca por categoria">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="totalCents"
              nameKey="name"
              innerRadius="68%"
              outerRadius="100%"
              stroke={t.surface}
              strokeWidth={2}
              cornerRadius={4}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {slices.map((s) => (
                <Cell key={s.name} fill={s.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }: TooltipArgs) =>
                active && payload?.length ? (
                  <ChartTooltipBox
                    rows={[
                      {
                        name: `${String(payload[0].name)} · ${((Number(payload[0].value) / (total || 1)) * 100).toFixed(0)}%`,
                        value: Number(payload[0].value ?? 0),
                        color: String(payload[0].payload?.color ?? t.text),
                        kind: "box",
                      },
                    ]}
                  />
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-muted">{centerLabel}</span>
          <span className="tabular text-[15px] font-semibold text-fg">{formatBRLCompact(total)}</span>
        </div>
      </div>
      {legend ?? (
        <ul className="space-y-2.5">
          {slices.map((s) => (
            <li key={s.name} className="flex items-center gap-2.5 text-[13px]">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate text-fg">{s.name}</span>
              <span className="tabular text-muted">{((s.totalCents / (total || 1)) * 100).toFixed(0)}%</span>
              <span className="tabular w-24 text-right font-medium text-fg">{formatBRL(s.totalCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Barras horizontais (ex.: gastos por membro)                          */
/* ------------------------------------------------------------------ */

export function HorizontalBars({
  data,
  seriesName,
  tone = "expense",
}: {
  data: { label: string; value: number }[];
  seriesName: string;
  tone?: "expense" | "income";
}) {
  const t = useChartTheme();
  const color = tone === "income" ? t.income : t.expense;
  const height = Math.max(120, data.length * 44 + 24);
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de barras: ${seriesName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 132, bottom: 0, left: 0 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke={t.grid} />
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis
            type="category"
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: t.axis }}
            tick={{ fill: t.fg, fontSize: 13 }}
            width={110}
          />
          <Tooltip
            cursor={{ fill: t.grid, opacity: 0.5 }}
            content={({ active, payload }: TooltipArgs) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  title={String(payload[0].payload?.label ?? "")}
                  rows={[{ name: seriesName, value: Number(payload[0].value ?? 0), color, kind: "box" }]}
                />
              ) : null
            }
          />
          <Bar
            dataKey="value"
            fill={color}
            radius={[0, 4, 4, 0]}
            maxBarSize={22}
            label={{
              position: "right",
              fill: t.text,
              fontSize: 12,
              formatter: (v: unknown) => formatBRL(Number(v)),
            }}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
