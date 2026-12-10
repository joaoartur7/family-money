import Link from "next/link";
import Form from "next/form";
import { Lock } from "lucide-react";
import { todayISO } from "@/lib/dates";
import { REPORT_PERIODS, type ReportPeriod } from "@/lib/report/data";
import { cn } from "@/lib/utils";
import { buttonClass } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { MonthSwitcher } from "@/components/ui/month-switcher";

/**
 * Escolha do período dos relatórios: atalhos (3, 6, 12 meses, este ano), um
 * mês específico (com as setas de mês) ou um período personalizado (de/até).
 * No plano Grátis, só o primeiro atalho; os outros levam para /plano.
 */
export function ReportPeriodBar({ period, limited, memberId }: { period: ReportPeriod; limited: boolean; memberId: string | null }) {
  const today = todayISO();
  const mq = memberId ? `&membro=${encodeURIComponent(memberId)}` : "";
  // Ao trocar para "Um mês" ou "Personalizado", parte do período que está na tela.
  const until = period.to > today ? today : period.to;
  const hrefFor = (value: string) => {
    if (value === "mes") return `/relatorios?periodo=mes&mes=${until.slice(0, 7)}${mq}`;
    if (value === "personalizado") return `/relatorios?periodo=personalizado&de=${period.from}&ate=${until}${mq}`;
    return `/relatorios?periodo=${value}${mq}`;
  };

  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <nav
        className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface p-1 sm:inline-flex sm:self-start"
        aria-label="Período do relatório"
      >
        {REPORT_PERIODS.map((p, i) => {
          const premiumOnly = limited && i > 0;
          const active = period.key === p.value;
          return (
            <Link
              key={p.value}
              href={premiumOnly ? "/plano" : hrefFor(p.value)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              title={premiumOnly ? "Disponível no Premium" : undefined}
              className={cn(
                "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                active ? "bg-primary-soft text-primary" : "text-muted hover:text-fg",
                premiumOnly && "text-subtle",
              )}
            >
              {premiumOnly ? <Lock className="size-3" /> : null}
              {p.label}
            </Link>
          );
        })}
      </nav>

      {period.key === "mes" ? <MonthSwitcher month={period.from.slice(0, 7)} className="self-start" /> : null}

      {period.key === "personalizado" ? (
        <Form
          key={`${period.from}_${period.to}`}
          action="/relatorios"
          scroll={false}
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
          aria-label="Período personalizado"
        >
          <input type="hidden" name="periodo" value="personalizado" />
          {memberId ? <input type="hidden" name="membro" value={memberId} /> : null}
          {/* No celular: "De" e "Até" lado a lado, com o botão embaixo. */}
          <label className="flex min-w-0 flex-col gap-1 text-[12px] text-muted sm:flex-row sm:items-center sm:gap-2 sm:text-[13px]">
            De
            <span className="block sm:w-[9.75rem]">
              <Input type="date" name="de" defaultValue={period.from} min="1970-01-01" max="2100-12-31" required className="h-9" />
            </span>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[12px] text-muted sm:flex-row sm:items-center sm:gap-2 sm:text-[13px]">
            Até
            <span className="block sm:w-[9.75rem]">
              <Input type="date" name="ate" defaultValue={period.to} min="1970-01-01" max="2100-12-31" required className="h-9" />
            </span>
          </label>
          <button type="submit" className={buttonClass("primary", "sm", "col-span-2 h-9")}>
            Ver relatório
          </button>
        </Form>
      ) : null}
    </div>
  );
}
