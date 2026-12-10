"use client";

import { useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Seletor guardado na URL (?<param>=valor): troca o parâmetro e recarrega a
 * página no lugar, mantendo os outros. Vazio = sem filtro.
 */
export function UrlSelect({
  param,
  options,
  value,
  icon,
  label,
  className,
}: {
  param: string;
  options: { value: string; label: string }[];
  value: string | null;
  icon: ReactNode;
  /** Nome do filtro para leitores de tela. */
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set(param, next);
    else params.delete(param);
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <label
      className={cn(
        "relative inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface pl-3 dark:border-border-strong pr-2 text-sm font-medium text-fg focus-within:border-primary focus-within:ring-4 focus-within:ring-[var(--ring)] [&>svg:first-child]:size-4 [&>svg:first-child]:shrink-0",
        value && "border-primary/40 bg-primary-soft text-primary",
        className,
      )}
    >
      {pending ? <Loader2 className="animate-spin" /> : icon}
      <span className="sr-only">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) => change(e.target.value)}
        className="h-full max-w-48 cursor-pointer appearance-none truncate bg-transparent pr-5 outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute right-2.5 size-3.5 opacity-60">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}
