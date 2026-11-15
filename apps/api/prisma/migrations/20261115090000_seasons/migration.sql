-- AlterTable
ALTER TABLE "league_profiles" ADD COLUMN     "last_season" INTEGER,
ADD COLUMN     "last_season_rating" INTEGER,
ADD COLUMN     "season" INTEGER NOT NULL DEFAULT floor((date_part('epoch'::text, now()) - (345600)::double precision) / (4838400)::double precision);

-- CreateTable
CREATE TABLE "legendary_claims" (
    "player_id" UUID NOT NULL,
    "season" INTEGER NOT NULL,
    "creature_id" UUID,
    "claimed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legendary_claims_pkey" PRIMARY KEY ("player_id","season")
);

-- AddForeignKey
ALTER TABLE "legendary_claims" ADD CONSTRAINT "legendary_claims_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

