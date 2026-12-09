import { describe, expect, it } from "vitest";
import type { AppContext } from "@/lib/auth";
import { memberQuery, resolveMemberView, validOwner, viewableMembers } from "@/lib/member-view";
import { fileSlug } from "@/lib/utils";

const members = [
  { id: "ana", name: "Ana Souza" },
  { id: "carlos", name: "Carlos Souza" },
  { id: "julia", name: "Júlia Souza" },
];

function ctx(userId: string, { isHost = false, isFamily = true } = {}) {
  return { isFamily, isHost, user: { id: userId }, members } as unknown as AppContext;
}

describe("filtro por membro", () => {
  it("o host pode ver qualquer membro", () => {
    const host = ctx("ana", { isHost: true });
    expect(viewableMembers(host).map((m) => m.id)).toEqual(["ana", "carlos", "julia"]);
    const view = resolveMemberView(host, "carlos");
    expect(view.memberId).toBe("carlos");
    expect(view.label).toBe("Carlos Souza");
    expect(view.options?.map((o) => o.label)).toEqual(["Família toda", "Ana Souza (você)", "Carlos Souza", "Júlia Souza"]);
  });

  it("quem não é host só vê a família toda ou a si mesmo", () => {
    const carlos = ctx("carlos");
    expect(resolveMemberView(carlos, "carlos").memberId).toBe("carlos");
    expect(resolveMemberView(carlos, null).options).toEqual([
      { value: "", label: "Família toda" },
      { value: "carlos", label: "Só eu" },
    ]);
  });

  it("pedir outro membro sem permissão volta para a família toda", () => {
    const view = resolveMemberView(ctx("carlos"), "ana");
    expect(view.memberId).toBeNull();
    expect(view.member).toBeNull();
    expect(view.label).toBe("Família toda");
    expect(memberQuery(view)).toBe("");
    expect(resolveMemberView(ctx("ana", { isHost: true }), "intruso").memberId).toBeNull();
  });

  it("no espaço Pessoal não há filtro", () => {
    const view = resolveMemberView(ctx("ana", { isFamily: false }), "ana");
    expect(view).toEqual({ memberId: null, member: null, options: null, label: "" });
  });

  it("aceita o parâmetro repetido e monta o link", () => {
    const view = resolveMemberView(ctx("ana", { isHost: true }), ["julia", "carlos"]);
    expect(view.memberId).toBe("julia");
    expect(memberQuery(view)).toBe("&membro=julia");
  });

  it("titular/responsável precisa ser da família", () => {
    const c = ctx("ana", { isHost: true });
    expect(validOwner(c, "julia")).toBe("julia");
    expect(validOwner(c, "outra-pessoa")).toBeNull();
    expect(validOwner(c, "")).toBeNull();
    expect(validOwner(c, undefined)).toBeNull();
  });

  it("nome do membro no arquivo baixado", () => {
    expect(fileSlug("Júlia")).toBe("julia");
    expect(fileSlug("João Artur")).toBe("joao-artur");
    expect(fileSlug("***")).toBe("membro");
  });
});
