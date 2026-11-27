-- AlterTable
ALTER TABLE "players" ADD COLUMN     "steps_enabled_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "step_hours" (
    "player_id" UUID NOT NULL,
    "hour_start" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "step_hours_pkey" PRIMARY KEY ("player_id","hour_start")
);

-- AddForeignKey
ALTER TABLE "step_hours" ADD CONSTRAINT "step_hours_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contraintes que Prisma ne sait pas exprimer (ADR 0028) : une heure plafonnée à
-- 12 000 pas (RULES.steps.maxPerHour), et qui commence pile à l'heure, quel que soit
-- le fuseau de la session.
ALTER TABLE "step_hours" ADD CONSTRAINT "step_hours_count_check" CHECK ("count" BETWEEN 0 AND 12000);
ALTER TABLE "step_hours" ADD CONSTRAINT "step_hours_hour_start_check" CHECK (mod(extract(epoch FROM "hour_start"), 3600) = 0);
