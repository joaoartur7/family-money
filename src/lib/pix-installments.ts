import { splitInstallments } from "@/lib/money";
import { addMonthsToISODate } from "@/lib/dates";

/** Vencimento padrão da 1ª parcela: um mês depois da compra. */
export function defaultFirstDue(purchaseISO: string) {
  return addMonthsToISODate(purchaseISO, 1);
}

/**
 * Parcelas do Pix parcelado: o total dividido em `count` parcelas mensais (os
 * centavos que sobram vão para a 1ª). A 1ª vence em `firstDueISO` e as outras no
 * mesmo dia dos meses seguintes (dia 31 vira o último dia dos meses mais curtos).
 * As que vencem até `today` já contam como pagas.
 */
export function pixInstallmentPlan(totalCents: number, count: number, firstDueISO: string, today: string) {
  return splitInstallments(totalCents, count).map((amountCents, i) => {
    const date = addMonthsToISODate(firstDueISO, i);
    return { number: i + 1, amountCents, date, paid: date <= today };
  });
}
