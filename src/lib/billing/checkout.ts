import type Stripe from "stripe";
import { INTERVAL_LABEL, PREMIUM, type BillingInterval } from "@/lib/billing/plans";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Parâmetros do checkout da Stripe.
 * - card: assinatura com renovação automática (cartão, Apple Pay, Google Pay)
 * - pix: pagamento avulso de 1 mês ou 1 ano, sem renovação automática
 */
export function checkoutSessionParams(input: {
  method: "card" | "pix";
  interval: BillingInterval;
  priceId: string;
  customerId: string;
  /** Espaço Pessoal de quem assina (onde a assinatura fica guardada). */
  spaceId: string;
  buyerName: string;
  baseUrl: string;
  /** Fim do acesso já pago com Pix, se houver. */
  prepaidUntil?: Date | null;
  now?: Date;
}): Stripe.Checkout.SessionCreateParams {
  const { method, interval, priceId, customerId, spaceId, buyerName, baseUrl } = input;
  const now = input.now ?? new Date();
  const metadata = { spaceId, kind: method === "card" ? "subscription" : "pix", interval };
  const common = {
    customer: customerId,
    client_reference_id: spaceId,
    locale: "pt-BR",
    line_items: [{ price: priceId, quantity: 1 }],
    metadata,
    success_url: `${baseUrl}/plano?checkout=sucesso&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/plano?checkout=cancelado`,
  } satisfies Stripe.Checkout.SessionCreateParams;

  if (method === "card") {
    // Quem ainda tem dias pagos no Pix só começa a pagar quando eles acabarem
    // (a Stripe exige pelo menos 48 horas de teste grátis).
    const prepaidEnd = input.prepaidUntil?.getTime() ?? 0;
    const trialEnd = prepaidEnd > now.getTime() + 2 * DAY ? Math.floor(prepaidEnd / 1000) : undefined;
    return {
      ...common,
      mode: "subscription",
      // "card" inclui as carteiras digitais Apple Pay e Google Pay.
      allowed_payment_method_types: ["card"],
      allow_promotion_codes: true,
      // Com cupom de 100% (ex.: o dono do site) o cartão não é pedido.
      payment_method_collection: trialEnd ? "always" : "if_required",
      subscription_data: { metadata: { spaceId }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
    };
  }

  return {
    ...common,
    mode: "payment",
    allowed_payment_method_types: ["pix"],
    payment_method_options: { pix: { expires_after_seconds: 60 * 60 } },
    payment_intent_data: {
      description: `${PREMIUM.name} (${INTERVAL_LABEL[interval].noun}) · ${buyerName}`,
      metadata,
    },
  };
}
