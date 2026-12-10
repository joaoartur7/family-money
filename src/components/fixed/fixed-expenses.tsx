"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  CreditCard,
  HandCoins,
  House,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cancelRecurrenceAction, togglePaidAction } from "@/actions/transactions";
import { Card, CardHeader } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/misc";
import { RowMenu } from "@/components/ui/row-menu";
import { CategoryIcon } from "@/components/category-icon";
import { FixedExpenseForm } from "@/components/fixed/fixed-expense-form";
import { PayPartForm } from "@/components/transactions/pay-part-form";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { FormOptions } from "@/lib/options";
import type { FixedExpenses, FixedItem, FixedStatus } from "@/lib/fixed-expenses";

const STATUS: Record<FixedStatus, { label: string; tone: "success" | "warning" | "danger" | "primary" | "neutral"; icon: React.ReactNode }> = {
  paid: { label: "Pago", tone: "success", icon: <CheckCircle2 /> },
  card: { label: "Na fatura", tone: "primary", icon: <CreditCard /> },
  pending: { label: "Falta pagar", tone: "warning", icon: <CircleDashed /> },
  late: { label: "Atrasado", tone: "danger", icon: <AlertCircle /> },
  planned: { label: "Previsto", tone: "neutral", icon: <CalendarClock /> },
  none: { label: "Não lançado", tone: "neutral", icon: <CircleDashed /> },
};

const dayMonth = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

const KIND_NAME = { SUBSCRIPTION: "assinatura", BILL: "gasto fixo", FINANCING: "financiamento" } as const;
const kindName = (item: FixedItem) => (item.initial.type === "INCOME" ? "receita fixa" : KIND_NAME[item.kind]);

/** Nas receitas, "pago" vira "recebido" e "falta pagar" vira "a receber". */
function statusFor(status: FixedStatus, income: boolean) {
  const s = STATUS[status];
  if (!income) return s;
  if (status === "paid") return { ...s, label: "Recebido" };
  if (status === "pending") return { ...s, label: "A receber" };
  return s;
}

export function FixedExpenses({
  data,
  options,
  type = "EXPENSE",
  premium = true,
  monthName,
}: {
  data: FixedExpenses;
  options: FormOptions;
  type?: "INCOME" | "EXPENSE";
  /** No plano Grátis o quadro aparece só como convite para o Premium. */
  premium?: boolean;
  /** Nome do mês mostrado ("dezembro de 2026"), quando a página não está na visão por mês. */
  monthName?: string;
}) {
  if (!premium) {
    return <FixedUpsell income={type === "INCOME"} paused={data.items.filter((i) => i.kind !== "SUBSCRIPTION").length} />;
  }
  return <FixedExpensesList data={data} options={options} type={type} monthName={monthName} />;
}

