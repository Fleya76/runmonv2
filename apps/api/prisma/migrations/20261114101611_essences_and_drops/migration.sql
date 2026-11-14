-- DropIndex
DROP INDEX "drops_activity_id_key";

-- CreateTable
CREATE TABLE "player_essences" (
    "player_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "player_essences_pkey" PRIMARY KEY ("player_id","type")
);

-- CreateIndex
CREATE INDEX "drops_activity_id_idx" ON "drops"("activity_id");

-- AddForeignKey
ALTER TABLE "player_essences" ADD CONSTRAINT "player_essences_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ajouté à la main (Prisma ne sait pas exprimer les CHECK).
-- Un solde ne descend jamais sous zéro : une dépense concurrente échoue au lieu de créer de la dette.
ALTER TABLE "player_essences" ADD CONSTRAINT "player_essences_amount_check" CHECK ("amount" >= 0);
ALTER TABLE "player_essences" ADD CONSTRAINT "player_essences_type_check" CHECK ("type" IN (
  'water', 'fire', 'plant', 'electric', 'earth', 'wind', 'dark', 'endurance', 'social', 'normal'
));
