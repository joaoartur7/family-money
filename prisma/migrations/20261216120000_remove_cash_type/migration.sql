-- "Dinheiro vivo" saiu: o que foi cadastrado assim vira Carteira.
UPDATE "Account" SET "type" = 'WALLET' WHERE "type" = 'CASH';

-- AlterEnum
BEGIN;
CREATE TYPE "AccountType_new" AS ENUM ('CHECKING', 'SAVINGS', 'INVESTMENT', 'WALLET', 'OTHER', 'PIGGY_BANK');
ALTER TABLE "public"."Account" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "Account" ALTER COLUMN "type" TYPE "AccountType_new" USING ("type"::text::"AccountType_new");
ALTER TYPE "AccountType" RENAME TO "AccountType_old";
ALTER TYPE "AccountType_new" RENAME TO "AccountType";
DROP TYPE "public"."AccountType_old";
ALTER TABLE "Account" ALTER COLUMN "type" SET DEFAULT 'CHECKING';
COMMIT;
