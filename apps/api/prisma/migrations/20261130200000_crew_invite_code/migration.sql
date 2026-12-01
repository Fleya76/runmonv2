-- Code d'invitation des équipes (ADR 0034).
-- Alphabet sans ambiguïté, identique à `CREW_INVITE_ALPHABET` (@runmon/contracts) :
-- ni 0/O, 1/I/L, 5/S ni 8/B, que la police pixel du jeu confond.

-- AlterTable : la colonne naît vide, le temps de donner un code aux équipes existantes.
ALTER TABLE "crews" ADD COLUMN "invite_code" TEXT;

-- Un code par équipe existante, tiré à nouveau tant qu'il y a un doublon.
DO $$
DECLARE
  alphabet CONSTANT TEXT := 'ACDEFGHJKMNPQRTUVWXYZ234679';
BEGIN
  LOOP
    UPDATE "crews" AS c
    SET "invite_code" = (
      SELECT string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      -- `c.id` rend la sous-requête corrélée : un tirage par ligne.
      FROM generate_series(1, 6) WHERE c."id" IS NOT NULL
    )
    WHERE c."invite_code" IS NULL
       OR c."invite_code" IN (
         SELECT "invite_code" FROM "crews" GROUP BY "invite_code" HAVING count(*) > 1
       );
    EXIT WHEN NOT EXISTS (SELECT 1 FROM "crews" WHERE "invite_code" IS NULL)
      AND NOT EXISTS (
        SELECT 1 FROM "crews" GROUP BY "invite_code" HAVING count(*) > 1
      );
  END LOOP;
END $$;

ALTER TABLE "crews" ALTER COLUMN "invite_code" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "crews_invite_code_key" ON "crews"("invite_code");
