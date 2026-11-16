-- AlterTable
ALTER TABLE "duels" ADD COLUMN     "revenge_of_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "duels_revenge_of_id_key" ON "duels"("revenge_of_id");

-- AddForeignKey
ALTER TABLE "duels" ADD CONSTRAINT "duels_revenge_of_id_fkey" FOREIGN KEY ("revenge_of_id") REFERENCES "duels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

