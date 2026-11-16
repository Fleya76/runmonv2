-- CreateTable
CREATE TABLE "crew_exclusions" (
    "crew_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "excluded_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "crew_exclusions_pkey" PRIMARY KEY ("crew_id","player_id")
);

-- CreateIndex
CREATE INDEX "crew_exclusions_player_id_idx" ON "crew_exclusions"("player_id");

-- AddForeignKey
ALTER TABLE "crew_exclusions" ADD CONSTRAINT "crew_exclusions_crew_id_fkey" FOREIGN KEY ("crew_id") REFERENCES "crews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crew_exclusions" ADD CONSTRAINT "crew_exclusions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
