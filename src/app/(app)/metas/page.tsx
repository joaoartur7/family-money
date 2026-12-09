import type { Metadata } from "next";
import { CircleCheck, Flag, PiggyBank, Plus, Target } from "lucide-react";
import { canModify, getContext } from "@/lib/auth";
import { getGoals, monthlyNeeded } from "@/lib/finance";
import { formatBRL } from "@/lib/money";
import { formatDate, monthShortLabel, monthOf, toISODate, todayISO } from "@/lib/dates";
import { GOAL_TYPE_ICON, GOAL_TYPE_LABEL } from "@/lib/defaults";
import { percent } from "@/lib/utils";
import { atLimit, getPlanLimits, isLocked, limitNotice } from "@/lib/limits";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, Badge, EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { CategoryIcon } from "@/components/category-icon";
import { ContributionDialog, GoalActions, GoalDialog } from "@/components/goals/goal-forms";
import { LockedBadge, UpgradeButton, UpgradeNotice } from "@/components/billing/plan-limits";
import { ownerOptions, resolveMemberView } from "@/lib/member-view";
import { MemberViewSelect } from "@/components/family/member-view-select";

export const metadata: Metadata = { title: "Metas" };

export default async function GoalsPage({ searchParams }: PageProps<"/metas">) {
  const ctx = await getContext();
  const view = resolveMemberView(ctx, (await searchParams).membro);
  const [allGoals, limits] = await Promise.all([getGoals(ctx.spaceId), getPlanLimits()]);
  // Visão de um membro: só as metas de que ele é o responsável.
  const goals = view.memberId ? allGoals.filter((g) => g.ownerId === view.memberId) : allGoals;
  // Nova meta na família: da família, ou do membro que está sendo visto.
  const owners = ownerOptions(ctx, view.memberId);
  const ownerName = new Map(ctx.members.map((m) => [m.id, m.name.split(" ")[0]]));
  const notice = limitNotice(limits, "goals", ctx.usableSpaceIds.length > 1);
  const today = todayISO();

  const totalSaved = goals.reduce((s, g) => s + Math.max(0, g.savedCents), 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetCents, 0);
  const completed = goals.filter((g) => g.savedCents >= g.targetCents).length;

  const newGoal = atLimit(limits, "goals") ? (
    <UpgradeButton label="Nova meta" />
  ) : (
    <GoalDialog
      owners={owners}
      trigger={
        <Button>
          <Plus />
          Nova meta
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Metas financeiras"
        description={
          view.member
            ? `Só as metas de que ${view.member.id === ctx.user.id ? "você é" : `${view.member.name} é`} responsável.`
            : "Reserva de emergência, viagens e compras planejadas — acompanhe cada passo."
        }
        actions={
          <>
            {view.options ? <MemberViewSelect options={view.options} value={view.memberId} /> : null}
            {newGoal}
          </>
        }
      />

      {notice ? <UpgradeNotice className="mb-6">{notice}</UpgradeNotice> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total guardado" value={formatBRL(totalSaved)} icon={<PiggyBank />} accent="income" hint={`${percent(totalSaved, totalTarget).toFixed(0)}% do total das metas`} />
        <StatCard label="Soma das metas" value={formatBRL(totalTarget)} icon={<Target />} accent="primary" hint={`${goals.length} meta(s)`} />
        <StatCard label="Metas concluídas" value={`${completed} de ${goals.length}`} icon={<CircleCheck />} />
      </div>

      {goals.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={<Flag />}
            title={view.member ? "Nenhuma meta neste filtro" : "Nenhuma meta ainda"}
            description={
              view.member
                ? `Nenhuma meta tem ${view.member.id === ctx.user.id ? "você" : view.member.name.split(" ")[0]} como responsável. Para mudar, edite a meta e escolha o responsável.`
                : "Crie metas para reservas, viagens ou compras e acompanhe quanto falta para chegar lá."
            }
            action={newGoal}
          />
        </Card>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((g) => {
            const done = g.savedCents >= g.targetCents;
            const remaining = Math.max(0, g.targetCents - g.savedCents);
            const perMonth = monthlyNeeded(g, today);
            const late = g.deadline && !done && toISODate(g.deadline) < today;
            const locked = isLocked(limits, "goals", g.id);
            const contributors = new Map<string, { name: string; color: string }>();
            for (const c of g.contributions) if (c.user) contributors.set(c.user.id, c.user);

            return (
              <Card key={g.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <CategoryIcon icon={GOAL_TYPE_ICON[g.type]} color={g.color} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                      <span className="truncate">{g.name}</span>
                      {locked ? <LockedBadge /> : null}
                    </p>
                    <p className="text-[12px] text-muted">
                      {GOAL_TYPE_LABEL[g.type]}
                      {g.deadline ? ` · até ${monthShortLabel(monthOf(g.deadline))}` : " · sem prazo"}
                      {ctx.isFamily && !view.memberId ? ` · ${g.ownerId ? (ownerName.get(g.ownerId) ?? "Ex-membro") : "Da família"}` : ""}
                    </p>
                  </div>
                  <GoalActions
                    canEdit={canModify(ctx, g.createdById)}
                    locked={locked}
                    goal={{
                      id: g.id,
                      name: g.name,
                      type: g.type,
                      targetCents: g.targetCents,
                      deadline: g.deadline ? toISODate(g.deadline) : null,
                      color: g.color,
                      ownerId: g.ownerId,
                    }}
                    owners={owners}
                    contributions={g.contributions.map((c) => ({
                      id: c.id,
                      amountCents: c.amountCents,
                      date: toISODate(c.date),
                      note: c.note,
                      user: c.user ? { name: c.user.name, color: c.user.color } : null,
                      canDelete: canModify(ctx, c.userId) && !locked,
                    }))}
                  />
                </div>

                <div className="mt-6 flex items-end justify-between gap-3">
                  <div>
                    <p className="tabular text-2xl font-semibold tracking-tight">{formatBRL(g.savedCents)}</p>
                    <p className="text-[12px] text-muted">de {formatBRL(g.targetCents)}</p>
                  </div>
                  <span className="tabular text-lg font-semibold text-muted">{Math.min(100, g.pct).toFixed(0)}%</span>
                </div>
                <Progress className="mt-3" value={g.pct} color={g.color} label={`Progresso de ${g.name}`} />

                <div className="mt-3 flex min-h-6 flex-wrap items-center gap-2 text-[12px] text-muted">
                  {done ? (
                    <Badge tone="success">
                      <CircleCheck />
                      Meta alcançada
                    </Badge>
                  ) : (
                    <>
                      <span>
                        Faltam <strong className="tabular text-fg">{formatBRL(remaining)}</strong>
                      </span>
                      {perMonth ? (
                        <span>
                          · guarde <strong className="tabular text-fg">{formatBRL(perMonth)}</strong>/mês
                        </span>
                      ) : null}
                      {late ? <Badge tone="danger">Prazo vencido em {formatDate(g.deadline!)}</Badge> : null}
                    </>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <div className="flex -space-x-1.5">
                    {[...contributors.values()].slice(0, 5).map((u) => (
                      <Avatar key={u.name} name={u.name} color={u.color} size="sm" />
                    ))}
                  </div>
                  {locked ? null : (
                    <ContributionDialog
                      goalId={g.id}
                      goalName={g.name}
                      savedCents={g.savedCents}
                      trigger={
                        <Button size="sm" variant={done ? "outline" : "primary"}>
                          <PiggyBank />
                          Guardar / resgatar
                        </Button>
                      }
                    />
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
