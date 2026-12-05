"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, capitalize, currentMonth, monthLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Navegação entre meses via `?mes=YYYY-MM`, preservando os demais filtros. */
export function MonthSwitcher({ month, param = "mes", className }: { month: string; param?: string; className?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const hrefFor = (m: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(param, m);
    return `${pathname}?${params.toString()}`;
  };

  const isCurrent = month === currentMonth();

  return (
    <div className={cn("inline-flex items-center gap-1 rounded-xl border border-border bg-surface p-1", className)}>
      <Link
        href={hrefFor(addMonths(month, -1))}
        scroll={false}
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-36 px-1 text-center text-sm font-medium text-fg">{capitalize(monthLabel(month))}</span>
      <Link
        href={hrefFor(addMonths(month, 1))}
        scroll={false}
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
        aria-label="Próximo mês"
      >
        <ChevronRight className="size-4" />
      </Link>
      {!isCurrent ? (
        <Link
          href={hrefFor(currentMonth())}
          scroll={false}
          className="ml-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-primary hover:bg-primary-soft"
        >
          Hoje
        </Link>
      ) : null}
    </div>
  );
}
