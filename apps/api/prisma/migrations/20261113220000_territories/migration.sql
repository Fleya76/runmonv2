-- CreateEnum
CREATE TYPE "ai_profile" AS ENUM ('aggressive', 'attrition', 'counter');

-- CreateEnum
CREATE TYPE "siege_status" AS ENUM ('pending', 'won', 'lost');

-- AlterEnum
ALTER TYPE "battle_mode" ADD VALUE 'siege';

-- AlterEnum
ALTER TYPE "battle_result" ADD VALUE 'won';

-- AlterTable
ALTER TABLE "battles" ADD COLUMN     "opponent_profile" "ai_profile" NOT NULL DEFAULT 'aggressive',
ADD COLUMN     "siege_id" UUID;

-- CreateTable
CREATE TABLE "zones" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "defender_creature_id" UUID,
    "ai_profile" "ai_profile" NOT NULL DEFAULT 'aggressive',
    "shield_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cells" (
    "h3" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "zone_id" UUID,
    "captured_at" TIMESTAMPTZ(3) NOT NULL,
    "last_run_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cells_pkey" PRIMARY KEY ("h3")
);

-- CreateTable
CREATE TABLE "sieges" (
    "id" UUID NOT NULL,
    "zone_id" UUID,
    "attacker_id" UUID NOT NULL,
    "defender_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "cells" TEXT[],
    "status" "siege_status" NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "sieges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "zones_owner_id_idx" ON "zones"("owner_id");

-- CreateIndex
CREATE INDEX "cells_owner_id_idx" ON "cells"("owner_id");

-- CreateIndex
CREATE INDEX "cells_zone_id_idx" ON "cells"("zone_id");

-- CreateIndex
CREATE INDEX "sieges_attacker_id_status_idx" ON "sieges"("attacker_id", "status");

-- CreateIndex
CREATE INDEX "sieges_defender_id_created_at_idx" ON "sieges"("defender_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "sieges_zone_id_attacker_id_created_at_idx" ON "sieges"("zone_id", "attacker_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "battles_siege_id_key" ON "battles"("siege_id");

-- AddForeignKey
ALTER TABLE "battles" ADD CONSTRAINT "battles_siege_id_fkey" FOREIGN KEY ("siege_id") REFERENCES "sieges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zones" ADD CONSTRAINT "zones_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zones" ADD CONSTRAINT "zones_defender_creature_id_fkey" FOREIGN KEY ("defender_creature_id") REFERENCES "creatures"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cells" ADD CONSTRAINT "cells_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cells" ADD CONSTRAINT "cells_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_attacker_id_fkey" FOREIGN KEY ("attacker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_defender_id_fkey" FOREIGN KEY ("defender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Contraintes à la main (Prisma ne sait pas les exprimer), voir schema.prisma.
-- Les nouvelles valeurs d'enum ('siege', 'won') ne servent pas ici : elles ne sont
-- utilisables qu'après la transaction qui les ajoute.
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_resolution_consistent" CHECK (("status" = 'pending') = ("resolved_at" IS NULL));
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_has_cells" CHECK (cardinality("cells") > 0);
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_expires_after_creation" CHECK ("expires_at" > "created_at");
ALTER TABLE "sieges" ADD CONSTRAINT "sieges_distinct_players" CHECK ("attacker_id" <> "defender_id");
ALTER TABLE "cells" ADD CONSTRAINT "cells_run_after_capture" CHECK ("last_run_at" >= "captured_at");
-- Un combat naît d'une rencontre ou d'un siège, jamais des deux.
ALTER TABLE "battles" ADD CONSTRAINT "battles_single_origin" CHECK (num_nonnulls("drop_id", "siege_id") <= 1);
