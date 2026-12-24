-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "credits" JSONB,
ADD COLUMN     "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[];
