"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CircleCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import type { DesktopPlatform } from "@/lib/desktop-release";

/**
 * Botão "Instalar o app", o mesmo em todo o site:
 * - celular (Android e iPhone): instala pelo navegador (PWA);
 * - computador (Windows, Mac e Linux): baixa o instalador (.exe, .dmg, .deb).
 *
 * O manifesto do PWA só é ligado no celular (ver INSTALL_SCRIPT em
 * src/lib/pwa.ts), então o navegador do computador não oferece a instalação.
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
    __appInstalled?: boolean;
  }
}

type Platform = "android" | "ios" | "windows" | "mac" | "linux" | "other";

/** O app de computador (pasta desktop/) acrescenta esta marca ao user agent. */
const DESKTOP_APP_MARK = "ProsperaSystemDesktop/";
const STANDALONE_QUERY = "(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Windows/.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac";
  if (/CrOS/.test(ua)) return "other";
  if (/Linux|X11/.test(ua)) return "linux";
  return "other";
}

/** desktop: no app de computador · standalone: no app instalado pelo celular · installed: acabou de instalar */
type Status = "desktop" | "standalone" | "installed" | "browser";

function getStatus(): Status {
  if (navigator.userAgent.includes(DESKTOP_APP_MARK)) return "desktop";
  if (matchMedia(STANDALONE_QUERY).matches || (navigator as Navigator & { standalone?: boolean }).standalone) {
    return "standalone";
  }
  return window.__appInstalled ? "installed" : "browser";
}

function subscribe(onChange: () => void) {
  const mq = matchMedia(STANDALONE_QUERY);
  window.addEventListener("installprompt-change", onChange);
  mq.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("installprompt-change", onChange);
    mq.removeEventListener("change", onChange);
  };
}

const noopSubscribe = () => () => {};

export function useInstallState() {
  const status = useSyncExternalStore(subscribe, getStatus, () => "browser" as const);
  const platform = useSyncExternalStore(noopSubscribe, detectPlatform, () => "other" as const);
  return { status, platform };
}

/** Mac com Apple Silicon ou Intel? Chrome e Edge informam; nos outros, tenta pela placa de vídeo. */
async function detectMacChip(): Promise<"mac-arm" | "mac-intel" | null> {
  const uaData = (navigator as Navigator & {
    userAgentData?: { getHighEntropyValues: (hints: string[]) => Promise<{ architecture?: string }> };
  }).userAgentData;
  try {
    const { architecture } = (await uaData?.getHighEntropyValues(["architecture"])) ?? {};
    if (architecture === "arm") return "mac-arm";
    if (architecture === "x86") return "mac-intel";
  } catch {
    // sem a informação: tenta a próxima forma
  }
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const renderer = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (/Apple M\d/i.test(renderer)) return "mac-arm";
    if (/Intel|AMD|Radeon|NVIDIA/i.test(renderer)) return "mac-intel";
  } catch {
    // WebGL indisponível
  }
  return null;
}

function startDownload(file: DesktopPlatform) {
  // O endereço redireciona para o arquivo; a página continua aberta.
  window.location.assign(`/baixar/${file}`);
}

type Sheet =
  | { kind: "android" | "ios" }
  | { kind: "windows" }
  | { kind: "mac"; file: "mac-arm" | "mac-intel"; guessed: boolean }
  | { kind: "linux"; file: "linux-deb" | "linux-appimage" };

const SHEET_SUBTITLE: Record<Sheet["kind"], string> = {
  android: "Pelo navegador, sem loja de aplicativos",
  ios: "Pelo Safari, sem App Store",
  windows: "Windows · arquivo .exe",
  mac: "Mac · arquivo .dmg",
  linux: "Linux",
};

/**
 * Botão "Instalar o app". Some dentro do app (de computador ou instalado no
 * celular). No computador baixa o instalador certo e mostra os próximos passos.
 */
export function InstallAppButton({
  className,
  variant = "outline",
  size = "sm",
}: {
  className?: string;
  variant?: "primary" | "outline" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
}) {
  const { status, platform } = useInstallState();
  const [sheet, setSheet] = useState<Sheet | null>(null);

  if (status === "desktop" || status === "standalone") return null;

  async function install() {
    switch (platform) {
      case "android": {
        const event = window.__installPrompt;
        if (!event) return setSheet({ kind: "android" });
        window.__installPrompt = null; // o mesmo evento só pode ser usado uma vez
        await event.prompt();
        await event.userChoice.catch(() => null);
        window.dispatchEvent(new Event("installprompt-change"));
        return;
      }
      case "ios":
        return setSheet({ kind: "ios" });
      case "windows":
        startDownload("windows");
        return setSheet({ kind: "windows" });
      case "mac": {
        const chip = await detectMacChip();
        const file = chip ?? "mac-arm"; // a maioria dos Macs desde 2020 tem Apple Silicon
        startDownload(file);
        return setSheet({ kind: "mac", file, guessed: chip === null });
      }
      case "linux":
        startDownload("linux-deb");
        return setSheet({ kind: "linux", file: "linux-deb" });
      default:
        window.location.assign("/baixar");
    }
  }

  const mobileSheet = sheet?.kind === "android" || sheet?.kind === "ios";
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={install}>
        <Download />
        Instalar o app
      </Button>
      <Modal
        open={sheet !== null}
        onClose={() => setSheet(null)}
        title={mobileSheet ? "Instalar no celular" : "Baixando o Prospéra System"}
        description={sheet ? SHEET_SUBTITLE[sheet.kind] : undefined}
        size="sm"
      >
        {sheet ? <SheetContent sheet={sheet} onChange={setSheet} /> : null}
      </Modal>
    </>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 text-[14px] text-fg marker:text-muted">{children}</ol>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-4 border-t border-border pt-4 text-[13px] text-muted">{children}</p>;
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="cursor-pointer font-medium text-primary hover:underline">
      {children}
    </button>
  );
}

