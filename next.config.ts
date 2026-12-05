import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App autenticado e 100% dinâmico: cada página lê a sessão do usuário,
  // então usamos a renderização dinâmica tradicional (sem Cache Components).
  cacheComponents: false,
  serverExternalPackages: ["better-sqlite3"],
  // Fuso usado para "hoje" e "mês atual"; exposto também aos componentes de cliente.
  env: {
    APP_TIMEZONE: process.env.APP_TIMEZONE || "America/Sao_Paulo",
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
