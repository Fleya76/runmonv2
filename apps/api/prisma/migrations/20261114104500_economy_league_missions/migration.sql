-- CreateEnum
CREATE TYPE "duel_result" AS ENUM ('won', 'lost');

-- AlterTable
ALTER TABLE "battles" ADD COLUMN     "duel_id" UUID;

-- AlterTable
ALTER TABLE "players" ADD COLUMN     "foulees" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "resource" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "league_profiles" (
    "player_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 1000,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "ai_profile" "ai_profile" NOT NULL DEFAULT 'aggressive',
    "defense_creature_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "league_profiles_pkey" PRIMARY KEY ("player_id")
);

-- CreateTable
CREATE TABLE "duels" (
    "id" UUID NOT NULL,
    "attacker_id" UUID NOT NULL,
    "defender_id" UUID NOT NULL,
    "ranked" BOOLEAN NOT NULL,
    "result" "duel_result",
    "rating_delta" INTEGER NOT NULL DEFAULT 0,
    "attacker_rating" INTEGER NOT NULL,
    "defender_rating" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "duels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_missions" (
    "player_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "slot" SMALLINT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "rerolled" BOOLEAN NOT NULL DEFAULT false,
    "claimed_at" TIMESTAMPTZ(3),

    CONSTRAINT "daily_missions_pkey" PRIMARY KEY ("player_id","day","slot")
);

-- CreateIndex
CREATE INDEX "ledger_entries_player_id_resource_created_at_idx" ON "ledger_entries"("player_id", "resource", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_player_id_key_key" ON "ledger_entries"("player_id", "key");

-- CreateIndex
CREATE INDEX "league_profiles_rating_idx" ON "league_profiles"("rating");

-- CreateIndex
CREATE INDEX "duels_attacker_id_created_at_idx" ON "duels"("attacker_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "duels_defender_id_created_at_idx" ON "duels"("defender_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "battles_duel_id_key" ON "battles"("duel_id");

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "league_profiles" ADD CONSTRAINT "league_profiles_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duels" ADD CONSTRAINT "duels_attacker_id_fkey" FOREIGN KEY ("attacker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duels" ADD CONSTRAINT "duels_defender_id_fkey" FOREIGN KEY ("defender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_missions" ADD CONSTRAINT "daily_missions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battles" ADD CONSTRAINT "battles_duel_id_fkey" FOREIGN KEY ("duel_id") REFERENCES "duels"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas exprimer les CHECK).
ALTER TABLE "players" ADD CONSTRAINT "players_foulees_check" CHECK ("foulees" >= 0);
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_resource_check" CHECK ("resource" IN ('foulees', 'home_xp'));
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_amount_check" CHECK ("amount" <> 0);
ALTER TABLE "league_profiles" ADD CONSTRAINT "league_profiles_counters_check" CHECK ("wins" >= 0 AND "losses" >= 0 AND "rating" >= 0);
ALTER TABLE "league_profiles" ADD CONSTRAINT "league_profiles_defense_size_check" CHECK (cardinality("defense_creature_ids") <= 3);
ALTER TABLE "duels" ADD CONSTRAINT "duels_distinct_players" CHECK ("attacker_id" <> "defender_id");
ALTER TABLE "duels" ADD CONSTRAINT "duels_resolution_consistent" CHECK (("result" IS NULL) = ("resolved_at" IS NULL));
ALTER TABLE "daily_missions" ADD CONSTRAINT "daily_missions_slot_check" CHECK ("slot" >= 0);
-- Un combat a une seule origine : rencontre, siège ou duel.
ALTER TABLE "battles" DROP CONSTRAINT "battles_single_origin";
ALTER TABLE "battles" ADD CONSTRAINT "battles_single_origin" CHECK (num_nonnulls("drop_id", "siege_id", "duel_id") <= 1);
