import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  Banknote,
  CalendarClock,
  CreditCard,
  Landmark,
  Minus,
  Plus,
  Scale,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { getContext } from "@/lib/auth";
import {
  getAccountsWithBalances,
  getBudgetOverview,
  getCardsSummary,
  getCategoryBreakdown,
  getGoals,
  getMonthTotals,
  getMonthlySeries,
  getUpcomingPending,
  listTransactions,
  pctChange,
} from "@/lib/finance";
import { getFormOptions } from "@/lib/options";
import { freeHistoryStart, getPlanLimits } from "@/lib/limits";
import { serializeTransactions } from "@/lib/serialize";
import {
  addMonths,
  capitalize,
  currentMonth,
  diffInDays,
  formatDayMonth,
  monthAbbr,
  monthLabel,
  monthRange,
  monthsBetween,
  toISODate,
  todayISO,
} from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { firstName, percent } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, EmptyState, Progress } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { CategoryIcon } from "@/components/category-icon";
import { CashflowChart, CategoryDonut } from "@/components/charts/charts";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { TransactionList } from "@/components/transactions/transaction-list";
import { GOAL_TYPE_ICON } from "@/lib/defaults";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: process.env.APP_TIMEZONE || "America/Sao_Paulo" }).format(new Date()),
  );
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function dueText(iso: string, today: string) {
  const d = diffInDays(today, iso);
  if (d < 0) return { text: `Venceu há ${-d} dia${d === -1 ? "" : "s"}`, late: true };
  if (d === 0) return { text: "Vence hoje", late: false };
  if (d === 1) return { text: "Vence amanhã", late: false };
  return { text: `Vence em ${formatDayMonth(iso)}`, late: false };
}

