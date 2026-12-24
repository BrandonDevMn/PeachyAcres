import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { StageView } from "@shared/types";
import { WOODLAND } from "@shared/woodlands";
import App from "../src/App";
import { foragingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import { playedStage } from "../src/stages";
import { openPlace } from "./helpers/nav";

// Covers docs/design/stages.md STAGE-5 (the app); the counting is the server's.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
const at = (skill: StageView["skill"], world: number, stage: number, catches: number): StageView => ({ skill, world, stage, catches, needed: 10 });

function server(stages: StageView[] | null, cast?: unknown) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
      if (url === "/api/v1/me/stages") return stages ? Response.json({ stages }) : new Response("", { status: 500 });
      if (url === "/api/v1/me/foraging/forages" && cast) return Response.json(cast);
      throw new Error(`unexpected ${url}`);
    }),
  );
}

async function openWoods() {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Foraging");
}

describe("STAGE-5, ACT-9: the stage on an activity's page", () => {
  it("shows the stage, the finds and a bar; FISH-1, FISHUI-1: the pond has none", async () => {
    server([at("foraging", 1, 3, 4), at("mining", 2, 1, 0), at("fishing", 5, 1, 0)]);
    await openWoods();
    const line = await screen.findByTestId("stage-line");
    expect(line).toHaveTextContent("Stage 03");
    expect(line).toHaveTextContent("4/10 finds");
    // STAGE-6, ACT-9: what the stage takes off.
    expect(line).toHaveTextContent("1% harder");
    expect(within(line).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    expect(line.compareDocumentPosition(screen.getByTestId("skill-line"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await openPlace("Mining");
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 11 · 6% harder0/10 finds");
    await openPlace("Fishing");
    expect(screen.getByTestId("skill-line")).toBeInTheDocument();
    expect(screen.queryByTestId("stage-line")).not.toBeInTheDocument();
  });

  it("the catch that clears a stage shows the new one and a toast", async () => {
    server([at("foraging", 1, 3, 9)], { roll: 90, find: { itemId: "oak-wood", quantity: 1 }, stats: STATS, stage: { ...at("foraging", 1, 4, 0), movedUp: true } });
    await openWoods();
    const button = screen.getByRole("button", { name: /^Forage/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByText("Foraging stage 04!")).toBeInTheDocument();
    expect(screen.getByTestId("stage-line")).toHaveTextContent("Stage 04 · 2% harder0/10 finds");
  });

  it("STAGE-6, ACT-2: the chance in the button has it taken off; 01 and 02 say nothing", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "diamond-axe", quantity: 1 }] })));
    const page = (stage: StageView) => <ActivityScreen activity={foragingAt(WOODLAND)} stats={STATS} items={[{ itemId: "diamond-axe", quantity: 1 }]} skill={{ skill: "foraging", level: 7, xp: 0, xpToNext: 70, chance: 66 }} stage={stage} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />;
    const { rerender } = render(page(at("foraging", 1, 1, 0)));
    expect(screen.getByRole("button", { name: /^Forage/ })).toHaveTextContent("5 energy · 86% chance");
    expect(screen.getByTestId("stage-line")).not.toHaveTextContent("harder");
    rerender(page(at("foraging", 1, 2, 3)));
    expect(screen.getByRole("button", { name: /^Forage/ })).toHaveTextContent("5 energy · 86% chance");
    expect(screen.getByTestId("stage-line")).not.toHaveTextContent("harder");
    rerender(page(at("foraging", 1, 3, 3)));
    expect(screen.getByRole("button", { name: /^Forage/ })).toHaveTextContent("5 energy · 85% chance");
    rerender(page(at("foraging", 20, 9, 0)));
    expect(screen.getByRole("button", { name: /^Forage/ })).toHaveTextContent("5 energy · 5% chance");
  });

  it("a failed read leaves the line out and the page works", async () => {
    server(null);
    await openWoods();
    expect(screen.getByTestId("skill-line")).toBeInTheDocument();
    expect(screen.queryByTestId("stage-line")).not.toBeInTheDocument();
  });
});

