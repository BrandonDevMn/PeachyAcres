-- Inventory. See docs/specs/008-inventory.md. Never edit this file once applied; add a new
-- migration instead. Drops the empty placeholder tables from 0001 (deleted farming spec),
-- including its old `inventory`, then creates the real one, tied to farms.

DROP TABLE `plots`;
DROP TABLE `inventory`;
DROP TABLE `players`;

CREATE TABLE `inventory` (
  `farm_id` text NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer NOT NULL CHECK (`quantity` >= 1),
  PRIMARY KEY (`farm_id`, `item_id`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
