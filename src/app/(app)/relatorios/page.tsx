import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, ChevronRight, CircleDashed, Download, FileDown, Lock, PiggyBank, Scale } from "lucide-react";
import { getContext } from "@/lib/auth";
import { FREE_LIMITS } from "@/lib/billing/plans";
import { getPlanLimits } from "@/lib/limits";
import {
  accountLabel,
  getReportData,
  loadReportPeriod,
  periodLabel as formatPeriod,
  periodQuery,
  periodTransactionsQuery,
  resolveAccountFilter,
} from "@/lib/report/data";
import { formatDate } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { CategoryIcon } from "@/components/category-icon";
import { CashflowChart, CategoryDonut, HorizontalBars, NetWorthChart } from "@/components/charts/charts";
import { UpgradeNotice } from "@/components/billing/plan-limits";
import { memberQuery, resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";
import { ReportPeriodBar } from "@/components/reports/period-bar";
import { AccountFilterSelect } from "@/components/reports/account-filter-select";
import { CategoryDrilldown } from "@/components/reports/category-drilldown";
import { groupCategories } from "@/lib/report/category-groups";

export const metadata: Metadata = { title: "Relatórios" };

export default async function ReportsPage({ searchParams }: PageProps<"/relatorios">) {
  const ctx = await getContext();
  const sp = await searchParams;
  const limits = await getPlanLimits();
  const period = await loadReportPeriod(ctx.spaceId, sp, limits.limited);
  const view = resolveMemberView(ctx, sp.membro);
  const accountFilter = await resolveAccountFilter(ctx.spaceId, sp.conta);
  const account = accountFilter.account;
  // Membro e conta escolhidos seguem nos links, no PDF e no CSV.
  const mq = memberQuery(view) + (account ? `&conta=${encodeURIComponent(account.id)}` : "");
  const { granularity, series, netWorth, expenseCats, incomeCats, members, topExpenses, totals, member, pending } = await getReportData(
    ctx,
    period,
    view,
    account,
  );
  const pendingQuery =
    `${periodTransactionsQuery(period)}&aba=pendentes${memberQuery(view)}` + (account ? `&origem=acc:${encodeURIComponent(account.id)}` : "");
  const daily = granularity === "day";
  // Dia a dia, o histórico mostra só os dias com lançamentos.
  const historyRows = (daily ? series.filter((s) => s.income || s.expense) : series).toReversed();
  const memberFirst = view.member ? (view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]) : null;
  const { income, expense, net, savingsRate, avgExpense, avgUnit } = totals;
  const periodLabel = formatPeriod(period);
  // Cada categoria abre os lançamentos dela (mesmos filtros do relatório).
  const drillQuery = `${periodQuery(period)}${mq}`;
  const listQuery =
    `${periodTransactionsQuery(period)}&status=paid${memberQuery(view)}` + (account ? `&origem=acc:${encodeURIComponent(account.id)}` : "");
  const expenseGroups = groupCategories(expenseCats, 7);
  const incomeGroups = groupCategories(incomeCats);

  return (
    <>
      <PageHeader
        title="Relatórios"
        description={[
          periodLabel,
          view.member ? (view.member.id === ctx.user.id ? "Só você" : view.member.name) : null,
          account ? `${accountLabel(account.name)} (sem as compras no cartão)` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            {accountFilter.options ? <AccountFilterSelect options={accountFilter.options} value={account?.id ?? null} /> : null}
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
                <a href={`/api/relatorio?${periodQuery(period)}${mq}`} className={buttonClass("outline")} download>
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

      <ReportPeriodBar period={period} limited={limits.limited} memberId={view.memberId} accountId={account?.id ?? null} />

      {limits.limited ? (
        <UpgradeNotice className="mb-6">
          No plano Grátis, os relatórios mostram os últimos {FREE_LIMITS.reportMonths} meses. Assine o Premium para ver 6 e 12 meses, o
          ano inteiro, o total, um mês específico ou o período que quiser, e baixar o relatório em PDF e seus lançamentos em CSV.
        </UpgradeNotice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Receitas no período" value={formatBRL(income)} icon={<ArrowUpCircle />} accent="income" hint="Só o que já foi recebido" />
        <StatCard
          label="Despesas no período"
          value={formatBRL(expense)}
          icon={<ArrowDownCircle />}
          accent="expense"
          hint={`Só o que já foi pago · média de ${formatBRL(avgExpense)}/${avgUnit}`}
        />
        <StatCard label="Resultado" value={formatBRL(net)} icon={<Scale />} accent={net >= 0 ? "primary" : "expense"} hint={net >= 0 ? "Receitas superaram despesas" : "Despesas superaram receitas"} />
        <StatCard
          label="Taxa de poupança"
          value={savingsRate == null ? "—" : `${savingsRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
          icon={<PiggyBank />}
          hint="Quanto das receitas sobrou"
        />
      </div>

      {/* O que ainda falta: fica fora dos totais acima. */}
      <Card className="mt-4 overflow-hidden">
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {(
            [
              { key: "income", label: "A receber", path: "/receitas", data: pending.income, late: ["atrasada", "atrasadas"] },
              { key: "expense", label: "A pagar", path: "/despesas", data: pending.expense, late: ["vencida", "vencidas"] },
            ] as const
          ).map((p) => (
            <Link
              key={p.key}
              href={`${p.path}?${pendingQuery}`}
              className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2/50"
            >
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning [&_svg]:size-[18px]">
                <CircleDashed />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-muted">{p.label}</span>
                <span className="block text-[12px] text-subtle">
                  {p.data.count === 0 ? (
                    "Nada pendente no período"
                  ) : (
                    <>
                      {p.data.count} {p.data.count === 1 ? "lançamento" : "lançamentos"}
                      {p.data.overdue > 0 ? (
                        <span className="font-medium text-danger">
                          {" "}
                          · {p.data.overdue} {p.data.overdue === 1 ? p.late[0] : p.late[1]}
                        </span>
                      ) : null}
                    </>
                  )}
                </span>
              </span>
              <span className="tabular shrink-0 text-[17px] font-semibold text-fg">{formatBRL(p.data.cents)}</span>
              <ChevronRight className="size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
        <p className="border-t border-border bg-surface-2/40 px-5 py-2 text-[12px] text-muted">
          Ainda não entram nos totais, gráficos e tabelas do relatório, que contam só o que já foi recebido ou pago.
        </p>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Receitas x despesas" description={daily ? "Recebido e pago por dia" : "Recebido e pago por mês"} />
          <div className="p-5 pt-4">
            <CashflowChart
              data={series.map((s) => ({ label: s.label, fullLabel: s.fullLabel, income: s.income, expense: s.expense }))}
              height={280}
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            title={account ? "Saldo da conta" : member ? "Saldo das contas" : "Evolução do patrimônio"}
            description={
              account
                ? `${account.name}, no fim de cada ${daily ? "dia" : "mês"} (com transferências e pagamentos de fatura)`
                : member
                  ? `Contas de que ${memberFirst === "você" ? "você é" : `${memberFirst} é`} titular, no fim de cada ${daily ? "dia" : "mês"}`
                  : `Saldos iniciais + receitas − despesas acumuladas, no fim de cada ${daily ? "dia" : "mês"}`
            }
            action={
              netWorth.length && (account || !member || member.hasAccounts) ? (
                <span className="tabular text-[15px] font-semibold">{formatBRL(netWorth[netWorth.length - 1].value)}</span>
              ) : null
            }
          />
          <div className="p-5 pt-4">
            {!account && member && !member.hasAccounts ? (
              <p className="py-8 text-center text-sm text-muted">
                {memberFirst === "você" ? "Você não é" : `${memberFirst} não é`} titular de nenhuma conta. Para mudar, edite a conta em Contas e
                escolha o titular.
              </p>
            ) : (
              <NetWorthChart
                data={netWorth.map((n) => ({ label: n.label, fullLabel: n.fullLabel, value: n.value }))}
                height={306}
              />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Despesas por categoria"
            description={expenseCats.length ? `${periodLabel} · abra uma categoria para ver os gastos` : periodLabel}
          />
          <div className="@container p-5 pt-4">
            {expenseCats.length ? (
              <CategoryDonut
                data={expenseGroups}
                total={expense}
                centerLabel="Despesas"
                maxSlices={expenseGroups.length}
                legend={
                  <CategoryDrilldown
                    key={drillQuery}
                    type="EXPENSE"
                    variant="legend"
                    groups={expenseGroups}
                    total={expense}
                    query={drillQuery}
                    listHref={`/despesas?${listQuery}`}
                  />
                }
              />
            ) : (
              <p className="py-8 text-center text-sm text-muted">Sem despesas no período.</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Receitas por origem"
            description={incomeCats.length ? `${periodLabel} · abra uma origem para ver as receitas` : periodLabel}
          />
          {incomeCats.length ? (
            <div className="p-5 pt-4">
              <CategoryDrilldown
                key={drillQuery}
                type="INCOME"
                variant="bars"
                groups={incomeGroups}
                total={income}
                query={drillQuery}
                listHref={`/receitas?${listQuery}`}
              />
            </div>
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
          <CardHeader
            title={daily ? "Histórico diário" : "Histórico mensal"}
            description={daily ? "Os dias com lançamentos no período" : "Tabela com os valores dos gráficos"}
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y border-border bg-surface-2/60 text-left text-[12px] text-muted">
                  <th className="px-5 py-2.5 font-medium">{daily ? "Dia" : "Mês"}</th>
                  <th className="px-3 py-2.5 text-right font-medium">Receitas</th>
                  <th className="px-3 py-2.5 text-right font-medium">Despesas</th>
                  <th className="px-5 py-2.5 text-right font-medium">Resultado</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-border">
                {historyRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-muted">
                      Sem lançamentos no período.
                    </td>
                  </tr>
                ) : null}
                {historyRows.map((s) => (
                  <tr key={s.key}>
                    <td className="whitespace-nowrap px-5 py-2.5 font-medium">{daily ? s.fullLabel.replace("-feira", "") : s.fullLabel}</td>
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
          <CardHeader title="Maiores despesas" description="Os maiores gastos já pagos no período" />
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
