Loaded Prisma config from prisma.config.ts.

-- CreateEnum
CREATE TYPE "battle_mode" AS ENUM ('wild');

-- CreateEnum
CREATE TYPE "battle_status" AS ENUM ('active', 'finished');

-- CreateEnum
CREATE TYPE "battle_result" AS ENUM ('captured', 'escaped', 'lost', 'fled');

-- AlterEnum
-- Les nouvelles valeurs ne peuvent pas servir dans la même transaction : la
-- contrainte des drops qui les utilise est dans la migration suivante.
ALTER TYPE "drop_status" ADD VALUE 'captured';
ALTER TYPE "drop_status" ADD VALUE 'fled';

-- CreateTable
CREATE TABLE "battles" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "mode" "battle_mode" NOT NULL,
    "drop_id" UUID,
    "status" "battle_status" NOT NULL DEFAULT 'active',
    "seed" INTEGER NOT NULL,
    "rules_version" INTEGER NOT NULL,
    "clear_sky" BOOLEAN NOT NULL DEFAULT false,
    "teams" JSONB NOT NULL,
    "turns" JSONB NOT NULL DEFAULT '[]',
    "step" INTEGER NOT NULL DEFAULT 0,
    "result" "battle_result",
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "battles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "battles_drop_id_key" ON "battles"("drop_id");

-- CreateIndex
CREATE INDEX "battles_owner_id_status_idx" ON "battles"("owner_id", "status");

-- AddForeignKey
ALTER TABLE "battles" ADD CONSTRAINT "battles_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battles" ADD CONSTRAINT "battles_drop_id_fkey" FOREIGN KEY ("drop_id") REFERENCES "drops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contraintes à la main (Prisma ne sait pas les exprimer), voir schema.prisma.
ALTER TABLE "battles" ADD CONSTRAINT "battles_step_non_negative" CHECK ("step" >= 0);
-- Un combat terminé a un résultat et une date de fin ; un combat en cours a une échéance.
ALTER TABLE "battles" ADD CONSTRAINT "battles_finish_consistent" CHECK (
  ("status" = 'finished') = ("finished_at" IS NOT NULL)
  AND ("status" = 'finished') = ("result" IS NOT NULL)
  AND ("status" = 'active') = ("expires_at" IS NOT NULL)
);
