"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

/** Filtros da lista (busca, categoria, origem, membro, status) sincronizados com a URL. */
export function FilterBar({
  filters,
}: {
  filters: { name: string; label: string; options: Option[] }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  function update(name: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    params.delete("pagina");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  // Busca com debounce.
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (q === current) return;
    const t = setTimeout(() => update("q", q.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = filters.some((f) => searchParams.get(f.name)) || !!searchParams.get("q");

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
      <div className="relative min-w-44 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar descrição"
          aria-label="Buscar descrição"
          className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-[13px] outline-none placeholder:text-subtle focus:border-primary focus:ring-4 focus:ring-[var(--ring)]"
        />
      </div>
      {filters.map((f) => (
        <select
          key={f.name}
          aria-label={f.label}
          value={searchParams.get(f.name) ?? ""}
          onChange={(e) => update(f.name, e.target.value)}
          className={cn(
            "h-9 max-w-44 cursor-pointer rounded-lg border border-border bg-surface px-2.5 text-[13px] outline-none focus:border-primary",
            searchParams.get(f.name) ? "text-fg" : "text-muted",
          )}
        >
          <option value="">{f.label}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : null}
      {active ? (
        <button
          type="button"
          onClick={() => {
            setQ("");
            const params = new URLSearchParams();
            // Mantém o mês, a visão (mês/total), a aba e o membro escolhidos.
            for (const keep of ["mes", "ver", "de", "ate", "aba", "membro"]) {
              const v = searchParams.get(keep);
              if (v) params.set(keep, v);
            }
            startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
        >
          <X className="size-3.5" />
          Limpar
        </button>
      ) : null}
    </div>
  );
}
