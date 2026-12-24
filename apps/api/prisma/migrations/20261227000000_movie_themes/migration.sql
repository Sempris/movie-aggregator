-- Themes keep their TMDB keyword IDs so each tag can open a list of movies with that theme.
-- The plain names are dropped; the background backfill refetches themes for every title.

-- AlterTable
ALTER TABLE "movies" DROP COLUMN "keywords",
ADD COLUMN     "themes" JSONB;
