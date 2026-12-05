import type { Metadata } from "next";
import { ArrowUpCircle, CircleCheck, PiggyBank, Plus, Target, TriangleAlert, Wallet } from "lucide-react";
import { canModify, getContext } from "@/lib/auth";
import { getBudgetOverview, getMonthTotals } from "@/lib/finance";
import { formatBRL } from "@/lib/money";
import { monthLabel, parseMonthParam } from "@/lib/dates";
import { percent } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { MonthSwitcher } from "@/components/ui/month-switcher";
import { CategoryIcon } from "@/components/category-icon";
import { BudgetDialog, BudgetRowActions, CopyBudgetsButton } from "@/components/budgets/budget-forms";

export const metadata: Metadata = { title: "Planejamento" };

export default async function PlanningPage({ searchParams }: PageProps<"/planejamento">) {
  const ctx = await getContext();
  const month = parseMonthParam((await searchParams).mes);
  const [overview, totals] = await Promise.all([getBudgetOverview(ctx.spaceId, month), getMonthTotals(ctx.spaceId, month)]);

  const budgetedIds = new Set(overview.items.map((i) => i.categoryId));
  const available = overview.categories.filter((c) => !budgetedIds.has(c.id)).map((c) => ({ id: c.id, name: c.name }));
  const remaining = overview.totalLimit - overview.totalSpentBudgeted;
  const overallPct = percent(overview.totalSpentBudgeted, overview.totalLimit);
  const planned = totals.income - overview.totalLimit;

  const addButton = (
    <Button disabled={available.length === 0}>
      <Plus />
      Definir limite
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Planejamento mensal"
        description="Defina limites de gastos por categoria e acompanhe o orçamento ao longo do mês."
        actions={
          <>
            <MonthSwitcher month={month} />
            <CopyBudgetsButton month={month} />
            {available.length ? <BudgetDialog trigger={addButton} month={month} categories={available} /> : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Receitas do mês" value={formatBRL(totals.income)} icon={<ArrowUpCircle />} accent="income" />
        <StatCard label="Orçamento definido" value={formatBRL(overview.totalLimit)} icon={<Target />} accent="primary" hint={`${overview.items.length} categorias`} />
        <StatCard label="Gasto nas categorias" value={formatBRL(overview.totalSpentBudgeted)} icon={<Wallet />} hint={`${overallPct.toFixed(0)}% do orçamento`} />
        <StatCard
          label={remaining >= 0 ? "Ainda disponível" : "Acima do orçamento"}
          value={formatBRL(Math.abs(remaining))}
          icon={remaining >= 0 ? <CircleCheck /> : <TriangleAlert />}
          accent={remaining >= 0 ? "income" : "expense"}
          hint={
            overview.totalLimit > 0
              ? planned >= 0
                ? `Sobra prevista de ${formatBRL(planned)}`
                : `Orçamento supera receitas em ${formatBRL(-planned)}`
              : undefined
          }
        />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <CardHeader title="Limites por categoria" description={`Orçamento de ${monthLabel(month)}`} />
          {overview.items.length === 0 ? (
            <EmptyState
              icon={<PiggyBank />}
              title="Nenhum limite definido"
              description="Defina quanto pode ser gasto em cada categoria — ou copie os limites do mês anterior."
              action={available.length ? <BudgetDialog trigger={addButton} month={month} categories={available} /> : null}
            />
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {overview.items.map((item) => {
                const over = item.spentCents > item.limitCents;
                const tone = item.pct >= 100 ? "danger" : item.pct >= 80 ? "warning" : "primary";
                return (
                  <li key={item.id} className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <CategoryIcon icon={item.category.icon} color={item.category.color} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-[14px] font-medium text-fg">{item.category.name}</span>
                          <span className="tabular shrink-0 text-[13px] text-muted">
                            <strong className="font-semibold text-fg">{formatBRL(item.spentCents)}</strong> de {formatBRL(item.limitCents)}
                          </span>
                        </div>
                        <Progress className="mt-2" value={item.pct} tone={tone} label={`Orçamento de ${item.category.name}`} />
                        <div className="mt-1.5 flex items-center justify-between text-[12px]">
                          <span className={over ? "inline-flex items-center gap-1 font-medium text-danger" : item.pct >= 80 ? "inline-flex items-center gap-1 font-medium text-warning" : "text-muted"}>
                            {over ? <TriangleAlert className="size-3.5" /> : item.pct >= 80 ? <TriangleAlert className="size-3.5" /> : null}
                            {over
                              ? `Estourou ${formatBRL(item.spentCents - item.limitCents)}`
                              : item.pct >= 80
                                ? `Atenção: restam ${formatBRL(item.limitCents - item.spentCents)}`
                                : `Restam ${formatBRL(item.limitCents - item.spentCents)}`}
                          </span>
                          <span className="tabular text-muted">{item.pct.toFixed(0)}%</span>
                        </div>
                      </div>
                      {canModify(ctx, item.createdById) ? (
                        <BudgetRowActions
                          id={item.id}
                          month={month}
                          category={{ id: item.category.id, name: item.category.name }}
                          limitCents={item.limitCents}
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-[13px] font-medium text-muted">Uso geral do orçamento</p>
            <p className="mt-2 text-[28px] font-semibold tracking-tight">{overallPct.toFixed(0)}%</p>
            <Progress
              className="mt-3"
              value={overallPct}
              tone={overallPct >= 100 ? "danger" : overallPct >= 80 ? "warning" : "primary"}
              label="Uso geral do orçamento"
            />
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Gasto nas categorias com limite</dt>
                <dd className="tabular font-medium text-fg">{formatBRL(overview.totalSpentBudgeted)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Gasto total do mês</dt>
                <dd className="tabular font-medium text-fg">{formatBRL(overview.totalSpent)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Gastos sem limite" description="Categorias com gastos e sem orçamento definido" />
            {overview.unbudgeted.length === 0 && overview.uncategorized === 0 ? (
              <p className="px-5 pb-5 pt-3 text-sm text-muted">Tudo sob controle por aqui.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {overview.unbudgeted.map(({ category, spentCents }) => (
                  <li key={category.id} className="flex items-center gap-3 px-5 py-3">
                    <CategoryIcon icon={category.icon} color={category.color} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{category.name}</span>
                    <span className="tabular text-[13px]">{formatBRL(spentCents)}</span>
                    <BudgetDialog
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label={`Definir limite para ${category.name}`}>
                          <Plus />
                        </Button>
                      }
                      month={month}
                      categories={[{ id: category.id, name: category.name }]}
                    />
                  </li>
                ))}
                {overview.uncategorized > 0 ? (
                  <li className="flex items-center gap-3 px-5 py-3">
                    <CategoryIcon icon="tag" color="#9a9aa2" size="sm" />
                    <span className="flex-1 text-[13px] font-medium">Sem categoria</span>
                    <span className="tabular text-[13px]">{formatBRL(overview.uncategorized)}</span>
                    <span className="size-8" />
                  </li>
                ) : null}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
