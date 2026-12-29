-- Fortune runes are gone (docs/design/magic.md MAGIC-4). Data only: no table changes, and the code already live works on it.
-- The runes go from everywhere, with nothing given back, and tools that had one stay, plain again (the user's choice, 2026-12-28). Only an admin could give one.
DELETE FROM `inventory` WHERE `item_id` IN ('fortune-1', 'fortune-2', 'fortune-3');
--> statement-breakpoint
DELETE FROM `guild_chest` WHERE `item_id` IN ('fortune-1', 'fortune-2', 'fortune-3');
--> statement-breakpoint
DELETE FROM `gifts` WHERE `item_id` IN ('fortune-1', 'fortune-2', 'fortune-3');
--> statement-breakpoint
UPDATE `tools` SET `rune` = NULL WHERE `rune` LIKE 'fortune-%';
--> statement-breakpoint
UPDATE `guild_chest_tools` SET `rune` = NULL WHERE `rune` LIKE 'fortune-%';
--> statement-breakpoint
UPDATE `gift_tools` SET `rune` = NULL WHERE `rune` LIKE 'fortune-%';
