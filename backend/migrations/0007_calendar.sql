-- Calendar, docs/specs/019-calendar.md. Never edit this file once applied; add a new migration
-- instead. Additive only: every existing character starts on day 0, Sprong 01, Year 01.

ALTER TABLE `characters` ADD COLUMN `day_count` integer NOT NULL DEFAULT 0;