export default async function DashboardPage() {
  const ctx = await getContext();
  const month = currentMonth();
  const today = todayISO();
  const limits = await getPlanLimits();
  // Plano Grátis: o gráfico mostra só os meses liberados nos relatórios.
  const months = monthsBetween(limits.limited ? freeHistoryStart(month) : addMonths(month, -5), month);

  const [options, accounts, cards, totals, prevTotals, series, breakdown, recent, pending, budget, goals] = await Promise.all([
    getFormOptions(ctx),
    getAccountsWithBalances(ctx.spaceId),
    getCardsSummary(ctx.spaceId, today),
    getMonthTotals(ctx.spaceId, month),
    getMonthTotals(ctx.spaceId, addMonths(month, -1)),
    getMonthlySeries(ctx.spaceId, months),
    getCategoryBreakdown(ctx.spaceId, monthRange(month), "EXPENSE"),
    listTransactions(ctx.spaceId, { take: 7, until: today }),
    getUpcomingPending(ctx.spaceId, 30, today),
    getBudgetOverview(ctx.spaceId, month),
    getGoals(ctx.spaceId),
  ]);

  const liquid = accounts.filter((a) => a.type !== "INVESTMENT").reduce((s, a) => s + a.balanceCents, 0);
  const allAccounts = accounts.reduce((s, a) => s + a.balanceCents, 0);
  const cardDebt = cards.reduce((s, c) => s + c.usedCents, 0);
  const netWorth = allAccounts - cardDebt;
  const balanceMonth = totals.income - totals.expense;

  // Próximos vencimentos: lançamentos pendentes + faturas de cartão em aberto.
  type Upcoming = { key: string; title: string; subtitle: string; date: string; amount: number; kind: "income" | "expense" | "card"; icon?: string | null; color?: string | null };
  const upcoming: Upcoming[] = [
    ...pending.map((p) => ({
      key: p.id,
      title: p.description,
      subtitle: p.category?.name ?? "Sem categoria",
      date: toISODate(p.date),
      amount: p.amountCents,
      kind: (p.type === "INCOME" ? "income" : "expense") as Upcoming["kind"],
      icon: p.category?.icon,
      color: p.category?.color,
    })),
    ...cards.flatMap((c) =>
      [c.due, c.current.remainingCents > 0 ? c.current : null]
        .filter((inv): inv is NonNullable<typeof inv> => !!inv && inv.remainingCents > 0 && diffInDays(today, inv.dueISO) <= 40)
        .map((inv) => ({
          key: `${c.id}-${inv.month}`,
          title: `Fatura ${c.name}`,
          subtitle: `${capitalize(monthLabel(inv.month).split(" ")[0])} · ${inv.status === "open" ? "aberta" : inv.status === "overdue" ? "vencida" : "fechada"}`,
          date: inv.dueISO,
          amount: inv.remainingCents,
          kind: "card" as const,
        })),
    ),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);

  const chartData = series.map((s) => ({
    label: monthAbbr(s.month),
    fullLabel: capitalize(monthLabel(s.month)),
    income: s.income,
    expense: s.expense,
  }));

  const hasData = accounts.length > 0 || cards.length > 0 || recent.length > 0;

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">
            {ctx.isFamily ? ctx.space.name : "Conta individual"} · {capitalize(monthLabel(month))}
          </p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">
            {greeting()}, {firstName(ctx.user.name)}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <TransactionDialog
            type="INCOME"
            options={options}
            trigger={
              <Button variant="outline">
                <Plus />
                Receita
              </Button>
            }
          />
          <TransactionDialog
            type="EXPENSE"
            options={options}
            trigger={
              <Button>
                <Minus />
                Despesa
              </Button>
            }
          />
        </div>
      </div>

      {!hasData ? (
        <Card className="mb-6 overflow-hidden">
          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Sparkles className="size-5" />
            </span>
            <div className="flex-1">
              <h2 className="text-base font-semibold">Vamos começar?</h2>
              <p className="mt-0.5 text-sm text-muted">
                Cadastre suas contas e cartões. Depois é só registrar receitas e despesas — o resto o Prospéra System calcula.
              </p>
            </div>
            <div className="flex gap-2">
              <ButtonLink href="/contas" variant="outline">
                <Landmark />
                Contas
              </ButtonLink>
              <ButtonLink href="/cartoes" variant="outline">
                <CreditCard />
                Cartões
              </ButtonLink>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Saldo em contas" value={formatBRL(liquid)} icon={<Banknote />} accent="primary" hint={`${accounts.filter((a) => !a.archived).length} contas ativas`} />
        <StatCard
          label="Receitas do mês"
          value={formatBRL(totals.income)}
          icon={<ArrowUpCircle />}
          accent="income"
          delta={pctChange(totals.income, prevTotals.income)}
        />
        <StatCard
          label="Despesas do mês"
          value={formatBRL(totals.expense)}
          icon={<ArrowDownCircle />}
          accent="expense"
          delta={pctChange(totals.expense, prevTotals.expense)}
          upIsGood={false}
        />
        <StatCard
          label="Patrimônio líquido"
          value={formatBRL(netWorth)}
          icon={<Scale />}
          hint={cardDebt ? `Contas − ${formatBRL(cardDebt)} em cartões` : "Contas e investimentos"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            title="Fluxo de caixa"
            description={`Receitas e despesas nos últimos ${months.length} meses`}
            action={
              <Badge tone={balanceMonth >= 0 ? "success" : "danger"} className="text-[12px]">
                {balanceMonth >= 0 ? "Sobra" : "Falta"} de {formatBRL(Math.abs(balanceMonth))} no mês
              </Badge>
            }
          />
          <div className="p-5 pt-4">
            <CashflowChart data={chartData} />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Despesas por categoria"
            description={capitalize(monthLabel(month))}
            action={
              <Link href="/relatorios" className="text-[13px] font-medium text-primary hover:underline">
                Relatórios
              </Link>
            }
          />
          <div className="p-5 pt-4">
            {breakdown.length ? (
              <CategoryDonut data={breakdown} total={totals.expense} centerLabel="Gasto no mês" maxSlices={5} height={180} layout="stack" />
            ) : (
              <p className="py-10 text-center text-sm text-muted">Nenhuma despesa neste mês.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Últimas movimentações"
            action={
              <Link href="/despesas" className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                Ver tudo <ArrowRight className="size-3.5" />
              </Link>
            }
          />
          <div className="mt-3">
            {recent.length ? (
              <TransactionList items={serializeTransactions(recent, ctx, limits)} options={options} showMember={ctx.isFamily} groupDates={false} compact />
            ) : (
              <EmptyState title="Sem movimentações" description="Seus lançamentos mais recentes aparecerão aqui." />
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Próximos vencimentos" description="Contas pendentes e faturas" />
          {upcoming.length ? (
            <ul className="mt-3 divide-y divide-border">
              {upcoming.map((u) => {
                const due = dueText(u.date, today);
                return (
                  <li key={u.key} className="flex items-center gap-3 px-5 py-3">
                    {u.kind === "card" ? (
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
                        <CreditCard className="size-4" />
                      </span>
                    ) : (
                      <CategoryIcon icon={u.icon} color={u.color} />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{u.title}</p>
                      <p className={`flex items-center gap-1 text-[12px] ${due.late ? "font-medium text-danger" : "text-muted"}`}>
                        {due.late ? <TriangleAlert className="size-3" /> : <CalendarClock className="size-3" />}
                        {due.text} · {u.subtitle}
                      </p>
                    </div>
                    <span className={`tabular text-[14px] font-semibold ${u.kind === "income" ? "text-income" : "text-fg"}`}>
                      {u.kind === "income" ? "+ " : ""}
                      {formatBRL(u.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 pb-6 pt-4 text-sm text-muted">Nada vencendo nos próximos 30 dias.</p>
          )}
        </Card>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Orçamento do mês"
            action={
              <Link href="/planejamento" className="text-[13px] font-medium text-primary hover:underline">
                Planejar
              </Link>
            }
          />
          {budget.items.length ? (
            <ul className="space-y-4 p-5">
              {budget.items.slice(0, 5).map((b) => (
                <li key={b.id}>
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2">
                      <CategoryIcon icon={b.category.icon} color={b.category.color} size="sm" />
                      <span className="truncate font-medium">{b.category.name}</span>
                    </span>
                    <span className="tabular shrink-0 text-muted">
                      {formatBRL(b.spentCents)} / {formatBRL(b.limitCents)}
                    </span>
                  </div>
                  <Progress
                    className="mt-2"
                    value={b.pct}
                    tone={b.pct >= 100 ? "danger" : b.pct >= 80 ? "warning" : "primary"}
                    label={`Orçamento de ${b.category.name}`}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-6 pt-4 text-sm text-muted">
              Nenhum limite definido para este mês.{" "}
              <Link href="/planejamento" className="font-medium text-primary hover:underline">
                Definir agora
              </Link>
            </p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Metas"
            action={
              <Link href="/metas" className="text-[13px] font-medium text-primary hover:underline">
                Ver metas
              </Link>
            }
          />
          {goals.length ? (
            <ul className="space-y-4 p-5">
              {goals.slice(0, 4).map((g) => (
                <li key={g.id} className="flex items-center gap-3">
                  <CategoryIcon icon={GOAL_TYPE_ICON[g.type]} color={g.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="truncate font-medium">{g.name}</span>
                      <span className="tabular shrink-0 text-muted">{Math.min(100, g.pct).toFixed(0)}%</span>
                    </div>
                    <Progress className="mt-1.5" value={g.pct} color={g.color} label={`Progresso de ${g.name}`} />
                    <p className="tabular mt-1 text-[11px] text-muted">
                      {formatBRL(g.savedCents)} de {formatBRL(g.targetCents)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-6 pt-4 text-sm text-muted">
              Nenhuma meta criada.{" "}
              <Link href="/metas" className="font-medium text-primary hover:underline">
                Criar meta
              </Link>
            </p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Contas e cartões"
            action={
              <Link href="/contas" className="text-[13px] font-medium text-primary hover:underline">
                Gerenciar
              </Link>
            }
          />
          <ul className="space-y-1 p-3">
            {accounts
              .filter((a) => !a.archived)
              .slice(0, 5)
              .map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: a.color }} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{a.name}</span>
                  <span className={`tabular text-[13px] font-semibold ${a.balanceCents < 0 ? "text-danger" : ""}`}>{formatBRL(a.balanceCents)}</span>
                </li>
              ))}
            {cards
              .filter((c) => !c.archived)
              .slice(0, 3)
              .map((c) => (
                <li key={c.id}>
                  <Link href={`/cartoes/${c.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <CreditCard className="size-3.5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{c.name}</span>
                    <span className="text-[11px] text-muted">{percent(c.usedCents, c.limitCents).toFixed(0)}% do limite</span>
                  </Link>
                </li>
              ))}
            {accounts.length === 0 && cards.length === 0 ? (
              <li className="px-2 py-3 text-sm text-muted">Nenhuma conta cadastrada.</li>
            ) : null}
          </ul>
        </Card>
      </div>
    </>
  );
}
