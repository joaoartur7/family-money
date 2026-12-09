import type { Metadata } from "next";
import { ArrowLeftRight, Banknote, Building2, Landmark, LineChart, PiggyBank, Plus, Scale, Wallet } from "lucide-react";
import { canModify, getContext } from "@/lib/auth";
import { getAccountsWithBalances, getCardsSummary, listTransactions } from "@/lib/finance";
import { getFormOptions } from "@/lib/options";
import { atLimit, getPlanLimits, isLocked, limitNotice } from "@/lib/limits";
import { serializeTransactions } from "@/lib/serialize";
import { ACCOUNT_TYPE_LABEL } from "@/lib/defaults";
import { formatBRL } from "@/lib/money";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { AccountDialog, TransferDialog } from "@/components/accounts/account-forms";
import { AccountActions } from "@/components/accounts/account-actions";
import { LockedBadge, UpgradeButton, UpgradeNotice } from "@/components/billing/plan-limits";
import { TransactionList } from "@/components/transactions/transaction-list";
import { cn } from "@/lib/utils";
import { ownerOptions, resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

export const metadata: Metadata = { title: "Contas" };

const TYPE_ICON = {
  CHECKING: Landmark,
  SAVINGS: PiggyBank,
  INVESTMENT: LineChart,
  WALLET: Wallet,
  OTHER: Building2,
} as const;

export default async function AccountsPage({ searchParams }: PageProps<"/contas">) {
  const ctx = await getContext();
  const view = resolveMemberView(ctx, (await searchParams).membro);
  const [allAccounts, allCards, options, limits] = await Promise.all([
    getAccountsWithBalances(ctx.spaceId),
    getCardsSummary(ctx.spaceId),
    getFormOptions(ctx),
    getPlanLimits(),
  ]);
  // Visão de um membro: só as contas de que ele é titular e os cartões dele.
  const accounts = view.memberId ? allAccounts.filter((a) => a.ownerId === view.memberId) : allAccounts;
  const cards = view.memberId ? allCards.filter((c) => c.holderId === view.memberId) : allCards;
  const transfers = await listTransactions(ctx.spaceId, {
    type: "TRANSFER",
    take: 8,
    accountIds: view.memberId ? accounts.map((a) => a.id) : undefined,
  });
  const owners = ownerOptions(ctx, view.memberId ?? ctx.user.id);
  const ownerName = new Map(ctx.members.map((m) => [m.id, m.name.split(" ")[0]]));
  const ownerLabel = (id: string | null) => (id ? (ownerName.get(id) ?? "Ex-membro") : "Da família");
  const notice = limitNotice(limits, "accounts", ctx.usableSpaceIds.length > 1);

  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);
  const liquid = accounts.filter((a) => a.type !== "INVESTMENT").reduce((s, a) => s + a.balanceCents, 0);
  const invested = accounts.filter((a) => a.type === "INVESTMENT").reduce((s, a) => s + a.balanceCents, 0);
  const cardDebt = cards.reduce((s, c) => s + c.usedCents, 0);
  const netWorth = liquid + invested - cardDebt;

  const newAccount = atLimit(limits, "accounts") ? (
    <UpgradeButton label="Nova conta" />
  ) : (
    <AccountDialog
      owners={owners}
      trigger={
        <Button>
          <Plus />
          Nova conta
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Contas"
        description={
          view.member
            ? `Só as contas de que ${view.member.id === ctx.user.id ? "você é" : `${view.member.name} é`} titular.`
            : "Organize contas correntes, poupanças, investimentos e a carteira."
        }
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            <TransferDialog
              accounts={options.accounts.map((a) => ({ id: a.id, name: a.name }))}
              trigger={
                <Button variant="outline">
                  <ArrowLeftRight />
                  Transferir
                </Button>
              }
            />
            {newAccount}
          </>
        }
      />

      {notice ? <UpgradeNotice className="mb-6">{notice}</UpgradeNotice> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Saldo em contas" value={formatBRL(liquid)} icon={<Banknote />} accent="primary" hint="Corrente, poupança e carteira" />
        <StatCard label="Investimentos" value={formatBRL(invested)} icon={<LineChart />} hint="Contas do tipo investimento" />
        <StatCard
          label="Patrimônio líquido"
          value={formatBRL(netWorth)}
          icon={<Scale />}
          hint={cardDebt > 0 ? `Descontando ${formatBRL(cardDebt)} em cartões` : "Sem dívidas de cartão"}
        />
      </div>

      {active.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={<Landmark />}
            title={view.member ? "Nenhuma conta neste filtro" : "Nenhuma conta cadastrada"}
            description={
              view.member
                ? `Nenhuma conta tem ${view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]} como titular. Para mudar, edite a conta e escolha o titular.`
                : "Cadastre suas contas para acompanhar saldos e registrar receitas e despesas."
            }
            action={newAccount}
          />
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((a) => {
            const Icon = TYPE_ICON[a.type];
            const locked = isLocked(limits, "accounts", a.id);
            return (
              <Card key={a.id} className={cn("relative overflow-hidden p-5", locked && "bg-surface-2/60")}>
                <div className="absolute inset-x-0 top-0 h-1" style={{ background: a.color }} />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: `color-mix(in srgb, ${a.color} 14%, transparent)`, color: a.color }}
                    >
                      <Icon className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                        <span className="truncate">{a.name}</span>
                        {locked ? <LockedBadge /> : null}
                      </p>
                      <p className="truncate text-[12px] text-muted">
                        {ACCOUNT_TYPE_LABEL[a.type]}
                        {a.institution ? ` · ${a.institution}` : ""}
                        {ctx.isFamily && !view.memberId ? ` · ${ownerLabel(a.ownerId)}` : ""}
                      </p>
                    </div>
                  </div>
                  {canModify(ctx, a.createdById) ? (
                    <AccountActions
                      archived={false}
                      locked={locked}
                      account={{
                        id: a.id,
                        name: a.name,
                        institution: a.institution,
                        type: a.type,
                        initialBalanceCents: a.initialBalanceCents,
                        color: a.color,
                        ownerId: a.ownerId,
                      }}
                      owners={owners}
                    />
                  ) : null}
                </div>
                <p className="mt-6 text-[12px] font-medium text-muted">Saldo atual</p>
                <p className={cn("tabular mt-1 text-2xl font-semibold tracking-tight", a.balanceCents < 0 ? "text-danger" : "text-fg")}>
                  {formatBRL(a.balanceCents)}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      <div className={cn("mt-6 grid items-start gap-6", archived.length > 0 && "lg:grid-cols-2")}>
        <Card className="overflow-hidden">
          <CardHeader title="Transferências recentes" description="Movimentações entre suas contas" />
          <div className="mt-4">
            {transfers.length ? (
              <TransactionList items={serializeTransactions(transfers, ctx, limits)} options={options} groupDates={false} compact />
            ) : (
              <p className="px-5 pb-6 text-sm text-muted">Nenhuma transferência registrada.</p>
            )}
          </div>
        </Card>

        {archived.length ? (
          <Card className="overflow-hidden">
            <CardHeader title="Contas arquivadas" description="Ocultas dos formulários, mas com histórico preservado" />
            <ul className="mt-4 divide-y divide-border">
              {archived.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="size-2.5 rounded-full" style={{ background: a.color }} />
                  <span className="flex-1 truncate text-sm text-fg">{a.name}</span>
                  <Badge>Arquivada</Badge>
                  <span className="tabular text-sm text-muted">{formatBRL(a.balanceCents)}</span>
                  {canModify(ctx, a.createdById) ? (
                    <AccountActions
                      archived
                      account={{
                        id: a.id,
                        name: a.name,
                        institution: a.institution,
                        type: a.type,
                        initialBalanceCents: a.initialBalanceCents,
                        color: a.color,
                        ownerId: a.ownerId,
                      }}
                      owners={owners}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </>
  );
}
