-- Trusty tools and no Wooden Armor (docs/design/skills.md SKILL-20). Data only: no table changes, and the code already live works on it.
-- Wooden Armor ('armor') goes from everywhere, with nothing given back (the user's choice, 2026-12-28). The six Wooden tools become Trusty and keep
-- their ids: a farm keeps one of each, whole again, with no rune. Any in a guild chest or an unopened gift go, since none can be there.
DELETE FROM `inventory` WHERE `item_id` = 'armor';
--> statement-breakpoint
UPDATE `inventory` SET `quantity` = 1 WHERE `item_id` IN ('fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
UPDATE `tool_picks` SET `item_id` = NULL, `tool_id` = NULL WHERE `item_id` = 'armor';
--> statement-breakpoint
UPDATE `tool_picks` SET `tool_id` = NULL WHERE `item_id` IN ('fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
DELETE FROM `tools` WHERE `item_id` IN ('armor', 'fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
DELETE FROM `guild_chest_tools` WHERE `item_id` IN ('armor', 'fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
DELETE FROM `guild_chest` WHERE `item_id` IN ('armor', 'fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
DELETE FROM `gift_tools` WHERE `item_id` IN ('armor', 'fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
--> statement-breakpoint
DELETE FROM `gifts` WHERE `item_id` IN ('armor', 'fishing-pole', 'pickaxe', 'axe', 'watering-can', 'sword', 'milk-pail');
