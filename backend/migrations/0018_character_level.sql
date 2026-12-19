-- Character level, docs/specs/054-character-level.md. Never edit this file once applied; add a new
-- migration instead. Additive only: one column older code doesn't read; everyone starts at 1.

ALTER TABLE `characters` ADD `level` integer NOT NULL DEFAULT 1;
