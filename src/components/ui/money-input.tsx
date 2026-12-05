"use client";

import { useState, type ComponentProps } from "react";
import { centsToInput, parseMoneyToCents } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Campo de valor em reais. Aceita "1234,56", "1.234,56" ou "1234.56" e
 * formata ao sair do campo. O servidor converte o texto para centavos.
 */
export function MoneyInput({
  defaultCents,
  className,
  ...props
}: Omit<ComponentProps<"input">, "defaultValue" | "type"> & { defaultCents?: number | null }) {
  const [value, setValue] = useState(defaultCents != null ? centsToInput(defaultCents) : "");
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-subtle">R$</span>
      <input
        {...props}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={props.placeholder ?? "0,00"}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d.,-]/g, ""))}
        onBlur={(e) => {
          const cents = parseMoneyToCents(value);
          if (cents != null) setValue(centsToInput(cents));
          props.onBlur?.(e);
        }}
        className={cn(
          "tabular h-10 w-full rounded-xl border border-border bg-surface pl-10 pr-3.5 text-sm text-fg outline-none transition-colors placeholder:text-subtle hover:border-border-strong focus:border-primary focus:ring-4 focus:ring-[var(--ring)] aria-[invalid=true]:border-danger",
          className,
        )}
      />
    </div>
  );
}
