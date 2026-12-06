import type { BillingInterval } from "@/lib/billing/plans";
import type { BillingMode } from "@/lib/billing/config";

/** Campos do FamilyPlan usados para decidir o acesso. */
export type PlanFields = {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  status: string | null;
  interval: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  prepaidUntil: Date | null;
  /** "test" | "live" (null em registros antigos). */
  mode?: string | null;
};

export type FamilyAccess = {
  /** Cobrança ligada (chave da Stripe configurada). Desligada = tudo liberado. */
  billingEnabled: boolean;
  /** A família pode ter membros e convidar pessoas. */
  premium: boolean;
  /** De onde vem o acesso. */
  source: "unbilled" | "free" | "subscription" | "prepaid";
  /** Há uma assinatura recorrente em andamento (cartão, Apple Pay, Google Pay). */
  hasSubscription: boolean;
  /** Já existe cliente na Stripe (pode abrir o portal de assinatura). */
  hasCustomer: boolean;
  interval: BillingInterval | null;
  /** Renovação (assinatura) ou fim do acesso (cancelada / Pix). */
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** Pagamento da renovação falhou; a Stripe ainda está tentando cobrar. */
  pastDue: boolean;
  /** Acesso pago com Pix ainda válido. */
  prepaidUntil: Date | null;
};

/** Status da Stripe que mantêm o Premium ativo (past_due = período de tolerância). */
const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

export function subscriptionIsActive(plan: Pick<PlanFields, "stripeSubscriptionId" | "status"> | null | undefined) {
  return Boolean(plan?.stripeSubscriptionId && plan.status && ACTIVE_STATUSES.has(plan.status));
}

export function prepaidIsActive(plan: Pick<PlanFields, "prepaidUntil"> | null | undefined, now = new Date()) {
  return Boolean(plan?.prepaidUntil && plan.prepaidUntil.getTime() > now.getTime());
}

/** O plano foi criado no mesmo modo da chave atual (teste ou produção)? */
export function planMatchesMode(plan: Pick<PlanFields, "mode"> | null | undefined, mode: BillingMode | null) {
  return !plan?.mode || !mode || plan.mode === mode;
}

/**
 * Situação do plano. `mode` é o modo da chave da Stripe em uso (null = cobrança
 * desligada). Assinaturas e pagamentos feitos em outro modo são ignorados: o que
 * foi pago em teste não vale em produção.
 */
export function resolveAccess(
  storedPlan: PlanFields | null | undefined,
  mode: BillingMode | null,
  now = new Date(),
): FamilyAccess {
  const billingEnabled = mode !== null;
  const plan = planMatchesMode(storedPlan, mode) ? storedPlan : null;
  const hasSubscription = subscriptionIsActive(plan);
  const prepaid = prepaidIsActive(plan, now);
  const interval: BillingInterval | null = plan?.interval === "month" || plan?.interval === "year" ? plan.interval : null;
  const base = {
    billingEnabled,
    hasSubscription,
    hasCustomer: Boolean(plan?.stripeCustomerId),
    interval: hasSubscription ? interval : null,
    periodEnd: hasSubscription ? (plan?.currentPeriodEnd ?? null) : prepaid ? (plan?.prepaidUntil ?? null) : null,
    cancelAtPeriodEnd: hasSubscription ? Boolean(plan?.cancelAtPeriodEnd) : false,
    pastDue: hasSubscription && plan?.status === "past_due",
    prepaidUntil: prepaid ? (plan?.prepaidUntil ?? null) : null,
  };
  if (!billingEnabled) return { ...base, premium: true, source: "unbilled" };
  if (hasSubscription) return { ...base, premium: true, source: "subscription" };
  if (prepaid) return { ...base, premium: true, source: "prepaid" };
  return { ...base, premium: false, source: "free" };
}

/** Soma 1 mês ou 1 ano, sem "pular" meses (31/01 + 1 mês = 28 ou 29/02). */
export function addInterval(date: Date, interval: BillingInterval) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  if (interval === "month") result.setUTCMonth(result.getUTCMonth() + 1);
  else result.setUTCFullYear(result.getUTCFullYear() + 1);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** Período comprado com Pix: começa agora ou no fim do acesso atual, se ainda valer. */
export function nextPrepaidPeriod(prepaidUntil: Date | null, interval: BillingInterval, now = new Date()) {
  const start = prepaidUntil && prepaidUntil.getTime() > now.getTime() ? prepaidUntil : now;
  return { start, end: addInterval(start, interval) };
}

/** Converte a assinatura da Stripe nos campos que guardamos. */
export function planFieldsFromSubscription(sub: {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end: boolean;
  cancel_at: number | null;
  items: { data: Array<{ current_period_end: number; price: { recurring: { interval: string } | null } }> };
}) {
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;
  return {
    stripeSubscriptionId: sub.id,
    stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    status: sub.status,
    interval: interval === "month" || interval === "year" ? interval : null,
    // Com cancelamento agendado, guardamos a data em que o acesso termina.
    currentPeriodEnd: sub.cancel_at
      ? new Date(sub.cancel_at * 1000)
      : item
        ? new Date(item.current_period_end * 1000)
        : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at !== null,
  };
}
