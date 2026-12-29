import { balance } from "@shared/balance";
import { FISH } from "@shared/fish";
import type { AquariumFish } from "@shared/types";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AquariumScreen from "../src/components/AquariumScreen";
import { categoryOf } from "../src/itemInfo";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";
import { FARM_BANNERS, AQUARIUM_PICTURES, PRELOAD_IMAGES } from "../src/icons";
import { HeroBanner } from "../src/components/Hero";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { FISH_SIZE, MARGIN, type Swimmer, drawn, resting, startSwimming, swim, waterIn } from "../src/swim";
import { setOn } from "../src/switches";

// Covers docs/ux/aquarium.md, and docs/design/aquarium.md as the page shows it.

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const fishOf = (...ids: string[]) => ids.map((itemId, i) => ({ id: `f${i}`, itemId })) as AquariumFish[];

function setup({ built = true, fish = [] as AquariumFish[], bag = {} as Record<string, number>, answer }: { built?: boolean; fish?: AquariumFish[]; bag?: Record<string, number>; answer?: () => Response | Promise<Response> } = {}) {
  const posts: [string, unknown][] = [];
  let tank = fish;
  const have = { ...bag };
  const items = () => Object.entries(have).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
  const view = () => ({ built, cost: balance.aquarium.cost, capacity: 10, fish: tank });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1/me", "");
      if (path === "/inventory") return Response.json({ items: items() });
      if (path === "/aquarium") return Response.json(view());
      const body = JSON.parse(String(init!.body)) as { itemId: AquariumFish["itemId"]; quantity?: number };
      const { itemId, quantity: n = 1 } = body;
      posts.push([path, body]);
      if (answer) return answer();
      if (path === "/aquarium/fish") {
        tank = [...tank, ...Array.from({ length: n }, (_, i) => ({ id: `new${tank.length + i}`, itemId }))];
        have[itemId]! -= n;
      } else {
        const gone = tank.find((f) => f.itemId === itemId)!;
        tank = tank.filter((f) => f !== gone);
        have[itemId] = (have[itemId] ?? 0) + 1;
      }
      return Response.json({ ...view(), items: items() });
    }),
  );
  const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn() };
  function Page() {
    const [now, setNow] = useState<never[] | null>(null);
    return <AquariumScreen items={now} onItems={(i) => setNow(i as never[])} random={() => 0.5} {...spies} />;
  }
  const page = render(<Page />);
  return { posts, page, ...spies };
}
const add = () => screen.getByRole("button", { name: "Add fish" });
const remove = () => screen.getByRole("button", { name: "Remove fish" });
const pictures = () => [...screen.getByTestId("tank").querySelectorAll<HTMLImageElement>("[data-testid=fish]")];

