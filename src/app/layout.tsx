import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ServiceWorkerSetup } from "@/components/pwa/install-app";
import { Toaster } from "@/components/ui/toast";
import { INSTALL_SCRIPT } from "@/lib/pwa";

export const metadata: Metadata = {
  title: {
    default: "PrósperaSystem",
    template: "%s · PrósperaSystem",
  },
  description: "Controle financeiro pessoal e familiar: contas, cartões, orçamento, metas e relatórios.",
  applicationName: "PrósperaSystem",
  // iPhone/iPad: ao adicionar à Tela de Início, abre como app (sem a barra do Safari).
  appleWebApp: { capable: true, title: "PrósperaSystem", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0d" },
  ],
};

// Aplica o tema salvo antes da primeira pintura (evita "piscar" o tema errado).
const themeScript = `(function(){try{var t=localStorage.getItem("fm-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-theme="light"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <Toaster />
        <ServiceWorkerSetup />
      </body>
    </html>
  );
}
