import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import TownGrid from "../src/components/TownGrid";

// Covers docs/ux/town-screens.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

describe("TOWNUI-1: Peachyville as a grid", () => {
  it("two columns of tiles in the town's order; each reads its name and line", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
        if (url === "/api/v1/me/rocky") return Response.json({ prices: [], stock: [] });
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const grid = screen.getByRole("list", { name: "People" });
    expect(grid.className).toContain("grid-cols-2");
    const tiles = within(grid).getAllByRole("button");
    expect(tiles.map((t) => t.getAttribute("aria-label"))).toEqual([
      "Gill McReel, Buys anything with fins",
      "Rocky McPebble, Buys stone and jewels",
      "Petunia McSprout, Sells seeds, buys crops",
      "Timber McStump, Buys wood and woodland finds",
      "Marnie McKeepsake, Buys battle keepsakes",
      "Bonnie McTogether, Weekly town goals and medals",
      "Walter McHammer, Builds barns for your farm", // docs/design/animals.md
      "Daisy McMoo, Sells cows, buys milk", // docs/design/animals.md
      "Lola McLucky, Runs the cozy casino", // docs/design/casino.md
      "News Board, This month's blessing",
    ]);
    expect(tiles[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/person-gill.png");
    await userEvent.click(tiles[1]!);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Rocky McPebble" })).toBeInTheDocument();
  });

  it("a tile opens its page", async () => {
    const onGo = vi.fn();
    render(<TownGrid onGo={onGo} places={[{ icon: "/icons/person-gill.png", name: "Gill McReel", line: "Buys anything with fins", to: "gill" }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Gill McReel, Buys anything with fins" }));
    expect(onGo).toHaveBeenCalledWith("gill");
  });
});
