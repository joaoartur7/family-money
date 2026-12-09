import type { ReactNode } from "react";
import { Lock, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

/** Aviso discreto do plano Grátis com atalho para a página de planos. */
export function UpgradeNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-soft/60 p-4 sm:flex-row sm:items-center",
        className,
      )}
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Sparkles className="size-4" />
      </span>
      <p className="flex-1 text-[13px] text-fg">{children}</p>
      <ButtonLink href="/plano" size="sm" className="self-start sm:self-auto">
        Ver o Premium
      </ButtonLink>
    </div>
  );
}

/** Selo de item bloqueado (além do limite do plano Grátis). */
export function LockedBadge({ label = "Bloqueada" }: { label?: string }) {
  return (
    <Badge tone="warning" title="Além do limite do plano Grátis: só para consulta.">
      <Lock />
      {label}
    </Badge>
  );
}

/** Substitui o botão "Novo..." quando o limite do plano Grátis foi atingido. */
export function UpgradeButton({ label, className }: { label: string; className?: string }) {
  return (
    <ButtonLink href="/plano" variant="outline" className={className} title="Limite do plano Grátis atingido">
      <Lock />
      {label}
    </ButtonLink>
  );
}
