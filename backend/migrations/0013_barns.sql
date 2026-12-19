-- Barns, docs/specs/045-carpenter-and-barns.md. Never edit this file once applied; add a new
-- migration instead. Additive only: two columns older code doesn't read. Everyone starts with no
-- barn. `barns_mark` lets the statements of one build batch tell that this request built it.

ALTER TABLE `characters` ADD `barns` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `characters` ADD `barns_mark` text;
