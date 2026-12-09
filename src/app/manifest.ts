import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/**
 * Manifesto do app instalável (PWA): permite instalar o site no computador
 * (Chrome, Edge) e no celular, com janela própria e ícone no sistema.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE.name,
    short_name: "Prospéra",
    description: "Controle financeiro pessoal e familiar: contas, cartões, orçamento, metas e relatórios.",
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f6f6f7",
    theme_color: "#f6f6f7",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Atalhos ao clicar com o botão direito no ícone do app (barra de tarefas, Dock).
    shortcuts: [
      { name: "Despesas", url: "/despesas" },
      { name: "Receitas", url: "/receitas" },
      { name: "Cartões", url: "/cartoes" },
      { name: "Relatórios", url: "/relatorios" },
    ],
  };
}
