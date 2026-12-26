-- IMDb's awards summary, delivered with the OMDb ratings. Filled in on each title's next OMDb refresh.

-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "awards" TEXT;