function FixedExpensesList({
  data,
  options,
  type,
  monthName,
}: {
  data: FixedExpenses;
  options: FormOptions;
  type: "INCOME" | "EXPENSE";
  monthName?: string;
}) {
  const income = type === "INCOME";
  const [creating, setCreating] = useState<null | "choose" | "BILL" | "FINANCING">(null);
  const [editing, setEditing] = useState<FixedItem | null>(null);
  const [ending, setEnding] = useState<FixedItem | null>(null);
  const [payingPart, setPayingPart] = useState<FixedItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { items, summary } = data;

  function togglePaid(item: FixedItem) {
    if (!item.txId) return;
    setBusyId(item.id);
    startTransition(async () => {
      await togglePaidAction(item.txId!);
      setBusyId(null);
    });
  }

  function confirmEnd() {
    if (!ending) return;
    setError(null);
    startTransition(async () => {
      const res = await cancelRecurrenceAction(ending.id);
      if (res && !res.ok) return setError(res.error ?? "Erro ao encerrar.");
      setEnding(null);
    });
  }

  const newButton = (
    <Button size="sm" variant="secondary" onClick={() => setCreating(income ? "BILL" : "choose")}>
      <Plus />
      {income ? "Nova receita fixa" : "Novo gasto fixo"}
    </Button>
  );

  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader
        title={income ? "Receitas fixas" : "Gastos fixos"}
        description={
          items.length ? (
            <>
              {formatBRL(summary.totalCents)} {monthName ? `em ${monthName}` : "no mês"} ·{" "}
              {summary.pendingCents > 0 ? (
                <span className={cn(summary.lateCount > 0 ? "text-danger" : "text-warning", "font-medium")}>
                  falta {income ? "receber" : "pagar"} {formatBRL(summary.pendingCents)}
                </span>
              ) : (
                <span className="font-medium text-success">{income ? "tudo recebido" : "tudo pago"}</span>
              )}
            </>
          ) : income ? (
            "Entradas que se repetem todo mês."
          ) : (
            "Contas que se repetem todo mês e financiamentos."
          )
        }
        action={newButton}
      />

      {items.length === 0 ? (
        <p className="px-5 pb-5 pt-3 text-[13px] text-muted">
          {income
            ? "Cadastre salário, aluguel que você recebe, pensão e outras entradas que se repetem. Todo mês elas aparecem aqui e em Receitas, e você vê na hora o que já recebeu e o que falta receber."
            : "Cadastre água, luz, internet, aluguel e financiamentos (casa, carro). Todo mês eles aparecem aqui e em Despesas, e você vê na hora o que já pagou e o que falta pagar."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border border-t border-border">
          {items.map((item) => {
            const status = statusFor(item.status, income);
            const canPay = item.canEdit && !!item.txId && item.source?.kind === "acc";
            const showPay = canPay && item.status !== "paid";
            const f = item.financing;
            return (
              <li key={item.id} className="flex items-start gap-3 px-5 py-3">
                <CategoryIcon icon={item.category?.icon} color={item.category?.color} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[14px] font-medium leading-snug text-fg">{item.description}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                    <Badge tone={status.tone}>
                      {status.icon}
                      {status.label}
                    </Badge>
                    <span>
                      {f ? <>Parcela {f.number} de {f.total} · </> : null}
                      {item.status === "card" ? "cobrado em" : income ? "entra em" : "vence em"} {dayMonth(item.date)}
                      {item.source ? (
                        <>
                          {" "}· {item.source.kind === "card" ? "Cartão " : ""}
                          {item.source.name}
                        </>
                      ) : null}
                    </span>
                  </div>
                  {f ? (
                    <div className="mt-2 max-w-md">
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.round((f.paidCount / Math.max(1, f.total)) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[12px] text-muted">
                        {f.remainingCount === 0 ? (
                          <span className="font-medium text-success">Quitado! Todas as {f.total} parcelas pagas.</span>
                        ) : (
                          <>
                            <span className="tabular">
                              {f.paidCount} de {f.total}
                            </span>{" "}
                            pagas · já pagou <span className="tabular font-medium text-fg">{formatBRL(f.paidCents)}</span> · faltam{" "}
                            {f.remainingCount} (≈ <span className="tabular">{formatBRL(f.remainingCents)}</span>)
                          </>
                        )}
                      </p>
                    </div>
                  ) : null}
                  {showPay ? (
                    <div className="mt-2 sm:hidden">
                      <PayButton busy={busyId === item.id} onClick={() => togglePaid(item)} label={income ? "Recebi" : "Paguei"} />
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="tabular text-[14px] font-semibold text-fg">{formatBRL(item.amountCents)}</span>
                  {item.partialPaidCents > 0 && item.status !== "paid" ? (
                    <span className="tabular -mt-1 text-right text-[11px] leading-tight text-muted">
                      {formatBRL(item.partialPaidCents)} já {income ? "recebido" : "pago"}
                      <br />
                      falta {formatBRL(item.amountCents - item.partialPaidCents)}
                    </span>
                  ) : null}
                  {showPay ? (
                    <div className="hidden sm:block">
                      <PayButton busy={busyId === item.id} onClick={() => togglePaid(item)} label={income ? "Recebi" : "Paguei"} />
                    </div>
                  ) : null}
                </div>
                <div className="-mr-2 shrink-0">
                  <RowMenu
                    items={[
                      { label: "Editar", icon: <Pencil />, onSelect: () => setEditing(item), hidden: !item.canEdit },
                      {
                        label: income ? "Receber uma parte" : "Pagar uma parte",
                        icon: <HandCoins />,
                        onSelect: () => setPayingPart(item),
                        hidden: !showPay || item.amountCents - item.partialPaidCents < 2,
                      },
                      {
                        label: income ? "Desmarcar recebimento" : "Desmarcar pagamento",
                        icon: <CircleDashed />,
                        onSelect: () => togglePaid(item),
                        hidden: !canPay || item.status !== "paid",
                      },
                      {
                        label: item.kind === "SUBSCRIPTION" ? "Cancelar assinatura" : `Encerrar ${kindName(item)}`,
                        icon: <XCircle />,
                        danger: true,
                        onSelect: () => setEnding(item),
                        hidden: !item.canEdit,
                      },
                    ]}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!payingPart}
        onClose={() => setPayingPart(null)}
        title={income ? "Receber uma parte" : "Pagar uma parte"}
        size="sm"
      >
        {payingPart?.txId ? (
          <PayPartForm
            key={payingPart.txId}
            id={payingPart.txId}
            income={income}
            description={payingPart.description}
            remainingCents={payingPart.amountCents - payingPart.partialPaidCents}
            onDone={() => setPayingPart(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={!!creating}
        onClose={() => setCreating(null)}
        title={
          income ? "Nova receita fixa" : creating === "FINANCING" ? "Novo financiamento" : creating === "BILL" ? "Nova conta do mês" : "Novo gasto fixo"
        }
      >
        {creating === "choose" ? (
          <div className="grid gap-2.5">
            <KindOption
              icon={<ReceiptText />}
              title="Conta do mês"
              description="Água, luz, internet, aluguel, condomínio, escola... Um valor que se repete todo mês."
              onClick={() => setCreating("BILL")}
            />
            <KindOption
              icon={<House />}
              title="Financiamento"
              description="Casa, apartamento, carro, moto... Com valor total, parcelas e quanto você já pagou."
              onClick={() => setCreating("FINANCING")}
            />
          </div>
        ) : creating ? (
          <FixedExpenseForm
            kind={creating}
            type={type}
            options={options}
            onDone={() => setCreating(null)}
            onBack={income ? undefined : () => setCreating("choose")}
          />
        ) : null}
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `Editar ${kindName(editing)}` : ""}>
        {editing ? (
          <FixedExpenseForm
            kind={editing.kind}
            type={type}
            options={options}
            initial={editing.initial}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={!!ending}
        onClose={() => setEnding(null)}
        title={ending?.kind === "SUBSCRIPTION" ? "Cancelar assinatura" : `Encerrar ${ending ? kindName(ending) : ""}`}
        size="sm"
      >
        {ending ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              <strong className="text-fg">{ending.description}</strong> não vai mais aparecer nos próximos meses. O que já foi
              lançado continua no histórico.
            </p>
            <FormError>{error}</FormError>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEnding(null)} disabled={pending}>
                Voltar
              </Button>
              <Button variant="danger" onClick={confirmEnd} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : null}
                {ending.kind === "SUBSCRIPTION" ? "Cancelar assinatura" : "Encerrar"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </Card>
  );
}

/** Exemplos do quadro mostrados no plano Grátis (só ilustração). */
const EXAMPLES = {
  EXPENSE: [
    { name: "Água", icon: "zap", color: "#64748b", status: "pending" as const, line: "vence em 10/12", amount: "R$ 120,00" },
    { name: "Aluguel", icon: "house", color: "#257de0", status: "paid" as const, line: "vence em 05/12", amount: "R$ 1.500,00" },
    {
      name: "Financiamento do carro",
      icon: "car",
      color: "#00b894",
      status: "pending" as const,
      line: "Parcela 13 de 48 · vence em 20/12",
      amount: "R$ 1.500,00",
      progress: 27,
    },
  ],
  INCOME: [
    { name: "Salário", icon: "briefcase", color: "#0d9488", status: "paid" as const, line: "entra em 05/12", amount: "R$ 4.500,00" },
    { name: "Aluguel recebido", icon: "coins", color: "#64748b", status: "pending" as const, line: "entra em 25/12", amount: "R$ 1.200,00" },
  ],
};

function FixedUpsell({ income, paused }: { income: boolean; paused: number }) {
  const examples = EXAMPLES[income ? "INCOME" : "EXPENSE"];
  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            {income ? "Receitas fixas" : "Gastos fixos"}
            <Badge tone="primary">
              <Sparkles />
              Premium
            </Badge>
          </span>
        }
        description={income ? "Entradas que se repetem todo mês." : "Contas que se repetem todo mês e financiamentos."}
        action={
          <ButtonLink href="/plano" size="sm">
            <Sparkles />
            Ver o Premium
          </ButtonLink>
        }
      />
      <p className="px-5 pt-3 text-[13px] text-muted">
        <strong className="font-medium text-fg">Disponível só no plano Premium.</strong>{" "}
        {income
          ? "Cadastre salário, aluguel que você recebe, pensão e outras entradas: todo mês elas aparecem como “a receber” até você marcar que recebeu."
          : "Cadastre água, luz, internet, aluguel e financiamentos (casa, carro): todo mês eles aparecem como “falta pagar” até você marcar que pagou, e os financiamentos mostram quanto já foi pago e quanto falta."}
        {paused > 0 ? (
          <>
            {" "}
            <strong className="font-medium text-fg">
              Você tem {paused} {income ? (paused === 1 ? "receita fixa pausada" : "receitas fixas pausadas") : paused === 1 ? "gasto fixo pausado" : "gastos fixos pausados"}
            </strong>
            : {paused === 1 ? "volta" : "voltam"} a ser {paused === 1 ? "lançado" : "lançados"} quando você assinar.
          </>
        ) : null}
      </p>
      <div className="mt-4 border-t border-border" aria-hidden>
        <p className="bg-surface-2/60 px-5 py-2 text-[12px] font-medium text-muted">Exemplo de como fica</p>
        <ul className="pointer-events-none select-none divide-y divide-border opacity-60">
          {examples.map((e) => {
            const status = statusFor(e.status, income);
            return (
              <li key={e.name} className="flex items-start gap-3 px-5 py-3">
                <CategoryIcon icon={e.icon} color={e.color} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium leading-snug text-fg">{e.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                    <Badge tone={status.tone}>
                      {status.icon}
                      {status.label}
                    </Badge>
                    <span>{e.line}</span>
                  </div>
                  {"progress" in e ? (
                    <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${e.progress}%` }} />
                    </div>
                  ) : null}
                </div>
                <span className="tabular shrink-0 text-[14px] font-semibold text-fg">{e.amount}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

function PayButton({ busy, onClick, label }: { busy: boolean; onClick: () => void; label: string }) {
  return (
    <Button size="sm" variant="outline" className="h-7 px-2.5" disabled={busy} onClick={onClick}>
      {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
      {label}
    </Button>
  );
}

function KindOption({
  icon,
  title,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary-soft/40"
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary [&_svg]:size-5">
        {icon}
      </span>
      <span>
        <span className="block text-[14px] font-semibold text-fg">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted">{description}</span>
      </span>
    </button>
  );
}
