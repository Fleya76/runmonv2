-- Contraintes que Prisma ne sait pas exprimer dans le schéma : l'intégrité est
-- garantie par la base, pas seulement par le code applicatif.

-- Adresses normalisées : l'unicité de "users_email_key" vaut donc sans tenir compte de la casse.
ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized" CHECK ("email" = lower(btrim("email")));

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_expiry_after_creation" CHECK ("expires_at" > "created_at");

ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_expiry_after_creation" CHECK ("expires_at" > "created_at");
