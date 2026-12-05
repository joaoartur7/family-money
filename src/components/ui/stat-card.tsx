import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Stat tile: rótulo · valor · variação (opcional, contra um período nomeado).
 * A cor da variação = direção × se subir é bom.
 */
export function StatCard({
  label,
  value,
  icon,
  delta,
  deltaLabel = "vs. mês anterior",
  upIsGood = true,
  hint,
  accent,
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  delta?: number | null;
  deltaLabel?: string;
  upIsGood?: boolean;
  hint?: ReactNode;
  accent?: "income" | "expense" | "primary" | "neutral";
  className?: string;
}) {
  const showDelta = delta != null && Number.isFinite(delta);
  const up = (delta ?? 0) >= 0;
  const good = up === upIsGood;
  return (
    <Card className={cn("min-w-0 p-4 sm:p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        {icon ? (
          <span
            className={cn(
              "hidden size-8 shrink-0 items-center justify-center rounded-lg sm:inline-flex [&_svg]:size-4",
              accent === "income" && "bg-primary-soft text-income",
              accent === "expense" && "bg-warning-soft text-expense",
              accent === "primary" && "bg-primary-soft text-primary",
              (!accent || accent === "neutral") && "bg-surface-2 text-muted",
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="tabular mt-3 truncate text-[19px] font-semibold leading-tight tracking-tight text-fg sm:text-[26px] sm:leading-none">{value}</div>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
        {showDelta ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium",
              good ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
            )}
          >
            {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(delta!).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
          </span>
        ) : null}
        {showDelta ? <span className="text-muted">{deltaLabel}</span> : null}
        {hint ? <span className="text-muted">{hint}</span> : null}
      </div>
    </Card>
  );
}
