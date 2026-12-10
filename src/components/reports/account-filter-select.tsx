"use client";

import { Landmark } from "lucide-react";
import { UrlSelect } from "@/components/ui/url-select";

/** Seletor de conta dos relatórios, guardado na URL (?conta=). */
export function AccountFilterSelect({ options, value }: { options: { value: string; label: string }[]; value: string | null }) {
  return <UrlSelect param="conta" options={options} value={value} icon={<Landmark />} label="Conta" />;
}
