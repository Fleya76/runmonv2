-- CreateEnum
CREATE TYPE "strava_import_status" AS ENUM ('pending', 'importing', 'done', 'skipped', 'failed');

-- CreateTable
CREATE TABLE "strava_connections" (
    "player_id" UUID NOT NULL,
    "athlete_id" BIGINT NOT NULL,
    "athlete_name" TEXT,
    "scope" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "connected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_sync_at" TIMESTAMPTZ(3),

    CONSTRAINT "strava_connections_pkey" PRIMARY KEY ("player_id")
);

-- CreateTable
CREATE TABLE "strava_auth_states" (
    "state_hash" TEXT NOT NULL,
    "player_id" UUID NOT NULL,
    "return_url" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "strava_auth_states_pkey" PRIMARY KEY ("state_hash")
);

-- CreateTable
CREATE TABLE "strava_imports" (
    "id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "strava_activity_id" BIGINT NOT NULL,
    "status" "strava_import_status" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimed_at" TIMESTAMPTZ(3),
    "not_before" TIMESTAMPTZ(3),
    "activity_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "strava_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "strava_connections_athlete_id_key" ON "strava_connections"("athlete_id");

-- CreateIndex
CREATE INDEX "strava_auth_states_expires_at_idx" ON "strava_auth_states"("expires_at");

-- CreateIndex
CREATE INDEX "strava_imports_status_created_at_idx" ON "strava_imports"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "strava_imports_player_id_strava_activity_id_key" ON "strava_imports"("player_id", "strava_activity_id");

-- AddForeignKey
ALTER TABLE "strava_connections" ADD CONSTRAINT "strava_connections_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strava_auth_states" ADD CONSTRAINT "strava_auth_states_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strava_imports" ADD CONSTRAINT "strava_imports_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas exprimer les CHECK).
ALTER TABLE "strava_imports" ADD CONSTRAINT "strava_imports_attempts_check" CHECK ("attempts" >= 0);
