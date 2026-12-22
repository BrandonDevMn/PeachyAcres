-- Dog troughs, docs/design/dogs.md (DOG-9). Never edit this file once applied; add a new migration
-- instead. Additive only: columns older code doesn't read. Each dog has its own trough, so it lives on
-- the dog. Every dog already on a farm counts as fed for that farm's current day (the user's choice).

ALTER TABLE `dogs` ADD `fed_day` integer;
--> statement-breakpoint
ALTER TABLE `dogs` ADD `trough_full` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `dogs` ADD `trough_mark` text;
--> statement-breakpoint
UPDATE `dogs` SET `fed_day` = (SELECT `day_count` FROM `characters` WHERE `characters`.`farm_id` = `dogs`.`farm_id`);
