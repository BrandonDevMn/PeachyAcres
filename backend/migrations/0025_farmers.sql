-- Several farmers for one passkey, docs/design/account.md (ACCOUNT-18 to ACCOUNT-23). Never edit this
-- file once applied; add a new migration instead. Additive only: columns older code doesn't read.
-- account_id: what farmers of one passkey share. Null means the farm's own id, so every farm made
-- before this (and by older code) is an account of one. last_played_at: kept when a session moves to
-- another farmer or logs out, because "last played" (ADMIN-3) was read from the session.

ALTER TABLE `farms` ADD `account_id` text;
--> statement-breakpoint
ALTER TABLE `farms` ADD `last_played_at` integer;
--> statement-breakpoint
CREATE INDEX `farms_account` ON `farms` (`account_id`);
