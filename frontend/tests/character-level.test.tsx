import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { AdminScreen } from "../src/components/AdminScreens";

// Covers docs/specs/054-character-level.md, AC-5 (the app): footer, You page card, toast, Admin.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

function server({ level = 2 as number | null, progress = { sum: 17, next: 20 } as { sum: number; next: number } | null, levelUp = false } = {}) {
  let swung = false;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") {
        const after = swung && levelUp;
        return Response.json({
          character: {
            userName: "WrenPeach4",
            iconId: "fox",
            stats: { energy: { current: 90, max: after ? 120 : 110 }, health: { current: 10, max: after ? 12 : 11 } },
            date: { dayCount: 0, year: 1, month: "sprong", day: 1 },
            ...(level === null ? {} : { level: after ? level + 1 : level, ...(progress ? { levelProgress: progress } : {}) }),
          },
        });
      }
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "pickaxe", quantity: 1 }] });
      if (url === "/api/v1/me/mining/swings" && init?.method === "POST") {
        swung = true;
        return Response.json({
          roll: 80,
          d10: 1,
          d6: null,
          find: { itemId: "stone", quantity: 1 },
          stats: { energy: { current: 80, max: levelUp ? 120 : 110 }, health: { current: 10, max: levelUp ? 12 : 11 } },
          skill: { skill: "mining", level: 5, xp: 0, xpToNext: 50, chance: 54, leveledUp: levelUp },
          characterLevel: { level: levelUp ? 3 : 2, leveledUp: levelUp },
        });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

async function atCrossroads(opts: Parameters<typeof server>[0] = {}) {
  server(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

async function toYou() {
  await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Menu" }));
  await userEvent.click(within(screen.getByRole("navigation", { name: "Menu" })).getByRole("button", { name: "You" }));
}

describe("AC-5: where the level shows", () => {
  it("Lv 2 in the footer; Level 2 and the way to level 3 on the You page", async () => {
    await atCrossroads();
    expect(within(screen.getByRole("contentinfo")).getByTestId("footer-level")).toHaveTextContent("Lv 2");
    expect(screen.getByTestId("footer-level")).toHaveAccessibleName("Level 2");
    await toYou();
    expect(screen.getByTestId("character-level")).toHaveTextContent("Level 2 · 3 more skill levels to level 3");
  });

  it("one more reads as one", async () => {
    await atCrossroads({ progress: { sum: 19, next: 20 } });
    await toYou();
    expect(screen.getByTestId("character-level")).toHaveTextContent("1 more skill level to level 3");
  });

  it("an older server without a level shows none", async () => {
    await atCrossroads({ level: null });
    expect(screen.queryByTestId("footer-level")).not.toBeInTheDocument();
    await toYou();
    expect(screen.queryByTestId("character-level")).not.toBeInTheDocument();
  });

  it("the level without progress shows just the level", async () => {
    await atCrossroads({ progress: null });
    await toYou();
    expect(screen.getByTestId("character-level")).toHaveTextContent(/^Level 2$/);
  });
});

describe("AC-5: the level-up", () => {
  it("shows its toast over the skill's, then the new level and maximums", async () => {
    await atCrossroads({ levelUp: true });
    await userEvent.click(screen.getByRole("button", { name: "Go mining" }));
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await screen.findByTestId("latest-find");
    await waitFor(() => expect(screen.getByTestId("toast")).toHaveTextContent("You reached level 3! +10 energy, +1 health"));
    await waitFor(() => expect(screen.getByTestId("footer-level")).toHaveTextContent("Lv 3"));
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("/120");
  });
});

describe("AC-5: the Admin list", () => {
  it("shows each player's level", async () => {
    const pal = { id: "p", userName: "Pal", iconId: "fox", farmName: "Pal Farm", farmIconId: "cottage", joinedAt: 0, lastPlayedAt: null, stats: { dayCount: 0, energy: 100, health: 10, plots: 1, barns: 0, coops: 0 }, level: 3 };
    const bare = { ...pal, id: "b", userName: null, stats: null, level: null };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ players: [pal, bare] })));
    render(<AdminScreen onOpen={() => {}} onLog={() => {}} />);
    const rows = await screen.findAllByRole("button", { name: /Farm/ });
    expect(rows[0]).toHaveTextContent("Lv 3");
    expect(screen.getByText(/No farm|Pal Farm · last/)).not.toHaveTextContent("Lv");
  });
});
