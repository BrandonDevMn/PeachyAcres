-- Passkey sign-in. See docs/specs/002-passkey-sign-in.md. Never edit this file once applied;
-- add a new migration instead. No personal data: only random ids, public keys and hashes.

CREATE TABLE `farms` (
  `id` text PRIMARY KEY NOT NULL,
  `created_at` integer NOT NULL
);

CREATE TABLE `passkeys` (
  `credential_id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `public_key` text NOT NULL,
  `sign_count` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);

CREATE TABLE `sessions` (
  `token_hash` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `created_at` integer NOT NULL,
  `expires_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);

CREATE TABLE `auth_challenges` (
  `challenge` text PRIMARY KEY NOT NULL,
  `kind` text NOT NULL,
  `farm_id` text,
  `expires_at` integer NOT NULL
);
