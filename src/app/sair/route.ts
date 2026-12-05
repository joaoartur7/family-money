import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SPACE_COOKIE } from "@/lib/session";

/** Encerra a sessão (também usado quando a sessão ficou inválida). */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/entrar", request.url));
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(SPACE_COOKIE);
  return response;
}
