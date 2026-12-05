/** Banco local padrão (ex.: Postgres via Docker). Veja o .env.example. */
export const LOCAL_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/family_money";

/** Conexão usada pela aplicação. Na Vercel com Neon, é a URL com pool (pooler). */
export function appDatabaseUrl() {
  return process.env.DATABASE_URL || LOCAL_DATABASE_URL;
}

/** Conexão direta (sem pool), necessária para migrações e para o seed. */
export function directDatabaseUrl() {
  return process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || appDatabaseUrl();
}
