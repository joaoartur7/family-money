import { describe, expect, it } from "vitest";
import { groupCategories } from "@/lib/report/category-groups";

const slice = (id: string | null, totalCents: number, count = 1) => ({ id, name: id ?? "Sem categoria", color: "#000", icon: "tag", totalCents, count });

describe("groupCategories", () => {
  it("mantém uma linha por categoria quando cabem", () => {
    const groups = groupCategories([slice("a", 500), slice(null, 200)], 7);
    expect(groups.map((g) => g.key)).toEqual(["a", "none"]);
    expect(groups[1]).toMatchObject({ ids: [null], grouped: false });
  });

  it("junta as menores em Outras categorias, com os ids e as somas", () => {
    const groups = groupCategories([slice("a", 900, 3), slice("b", 500), slice("c", 100, 2), slice(null, 50, 4)], 2);
    expect(groups).toHaveLength(3);
    expect(groups[2]).toMatchObject({ key: "outras", name: "Outras categorias", ids: ["c", null], totalCents: 150, count: 6, grouped: true });
  });

  it("não junta quando sobraria só uma categoria", () => {
    const groups = groupCategories([slice("a", 900), slice("b", 500), slice("c", 100)], 2);
    expect(groups.map((g) => g.key)).toEqual(["a", "b", "c"]);
  });
});
