import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { MOTION_MS } from "../src/components/ActivityScreen";
import { ALL_ICONS, SCENES } from "../src/icons";
import { MINING, tunnelMenu } from "../src/menus";
import { TUNNELS, tunnelFor } from "@shared/tunnels";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

// Covers docs/specs/025-mining.md, AC-1, AC-7, AC-8 and AC-10 (browser side). AC-2 to AC-6 are in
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
        expect(TUNNELS.find((t) => t.id === tunnelId)!.month).toBe(s.month);
        s.energy -= 10;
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

async function atTunnel(name = /Sproutstone Tunnel/) {
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(screen.getByRole("button", { name: /Go mining/ }));
  await userEvent.click(await screen.findByRole("button", { name }));
}

describe("AC-1: the Go mining path", () => {
  it("is the fourth Crossroads row and lists only this season's tunnel, with the pop-ups", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    const rows = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    expect(rows[3]).toHaveAccessibleName("Go mining");
    expect(rows[3]).toHaveAccessibleDescription("Sproutstone Tunnel"); // spec 031: this season's tunnel
    expect(rows[3]!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-mining.png");
    await userEvent.click(rows[3]!);
    await userEvent.click(within(bar()).getByRole("button", { name: "About mining" }));
    expect(screen.getByRole("dialog", { name: "Go mining" })).toHaveTextContent(MINING.info);
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    const tunnels = within(screen.getByRole("list", { name: "Tunnels" })).getAllByRole("button");
    expect(tunnels).toHaveLength(1);
    expect(tunnels[0]).toHaveTextContent("Sproutstone Tunnel");
    expect(tunnels[0]).toHaveTextContent("Roots, vines and pink crystals");
    expect(screen.getByText("A new tunnel opens each season.")).toBeInTheDocument();
    await userEvent.click(tunnels[0]!);
    await userEvent.click(within(bar()).getByRole("button", { name: "About Sproutstone Tunnel" }));
    expect(screen.getByRole("dialog", { name: "Sproutstone Tunnel" })).toHaveTextContent(
      "An overgrown cavern filled with tangled roots, flowering vines, and sparkling pink crystals. Swing for 10 energy. Roll 51 or higher to find something: usually stone, sometimes a Bloomstone.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(within(bar()).getAllByRole("button")[0]).toHaveAccessibleName("Back to Go mining");
  });

  it.each(TUNNELS.map((t) => [t.month, t.name] as const))("in %s it lists %s", async (month, name) => {
    fakeServer({ month });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go mining/ }));
    expect(within(await screen.findByRole("list", { name: "Tunnels" })).getByRole("button")).toHaveTextContent(name);
  });
});

describe("AC-7: a swing", () => {
  it("one pickaxe swing (about a second), then the find without numbers; energy drops by 10", async () => {
    reduceMotion(false);
    fakeServer({ finds: ["stone"] });
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    expect(screen.getByTestId("scene").querySelector("img")?.getAttribute("src")).toBe("/scenes/sproutstone-tunnel-1.png");
    const started = Date.now();
    await userEvent.click(mineButton());
    expect(screen.getByTestId("motion")).toHaveAttribute("src", "/icons/anim-swing-1.png"); // spec 028
    expect(mineButton()).toHaveTextContent("Swinging…");
    expect(await screen.findByText("You found Stone!", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(MOTION_MS - 50);
    expect(screen.getByRole("main").textContent).not.toMatch(/80|rolled/);
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("90/100");
  });

  it("a jewel, and a miss", async () => {
    reduceMotion(true);
    fakeServer({ finds: ["bloomstone", null] });
    await atTunnel();
    await waitFor(() => expect(mineButton()).toBeEnabled());
    await userEvent.click(mineButton());
    expect(await screen.findByText("You found a Bloomstone!")).toBeInTheDocument();
    expect(screen.getByRole("status").querySelector("img")?.getAttribute("src")).toBe("/icons/item-bloomstone.png");
    await userEvent.click(mineButton());
    expect(await screen.findByText("Just dust. Try again.")).toBeInTheDocument();
  });

  it("greyed out: no pickaxe, or too tired; a refusal shows its message", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 10 }] });
    await atTunnel();
    expect(await screen.findByText("You need a pickaxe. Rocky McPebble gives your first one free.")).toBeInTheDocument();
    expect(mineButton()).toBeDisabled();
  });

  it("too tired", async () => {
    fakeServer({ energy: 5 });
    await atTunnel();
    expect(await screen.findByText("You're out of energy. Sleep at your farm to fill it up.")).toBeInTheDocument();
    expect(mineButton()).toBeDisabled();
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

describe("AC-8 and AC-10: items and pictures", () => {
  it("the tunnel menus, icons and two-frame scenes", () => {
    expect(tunnelMenu(tunnelFor("winturr")).info.info).toContain("sometimes a Frost Sapphire.");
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
