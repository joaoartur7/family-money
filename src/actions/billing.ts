"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/action";
import { billingEnabled } from "@/lib/billing/config";
import { isBillingInterval } from "@/lib/billing/plans";
import { getOrCreateCustomer } from "@/lib/billing/service";
import { getPortalConfigurationId, getPriceId, stripe, stripeErrorMessage } from "@/lib/billing/stripe";
import { appBaseUrl } from "@/lib/billing/url";
import { checkoutSessionParams } from "@/lib/billing/checkout";

/**
 * O Premium é de cada pessoa: a assinatura fica no espaço Pessoal dela, de
 * qualquer espaço em que ela esteja.
 */
async function requireBilling() {
  const ctx = await getContext();
  const spaceId = ctx.memberships.find((m) => m.space.type === "PERSONAL")?.spaceId ?? null;
  if (!billingEnabled()) return { ctx, spaceId, error: fail("A cobrança ainda não foi configurada neste site.") };
  if (!spaceId) return { ctx, spaceId, error: fail("Não encontramos o seu espaço Pessoal. Entre de novo e tente outra vez.") };
  return { ctx, spaceId, error: null };
}

/** Abre o checkout da Stripe (cartão/Apple Pay/Google Pay ou Pix). */
export async function startCheckoutAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { ctx, spaceId, error } = await requireBilling();
  if (error || !spaceId) return error ?? fail("Tente novamente.");
  const interval = formData.get("interval");
  const method = formData.get("method");
  if (!isBillingInterval(interval) || (method !== "card" && method !== "pix")) return fail("Escolha o plano e a forma de pagamento.");

  const access = ctx.ownAccess;
  if (access.hasSubscription) {
    return fail("Você já tem uma assinatura ativa. Use “Gerenciar assinatura” para trocar o plano ou o cartão.");
  }

  let url: string | null = null;
  try {
    const { customerId } = await getOrCreateCustomer(spaceId, ctx.user);
    const params = checkoutSessionParams({
      method,
      interval,
      priceId: await getPriceId(interval, method === "card" ? "recurring" : "one_time"),
      customerId,
      spaceId,
      buyerName: ctx.user.name,
      baseUrl: await appBaseUrl(),
      prepaidUntil: access.prepaidUntil,
    });
    const session = await stripe().checkout.sessions.create(params);
    url = session.url;
  } catch (err) {
    console.error("[billing] checkout", err);
    return fail(stripeErrorMessage(err));
  }
  if (!url) return fail("A Stripe não retornou o link de pagamento. Tente novamente.");
  redirect(url);
}

/** Portal da Stripe: trocar cartão, mudar entre mensal/anual, cancelar, ver faturas. */
export async function openBillingPortalAction(): Promise<ActionResult> {
  const { ctx, spaceId, error } = await requireBilling();
  if (error || !spaceId) return error ?? fail("Tente novamente.");
  let url: string;
  try {
    const base = await appBaseUrl();
    const { customerId, replaced } = await getOrCreateCustomer(spaceId, ctx.user);
    if (replaced) {
      // A assinatura guardada era de outra conta da Stripe e foi descartada.
      revalidatePath("/", "layout");
      return fail("Não encontramos a sua assinatura na Stripe. Escolha um plano para assinar de novo.");
    }
    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      configuration: await getPortalConfigurationId(base),
      locale: "pt-BR",
      return_url: `${base}/plano`,
    });
    url = session.url;
  } catch (err) {
    console.error("[billing] portal", err);
    return fail(stripeErrorMessage(err));
  }
  redirect(url);
}
