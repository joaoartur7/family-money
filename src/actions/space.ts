"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { setActiveSpaceCookie } from "@/lib/session";
import { fail, ok, type ActionResult } from "@/lib/action";
import { getFamilyAccess } from "@/lib/billing/service";

/** Troca o espaço ativo (pessoal ↔ família). */
export async function switchSpaceAction(spaceId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Sessão expirada.");
  const membership = await db.membership.findUnique({
    where: { userId_spaceId: { userId: user.id, spaceId } },
  });
  if (!membership) return fail("Você não participa deste espaço.");
  if (membership.role !== "HOST") {
    const space = await db.space.findUnique({ where: { id: spaceId }, select: { type: true } });
    if (space?.type === "FAMILY" && !(await getFamilyAccess(spaceId)).premium) {
      return fail("Esta família está sem o plano Premium. Peça ao host para renovar a assinatura.");
    }
  }
  await setActiveSpaceCookie(spaceId);
  revalidatePath("/", "layout");
  return ok();
}
