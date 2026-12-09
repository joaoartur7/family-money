"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CircleCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Instalação do app (PWA). O evento `beforeinstallprompt` (Chrome e Edge) é
 * guardado por um script no <head> do layout, porque ele pode disparar antes
 * de o React carregar. Ver INSTALL_SCRIPT em src/lib/pwa.ts.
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

/** standalone: aberto como app · installed: acabou de instalar · available: dá para instalar com um clique */
type InstallStatus = "standalone" | "installed" | "available" | "unavailable";

const STANDALONE_QUERY = "(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)";

function subscribe(onChange: () => void) {
  const mq = matchMedia(STANDALONE_QUERY);
  window.addEventListener("installprompt-change", onChange);
  mq.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("installprompt-change", onChange);
    mq.removeEventListener("change", onChange);
  };
}

function getStatus(): InstallStatus {
  if (matchMedia(STANDALONE_QUERY).matches || (navigator as Navigator & { standalone?: boolean }).standalone) {
    return "standalone";
  }
  if (window.__appInstalled) return "installed";
  return window.__installPrompt ? "available" : "unavailable";
}

export function useInstallStatus() {
  return useSyncExternalStore(subscribe, getStatus, () => "unavailable" as const);
}

async function promptInstall() {
  const event = window.__installPrompt;
  if (!event) return;
  // O mesmo evento só pode ser usado uma vez.
  window.__installPrompt = null;
  await event.prompt();
  await event.userChoice.catch(() => null);
  window.dispatchEvent(new Event("installprompt-change"));
}

/** Botão "Instalar o app": só aparece quando o navegador permite instalar com um clique. */
export function InstallAppButton({
  className,
  variant = "outline",
  size = "sm",
  label = "Instalar o app",
}: {
  className?: string;
  variant?: "primary" | "outline" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const status = useInstallStatus();
  if (status !== "available") return null;
  return (
    <Button type="button" variant={variant} size={size} className={className} onClick={promptInstall}>
      <Download />
      {label}
    </Button>
  );
}

type Platform = "ios" | "android" | "mac-safari" | "firefox" | "desktop";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)) return "mac-safari";
  return "desktop";
}

const noopSubscribe = () => () => {};

const HOW_TO: Record<Platform, string> = {
  ios: "No Safari, toque em Compartilhar (o quadrado com a seta para cima) e depois em “Adicionar à Tela de Início”.",
  android: "No Chrome, abra o menu ⋮ e toque em “Instalar app” ou “Adicionar à tela inicial”.",
  "mac-safari": "No Safari, abra o menu Arquivo e escolha “Adicionar ao Dock”. No Chrome ou no Edge, use o ícone de instalar na barra de endereço.",
  firefox: "O Firefox não instala sites como app. Abra o Prospéra System no Chrome ou no Edge para instalar.",
  desktop:
    "No Chrome ou no Edge, clique no ícone de instalar na barra de endereço (à direita) ou abra o menu ⋮ do navegador e procure “Instalar”. Se o app já estiver instalado, procure “Prospéra System” no menu Iniciar, na área de trabalho ou no Launchpad.",
};

/** Conteúdo do cartão "App no computador e no celular", nas Configurações. */
export function InstallAppPanel({ className }: { className?: string }) {
  const status = useInstallStatus();
  const platform = useSyncExternalStore(noopSubscribe, detectPlatform, () => "desktop" as const);

  return (
    <div className={cn("space-y-4", className)}>
      <p className="text-[13px] text-muted">
        Instale o Prospéra System para abrir com um clique, numa janela própria, com ícone na área de trabalho, no menu
        Iniciar ou no Dock. Ele se atualiza sozinho e seus dados continuam os mesmos.
      </p>
      {status === "standalone" ? (
        <StatusLine>Você está usando o app instalado.</StatusLine>
      ) : status === "installed" ? (
        <StatusLine>App instalado! Ele já está no seu menu de aplicativos.</StatusLine>
      ) : status === "available" ? (
        <InstallAppButton variant="primary" size="md" label="Instalar o app" />
      ) : (
        <p className="rounded-xl bg-surface-2 px-3.5 py-3 text-[13px] text-fg">{HOW_TO[platform]}</p>
      )}
    </div>
  );
}

function StatusLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[13px] font-medium text-primary">
      <CircleCheck className="size-4" />
      {children}
    </p>
  );
}

/** Registra o service worker (página "sem internet" e instalação). Só em produção. */
export function ServiceWorkerSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
