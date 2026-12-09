"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/** Seletor "Ver: Família toda / membro", guardado na URL (?membro=). */
export function MemberViewSelect({
  options,
  value,
  className,
}: {
  options: { value: string; label: string }[];
  value: string | null;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("membro", next);
    else params.delete("membro");
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  return (
    <label
      className={cn(
        "relative inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface pl-3 pr-2 text-sm font-medium text-fg focus-within:border-primary focus-within:ring-4 focus-within:ring-[var(--ring)]",
        value && "border-primary/40 bg-primary-soft text-primary",
        className,
      )}
    >
      {pending ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Users className="size-4 shrink-0" />}
      <span className="sr-only">Ver dados de</span>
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
