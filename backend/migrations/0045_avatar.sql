-- The avatar's three colors, docs/ux/avatar.md (AVATAR-7). Never edit this file once applied; add a new migration instead.
-- Additive only: three empty columns older code never reads. Empty means the default look (AVATAR-6).

ALTER TABLE `characters` ADD COLUMN `avatar_skin` text;
--> statement-breakpoint
ALTER TABLE `characters` ADD COLUMN `avatar_hair` text;
--> statement-breakpoint
ALTER TABLE `characters` ADD COLUMN `avatar_eyes` text;
