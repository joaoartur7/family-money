import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-5">
          <Link href="/" aria-label="Prospéra System — início">
            <Logo />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-fg">
            <ArrowLeft className="size-4" />
            Voltar
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10 sm:py-14">{children}</main>
      <div className="mx-auto max-w-3xl px-6 pb-10">
        <SiteFooter className="border-t border-border pt-6" />
      </div>
    </div>
  );
}
