import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/specs/019-calendar.md, AC-1 and AC-3 (server side).

const app = createApp(() => NOW, () => 0);
const PATH = "/api/v1/me/character";
const START = { dayCount: 0, year: 1, month: "sprong", day: 1 };

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

type Body = { character: { date: unknown } };

describe("AC-1: everyone starts on Spring 01, Year 01", () => {
  it("a new character is on day 0, stored", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", PATH, cookie, { userName: "SunnyPeach42", iconId: "fox" });
    expect(((await res.json()) as Body).character.date).toEqual(START);
    const row = await env.DB.prepare("select day_count from characters where farm_id = ?").bind(await farmIdOf(cookie)).first();
    expect(row).toEqual({ day_count: 0 });
  });

  it("an existing character (saved without the column) is on day 0", async () => {
    const cookie = await signedInFarm();
    await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at) values (?, ?, ?, ?, ?)")
      .bind(await farmIdOf(cookie), "OldTimer2", "oldtimer2", "fox", NOW)
      .run();
    expect(((await (await call(app, "GET", PATH, cookie)).json()) as Body).character.date).toEqual(START);
  });
});

describe("AC-3: the response shape", () => {
  it("GET and the profile save answer the stored date", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", PATH, cookie, { userName: "MossyBadger12", iconId: "fox" });
    await env.DB.prepare("update characters set day_count = 125 where farm_id = ?").bind(await farmIdOf(cookie)).run();
    const date = { dayCount: 125, year: 2, month: "sprong", day: 6 };
    expect(((await (await call(app, "GET", PATH, cookie)).json()) as Body).character.date).toEqual(date);
    const saved = await call(app, "PATCH", PATH, cookie, { userName: "MossyBadger12", iconId: "frog" });
    expect(((await saved.json()) as Body).character.date).toEqual(date);
  });
});
