-- FSK ratings were sometimes taken from German TV airings, which hold the channel's own rating
-- (often lower than the FSK's). Clear them so the background backfill fetches them again.
UPDATE "movies" SET "germany" = NULL WHERE "germany" IS NOT NULL;
