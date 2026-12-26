-- Rooms, docs/design/rooms.md. Never edit this file once applied; add a new migration instead.
-- Additive only: one new table, unused by older code. A farm has one row at most, so it's in one room at most (ROOM-3).
-- `offer` and `answer` are how two phones find each other, and hold their IP addresses (BE-18): erased as soon as they connect.

CREATE TABLE `room_seats` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `code` text NOT NULL,
  `host` integer NOT NULL,
  `build` text NOT NULL,
  `built_at` text,
  `open_until` integer,
  `expires_at` integer NOT NULL,
  `offer` text,
  `answer` text,
  `details_at` integer,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_seats_host` ON `room_seats` (`code`) WHERE `host` = 1;
--> statement-breakpoint
CREATE INDEX `room_seats_code` ON `room_seats` (`code`);
