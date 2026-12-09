import type Stripe from "stripe";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { billingMode, type BillingMode } from "@/lib/billing/config";
import {
  nextPrepaidPeriod,
  planFieldsFromSubscription,
  planMatchesMode,
  resolveAccess,
  subscriptionIsActive,
} from "@/lib/billing/access";
import { isBillingInterval } from "@/lib/billing/plans";
import { isStripeError, stripe } from "@/lib/billing/stripe";

type Tx = Prisma.TransactionClient;

/** Modo da chave em uso. Só é chamado com a cobrança ligada. */
function currentMode(): BillingMode {
  const mode = billingMode();
  if (!mode) throw new Error("Cobrança desligada: STRIPE_SECRET_KEY não configurada.");
  return mode;
}

/** Campos do plano que só valem na conta e no modo da Stripe em que foram criados. */
const CLEARED_STRIPE_DATA = {
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  status: null,
  interval: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  prepaidUntil: null,
} as const;

/**
 * Quando o site troca de modo (ex.: das chaves de teste para as de produção),
 * descarta o cliente, a assinatura e os pagamentos do modo anterior.
 */
async function adoptMode(client: Tx | typeof db, plan: { id: string; mode: string | null }, mode: BillingMode) {
  if (plan.mode === mode) return;
  if (plan.mode) {
    await client.planPayment.deleteMany({ where: { planId: plan.id } });
    await client.familyPlan.update({ where: { id: plan.id }, data: { mode, ...CLEARED_STRIPE_DATA } });
  } else {
    await client.familyPlan.update({ where: { id: plan.id }, data: { mode } });
  }
}

/**
 * O Premium é de cada pessoa: a assinatura fica guardada no espaço Pessoal
 * dela. As famílias que ela cria (como host) ficam Premium junto.
 */
export async function getPersonalSpaceId(userId: string) {
  const m = await db.membership.findFirst({
    where: { userId, space: { type: "PERSONAL" } },
    select: { spaceId: true },
    orderBy: { joinedAt: "asc" },
  });
  return m?.spaceId ?? null;
}

/** Situação da assinatura de uma pessoa (Premium ou grátis). */
export async function getUserAccess(userId: string | null | undefined) {
  const spaceId = userId ? await getPersonalSpaceId(userId) : null;
  const plan = spaceId ? await db.familyPlan.findUnique({ where: { spaceId } }) : null;
  return resolveAccess(plan, billingMode());
}

/** Uma família é Premium quando o host dela tem o Premium. */
export async function getFamilyAccess(spaceId: string) {
  const host = await db.membership.findFirst({ where: { spaceId, role: "HOST" }, select: { userId: true } });
  return getUserAccess(host?.userId);
}

/** Plano no modo atual (cria se não existir). */
async function planInCurrentMode(spaceId: string) {
  const mode = currentMode();
  const plan = await db.familyPlan.upsert({ where: { spaceId }, create: { spaceId, mode }, update: {} });
  if (plan.mode === mode) return plan;
  await adoptMode(db, plan, mode);
  return db.familyPlan.findUniqueOrThrow({ where: { id: plan.id } });
}

/** O cliente existe na conta da Stripe em uso (e não foi excluído)? */
async function customerExists(customerId: string) {
  try {
    const customer = await stripe().customers.retrieve(customerId);
    return !("deleted" in customer && customer.deleted);
  } catch (error) {
    if (isStripeError(error, "resource_missing")) return false;
    throw error;
  }
}

/**
 * Cliente da Stripe da pessoa (criado na primeira compra). Se o cliente
 * guardado não existe mais na Stripe (por exemplo, o site passou a usar outra
 * conta), o que estava guardado deixa de valer e um cliente novo é criado:
 * `replaced` avisa quando isso acontece.
 */
export async function getOrCreateCustomer(spaceId: string, user: { id: string; name: string; email: string }) {
  let plan = await planInCurrentMode(spaceId);
  let replaced = false;
  if (plan.stripeCustomerId) {
    if (await customerExists(plan.stripeCustomerId)) return { plan, customerId: plan.stripeCustomerId, replaced };
    await db.planPayment.deleteMany({ where: { planId: plan.id } });
    plan = await db.familyPlan.update({ where: { id: plan.id }, data: CLEARED_STRIPE_DATA });
    replaced = true;
  }
  const customer = await stripe().customers.create({
    name: user.name,
    email: user.email,
    metadata: { spaceId, userId: user.id },
  });
  const updated = await db.familyPlan.update({ where: { id: plan.id }, data: { stripeCustomerId: customer.id } });
  return { plan: updated, customerId: customer.id, replaced };
}

async function findPlanForSubscription(sub: Stripe.Subscription, spaceIdHint?: string | null) {
  const spaceId = spaceIdHint || sub.metadata?.spaceId;
  if (spaceId) {
    const space = await db.space.findUnique({ where: { id: spaceId }, select: { id: true } });
    if (!space) return null;
    return planInCurrentMode(spaceId);
  }
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  return db.familyPlan.findFirst({
    where: { OR: [{ stripeSubscriptionId: sub.id }, { stripeCustomerId: customerId }] },
  });
}

