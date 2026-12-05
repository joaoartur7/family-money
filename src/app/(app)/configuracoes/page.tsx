import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { getContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, PageHeader } from "@/components/ui/misc";
import { CategoryIcon } from "@/components/category-icon";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { CategoryActions, CategoryDialog, PasswordForm, ProfileForm } from "@/components/settings/settings-forms";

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
