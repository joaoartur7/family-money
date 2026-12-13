"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn, percent } from "@/lib/utils";
import { NO_CATEGORY, type CategoryGroup } from "@/lib/report/category-groups";
import type { CategoryTransactions } from "@/lib/report/data";
import { CategoryIcon } from "@/components/category-icon";

type Load = { status: "loading" } | { status: "error" } | { status: "done"; data: CategoryTransactions };

/**
 * Lista de "Despesas por categoria" (legenda da rosca) ou "Receitas por origem"
 * (barras) em que cada linha abre os lançamentos que formam o valor dela.
 * `query`: período, membro e conta do relatório (sem "?"). `listHref`: Despesas
 * ou Receitas já filtradas pelo período (a categoria entra no fim).
 */
export function CategoryDrilldown({
  type,
  groups,
  total,
  query,
  listHref,
  variant,
}: {
  type: "EXPENSE" | "INCOME";
  groups: CategoryGroup[];
  total: number;
  query: string;
  listHref: string;
  variant: "legend" | "bars";
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [loads, setLoads] = useState<Record<string, Load>>({});

  async function load(group: CategoryGroup) {
    setLoads((l) => ({ ...l, [group.key]: { status: "loading" } }));
    const params = new URLSearchParams(query);
    params.set("tipo", type === "INCOME" ? "receita" : "despesa");
    for (const id of group.ids) params.append("categoria", id ?? NO_CATEGORY);
    try {
      const res = await fetch(`/api/relatorio/categoria?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as CategoryTransactions;
      setLoads((l) => ({ ...l, [group.key]: { status: "done", data } }));
    } catch {
      setLoads((l) => ({ ...l, [group.key]: { status: "error" } }));
    }
  }

  function toggle(group: CategoryGroup) {
    const next = open === group.key ? null : group.key;
    setOpen(next);
    const current = loads[group.key];
    if (next && (!current || current.status === "error")) void load(group);
  }

  return (
    <ul className={cn("-mx-2 min-w-0", variant === "legend" ? "space-y-0.5" : "space-y-1")}>
      {groups.map((g) => {
        const isOpen = open === g.key;
        const pct = percent(g.totalCents, total);
        const panelId = `cat-${type}-${g.key}`;
        return (
          <li key={g.key}>
            <button
              type="button"
              onClick={() => toggle(g)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-[13px] transition-colors hover:bg-surface-2/70",
                variant === "legend" ? "py-1.5" : "py-2",
                isOpen && "bg-surface-2/70",
              )}
            >
              {variant === "legend" ? (
                <>
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: g.color }} />
                  <span className="min-w-0 flex-1 truncate text-fg">{g.name}</span>
                  <span className="tabular text-muted">{pct.toFixed(0)}%</span>
                  <span className="tabular w-24 text-right font-medium text-fg">{formatBRL(g.totalCents)}</span>
                </>
              ) : (
                <>
                  <CategoryIcon icon={g.icon} color={g.color} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-medium">{g.name}</span>
                      <span className="tabular">{formatBRL(g.totalCents)}</span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                        <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: "var(--chart-income)" }} />
                      </span>
                      <span className="tabular w-10 text-right text-[11px] text-muted">{pct.toFixed(0)}%</span>
                    </span>
                  </span>
                </>
              )}
              <ChevronRight className={cn("size-4 shrink-0 text-subtle transition-transform", isOpen && "rotate-90")} />
            </button>
            {isOpen ? (
              <Panel
                id={panelId}
                group={g}
                state={loads[g.key]}
                retry={() => load(g)}
                href={g.grouped ? null : `${listHref}&categoria=${encodeURIComponent(g.ids[0] ?? NO_CATEGORY)}`}
                listName={type === "INCOME" ? "Receitas" : "Despesas"}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Panel({
  id,
  group,
  state,
  retry,
  href,
  listName,
}: {
  id: string;
  group: CategoryGroup;
  state: Load | undefined;
  retry: () => void;
  href: string | null;
  listName: string;
}) {
  const body =
    !state || state.status === "loading" ? (
      <p className="flex items-center gap-2 px-3 py-3 text-[12px] text-muted">
        <Loader2 className="size-3.5 animate-spin" />
        Carregando os lançamentos…
      </p>
    ) : state.status === "error" ? (
      <p className="px-3 py-3 text-[12px] text-muted">
        Não deu para carregar os lançamentos.{" "}
        <button type="button" onClick={retry} className="cursor-pointer font-medium text-primary hover:underline">
          Tentar de novo
        </button>
      </p>
    ) : state.data.items.length === 0 ? (
      <p className="px-3 py-3 text-[12px] text-muted">Nenhum lançamento encontrado.</p>
    ) : (
      <>
        <ul className="max-h-80 divide-y divide-border overflow-y-auto overscroll-contain">
          {state.data.items.map((t) => {
            const details = [formatDate(t.date), group.grouped ? (t.category ?? "Sem categoria") : null, t.source, t.member, t.installment]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={t.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-fg">{t.description}</span>
                  <span className="block truncate text-[11px] text-muted">{details}</span>
                </span>
                <span className="tabular shrink-0 text-[13px] font-semibold text-fg">{formatBRL(t.amountCents)}</span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border px-3 py-2 text-[12px] text-muted">
          <span>
            {state.data.count} {state.data.count === 1 ? "lançamento" : "lançamentos"}
            {state.data.count > state.data.items.length ? ` · aqui, os ${state.data.items.length} mais recentes` : ""}
          </span>
          {href ? (
            <Link href={href} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
              Ver em {listName}
              <ArrowUpRight className="size-3.5" />
            </Link>
          ) : null}
        </div>
      </>
    );
  return (
    <div id={id} className="mx-2 mb-2 mt-1 overflow-hidden rounded-xl border border-border bg-surface-2/40">
      {body}
    </div>
  );
}
