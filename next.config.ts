import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App autenticado e 100% dinâmico: cada página lê a sessão do usuário,
  // então usamos a renderização dinâmica tradicional (sem Cache Components).
  cacheComponents: false,
  // Fuso usado para "hoje" e "mês atual"; exposto também aos componentes de cliente.
  env: {
    APP_TIMEZONE: process.env.APP_TIMEZONE || "America/Sao_Paulo",
  },
  // Service worker sempre atualizado (sem cache) e restrito ao próprio site.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  // Gera o relatório em PDF no servidor; as fontes do PDF vão junto no deploy.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/relatorio": ["./src/lib/report/assets/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
