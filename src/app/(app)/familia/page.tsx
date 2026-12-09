import type { Metadata } from "next";
import { Crown, DoorOpen, KeyRound, Lock, Pencil, ShieldCheck, Sparkles, Trash2, User, UserPlus, Users } from "lucide-react";
import { getContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { getMemberBreakdown } from "@/lib/finance";
import { currentMonth, formatDate, monthLabel, monthRange } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { billingEnabled } from "@/lib/billing/config";
import { PREMIUM } from "@/lib/billing/plans";
import { deleteFamilyAction, leaveFamilyAction } from "@/actions/family";
import { Card, CardHeader } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Avatar, Badge, PageHeader } from "@/components/ui/misc";
import { ConfirmAction } from "@/components/ui/confirm-action";
import {
  CreateFamilyForm,
  InviteCode,
  JoinFamilyForm,
  MemberActions,
  OpenSpaceButton,
  RenameFamilyDialog,
} from "@/components/family/family-forms";

export const metadata: Metadata = { title: "Família" };

const PERMISSIONS = [
  { icon: Crown, title: "Host", text: "Convida e remove membros, transfere o papel de host, edita categorias e pode alterar qualquer lançamento." },
  { icon: User, title: "Membros", text: "Veem todos os dados da família, registram lançamentos e editam o que eles mesmos criaram." },
  { icon: ShieldCheck, title: "Privacidade", text: "O espaço Pessoal de cada pessoa continua privado — só os dados da família são compartilhados." },
];

