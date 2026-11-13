-- Un drop capturé attend encore la décision du joueur (équipe ou réserve) : il
-- n'est pas résolu, comme un drop en attente.
ALTER TABLE "drops" DROP CONSTRAINT "drops_resolution_consistent";
ALTER TABLE "drops" ADD CONSTRAINT "drops_resolution_consistent" CHECK (("status" IN ('pending', 'captured')) = ("resolved_at" IS NULL));
