import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Padrão local, para que `npm install` (prisma generate) funcione antes de criar o .env.
    url: process.env.DATABASE_URL ?? "file:./dev.db",
  },
});
