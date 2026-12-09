import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Marca do Prospéra System: um telhado (a família, o lar) sobre três barras
 * crescentes (o dinheiro que cresce) — também lidas como três membros.
 */
export function LogoMark({ className, title = "Prospéra System" }: { className?: string; title?: string }) {
  // id único por instância: com ids repetidos, o gradiente de uma marca oculta
  // (ex.: sidebar em display:none no celular) não seria pintado nas demais.
  const gradientId = `fm-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 48 48" className={cn("size-9 shrink-0", className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id={gradientId} x1="6" y1="4" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="0.55" stopColor="#0d9488" />
          <stop offset="1" stopColor="#115e59" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#${gradientId})`} />
      <path
        d="M10 22.5 24 11l14 11.5"
        fill="none"
        stroke="#fff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="15.25" y="30" width="4.5" height="6.5" rx="2.25" fill="#fff" fillOpacity="0.7" />
      <rect x="21.75" y="26" width="4.5" height="10.5" rx="2.25" fill="#fff" fillOpacity="0.85" />
      <rect x="28.25" y="22.5" width="4.5" height="14" rx="2.25" fill="#fff" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} />
      <span className="text-[17px] font-semibold tracking-tight text-fg">
        Prospéra<span className="text-primary">System</span>
      </span>
    </span>
  );
}