describe("ACT-11, ACT-12: back and forward through the stages", () => {
  const back = () => screen.getByRole("button", { name: "Back a stage" });
  const forward = () => screen.getByRole("button", { name: "Forward a stage" });
  const line = () => screen.getByTestId("stage-line");
  const CATCH = { roll: 90, find: { itemId: "oak-wood", quantity: 1 }, stats: STATS };
  const goes = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === "/api/v1/me/foraging/forages").map(([, init]) => JSON.parse(String(init!.body)) as unknown);
  const go = async () => {
    const button = screen.getByRole("button", { name: /^Forage/ });
    await waitFor(() => expect(button).toBeEnabled());
    const before = goes().length;
    await userEvent.click(button);
    await waitFor(() => expect(goes()).toHaveLength(before + 1));
    await waitFor(() => expect(button).toBeEnabled(), { timeout: 3000 });
  };

  it("one stage a tap, from 01 to the furthest; a cleared one says so with a full bar", async () => {
    server([at("foraging", 2, 1, 4)]);
    await openWoods();
    await screen.findByTestId("stage-line");
    expect(forward()).toBeDisabled();
    await userEvent.click(back());
    expect(line()).toHaveTextContent("Stage 10 · 6% harderCleared");
    expect(within(line()).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10");
    for (let i = 0; i < 9; i++) await userEvent.click(back());
    expect(line()).toHaveTextContent("Stage 01Cleared");
    expect(back()).toBeDisabled();
    for (let i = 0; i < 10; i++) await userEvent.click(forward());
    expect(line()).toHaveTextContent("Stage 11 · 6% harder4/10 finds");
    expect(forward()).toBeDisabled();
  });

  it("at the start neither goes anywhere", async () => {
    server([at("foraging", 1, 1, 0)]);
    await openWoods();
    await screen.findByTestId("stage-line");
    expect(back()).toBeDisabled();
    expect(forward()).toBeDisabled();
  });

  it("the go asks for the stage picked, and for none at the furthest; the pick is remembered per activity", async () => {
    server([at("foraging", 1, 3, 4), at("mining", 1, 2, 0)], CATCH);
    await openWoods();
    await screen.findByTestId("stage-line");
    await go();
    await userEvent.click(back());
    await go();
    expect(goes()).toEqual([{ woodlandId: "acornwhistle-woods" }, { woodlandId: "acornwhistle-woods", stage: { world: 1, stage: 2 } }]);
    await openPlace("Mining");
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 02");
    expect(line()).toHaveTextContent("0/10 finds");
    await openPlace("Foraging");
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 02Cleared");
  });

  it("back to the furthest, then clearing it, moves on to the next", async () => {
    server([at("foraging", 1, 3, 9)], { ...CATCH, stage: { ...at("foraging", 1, 4, 0), movedUp: true } });
    await openWoods();
    await screen.findByTestId("stage-line");
    await userEvent.click(back());
    await userEvent.click(forward());
    await go();
    expect(line()).toHaveTextContent("Stage 04 · 2% harder0/10 finds");
  });

  it("both are off during a go", async () => {
    server([at("foraging", 1, 3, 4)], CATCH);
    await openWoods();
    await userEvent.click(await screen.findByRole("button", { name: "Back a stage" }));
    const button = screen.getByRole("button", { name: /^Forage/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(back()).toBeDisabled();
    expect(forward()).toBeDisabled();
    await waitFor(() => expect(back()).toBeEnabled(), { timeout: 3000 });
  });

  it("STAGE-9: a pick past the furthest, or none, is the furthest", () => {
    expect(playedStage(at("foraging", 2, 3, 4), 11)).toMatchObject({ world: 2, stage: 1, catches: 10 });
    for (const pick of [undefined, 13, 40]) expect(playedStage(at("foraging", 2, 3, 4), pick)).toMatchObject({ world: 2, stage: 3, catches: 4 });
  });
});
