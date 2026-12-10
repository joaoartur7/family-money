"use client";

import { Users } from "lucide-react";
import { UrlSelect } from "@/components/ui/url-select";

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
  return <UrlSelect param="membro" options={options} value={value} icon={<Users />} label="Ver dados de" className={className} />;
}
