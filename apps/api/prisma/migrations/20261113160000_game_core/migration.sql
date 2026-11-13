-- CreateEnum
CREATE TYPE "creature_location" AS ENUM ('team', 'reserve');

-- CreateEnum
CREATE TYPE "activity_source" AS ENUM ('app', 'strava', 'garmin');

-- CreateEnum
CREATE TYPE "activity_kind" AS ENUM ('run', 'walk');

-- CreateEnum
CREATE TYPE "activity_status" AS ENUM ('accepted', 'rejected', 'duplicate');

-- CreateEnum
CREATE TYPE "drop_status" AS ENUM ('pending', 'kept', 'released');

-- CreateTable
CREATE TABLE "players" (
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "players_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "creatures" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "species_id" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "tp_hp" INTEGER NOT NULL DEFAULT 0,
    "tp_atk" INTEGER NOT NULL DEFAULT 0,
    "tp_spd" INTEGER NOT NULL DEFAULT 0,
    "tp_def" INTEGER NOT NULL DEFAULT 0,
    "metrics" JSONB NOT NULL DEFAULT '{}',
    "location" "creature_location" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "creatures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "source" "activity_source" NOT NULL,
    "external_id" TEXT NOT NULL,
    "kind" "activity_kind" NOT NULL,
    "status" "activity_status" NOT NULL,
    "status_reason" TEXT,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3) NOT NULL,
    "duration_s" INTEGER NOT NULL,
    "raw_distance_m" INTEGER NOT NULL,
    "distance_m" INTEGER NOT NULL,
    "elevation_gain_m" INTEGER NOT NULL,
    "credited_xp" INTEGER NOT NULL,
    "categories" TEXT[],
    "weather" JSONB,
    "polyline" TEXT NOT NULL,
    "seed" BIGINT NOT NULL,
    "rules_version" INTEGER NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drops" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "species_id" TEXT NOT NULL,
    "status" "drop_status" NOT NULL DEFAULT 'pending',
    "creature_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "drops_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "creatures_owner_id_location_idx" ON "creatures"("owner_id", "location");

-- CreateIndex
CREATE INDEX "activities_owner_id_id_idx" ON "activities"("owner_id", "id" DESC);

-- CreateIndex
CREATE INDEX "activities_owner_id_started_at_idx" ON "activities"("owner_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "activities_owner_id_source_external_id_key" ON "activities"("owner_id", "source", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "drops_activity_id_key" ON "drops"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "drops_creature_id_key" ON "drops"("creature_id");

-- CreateIndex
CREATE INDEX "drops_owner_id_status_id_idx" ON "drops"("owner_id", "status", "id" DESC);

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drops" ADD CONSTRAINT "drops_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drops" ADD CONSTRAINT "drops_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drops" ADD CONSTRAINT "drops_creature_id_fkey" FOREIGN KEY ("creature_id") REFERENCES "creatures"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Contraintes non exprimables dans le schéma Prisma : l'intégrité du jeu ne
-- dépend pas seulement du code de l'API.
-- Au plus une créature active par joueur, et elle est dans l'équipe.
CREATE UNIQUE INDEX "creatures_one_active_per_owner" ON "creatures" ("owner_id") WHERE "is_active";
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_active_in_team" CHECK (NOT "is_active" OR "location" = 'team');
-- Bornes des règles de jeu (niveau 1 à 50, compteurs positifs).
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_level_range" CHECK ("level" BETWEEN 1 AND 50);
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_xp_positive" CHECK ("xp" >= 0);
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_tp_positive" CHECK ("tp_hp" >= 0 AND "tp_atk" >= 0 AND "tp_spd" >= 0 AND "tp_def" >= 0);
ALTER TABLE "activities" ADD CONSTRAINT "activities_amounts_positive" CHECK ("distance_m" >= 0 AND "raw_distance_m" >= "distance_m" AND "credited_xp" BETWEEN 0 AND "distance_m" AND "elevation_gain_m" >= 0 AND "duration_s" >= 0);
ALTER TABLE "activities" ADD CONSTRAINT "activities_time_order" CHECK ("ended_at" >= "started_at");
-- Un drop gardé pointe vers sa créature ; un drop en attente n'est pas résolu.
ALTER TABLE "drops" ADD CONSTRAINT "drops_resolution_consistent" CHECK (("status" = 'pending') = ("resolved_at" IS NULL));
