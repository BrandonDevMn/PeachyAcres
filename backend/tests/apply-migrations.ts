import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { STARTER_CLOTHES } from "../src/shared/avatar";

// Build the real schema in the local test D1 before each test file runs.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// AVATAR-27: every farmer has three pieces of clothing from the start. Tests about anything else compare whole Bags, so here those are taken
// out as they go in. The ones about clothes call wearClothes() (helpers/session.ts) and have the game as it is.
await env.DB.exec(
  `create trigger if not exists no_starter_clothes after insert on inventory when new.quantity = 1 and new.item_id in (${STARTER_CLOTHES.map((id) => `'${id}'`).join(", ")}) begin delete from inventory where farm_id = new.farm_id and item_id = new.item_id; end`,
);
