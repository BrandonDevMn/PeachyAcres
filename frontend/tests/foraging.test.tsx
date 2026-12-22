import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { foragingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import { forgetField } from "../src/components/FieldScreen";
import MerchantScreen, { forgetShops } from "../src/components/MerchantScreen";
import { dateFromDayCount } from "../src/calendar";
import { ALL_ICONS, PRELOAD_IMAGES } from "../src/icons";
import { TIMBER_MCSTUMP } from "../src/merchants";
import { TOWN_BIOS, woodlandMenu } from "../src/menus";
import { WOODLANDS, woodlandFor } from "@shared/woodlands";
import { openPlace, townTiles } from "./helpers/nav";

// Covers docs/design/gathering.md and docs/design/town.md (Timber), and
// AC-6 (browser side). The rules and routes are tested on the server.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.unstubAllGlobals();
  forgetField();
  forgetShops();
});

const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });
type Item = { itemId: string; quantity: number };

function game({ dayCount = 0, items = [{ itemId: "axe", quantity: 1 }] as Item[], energy = 100 } = {}) {
  const forages: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(energy), date: dateFromDayCount(dayCount) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items });
      if (url === "/api/v1/me/field") return Response.json({ slots: [] });
      if (url === "/api/v1/me/timber") return Response.json({ prices: [{ itemId: "oak-wood", price: 2 }], stock: [{ itemId: "axe", price: 0 }] });
      if (url === "/api/v1/me/foraging/forages") {
        forages.push(JSON.parse(String(init!.body)));
        return Response.json({ roll: 80, d10: 10, find: { itemId: "fairy-truffle", quantity: 1 }, stats: stats(energy - 10) });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return forages;
}

const bar = () => screen.getByRole("banner");

describe("SHELL-14, GATHER-1: the launcher and the woods", () => {
  it("Go foraging is third in Activities and opens this season's woodland", async () => {
    game({ dayCount: 95 });
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await userEvent.click(screen.getByRole("button", { name: "Open places" }));
    const tile = within(screen.getByRole("region", { name: "Activities" })).getAllByRole("button")[2]!;
    expect(tile).toHaveAccessibleName("Go foraging");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-shiverpine-forest.png");
    await userEvent.click(tile);
    expect(within(bar()).getByRole("heading", { name: "Shiverpine Forest" })).toBeInTheDocument();
  });

  it("each woodland's name, and no Back", () => {
    expect(woodlandMenu(woodlandFor("fumble")).name).toBe("Tumbletwig Woods");
    expect(woodlandMenu(woodlandFor("sprong")).parent).toBeUndefined(); // SHELL-6
  });
});

describe("ACT-1, ACT-4, ACT-5, ACT-6: the woodland screen", () => {
  it("foraging in the game: the scene and the find", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    const forages = game();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Go foraging");
    expect(within(bar()).getByRole("heading", { name: "Blossomwood Grove" })).toBeInTheDocument();
    expect(within(screen.getByTestId("location-banner")).getByRole("img", { name: "Blossomwood Grove" })).toHaveAttribute("src", "/scenes/blossomwood-grove-1.png");
    const button = screen.getByRole("button", { name: /Forage|Foraging/ });
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByRole("progressbar", { name: "Foraging skill progress" })).toBeInTheDocument();
    await userEvent.click(button);
    const toast = await screen.findByTestId("toast");
    expect(toast).toHaveTextContent("Fairy Truffle×1");
    expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Wooden Axe");
    expect(screen.getByTestId("carry")).toHaveTextContent("In your bag: 1 wood and finds");
    expect(forages).toEqual([{ woodlandId: "blossomwood-grove" }]);
  });

  it("no axe: Visit Timber; the frames are the chop", async () => {
    game({ items: [] });
    const onGo = vi.fn();
    render(<ActivityScreen activity={foragingAt(woodlandFor("sprong"))} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} onGo={onGo} />);
    expect(await screen.findByText("You need an axe. Timber McStump gives your first one free.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Timber" }));
    expect(onGo).toHaveBeenCalledWith("timber");
    expect(foragingAt(woodlandFor("sprong")).frames).toEqual(["chop-1", "chop-2", "chop-3", "chop-4"]);
    expect(foragingAt(woodlandFor("sprong")).found("Oak Wood", 1)).toBe("You found Oak Wood!");
    expect(foragingAt(woodlandFor("sprong")).found("Oak Wood", 4)).toBe("You found 4 Oak Wood!");
    expect(foragingAt(woodlandFor("sprong")).miss).toBe("Just leaves. Try again.");
  });

  it("a refusal from the server shows its message", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
        if (url === "/api/v1/me/foraging/forages") return Response.json({ error: { code: "out_of_season", message: "This woodland is closed until Summer." } }, { status: 409 });
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<ActivityScreen activity={foragingAt(woodlandFor("soomer"))} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    const button = screen.getByRole("button", { name: /Forage|Foraging/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByText("This woodland is closed until Summer.")).toBeInTheDocument();
  });

  it("a failed forage goes offline", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
        return new Response("", { status: 500 });
      }),
    );
    const onOffline = vi.fn();
    render(<ActivityScreen activity={foragingAt(woodlandFor("sprong"))} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={onOffline} />);
    const button = screen.getByRole("button", { name: /Forage|Foraging/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("DS-4: the pictures", () => {
  it("icons, frames, Timber's portrait and both frames of every woodland scene are listed and preloaded", () => {
    expect(ALL_ICONS).toEqual(
      expect.arrayContaining([
        "menu-foraging",
        ...WOODLANDS.map((w) => `menu-${w.id}`),
        "anim-chop-1",
        "anim-chop-4",
        "person-timber",
        "item-axe",
        "item-oak-wood",
        "item-frostcap-mushroom",
      ]),
    );
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(WOODLANDS.flatMap((w) => [`/scenes/${w.id}-1.png`, `/scenes/${w.id}-2.png`])));
  });
});

describe("038 AC-1: Timber McStump", () => {
  it("fourth in Town; his page, bio and greeting", async () => {
    game();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    const row = (await townTiles())[3]!;
    expect(row).toHaveAccessibleName("Timber McStump");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/person-timber.png");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading", { name: "Timber McStump" })).toBeInTheDocument();
    expect(TIMBER_MCSTUMP.greetings).toContain(screen.getByTestId("merchant-says").textContent);
    expect(TOWN_BIOS.timber).toContain("licking its bark"); // kept, though no screen shows it
  });

  it("the free Axe, his thanks, and his lines", async () => {
    let items: Item[] = [{ itemId: "gold", quantity: 10 }];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items });
        if (url === "/api/v1/me/timber") return Response.json({ prices: [{ itemId: "oak-wood", price: 2 }], stock: [{ itemId: "axe", price: 0 }] });
        if (url === "/api/v1/me/timber/purchases") {
          items = [...items, { itemId: "axe", quantity: 1 }];
          return Response.json({ itemId: "axe", quantity: 1, goldSpent: 0, items });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<MerchantScreen merchant={TIMBER_MCSTUMP} onOffline={() => {}} />);
    expect(await screen.findByText("Nothing from the woods yet? Grab an axe and get chopping!")).toBeInTheDocument();
    const take = within(screen.getByRole("list", { name: "For sale" })).getByRole("button", { name: "Take one (free)" });
    await waitFor(() => expect(take).toBeEnabled());
    await userEvent.click(take);
    await waitFor(() => expect(screen.getByTestId("merchant-says")).toHaveTextContent("There you go! Swing from the hips."));
    expect(TIMBER_MCSTUMP.catchphrase).toBe("Wood you like to make a deal?");
  });
});