describe("AQUAUI-1: the page", () => {
  it("has its own name and tile picture; with none built leads to Walter", async () => {
    expect(PAGES.aquarium).toEqual({ name: "Aquarium", iconSrc: "/icons/menu-aquarium.png" });
    const { onWalter } = setup({ built: false });
    expect(await screen.findByText("No aquarium yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Walter" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("says so when the farm can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    const onOffline = vi.fn();
    render(<AquariumScreen items={null} onItems={vi.fn()} onOffline={onOffline} onWalter={vi.fn()} />);
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("AQUAUI-2: the count, two buttons, and the tank", () => {
  it("counts the fish and shows each one; the tank is read aloud", async () => {
    setup({ fish: fishOf("trout", "bloom-bass", "trout"), bag: { trout: 1 } });
    expect(await screen.findByText("3 of 10 fish")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Your aquarium, with 2 Trout, 1 Bloom Bass" })).toBeInTheDocument();
    expect(pictures().map((p) => p.getAttribute("src"))).toEqual(["trout", "bloom-bass", "trout"].map((id) => `/icons/item-${id}.png`));
  });

  it("a progress bar, and the user's painting behind the fish", async () => {
    setup({ fish: fishOf("trout", "trout"), bag: { trout: 1 } });
    const bar = await screen.findByRole("progressbar", { name: "2 of 10 fish" });
    expect([bar.getAttribute("aria-valuenow"), bar.getAttribute("aria-valuemax")]).toEqual(["2", "10"]);
    expect((bar.firstElementChild as HTMLElement).style.width).toBe("20%");
    expect(screen.getByTestId("tank").querySelector("img")).toHaveAttribute("src", AQUARIUM_PICTURES.tank);
    for (const file of Object.values(AQUARIUM_PICTURES)) {
      const on = path.join(import.meta.dirname, "../public", file);
      expect(existsSync(on), file).toBe(true);
      expect(statSync(on).size, file).toBeLessThan(200_000);
      expect(PRELOAD_IMAGES).toContain(file);
    }
  });

  it("an empty one says so", async () => {
    setup({ bag: { trout: 1 } });
    expect(await screen.findByText("0 of 10 fish")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Your aquarium, empty" })).toHaveTextContent("No fish yet.");
  });
});

describe("AQUAUI-4: Add fish", () => {
  it("the Bag's fish and nothing else, as the Bag shows them; a tap opens the card, with how many to add", async () => {
    const { posts, onToast } = setup({ bag: { trout: 3, stone: 5, "cooked-fish": 2, "bloom-bass": 1 } });
    await waitFor(() => expect(add()).toBeEnabled());
    await userEvent.click(add());
    const sheet = screen.getByRole("dialog", { name: "Which fish do you want to add?" });
    expect(within(sheet).getAllByRole("button").map((l) => l.getAttribute("aria-label")).filter(Boolean)).toEqual(["Trout, 3, Common", "Bloom Bass, 1, Rare"]);
    expect(within(sheet).getAllByTestId("rarity-dot")).toHaveLength(2); // INV-16
    await userEvent.click(within(sheet).getByRole("button", { name: /Trout/ }));
    const card = within(screen.getByTestId("item-card"));
    expect(card.getByTestId("item-price")).toHaveTextContent("Gill pays 10 Peachies each");
    expect(posts).toEqual([]);
    await userEvent.click(card.getByRole("button", { name: "All" }));
    await userEvent.click(card.getByRole("button", { name: "Add 3" }));
    expect(await screen.findByText("3 of 10 fish")).toBeInTheDocument();
    expect(posts).toEqual([["/aquarium/fish", { itemId: "trout", quantity: 3 }]]);
    expect(pictures()).toHaveLength(3);
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-trout.png", text: "3 Trout are in the tank" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("never offers more than there's room for", async () => {
    setup({ fish: fishOf(...Array.from({ length: 8 }, () => "bloom-bass")), bag: { trout: 5 } });
    await waitFor(() => expect(add()).toBeEnabled());
    await userEvent.click(add());
    await userEvent.click(screen.getByRole("button", { name: "Trout, 5, Common" }));
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByRole("button", { name: "Add 2" })).toBeEnabled();
  });

  it("is off when the tank is full, or the Bag has no fish", async () => {
    const { page } = setup({ fish: fishOf(...Array.from({ length: 10 }, () => "trout")), bag: { trout: 1 } });
    expect(await screen.findByText("10 of 10 fish · The tank is full")).toBeInTheDocument();
    expect(add()).toBeDisabled();
    await waitFor(() => expect(remove()).toBeEnabled());
    page.unmount();
    forgetKnown();
    setup({ bag: { "cooked-fish": 1 } });
    expect(await screen.findByText("0 of 10 fish · No fish in your Bag")).toBeInTheDocument();
    expect(add()).toBeDisabled();
  });

  it("a refusal says why and shows what's really there; no answer means offline", async () => {
    const first = setup({ bag: { trout: 1 }, answer: () => Response.json({ error: { code: "already_full", message: "The tank is full." } }, { status: 409 }) });
    await waitFor(() => expect(add()).toBeEnabled());
    await userEvent.click(add());
    await userEvent.click(screen.getByRole("button", { name: /Trout/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add 1" }));
    await waitFor(() => expect(first.onToast).toHaveBeenCalledWith({ icon: "/icons/item-trout.png", text: "The tank is full." }));
    await waitFor(() => expect(add()).toBeEnabled());
    first.page.unmount();
    const second = setup({ bag: { trout: 1 }, answer: () => Promise.reject(new Error("down")) });
    await waitFor(() => expect(add()).toBeEnabled());
    await userEvent.click(add());
    await userEvent.click(screen.getByRole("button", { name: /Trout/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add 1" }));
    await waitFor(() => expect(second.onOffline).toHaveBeenCalled());
  });
});

describe("AQUAUI-10: tapping a fish in the tank", () => {
  /** Where the first fish's middle is, from its CSS. */
  const spotOf = (picture: HTMLImageElement) => /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(picture.style.transform)!.slice(1, 3).map((n) => Number(n) + FISH_SIZE / 2) as [number, number];

  it("near it is enough; its pop-up says what it is, and Take out puts it back in the Bag", async () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const { posts } = setup({ fish: fishOf("aurora-ray") });
    await waitFor(() => expect(remove()).toBeEnabled());
    const [x, y] = spotOf(pictures()[0]!);
    fireEvent.click(screen.getByTestId("tank"), { clientX: x + FISH_SIZE * 0.6, clientY: y });
    const about = screen.getByRole("dialog", { name: "Aurora Ray" });
    for (const text of ["No. 105", "Mythic", "Winter", "5,000 Peachies"]) expect(about).toHaveTextContent(text);
    await userEvent.click(within(about).getByRole("button", { name: "Take out" }));
    expect(await screen.findByText("No fish yet.")).toBeInTheDocument();
    expect(posts).toEqual([["/aquarium/removals", { itemId: "aurora-ray" }]]);
  });

  it("AQUAUI-2: the water does nothing", async () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    setup({ fish: fishOf("trout") });
    await screen.findByText(/1 of 10 fish/);
    const [x, y] = spotOf(pictures()[0]!);
    fireEvent.click(screen.getByTestId("tank"), { clientX: x + FISH_SIZE, clientY: y });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("each kind has a button for VoiceOver; full screen too, where Escape closes only the pop-up", async () => {
    setup({ fish: fishOf("trout", "trout", "bloom-bass") });
    await screen.findByText(/3 of 10 fish/);
    expect(screen.getAllByRole("button", { name: /^About/ }).map((b) => b.textContent)).toEqual(["About Trout", "About Bloom Bass"]);
    await userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    const full = screen.getByRole("dialog", { name: "Your aquarium, full screen" });
    await userEvent.click(within(full).getByRole("button", { name: "About Trout" }));
    expect(screen.getByRole("dialog", { name: "Trout" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Trout" })).toBeNull());
    expect(full).toBeInTheDocument();
  });
});

describe("AQUAUI-5: Remove fish", () => {
  it("lists the tank's fish by kind; a tap puts one back in the Bag", async () => {
    const { posts, onToast } = setup({ fish: fishOf("trout", "bloom-bass", "trout") });
    await waitFor(() => expect(remove()).toBeEnabled());
    await userEvent.click(remove());
    const sheet = screen.getByRole("dialog", { name: "Which fish do you want to remove?" });
    expect(within(sheet).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Trout2 in the tank", "Bloom Bass1 in the tank"]);
    await userEvent.click(within(sheet).getByRole("button", { name: /Trout/ }));
    expect(await screen.findByText("2 of 10 fish")).toBeInTheDocument();
    expect(posts).toEqual([["/aquarium/removals", { itemId: "trout" }]]);
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-trout.png", text: "+1 Trout" });
    await waitFor(() => expect(add()).toBeEnabled()); // the Trout is in the Bag again
  });

  it("is off with none in the tank, and Not now changes nothing", async () => {
    const { page } = setup({ bag: { trout: 1 } });
    expect(await screen.findByText("No fish yet.")).toBeInTheDocument();
    expect(remove()).toBeDisabled();
    page.unmount();
    forgetKnown();
    const { posts } = setup({ fish: fishOf("trout") });
    await waitFor(() => expect(remove()).toBeEnabled());
    await userEvent.click(remove());
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posts).toEqual([]);
  });
});

describe("AQUAUI-3: swimming", () => {
  it("fish are 96 points wide", async () => {
    setup({ fish: fishOf("trout") });
    await screen.findByText(/1 of 10 fish/);
    expect([FISH_SIZE, pictures()[0]!.style.width]).toEqual([96, "96px"]);
  });

  const TANK = { width: 360, height: 432 };
  /** The same dice every run. */
  const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  it("goes everywhere, both ways, facing the way it goes, and never leaves the box", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const random = dice(seed * 7919);
      let fish: Swimmer = startSwimming(0, TANK, random);
      const xs: number[] = [];
      const faces = new Set<number>();
      for (let t = 0; t < 120 * 60; t++) {
        fish = swim(fish, TANK, 1 / 60, random);
        expect(fish.x).toBeGreaterThanOrEqual(MARGIN);
        expect(fish.x).toBeLessThanOrEqual(TANK.width - MARGIN);
        expect(fish.y).toBeGreaterThanOrEqual(MARGIN);
        expect(fish.y).toBeLessThanOrEqual(TANK.height - MARGIN);
        if (Math.abs(fish.vx) > 10 && Math.abs(fish.face) > 0.95) {
          faces.add(Math.sign(fish.face));
          expect(Math.sign(fish.face)).toBe(Math.sign(fish.vx));
        }
        xs.push(fish.x);
      }
      expect(faces.size).toBe(2);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(TANK.width / 3);
    }
  });

  it("stays above the sand", async () => {
    setup({ fish: fishOf("trout", "trout", "trout", "trout", "trout") });
    await screen.findByText(/5 of 10 fish/);
    for (const p of pictures()) expect(parseFloat(/, ([\d.]+)px/.exec(p.style.transform)![1]!) + FISH_SIZE).toBeLessThan(waterIn({ width: 360, height: 430 }, 0.872).height);
    // A picture as tall as the box, and one that is taller because the box is wide.
    expect(waterIn({ width: 100, height: 400 }, 0.5).height).toBe(368);
    expect(waterIn({ width: 400, height: 200 }, 0.5).height).toBe(136);
  });

  it("each at its own speed and depth", () => {
    const random = dice(42);
    const all = Array.from({ length: 10 }, (_, n) => startSwimming(n, TANK, random));
    expect(new Set(all.map((f) => f.speed)).size).toBe(10);
    expect(new Set(all.map((f) => f.depth)).size).toBe(10);
  });

  it("AQUAUI-4: a new one starts outside a side and swims in", () => {
    for (const side of [0.1, 0.9]) {
      let fish = startSwimming(0, TANK, () => side, true);
      expect(fish.x < 0 || fish.x > TANK.width).toBe(true);
      for (let t = 0; t < 5 * 60; t++) fish = swim(fish, TANK, 1 / 60, () => 0.5);
      expect(fish.x).toBeGreaterThan(MARGIN);
      expect(fish.x).toBeLessThan(TANK.width - MARGIN);
    }
  });

  it("the page moves them frame by frame, and stops when it's closed", async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
    const cancel = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const { page } = setup({ fish: fishOf("trout") });
    await screen.findByText(/1 of 10 fish/);
    const before = pictures()[0]!.style.transform;
    expect(before).toMatch(/^translate3d\(/);
    await waitFor(() => expect(frames).not.toHaveLength(0)); // the page asks for its first frame after it's drawn
    act(() => {
      for (let ms = 0; ms < 2000; ms += 40) frames.pop()!(ms);
    });
    expect(pictures()[0]!.style.transform).not.toBe(before);
    page.unmount();
    expect(cancel).toHaveBeenCalled();
  });
});

describe("AQUAUI-8: bubbles", () => {
  it("rise from the plants on both sides, behind the fish", async () => {
    setup({ fish: fishOf("trout") });
    await screen.findByText(/1 of 10 fish/);
    const bubbles = [...screen.getByTestId("tank").querySelectorAll<HTMLImageElement>(".bubble")];
    expect(bubbles).toHaveLength(8);
    for (const b of bubbles) expect(b.getAttribute("src")).toBe(AQUARIUM_PICTURES.bubble);
    const lefts = bubbles.map((b) => parseFloat(b.style.left));
    expect(lefts.every((l) => l < 20 || l > 75)).toBe(true);
    expect(lefts.some((l) => l < 20) && lefts.some((l) => l > 75)).toBe(true);
    expect(bubbles.at(-1)!.compareDocumentPosition(pictures()[0]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("AQUAUI-9: full screen", () => {
  it("the tall tank with the same fish; the close button and Escape go back", async () => {
    setup({ fish: fishOf("trout", "bloom-bass") });
    await screen.findByText(/2 of 10 fish/);
    const open = () => userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    await open();
    const full = screen.getByRole("dialog", { name: "Your aquarium, full screen" });
    expect(full.querySelector("img")).toHaveAttribute("src", AQUARIUM_PICTURES.tall);
    expect(within(full).getAllByTestId("fish").map((f) => f.getAttribute("src"))).toEqual(["/icons/item-trout.png", "/icons/item-bloom-bass.png"]);
    const close = within(full).getByRole("button", { name: "Close" });
    expect(close).toHaveFocus();
    await userEvent.click(close);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Full screen" })).toHaveFocus();
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("SHELL-21: the page curves up over its picture", () => {
  it("only when asked to", () => {
    const { rerender } = render(<HeroBanner src={FARM_BANNERS.aquarium} alt="" curved />);
    expect(screen.getByTestId("page-curve")).toBeEmptyDOMElement();
    rerender(<HeroBanner src={FARM_BANNERS.kitchen} alt="" />);
    expect(screen.queryByTestId("page-curve")).toBeNull();
  });
});

describe("AQUAUI-6: Reduce Motion", () => {
  it("the fish stay still, spread around the tank", async () => {
    setOn("calm", true);
    const loop = vi.fn();
    vi.stubGlobal("requestAnimationFrame", loop);
    setup({ fish: fishOf("trout", "bloom-bass", "trout", "trout") });
    await screen.findByText(/4 of 10 fish/);
    expect(new Set(pictures().map((p) => p.style.transform)).size).toBe(4);
    expect(loop).not.toHaveBeenCalled();
    expect(screen.getByTestId("tank").querySelector(".bubble")).toBeNull();
    const tank = { width: 360, height: 432 };
    const spots = Array.from({ length: 10 }, (_, n) => resting(n, 10, tank));
    expect(new Set(spots.map(drawn)).size).toBe(10);
    for (const { x, y } of spots) expect(x >= MARGIN && x <= tank.width - MARGIN && y >= MARGIN && y <= tank.height - MARGIN).toBe(true);
  });
});

describe("AQUA-3: the Bag's Fish category is the same list", () => {
  it("every fish, and only fish", () => {
    for (const id of FISH) expect(categoryOf(id)).toBe("fish");
    expect(categoryOf("cooked-fish")).toBe("food");
  });
});
