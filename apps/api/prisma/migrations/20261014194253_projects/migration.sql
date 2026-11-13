-- CreateEnum
CREATE TYPE "project_status" AS ENUM ('active', 'archived');

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "project_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "projects_owner_id_id_idx" ON "projects"("owner_id", "id" DESC);

-- CreateIndex
CREATE INDEX "projects_owner_id_status_id_idx" ON "projects"("owner_id", "status", "id" DESC);

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Contraintes non exprimables dans le schéma Prisma.
-- Un même propriétaire ne peut pas avoir deux projets du même nom (casse ignorée).
CREATE UNIQUE INDEX "projects_owner_id_lower_name_key" ON "projects" ("owner_id", lower("name"));
-- Le nom est stocké nettoyé et non vide, quelle que soit l'origine de l'écriture.
ALTER TABLE "projects" ADD CONSTRAINT "projects_name_not_blank" CHECK ("name" = btrim("name") AND length("name") BETWEEN 1 AND 120);
ALTER TABLE "projects" ADD CONSTRAINT "projects_description_length" CHECK (length("description") <= 2000);
