import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { defaultCategoriesFor } from "@/lib/defaults";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O/1/I

function randomCode() {
  const pick = () => Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `${pick()}-${pick()}`;
}

/** Gera um código de convite único, ex.: "K7QX-94MD". */
export async function generateInviteCode() {
  for (let i = 0; i < 10; i++) {
    const code = randomCode();
    const exists = await db.space.findUnique({ where: { inviteCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new Error("Não foi possível gerar um código de convite");
}

/** Normaliza o que o usuário digitou: "k7qx 94md" -> "K7QX-94MD". */
export function normalizeInviteCode(input: string) {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length !== 8) return input.trim().toUpperCase();
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export async function createPersonalSpace(userId: string) {
  const space = await db.space.create({
    data: {
      name: "Pessoal",
      type: "PERSONAL",
      memberships: { create: { userId, role: "HOST" } },
    },
  });
  await db.category.createMany({ data: defaultCategoriesFor(space.id) });
  return space;
}

export async function createFamilySpace(userId: string, name: string) {
  const space = await db.space.create({
    data: {
      name,
      type: "FAMILY",
      inviteCode: await generateInviteCode(),
      memberships: { create: { userId, role: "HOST" } },
    },
  });
  await db.category.createMany({ data: defaultCategoriesFor(space.id) });
  return space;
}

export async function findFamilyByInvite(code: string) {
  const normalized = normalizeInviteCode(code);
  if (!normalized) return null;
  return db.space.findFirst({ where: { inviteCode: normalized, type: "FAMILY" } });
}
