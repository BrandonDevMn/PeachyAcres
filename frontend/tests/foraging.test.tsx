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
import { TIMBER, WOODS, woodlandMenu } from "../src/menus";
import { WOODLANDS, woodlandFor } from "@shared/woodlands";

// Covers docs/specs/037-foraging.md AC-6 to AC-9 and docs/specs/038-timber-mcstump.md AC-1 and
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

describe("037 AC-6: the Crossroads and The Woods", () => {
  it("Your farm is wide on top; The Woods is the fifth tile with this season's woodland", async () => {
    game({ dayCount: 95 });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    const tiles = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("listitem");
    expect(tiles[0]!.className).toContain("col-span-2");
    expect(tiles.slice(1).every((t) => !t.className.includes("col-span-2"))).toBe(true);
    const woods = screen.getByRole("button", { name: "Go to The Woods" });
    expect(woods).toHaveAccessibleDescription("Shiverpine Forest");
    expect(woods.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-foraging.png");
    await userEvent.click(woods);
    expect(within(bar()).getByRole("heading", { name: "The Woods" })).toBeInTheDocument();
    const spots = within(screen.getByRole("list", { name: "Woodlands" })).getAllByRole("button");
    expect(spots).toHaveLength(1);
    expect(spots[0]).toHaveTextContent("Shiverpine Forest");
    expect(spots[0]).toHaveTextContent("Snowy pines and blue mushrooms");
    expect(screen.getByText("A new woodland opens each season.")).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About the woods" }));
    expect(screen.getByRole("dialog", { name: "The Woods" })).toHaveTextContent(WOODS.info);
  });

  it("each woodland's pop-up", () => {
    expect(woodlandMenu(woodlandFor("fumble")).info.info).toBe(
      "A golden woodland of orange leaves, fallen acorns and crunchy paths. Forage for 10 energy. Roll 51 or higher to find something: usually oak wood, sometimes a Royal Acorn.",
    );
    expect(woodlandMenu(woodlandFor("sprong")).parent).toBe("woods");
  });
});

describe("037 AC-7: the woodland screen", () => {
  it("foraging in the game: the scene, the find, back to The Woods; the tabs step aside", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    const forages = game();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to The Woods" }));
    await userEvent.click(screen.getByRole("button", { name: /Blossomwood Grove/ }));
    expect(within(bar()).getByRole("heading", { name: "Blossomwood Grove" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Tabs" })).not.toBeInTheDocument();
    expect(within(screen.getByTestId("scene")).getByRole("img", { name: "Blossomwood Grove" })).toHaveAttribute("src", "/scenes/blossomwood-grove-1.png");
    const button = screen.getByRole("button", { name: /Forage|Foraging/ });
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByText("10 forages left today")).toBeInTheDocument();
    await userEvent.click(button);
    const card = await screen.findByTestId("latest-find");
    expect(card).toHaveTextContent("Fairy Truffle ×1");
    expect(card).toHaveTextContent("Seasonal find!");
    expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Axe");
    expect(screen.getByTestId("carry")).toHaveTextContent("In your bag: 1 wood and finds");
    expect(forages).toEqual([{ woodlandId: "blossomwood-grove" }]);
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to The Woods" }));
    expect(screen.getByRole("list", { name: "Woodlands" })).toBeInTheDocument();
  });

  it("no axe: Visit Timber; the frames are the chop", async () => {
    game({ items: [] });
    const onGo = vi.fn();
    render(<ActivityScreen activity={foragingAt(woodlandFor("sprong"))} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} onGo={onGo} />);
    expect(await screen.findByText("You need an axe. Timber McStump gives your first one free.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Timber" }));
    expect(onGo).toHaveBeenCalledWith("timber");
    expect(foragingAt(woodlandFor("sprong")).frames).toEqual(["chop-1", "chop-2", "chop-3", "chop-4"]);
    expect(foragingAt(woodlandFor("sprong")).found("Oak Wood")).toBe("You found Oak Wood!");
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

describe("037 AC-8 and 038 AC-6: the pictures", () => {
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
  it("fourth in Peachyville; his page, bio and greeting", async () => {
    game();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const row = within(screen.getByRole("list", { name: "People" })).getAllByRole("button")[3]!;
    expect(row).toHaveTextContent("Timber McStump");
    expect(row).toHaveTextContent("Buys wood and woodland finds");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/person-timber.png");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading", { name: "Timber McStump" })).toBeInTheDocument();
    expect(TIMBER_MCSTUMP.greetings).toContain(screen.getByTestId("merchant-says").textContent);
    await userEvent.click(within(bar()).getByRole("button", { name: "About Timber McStump" }));
    expect(screen.getByRole("dialog", { name: "Timber McStump" })).toHaveTextContent(TIMBER.info);
    expect(TIMBER.info).toContain("licking its bark");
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
