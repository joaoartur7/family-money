"use client";

import { useState, useTransition } from "react";
import { ArrowLeftRight, CheckCircle2, CircleDashed, CreditCard, HandCoins, Loader2, Pencil, Repeat, Trash2, XCircle } from "lucide-react";
import { cancelRecurrenceAction, deleteTransactionAction, togglePaidAction } from "@/actions/transactions";
import { CategoryIcon } from "@/components/category-icon";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Avatar, Badge } from "@/components/ui/misc";
import { RowMenu } from "@/components/ui/row-menu";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { PayPartForm } from "@/components/transactions/pay-part-form";
import { formatBRL } from "@/lib/money";
import { formatLongDay, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { FormOptions } from "@/lib/options";
import type { TxItem } from "@/lib/serialize";

function groupByDate(items: TxItem[]) {
  const groups: { date: string; items: TxItem[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) last.items.push(item);
    else groups.push({ date: item.date, items: [item] });
  }
  return groups;
}

function dayLabel(iso: string) {
  const today = todayISO();
  const d = new Date(today + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  const yesterday = d.toISOString().slice(0, 10);
  if (iso === today) return "Hoje";
  if (iso === yesterday) return "Ontem";
  const label = formatLongDay(iso) + (iso.slice(0, 4) === today.slice(0, 4) ? "" : ` de ${iso.slice(0, 4)}`);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function TransactionList({
  items,
  options,
  showMember,
  compact = false,
  groupDates = true,
}: {
  items: TxItem[];
  options: FormOptions;
  showMember?: boolean;
  compact?: boolean;
  groupDates?: boolean;
}) {
  const [editing, setEditing] = useState<TxItem | null>(null);
  const [deleting, setDeleting] = useState<{ item: TxItem; scope: "one" | "group" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [canceling, setCanceling] = useState<TxItem | null>(null);
  const [payingPart, setPayingPart] = useState<TxItem | null>(null);

  function confirmCancel() {
    const id = canceling?.recurrence?.id;
    if (!id) return;
    setError(null);
    startTransition(async () => {
      const res = await cancelRecurrenceAction(id);
      if (res && !res.ok) return setError(res.error ?? "Erro ao cancelar.");
      setCanceling(null);
    });
  }

  function togglePaid(item: TxItem) {
    setBusyId(item.id);
    startTransition(async () => {
      await togglePaidAction(item.id);
      setBusyId(null);
    });
  }

  function confirmDelete() {
    if (!deleting) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteTransactionAction(deleting.item.id, deleting.scope);
      if (res && !res.ok) return setError(res.error ?? "Erro ao excluir.");
      setDeleting(null);
    });
  }

  const groups = groupDates ? groupByDate(items) : [{ date: "", items }];
  const today = todayISO();

  return (
    <>
      <div className="divide-y divide-border">
        {groups.map((group) => (
          <div key={group.date || "all"}>
            {groupDates ? (
              <div className="bg-surface-2/60 px-5 py-2 text-[12px] font-medium text-muted">{dayLabel(group.date)}</div>
            ) : null}
            <ul className="divide-y divide-border">
              {group.items.map((item) => {
                const isTransfer = item.type === "TRANSFER";
                const isIncome = item.type === "INCOME";
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "group flex items-center gap-3 px-5 transition-colors hover:bg-surface-2/50",
                      compact ? "py-2.5" : "py-3",
                      item.canEdit && !isTransfer && "cursor-pointer",
                    )}
                    onClick={() => item.canEdit && !isTransfer && setEditing(item)}
                  >
                    {isTransfer ? (
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
                        <ArrowLeftRight className="size-4" />
                      </span>
                    ) : (
                      <CategoryIcon icon={item.category?.icon} color={item.category?.color} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium text-fg">{item.description}</span>
                        {item.recurrence?.active && item.recurrence.kind !== "FINANCING" ? (
                          <Badge tone="primary">
                            <Repeat />
                            {item.recurrence.kind === "SUBSCRIPTION" ? "Assinatura" : "Fixo"}
                          </Badge>
                        ) : null}
                        {item.isPart ? <Badge>Parcial</Badge> : null}
                        {item.installmentTotal ? (
                          <Badge className="tabular">
                            {item.source?.kind === "account" && !item.recurrence ? "Pix " : ""}
                            {item.installmentNumber}/{item.installmentTotal}
                          </Badge>
                        ) : null}
                        {!item.paid && !isTransfer && item.date < today ? (
                          <Badge tone="danger">
                            <CircleDashed />
                            {isIncome ? "Atrasada" : "Vencida"}
                          </Badge>
                        ) : !item.paid ? (
                          <Badge tone="warning">
                            <CircleDashed />
                            {isTransfer ? "Agendada" : isIncome ? "A receber" : "A pagar"}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
                        {isTransfer ? (
                          <span className="truncate">
                            {item.source?.name} → {item.toAccount?.name}
                          </span>
                        ) : (
                          <>
                            <span className="max-w-[55%] shrink-0 truncate">{item.category?.name ?? "Sem categoria"}</span>
                            {item.source ? (
                              <>
                                <span aria-hidden>·</span>
                                <span className="inline-flex min-w-0 items-center gap-1">
                                  {item.source.kind === "card" ? <CreditCard className="size-3 shrink-0" /> : null}
                                  <span className="truncate">{item.source.name}</span>
                                </span>
                              </>
                            ) : null}
                            {compact ? (
                              <>
                                <span aria-hidden>·</span>
                                <span className="shrink-0">{item.date.split("-").reverse().slice(0, 2).join("/")}</span>
                              </>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                    {showMember && item.member ? (
                      // No celular o avatar some para sobrar espaço para a descrição.
                      <span className="hidden shrink-0 sm:inline-flex">
                        <Avatar name={item.member.name} color={item.member.color} size="sm" className="ring-0" />
                      </span>
                    ) : null}
                    <div className="shrink-0 text-right">
                      <div
                        className={cn(
                          "tabular text-[14px] font-semibold",
                          isTransfer ? "text-muted" : isIncome ? "text-income" : "text-fg",
                          !item.paid && "opacity-70",
                        )}
                      >
                        {isTransfer ? "" : isIncome ? "+ " : "− "}
                        {formatBRL(item.amountCents)}
                      </div>
                      {item.partsPaidCents > 0 ? (
                        <div className="tabular text-[11px] text-muted">
                          {formatBRL(item.partsPaidCents)} já {isIncome ? "recebido" : "pago"}
                        </div>
                      ) : null}
                    </div>
                    <div className="-mr-2 shrink-0">
                      {busyId === item.id ? (
                        <span className="inline-flex size-8 items-center justify-center">
                          <Loader2 className="size-4 animate-spin text-muted" />
                        </span>
                      ) : (
                        <RowMenu
                          items={[
                            {
                              label: "Editar",
                              icon: <Pencil />,
                              onSelect: () => setEditing(item),
                              hidden: !item.canEdit || isTransfer,
                            },
                            {
                              label: item.paid ? (isIncome ? "Marcar como a receber" : "Marcar como a pagar") : isIncome ? "Marcar como recebido" : "Marcar como pago",
                              icon: item.paid ? <CircleDashed /> : <CheckCircle2 />,
                              onSelect: () => togglePaid(item),
                              hidden: isTransfer || item.source?.kind === "card" || item.locked,
                            },
                            {
                              label: isIncome ? "Receber uma parte" : "Pagar uma parte",
                              icon: <HandCoins />,
                              onSelect: () => setPayingPart(item),
                              hidden: isTransfer || item.paid || item.source?.kind === "card" || item.locked || item.amountCents < 2,
                            },
                            {
                              label:
                                item.recurrence?.kind === "SUBSCRIPTION"
                                  ? "Cancelar assinatura"
                                  : item.recurrence?.kind === "FINANCING"
                                    ? "Encerrar financiamento"
                                    : isIncome
                                      ? "Encerrar receita fixa"
                                      : "Encerrar gasto fixo",
                              icon: <XCircle />,
                              onSelect: () => setCanceling(item),
                              hidden: !item.canEdit || !item.recurrence?.active,
                            },
                            {
                              label: item.installmentGroupId ? "Excluir esta parcela" : item.recurrence ? "Excluir esta cobrança" : "Excluir",
                              icon: <Trash2 />,
                              danger: true,
                              onSelect: () => setDeleting({ item, scope: "one" }),
                              hidden: !item.canEdit,
                            },
                            {
                              label: "Excluir todas as parcelas",
                              icon: <Trash2 />,
                              danger: true,
                              onSelect: () => setDeleting({ item, scope: "group" }),
                              hidden: !item.canEdit || !item.installmentGroupId,
                            },
                          ]}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.type === "INCOME" ? "Editar receita" : "Editar despesa"}
      >
        {editing?.initial ? (
          <TransactionForm
            type={editing.initial.type}
            options={options}
            initial={editing.initial}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={!!payingPart}
        onClose={() => setPayingPart(null)}
        title={payingPart?.type === "INCOME" ? "Receber uma parte" : "Pagar uma parte"}
        size="sm"
      >
        {payingPart ? (
          <PayPartForm
            key={payingPart.id}
            id={payingPart.id}
            income={payingPart.type === "INCOME"}
            description={payingPart.description}
            remainingCents={payingPart.amountCents}
            onDone={() => setPayingPart(null)}
          />
        ) : null}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Excluir lançamento" size="sm">
        {deleting ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              {deleting.scope === "group" ? (
                <>
                  Todas as {deleting.item.installmentTotal} parcelas de <strong className="text-fg">{deleting.item.description}</strong> serão excluídas.
                </>
              ) : (
                <>
                  <strong className="text-fg">{deleting.item.description}</strong> ({formatBRL(deleting.item.amountCents)}) será excluído.
                </>
              )}{" "}
              {deleting.item.isPart && deleting.item.partOfPending
                ? `O valor volta para o lançamento original, que fica ${deleting.item.type === "INCOME" ? "a receber" : "a pagar"}.`
                : "Essa ação não pode ser desfeita."}
              {deleting.item.recurrence?.active
                ? deleting.item.recurrence.kind === "SUBSCRIPTION"
                  ? " As próximas cobranças da assinatura continuam; para pará-las, use “Cancelar assinatura”."
                  : ` Os próximos meses continuam aparecendo; para pará-los, encerre ${deleting.item.type === "INCOME" ? "a receita fixa" : "o gasto fixo"}.`
                : ""}
            </p>
            <FormError>{error}</FormError>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleting(null)} disabled={pending}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={confirmDelete} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : null}
                Excluir
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={!!canceling}
        onClose={() => setCanceling(null)}
        title={
          canceling?.recurrence?.kind === "SUBSCRIPTION"
            ? "Cancelar assinatura"
            : canceling?.type === "INCOME"
              ? "Encerrar receita fixa"
              : "Encerrar gasto fixo"
        }
        size="sm"
      >
        {canceling ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Os próximos meses de <strong className="text-fg">{canceling.description}</strong> não serão mais lançados. O que já
              foi lançado continua no histórico.
            </p>
            <FormError>{error}</FormError>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCanceling(null)} disabled={pending}>
                Voltar
              </Button>
              <Button variant="danger" onClick={confirmCancel} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : null}
                {canceling.recurrence?.kind === "SUBSCRIPTION" ? "Cancelar assinatura" : "Encerrar"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