function SheetContent({ sheet, onChange }: { sheet: Sheet; onChange: (sheet: Sheet) => void }) {
  switch (sheet.kind) {
    case "android":
      return (
        <Steps>
          <li>
            Abra o menu do navegador (<strong>⋮</strong>, no canto de cima).
          </li>
          <li>
            Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
          </li>
          <li>O Prospéra System aparece junto com os seus outros aplicativos.</li>
        </Steps>
      );
    case "ios":
      return (
        <Steps>
          <li>
            Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima), na barra do Safari.
          </li>
          <li>
            Role e toque em <strong>Adicionar à Tela de Início</strong>.
          </li>
          <li>
            Toque em <strong>Adicionar</strong>. O app aparece na sua Tela de Início.
          </li>
        </Steps>
      );
    case "windows":
      return (
        <>
          <Steps>
            <li>
              Quando o download terminar, abra o arquivo <strong>Prospera-System-Setup.exe</strong>.
            </li>
            <li>
              Se aparecer “O Windows protegeu o computador”, clique em <strong>Mais informações</strong> e depois em{" "}
              <strong>Executar assim mesmo</strong>.
            </li>
            <li>O app abre sozinho e fica no menu Iniciar e na área de trabalho.</li>
          </Steps>
          <Note>
            O download não começou? <TextButton onClick={() => startDownload("windows")}>Baixar de novo</TextButton>.
          </Note>
        </>
      );
    case "mac": {
      const other = sheet.file === "mac-arm" ? "mac-intel" : "mac-arm";
      return (
        <>
          <Steps>
            <li>
              Abra o arquivo <strong>.dmg</strong> e arraste o Prospéra System para <strong>Aplicativos</strong>.
            </li>
            <li>
              Abra o app. Se o Mac disser que não pôde verificar o app, clique em <strong>OK</strong>, vá em{" "}
              <strong>Ajustes do Sistema → Privacidade e Segurança</strong> e clique em <strong>Abrir Mesmo Assim</strong>.
            </li>
          </Steps>
          <Note>
            Esta é a versão para Mac com{" "}
            {sheet.file === "mac-arm" ? "Apple Silicon (M1 ou mais novo)" : "processador Intel"}
            {sheet.guessed ? ", a mais comum" : ""}. Seu Mac tem {other === "mac-intel" ? "processador Intel" : "chip Apple M"}?{" "}
            <TextButton
              onClick={() => {
                startDownload(other);
                onChange({ kind: "mac", file: other, guessed: false });
              }}
            >
              Baixar esta versão
            </TextButton>
            .
          </Note>
        </>
      );
    }
    case "linux":
      return sheet.file === "linux-deb" ? (
        <>
          <Steps>
            <li>
              Abra o arquivo <strong>Prospera-System-linux.deb</strong> para instalar pela central de aplicativos (Ubuntu,
              Debian, Mint, Pop!_OS).
            </li>
            <li>Procure “Prospéra System” nos seus aplicativos.</li>
          </Steps>
          <Note>
            Usa outra distribuição (Fedora, Arch…)?{" "}
            <TextButton
              onClick={() => {
                startDownload("linux-appimage");
                onChange({ kind: "linux", file: "linux-appimage" });
              }}
            >
              Baixe o AppImage
            </TextButton>
            .
          </Note>
        </>
      ) : (
        <>
          <Steps>
            <li>
              Clique com o botão direito em <strong>Prospera-System-linux.AppImage</strong> → Propriedades → marque{" "}
              <strong>Permitir executar como programa</strong>.
            </li>
            <li>Abra o arquivo com dois cliques.</li>
          </Steps>
          <Note>
            O download não começou? <TextButton onClick={() => startDownload("linux-appimage")}>Baixar de novo</TextButton>.
          </Note>
        </>
      );
  }
}

/** Conteúdo do cartão "Instalar o app", nas Configurações. */
export function InstallAppPanel({ className }: { className?: string }) {
  const { status, platform } = useInstallState();

  if (status !== "browser") {
    return (
      <div className={cn("space-y-2", className)}>
        <p className="flex items-center gap-2 text-[13px] font-medium text-primary">
          <CircleCheck className="size-4" />
          {status === "desktop"
            ? "Você está usando o app do computador."
            : status === "standalone"
              ? "Você está usando o app instalado."
              : "App instalado! Ele já está junto com os seus aplicativos."}
        </p>
        <p className="text-[13px] text-muted">Ele abre o site direto, então está sempre na versão mais nova.</p>
      </div>
    );
  }

  const mobile = platform === "android" || platform === "ios";
  return (
    <div className={cn("space-y-4", className)}>
      <p className="text-[13px] text-muted">
        {mobile
          ? "Instale pelo navegador para abrir com um toque, direto da tela inicial, como um aplicativo."
          : "Baixe o instalador para usar como um programa, com ícone na área de trabalho, no menu Iniciar ou no Dock e janela própria."}{" "}
        Seus dados continuam os mesmos.
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <InstallAppButton variant="primary" size="md" />
        {mobile ? null : (
          <Link href="/baixar" className="text-[13px] font-medium text-primary hover:underline">
            Ver todas as versões
          </Link>
        )}
      </div>
    </div>
  );
}

/** Celular: registra o service worker (página "sem internet" do app). Computador: remove o de versões anteriores. */
export function ServiceWorkerSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const platform = detectPlatform();
    if (platform === "android" || platform === "ios") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((registration) => registration.unregister()))
        .catch(() => {});
    }
  }, []);
  return null;
}
