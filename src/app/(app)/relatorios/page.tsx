import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, Download, FileDown, Lock, PiggyBank, Scale } from "lucide-react";
import { getContext } from "@/lib/auth";
import { FREE_LIMITS } from "@/lib/billing/plans";
import { getPlanLimits } from "@/lib/limits";
import { getReportData, periodLabel as formatPeriod, REPORT_PERIODS, resolveReportPeriod } from "@/lib/report/data";
import { capitalize, formatDate, monthAbbr, monthLabel, monthShortLabel } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn, percent } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { CategoryIcon } from "@/components/category-icon";
import { CashflowChart, CategoryDonut, HorizontalBars, NetWorthChart } from "@/components/charts/charts";
import { UpgradeNotice } from "@/components/billing/plan-limits";
import { memberQuery, resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

export const metadata: Metadata = { title: "Relatórios" };

export default async function ReportsPage({ searchParams }: PageProps<"/relatorios">) {
  const ctx = await getContext();
  const sp = await searchParams;
  const limits = await getPlanLimits();
  const period = resolveReportPeriod(sp.periodo, limits.limited);
  const view = resolveMemberView(ctx, sp.membro);
  const mq = memberQuery(view);
  const { months, series, netWorth, expenseCats, incomeCats, members, topExpenses, totals, member } = await getReportData(ctx, period, view);
  const memberFirst = view.member ? (view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]) : null;
  const { income, expense, net, savingsRate, avgExpense } = totals;
  const periodLabel = formatPeriod(period);

  return (
    <>
      <PageHeader
        title="Relatórios"
        description={view.member ? `${periodLabel} · ${view.member.id === ctx.user.id ? "Só você" : view.member.name}` : periodLabel}
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            <nav className="inline-flex rounded-xl border border-border bg-surface p-1" aria-label="Período">
              {REPORT_PERIODS.map((p, i) => {
                const premiumOnly = limits.limited && i > 0;
                return (
                  <Link
                    key={p.value}
                    href={premiumOnly ? "/plano" : `/relatorios?periodo=${p.value}${mq}`}
                    scroll={false}
                    aria-current={period.key === p.value ? "page" : undefined}
                    title={premiumOnly ? "Disponível no Premium" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                      period.key === p.value ? "bg-primary-soft text-primary" : "text-muted hover:text-fg",
                      premiumOnly && "text-subtle",
                    )}
                  >
                    {premiumOnly ? <Lock className="size-3" /> : null}
                    {p.label}
                  </Link>
                );
              })}
            </nav>
            {limits.limited ? (
              <>
                <Link href="/plano" className={buttonClass("outline")} title="Disponível no Premium">
                  <Lock />
                  Baixar PDF
                </Link>
                <Link href="/plano" className={buttonClass("outline")} title="Disponível no Premium">
                  <Lock />
                  Exportar CSV
                </Link>
              </>
            ) : (
              <>
                <a href={`/api/relatorio?periodo=${period.key}${mq}`} className={buttonClass("outline")} download>
                  <FileDown />
                  Baixar PDF
                </a>
                <a href={`/api/exportar?de=${period.from}&ate=${period.to}${mq}`} className={buttonClass("outline")} download>
                  <Download />
                  Exportar CSV
                </a>
              </>
            )}
          </>
        }
      />

      {limits.limited ? (
        <UpgradeNotice className="mb-6">
          No plano Grátis, os relatórios mostram os últimos {FREE_LIMITS.reportMonths} meses. Assine o Premium para ver 6 e 12 meses, o
          ano inteiro e baixar o relatório em PDF e seus lançamentos em CSV.
        </UpgradeNotice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Receitas no período" value={formatBRL(income)} icon={<ArrowUpCircle />} accent="income" />
        <StatCard label="Despesas no período" value={formatBRL(expense)} icon={<ArrowDownCircle />} accent="expense" hint={`Média de ${formatBRL(avgExpense)}/mês`} />
        <StatCard label="Resultado" value={formatBRL(net)} icon={<Scale />} accent={net >= 0 ? "primary" : "expense"} hint={net >= 0 ? "Receitas superaram despesas" : "Despesas superaram receitas"} />
        <StatCard
          label="Taxa de poupança"
          value={savingsRate == null ? "—" : `${savingsRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
          icon={<PiggyBank />}
          hint="Quanto das receitas sobrou"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Receitas x despesas" description="Total por mês" />
          <div className="p-5 pt-4">
            <CashflowChart
              data={series.map((s) => ({ label: months.length > 6 ? monthShortLabel(s.month) : monthAbbr(s.month), fullLabel: capitalize(monthLabel(s.month)), income: s.income, expense: s.expense }))}
              height={280}
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            title={member ? "Saldo das contas" : "Evolução do patrimônio"}
            description={
              member
                ? `Contas de que ${memberFirst === "você" ? "você é" : `${memberFirst} é`} titular, no fim de cada mês`
                : "Saldos iniciais + receitas − despesas acumuladas"
            }
            action={
              netWorth.length && (!member || member.hasAccounts) ? (
                <span className="tabular text-[15px] font-semibold">{formatBRL(netWorth[netWorth.length - 1].value)}</span>
              ) : null
            }
          />
          <div className="p-5 pt-4">
            {member && !member.hasAccounts ? (
              <p className="py-8 text-center text-sm text-muted">
                {memberFirst === "você" ? "Você não é" : `${memberFirst} não é`} titular de nenhuma conta. Para mudar, edite a conta em Contas e
                escolha o titular.
              </p>
            ) : (
              <NetWorthChart
                data={netWorth.map((n) => ({ label: months.length > 6 ? monthShortLabel(n.month) : monthAbbr(n.month), fullLabel: capitalize(monthLabel(n.month)), value: n.value }))}
                height={306}
              />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Despesas por categoria" description={periodLabel} />
          <div className="p-5 pt-4">
            {expenseCats.length ? (
              <CategoryDonut data={expenseCats} total={expense} centerLabel="Despesas" maxSlices={7} />
            ) : (
              <p className="py-8 text-center text-sm text-muted">Sem despesas no período.</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Receitas por origem" description={periodLabel} />
          {incomeCats.length ? (
            <ul className="space-y-4 p-5">
              {incomeCats.map((c) => {
                const pct = percent(c.totalCents, income);
                return (
                  <li key={c.id ?? "none"} className="flex items-center gap-3">
                    <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2 text-[13px]">
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="tabular">{formatBRL(c.totalCents)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--chart-income)" }} />
                        </div>
                        <span className="tabular w-10 text-right text-[11px] text-muted">{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-muted">Sem receitas no período.</p>
          )}
        </Card>
      </div>

      {ctx.isFamily && !view.memberId ? (
        <Card className="mt-6">
          <CardHeader title="Despesas por membro" description="Quem é responsável por cada gasto da família" />
          <div className="p-5 pt-4">
            {members.length ? <HorizontalBars data={members} seriesName="Despesas" /> : <p className="py-6 text-center text-sm text-muted">Sem despesas no período.</p>}
          </div>
        </Card>
      ) : null}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Histórico mensal" description="Tabela com os valores dos gráficos" />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y border-border bg-surface-2/60 text-left text-[12px] text-muted">
                  <th className="px-5 py-2.5 font-medium">Mês</th>
                  <th className="px-3 py-2.5 text-right font-medium">Receitas</th>
                  <th className="px-3 py-2.5 text-right font-medium">Despesas</th>
                  <th className="px-5 py-2.5 text-right font-medium">Resultado</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-border">
                {[...series].reverse().map((s) => (
                  <tr key={s.month}>
                    <td className="px-5 py-2.5 font-medium">{capitalize(monthLabel(s.month))}</td>
                    <td className="px-3 py-2.5 text-right text-income">{formatBRL(s.income)}</td>
                    <td className="px-3 py-2.5 text-right">{formatBRL(s.expense)}</td>
                    <td className={cn("px-5 py-2.5 text-right font-semibold", s.net < 0 ? "text-danger" : "text-fg")}>{formatBRL(s.net)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="tabular border-t border-border-strong bg-surface-2/60 font-semibold">
                  <td className="px-5 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right text-income">{formatBRL(income)}</td>
                  <td className="px-3 py-2.5 text-right">{formatBRL(expense)}</td>
                  <td className={cn("px-5 py-2.5 text-right", net < 0 ? "text-danger" : "")}>{formatBRL(net)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Maiores despesas" description="Os lançamentos de maior valor no período" />
          {topExpenses.length ? (
            <ol className="mt-3 divide-y divide-border">
              {topExpenses.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="tabular w-4 text-[12px] text-subtle">{i + 1}</span>
                  <CategoryIcon icon={t.category?.icon} color={t.category?.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{t.description}</p>
                    <p className="text-[11px] text-muted">
                      {formatDate(t.date)} · {t.category?.name ?? "Sem categoria"}
                      {t.installmentTotal ? ` · ${t.installmentNumber}/${t.installmentTotal}` : ""}
                    </p>
                  </div>
                  <span className="tabular text-[13px] font-semibold">{formatBRL(t.amountCents)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-muted">Sem despesas no período.</p>
          )}
        </Card>
      </div>
    </>
  );
}
