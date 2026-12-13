/** Fatia do gráfico por categoria, como vem de `getCategoryBreakdown`. */
export type CategorySliceLike = { id: string | null; name: string; color: string; icon: string; totalCents: number; count: number };

/**
 * Linha das listas "Despesas por categoria" e "Receitas por origem": uma
 * categoria ou, no fim, as menores juntas em "Outras categorias". `ids` são as
 * categorias que a linha soma (null = "Sem categoria"), usadas para buscar os
 * lançamentos dela.
 */
export type CategoryGroup = {
  key: string;
  ids: (string | null)[];
  name: string;
  color: string;
  icon: string;
  totalCents: number;
  count: number;
  /** Junta várias categorias ("Outras categorias"). */
  grouped: boolean;
};

export const OTHER_GROUP_COLOR = "#9a9aa2";

/** Mantém as `max` maiores categorias e junta o resto em "Outras categorias" (só se sobrar mais de uma). */
export function groupCategories(slices: CategorySliceLike[], max = Infinity): CategoryGroup[] {
  const one = (s: CategorySliceLike): CategoryGroup => ({ ...s, key: s.id ?? "none", ids: [s.id], grouped: false });
  if (slices.length <= max + 1) return slices.map(one);
  const head = slices.slice(0, max);
  const rest = slices.slice(max);
  return [
    ...head.map(one),
    {
      key: "outras",
      ids: rest.map((s) => s.id),
      name: "Outras categorias",
      color: OTHER_GROUP_COLOR,
      icon: "tag",
      totalCents: rest.reduce((sum, s) => sum + s.totalCents, 0),
      count: rest.reduce((sum, s) => sum + s.count, 0),
      grouped: true,
    },
  ];
}

/** Parâmetro de URL das categorias de uma linha ("none" = sem categoria). */
export const NO_CATEGORY = "none";
