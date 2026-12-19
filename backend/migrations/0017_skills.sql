-- Skills, docs/specs/053-skills.md. Never edit this file once applied; add a new migration instead.
-- Additive only: a new table older code doesn't read. A missing row means level 1 with 0 XP.

CREATE TABLE `skills` (
  `farm_id` text NOT NULL,
  `skill` text NOT NULL,
  `xp` integer NOT NULL DEFAULT 0,
  PRIMARY KEY (`farm_id`, `skill`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
