import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { StageView } from "@shared/types";
import { pondFor } from "@shared/ponds";
import App from "../src/App";
import { fishingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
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
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }] });
      if (url === "/api/v1/me/stages") return stages ? Response.json({ stages }) : new Response("", { status: 500 });
      if (url === "/api/v1/me/fishing/casts" && cast) return Response.json(cast);
      throw new Error(`unexpected ${url}`);
    }),
  );
}

async function openPond() {
  render(<App />);
  await screen.findByRole("heading", { name: "Welcome" });
  await openPlace("Go fishing");
}

describe("STAGE-5, ACT-9: the stage on an activity's page", () => {
  it("shows the stage, the catches and a bar; mining says finds", async () => {
    server([at("fishing", 1, 3, 4), at("mining", 2, 1, 0), at("foraging", 1, 1, 0)]);
    await openPond();
    const line = await screen.findByTestId("stage-line");
    expect(line).toHaveTextContent("Stage 1-3");
    expect(line).toHaveTextContent("4/10 catches");
    // STAGE-6, ACT-9: what the stage takes off.
    expect(line).toHaveTextContent("4% harder");
    expect(within(line).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    expect(line.compareDocumentPosition(screen.getByTestId("skill-line"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await openPlace("Go mining");
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 2-1 · 20% harder0/10 finds");
  });

  it("the catch that clears a stage shows the new one and a toast", async () => {
    server([at("fishing", 1, 3, 9)], { roll: 90, d6: 1, catch: { itemId: "trout", quantity: 1 }, stats: STATS, stage: { ...at("fishing", 1, 4, 0), movedUp: true } });
    await openPond();
    const button = screen.getByRole("button", { name: /Cast your line/ });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByText("Fishing stage 1-4!")).toBeInTheDocument();
    expect(screen.getByTestId("stage-line")).toHaveTextContent("Stage 1-4 · 6% harder0/10 catches");
  });

  it("STAGE-6: the chance on the skill line has it taken off; 1-1 says nothing", () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "diamond-fishing-pole", quantity: 1 }] })));
    const page = (stage: StageView) => <ActivityScreen activity={fishingAt(pondFor("sprong"))} stats={STATS} items={[{ itemId: "diamond-fishing-pole", quantity: 1 }]} skill={{ skill: "fishing", level: 7, xp: 0, xpToNext: 70, chance: 56 }} stage={stage} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />;
    const { rerender } = render(page(at("fishing", 1, 1, 0)));
    expect(screen.getByTestId("skill-line")).toHaveTextContent("76%");
    expect(screen.getByTestId("stage-line")).not.toHaveTextContent("harder");
    rerender(page(at("fishing", 1, 2, 3)));
    expect(screen.getByTestId("skill-line")).toHaveTextContent("74%");
    rerender(page(at("fishing", 9, 1, 0)));
    expect(screen.getByTestId("skill-line")).toHaveTextContent("5%");
  });

  it("a failed read leaves the line out and the page works", async () => {
    server(null);
    await openPond();
    expect(screen.getByTestId("skill-line")).toBeInTheDocument();
    expect(screen.queryByTestId("stage-line")).not.toBeInTheDocument();
  });
});
