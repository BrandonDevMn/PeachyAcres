-- Clothes are items, docs/ux/avatar.md (AVATAR-26, AVATAR-27). Never edit this file once applied; add a new migration instead.
-- Additive only: 0 until a farmer has their starter clothes, given the first time they play after this (routes/convert.ts), so nobody made
-- while the release goes out is missed.

ALTER TABLE `characters` ADD COLUMN `clothed` integer DEFAULT 0 NOT NULL;
