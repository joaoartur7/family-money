import "dotenv/config";
import { defineConfig } from "prisma/config";
import { directDatabaseUrl } from "./src/lib/database-url";

/**
 * Configuração da CLI do Prisma (migrações, seed, studio).
 *
 * As migrações precisam de uma conexão direta com o banco. Na Vercel com Neon,
 * ela vem em DATABASE_URL_UNPOOLED; a aplicação usa DATABASE_URL (com pool).
 * O valor padrão permite rodar `npm install` (prisma generate) antes de criar o .env.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: directDatabaseUrl() },
});
