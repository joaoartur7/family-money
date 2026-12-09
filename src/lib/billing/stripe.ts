import Stripe from "stripe";
import { PREMIUM, type BillingInterval } from "@/lib/billing/plans";
import { SITE } from "@/lib/site";

let client: Stripe | null = null;

/** Cliente da Stripe, criado só quando usado (a chave pode não existir no build). */
export function stripe() {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    if (!key) throw new Error("STRIPE_SECRET_KEY não configurada.");
    // Só ASCII: o nome vai num cabeçalho HTTP.
    client = new Stripe(key, { appInfo: { name: "Prospera System" } });
  }
  return client;
}

/** ID fixo do produto na Stripe (criado automaticamente na primeira venda). */
export const PRODUCT_ID = "family_money_premium";

const priceCache = new Map<string, string>();

export function isStripeError(error: unknown, code: string) {
  return error instanceof Stripe.errors.StripeError && error.code === code;
}

const PRODUCT_DESCRIPTION = `Sem limites, com família e membros ilimitados no ${SITE.name}.`;
const PORTAL_HEADLINE = `${PREMIUM.name}: gerencie a sua assinatura.`;

async function ensureProduct() {
  try {
    await stripe().products.retrieve(PRODUCT_ID);
  } catch (error) {
    if (!isStripeError(error, "resource_missing")) throw error;
    try {
      await stripe().products.create({ id: PRODUCT_ID, name: PREMIUM.name, description: PRODUCT_DESCRIPTION });
    } catch (createError) {
      // Outra requisição criou ao mesmo tempo.
      if (!isStripeError(createError, "resource_already_exists")) throw createError;
    }
  }
}

/**
 * Preço na Stripe para o intervalo pedido. Os preços são localizados por
 * `lookup_key` (que inclui o valor) e criados na primeira vez que forem usados.
 * - recurring: assinatura com renovação automática (cartão, Apple Pay, Google Pay)
 * - one_time: pagamento avulso de um período (Pix)
 */
let productSynced = false;

/**
 * Mantém o nome e a descrição do produto na Stripe iguais aos do site (por
 * exemplo, depois de mudar o nome do app). Roda uma vez por servidor; uma
 * falha aqui não impede a venda.
 */
async function syncProductName() {
  if (productSynced) return;
  productSynced = true;
  try {
    const product = await stripe().products.retrieve(PRODUCT_ID);
    if (product.name !== PREMIUM.name || product.description !== PRODUCT_DESCRIPTION) {
      await stripe().products.update(PRODUCT_ID, { name: PREMIUM.name, description: PRODUCT_DESCRIPTION });
    }
  } catch (error) {
    if (!isStripeError(error, "resource_missing")) console.error("[billing] falha ao atualizar o produto", error);
  }
}

export async function getPriceId(interval: BillingInterval, type: "recurring" | "one_time") {
  await syncProductName();
  const amount = PREMIUM.priceCents[interval];
  const lookupKey = `fm_premium_${type}_${interval}_${amount}_${PREMIUM.currency}`;
  const cached = priceCache.get(lookupKey);
  if (cached) return cached;

  const find = async () => {
    const { data } = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    return data[0]?.id ?? null;
  };

  let id = await find();
  if (!id) {
    await ensureProduct();
    try {
      const price = await stripe().prices.create({
        product: PRODUCT_ID,
        currency: PREMIUM.currency,
        unit_amount: amount,
        lookup_key: lookupKey,
        nickname: `${type === "recurring" ? "Assinatura" : "Pix"} ${interval === "month" ? "mensal" : "anual"}`,
        ...(type === "recurring" ? { recurring: { interval } } : {}),
      });
      id = price.id;
    } catch (error) {
      id = await find();
      if (!id) throw error;
    }
  }
  priceCache.set(lookupKey, id);
  return id;
}

const portalCache = new Map<string, string>();

/**
 * Configuração do portal de assinatura (trocar cartão, mudar entre mensal e
 * anual, cancelar, ver faturas). Criada pela API para não exigir ajustes no
 * painel da Stripe.
 */
export async function getPortalConfigurationId(baseUrl: string) {
  const [month, year] = await Promise.all([getPriceId("month", "recurring"), getPriceId("year", "recurring")]);
  const signature = `${month},${year},${baseUrl}`;
  const cached = portalCache.get(signature);
  if (cached) return cached;

  const existing = await stripe().billingPortal.configurations.list({ active: true, limit: 100 });
  const match = existing.data.find((c) => c.metadata?.app === "family-money" && c.metadata?.signature === signature);
  if (match) {
    if (match.business_profile.headline !== PORTAL_HEADLINE || match.name !== SITE.name) {
      // Nome do app mudou: atualiza o texto do portal (sem impedir o acesso se falhar).
      await stripe()
        .billingPortal.configurations.update(match.id, { name: SITE.name, business_profile: { headline: PORTAL_HEADLINE } })
        .catch((error) => console.error("[billing] falha ao atualizar o portal", error));
    }
    portalCache.set(signature, match.id);
    return match.id;
  }

  // A Stripe só aceita links públicos (https) para as políticas.
  const isPublic = baseUrl.startsWith("https://");
  const created = await stripe().billingPortal.configurations.create({
    name: SITE.name,
    business_profile: {
      headline: PORTAL_HEADLINE,
      ...(isPublic ? { privacy_policy_url: `${baseUrl}/privacidade`, terms_of_service_url: `${baseUrl}/termos` } : {}),
    },
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "name"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true,
        mode: "at_period_end",
        cancellation_reason: {
          enabled: true,
          options: ["too_expensive", "missing_features", "switched_service", "unused", "other"],
        },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        products: [{ product: PRODUCT_ID, prices: [month, year] }],
        proration_behavior: "create_prorations",
      },
    },
    metadata: { app: "family-money", signature },
  });
  portalCache.set(signature, created.id);
  return created.id;
}

/** Mensagem amigável para erros da Stripe. */
export function stripeErrorMessage(error: unknown) {
  if (error instanceof Stripe.errors.StripeAuthenticationError) {
    return "A chave da Stripe é inválida. Confira a variável STRIPE_SECRET_KEY.";
  }
  if (error instanceof Stripe.errors.StripeError && /payment method|pix/i.test(error.message)) {
    return "Essa forma de pagamento ainda não está ativa na conta Stripe. Ative-a em Configurações → Formas de pagamento no painel da Stripe.";
  }
  return "Não foi possível falar com a Stripe agora. Tente novamente em instantes.";
}
