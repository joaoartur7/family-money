import { NextResponse, type NextRequest } from "next/server";
import { decryptSession, SESSION_COOKIE } from "@/lib/session";

const PUBLIC_ONLY = ["/entrar", "/cadastro"];
const PUBLIC_ANY = ["/convite", "/sair", "/privacidade", "/cookies", "/termos", "/baixar", "/api/stripe/webhook"];

/**
 * Checagem otimista de sessão: redireciona visitantes sem sessão para o login
 * e usuários logados para o dashboard. A verificação definitiva (usuário existe,
 * é membro do espaço) acontece no servidor, em `getContext()`.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);
  const isPublicOnly = PUBLIC_ONLY.some((p) => pathname.startsWith(p));
  const isLanding = pathname === "/";
  if (PUBLIC_ANY.some((p) => pathname.startsWith(p))) return NextResponse.next();

  if (!session && !isPublicOnly && !isLanding) {
    const url = new URL("/entrar", request.url);
    if (pathname !== "/dashboard") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (session && (isPublicOnly || isLanding)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|logo.svg|manifest.webmanifest|sw.js|offline.html|.*\\.(?:png|svg|jpg|jpeg|webp|ico)$).*)"],
};
