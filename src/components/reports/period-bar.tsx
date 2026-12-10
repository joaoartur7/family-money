import Link from "next/link";
import { Lock } from "lucide-react";
import { todayISO } from "@/lib/dates";
import { FREE_REPORT_PERIOD, REPORT_PERIODS, type ReportPeriod } from "@/lib/report/data";
import { cn } from "@/lib/utils";
import { DateRangeForm } from "@/components/ui/date-range-form";
import { MonthSwitcher } from "@/components/ui/month-switcher";

/**
 * Escolha do período dos relatórios: um mês específico (com as setas de mês),
 * atalhos (3, 6, 12 meses, este ano, total) ou um período personalizado (de/até).
 * No plano Grátis, só os últimos 3 meses; os outros levam para /plano.
 */
export function ReportPeriodBar({
  period,
  limited,
  memberId,
  accountId = null,
}: {
  period: ReportPeriod;
  limited: boolean;
  memberId: string | null;
  accountId?: string | null;
}) {
  const today = todayISO();
  const mq =
    (memberId ? `&membro=${encodeURIComponent(memberId)}` : "") + (accountId ? `&conta=${encodeURIComponent(accountId)}` : "");
  // Ao trocar para "1 mês" ou "Personalizado", parte do período que está na tela.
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
        {REPORT_PERIODS.map((p) => {
          const premiumOnly = limited && p.value !== FREE_REPORT_PERIOD;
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
                // No celular, 3 por linha: "Personalizado" fica sozinho embaixo, na largura toda.
                p.value === "personalizado" && "col-span-3",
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
        <DateRangeForm
          action="/relatorios"
          from={period.from}
          to={period.to}
          hidden={{ periodo: "personalizado", membro: memberId ?? undefined, conta: accountId ?? undefined }}
          submitLabel="Ver relatório"
          label="Período personalizado"
        />
      ) : null}
    </div>
  );
}
