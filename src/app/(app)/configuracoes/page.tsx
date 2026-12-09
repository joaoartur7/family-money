import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { getContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, PageHeader } from "@/components/ui/misc";
import { CategoryIcon } from "@/components/category-icon";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { InstallAppPanel } from "@/components/pwa/install-app";
import Link from "next/link";
import { CategoryActions, CategoryDialog, DeleteAccountDialog, PasswordForm, ProfileForm } from "@/components/settings/settings-forms";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const ctx = await getContext();
  const categories = await db.category.findMany({
    where: { spaceId: ctx.spaceId },
    include: { _count: { select: { transactions: true } } },
    orderBy: { name: "asc" },
  });

  const groups = [
    { kind: "EXPENSE" as const, title: "Categorias de despesa", items: categories.filter((c) => c.kind === "EXPENSE") },
    { kind: "INCOME" as const, title: "Categorias de receita", items: categories.filter((c) => c.kind === "INCOME") },
  ];

  return (
    <>
      <PageHeader title="Configurações" description="Perfil, segurança, aparência e categorias." />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Perfil" description="Como você aparece para a família" />
            <CardBody>
              <ProfileForm name={ctx.user.name} email={ctx.user.email} color={ctx.user.color} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Senha" />
            <CardBody>
              <PasswordForm />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Aparência" description="Tema claro, escuro ou igual ao do sistema" />
            <CardBody>
              <ThemeToggle showLabels className="w-full max-w-sm" />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Instalar o app" description="Celular pelo navegador; Windows, Mac e Linux com instalador" />
            <CardBody>
              <InstallAppPanel />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Privacidade e dados" description="Seus direitos sobre os dados que você guarda aqui" />
            <CardBody className="space-y-4">
              <ul className="space-y-2 text-[13px] text-muted">
                <li>
                  Leia a{" "}
                  <Link href="/privacidade" className="font-medium text-primary hover:underline">
                    Política de privacidade
                  </Link>{" "}
                  e a{" "}
                  <Link href="/cookies" className="font-medium text-primary hover:underline">
                    Política de cookies
                  </Link>
                  .
                </li>
                <li>
                  Para baixar seus lançamentos, use “Exportar CSV” em{" "}
                  <Link href="/relatorios" className="font-medium text-primary hover:underline">
                    Relatórios
                  </Link>
                  .
                </li>
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[13px] text-muted">Apague sua conta e seus dados de forma definitiva.</p>
                <DeleteAccountDialog
                  trigger={
                    <Button variant="danger-ghost" size="sm">
                      Excluir minha conta
                    </Button>
                  }
                />
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          {groups.map((g) => (
            <Card key={g.kind} className="overflow-hidden">
              <CardHeader
                title={g.title}
                description={`Espaço: ${ctx.space.name}${ctx.isHost ? "" : " · apenas o host edita ou exclui"}`}
                action={
                  <CategoryDialog
                    kind={g.kind}
                    trigger={
                      <Button size="sm" variant="outline">
                        <Plus />
                        Nova
                      </Button>
                    }
                  />
                }
              />
              <ul className="mt-3 divide-y divide-border">
                {g.items.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-2.5">
                    <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                    <Badge className="tabular">{c._count.transactions} lanç.</Badge>
                    {ctx.isHost ? (
                      <CategoryActions category={{ id: c.id, name: c.name, kind: c.kind, icon: c.icon, color: c.color }} />
                    ) : (
                      <span className="size-8" />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
