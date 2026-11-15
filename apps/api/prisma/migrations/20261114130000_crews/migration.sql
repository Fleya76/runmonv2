-- CreateEnum
CREATE TYPE "crew_role" AS ENUM ('owner', 'member');

-- CreateTable
CREATE TABLE "crews" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crew_members" (
    "crew_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "role" "crew_role" NOT NULL DEFAULT 'member',
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crew_members_pkey" PRIMARY KEY ("crew_id","player_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crew_members_player_id_key" ON "crew_members"("player_id");

-- AddForeignKey
ALTER TABLE "crew_members" ADD CONSTRAINT "crew_members_crew_id_fkey" FOREIGN KEY ("crew_id") REFERENCES "crews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crew_members" ADD CONSTRAINT "crew_members_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas exprimer les index fonctionnels ni les CHECK).
-- Deux équipes ne portent pas le même nom, sans tenir compte de la casse.
CREATE UNIQUE INDEX "crews_name_lower_key" ON "crews" (lower("name"));
ALTER TABLE "crews" ADD CONSTRAINT "crews_tag_check" CHECK ("tag" ~ '^[A-Z0-9]{2,4}$');
