import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeInviteCode } from "@/lib/spaces";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { JoinFamilyForm } from "@/components/family/family-forms";
import { billingEnabled } from "@/lib/billing/config";
import { resolveAccess } from "@/lib/billing/access";

export const metadata: Metadata = { title: "Convite para família" };

export default async function InvitePage({ params }: PageProps<"/convite/[code]">) {
  const { code: raw } = await params;
  const code = normalizeInviteCode(decodeURIComponent(raw));
  const [user, family] = await Promise.all([
    getCurrentUser(),
    db.space.findFirst({
      where: { inviteCode: code, type: "FAMILY" },
      include: {
        plan: true,
        memberships: { include: { user: { select: { name: true } } }, orderBy: { joinedAt: "asc" } },
      },
    }),
  ]);
  const host = family?.memberships.find((m) => m.role === "HOST")?.user.name;
  const acceptsMembers = family ? resolveAccess(family.plan, billingEnabled()).premium : false;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <Card className="w-full max-w-md p-7 text-center">
        {family ? (
          <>
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Users className="size-6" />
            </span>
            <p className="mt-5 text-sm text-muted">Você foi convidado(a) para a família</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{family.name}</h1>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-muted">
              <Crown className="size-3.5" /> Host: {host ?? "—"} · {family.memberships.length} membro(s)
            </p>
            <div className="mt-7 text-left">
              {!acceptsMembers ? (
                <p className="rounded-xl bg-surface-2 px-4 py-3 text-center text-[13px] text-muted">
                  Esta família ainda não está no plano Premium, então não pode receber membros. Peça para {host ?? "o host"}{" "}
                  assinar e tente de novo.
                </p>
              ) : user ? (
                <JoinFamilyForm defaultCode={code} />
              ) : (
                <div className="flex flex-col gap-2">
                  <ButtonLink href={`/cadastro?convite=${encodeURIComponent(code)}`} size="lg">
                    Criar conta e entrar
                  </ButtonLink>
                  <ButtonLink href={`/entrar?next=${encodeURIComponent(`/convite/${code}`)}`} variant="outline" size="lg">
                    Já tenho conta
                  </ButtonLink>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Convite inválido</h1>
            <p className="mt-2 text-sm text-muted">Este código não existe ou foi desativado pelo host. Peça um novo convite.</p>
            <ButtonLink href="/" variant="outline" className="mt-6">
              Voltar ao início
            </ButtonLink>
          </>
        )}
      </Card>
      <SiteFooter layout="stack" className="mt-10" />
    </div>
  );
}
