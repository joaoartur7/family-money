import type { AccountType, CategoryKind, GoalType, ValuableKind } from "@/generated/prisma/enums";

/**
 * Paleta categórica (validada para daltonismo em pares adjacentes).
 * Usada como cores padrão de categorias, contas e metas.
 */
export const PALETTE = [
  "#257de0", // azul
  "#f47230", // laranja
  "#00b894", // água
  "#f2a600", // amarelo
  "#ee7fac", // magenta
  "#008a17", // verde
  "#6a4ce2", // violeta
  "#ec4647", // vermelho
] as const;

/** Cores oferecidas nos seletores (inclui neutros e a cor da marca). */
export const COLOR_SWATCHES = [
  "#0d9488",
  ...PALETTE,
  "#0f172a",
  "#64748b",
];

export const DEFAULT_EXPENSE_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: "Moradia", icon: "house", color: PALETTE[0] },
  { name: "Alimentação", icon: "utensils", color: PALETTE[1] },
  { name: "Transporte", icon: "car", color: PALETTE[2] },
  { name: "Saúde", icon: "heart-pulse", color: PALETTE[7] },
  { name: "Educação", icon: "graduation-cap", color: PALETTE[6] },
  { name: "Lazer", icon: "gamepad", color: PALETTE[4] },
  { name: "Compras", icon: "shopping-bag", color: PALETTE[3] },
  { name: "Assinaturas", icon: "repeat", color: PALETTE[5] },
  { name: "Contas da casa", icon: "zap", color: "#64748b" },
  { name: "Pets", icon: "paw-print", color: PALETTE[1] },
  { name: "Outros", icon: "tag", color: "#64748b" },
];

export const DEFAULT_INCOME_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: "Salário", icon: "briefcase", color: "#0d9488" },
  { name: "Rendimentos", icon: "trending-up", color: PALETTE[0] },
  { name: "Freelance", icon: "laptop", color: PALETTE[6] },
  { name: "Presentes", icon: "gift", color: PALETTE[4] },
  { name: "Outras receitas", icon: "coins", color: "#64748b" },
];

export function defaultCategoriesFor(spaceId: string) {
  return [
    ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c, kind: "EXPENSE" as CategoryKind, spaceId })),
    ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, kind: "INCOME" as CategoryKind, spaceId })),
  ];
}

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  INVESTMENT: "Investimentos",
  WALLET: "Carteira",
  OTHER: "Outra",
  CASH: "Dinheiro vivo",
  PIGGY_BANK: "Cofrinho",
};

/** Tipos de conta de banco e de dinheiro em espécie, na ordem do formulário. */
export const BANK_ACCOUNT_TYPES = ["CHECKING", "SAVINGS", "INVESTMENT", "OTHER"] as const satisfies readonly AccountType[];
export const CASH_ACCOUNT_TYPES = ["CASH", "WALLET", "PIGGY_BANK"] as const satisfies readonly AccountType[];

/** Dinheiro em espécie: dinheiro vivo, carteira e cofrinho. */
export function isCashAccount(type: AccountType) {
  return (CASH_ACCOUNT_TYPES as readonly AccountType[]).includes(type);
}

/** Tipos de bem no patrimônio, na ordem do formulário. */
export const VALUABLE_KIND_LABEL: Record<ValuableKind, string> = {
  PROPERTY: "Imóvel",
  VEHICLE: "Veículo",
  JEWELRY: "Joias e relógios",
  ELECTRONICS: "Eletrônicos",
  ART: "Arte e coleções",
  INVESTMENT: "Investimento",
  OTHER: "Outro",
};

/** Ícone (chave de CATEGORY_ICONS) e cor de cada tipo de bem. */
export const VALUABLE_KIND_ICON: Record<ValuableKind, string> = {
  PROPERTY: "house",
  VEHICLE: "car",
  JEWELRY: "gem",
  ELECTRONICS: "laptop",
  ART: "palette",
  INVESTMENT: "trending-up",
  OTHER: "package",
};

export const VALUABLE_KIND_COLOR: Record<ValuableKind, string> = {
  PROPERTY: "#0d9488",
  VEHICLE: "#2563eb",
  JEWELRY: "#d97706",
  ELECTRONICS: "#7c3aed",
  ART: "#db2777",
  INVESTMENT: "#16a34a",
  OTHER: "#64748b",
};

export const GOAL_TYPE_LABEL: Record<GoalType, string> = {
  RESERVE: "Reserva",
  TRAVEL: "Viagem",
  PURCHASE: "Compra",
  OTHER: "Outra",
};

export const GOAL_TYPE_ICON: Record<GoalType, string> = {
  RESERVE: "piggy-bank",
  TRAVEL: "plane",
  PURCHASE: "shopping-cart",
  OTHER: "target",
};

export const CARD_BRANDS = [
  { value: "VISA", label: "Visa" },
  { value: "MASTERCARD", label: "Mastercard" },
  { value: "ELO", label: "Elo" },
  { value: "AMEX", label: "American Express" },
  { value: "HIPERCARD", label: "Hipercard" },
  { value: "OTHER", label: "Outra" },
] as const;

export function cardBrandLabel(value: string) {
  return CARD_BRANDS.find((b) => b.value === value)?.label ?? "Cartão";
}

/** Cores sugeridas para cartões (fundos escuros/saturados para o visual do cartão). */
export const CARD_COLORS = ["#18181b", "#0d9488", "#4c1d95", "#9f1239", "#1e3a8a", "#c2410c", "#065f46", "#334155"];

/** Ícones disponíveis para categorias (chaves usadas em `CategoryIcon`). */
export const CATEGORY_ICON_KEYS = [
  "house",
  "utensils",
  "shopping-cart",
  "car",
  "fuel",
  "bus",
  "heart-pulse",
  "pill",
  "graduation-cap",
  "book",
  "gamepad",
  "film",
  "music",
  "shopping-bag",
  "shirt",
  "repeat",
  "zap",
  "smartphone",
  "wifi",
  "paw-print",
  "baby",
  "dumbbell",
  "coffee",
  "plane",
  "gift",
  "wrench",
  "briefcase",
  "trending-up",
  "laptop",
  "coins",
  "piggy-bank",
  "landmark",
  "sparkles",
  "tag",
] as const;
