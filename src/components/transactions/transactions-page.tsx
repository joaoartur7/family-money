import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, CircleDashed, PartyPopper, Plus, ReceiptText } from "lucide-react";
import { getContext } from "@/lib/auth";
import { getFormOptions } from "@/lib/options";
import { getPlanLimits } from "@/lib/limits";
import { getCategoryBreakdown, getMonthTotals, getRangeTotals, listTransactions, pctChange, summarizeTransactions } from "@/lib/finance";
import { serializeTransactions } from "@/lib/serialize";
import {
  addMonths,
  currentMonth,
  dayRange,
  formatDate,
  lastDayOfMonth,
  monthLabel,
  monthRange,
  parseMonthParam,
  resolveDateRange,
  todayISO,
} from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn, percent } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { MonthSwitcher } from "@/components/ui/month-switcher";
import { DateRangeForm } from "@/components/ui/date-range-form";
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

/** Lançamentos por vez na lista; "Mostrar mais" busca outra página. */
const PAGE_SIZE = 100;

/** Link para a mesma página trocando alguns parâmetros (null apaga). */
function hrefWith(path: string, sp: SP, changes: Record<string, string | null>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const value = str(v);
    if (value) params.set(k, value);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v == null) params.delete(k);
    else params.set(k, v);
  }
  const q = params.toString();
  return q ? `${path}?${q}` : path;
}

/**
 * Despesas ou Receitas. Três visões: o mês escolhido, o total (todos os
 * lançamentos até o fim do mês atual) ou um período personalizado (de/até).
 * Abaixo dos fixos, duas abas: todos os lançamentos e o que ainda falta
 * pagar/receber (mais atrasados primeiro).
 */
