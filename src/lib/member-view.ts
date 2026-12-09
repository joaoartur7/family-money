import type { AppContext } from "@/lib/auth";
import type { OwnerOptions } from "@/components/family/owner-field";

/**
 * Filtro por membro na família (?membro=<id>). O host vê a família toda ou
 * cada membro; os demais veem a família toda ou só a si mesmos.
 */
export const MEMBER_PARAM = "membro";

type Member = AppContext["members"][number];

export type MemberView = {
  /** null = família toda (ou espaço Pessoal, que não tem filtro). */
  memberId: string | null;
  member: Member | null;
  /** Opções do seletor; null fora da família. */
  options: { value: string; label: string }[] | null;
  /** Nome curto do que está sendo visto, para títulos e arquivos. */
  label: string;
};

/** Membros que a pessoa pode ver separadamente. */
export function viewableMembers(ctx: AppContext): Member[] {
  if (!ctx.isFamily) return [];
  return ctx.isHost ? ctx.members : ctx.members.filter((m) => m.id === ctx.user.id);
}

export function resolveMemberView(ctx: AppContext, raw: string | string[] | null | undefined): MemberView {
  if (!ctx.isFamily) return { memberId: null, member: null, options: null, label: "" };
  const value = Array.isArray(raw) ? raw[0] : raw;
  const allowed = viewableMembers(ctx);
  // Pedido de alguém que a pessoa não pode ver: volta para a família toda.
  const member = (value && allowed.find((m) => m.id === value)) || null;
  const options = [
    { value: "", label: "Família toda" },
    ...allowed.map((m) => ({
      value: m.id,
      label: m.id === ctx.user.id ? (ctx.isHost ? `${m.name} (você)` : "Só eu") : m.name,
    })),
  ];
  return { memberId: member?.id ?? null, member, options, label: member ? member.name : "Família toda" };
}

/** Parâmetro de URL para manter o membro escolhido em links e exportações. */
export function memberQuery(view: MemberView) {
  return view.memberId ? `&${MEMBER_PARAM}=${encodeURIComponent(view.memberId)}` : "";
}

/** Dono (titular/responsável) válido: precisa ser membro da família; vazio = da família. */
export function validOwner(ctx: AppContext, id: string | null | undefined) {
  return id && ctx.members.some((m) => m.id === id) ? id : null;
}

/** Opções do campo de dono nos formulários (só na família). */
export function ownerOptions(ctx: AppContext, defaultId: string | null): OwnerOptions | undefined {
  if (!ctx.isFamily) return undefined;
  return { members: ctx.members.map((m) => ({ id: m.id, name: m.name })), defaultId };
}
