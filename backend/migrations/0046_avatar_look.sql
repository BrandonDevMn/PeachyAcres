-- The avatar's whole outfit in one place, docs/ux/avatar.md (AVATAR-7). Never edit this file once applied; add a new migration instead.
-- Additive only: one empty column older code never reads. Until a player saves again, their colors are read from 0045's three columns.

ALTER TABLE `characters` ADD COLUMN `avatar_look` text;
