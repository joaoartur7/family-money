import type { AssetType, ValuableKind } from "@/generated/prisma/enums";

/** Tipo do bem financiado -> tipo do bem no patrimônio. */
export const FINANCED_KIND: Record<AssetType, ValuableKind> = {
  HOUSE: "PROPERTY",
  LAND: "PROPERTY",
  CAR: "VEHICLE",
  MOTORCYCLE: "VEHICLE",
  OTHER: "OTHER",
};

export function financedKind(assetType: AssetType | null | undefined): ValuableKind {
  return assetType ? FINANCED_KIND[assetType] : "OTHER";
}

/** Parcelas pagas de um financiamento: as já pagas no cadastro + as marcadas como pagas no app. */
export function financingPaidCount(total: number, paidBefore: number, paidInApp: number) {
  return Math.min(total, paidBefore + paidInApp);
}

/** Financiamento quitado: todas as parcelas pagas. */
export function isPaidOff(total: number, paidBefore: number, paidInApp: number) {
  return total > 0 && paidBefore + paidInApp >= total;
}

/** Valor do bem quando o financiamento é quitado: o informado no cadastro; sem ele, o total pago. */
export function paidOffValue(totalValueCents: number | null | undefined, paidCents: number) {
  return totalValueCents && totalValueCents > 0 ? totalValueCents : paidCents;
}
