-- Battles, docs/specs/039-battles.md. Never edit this file once applied; add a new migration
-- instead. Additive only: a new table, unused by older code.
-- last_request_id and last_answer let a repeated turn get its first answer again, and let the
-- statements of one D1 batch tell that this request is the one that moved the battle on.

CREATE TABLE `battles` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `enemy` text NOT NULL,
  `place_id` text NOT NULL,
  `enemy_hp` integer NOT NULL,
  `enemy_hp_max` integer NOT NULL,
  `turn` integer NOT NULL DEFAULT 0,
  `status` text NOT NULL DEFAULT 'active' CHECK (`status` IN ('active', 'won', 'fled', 'lost')),
  `last_request_id` text,
  `last_answer` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
-- At most one active battle per farm (spec 039 rule 2).
CREATE UNIQUE INDEX `battles_one_active` ON `battles` (`farm_id`) WHERE `status` = 'active';
