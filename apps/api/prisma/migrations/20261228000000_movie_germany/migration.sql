-- FSK age rating and where to watch in Germany, from TMDB. NULL until fetched; the background
-- backfill fetches it for every title already stored.

-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "germany" JSONB;
