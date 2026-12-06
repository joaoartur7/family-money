"use server";

import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/action";
import { billingEnabled } from "@/lib/billing/config";
import { isBillingInterval } from "@/lib/billing/plans";
import { getFamilyAccess, getOrCreateCustomer } from "@/lib/billing/service";
import { getPortalConfigurationId, getPriceId, stripe, stripeErrorMessage } from "@/lib/billing/stripe";
import { appBaseUrl } from "@/lib/billing/url";
import { checkoutSessionParams } from "@/lib/billing/checkout";

/** Só o host de uma família, com a cobrança ligada, pode assinar. */
async function requireBillingHost() {
  const ctx = await getContext();
  if (!billingEnabled()) return { ctx, error: fail("A cobrança ainda não foi configurada neste site.") };
  if (!ctx.isFamily) return { ctx, error: fail("O Premium é por família. Abra (ou crie) uma família para assinar.") };
  if (!ctx.isHost) return { ctx, error: fail("Apenas o host da família pode gerenciar a assinatura.") };
  return { ctx, error: null };
}

/** Abre o checkout da Stripe (cartão/Apple Pay/Google Pay ou Pix). */
export async function startCheckoutAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { ctx, error } = await requireBillingHost();
  if (error) return error;
  const interval = formData.get("interval");
  const method = formData.get("method");
  if (!isBillingInterval(interval) || (method !== "card" && method !== "pix")) return fail("Escolha o plano e a forma de pagamento.");

  const access = await getFamilyAccess(ctx.spaceId);
  if (access.hasSubscription) {
    return fail("Esta família já tem uma assinatura ativa. Use “Gerenciar assinatura” para trocar o plano ou o cartão.");
  }

  let url: string | null = null;
  try {
    const { customerId } = await getOrCreateCustomer(ctx.space, ctx.user);
    const params = checkoutSessionParams({
      method,
      interval,
      priceId: await getPriceId(interval, method === "card" ? "recurring" : "one_time"),
      customerId,
      spaceId: ctx.spaceId,
      spaceName: ctx.space.name,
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
  const { ctx, error } = await requireBillingHost();
  if (error) return error;
  let url: string;
  try {
    const base = await appBaseUrl();
    const { customerId } = await getOrCreateCustomer(ctx.space, ctx.user);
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