/** Grava o estado atual da assinatura da Stripe no plano. Idempotente. */
export async function syncSubscription(sub: Stripe.Subscription, spaceIdHint?: string | null) {
  const mode = currentMode();
  const found = await findPlanForSubscription(sub, spaceIdHint);
  if (!found) return null;
  await adoptMode(db, found, mode);
  const plan = found.mode === mode ? found : await db.familyPlan.findUniqueOrThrow({ where: { id: found.id } });
  const fields = planFieldsFromSubscription(sub);
  const incomingActive = subscriptionIsActive(fields);
  // Evento de uma assinatura antiga não pode derrubar a atual.
  if (plan.stripeSubscriptionId && plan.stripeSubscriptionId !== sub.id && subscriptionIsActive(plan) && !incomingActive) {
    return plan;
  }
  return db.familyPlan.update({ where: { id: plan.id }, data: { ...fields, mode } });
}

/** Busca a assinatura atualizada na Stripe e sincroniza. */
export async function refreshSubscription(subscriptionId: string, spaceIdHint?: string | null) {
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  return syncSubscription(sub, spaceIdHint);
}

/**
 * Libera o período pago com Pix. Idempotente: o mesmo checkout nunca soma
 * tempo duas vezes, mesmo que o webhook e a página de retorno cheguem juntos.
 */
export async function grantPrepaid(session: Stripe.Checkout.Session) {
  const spaceId = session.metadata?.spaceId || session.client_reference_id;
  const interval = session.metadata?.interval;
  if (!spaceId || !isBillingInterval(interval) || session.payment_status !== "paid") return false;
  const space = await db.space.findUnique({ where: { id: spaceId }, select: { id: true } });
  if (!space) return false;

  const alreadyGranted = () =>
    db.planPayment.findUnique({ where: { stripeCheckoutSessionId: session.id }, select: { id: true } });
  if (await alreadyGranted()) return false;

  const customerId = typeof session.customer === "string" ? session.customer : (session.customer?.id ?? null);
  const mode = currentMode();
  try {
    await db.$transaction(async (tx) => {
      const plan = await tx.familyPlan.upsert({ where: { spaceId }, create: { spaceId, mode }, update: {} });
      // Trava a linha do plano para que dois pagamentos simultâneos somem certo.
      await tx.$queryRaw`SELECT id FROM "FamilyPlan" WHERE id = ${plan.id} FOR UPDATE`;
      await adoptMode(tx, plan, mode);
      const current = await tx.familyPlan.findUniqueOrThrow({ where: { id: plan.id } });
      const { start, end } = nextPrepaidPeriod(current.prepaidUntil, interval);
      await tx.planPayment.create({
        data: {
          planId: plan.id,
          stripeCheckoutSessionId: session.id,
          method: "pix",
          interval,
          amountCents: session.amount_total ?? 0,
          periodStart: start,
          periodEnd: end,
        },
      });
      // Guarda o cliente da Stripe só se o plano ainda não tiver um (e ele não for de outro plano).
      const linkCustomer =
        !current.stripeCustomerId &&
        customerId &&
        !(await tx.familyPlan.findUnique({ where: { stripeCustomerId: customerId }, select: { id: true } }));
      await tx.familyPlan.update({
        where: { id: plan.id },
        data: { prepaidUntil: end, ...(linkCustomer ? { stripeCustomerId: customerId } : {}) },
      });
    });
    return true;
  } catch (error) {
    // O mesmo pagamento chegou duas vezes ao mesmo tempo (webhook + página de retorno).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && (await alreadyGranted())) {
      return false;
    }
    throw error;
  }
}

/** Processa um checkout concluído (assinatura ou Pix). */
export async function fulfillCheckout(session: Stripe.Checkout.Session) {
  const spaceId = session.metadata?.spaceId || session.client_reference_id;
  if (session.mode === "subscription" && session.subscription) {
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    await refreshSubscription(subId, spaceId);
    return;
  }
  if (session.mode === "payment" && session.metadata?.kind === "pix") {
    await grantPrepaid(session);
  }
}

/**
 * Cancela na hora as assinaturas dos espaços que vão ser apagados (o Pessoal
 * de quem exclui a conta, ou famílias com assinaturas antigas), para ninguém
 * continuar sendo cobrado. Retorna false se não conseguir.
 */
export async function cancelSubscriptionsForSpaces(spaceIds: string[]) {
  if (spaceIds.length === 0) return true;
  const plans = await db.familyPlan.findMany({
    where: { spaceId: { in: spaceIds }, stripeSubscriptionId: { not: null } },
  });
  const mode = billingMode();
  const activePlans = plans.filter((p) => subscriptionIsActive(p));
  // Assinaturas de teste antigas não cobram ninguém e podem ser ignoradas.
  const active = activePlans.filter((p) => planMatchesMode(p, mode));
  // Assinatura real (produção) com o site usando chaves de teste: não dá para cancelar daqui.
  if (activePlans.some((p) => p.mode === "live" && mode !== "live")) return false;
  if (active.length === 0) return true;
  if (!mode) return false;
  try {
    for (const plan of active) {
      await stripe().subscriptions.cancel(plan.stripeSubscriptionId!, {
        cancellation_details: { comment: "Conta ou família excluída no Prospéra System" },
      });
      await db.familyPlan.update({ where: { id: plan.id }, data: { status: "canceled" } });
    }
    return true;
  } catch (error) {
    console.error("[billing] falha ao cancelar assinatura", error);
    return false;
  }
}
