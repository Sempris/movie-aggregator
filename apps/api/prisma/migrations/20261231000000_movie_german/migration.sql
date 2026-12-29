-- German title, description, poster and trailer, from TMDB. NULL texts fall back to English.
-- german_fetched_at stays NULL until the details were asked for in German; the background backfill
-- does that for every title already stored.

-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "title_de" TEXT,
ADD COLUMN     "overview_de" TEXT,
ADD COLUMN     "poster_path_de" TEXT,
ADD COLUMN     "trailer_key_de" TEXT,
ADD COLUMN     "trailer_name_de" TEXT,
ADD COLUMN     "german_fetched_at" TIMESTAMP(3);
