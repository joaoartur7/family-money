/**
 * Planos do Prospéra System. Este arquivo pode ser importado por componentes do
 * cliente: não contém segredos.
 *
 * - Grátis: até 2 contas, 1 cartão, 1 meta e relatórios dos últimos 3 meses,
 *   sem exportação (PDF e CSV), e sem criar família.
 * - Premium (por pessoa): quem assina fica sem limites e pode criar famílias e
 *   convidar membros. Os membros usam sem limites e sem pagar nada, na família
 *   e no espaço Pessoal de cada um.
 *
 * Para mudar o preço, altere os valores abaixo (em centavos). Na próxima
 * compra, um novo preço é criado na Stripe automaticamente; quem já assina
 * continua no preço antigo até você migrar a assinatura pelo painel da Stripe.
 */
export type BillingInterval = "month" | "year";

export const PREMIUM = {
  name: "Prospéra System Premium",
  currency: "brl",
  priceCents: { month: 2790, year: 27900 } satisfies Record<BillingInterval, number>,
} as const;

export const INTERVAL_LABEL: Record<BillingInterval, { adjective: string; period: string; noun: string }> = {
  month: { adjective: "Mensal", period: "/mês", noun: "1 mês" },
  year: { adjective: "Anual", period: "/ano", noun: "1 ano" },
};

/** Limites do plano Grátis. Contas e cartões arquivados não contam. */
export const FREE_LIMITS = {
  accounts: 2,
  cards: 1,
  goals: 1,
  /** Meses de histórico nos relatórios e gráficos (o atual e os anteriores). */
  reportMonths: 3,
} as const;

export type LimitKind = "accounts" | "cards" | "goals";

/** Gastos e receitas fixos (contas do mês, salário, financiamentos) são do Premium. */
export const FIXED_PREMIUM_MESSAGE = "Gastos e receitas fixos são do plano Premium. Assine para usar.";

export const PREMIUM_FEATURES = [
  "Contas, cartões e metas ilimitados",
  "Gastos e receitas fixos, com aviso do que falta pagar, e financiamentos (casa, carro)",
  "Relatórios completos e exportação em PDF e CSV",
  "Crie sua família e convide quantos membros quiser",
  "Os membros também ficam sem limites, sem pagar nada",
];

export const FREE_FEATURES = [
  "Lançamentos, faturas e orçamento sem limite",
  `Até ${FREE_LIMITS.accounts} contas, ${FREE_LIMITS.cards} cartão de crédito e ${FREE_LIMITS.goals} meta`,
  `Relatórios dos últimos ${FREE_LIMITS.reportMonths} meses, sem exportação`,
];

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "month" || value === "year";
}

/** Quantos meses de desconto o plano anual dá em relação ao mensal. */
export function yearlySavingsMonths() {
  return Math.round((PREMIUM.priceCents.month * 12 - PREMIUM.priceCents.year) / PREMIUM.priceCents.month);
}
