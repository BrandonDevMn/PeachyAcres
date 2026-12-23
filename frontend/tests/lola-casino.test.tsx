import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BlackjackHand } from "@shared/types";
import App from "../src/App";
import { townTiles } from "./helpers/nav";
import { BlackjackScreen, SlotsScreen } from "../src/components/CasinoScreens";
import { LOLA, pick } from "../src/casino";
import { PAGES, TOWN_BIOS } from "../src/menus";
import { asksForEnergy } from "./helpers/energy";

// Covers docs/design/casino.md (the app): Lola in town, her page, Slots
// and Blackjack in her words.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STATS = { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } };
const hand = (over: Partial<BlackjackHand> = {}): BlackjackHand => ({
  id: "h1",
  turn: 0,
  status: "active",
  player: [{ rank: "10", suit: "hearts" }, { rank: "6", suit: "clubs" }],
  dealer: [{ rank: "K", suit: "spades" }, null],
  playerTotal: 16,
  dealerTotal: 10,
  goldWon: 0,
  ...over,
});

function calm() {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TOWN-1, CASINO-8: Lola in Town", () => {
  it("a tile, her page with a greeting and all four games; Back from a game goes to her", async () => {
    calm();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "gold", quantity: 10 }] });
        if (url === "/api/v1/me/casino/blackjack") return Response.json({ hand: null });
        throw new Error(`unexpected ${url}`);
      }),
    );
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const tile = (await townTiles())[7]!;
    expect(tile).toHaveAccessibleName("The Lucky Peach, Casino");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-lola.png");
    await userEvent.click(tile);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "The Lucky Peach" })).toBeInTheDocument();
    expect(screen.getByText("Lola Stakes")).toBeInTheDocument(); // TOWNUI-2: the person's card
    expect(screen.getByRole("img", { name: "Lola Stakes" })).toHaveAttribute("src", "/icons/person-lola.png");
    expect(screen.getByTestId("lola-greeting")).toHaveTextContent("Warm seat, fresh deck?");
    const games = within(screen.getByRole("list", { name: "Games" })).getAllByRole("button");
    expect(games.map((g) => g.textContent)).toEqual(["Slots2 Peachies · 5 energy a spin›", "Blackjack2 Peachies · 5 energy a hand›", "SolitaireFree · 5 energy a game›", "Hay ThereFree · 1 energy a run›"]);
    await userEvent.click(games[1]!);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Blackjack" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to The Lucky Peach" }));
    await userEvent.click(screen.getByRole("button", { name: /Slots/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Slots" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to The Lucky Peach" }));
    expect(within(screen.getByRole("banner")).queryByRole("button")).not.toBeInTheDocument(); // SHELL-6
  });

  it("her words and pages are the user's", () => {
    expect(TOWN_BIOS.lola).toBe(LOLA.bio);
    expect(LOLA.greetings).toHaveLength(3);
    expect(LOLA.slots.lose).toContain("Close! Even the cherries winced.");
    expect(LOLA.blackjack.bust).toEqual(["Over twenty-one—whoops-a-daisy!", "Bust! That hand got ambitious."]);
    expect([PAGES.lola.parent, PAGES.slots.parent, PAGES.blackjack.parent]).toEqual([undefined, "lola", "lola"]);
    expect(pick(["a", "b", "c"], () => 0.99)).toBe("c");
  });
});

