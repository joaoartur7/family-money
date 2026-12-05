import { Wifi } from "lucide-react";
import { cardBrandLabel } from "@/lib/defaults";
import { cn } from "@/lib/utils";

/** Representação visual do cartão (estilo físico, minimalista). */
export function CreditCardVisual({
  name,
  brand,
  color,
  holder,
  className,
}: {
  name: string;
  brand: string;
  color: string;
  holder?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn("relative aspect-[1.586] w-full overflow-hidden rounded-2xl p-5 text-white shadow-lg", className)}
      style={{
        background: `linear-gradient(135deg, color-mix(in srgb, ${color} 100%, white 12%) 0%, ${color} 45%, color-mix(in srgb, ${color} 70%, black) 100%)`,
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full opacity-25"
        style={{ background: "radial-gradient(circle, rgba(255,255,255,.55), transparent 65%)" }}
      />
      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between">
          <span className="text-[15px] font-semibold tracking-tight drop-shadow-sm">{name}</span>
          <Wifi className="size-5 rotate-90 opacity-80" />
        </div>
        <div className="mt-4 h-7 w-10 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 opacity-90" />
        <div className="mt-auto flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-white/60">Titular</p>
            <p className="truncate text-[13px] font-medium">{holder ?? "Família"}</p>
          </div>
          <span className="text-[13px] font-semibold italic tracking-wide opacity-90">{cardBrandLabel(brand)}</span>
        </div>
      </div>
    </div>
  );
}
