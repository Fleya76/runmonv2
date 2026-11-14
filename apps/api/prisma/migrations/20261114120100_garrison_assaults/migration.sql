-- AlterTable
ALTER TABLE "battles" ADD COLUMN     "assault_id" UUID;

-- AlterTable
ALTER TABLE "zones" ADD COLUMN     "garrison" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "garrison_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "assaults" (
    "id" UUID NOT NULL,
    "zone_id" UUID,
    "attacker_id" UUID NOT NULL,
    "defender_id" UUID NOT NULL,
    "result" "duel_result",
    "damage" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "assaults_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "assaults_attacker_id_created_at_idx" ON "assaults"("attacker_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "assaults_defender_id_created_at_idx" ON "assaults"("defender_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "assaults_zone_id_created_at_idx" ON "assaults"("zone_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "battles_assault_id_key" ON "battles"("assault_id");

-- AddForeignKey
ALTER TABLE "battles" ADD CONSTRAINT "battles_assault_id_fkey" FOREIGN KEY ("assault_id") REFERENCES "assaults"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_attacker_id_fkey" FOREIGN KEY ("attacker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_defender_id_fkey" FOREIGN KEY ("defender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ajouté à la main (Prisma ne sait pas exprimer les CHECK).
ALTER TABLE "zones" ADD CONSTRAINT "zones_garrison_check" CHECK ("garrison" >= 0 AND "garrison" <= 100);
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_distinct_players" CHECK ("attacker_id" <> "defender_id");
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_resolution_consistent" CHECK (("result" IS NULL) = ("resolved_at" IS NULL));
ALTER TABLE "assaults" ADD CONSTRAINT "assaults_damage_check" CHECK ("damage" >= 0);
-- Un combat a une seule origine : rencontre, siège, duel ou assaut.
ALTER TABLE "battles" DROP CONSTRAINT "battles_single_origin";
ALTER TABLE "battles" ADD CONSTRAINT "battles_single_origin" CHECK (num_nonnulls("drop_id", "siege_id", "duel_id", "assault_id") <= 1);
