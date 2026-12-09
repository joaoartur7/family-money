import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, ReceiptText, Repeat, Wallet } from "lucide-react";
import { canModify, getContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCardsSummary, transactionInclude } from "@/lib/finance";
import { getFormOptions } from "@/lib/options";
import { getPlanLimits, isLocked, lockedMessage } from "@/lib/limits";
import { serializeTransactions } from "@/lib/serialize";
import { formatBRL } from "@/lib/money";
import { formatDate, isValidMonth, monthLabel } from "@/lib/dates";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { MonthSwitcher } from "@/components/ui/month-switcher";
import { CreditCardVisual } from "@/components/cards/credit-card-visual";
import { InvoiceStatusBadge } from "@/components/cards/invoice-status";
import { PayInvoiceDialog } from "@/components/cards/card-forms";
import { CancelRecurrenceButton, CardActions, DeletePaymentButton } from "@/components/cards/card-actions";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { TransactionList } from "@/components/transactions/transaction-list";
import { LockedBadge, UpgradeNotice } from "@/components/billing/plan-limits";

export const metadata: Metadata = { title: "Fatura do cartão" };

export default async function CardDetailPage({ params, searchParams }: PageProps<"/cartoes/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await getContext();
  const [cards, options, limits] = await Promise.all([getCardsSummary(ctx.spaceId), getFormOptions(ctx), getPlanLimits()]);
  const card = cards.find((c) => c.id === id);
  if (!card) notFound();
  const locked = isLocked(limits, "cards", card.id);

  const requested = Array.isArray(sp.fatura) ? sp.fatura[0] : sp.fatura;
  const month = isValidMonth(requested) ? requested : (card.due?.month ?? card.current.month);
  const invoice = card.invoiceFor(month);

  const [purchases, payments, subscriptions] = await Promise.all([
    db.transaction.findMany({
      where: { spaceId: ctx.spaceId, cardId: card.id, invoiceMonth: month, type: "EXPENSE" },
      include: transactionInclude,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    db.invoicePayment.findMany({
      where: { spaceId: ctx.spaceId, cardId: card.id, month },
      include: { account: { select: { name: true } } },
      orderBy: { date: "desc" },
    }),
    db.recurrence.findMany({
      where: { spaceId: ctx.spaceId, cardId: card.id, active: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const accounts = options.accounts.map((a) => ({ id: a.id, name: a.name }));
  const members = options.members.map((m) => ({ id: m.id, name: m.name }));

  return (
    <>
      <Link href="/cartoes" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Cartões
      </Link>
      <PageHeader
        title={card.name}
        description={`Fatura de ${monthLabel(month)}`}
        actions={
          <>
            <MonthSwitcher month={month} param="fatura" />
            {locked ? (
              <LockedBadge label="Bloqueado" />
            ) : (
              <TransactionDialog
                type="EXPENSE"
                options={options}
                defaultSource={`card:${card.id}`}
                trigger={
                  <Button>
                    <Plus />
                    Nova compra
                  </Button>
                }
              />
            )}
            {canModify(ctx, card.createdById) ? (
              <CardActions
                card={{
                  id: card.id,
                  name: card.name,
                  brand: card.brand,
                  limitCents: card.limitCents,
                  closingDay: card.closingDay,
                  dueDay: card.dueDay,
                  color: card.color,
                  paymentAccountId: card.paymentAccountId,
                  holderId: card.holderId,
                }}
                accounts={accounts}
                members={members}
                isFamily={ctx.isFamily}
                redirectOnDelete="/cartoes"
                locked={locked}
              />
            ) : null}
          </>
        }
      />

      {locked ? <UpgradeNotice className="mb-6">{lockedMessage("cards")}</UpgradeNotice> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-6">
          <CreditCardVisual name={card.name} brand={card.brand} color={card.color} holder={card.holder?.name} />
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-muted">Total da fatura</span>
              <InvoiceStatusBadge status={invoice.status} />
            </div>
            <p className="tabular mt-2 text-[28px] font-semibold tracking-tight">{formatBRL(invoice.totalCents)}</p>
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-muted">Fechamento</dt>
                <dd className="font-medium">{formatDate(invoice.closingISO)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Vencimento</dt>
                <dd className="font-medium">{formatDate(invoice.dueISO)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Pago</dt>
                <dd className="tabular font-medium">{formatBRL(invoice.paidCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <dt className="text-muted">Em aberto</dt>
                <dd className="tabular font-semibold">{formatBRL(invoice.remainingCents)}</dd>
              </div>
            </dl>
            {invoice.remainingCents > 0 && !locked ? (
              <PayInvoiceDialog
                trigger={
                  <Button className="mt-5 w-full">
                    <Wallet />
                    Pagar fatura
                  </Button>
                }
                cardId={card.id}
                month={month}
                remainingCents={invoice.remainingCents}
                accounts={accounts}
                defaultAccountId={card.paymentAccountId}
              />
            ) : null}
          </Card>

          <Card>
            <CardHeader title="Limite" />
            <dl className="space-y-2 p-5 pt-3 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-muted">Limite total</dt>
                <dd className="tabular font-medium">{formatBRL(card.limitCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Utilizado</dt>
                <dd className="tabular font-medium">{formatBRL(card.usedCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Disponível</dt>
                <dd className="tabular font-semibold text-income">{formatBRL(card.availableCents)}</dd>
              </div>
            </dl>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader title="Compras da fatura" description={`${purchases.length} lançamento(s)`} />
            <div className="mt-4">
              {purchases.length ? (
                <TransactionList items={serializeTransactions(purchases, ctx, limits)} options={options} showMember={ctx.isFamily} />
              ) : (
                <EmptyState icon={<ReceiptText />} title="Nenhuma compra nesta fatura" description="Compras feitas no cartão aparecem aqui." />
              )}
            </div>
          </Card>

          {subscriptions.length ? (
            <Card className="overflow-hidden">
              <CardHeader
                title="Assinaturas e gastos fixos neste cartão"
                description={`${formatBRL(subscriptions.reduce((s, r) => s + r.amountCents, 0))} por mês`}
              />
              <ul className="mt-3 divide-y divide-border">
                {subscriptions.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Repeat className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.description}</p>
                      <p className="text-[12px] text-muted">Todo dia {r.startDate.getUTCDate()} · desde {formatDate(r.startDate)}</p>
                    </div>
                    <span className="tabular text-sm font-semibold">{formatBRL(r.amountCents)}</span>
                    {canModify(ctx, r.createdById) ? <CancelRecurrenceButton id={r.id} name={r.description} /> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {payments.length ? (
            <Card className="overflow-hidden">
              <CardHeader title="Pagamentos" />
              <ul className="mt-3 divide-y divide-border">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-success-soft text-success">
                      <Wallet className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">Pagamento via {p.account.name}</p>
                      <p className="text-[12px] text-muted">{formatDate(p.date)}</p>
                    </div>
                    <span className="tabular text-sm font-semibold">{formatBRL(p.amountCents)}</span>
                    {canModify(ctx, p.createdById) && !locked ? <DeletePaymentButton id={p.id} /> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