async function FamilySpaces({ userId, activeId, lockedIds }: { userId: string; activeId: string; lockedIds: string[] }) {
  const families = await db.membership.findMany({
    where: { userId, space: { type: "FAMILY" } },
    include: { space: { include: { _count: { select: { memberships: true } } } } },
    orderBy: { joinedAt: "asc" },
  });
  if (families.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Suas famílias" description="Espaços familiares dos quais você participa" />
      <ul className="mt-3 divide-y divide-border">
        {families.map((m) => {
          const locked = lockedIds.includes(m.spaceId);
          return (
            <li key={m.id} className="flex items-center gap-3 px-5 py-3">
              <span
                className={
                  locked
                    ? "inline-flex size-9 items-center justify-center rounded-xl bg-surface-2 text-muted"
                    : "inline-flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary"
                }
              >
                {locked ? <Lock className="size-4" /> : <Users className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.space.name}</p>
                <p className="text-[12px] text-muted">
                  {locked
                    ? "Premium expirado · aguardando o host renovar"
                    : `${m.space._count.memberships} membro(s) · ${m.role === "HOST" ? "você é host" : "membro"}`}
                </p>
              </div>
              {m.spaceId === activeId ? (
                <Badge tone="primary">Aberta</Badge>
              ) : locked ? (
                <Badge>Bloqueada</Badge>
              ) : (
                <OpenSpaceButton spaceId={m.spaceId} />
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Criar família é do Premium: sem assinatura, mostra o convite para assinar. */
function CreateFamilyUpsell() {
  return (
    <>
      <p className="mb-4 mt-1 text-[13px] text-muted">
        Criar uma família é um recurso do Premium ({formatBRL(PREMIUM.priceCents.month)}/mês). Quem assina convida quantos
        membros quiser, e eles usam sem pagar nada.
      </p>
      <ButtonLink href="/plano" className="w-full">
        <Sparkles />
        Assinar o Premium
      </ButtonLink>
    </>
  );
}

function CreateOrJoin({ canCreate }: { canCreate: boolean }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="p-6">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Users className="size-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold">Criar uma família</h2>
        {canCreate ? (
          <>
            <p className="mb-5 mt-1 text-sm text-muted">Você será o host e poderá convidar os membros com um código.</p>
            <CreateFamilyForm />
          </>
        ) : (
          <CreateFamilyUpsell />
        )}
      </Card>
      <Card className="p-6">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-surface-2 text-muted">
          <KeyRound className="size-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold">Entrar com um convite</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Recebeu um código do host? Digite-o abaixo para participar.</p>
        <JoinFamilyForm />
      </Card>
    </div>
  );
}

export default async function FamilyPage() {
  const ctx = await getContext();
  const lockedIds = ctx.memberships.filter((m) => m.locked).map((m) => m.spaceId);

  if (!ctx.isFamily) {
    return (
      <>
        <PageHeader
          title="Gestão familiar"
          description="Compartilhe contas, cartões, orçamento e metas com quem mora com você."
        />
        <Card className="mb-6 overflow-hidden">
          <div className="grid gap-6 p-6 md:grid-cols-3">
            {PERMISSIONS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-6">
          <FamilySpaces userId={ctx.user.id} activeId={ctx.spaceId} lockedIds={lockedIds} />
          <CreateOrJoin canCreate={ctx.canCreateFamily} />
        </div>
      </>
    );
  }

  const month = currentMonth();
  const byMember = await getMemberBreakdown(ctx.spaceId, monthRange(month));

  return (
    <>
      <PageHeader
        title={ctx.space.name}
        description={`Família · ${ctx.members.length} ${ctx.members.length === 1 ? "membro" : "membros"} · criada em ${formatDate(ctx.space.createdAt)}`}
        actions={
          ctx.isHost ? (
            <RenameFamilyDialog
              name={ctx.space.name}
              trigger={
                <Button variant="outline">
                  <Pencil />
                  Renomear
                </Button>
              }
            />
          ) : null
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader title="Membros" description={`Movimentação de ${monthLabel(month)}`} />
            <ul className="mt-3 divide-y divide-border">
              {ctx.members.map((m) => {
                const stats = byMember.get(m.id) ?? { income: 0, expense: 0 };
                const isMe = m.id === ctx.user.id;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:flex-nowrap">
                    <Avatar name={m.name} color={m.color} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{m.name}</span>
                        {m.role === "HOST" ? (
                          <Badge tone="primary">
                            <Crown />
                            Host
                          </Badge>
                        ) : (
                          <Badge>Membro</Badge>
                        )}
                        {isMe ? <Badge>Você</Badge> : null}
                      </div>
                      <p className="truncate text-[12px] text-muted">
                        {m.email} · desde {formatDate(m.joinedAt)}
                      </p>
                    </div>
                    <div className="tabular flex gap-5 text-right text-[12px]">
                      <div>
                        <p className="text-muted">Receitas</p>
                        <p className="font-semibold text-income">{formatBRL(stats.income)}</p>
                      </div>
                      <div>
                        <p className="text-muted">Despesas</p>
                        <p className="font-semibold text-fg">{formatBRL(stats.expense)}</p>
                      </div>
                    </div>
                    {ctx.isHost && !isMe ? <MemberActions userId={m.id} name={m.name} billing={billingEnabled()} /> : <span className="hidden size-8 sm:block" />}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="text-[15px] font-semibold">Como funciona</h2>
            <div className="mt-4 grid gap-5 md:grid-cols-3">
              {PERMISSIONS.map(({ icon: Icon, title, text }) => (
                <div key={title}>
                  <Icon className="size-4 text-primary" />
                  <p className="mt-2 text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{text}</p>
                </div>
              ))}
            </div>
          </Card>

          <FamilySpaces userId={ctx.user.id} activeId={ctx.spaceId} lockedIds={lockedIds} />
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <UserPlus className="size-4 text-primary" />
              <h2 className="text-[15px] font-semibold">Convidar membros</h2>
            </div>
            {ctx.access && !ctx.access.premium ? (
              <>
                <p className="mb-4 mt-1 text-[13px] text-muted">
                  {ctx.members.length > 1
                    ? "O Premium desta família acabou. Renove para os outros membros voltarem a acessar e para convidar mais pessoas. Nenhum dado foi apagado."
                    : `Para convidar membros, assine o Premium. Só o host paga: ${formatBRL(PREMIUM.priceCents.month)}/mês ou ${formatBRL(PREMIUM.priceCents.year)}/ano, e os membros usam sem limites.`}
                </p>
                <ButtonLink href="/plano" className="w-full">
                  <Sparkles />
                  {ctx.members.length > 1 ? "Renovar o Premium" : "Assinar o Premium"}
                </ButtonLink>
              </>
            ) : (
              <>
                <p className="mb-4 mt-1 text-[13px] text-muted">
                  {ctx.isHost
                    ? "Compartilhe o código ou o link. Quem entrar terá acesso aos dados da família."
                    : "Compartilhe o código com quem o host deseja incluir na família."}
                </p>
                <InviteCode code={ctx.space.inviteCode} isHost={ctx.isHost} />
              </>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-semibold">Outra família</h2>
            <p className="mb-4 mt-1 text-[13px] text-muted">
              {ctx.canCreateFamily ? "Crie uma nova família ou entre em outra com um código." : "Entre em outra família com um código."}
            </p>
            <div className="space-y-5">
              <JoinFamilyForm />
              {ctx.canCreateFamily ? (
                <>
                  <div className="h-px bg-border" />
                  <CreateFamilyForm />
                </>
              ) : null}
            </div>
          </Card>

          <Card className="border-danger/25 p-5">
            <h2 className="text-[15px] font-semibold text-danger">Zona de perigo</h2>
            {ctx.isHost ? (
              <>
                <p className="mb-4 mt-1 text-[13px] text-muted">
                  Excluir a família apaga contas, cartões, lançamentos, orçamentos e metas compartilhados. Para sair sem excluir, transfira o papel de host antes.
                </p>
                <ConfirmAction
                  title="Excluir família"
                  description={`Todos os dados de "${ctx.space.name}" serão apagados para todos os membros.${ctx.ownAccess.source === "subscription" || ctx.ownAccess.source === "prepaid" ? " Sua assinatura Premium continua ativa." : ""} Essa ação não pode ser desfeita.`}
                  confirmLabel="Excluir família"
                  confirmText="excluir"
                  action={deleteFamilyAction}
                  trigger={
                    <Button variant="danger-ghost" className="w-full border border-danger/30">
                      <Trash2 />
                      Excluir família
                    </Button>
                  }
                />
              </>
            ) : (
              <>
                <p className="mb-4 mt-1 text-[13px] text-muted">Ao sair, você perde o acesso aos dados desta família.</p>
                <ConfirmAction
                  title="Sair da família"
                  description={`Você deixará de ver os dados de "${ctx.space.name}". Para voltar, precisará de um novo convite.`}
                  confirmLabel="Sair da família"
                  action={leaveFamilyAction}
                  trigger={
                    <Button variant="danger-ghost" className="w-full border border-danger/30">
                      <DoorOpen />
                      Sair da família
                    </Button>
                  }
                />
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
