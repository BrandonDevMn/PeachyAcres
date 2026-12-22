import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { fishingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import FieldScreen, { forgetField } from "../src/components/FieldScreen";
import MerchantScreen, { forgetShops } from "../src/components/MerchantScreen";
import { GILL_NETTER } from "../src/merchants";
import { dateFromDayCount } from "../src/calendar";
import { pondFor } from "@shared/ponds";
import type { FieldSlot } from "@shared/types";
import { openPlace, openTab } from "./helpers/nav";

// Covers docs/ux/design-system.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.unstubAllGlobals();
  forgetField();
  forgetShops();
});

const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });
const thirsty: FieldSlot = { slot: 1, crop: "strawberry", wateredDays: 2, wateredToday: false, ripe: false };
const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });

function gameServer({ energy = 100, slots = [thirsty, ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(empty)] } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(energy), date: dateFromDayCount(0) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }] });
      if (url === "/api/v1/me/field") return Response.json({ slots });
      if (url === "/api/v1/me/fishing/casts") return Response.json({ catch: { itemId: "trout", quantity: 1 }, stats: stats(energy - 10) });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

describe("DS-11: toasts at the top", () => {
  it("sit in the content's top, under the HUD", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    gameServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    const region = screen.getByTestId("toasts");
    expect(region.className).toContain("top-2");
    expect(region.className).not.toMatch(/bottom-/);
    // Under the header in the page order, not inside it.
    expect(screen.getByRole("banner").compareDocumentPosition(region)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("DS-14, FARMUI-5: watering with no energy", () => {
  it("Water all and the sheet's Water are greyed out with the line", async () => {
    gameServer({ energy: 0 });
    render(<FieldScreen date={dateFromDayCount(0)} energy={0} onStats={() => {}} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Field" });
    expect(screen.getByRole("button", { name: /Water all/ })).toBeDisabled();
    expect(screen.getByText("Not enough energy. Sleep to fill it up.")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "Water (5 energy)" })).toBeDisabled();
    expect(sheet).toHaveTextContent("Not enough energy. Sleep to fill it up.");
  });

  it("with energy, nothing changes", async () => {
    gameServer();
    render(<FieldScreen date={dateFromDayCount(0)} energy={5} onStats={() => {}} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Field" });
    expect(screen.getByRole("button", { name: /Water all/ })).toBeEnabled();
    expect(screen.queryByText("Not enough energy. Sleep to fill it up.")).not.toBeInTheDocument();
  });
});

describe("DS-15: no flash on return", () => {
  it("the farm shows the remembered field at once, buttons waiting for the fresh one", async () => {
    gameServer();
    const first = render(<FieldScreen date={dateFromDayCount(0)} energy={50} onStats={() => {}} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Field" });
    first.unmount();
    let release!: () => void;
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (url === "/api/v1/me/field") await new Promise<void>((r) => (release = r));
      return real(url as string, init);
    });
    render(<FieldScreen date={dateFromDayCount(0)} energy={50} onStats={() => {}} onOffline={() => {}} />);
    const slots = within(screen.getByRole("list", { name: "Field" })).getAllByRole("button");
    expect(slots).toHaveLength(10);
    expect(slots[0]).toBeDisabled();
    release();
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")[0]).toBeEnabled());
  });

  it("a shop shows its remembered rows at once; forgetting clears them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "trout", quantity: 2 }] });
        if (url === "/api/v1/me/gill") return Response.json({ prices: [{ itemId: "trout", price: 5 }] });
        throw new Error(`unexpected ${url}`);
      }),
    );
    const first = render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    await openTab("Sell");
    await screen.findByRole("list", { name: "Your fish" });
    first.unmount();
    const second = render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    expect(screen.getByRole("list", { name: "Your fish", hidden: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sell 1 for 5 Peachies", hidden: true })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Sell 1 for 5 Peachies", hidden: true })).toBeEnabled());
    second.unmount();
    forgetShops();
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    expect(screen.getByRole("list", { name: "Loading" })).toBeInTheDocument();
    await openTab("Sell");
    await screen.findByRole("list", { name: "Your fish" });
  });
});

describe("TIME-3, SLEEPUI-1: one date style", () => {
  it("the Sleep page says Spring · Day 2 · Year 1", async () => {
    gameServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Sleep");
    expect(screen.getByRole("region", { name: "Ready for tomorrow?" })).toHaveTextContent("Your energy and health fill up, and it becomes Spring · Day 2 · Year 1.");
  });
});

describe("ONBOARD-2: one title on the welcome", () => {
  it("no small top-bar title when signed out; setup keeps it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/v1/me" ? Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 }) : Response.json({}),
      ),
    );
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    expect(within(screen.getByRole("banner")).queryByText("Peachy Acres")).not.toBeInTheDocument();
    expect(screen.getByTestId("wordmark")).toBeInTheDocument();
  });

  it("setup keeps its top-bar title", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: null });
        return Response.json({ userName: "CozyOtter7" });
      }),
    );
    render(<App />);
    await screen.findByText("Step 1 of 2");
    expect(within(screen.getByRole("banner")).getByText("Peachy Acres")).toBeInTheDocument();
  });
});

describe("ACT-4: result toasts queue independently from the stage", () => {
  it("keeps the action stage free of a persistent result card", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    gameServer();
    render(<ActivityScreen activity={fishingAt(pondFor("sprong"))} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    const cast = () => screen.getByRole("button", { name: /Cast your line|Casting/ });
    await waitFor(() => expect(cast()).toBeEnabled());
    await userEvent.click(cast());
    await screen.findByTestId("latest-find");
    await waitFor(() => expect(cast()).toBeEnabled());
    await userEvent.click(cast());
    expect(screen.queryByTestId("latest-find")).not.toBeInTheDocument();
    expect(screen.getByTestId("activity-sprite")).toHaveAttribute("data-phase", "action");
  });
});
