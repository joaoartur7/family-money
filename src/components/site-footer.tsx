import Link from "next/link";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Rodapé com o crédito do desenvolvedor, o link para baixar o app e os das políticas.
 * `layout="row"` alinha os itens lado a lado em telas maiores.
 */
export function SiteFooter({ className, layout = "row" }: { className?: string; layout?: "row" | "stack" }) {
  return (
    <footer
      className={cn(
        "flex flex-col items-center gap-2 text-center text-[12px] text-subtle",
        layout === "row" && "sm:flex-row sm:justify-between sm:text-left",
        className,
      )}
    >
      <p>
        Site desenvolvido por <span className="font-medium text-muted">{SITE.developer}</span>
      </p>
      <nav aria-label="Links do site" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link href="/baixar" className="hover:text-fg hover:underline">
          Baixar o app
        </Link>
        <span aria-hidden>·</span>
        <Link href="/termos" className="hover:text-fg hover:underline">
          Termos de uso
        </Link>
        <span aria-hidden>·</span>
        <Link href="/privacidade" className="hover:text-fg hover:underline">
          Política de privacidade
        </Link>
        <span aria-hidden>·</span>
        <Link href="/cookies" className="hover:text-fg hover:underline">
          Política de cookies
        </Link>
      </nav>
    </footer>
  );
}
