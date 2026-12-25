-- XP is ten times what it was, docs/design/skills.md (SKILL-2, SKILL-19). Never edit this file once applied; add a new migration instead.
-- Additive only: `gained` is XP earned since, and what's in `xp` counts ten times. So old code, which only knows `xp`, never sees more
-- XP than there is, and levels nobody up while the new code goes live.

ALTER TABLE `skills` ADD COLUMN `gained` integer NOT NULL DEFAULT 0;
