import type Stripe from "stripe";
import { fulfillCheckout, refreshSubscription } from "@/lib/billing/service";
import { stripe } from "@/lib/billing/stripe";

/**
 * Webhook da Stripe: mantém o plano das famílias em dia (pagamentos, renovações,
 * falhas de cobrança e cancelamentos).
 *
 * No painel da Stripe, cadastre https://SEU-SITE/api/stripe/webhook com os eventos
 * listados em HANDLED_EVENTS e copie o "Signing secret" para STRIPE_WEBHOOK_SECRET.
 */
const HANDLED_EVENTS = new Set<string>([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !process.env.STRIPE_SECRET_KEY?.trim()) {
    return new Response("Cobrança não configurada.", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Assinatura ausente.", { status: 400 });

  let event: Stripe.Event;
  try {
    const payload = await request.text();
    event = stripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return new Response("Assinatura inválida.", { status: 400 });
  }

  if (!HANDLED_EVENTS.has(event.type)) return Response.json({ received: true, ignored: event.type });

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfillCheckout(event.data.object);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        // Busca a versão mais recente: os eventos podem chegar fora de ordem.
        await refreshSubscription(event.data.object.id, event.data.object.metadata?.spaceId);
        break;
    }
  } catch (error) {
    console.error(`[billing] webhook ${event.type} ${event.id}`, error);
    // 500 faz a Stripe tentar de novo mais tarde.
    return new Response("Erro ao processar o evento.", { status: 500 });
  }

  return Response.json({ received: true });
}
