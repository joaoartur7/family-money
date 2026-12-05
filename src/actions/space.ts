"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { setActiveSpaceCookie } from "@/lib/session";
import { fail, ok, type ActionResult } from "@/lib/action";

/** Troca o espaço ativo (pessoal ↔ família). */
export async function switchSpaceAction(spaceId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Sessão expirada.");
  const membership = await db.membership.findUnique({
    where: { userId_spaceId: { userId: user.id, spaceId } },
  });
  if (!membership) return fail("Você não participa deste espaço.");
  await setActiveSpaceCookie(spaceId);
  revalidatePath("/", "layout");
  return ok();
}
