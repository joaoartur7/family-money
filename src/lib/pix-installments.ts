import { splitInstallments } from "@/lib/money";
import { addMonthsToISODate } from "@/lib/dates";

/**
 * Parcelas do Pix parcelado: o total dividido em `count` parcelas mensais (os
 * centavos que sobram vão para a 1ª), a 1ª na data da compra ou no mês seguinte.
 * As que vencem até `today` já contam como pagas.
 */
export function pixInstallmentPlan(totalCents: number, count: number, purchaseISO: string, firstNextMonth: boolean, today: string) {
  const offset = firstNextMonth ? 1 : 0;
  return splitInstallments(totalCents, count).map((amountCents, i) => {
    const date = addMonthsToISODate(purchaseISO, i + offset);
    return { number: i + 1, amountCents, date, paid: date <= today };
  });
}
