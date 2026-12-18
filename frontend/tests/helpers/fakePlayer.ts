import { vi } from "vitest";

/** A signed-in player with a farm; `db` false makes the farm closed. */
export function fakePlayerServer({ db = true, farmName = "Bramble Farm" } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: farmName, iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (url === "/api/v1/health") return Response.json({ ok: true, db });
      throw new Error(`unexpected ${url}`);
    }),
  );
}
