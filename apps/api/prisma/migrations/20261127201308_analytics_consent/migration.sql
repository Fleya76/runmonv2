-- AlterTable
ALTER TABLE "players" ADD COLUMN     "analytics_consent" BOOLEAN,
ADD COLUMN     "analytics_consent_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "player_active_days" (
    "player_id" UUID NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "player_active_days_pkey" PRIMARY KEY ("player_id","day")
);

-- CreateIndex
CREATE INDEX "player_active_days_day_idx" ON "player_active_days"("day");

-- AddForeignKey
ALTER TABLE "player_active_days" ADD CONSTRAINT "player_active_days_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
