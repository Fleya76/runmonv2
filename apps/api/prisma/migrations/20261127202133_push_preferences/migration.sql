-- AlterTable
ALTER TABLE "players" ADD COLUMN     "push_muted" TEXT[] DEFAULT ARRAY[]::TEXT[];
