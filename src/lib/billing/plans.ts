/**
 * Planos do Family Money. Este arquivo pode ser importado por componentes do
 * cliente: não contém segredos.
 *
 * - Grátis: espaço Pessoal completo e família só com o host.
 * - Premium (por família): o host assina e todos os membros usam.
 *
 * Para mudar o preço, altere os valores abaixo (em centavos). Na próxima
 * compra, um novo preço é criado na Stripe automaticamente; quem já assina
 * continua no preço antigo até você migrar a assinatura pelo painel da Stripe.
 */
export type BillingInterval = "month" | "year";

export const PREMIUM = {
  name: "Family Money Premium",
  currency: "brl",
  priceCents: { month: 1490, year: 14900 } satisfies Record<BillingInterval, number>,
} as const;

export const INTERVAL_LABEL: Record<BillingInterval, { adjective: string; period: string; noun: string }> = {
  month: { adjective: "Mensal", period: "/mês", noun: "1 mês" },
  year: { adjective: "Anual", period: "/ano", noun: "1 ano" },
};

export const PREMIUM_FEATURES = [
  "Convide quantos membros quiser para a família",
  "Contas, cartões, orçamento e metas compartilhados",
  "Relatórios da família com a movimentação de cada membro",
  "Só o host paga: os membros usam sem custo",
];

export const FREE_FEATURES = [
  "Espaço Pessoal completo, sem limite de lançamentos",
  "Contas, cartões, faturas, orçamento e metas",
  "Relatórios e exportação em CSV",
];

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "month" || value === "year";
}

/** Quantos meses de desconto o plano anual dá em relação ao mensal. */
export function yearlySavingsMonths() {
  return Math.round((PREMIUM.priceCents.month * 12 - PREMIUM.priceCents.year) / PREMIUM.priceCents.month);
}
