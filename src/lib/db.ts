import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { LOCAL_DATABASE_URL, appDatabaseUrl } from "@/lib/database-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  if (appDatabaseUrl() === LOCAL_DATABASE_URL && process.env.NODE_ENV === "production") {
    console.error("Nenhuma URL de banco configurada (DATABASE_URL): usando o banco local padrão.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: appDatabaseUrl() }) });
}

/**
 * Cliente Prisma único por processo: reaproveitado entre recarregamentos em
 * desenvolvimento e entre requisições na mesma instância em produção.
 */
export const db = globalForPrisma.prisma ?? createClient();

globalForPrisma.prisma = db;
