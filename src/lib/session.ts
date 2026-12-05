import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "fm_session";
export const SPACE_COOKIE = "fm_space";
const SESSION_DAYS = 30;

export type SessionPayload = { userId: string };

/** Valor de exemplo do .env.example: nunca deve ser usado em produção. */
const EXAMPLE_SECRET = "dev-secret-troque-em-producao-family-money";

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret === EXAMPLE_SECRET || secret.length < 32)) {
    throw new Error("Defina SESSION_SECRET com um valor aleatório de pelo menos 32 caracteres.");
  }
  return new TextEncoder().encode(secret || "family-money-dev-secret");
}

export async function encryptSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getKey());
}

export async function decryptSession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    return typeof payload.userId === "string" ? { userId: payload.userId } : null;
  } catch {
    return null;
  }
}

export async function createSession(userId: string) {
  const token = await encryptSession({ userId });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function readSession() {
  const store = await cookies();
  return decryptSession(store.get(SESSION_COOKIE)?.value);
}

export async function deleteSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(SPACE_COOKIE);
}

export async function setActiveSpaceCookie(spaceId: string) {
  const store = await cookies();
  store.set(SPACE_COOKIE, spaceId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
}