function screenProps(gold: number | null = 10, energy = 90) {
  return { gold, stats: { ...STATS, energy: { current: energy, max: 100 } }, onItems: vi.fn(), onStats: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
}

describe("CASINO-3, CASINO-8: Slots", () => {
  it("a win shows three of a kind, Lola's win line and a toast", async () => {
    calm();
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ reels: ["egg", "egg", "egg"], win: true, goldWon: 3, items: [{ itemId: "gold", quantity: 11 }], stats: STATS }, { status: 201 })));
    const props = screenProps();
    render(<SlotsScreen {...props} />);
    await userEvent.click(screen.getByRole("button", { name: /Spin/ }));
    await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent("Three Peachies! The reels approve."));
    expect(within(screen.getByRole("list", { name: "Reels" })).getAllByRole("img").map((i) => i.getAttribute("alt"))).toEqual(["Egg", "Egg", "Egg"]);
    expect(props.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 11 }]);
    expect(props.onStats).toHaveBeenCalledWith(STATS);
    expect(props.onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "+3 Peachies" });
  });

  it("a loss says so; the reels tumble while spinning", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ reels: ["egg", "peach", "trout"], win: false, goldWon: 0, items: [], stats: STATS }, { status: 201 })));
    const props = screenProps();
    render(<SlotsScreen {...props} />);
    await userEvent.click(screen.getByRole("button", { name: /Spin/ }));
    expect(screen.getByRole("button", { name: /Spinning/ })).toBeDisabled();
    await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent("The reels are feeling bashful."), { timeout: 2000 });
    expect(props.onToast).not.toHaveBeenCalled();
  });

  it("broke or tired: greyed out with Lola's line; a refusal says it too", async () => {
    calm();
    const broke = render(<SlotsScreen {...screenProps(1)} />);
    expect(screen.getByRole("button", { name: /Spin/ })).toBeDisabled();
    expect(screen.getByTestId("lola-says")).toHaveTextContent("You'll need 2 Peachies, sugar.");
    broke.unmount();
    const tired = render(<SlotsScreen {...screenProps(10, 4)} />);
    expect(screen.getByTestId("lola-says")).toHaveTextContent("Rest up—games need 5 energy.");
    await asksForEnergy(screen.getByRole("button", { name: /Spin/ }), 5);
    tired.unmount();
    for (const [code, said] of [["no_gold", LOLA.broke], ["too_tired", LOLA.tired]] as const) {
      vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code, message: "x" } }, { status: 409 })));
      const r = render(<SlotsScreen {...screenProps()} />);
      await userEvent.click(screen.getByRole("button", { name: /Spin/ }));
      await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent(said));
      r.unmount();
    }
  });

  it("a failure goes offline", async () => {
    calm();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const props = screenProps();
    render(<SlotsScreen {...props} />);
    await userEvent.click(screen.getByRole("button", { name: /Spin/ }));
    await waitFor(() => expect(props.onOffline).toHaveBeenCalled());
  });
});

