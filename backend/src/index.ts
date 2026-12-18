import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { getDb } from "./db/client";
import type { HealthResponse } from "./shared/types";

const app = new Hono<{ Bindings: Cloudflare.Env }>();

app.get("/api/health", async (c) => {
  const db = getDb(c.env.DB);
  const row = await db.get<{ ok: number }>(sql`select 1 as ok`);
  const body: HealthResponse = { ok: true, db: row?.ok === 1 };
  return c.json(body);
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
