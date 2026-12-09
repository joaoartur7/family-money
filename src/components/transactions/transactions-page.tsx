import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, CircleDashed, Plus, ReceiptText } from "lucide-react";
import { getContext } from "@/lib/auth";
import { getFormOptions } from "@/lib/options";
import { getPlanLimits } from "@/lib/limits";
import { getCategoryBreakdown, getMonthTotals, listTransactions, pctChange } from "@/lib/finance";
import { serializeTransactions } from "@/lib/serialize";
import { addMonths, monthLabel, monthRange, parseMonthParam } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { percent } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { MonthSwitcher } from "@/components/ui/month-switcher";
import { CategoryIcon } from "@/components/category-icon";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { TransactionList } from "@/components/transactions/transaction-list";
import { FilterBar } from "@/components/transactions/filter-bar";
import { FixedExpenses } from "@/components/fixed/fixed-expenses";
import { getFixedExpenses } from "@/lib/fixed-expenses";
import { resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export async function TransactionsPage({ type, searchParams }: { type: "INCOME" | "EXPENSE"; searchParams: Promise<SP> }) {
  const ctx = await getContext();
  const sp = await searchParams;
  const month = parseMonthParam(sp.mes);
  const isExpense = type === "EXPENSE";
  const status = str(sp.status);
  // Na família: família toda ou um membro (o host escolhe qualquer um; os demais, só a si mesmos).
  const view = resolveMemberView(ctx, sp.membro);
  const byMember = view.memberId ? { memberId: view.memberId } : {};

  const filters = {
    categoryId: str(sp.categoria),
    source: str(sp.origem),
    q: str(sp.q)?.slice(0, 60),
    status: status === "paid" || status === "pending" ? status : undefined,
  } as const;

  const limits = await getPlanLimits();
  const [options, rows, totals, prevTotals, breakdown, fixed] = await Promise.all([
    getFormOptions(ctx),
    listTransactions(ctx.spaceId, { type, month, ...filters, memberId: view.memberId ?? undefined }),
    getMonthTotals(ctx.spaceId, month, byMember),
    getMonthTotals(ctx.spaceId, addMonths(month, -1), byMember),
    getCategoryBreakdown(ctx.spaceId, monthRange(month), type, byMember),
    getFixedExpenses(ctx, month, limits, type, view.memberId),
  ]);

  const total = isExpense ? totals.expense : totals.income;
  const pending = isExpense ? totals.expensePending : totals.incomePending;
  const prev = isExpense ? prevTotals.expense : prevTotals.income;
  const items = serializeTransactions(rows, ctx, limits);
  const filtered = Object.values(filters).some(Boolean);
  const filteredSum = rows.reduce((s, r) => s + r.amountCents, 0);

  const noun = isExpense ? "despesa" : "receita";
  const newButton = (
    <Button>
      <Plus />
      Nova {noun}
    </Button>
  );

  const sourceOptions = [
    ...options.accounts.map((a) => ({ value: `acc:${a.id}`, label: a.name })),
    ...(isExpense ? options.cards.map((c) => ({ value: `card:${c.id}`, label: `Cartão · ${c.name}` })) : []),
  ];

  return (
    <>
      <PageHeader
        title={isExpense ? "Despesas" : "Receitas"}
        description={
          view.member
            ? `Só os lançamentos em que ${view.member.id === ctx.user.id ? "você é" : `${view.member.name} é`} o responsável.`
            : isExpense
              ? "Registre e categorize os gastos para saber para onde o dinheiro vai."
              : "Salários, rendimentos e todas as outras entradas."
        }
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            <MonthSwitcher month={month} />
            <TransactionDialog type={type} options={options} trigger={newButton} />
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={`Total em ${monthLabel(month).split(" ")[0]}`}
          value={formatBRL(total)}
          icon={isExpense ? <ArrowDownCircle /> : <ArrowUpCircle />}
          accent={isExpense ? "expense" : "income"}
          delta={pctChange(total, prev)}
          upIsGood={!isExpense}
        />
        <StatCard
          label={isExpense ? "Pago" : "Recebido"}
          value={formatBRL(total - pending)}
          icon={<CheckCircle2 />}
          hint={`${isExpense ? totals.expenseCount : totals.incomeCount} lançamentos no mês`}
        />
        <StatCard
          label={isExpense ? "A pagar" : "A receber"}
          value={formatBRL(pending)}
          icon={<CircleDashed />}
          hint={pending > 0 ? "Pendentes neste mês" : "Nada pendente"}
        />
      </div>

      <FixedExpenses data={fixed} options={options} type={type} premium={ctx.premium} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <FilterBar
            filters={[
              {
                name: "categoria",
                label: "Categoria",
                options: [
                  ...options.categories.filter((c) => c.kind === type).map((c) => ({ value: c.id, label: c.name })),
                  { value: "none", label: "Sem categoria" },
                ],
              },
              { name: "origem", label: isExpense ? "Conta/cartão" : "Conta", options: sourceOptions },
              {
                name: "status",
                label: "Status",
                options: [
                  { value: "paid", label: isExpense ? "Pagas" : "Recebidas" },
                  { value: "pending", label: isExpense ? "A pagar" : "A receber" },
                ],
              },
            ]}
          />
          {filtered && items.length > 0 ? (
            <div className="flex items-center justify-between border-b border-border px-5 py-2.5 text-[13px]">
              <span className="text-muted">
                {items.length} {items.length === 1 ? "resultado" : "resultados"}
              </span>
              <span className="tabular font-medium">{formatBRL(filteredSum)}</span>
            </div>
          ) : null}
          {items.length > 0 ? (
            <TransactionList items={items} options={options} showMember={ctx.isFamily && !view.memberId} />
          ) : (
            <EmptyState
              icon={<ReceiptText />}
              title={
                filtered
                  ? "Nada encontrado"
                  : `Nenhuma ${noun}${view.member ? ` de ${view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]}` : ""} em ${monthLabel(month)}`
              }
              description={
                filtered
                  ? "Tente ajustar ou limpar os filtros."
                  : isExpense
                    ? "Registre seus gastos para acompanhar o orçamento e entender seus hábitos."
                    : "Registre salários, rendimentos e outras entradas do mês."
              }
              action={filtered ? null : <TransactionDialog type={type} options={options} trigger={newButton} />}
            />
          )}
        </Card>

        <Card>
          <CardHeader title="Por categoria" description={`Distribuição em ${monthLabel(month)}`} />
          {breakdown.length === 0 ? (
            <p className="px-5 pb-6 pt-4 text-sm text-muted">Sem lançamentos no mês.</p>
          ) : (
            <ul className="space-y-4 p-5">
              {breakdown.map((c) => {
                const pct = percent(c.totalCents, total);
                return (
                  <li key={c.id ?? "none"} className="flex items-center gap-3">
                    <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="truncate font-medium text-fg">{c.name}</span>
                        <span className="tabular shrink-0 text-fg">{formatBRL(c.totalCents)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.color }} />
                        </div>
                        <span className="tabular w-10 shrink-0 text-right text-[11px] text-muted">
                          {pct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
