import type { Metadata } from "next";
import Link from "next/link";
import { Computer, Download, Laptop, Monitor, Smartphone, ShieldCheck } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { getDesktopRelease, type DesktopPlatform, type DesktopRelease } from "@/lib/desktop-release";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Baixar o app",
  description: "Baixe o Prospéra System para Windows (.exe), Mac (.dmg) e Linux (.deb e AppImage).",
};

function sizeLabel(release: DesktopRelease | null, platform: DesktopPlatform) {
  const bytes = release?.sizes[platform];
  return bytes ? `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB` : null;
}

function DownloadButton({
  release,
  platform,
  label,
  variant = "primary",
}: {
  release: DesktopRelease | null;
  platform: DesktopPlatform;
  label: string;
  variant?: "primary" | "outline";
}) {
  const size = sizeLabel(release, platform);
  const layout = "h-auto min-h-11 w-full whitespace-normal py-2 text-center";
  if (!size) {
    return (
      <span className={cn(buttonClass("outline", "lg"), layout, "pointer-events-none opacity-60")} aria-disabled>
        <Download />
        {label}
      </span>
    );
  }
  return (
    // <a> comum: o endereço redireciona para o arquivo (não é uma página do site).
    <a href={`/baixar/${platform}`} className={cn(buttonClass(variant, "lg"), layout)}>
      <Download />
      {label}
      <span className="font-normal opacity-75">· {size}</span>
    </a>
  );
}

function PlatformCard({ icon: Icon, title, detail, children }: { icon: typeof Monitor; title: string; detail: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="!m-0 text-[17px] font-semibold">{title}</h2>
          <p className="text-[13px] text-muted">{detail}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export default async function DownloadPage() {
  const release = await getDesktopRelease();
  const published = release?.publishedAt
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: process.env.APP_TIMEZONE }).format(new Date(release.publishedAt))
    : null;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Baixe o Prospéra System</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-muted">
          Use no computador como um programa, com ícone na área de trabalho, no menu de aplicativos ou no Dock e janela
          própria. O app abre a sua conta e está sempre atualizado: as novidades do site já aparecem nele.
        </p>
        {release ? (
          <p className="mt-2 text-[13px] text-subtle">
            Versão {release.version}
            {published ? ` · publicada em ${published}` : ""}
          </p>
        ) : (
          <p className="mt-3 inline-flex rounded-lg bg-warning-soft px-3 py-1.5 text-[13px] text-warning">
            Os instaladores estão sendo preparados. Volte em alguns minutos.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <PlatformCard icon={Monitor} title="Windows" detail="Windows 10 ou 11 (64 bits)">
          <DownloadButton release={release} platform="windows" label="Baixar para Windows" />
          <p className="text-[12px] text-subtle">Arquivo .exe. Instala com dois cliques, sem pedir senha de administrador.</p>
        </PlatformCard>

        <PlatformCard icon={Laptop} title="Mac" detail="Escolha conforme o processador do seu Mac">
          <div className="space-y-2">
            <DownloadButton release={release} platform="mac-arm" label="Mac com Apple Silicon" />
            <DownloadButton release={release} platform="mac-intel" label="Mac com Intel" variant="outline" />
          </div>
          <p className="text-[12px] text-subtle">
            Arquivo .dmg. Não sabe qual é? Abra o menu Apple → Sobre Este Mac: se aparecer “Chip Apple M…” (M1 ou mais
            novo), escolha Apple Silicon; se aparecer “Processador Intel”, escolha Intel.
          </p>
        </PlatformCard>

        <PlatformCard icon={Computer} title="Linux" detail="64 bits (x86_64)">
          <div className="space-y-2">
            <DownloadButton release={release} platform="linux-deb" label="Ubuntu, Debian e Mint (.deb)" />
            <DownloadButton release={release} platform="linux-appimage" label="Outras distribuições (AppImage)" variant="outline" />
          </div>
          <p className="text-[12px] text-subtle">
            .deb: abra o arquivo para instalar pela central de aplicativos. AppImage: botão direito → Propriedades →
            Permitir executar como programa, e abra com dois cliques.
          </p>
        </PlatformCard>

        <PlatformCard icon={Smartphone} title="Celular" detail="Android e iPhone, pelo navegador">
          <p className="text-[13px] text-muted">
            Abra o site no celular, entre na sua conta e toque em <strong>Instalar o app</strong>, no menu. No Android o
            navegador instala na hora; no iPhone, toque em Compartilhar → <strong>Adicionar à Tela de Início</strong>.
          </p>
        </PlatformCard>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <h2 className="!m-0 flex items-center gap-2 text-[17px] font-semibold">
          <ShieldCheck className="size-5 text-primary" />
          Na primeira vez que abrir
        </h2>
        <p className="text-[14px] text-muted">
          O app ainda não tem a assinatura digital paga da Microsoft e da Apple, então o Windows e o Mac pedem uma
          confirmação na primeira vez. Isso é feito só uma vez. No Linux não há essa etapa.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-[14px] font-semibold">Windows</h3>
            <p className="mt-1 text-[13px] text-muted">
              Se aparecer “O Windows protegeu o computador”, clique em <strong>Mais informações</strong> e depois em{" "}
              <strong>Executar assim mesmo</strong>.
            </p>
          </div>
          <div>
            <h3 className="text-[14px] font-semibold">Mac</h3>
            <p className="mt-1 text-[13px] text-muted">
              Abra o .dmg e arraste o Prospéra System para <strong>Aplicativos</strong>. Ao abrir, se o Mac disser que não
              pôde verificar o app, clique em <strong>OK</strong>, vá em <strong>Ajustes do Sistema → Privacidade e
              Segurança</strong>, role até o fim e clique em <strong>Abrir Mesmo Assim</strong>.
            </p>
          </div>
        </div>
      </section>

      <p className="text-[13px] text-muted">
        O app só abre o site do Prospéra System. Seus dados continuam guardados na nuvem, com a mesma segurança.{" "}
        <Link href="/privacidade" className="font-medium text-primary hover:underline">
          Política de privacidade
        </Link>
        .
      </p>
    </div>
  );
}
