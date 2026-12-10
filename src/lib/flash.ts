import { cookies } from "next/headers";
import { FLASH_COOKIE } from "@/lib/flash-cookie";

/**
 * Deixa um aviso para a próxima página, para ações do servidor que terminam
 * num redirecionamento (ex.: cadastro). O <Toaster /> mostra e apaga.
 */
export async function setFlash(message: string) {
  const store = await cookies();
  // O Next já codifica o valor do cookie (o <Toaster /> decodifica).
  store.set(FLASH_COOKIE, message, {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });
}
