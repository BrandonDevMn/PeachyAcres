import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { MOTION_MS } from "../src/components/ActivityScreen";
import { ALL_ICONS, SCENES } from "../src/icons";
import { tunnelMenu } from "../src/menus";
import { TUNNELS, TUNNEL } from "@shared/tunnels";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { openPlace } from "./helpers/nav";
import { asksForEnergy } from "./helpers/energy";

// Covers docs/design/gathering.md (browser side). AC-2 to AC-6 are in
// backend/tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

type Server = { energy: number; month: string; items: { itemId: string; quantity: number }[]; finds: (string | null)[]; swings: number; answer?: () => Response };

function fakeServer(start: Partial<Server> = {}): Server {
  const s: Server = {
    energy: 100,
    month: "sprong",
    items: [
      { itemId: "gold", quantity: 10 },
      { itemId: "pickaxe", quantity: 1 },
    ],
    finds: ["stone"],
    swings: 0,
    ...start,
  };
  const stats = () => ({ energy: { current: s.energy, max: 100 }, health: { current: 10, max: 10 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(), date: { dayCount: 0, year: 1, month: s.month, day: 1 } } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.items });
      if (url === "/api/v1/me/mining/swings" && init?.method === "POST") {
        s.swings++;
        if (s.answer) return s.answer();
        const { tunnelId } = JSON.parse(String(init.body)) as { tunnelId: string };
        expect(tunnelId).toBe(TUNNEL.id);
        s.energy -= 6;
        const itemId = s.finds.shift() ?? null;
        return Response.json({ roll: itemId ? 80 : 20, d6: itemId ? 3 : null, find: itemId ? { itemId, quantity: 1 } : null, stats: stats() });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

const bar = () => screen.getByRole("banner");
const mineButton = () => screen.getByRole("button", { name: /Swing your pickaxe|Swinging/ });

async function atTunnel(name = /Pebblepick Tunnel/) {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Mining"); // docs/ux/app-shell.md: straight in
  await screen.findByRole("heading", { name });
}

describe("SHELL-14, GATHER-1: the Go mining tile", () => {
  it("is second in Activities, with the tunnel's picture, and opens it with no Back", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("region", { name: "Activities" })).getAllByRole("button")[1]!;
    expect(tile).toHaveAccessibleName("Mining");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-mining.png");
    await userEvent.click(tile);
    expect(within(bar()).getByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });

  it.each(["sprong", "soomer", "fumble", "winturr"] as const)("GATHER-1: in %s it opens Pebblepick Tunnel", async (month) => {
    fakeServer({ month });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Mining");
    expect(within(bar()).getByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
  });
});

describe("ACT-4, ACT-7: a swing", () => {
  it("one pickaxe swing (about a second), then the find without numbers; energy drops by 6", async () => {
    reduceMotion(false);
    fakeServer({ finds: ["stone"] });
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    expect(screen.getByTestId("location-banner").querySelector("img")?.getAttribute("src")).toBe("/farm/mining-banner.webp");
    const started = Date.now();
    await userEvent.click(mineButton());
    await waitFor(() => expect(screen.getByTestId("swing")).toHaveAttribute("src", "/icons/anim-swing-2.png")); // docs/ux/design-system.md
    expect(mineButton()).toHaveTextContent("Swinging…");
    expect(await screen.findByText(/^(Clink!|Something glints!|Nice swing!) You found Stone!$/, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(MOTION_MS - 50);
    expect(screen.getByRole("main").textContent).not.toMatch(/80|rolled/);
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("94/100");
  });

  it("an Uncut Diamond, and a miss", async () => {
    reduceMotion(true);
    fakeServer({ finds: ["uncut-diamond", null] });
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    await userEvent.click(mineButton());
    expect(await screen.findByText(/You found an Uncut Diamond!$/)).toBeInTheDocument();
    expect(screen.getByTestId("latest-find").querySelector("img")?.getAttribute("src")).toBe("/icons/item-uncut-diamond.png");
    await waitFor(() => expect(mineButton()).toBeEnabled());
    await userEvent.click(mineButton());
    expect(await screen.findByText(/^(Just dust and echoes\.|The rock won't budge today\.|Nothing but pebbles this time\.)$/)).toBeInTheDocument();
  });

  it("greyed out: no pickaxe, or too tired; a refusal shows its message", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 10 }] });
    await atTunnel();
    expect(await screen.findByText("You need a pickaxe. Rocky Rhodes gives your first one free.")).toBeInTheDocument();
    expect(mineButton()).toBeDisabled();
  });

  it("too tired", async () => {
    fakeServer({ energy: 5 });
    await atTunnel();
    await asksForEnergy(mineButton(), 6);
  });

  it("an out-of-season answer shows its message", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    server.answer = () => Response.json({ error: { code: "out_of_season", message: "This tunnel is closed until Spring." } }, { status: 409 });
    await userEvent.click(mineButton());
    expect(await screen.findByText("This tunnel is closed until Spring.")).toBeInTheDocument();
  });

  it("a failed swing shows the offline screen", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    server.answer = () => new Response("", { status: 500 });
    await userEvent.click(mineButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("ITEM-1, DS-4: items and pictures", () => {
  it("the tunnel menus, icons and two-frame scenes", () => {
    expect(tunnelMenu(TUNNEL).name).toBe("Pebblepick Tunnel");
    expect(ALL_ICONS).toEqual(
      expect.arrayContaining([
        "menu-mining",
        "item-pickaxe",
        "item-stone",
        ...TUNNELS.map((t) => `menu-${t.id}`),
        ...TUNNELS.map((t) => `item-${t.jewel}`),
      ]),
    );
    for (const t of TUNNELS) {
      for (const frame of [1, 2]) {
        expect(SCENES).toContain(`${t.id}-${frame}`);
        const file = path.join(import.meta.dirname, `../public/scenes/${t.id}-${frame}.png`);
        expect(statSync(file).size).toBeLessThan(40_000);
        const png = readFileSync(file);
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([256, 240]); // painted scenes since 2026-12-18
      }
    }
  });
});
