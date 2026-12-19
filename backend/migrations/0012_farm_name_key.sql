-- Typed names, docs/specs/047-typed-names.md. Never edit this file once applied; add a new
-- migration instead. Additive only: a column older code doesn't read, filled for the farms there
-- already (checked 2026-12-19: their names are all different), and a unique index so no two farms
-- share a name ignoring capitals. Rows older code adds have no key, which the index allows.

ALTER TABLE `farm_profiles` ADD `name_key` text;
--> statement-breakpoint
UPDATE `farm_profiles` SET `name_key` = lower(`name`);
--> statement-breakpoint
CREATE UNIQUE INDEX `farm_profiles_name_key` ON `farm_profiles` (`name_key`);
