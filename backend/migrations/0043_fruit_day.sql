-- Plants bear fruit again and again, docs/design/farming.md (FARM-8). Never edit this file once applied; add a new migration instead.
-- Additive only: the day a plant last gave a fruit, which older code never reads. What's planted now carries on as it is (FARM-13).

ALTER TABLE `field_slots` ADD COLUMN `fruit_day` integer;
--> statement-breakpoint
ALTER TABLE `plot_slots` ADD COLUMN `fruit_day` integer;
