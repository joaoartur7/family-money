export type BillingMode = "test" | "live";

/**
 * Modo da cobrança, conforme a chave da Stripe configurada:
 * - null: sem chave, cobrança desligada (tudo liberado)
 * - "test": chave de teste (sk_test_ / rk_test_)
 * - "live": chave de produção (sk_live_ / rk_live_)
 */
export function billingMode(): BillingMode | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return /^[sr]k_live_/.test(key) ? "live" : "test";
}

/** A cobrança só fica ativa quando a chave da Stripe está configurada. */
export function billingEnabled() {
  return billingMode() !== null;
}
