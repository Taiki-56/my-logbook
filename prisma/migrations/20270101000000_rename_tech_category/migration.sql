-- Rename in place: existing posts keep their category without any data update.
-- Code that only knows "TECH" fails on these rows, so apply this right before the release.
ALTER TYPE "Category" RENAME VALUE 'TECH' TO 'DEVLOG';
