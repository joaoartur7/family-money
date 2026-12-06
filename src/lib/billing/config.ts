/** A cobrança só fica ativa quando a chave da Stripe está configurada. */
export function billingEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}
