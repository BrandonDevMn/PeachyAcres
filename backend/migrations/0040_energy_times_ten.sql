-- Energy is ten times what it was, and Watering cans last ten times as long, docs/design/player.md (PLAYER-17). Never edit this file
-- once applied; add a new migration instead.
-- Players are converted by the new code, one farmer at a time, the first time they play: 0 here means not yet. So nothing changes for
-- anyone while the old code is live.

ALTER TABLE `characters` ADD COLUMN `energy_x10` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
-- A guild chest belongs to nobody, so its used Watering cans are done here. Old code only sees more uses than usual.
UPDATE `guild_chest_tools` SET `uses_left` = `uses_left` * 10 WHERE `item_id` = 'watering-can' OR `item_id` LIKE '%-watering-can';
