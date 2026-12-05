/** Banco local padrão (ex.: Postgres via Docker). Veja o .env.example. */
export const LOCAL_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/family_money";

/**
 * Conexão usada pela aplicação. Na Vercel com Neon, é a URL com pool (pooler).
 * Aceita também os nomes POSTGRES_* que algumas integrações criam.
 */
export function appDatabaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL || LOCAL_DATABASE_URL;
}

/** Conexão direta (sem pool), necessária para migrações e para o seed. */
export function directDatabaseUrl() {
  return (
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DIRECT_URL ||
    appDatabaseUrl()
  );
}