describe("CASINO-7, CASINO-8: Blackjack", () => {
  function table(answers: Record<string, () => Response>) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const key = `${init?.method ?? "GET"} ${url}`;
        const answer = answers[key];
        if (!answer) throw new Error(`unexpected ${key}`);
        return answer();
      }),
    );
  }

  it("deal, see the cards (dealer's hidden), hit, stand and win", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    let step = 0;
    table({
      "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: null }),
      "POST /api/v1/me/casino/blackjack": () => Response.json({ hand: hand(), items: [{ itemId: "gold", quantity: 8 }], stats: STATS }, { status: 201 }),
      "POST /api/v1/me/casino/blackjack/moves": () =>
        ++step === 1
          ? Response.json({ hand: hand({ turn: 1, player: [...hand().player, { rank: "3", suit: "diamonds" }], playerTotal: 19 }), items: [] })
          : Response.json({ hand: hand({ turn: 2, status: "won", dealer: [{ rank: "K", suit: "spades" }, { rank: "7", suit: "hearts" }], dealerTotal: 17, playerTotal: 19, goldWon: 3 }), items: [{ itemId: "gold", quantity: 11 }] }),
    });
    const props = screenProps();
    render(<BlackjackScreen {...props} />);
    expect(await screen.findByText("Deal to start a hand.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Deal/ }));
    expect(await screen.findByRole("listitem", { name: "Face-down card" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "You" })).getAllByRole("listitem").map((c) => c.getAttribute("aria-label"))).toEqual(["10 of hearts", "6 of clubs"]);
    expect(screen.getByTestId("dealer-total")).toHaveTextContent("10");
    expect(props.onStats).toHaveBeenCalledWith(STATS);
    await userEvent.click(screen.getByRole("button", { name: "Hit" }));
    await waitFor(() => expect(screen.getByTestId("your-total")).toHaveTextContent("19"));
    expect(fetch).toHaveBeenLastCalledWith("/api/v1/me/casino/blackjack/moves", expect.objectContaining({ body: JSON.stringify({ handId: "h1", turn: 0, action: "hit" }) }));
    await userEvent.click(screen.getByRole("button", { name: "Stand" }));
    await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent("Clean hand! Three Peachies for you."));
    expect(screen.getByRole("listitem", { name: "7 of hearts" })).toBeInTheDocument();
    expect(props.onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "+3 Peachies" });
    expect(screen.getByRole("button", { name: /Deal again/ })).toBeEnabled();
  });

  it("an open hand comes back after a reload; bust and lose use Lola's lines", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    let next: BlackjackHand = hand({ turn: 1, status: "bust", playerTotal: 25 });
    table({
      "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: hand({ player: [{ rank: "A", suit: "spades" }, { rank: "Q", suit: "diamonds" }] }) }),
      "POST /api/v1/me/casino/blackjack/moves": () => Response.json({ hand: next, items: [] }),
    });
    const r = render(<BlackjackScreen {...screenProps()} />);
    expect(await screen.findByRole("listitem", { name: "Ace of spades" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Queen of diamonds" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hit" }));
    await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent("Over twenty-one—whoops-a-daisy!"));
    r.unmount();
    next = hand({ turn: 1, status: "lost", dealer: [{ rank: "J", suit: "clubs" }, { rank: "9", suit: "hearts" }] });
    render(<BlackjackScreen {...screenProps()} />);
    await userEvent.click(await screen.findByRole("button", { name: "Stand" }));
    await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent("Dealer wins. Tea still likes you."));
    expect(screen.getByRole("listitem", { name: "Jack of clubs" })).toBeInTheDocument();
  });

  it("refusals: broke and tired in Lola's words; a moved-on hand shows the server's", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    for (const [code, said] of [["no_gold", LOLA.broke], ["too_tired", LOLA.tired]] as const) {
      table({
        "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: null }),
        "POST /api/v1/me/casino/blackjack": () => Response.json({ error: { code, message: "x" } }, { status: 409 }),
      });
      const r = render(<BlackjackScreen {...screenProps()} />);
      await userEvent.click(await screen.findByRole("button", { name: /^Deal/ }));
      await waitFor(() => expect(screen.getByTestId("lola-says")).toHaveTextContent(said));
      r.unmount();
    }
    table({
      "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: hand() }),
      "POST /api/v1/me/casino/blackjack/moves": () => Response.json({ error: { code: "stale_turn", message: "x" }, hand: hand({ turn: 1, playerTotal: 20, player: [{ rank: "10", suit: "hearts" }, { rank: "K", suit: "clubs" }] }) }, { status: 409 }),
    });
    const r = render(<BlackjackScreen {...screenProps()} />);
    await userEvent.click(await screen.findByRole("button", { name: "Hit" }));
    await waitFor(() => expect(screen.getByTestId("your-total")).toHaveTextContent("20"));
    r.unmount();
    // A hand already open (another tab dealt): the screen reads it.
    let reads = 0;
    table({
      "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: reads++ ? hand() : null }),
      "POST /api/v1/me/casino/blackjack": () => Response.json({ error: { code: "hand_open", message: "x" } }, { status: 409 }),
    });
    render(<BlackjackScreen {...screenProps()} />);
    await userEvent.click(await screen.findByRole("button", { name: /^Deal/ }));
    expect(await screen.findByRole("button", { name: "Stand" })).toBeInTheDocument();
  });

  it("broke before dealing: greyed out; a failed read or move goes offline", async () => {
    table({ "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: null }) });
    const r = render(<BlackjackScreen {...screenProps(0)} />);
    expect(await screen.findByRole("button", { name: /^Deal/ })).toBeDisabled();
    expect(screen.getByTestId("lola-says")).toHaveTextContent(LOLA.broke);
    r.unmount();
    table({ "GET /api/v1/me/casino/blackjack": () => new Response("", { status: 500 }) });
    const p1 = screenProps();
    const r2 = render(<BlackjackScreen {...p1} />);
    await waitFor(() => expect(p1.onOffline).toHaveBeenCalled());
    r2.unmount();
    table({
      "GET /api/v1/me/casino/blackjack": () => Response.json({ hand: hand() }),
      "POST /api/v1/me/casino/blackjack/moves": () => new Response("", { status: 500 }),
    });
    const p2 = screenProps();
    render(<BlackjackScreen {...p2} />);
    await userEvent.click(await screen.findByRole("button", { name: "Stand" }));
    await waitFor(() => expect(p2.onOffline).toHaveBeenCalled());
    await act(() => Promise.resolve());
  });
});
