import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CreditCard, Plus, TriangleAlert } from "lucide-react";
import { canModify, getContext } from "@/lib/auth";
import { getCardsSummary } from "@/lib/finance";
import { getFormOptions } from "@/lib/options";
import { atLimit, getPlanLimits, isLocked, limitNotice } from "@/lib/limits";
import { formatBRL } from "@/lib/money";
import { formatDate, monthLabel } from "@/lib/dates";
import { percent } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { CreditCardVisual } from "@/components/cards/credit-card-visual";
import { CardActions } from "@/components/cards/card-actions";
import { CardDialog, PayInvoiceDialog } from "@/components/cards/card-forms";
import { InvoiceStatusBadge } from "@/components/cards/invoice-status";
import { LockedBadge, UpgradeButton, UpgradeNotice } from "@/components/billing/plan-limits";
import { resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

export const metadata: Metadata = { title: "Cartões" };

export default async function CardsPage({ searchParams }: PageProps<"/cartoes">) {
  const ctx = await getContext();
  const view = resolveMemberView(ctx, (await searchParams).membro);
  const [allCards, options, limits] = await Promise.all([getCardsSummary(ctx.spaceId), getFormOptions(ctx), getPlanLimits()]);
  // Visão de um membro: só os cartões de que ele é titular.
  const cards = view.memberId ? allCards.filter((c) => c.holderId === view.memberId) : allCards;
  const notice = limitNotice(limits, "cards", ctx.usableSpaceIds.length > 1);
  const accounts = options.accounts.map((a) => ({ id: a.id, name: a.name }));
  const members = options.members.map((m) => ({ id: m.id, name: m.name }));

  const totalLimit = cards.reduce((s, c) => s + c.limitCents, 0);
  const totalUsed = cards.reduce((s, c) => s + c.usedCents, 0);

  const newCard = atLimit(limits, "cards") ? (
    <UpgradeButton label="Novo cartão" />
  ) : (
    <CardDialog
      trigger={
        <Button>
          <Plus />
          Novo cartão
        </Button>
      }
      accounts={accounts}
      members={members}
      isFamily={ctx.isFamily}
    />
  );

  return (
    <>
      <PageHeader
        title="Cartões de crédito"
        description={
          view.member
            ? `Só os cartões de que ${view.member.id === ctx.user.id ? "você é" : `${view.member.name} é`} titular.`
            : "Faturas, limites e vencimentos sob controle."
        }
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            {newCard}
          </>
        }
      />

      {notice ? <UpgradeNotice className="mb-6">{notice}</UpgradeNotice> : null}

      {cards.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CreditCard />}
            title={view.member ? "Nenhum cartão neste filtro" : "Nenhum cartão cadastrado"}
            description={
              view.member
                ? `Nenhum cartão tem ${view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]} como titular. Para mudar, edite o cartão e escolha o titular.`
                : "Adicione seus cartões para acompanhar faturas, parcelas e o limite disponível."
            }
            action={newCard}
          />
        </Card>
      ) : (
        <>
          <Card className="mb-6 p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[13px] font-medium text-muted">Limite total utilizado</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight">
                  {formatBRL(totalUsed)} <span className="text-base font-normal text-muted">de {formatBRL(totalLimit)}</span>
                </p>
              </div>
              <p className="text-sm text-muted">
                Disponível: <strong className="tabular text-fg">{formatBRL(Math.max(0, totalLimit - totalUsed))}</strong>
              </p>
            </div>
            <Progress
              className="mt-4"
              value={percent(totalUsed, totalLimit)}
              tone={percent(totalUsed, totalLimit) > 90 ? "danger" : percent(totalUsed, totalLimit) > 70 ? "warning" : "primary"}
              label="Limite total utilizado"
            />
          </Card>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => {
              const usedPct = percent(card.usedCents, card.limitCents);
              const attention = card.due;
              const locked = isLocked(limits, "cards", card.id);
              return (
                <Card key={card.id} className="flex flex-col p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[13px] text-muted">
                      {locked ? <LockedBadge label="Bloqueado" /> : null}
                      Fecha dia {card.closingDay} · vence dia {card.dueDay}
                    </span>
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
                        locked={locked}
                      />
                    ) : null}
                  </div>
                  <Link href={`/cartoes/${card.id}`} className="block transition-transform hover:-translate-y-0.5">
                    <CreditCardVisual name={card.name} brand={card.brand} color={card.color} holder={card.holder?.name} />
                  </Link>

                  <div className="mt-5">
                    <div className="flex justify-between text-[13px]">
                      <span className="text-muted">Limite usado</span>
                      <span className="tabular font-medium">
                        {formatBRL(card.usedCents)} <span className="text-muted">/ {formatBRL(card.limitCents)}</span>
                      </span>
                    </div>
                    <Progress
                      className="mt-2"
                      value={usedPct}
                      tone={usedPct > 90 ? "danger" : usedPct > 70 ? "warning" : "primary"}
                      label={`Limite usado do ${card.name}`}
                    />
                    <p className="mt-2 text-[12px] text-muted">
                      Disponível: <span className="tabular font-medium text-fg">{formatBRL(card.availableCents)}</span>
                    </p>
                  </div>

                  {attention ? (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                        <div className="min-w-0 text-[13px]">
                          <p className="font-medium text-fg">
                            Fatura de {monthLabel(attention.month).split(" ")[0]}: {formatBRL(attention.remainingCents)}
                          </p>
                          <p className="text-muted">
                            {attention.status === "overdue" ? "Venceu" : "Vence"} em {formatDate(attention.dueISO)}
                          </p>
                        </div>
                      </div>
                      {locked ? null : (
                        <PayInvoiceDialog
                          trigger={<Button size="sm">Pagar</Button>}
                          cardId={card.id}
                          month={attention.month}
                          remainingCents={attention.remainingCents}
                          accounts={accounts}
                          defaultAccountId={card.paymentAccountId}
                        />
                      )}
                    </div>
                  ) : null}

                  <Link
                    href={`/cartoes/${card.id}`}
                    className="group mt-4 flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-3 transition-colors hover:bg-surface-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[13px] text-muted">
                        Fatura atual · {monthLabel(card.current.month).split(" ")[0]}
                        <InvoiceStatusBadge status={card.current.status} />
                      </div>
                      <p className="tabular mt-1 text-lg font-semibold text-fg">{formatBRL(card.current.totalCents)}</p>
                      <p className="text-[12px] text-muted">
                        Fecha em {formatDate(card.current.closingISO)} · vence em {formatDate(card.current.dueISO)}
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-subtle transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
