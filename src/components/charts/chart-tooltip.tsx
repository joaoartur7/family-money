"use client";

import { formatBRL } from "@/lib/money";

type Row = { name: string; value: number; color: string; kind?: "line" | "box" };

/** Tooltip: valor em destaque, rótulo depois; chave de série como traço curto. */
export function ChartTooltipBox({ title, rows }: { title?: string; rows: Row[] }) {
  return (
    <div className="min-w-40 rounded-xl border border-border bg-surface px-3 py-2.5 text-[12px] shadow-[var(--shadow-pop)]">
      {title ? <p className="mb-1.5 font-medium text-muted">{title}</p> : null}
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span
              className={r.kind === "box" ? "size-2.5 shrink-0 rounded-[3px]" : "h-[3px] w-3 shrink-0 rounded-full"}
              style={{ background: r.color }}
            />
            <span className="tabular font-semibold text-fg">{formatBRL(r.value)}</span>
            <span className="text-muted">{r.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LegendKey({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
