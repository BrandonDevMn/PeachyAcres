import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SkillGain, SkillView } from "@shared/types";
import App from "../src/App";
import { SKILL_EVENT, apiFetch, getSkills } from "../src/api";
import { SKILL_NAME, skillIcon } from "../src/skills";

// Covers docs/specs/053-skills.md, AC-7 (the app): the You page, the action screens, the toast.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const IDS = ["fishing", "mining", "foraging", "farming", "ranching", "combat"] as const;
const level1 = (skill: (typeof IDS)[number]): SkillView => ({ skill, level: 1, xp: 0, xpToNext: 10, chance: 50 });

function server({ skills = IDS.map(level1) as SkillView[] | null, swing = null as SkillGain | null } = {}) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({
          character: { userName: "WrenPeach4", iconId: "fox", stats: { energy: { current: 86, max: 100 }, health: { current: 10, max: 10 } }, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } },
        });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "pickaxe", quantity: 1 }] });
      if (url === "/api/v1/me/skills") return skills ? Response.json({ skills }) : new Response("", { status: 500 });
      if (url === "/api/v1/me/mining/swings" && init?.method === "POST")
        return Response.json({ roll: 80, d10: 1, d6: null, find: { itemId: "stone", quantity: 1 }, stats: { energy: { current: 76, max: 100 }, health: { current: 10, max: 10 } }, ...(swing ? { skill: swing } : {}) });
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

describe("AC-7: the You page lists the skills", () => {
  it("each with its picture, level, chance and XP", async () => {
    const skills = IDS.map(level1);
    skills[1] = { skill: "mining", level: 3, xp: 12, xpToNext: 30, chance: 52 };
    await atCrossroads({ skills });
    await toYou();
    const list = await screen.findByRole("list", { name: "Skills" });
    expect(within(list).getAllByRole("listitem").map((li) => li.querySelector(".font-semibold")?.textContent)).toEqual([
      "Fishing · Level 1",
      "Mining · Level 3",
      "Foraging · Level 1",
      "Farming · Level 1",
      "Ranching · Level 1",
      "Combat · Level 1",
    ]);
    const mining = screen.getByTestId("skill-mining");
    expect(mining).toHaveTextContent("52%");
    expect(within(mining).getByRole("progressbar", { name: "Mining XP" })).toHaveAttribute("aria-valuetext", "12 of 30 XP");
    expect(mining).toHaveTextContent("12/30 XP");
    expect(mining.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-mining.png");
  });

  it("a failed read leaves the section out instead of going offline", async () => {
    await atCrossroads({ skills: null });
    await toYou();
    expect(screen.getByRole("list", { name: "Your things" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Skills" })).not.toBeInTheDocument();
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
  });

  it("names and pictures for every skill", () => {
    expect(IDS.map((s) => SKILL_NAME[s])).toEqual(["Fishing", "Mining", "Foraging", "Farming", "Ranching", "Combat"]);
    expect(IDS.map(skillIcon)).toEqual([
      "/icons/menu-fishing.png",
      "/icons/menu-mining.png",
      "/icons/menu-foraging.png",
      "/icons/field-soil.png",
      "/icons/menu-barns.png",
      "/icons/item-sword.png",
    ]);
  });
});

describe("AC-7: action screens and the level-up toast", () => {
  it("shows the level and chance; a level-up shows a toast that stays over the find", async () => {
    await atCrossroads({ swing: { skill: "mining", level: 2, xp: 0, xpToNext: 20, chance: 51, leveledUp: true } });
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/v1/me/skills", expect.anything()));
    await userEvent.click(screen.getByRole("button", { name: "Go mining" }));
    expect(await screen.findByTestId("skill-line")).toHaveTextContent("Mining Lv 1 · 50%");
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await screen.findByTestId("latest-find");
    await waitFor(() => expect(screen.getByTestId("skill-line")).toHaveTextContent("Mining Lv 2 · 51%"));
    expect(screen.getByTestId("toast")).toHaveTextContent("Mining level 2!");
  });

  it("without a level-up the find's toast shows as usual", async () => {
    await atCrossroads({ swing: { skill: "mining", level: 1, xp: 1, xpToNext: 10, chance: 50, leveledUp: false } });
    await userEvent.click(screen.getByRole("button", { name: "Go mining" }));
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByTestId("toast")).toHaveTextContent("+1 Stone");
  });
});

describe("The skill event", () => {
  it("fires for a POST answer with a skill, not for others or answers that aren't JSON", async () => {
    const seen = vi.fn();
    window.addEventListener(SKILL_EVENT, seen);
    const gain = { skill: "combat", level: 1, xp: 1, xpToNext: 10, chance: 50, leveledUp: false };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url === "/api/v1/x" ? Response.json({ skill: gain }) : url === "/api/v1/text" ? new Response("hi") : Response.json({}))),
    );
    await apiFetch("/x", { method: "POST" });
    await apiFetch("/x");
    await apiFetch("/text", { method: "POST" });
    await apiFetch("/none", { method: "POST" });
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(seen).toHaveBeenCalledTimes(1);
    expect((seen.mock.calls[0]![0] as CustomEvent).detail).toEqual(gain);
    window.removeEventListener(SKILL_EVENT, seen);
  });

  it("getSkills fails on a bad answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(getSkills()).rejects.toThrow("Skills failed: 500");
  });
});