export async function TransactionsPage({ type, searchParams }: { type: "INCOME" | "EXPENSE"; searchParams: Promise<SP> }) {
  const ctx = await getContext();
  const sp = await searchParams;
  const path = type === "EXPENSE" ? "/despesas" : "/receitas";
  const isTotal = str(sp.ver) === "total";
  const isCustom = str(sp.ver) === "personalizado";
  const isMonth = !isTotal && !isCustom;
  const pendingTab = str(sp.aba) === "pendentes";
  const page = Math.min(50, Math.max(1, Number.parseInt(str(sp.pagina) ?? "1", 10) || 1));
  const thisMonth = currentMonth();
  const range = isCustom ? resolveDateRange(str(sp.de), str(sp.ate)) : null;
  // Mês dos fixos: o escolhido; no total, o atual; no personalizado, o do fim do período.
  const month = isTotal ? thisMonth : range ? range.to.slice(0, 7) : parseMonthParam(sp.mes);
  const until = lastDayOfMonth(thisMonth);
  const isExpense = type === "EXPENSE";
  const status = str(sp.status);
  // Na família: família toda ou um membro (o host escolhe qualquer um; os demais, só a si mesmos).
  const view = resolveMemberView(ctx, sp.membro);
  const byMember = view.memberId ? { memberId: view.memberId } : {};

  const filters = {
    categoryId: str(sp.categoria),
    source: str(sp.origem),
    q: str(sp.q)?.slice(0, 60),
    // Na aba "falta pagar", o status já é "pendente".
    status: pendingTab ? undefined : status === "paid" || status === "pending" ? status : undefined,
  } as const;
  // Mês escolhido, tudo até o fim do mês atual, ou o período de/até.
  const scope = range ? { range } : isTotal ? { until } : { month };
  const dates = range
    ? dayRange(range.from, range.to)
    : isTotal
      ? { start: new Date(Date.UTC(1970, 0, 1)), end: monthRange(thisMonth).end }
      : monthRange(month);
  const listQuery = {
    type,
    ...scope,
    ...filters,
    ...(pendingTab ? { status: "pending" as const } : {}),
    memberId: view.memberId ?? undefined,
  };

  const limits = await getPlanLimits();
  const [options, rows, summary, totals, prevTotals, breakdown, fixed] = await Promise.all([
    getFormOptions(ctx),
    listTransactions(ctx.spaceId, { ...listQuery, take: PAGE_SIZE * page, order: pendingTab ? "asc" : "desc" }),
    summarizeTransactions(ctx.spaceId, listQuery),
    isMonth ? getMonthTotals(ctx.spaceId, month, byMember) : getRangeTotals(ctx.spaceId, dates, byMember),
    isMonth ? getMonthTotals(ctx.spaceId, addMonths(month, -1), byMember) : Promise.resolve(null),
    getCategoryBreakdown(ctx.spaceId, dates, type, byMember),
    getFixedExpenses(ctx, month, limits, type, view.memberId),
  ]);

  const total = isExpense ? totals.expense : totals.income;
  const pending = isExpense ? totals.expensePending : totals.incomePending;
  const pendingCount = isExpense ? totals.expensePendingCount : totals.incomePendingCount;
  const count = isExpense ? totals.expenseCount : totals.incomeCount;
  const prev = prevTotals ? (isExpense ? prevTotals.expense : prevTotals.income) : null;
  const items = serializeTransactions(rows, ctx, limits);
  const filtered = Object.values(filters).some(Boolean);
  const today = todayISO();
  const overdue = pendingTab ? rows.filter((r) => r.date.toISOString().slice(0, 10) < today).length : 0;
  const hasMore = summary.count > rows.length;
  const rangeLabel = range
    ? range.from === range.to
      ? formatDate(range.from)
      : `${formatDate(range.from)} a ${formatDate(range.to)}`
    : "";
  const where = range
    ? range.from === range.to
      ? `em ${rangeLabel}`
      : `entre ${formatDate(range.from)} e ${formatDate(range.to)}`
    : isTotal
      ? `até ${monthLabel(thisMonth)}`
      : `em ${monthLabel(month)}`;
  const inScope = isTotal ? "no total" : range ? "no período" : "no mês";
  // "Personalizado" começa pelo mês que está na tela.
  const customFrom = range?.from ?? `${month}-01`;
  const customTo = range?.to ?? lastDayOfMonth(month);

  const noun = isExpense ? "despesa" : "receita";
  const toDo = isExpense ? "Falta pagar" : "Falta receber";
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

  const segment = (active: boolean) =>
    cn(
      "inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
      active ? "bg-primary-soft text-primary" : "text-muted hover:text-fg",
    );
  const tab = (active: boolean) =>
    cn(
      "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-3 text-[13px] font-medium transition-colors",
      active ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg",
    );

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
            <nav className="inline-flex rounded-xl border border-border bg-surface p-1" aria-label="Ver por mês, o total ou um período">
              <Link
                href={hrefWith(path, sp, { ver: null, mes: range ? month : str(sp.mes) ?? null, de: null, ate: null, pagina: null })}
                scroll={false}
                aria-current={isMonth ? "page" : undefined}
                className={segment(isMonth)}
              >
                Mês
              </Link>
              <Link
                href={hrefWith(path, sp, { ver: "total", mes: null, de: null, ate: null, pagina: null })}
                scroll={false}
                aria-current={isTotal ? "page" : undefined}
                className={segment(isTotal)}
              >
                Total
              </Link>
              <Link
                href={hrefWith(path, sp, { ver: "personalizado", mes: null, de: customFrom, ate: customTo, pagina: null })}
                scroll={false}
                aria-current={isCustom ? "page" : undefined}
                className={segment(isCustom)}
              >
                Personalizado
              </Link>
            </nav>
            {isMonth ? <MonthSwitcher month={month} /> : null}
            <TransactionDialog type={type} options={options} trigger={newButton} />
          </>
        }
      />

      {range ? (
        <div className="-mt-2 mb-6">
          <DateRangeForm
            action={path}
            from={range.from}
            to={range.to}
            hidden={{
              ver: "personalizado",
              membro: str(sp.membro),
              aba: str(sp.aba),
              categoria: str(sp.categoria),
              origem: str(sp.origem),
              status: str(sp.status),
              q: str(sp.q),
            }}
            submitLabel="Ver período"
            label="Período personalizado"
          />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {range ? (
          <StatCard
            label="Total no período"
            value={formatBRL(total)}
            icon={isExpense ? <ArrowDownCircle /> : <ArrowUpCircle />}
            accent={isExpense ? "expense" : "income"}
            hint={rangeLabel}
          />
        ) : isTotal ? (
          <StatCard
            label="Total geral"
            value={formatBRL(total)}
            icon={isExpense ? <ArrowDownCircle /> : <ArrowUpCircle />}
            accent={isExpense ? "expense" : "income"}
            hint={`Todos os lançamentos até ${monthLabel(thisMonth)}`}
          />
        ) : (
          <StatCard
            label={`Total em ${monthLabel(month).split(" ")[0]}`}
            value={formatBRL(total)}
            icon={isExpense ? <ArrowDownCircle /> : <ArrowUpCircle />}
            accent={isExpense ? "expense" : "income"}
            delta={pctChange(total, prev ?? 0)}
            upIsGood={!isExpense}
          />
        )}
        <StatCard
          label={isExpense ? "Pago" : "Recebido"}
          value={formatBRL(total - pending)}
          icon={<CheckCircle2 />}
          hint={`${count} ${count === 1 ? "lançamento" : "lançamentos"} ${inScope}`}
        />
        <StatCard
          label={isExpense ? "A pagar" : "A receber"}
          value={formatBRL(pending)}
          icon={<CircleDashed />}
          hint={
            pending > 0
              ? `${pendingCount} ${pendingCount === 1 ? "pendente" : "pendentes"} ${isTotal ? `até ${monthLabel(thisMonth)}` : range ? "no período" : "neste mês"}`
              : "Nada pendente"
          }
        />
      </div>

      <FixedExpenses data={fixed} options={options} type={type} premium={ctx.premium} monthName={isMonth ? undefined : monthLabel(month)} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <nav className="flex gap-1 border-b border-border px-3" aria-label="Lançamentos ou o que falta">
            <Link href={hrefWith(path, sp, { aba: null, pagina: null })} scroll={false} aria-current={!pendingTab ? "page" : undefined} className={tab(!pendingTab)}>
              Lançamentos
            </Link>
            <Link
              href={hrefWith(path, sp, { aba: "pendentes", status: null, pagina: null })}
              scroll={false}
              aria-current={pendingTab ? "page" : undefined}
              className={tab(pendingTab)}
            >
              {toDo}
              {pendingCount > 0 ? (
                <span className="tabular rounded-full bg-warning-soft px-1.5 py-0.5 text-[11px] font-semibold leading-none text-warning">{pendingCount}</span>
              ) : null}
            </Link>
          </nav>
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
              ...(pendingTab
                ? []
                : [
                    {
                      name: "status",
                      label: "Status",
                      options: [
                        { value: "paid", label: isExpense ? "Pagas" : "Recebidas" },
                        { value: "pending", label: isExpense ? "A pagar" : "A receber" },
                      ],
                    },
                  ]),
            ]}
          />
          {pendingTab && items.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border bg-warning-soft/50 px-5 py-2.5 text-[13px]">
              <span className="text-muted">
                {summary.count} {summary.count === 1 ? noun : `${noun}s`} {isExpense ? "a pagar" : "a receber"} {where}
                {overdue > 0 ? (
                  <span className="font-medium text-danger">
                    {" "}
                    · {overdue} {overdue === 1 ? (isExpense ? "vencida" : "atrasada") : isExpense ? "vencidas" : "atrasadas"}
                  </span>
                ) : null}
              </span>
              <span className="tabular font-semibold">{formatBRL(summary.sumCents)}</span>
            </div>
          ) : filtered && items.length > 0 ? (
            <div className="flex items-center justify-between border-b border-border px-5 py-2.5 text-[13px]">
              <span className="text-muted">
                {summary.count} {summary.count === 1 ? "resultado" : "resultados"}
              </span>
              <span className="tabular font-medium">{formatBRL(summary.sumCents)}</span>
            </div>
          ) : null}
          {items.length > 0 ? (
            <>
              <TransactionList items={items} options={options} showMember={ctx.isFamily && !view.memberId} />
              {hasMore ? (
                <div className="flex flex-col items-center gap-2 border-t border-border px-5 py-4 text-[13px] text-muted">
                  <span>
                    Mostrando {rows.length} de {summary.count}
                  </span>
                  <Link href={hrefWith(path, sp, { pagina: String(page + 1) })} scroll={false} className="font-medium text-primary hover:underline">
                    Mostrar mais
                  </Link>
                </div>
              ) : null}
            </>
          ) : pendingTab && !filtered ? (
            <EmptyState
              icon={<PartyPopper />}
              title={isExpense ? "Nada a pagar" : "Nada a receber"}
              description={`Todas as ${noun}s ${where} já foram ${isExpense ? "pagas" : "recebidas"}.`}
            />
          ) : (
            <EmptyState
              icon={<ReceiptText />}
              title={
                filtered
                  ? "Nada encontrado"
                  : `Nenhuma ${noun}${view.member ? ` de ${view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]}` : ""} ${isTotal ? "registrada ainda" : where}`
              }
              description={
                filtered
                  ? "Tente ajustar ou limpar os filtros."
                  : isExpense
                    ? "Registre seus gastos para acompanhar o orçamento e entender seus hábitos."
                    : range
                      ? "Registre salários, rendimentos e outras entradas."
                      : "Registre salários, rendimentos e outras entradas do mês."
              }
              action={filtered ? null : <TransactionDialog type={type} options={options} trigger={newButton} />}
            />
          )}
        </Card>

        <Card>
          <CardHeader title="Por categoria" description={isTotal ? `Distribuição de tudo ${where}` : `Distribuição ${where}`} />
          {breakdown.length === 0 ? (
            <p className="px-5 pb-6 pt-4 text-sm text-muted">
              {isTotal ? "Sem lançamentos ainda." : range ? "Sem lançamentos no período." : "Sem lançamentos no mês."}
            </p>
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
