import { ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <LogoMark className="size-12" />
      <p className="mt-6 text-sm font-medium text-primary">Erro 404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">O endereço pode ter mudado ou o item foi excluído.</p>
      <ButtonLink href="/dashboard" className="mt-6">
        Voltar ao dashboard
      </ButtonLink>
    </div>
  );
}
