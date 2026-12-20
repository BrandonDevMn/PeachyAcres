import { vi } from "vitest";

const START = { dayCount: 0, year: 1, month: "sprong", day: 1 };
const FULL = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };

/** A signed-in player with a farm; `db` false makes the farm closed. `stats` is docs/design/player.md's field, `date` docs/design/time.md's (null leaves one out). */
export function fakePlayerServer({ db = true, farmName = "Bramble Farm", stats = FULL as unknown, date = START as unknown } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", ...(stats === null ? {} : { stats }), ...(date === null ? {} : { date }) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: farmName, iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (url === "/api/v1/me/field")
        return Response.json({ slots: Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false })) });
      if (url === "/api/v1/health") return Response.json({ ok: true, db });
      throw new Error(`unexpected ${url}`);
    }),
  );
}
