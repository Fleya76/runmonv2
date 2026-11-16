-- CreateEnum
CREATE TYPE "push_platform" AS ENUM ('ios', 'android');

-- CreateEnum
CREATE TYPE "push_status" AS ENUM ('pending', 'sending', 'sent', 'skipped', 'failed');

-- CreateTable
CREATE TABLE "push_devices" (
    "id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "push_platform" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_notifications" (
    "id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "url" TEXT,
    "status" "push_status" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimed_at" TIMESTAMPTZ(3),
    "sent_at" TIMESTAMPTZ(3),
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");

-- CreateIndex
CREATE INDEX "push_devices_player_id_idx" ON "push_devices"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "push_notifications_dedupe_key_key" ON "push_notifications"("dedupe_key");

-- CreateIndex
CREATE INDEX "push_notifications_status_created_at_idx" ON "push_notifications"("status", "created_at");

-- CreateIndex
CREATE INDEX "push_notifications_player_id_kind_created_at_idx" ON "push_notifications"("player_id", "kind", "created_at");

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_notifications" ADD CONSTRAINT "push_notifications_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas exprimer les CHECK).
ALTER TABLE "push_notifications" ADD CONSTRAINT "push_notifications_attempts_check" CHECK ("attempts" >= 0);
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_token_check" CHECK ("token" ~ '^Expo(nent)?PushToken\[[^\]]+\]$');
