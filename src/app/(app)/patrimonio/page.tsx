import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Building2, Gem, Landmark, LineChart, PiggyBank, Plus, Scale, Wallet } from "lucide-react";
import { getContext } from "@/lib/auth";
import { getPatrimony } from "@/lib/patrimony";
import { formatBRL } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { ACCOUNT_TYPE_LABEL, VALUABLE_KIND_COLOR, VALUABLE_KIND_ICON, VALUABLE_KIND_LABEL } from "@/lib/defaults";
import { percent, cn } from "@/lib/utils";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { CategoryIcon } from "@/components/category-icon";
import { AssetActions, AssetDialog } from "@/components/patrimony/asset-forms";
import { ownerOptions, resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

export const metadata: Metadata = { title: "Patrimônio" };

const ACCOUNT_ICON = {
  CHECKING: Landmark,
  SAVINGS: PiggyBank,
  INVESTMENT: LineChart,
  WALLET: Wallet,
  OTHER: Building2,
} as const;

export default async function PatrimonyPage({ searchParams }: PageProps<"/patrimonio">) {
  const ctx = await getContext();
  const view = resolveMemberView(ctx, (await searchParams).membro);
  const { accounts, assets, financings, totals } = await getPatrimony(ctx, view.memberId);
  const owners = ownerOptions(ctx, view.memberId ?? ctx.user.id);
  const ownerName = new Map(ctx.members.map((m) => [m.id, m.name.split(" ")[0]]));
  const ownerLabel = (id: string | null) => (ctx.isFamily && !view.memberId ? ` · ${id ? (ownerName.get(id) ?? "Ex-membro") : "Da família"}` : "");
  const who = view.member ? (view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]) : null;

  const newItem = (
    <AssetDialog
      owners={owners}
      trigger={
        <Button>
          <Plus />
          Novo item
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Patrimônio"
        description={
          who
            ? `Só as contas e os bens de que ${who === "você" ? "você é" : `${who} é`} dono.`
            : "Tudo o que é seu: o saldo das contas, os bens já quitados e os itens de valor."
        }
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            {newItem}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Patrimônio total" value={formatBRL(totals.totalCents)} icon={<Scale />} accent="primary" hint="Contas + bens e itens de valor" />
        <StatCard
          label="Em contas"
          value={formatBRL(totals.accountsCents)}
          icon={<Landmark />}
          hint={`${accounts.length} conta(s) · ${percent(Math.max(0, totals.accountsCents), Math.max(1, totals.totalCents)).toFixed(0)}% do total`}
        />
        <StatCard
          label="Bens e itens de valor"
          value={formatBRL(totals.assetsCents)}
          icon={<Gem />}
          hint={`${assets.length} item(ns) · ${percent(totals.assetsCents, Math.max(1, totals.totalCents)).toFixed(0)}% do total`}
        />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Bens e itens de valor"
            description="Imóveis, veículos, joias... Financiamentos entram aqui sozinhos quando a última parcela é paga."
          />
          {assets.length === 0 ? (
            <EmptyState
              icon={<Gem />}
              title={who ? "Nenhum bem neste filtro" : "Nenhum bem ainda"}
              description={
                who
                  ? `Nenhum bem tem ${who} como dono. Para mudar, edite o item e escolha o dono.`
                  : "Adicione imóveis, veículos, joias e outros itens de valor para ver seu patrimônio completo."
              }
              action={newItem}
            />
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {assets.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                  <CategoryIcon icon={VALUABLE_KIND_ICON[a.kind]} color={VALUABLE_KIND_COLOR[a.kind]} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium text-fg">
                      <span className="truncate">{a.name}</span>
                      {a.fromFinancing ? (
                        <Badge tone="success" className="shrink-0">
                          <BadgeCheck />
                          Quitado
                        </Badge>
                      ) : null}
                    </p>
                    <p className="line-clamp-2 text-[12px] text-muted">
                      {VALUABLE_KIND_LABEL[a.kind]}
                      {a.acquiredAt ? ` · desde ${formatDate(a.acquiredAt)}` : ""}
                      {ownerLabel(a.ownerId)}
                      {a.notes ? ` · ${a.notes}` : ""}
                    </p>
                  </div>
                  <span className="tabular text-sm font-semibold text-fg">{formatBRL(a.valueCents)}</span>
                  {a.canEdit ? (
                    <AssetActions
                      owners={owners}
                      asset={{
                        id: a.id,
                        name: a.name,
                        kind: a.kind,
                        valueCents: a.valueCents,
                        acquiredAt: a.acquiredAt,
                        notes: a.notes,
                        ownerId: a.ownerId,
                        fromFinancing: a.fromFinancing,
                      }}
                    />
                  ) : (
                    <span className="size-8" aria-hidden />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Contas"
            description="Entram sozinhas, com o saldo de hoje."
            action={
              <Link href={view.memberId ? `/contas?membro=${view.memberId}` : "/contas"} className="text-[13px] font-medium text-primary hover:underline">
                Ver contas
              </Link>
            }
          />
          {accounts.length === 0 ? (
            <p className="px-5 pt-4 pb-6 text-sm text-muted">
              {who ? `Nenhuma conta tem ${who} como titular.` : "Nenhuma conta cadastrada."}{" "}
              <Link href="/contas" className="font-medium text-primary hover:underline">
                Cadastrar conta
              </Link>
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {accounts.map((a) => {
                const Icon = ACCOUNT_ICON[a.type];
                return (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: `color-mix(in srgb, ${a.color} 14%, transparent)`, color: a.color }}
                      aria-hidden
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">{a.name}</p>
                      <p className="line-clamp-2 text-[12px] text-muted">
                        {ACCOUNT_TYPE_LABEL[a.type]}
                        {a.institution ? ` · ${a.institution}` : ""}
                        {a.archived ? " · arquivada" : ""}
                        {ownerLabel(a.ownerId)}
                      </p>
                    </div>
                    <span className={cn("tabular text-sm font-semibold", a.balanceCents < 0 ? "text-danger" : "text-fg")}>{formatBRL(a.balanceCents)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {financings.length ? (
        <Card className="mt-6 overflow-hidden">
          <CardHeader
            title="Em financiamento"
            description="Ainda não contam no patrimônio. Quando a última parcela for paga, o bem entra sozinho."
            action={
              <Link href="/despesas" className="text-[13px] font-medium text-primary hover:underline">
                Ver em Despesas
              </Link>
            }
          />
          <ul className="mt-4 divide-y divide-border">
            {financings.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-5 py-3.5">
                <CategoryIcon icon={VALUABLE_KIND_ICON[f.kind]} color={VALUABLE_KIND_COLOR[f.kind]} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-fg">{f.name}</p>
                    <span className="shrink-0 text-[12px] text-muted">
                      Falta <strong className="tabular text-fg">{formatBRL(f.remainingCents)}</strong>
                    </span>
                  </div>
                  <Progress className="mt-2" value={percent(f.paidCount, f.total)} label={`Parcelas pagas de ${f.name}`} />
                  <p className="mt-1.5 truncate text-[12px] text-muted">
                    {f.paidCount} de {f.total} parcelas pagas
                    {f.totalValueCents ? ` · bem de ${formatBRL(f.totalValueCents)}` : ""}
                    {ownerLabel(f.ownerId)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
