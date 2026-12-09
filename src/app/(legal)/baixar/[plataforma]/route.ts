import { NextResponse, type NextRequest } from "next/server";
import { desktopDownloadUrl, isDesktopPlatform } from "@/lib/desktop-release";

/** /baixar/windows, /baixar/mac-arm, /baixar/mac-intel, /baixar/linux-deb e /baixar/linux-appimage levam ao instalador mais recente. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/baixar/[plataforma]">) {
  const { plataforma } = await ctx.params;
  if (!isDesktopPlatform(plataforma)) return new NextResponse("Instalador não encontrado.", { status: 404 });
  return NextResponse.redirect(desktopDownloadUrl(plataforma), 302);
}
