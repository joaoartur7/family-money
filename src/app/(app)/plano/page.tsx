import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, Clock, Crown, Info, QrCode, Sparkles, User, Users, XCircle } from "lucide-react";
import { getContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { billingEnabled, billingMode } from "@/lib/billing/config";
import { FREE_FEATURES, FREE_LIMITS, INTERVAL_LABEL, PREMIUM, PREMIUM_FEATURES } from "@/lib/billing/plans";
import { getPlanLimits, type PlanLimits } from "@/lib/limits";
import { fulfillCheckout, getUserAccess } from "@/lib/billing/service";
import { stripe } from "@/lib/billing/stripe";
import type { FamilyAccess } from "@/lib/billing/access";
import { formatInstant } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { Card, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { Badge, PageHeader, Progress } from "@/components/ui/misc";
import { CheckoutOptions, ManageSubscriptionButton } from "@/components/billing/billing-forms";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Plano" };

/**
 * Ao voltar do checkout, confirma o pagamento direto na Stripe (além do
 * webhook) para o Premium aparecer na hora.
 */
async function confirmCheckout(sessionId: string, spaceId: string) {
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    const owner = session.metadata?.spaceId || session.client_reference_id;
    if (owner === spaceId) await fulfillCheckout(session);
  } catch (error) {
    console.error("[billing] confirmação do checkout", error);
  }
}

function Feature({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <li className="flex gap-2.5 text-[13px]">
      <Check className={cn("mt-0.5 size-4 shrink-0", muted ? "text-subtle" : "text-primary")} />
      <span className={muted ? "text-muted" : "text-fg"}>{children}</span>
    </li>
  );
}

function PlansComparison({ current, stacked }: { current: "free" | "premium" | null; stacked?: boolean }) {
  return (
    <div className={cn("grid gap-4", stacked ? "md:grid-cols-2 xl:grid-cols-1" : "md:grid-cols-2")}>
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold">Grátis</h3>
          {current === "free" ? <Badge>Seu plano</Badge> : null}
        </div>
        <p className="tabular mt-2 text-2xl font-semibold tracking-tight">R$ 0</p>
        <p className="text-[12px] text-muted">Para sempre, com limites</p>
        <ul className="mt-4 space-y-2">
          {FREE_FEATURES.map((f) => (
            <Feature key={f} muted>
              {f}
            </Feature>
          ))}
          <Feature muted>Sem criar família</Feature>
        </ul>
      </Card>
      <Card className="relative overflow-hidden border-primary/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-[15px] font-semibold">
            <Sparkles className="size-4 text-primary" />
            Premium
          </h3>
          {current === "premium" ? <Badge tone="primary">Seu plano</Badge> : <Badge tone="primary">Com família</Badge>}
        </div>
        <p className="tabular mt-2 text-2xl font-semibold tracking-tight">
          {formatBRL(PREMIUM.priceCents.month)}
          <span className="text-sm font-normal text-muted">/mês</span>
        </p>
        <p className="text-[12px] text-muted">ou {formatBRL(PREMIUM.priceCents.year)}/ano · cartão, Apple Pay, Google Pay ou Pix</p>
        <ul className="mt-4 space-y-2">
          <Feature>Tudo do plano Grátis</Feature>
          {PREMIUM_FEATURES.map((f) => (
            <Feature key={f}>{f}</Feature>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Quanto do plano Grátis a pessoa já usa (somando todos os seus espaços). */
function UsageCard({ limits, multipleSpaces }: { limits: PlanLimits; multipleSpaces: boolean }) {
  const rows = [
    { label: "Contas ativas", usage: limits.accounts },
    { label: "Cartões de crédito", usage: limits.cards },
    { label: "Metas", usage: limits.goals },
  ];
  return (
    <Card className="p-5">
      <h2 className="text-[15px] font-semibold">Seu uso no plano Grátis</h2>
      <p className="mt-1 text-[13px] text-muted">
        {multipleSpaces ? "Somando o espaço Pessoal e as suas famílias. " : ""}O que passar do limite fica só para consulta até você
        assinar.
      </p>
      <ul className="mt-4 space-y-3.5">
        {rows.map(({ label, usage }) => {
          const full = usage.used >= usage.limit;
          return (
            <li key={label}>
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span>{label}</span>
                <span className={cn("tabular font-medium", full ? "text-warning" : "text-muted")}>
                  {usage.used} de {usage.limit}
                  {usage.locked.length ? ` · ${usage.locked.length} além do limite` : ""}
                </span>
              </div>
              <Progress
                className="mt-1.5"
                value={(usage.used / usage.limit) * 100}
                tone={usage.used > usage.limit ? "danger" : full ? "warning" : "primary"}
                label={`${label}: ${usage.used} de ${usage.limit}`}
              />
            </li>
          );
        })}
        <li className="flex items-center justify-between gap-2 text-[13px]">
          <span>Relatórios</span>
          <span className="text-muted">Últimos {FREE_LIMITS.reportMonths} meses, também em PDF</span>
        </li>
        <li className="flex items-center justify-between gap-2 text-[13px]">
          <span>Exportar em CSV</span>
          <span className="text-muted">Só no Premium</span>
        </li>
      </ul>
    </Card>
  );
}

function CheckoutBanner({ status, premium }: { status?: string; premium: boolean }) {
  if (status === "sucesso") {
    return premium ? (
      <div className="mb-6 flex gap-3 rounded-2xl border border-primary/30 bg-primary-soft p-4 text-[13px]">
        <CheckCircle2 className="size-5 shrink-0 text-primary" />
        <div>
          <p className="font-semibold text-fg">Premium ativado!</p>
          <p className="text-muted">Pagamento confirmado. Agora você pode criar a sua família e convidar quem quiser.</p>
        </div>
      </div>
    ) : (
      <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-surface p-4 text-[13px]">
        <Clock className="size-5 shrink-0 text-muted" />
        <div>
          <p className="font-semibold text-fg">Pagamento em processamento</p>
          <p className="text-muted">
            Assim que a Stripe confirmar o pagamento (normalmente em segundos), o Premium é ativado. Atualize esta página
            daqui a pouco.
          </p>
        </div>
      </div>
    );
  }
  if (status === "cancelado") {
    return (
      <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-surface p-4 text-[13px]">
        <XCircle className="size-5 shrink-0 text-muted" />
        <div>
          <p className="font-semibold text-fg">Pagamento não concluído</p>
          <p className="text-muted">Nada foi cobrado. Você pode tentar de novo quando quiser.</p>
        </div>
      </div>
    );
  }
  return null;
}

function StatusCard({ access, viaFamily }: { access: FamilyAccess; viaFamily: string | null }) {
  const until = access.periodEnd ? formatInstant(access.periodEnd) : null;
  let title = "Plano grátis";
  let detail = "Você usa o plano Grátis, com limites. Assine o Premium para tirar os limites e criar a sua família.";
  let tone: "primary" | "warning" | "neutral" = "neutral";

  if (access.source === "subscription") {
    const plan = access.interval ? `${INTERVAL_LABEL[access.interval].adjective} · ${formatBRL(PREMIUM.priceCents[access.interval])}` : "Assinatura";
    title = "Premium ativo";
    tone = "primary";
    detail = access.cancelAtPeriodEnd
      ? `${plan}. A assinatura foi cancelada e o acesso Premium vai até ${until}.`
      : `${plan}. Renova automaticamente em ${until}.`;
    if (access.pastDue) {
      tone = "warning";
      title = "Pagamento pendente";
      detail = "Não conseguimos cobrar a renovação. A Stripe vai tentar de novo nos próximos dias. Atualize o cartão para não perder o Premium.";
    }
  } else if (access.source === "prepaid") {
    title = "Premium ativo";
    tone = "primary";
    detail = `Pago com Pix. O acesso Premium vai até ${until} e não renova sozinho.`;
  } else if (viaFamily) {
    title = "Premium pela família";
    tone = "primary";
    detail = `A família ${viaFamily} tem o Premium, pago pelo host. Você usa tudo sem limites, inclusive no seu espaço Pessoal. Para criar a sua própria família, assine o seu Premium.`;
  }
  const premium = access.premium || Boolean(viaFamily);

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
            tone === "primary" ? "bg-primary-soft text-primary" : tone === "warning" ? "bg-warning-soft text-warning" : "bg-surface-2 text-muted",
          )}
        >
          {tone === "warning" ? <AlertTriangle className="size-5" /> : premium ? <Crown className="size-5" /> : <User className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <p className="mt-1 text-[13px] text-muted">{detail}</p>
          {access.premium ? (
            <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-subtle">
              <Info className="size-3.5" /> Vale para você e para os membros das famílias que você criar.
            </p>
          ) : null}
          {access.source === "subscription" ? <ManageSubscriptionButton className="mt-4" /> : null}
        </div>
      </div>
    </Card>
  );
}

export default async function PlanPage({ searchParams }: PageProps<"/plano">) {
  const ctx = await getContext();
  const sp = await searchParams;
  const checkout = typeof sp.checkout === "string" ? sp.checkout : undefined;
  const sessionId = typeof sp.session_id === "string" ? sp.session_id : undefined;

  if (!billingEnabled()) {
    return (
      <>
        <PageHeader title="Plano" description="Assinaturas do Prospéra System" />
        <Card className="p-6">
          <p className="text-sm text-muted">
            A cobrança ainda não foi configurada neste site, então todos os recursos estão liberados para todo mundo.
          </p>
        </Card>
      </>
    );
  }

  // A assinatura de cada pessoa fica no espaço Pessoal dela.
  const personalSpaceId = ctx.memberships.find((m) => m.space.type === "PERSONAL")?.spaceId ?? null;
  if (checkout === "sucesso" && sessionId && personalSpaceId) await confirmCheckout(sessionId, personalSpaceId);
  const mode = billingMode();
  const [access, limits, payments] = await Promise.all([
    getUserAccess(ctx.user.id),
    getPlanLimits(),
    personalSpaceId
      ? db.planPayment.findMany({
          where: { plan: { spaceId: personalSpaceId, OR: [{ mode: null }, { mode }] } },
          orderBy: { createdAt: "desc" },
          take: 12,
        })
      : Promise.resolve([]),
  ]);
  const viaFamily = access.premium
    ? null
    : (ctx.memberships.find((m) => m.space.type === "FAMILY" && m.role !== "HOST" && m.access?.premium)?.space.name ?? null);
  const hostsFamily = ctx.memberships.some((m) => m.space.type === "FAMILY" && m.role === "HOST");

  return (
    <>
      <PageHeader
        title="Plano"
        description="Quem assina o Premium fica sem limites e pode criar a família. Os membros usam sem pagar nada."
      />
      <CheckoutBanner status={checkout} premium={access.premium} />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <StatusCard access={access} viaFamily={viaFamily} />

          {access.premium && !hostsFamily ? (
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold">Crie a sua família</h2>
              <p className="mt-1 text-[13px] text-muted">
                Com o Premium, você cria a família, convida quem quiser e todos usam sem limites, sem pagar nada.
              </p>
              <ButtonLink href="/familia" className="mt-4">
                <Users />
                Criar minha família
              </ButtonLink>
            </Card>
          ) : null}

          {limits.limited && !access.premium ? (
            <UsageCard limits={limits} multipleSpaces={ctx.usableSpaceIds.length > 1} />
          ) : null}

          {!access.hasSubscription ? (
            <Card className="p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold">
                  <Sparkles className="size-4 text-primary" />
                  {access.source === "prepaid" ? "Renovar o Premium" : "Assinar o Premium"}
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  Não precisa ter família para assinar. Um único pagamento libera tudo para você e para a família que
                  você criar: os membros não pagam nada.
                </p>
              </div>
              <CheckoutOptions prepaidUntil={access.prepaidUntil ? formatInstant(access.prepaidUntil) : null} />
            </Card>
          ) : null}

          {payments.length > 0 ? (
            <Card className="overflow-hidden">
              <CardHeader title="Pagamentos com Pix" description="Períodos comprados por você" />
              <ul className="mt-3 divide-y divide-border">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3 text-[13px]">
                    <QrCode className="size-4 text-subtle" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        Premium {p.interval === "year" ? "anual" : "mensal"} · pago em {formatInstant(p.createdAt)}
                      </p>
                      <p className="text-[12px] text-muted">
                        De {formatInstant(p.periodStart)} até {formatInstant(p.periodEnd)}
                      </p>
                    </div>
                    <span className="tabular font-semibold">{formatBRL(p.amountCents)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {access.hasCustomer && access.source !== "subscription" ? (
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold">Faturas e recibos</h2>
              <p className="mb-4 mt-1 text-[13px] text-muted">Veja assinaturas anteriores e faturas no portal da Stripe.</p>
              <ManageSubscriptionButton label="Abrir portal de pagamentos" />
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <PlansComparison current={access.premium || viaFamily ? "premium" : "free"} stacked />
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold">Dúvidas frequentes</h2>
            <dl className="mt-3 space-y-3 text-[13px]">
              <div>
                <dt className="font-medium">Posso cancelar quando quiser?</dt>
                <dd className="text-muted">Sim. O Premium continua até o fim do período já pago e não há multa.</dd>
              </div>
              <div>
                <dt className="font-medium">E se eu desistir logo depois de pagar?</dt>
                <dd className="text-muted">
                  Em até 7 dias da contratação você pode pedir o reembolso integral (direito de arrependimento).
                </dd>
              </div>
              <div>
                <dt className="font-medium">O que acontece se o Premium acabar?</dt>
                <dd className="text-muted">
                  Nada é apagado. Você volta aos limites do plano Grátis e continua usando as suas famílias; os outros
                  membros voltam a ter acesso quando você renovar.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Por que o Pix não renova sozinho?</dt>
                <dd className="text-muted">
                  O Pix é pago de uma vez por período. Para renovação automática, use cartão, Apple Pay ou Google Pay.
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[12px] text-subtle">
              Mais detalhes nos{" "}
              <Link href="/termos" className="underline underline-offset-2 hover:text-fg">
                Termos de Uso
              </Link>
              .
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
