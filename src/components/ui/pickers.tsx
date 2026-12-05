"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { iconFor } from "@/components/category-icon";
import { cn } from "@/lib/utils";

export function ColorPicker({
  name,
  colors,
  defaultValue,
  onChange,
}: {
  name: string;
  colors: readonly string[];
  defaultValue?: string;
  onChange?: (color: string) => void;
}) {
  const [value, setValue] = useState(defaultValue ?? colors[0]);
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
      <input type="hidden" name={name} value={value} />
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => {
            setValue(c);
            onChange?.(c);
          }}
          className={cn(
            "inline-flex size-8 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition",
            value === c ? "ring-2 ring-fg/70" : "hover:scale-105",
          )}
          style={{ background: c }}
        >
          {value === c ? <Check className="size-4 text-white" strokeWidth={3} /> : null}
        </button>
      ))}
    </div>
  );
}

export function IconPicker({
  name,
  icons,
  defaultValue,
  color = "#0d9488",
}: {
  name: string;
  icons: readonly string[];
  defaultValue?: string;
  color?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? icons[0]);
  return (
    <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Ícone">
      <input type="hidden" name={name} value={value} />
      {icons.map((key) => {
        const Icon = iconFor(key);
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={key}
            onClick={() => setValue(key)}
            className={cn(
              "inline-flex aspect-square cursor-pointer items-center justify-center rounded-lg border transition-colors [&_svg]:size-4",
              selected ? "border-transparent" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
            )}
            style={selected ? { background: `color-mix(in srgb, ${color} 16%, transparent)`, color } : undefined}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}
