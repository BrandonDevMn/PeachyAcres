import { cleanup, act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import BattleScreen, { BATTLE_AUTO_GAP_MS, POSE_MS, eventText } from "../src/components/BattleScreen";
import { forgetField } from "../src/components/FieldScreen";
import { forgetShops } from "../src/components/MerchantScreen";
import { dateFromDayCount } from "../src/calendar";
import { setMyTools } from "../src/myTools";
import type { Battle } from "@shared/types";
import { openPlace } from "./helpers/nav";
import { setOn } from "../src/switches";

// Covers docs/design/combat.md (browser side), and the app's part of AC-6 (resume and
// blocked sleep). The rules, dice and safety are tested on the server.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  forgetField();
  forgetShops();
});

const stats = (health: number, energy = 900) => ({ energy: { current: energy, max: 1000 }, health: { current: health, max: 10 } });
const SASQUATCH: Battle = { id: "b1", enemy: "sasquatch", placeId: "acornwhistle-woods", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" };
const PLAYER = { userName: "SunnyPeach42", iconId: "fox", stats: stats(10) };

function reduceMotion(on: boolean) {
  setOn("calm", on);
}

type TurnBody = { battleId: string; turn: number; requestId: string; action: string };

/** A server that answers turns from a script; records every turn sent. */
function turnServer(script: ((body: TurnBody) => Response)[]) {
  const sent: TurnBody[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/battle/turns") {
        const body = JSON.parse(String(init!.body)) as TurnBody;
        sent.push(body);
        return script.shift()!(body);
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return sent;
}

function screenFor(battle: Battle = SASQUATCH, extra: Partial<Parameters<typeof BattleScreen>[0]> = {}) {
  const props = { battle, player: PLAYER, onStats: vi.fn(), onItems: vi.fn(), onDone: vi.fn(), onOffline: vi.fn(), ...extra };
  render(<BattleScreen {...props} />);
  return props;
}

describe("COMBAT-19, COMBAT-20: spell scrolls in a battle", () => {
  it("say what they did", () => {
    expect(eventText({ type: "you_hit", amount: 4, spell: "firebolt-scroll" }, "sasquatch")).toBe("You cast Firebolt at Sasquatch! It hit, dealing 4 fire damage.");
    expect(eventText({ type: "you_hit", amount: 8, spell: "firebolt-scroll", weak: true }, "sasquatch")).toBe("You cast Firebolt at Sasquatch! It hit, dealing 8 fire damage. Sasquatch is weak to fire!");
    expect(eventText({ type: "you_miss", spell: "firebolt-scroll" }, "sasquatch")).toBe("You cast Firebolt at Sasquatch! It missed.");
  });

  const open = async (energy: number) => {
    const sent: { action: string; itemId?: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "firebolt-scroll", quantity: 1 }, { itemId: "health-potion", quantity: 1 }, { itemId: "stone", quantity: 1 }] });
      sent.push(JSON.parse(String(init!.body)));
      return Response.json({ battle: { ...SASQUATCH, enemyHp: 2, turn: 1 }, events: [{ type: "you_hit", amount: 4, spell: "firebolt-scroll" }, { type: "enemy_miss", move: "big-swat" }], stats: stats(5, energy - 60), items: [], tools: [] });
    }));
    screenFor(SASQUATCH, { player: { ...PLAYER, stats: stats(5, energy) } });
    await userEvent.click(screen.getByRole("button", { name: "Item" }));
    return sent;
  };

  it("are under Item with the food; one tap casts", async () => {
    const sent = await open(900);
    expect(await screen.findByText("Using one takes your turn.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Drink Health Potion/ })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: /^Cast Firebolt Scroll/ }));
    await waitFor(() => expect(sent).toMatchObject([{ action: "item", itemId: "firebolt-scroll" }]));
    expect(await screen.findByTestId("battle-message")).toHaveTextContent("You cast Firebolt at Sasquatch!");
  });

  it("too tired says how much it takes", async () => {
    await open(59);
    expect(await screen.findByText(/You need 60 energy\./)).toBeInTheDocument();
  });
});

describe("BATTLEUI-1, BATTLEUI-2: the layout", () => {
  it("you on the left and the enemy on the right, face to face, each with their health; then what happened, then four buttons", () => {
    turnServer([]);
    screenFor({ ...SASQUATCH, level: 3 });
    const fighters = screen.getByTestId("battle-fighters");
    const [you, enemy] = within(fighters).getAllByRole("img");
    expect(you).toHaveAccessibleName("SunnyPeach42"); // the avatar, AVATAR-22
    expect(enemy).toHaveAttribute("src", "/icons/enemy-sasquatch-1.png");
    expect(fighters).toHaveTextContent("SunnyPeach4210/10Sasquatch6/6");
    expect(within(fighters).getByRole("meter", { name: "Sasquatch's health" })).toHaveTextContent("6/6");
    expect(within(fighters).getByRole("meter", { name: "Your health" })).toHaveTextContent("10/10");
    const history = screen.getByRole("region", { name: "What happened" });
    expect(history).toHaveTextContent("Sasquatch blocks your way!");
    expect(fighters.compareDocumentPosition(history)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const buttons = screen.getAllByRole("button").slice(0, 4);
    expect(buttons.map((b) => b.textContent!.trim())).toEqual(["Attack", "Auto", "Item", "Run"]);
    for (const b of buttons) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("h-[4.5rem]");
      expect(history.compareDocumentPosition(b)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it("every event has its words", () => {
    expect(
      [
        { type: "you_hit", amount: 4 },
        { type: "enemy_hit", amount: 2, move: "bone-bonk" },
        { type: "you_miss" },
        { type: "enemy_miss", move: "rib-rattler" },
        { type: "initiative", you: 14, enemy: 9, first: "you" },
        { type: "initiative", you: 4, enemy: 9, first: "enemy" },
        { type: "escaped" },
        { type: "no_escape" },
        { type: "won", drop: "bone" },
        { type: "lost" },
      ].map((e) => eventText(e as Parameters<typeof eventText>[0], "rattlebones", "Iron Sword")),
    ).toEqual([
      "You swung your Iron Sword at Rattlebones! It hit, dealing 4 damage.",
      "Rattlebones used Bone Bonk! It hit, dealing 2 damage.",
      "You swung your Iron Sword at Rattlebones! It missed.",
      "Rattlebones used Rib Rattler! It missed.",
      "You rolled 14, Rattlebones rolled 9. You go first!",
      "You rolled 4, Rattlebones rolled 9. Rattlebones goes first!",
      "You got away!",
      "You couldn't get away!",
      "You won! You found a Bone.",
      "You're worn out... You head home to rest.",
    ]);
    // An answer saved before there were moves.
    expect(eventText({ type: "enemy_hit", amount: 1 }, "sasquatch")).toBe("Sasquatch attacked! It hit, dealing 1 damage.");
  });

  it("the whole fight stays in the box, the newest on top; VoiceOver hears only the last turn, in order", async () => {
    reduceMotion(true);
    turnServer([3, 2].map((amount, i) => () => Response.json({ battle: { ...SASQUATCH, enemyHp: 3 - i * 2, turn: i + 1 }, events: [{ type: "you_hit", amount }, { type: "enemy_hit", amount: 1 }], stats: stats(9 - i) })));
    screenFor();
    for (const amount of [3, 2]) {
      await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
      await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent(`You swung your Sword at Sasquatch! It hit, dealing ${amount} damage. Sasquatch attacked! It hit, dealing 1 damage.`));
    }
    const lines = [...screen.getByTestId("battle-history").querySelectorAll("p")].map((p) => p.textContent);
    const fist = "Sasquatch attacked! It hit, dealing 1 damage.";
    expect(lines).toEqual([fist, "You swung your Sword at Sasquatch! It hit, dealing 2 damage.", fist, "You swung your Sword at Sasquatch! It hit, dealing 3 damage.", "Sasquatch blocks your way!"]);
  });
});

describe("COMBAT-13, COMBAT-15, COMBAT-16: what the page shows", () => {
  it("how the fight began, the chance on Attack, and the armor worn", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "stone-sword", quantity: 1 }, { itemId: "stone-armor", quantity: 1 }] })));
    screenFor({ ...SASQUATCH, level: 10 }, { combat: 5, opening: [{ type: "initiative", you: 7, enemy: 19, first: "enemy" }, { type: "enemy_hit", amount: 2, move: "mega-hug" }] });
    expect(screen.getByTestId("battle-message")).toHaveTextContent("Sasquatch blocks your way! You rolled 7, Sasquatch rolled 19. Sasquatch goes first! Sasquatch used Mega Hug! It hit, dealing 2 damage.");
    // 50 + Combat level 5 + the Sword's 5 - its defense of 5.
    expect(await screen.findByRole("button", { name: "Attack 60 energy Neutral" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Stone Armor/ })).toHaveTextContent("Blocks 2 · 150 of 150 uses left");
  });

  it("no armor says where to get some", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "sword", quantity: 1 }] })));
    screenFor();
    await userEvent.click(await screen.findByRole("button", { name: /No armor/ }));
    expect(screen.getByRole("dialog", { name: "Your armor" })).toHaveTextContent("You have no armor. Make some at your workbench, or buy Iron Armor from Marnie Trinkett.");
  });
});

describe("BATTLEUI-4, COMBAT-4, COMBAT-7: turns", () => {
  it("attack: the message, the health, the enemy's pose after the answer, then idle again", async () => {
    reduceMotion(false);
    const sent = turnServer([
      () => Response.json({ battle: { ...SASQUATCH, enemyHp: 2, turn: 1 }, events: [{ type: "you_hit", amount: 4 }, { type: "enemy_hit", amount: 2 }], stats: stats(8) }),
    ]);
    const props = screenFor();
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("It hit, dealing 4 damage. Sasquatch attacked! It hit, dealing 2 damage."));
    expect(sent[0]).toMatchObject({ battleId: "b1", turn: 0, action: "attack" });
    expect(props.onStats).toHaveBeenCalledWith(stats(8));
    expect(screen.getByRole("meter", { name: "Sasquatch's health" })).toHaveTextContent("2/6");
    expect(screen.getByTestId("enemy").dataset.frame).toBe("2");
    await waitFor(() => expect(screen.getByTestId("enemy").dataset.frame).toBe("1"), { timeout: POSE_MS + 500 });
  });

  it("a hit without a hit back shows the flinch; Reduce Motion keeps it still", async () => {
    reduceMotion(false);
    turnServer([() => Response.json({ battle: { ...SASQUATCH, enemyHp: 3, turn: 1 }, events: [{ type: "you_hit", amount: 3 }], stats: stats(10) })]);
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    await waitFor(() => expect(screen.getByTestId("enemy").dataset.frame).toBe("3"));
  });

  it("with Reduce Motion the enemy doesn't change pose", async () => {
    reduceMotion(true);
    turnServer([() => Response.json({ battle: { ...SASQUATCH, enemyHp: 3, turn: 1 }, events: [{ type: "you_hit", amount: 3 }], stats: stats(10) })]);
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("It hit, dealing 3 damage."));
    expect(screen.getByTestId("enemy").dataset.frame).toBe("1");
  });

  it("buttons wait while a turn is on its way", async () => {
    reduceMotion(true);
    let release!: () => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await new Promise<void>((r) => (release = r));
        return Response.json({ battle: { ...SASQUATCH, turn: 1 }, events: [{ type: "no_escape" }, { type: "enemy_hit", amount: 1 }], stats: stats(9) });
      }),
    );
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    for (const name of [/^Attack/, "Item", "Run"]) expect(screen.getByRole("button", { name })).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(screen.getByRole("button", { name: /^Attack/ })).toBeEnabled());
    expect(screen.getByTestId("battle-message")).toHaveTextContent("You couldn't get away! Sasquatch attacked! It hit, dealing 1 damage.");
  });

  it("the item sheet: no food says so, Cancel costs no turn", async () => {
    const sent = turnServer([]);
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: "Item" }));
    const sheet = screen.getByRole("dialog", { name: "Items" });
    expect(sheet).toHaveTextContent("You have no food. Cook some in your kitchen.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([]);
  });

  it("BATTLEUI-6, COMBAT-7: eats from the item sheet, using the turn; a refusal isn't sent again", async () => {
    reduceMotion(true);
    const bag = [{ itemId: "scrambled-eggs", quantity: 2 }, { itemId: "stone", quantity: 4 }];
    const sent: Record<string, unknown>[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: bag });
        sent.push(JSON.parse(String(init!.body)));
        if (sent.length === 1)
          return Response.json({ battle: { ...SASQUATCH, turn: 1 }, events: [{ type: "ate", itemId: "scrambled-eggs", health: 3, energy: 0 }, { type: "enemy_hit", amount: 2 }], stats: stats(7), items: [{ itemId: "scrambled-eggs", quantity: 1 }] });
        return Response.json({ error: { code: "not_hungry", message: "You're full." } }, { status: 409 });
      }),
    );
    screenFor(SASQUATCH, { player: { ...PLAYER, stats: stats(6) } });
    const eat = async (left: number) => {
      await userEvent.click(screen.getByRole("button", { name: "Item" }));
      expect(within(await screen.findByRole("list", { name: "Food" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual([`Scrambled Eggs ×${left}+3 health, +100 energyEat`]);
      await userEvent.click(screen.getByRole("button", { name: "Eat Scrambled Eggs" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await eat(2);
    expect(screen.getByTestId("battle-message")).toHaveTextContent("You ate Scrambled Eggs: +3 health! Sasquatch attacked! It hit, dealing 2 damage.");
    await eat(1);
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("You're full."));
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(sent.map((s) => [s.action, s.itemId, s.turn])).toEqual([["item", "scrambled-eggs", 0], ["item", "scrambled-eggs", 1], ["run", undefined, 1]]);
  });

  it("COOK-5, COOK-7: Coffee is drunk, and off when energy is full", async () => {
    reduceMotion(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "coffee", quantity: 1 }] });
        return Response.json({ battle: { ...SASQUATCH, turn: 1 }, events: [{ type: "ate", itemId: "coffee", health: 0, energy: 250 }], stats: { health: { current: 6, max: 10 }, energy: { current: 1000, max: 1000 } }, items: [{ itemId: "coffee", quantity: 1 }] });
      }),
    );
    const energy = (current: number) => ({ health: { current: 6, max: 10 }, energy: { current, max: 100 } });
    screenFor(SASQUATCH, { player: { ...PLAYER, stats: energy(50) } });
    await userEvent.click(screen.getByRole("button", { name: "Item" }));
    await userEvent.click(await screen.findByRole("button", { name: "Drink Coffee" }));
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("You drank Coffee: +250 energy!"));
    cleanup();
    screenFor(SASQUATCH, { player: { ...PLAYER, stats: energy(100) } });
    await userEvent.click(screen.getByRole("button", { name: "Item" }));
    expect(await screen.findByRole("button", { name: "Drink Coffee" })).toBeDisabled();
    expect(screen.getByRole("list", { name: "Food" })).toHaveTextContent("Your energy is full.");
  });

  it("a network failure offers Try again with the very same request", async () => {
    reduceMotion(true);
    const sent = turnServer([
      () => {
        throw new TypeError("Failed to fetch");
      },
      () => Response.json({ battle: { ...SASQUATCH, enemyHp: 1, turn: 1 }, events: [{ type: "you_hit", amount: 5 }, { type: "enemy_hit", amount: 1 }], stats: stats(9) }),
    ]);
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection trouble");
    expect(screen.getByRole("button", { name: /^Attack/ })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("It hit, dealing 5 damage."));
    expect(sent[1]).toEqual(sent[0]);
  });

  it("a stale turn shows the battle as it is now; a refusal shows its message", async () => {
    turnServer([
      () => Response.json({ error: { code: "stale_turn", message: "The battle moved on." }, battle: { ...SASQUATCH, enemyHp: 4, turn: 3 } }, { status: 409 }),
      () => Response.json({ error: { code: "no_usable_item", message: "Nothing you can use yet." } }, { status: 409 }),
    ]);
    screenFor();
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    await waitFor(() => expect(screen.getByRole("meter", { name: "Sasquatch's health" })).toHaveTextContent("4/6"));
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    await waitFor(() => expect(screen.getByTestId("battle-message")).toHaveTextContent("Nothing you can use yet."));
  });
});

describe("BATTLEUI-5: the end", () => {
  it.each([
    ["won", "You won!", [{ type: "you_hit", amount: 5 }, { type: "won", drop: "tuft-of-fur" }]],
    ["fled", "You got away!", [{ type: "escaped" }]],
    ["lost", "Home to rest", [{ type: "you_hit", amount: 2 }, { type: "enemy_hit", amount: 2 }, { type: "lost" }]],
  ] as const)("%s: a card with Continue", async (status, title, events) => {
    reduceMotion(true);
    turnServer([() => Response.json({ battle: { ...SASQUATCH, turn: 1, status }, events, stats: stats(status === "lost" ? 1 : 10), items: status === "won" ? [{ itemId: "tuft-of-fur", quantity: 1 }] : undefined })]);
    const props = screenFor();
    await userEvent.click(screen.getByRole("button", { name: status === "fled" ? "Run" : /^Attack/ }));
    const end = await screen.findByTestId("battle-end");
    expect(end).toHaveTextContent(title);
    expect(screen.queryByRole("button", { name: /^Attack/ })).not.toBeInTheDocument();
    if (status === "won") {
      expect(end.querySelector("img")?.getAttribute("src")).toBe("/icons/item-tuft-of-fur.png");
      expect(props.onItems).toHaveBeenCalledWith([{ itemId: "tuft-of-fur", quantity: 1 }]);
      expect(screen.getByTestId("enemy").dataset.frame).toBe("4");
    }
    await userEvent.click(within(end).getByRole("button", { name: "Continue" }));
    expect(props.onDone).toHaveBeenCalledWith(expect.objectContaining({ status }));
  });
});

describe("COMBAT-3, COMBAT-10: in the game", () => {
  function game({ battle = null as Battle | null, startOn = false } = {}) {
    let active = battle;
    let turns = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(10, 100), date: dateFromDayCount(0) } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
        if (url === "/api/v1/me/field") return Response.json({ slots: [] });
        if (url === "/api/v1/me/battle") return Response.json({ battle: active });
        if (url === "/api/v1/me/sleep") return Response.json({ error: { code: "in_battle", message: "x" } }, { status: 409 });
        if (url === "/api/v1/me/foraging/forages") {
          if (startOn) {
            active = SASQUATCH;
            return Response.json({ roll: 0, d10: null, find: null, stats: stats(10, 90), battle: SASQUATCH });
          }
          return Response.json({ error: { code: "in_battle", message: "You're in a battle! Finish it first." } }, { status: 409 });
        }
        if (url === "/api/v1/me/battle/turns") {
          turns++;
          const body = JSON.parse(String(init!.body)) as TurnBody;
          const was = active ?? SASQUATCH;
          active = null;
          return Response.json({ battle: { ...was, turn: body.turn + 1, status: "fled" }, events: [{ type: "escaped" }], stats: stats(10, 90) });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    return { turns: () => turns, begin: () => void (active = SASQUATCH) };
  }

  it("a forage that starts a battle opens it without tabs; Continue goes back to the woodland", async () => {
    reduceMotion(true);
    game({ startOn: true });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Foraging");
    const forage = screen.getByRole("button", { name: /Forage|Foraging/ });
    await waitFor(() => expect(forage).toBeEnabled());
    await userEvent.click(forage);
    expect(await screen.findByTestId("battle-fighters")).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Acornwhistle Woods" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Home" })).not.toBeInTheDocument(); // docs/ux/app-shell.md
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Acornwhistle Woods" })).toBeInTheDocument();
  });

  it("COMBAT-6: a reload opens on the battle; Continue after it goes back to the place", async () => {
    reduceMotion(true);
    game({ battle: { ...SASQUATCH, enemy: "rattlebones", placeId: "pebblepick-tunnel" } });
    render(<App />);
    expect(await screen.findByTestId("battle-fighters")).toBeInTheDocument();
    expect(screen.queryByTestId("battle-banner")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
  });

  it("COMBAT-6, SHELL-4: going to another page runs away; opening The Crossroads alone doesn't", async () => {
    reduceMotion(true);
    const server = game({ battle: SASQUATCH });
    render(<App />);
    await screen.findByTestId("battle-fighters");
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.getByTestId("battle-fighters")).toBeInTheDocument();
    expect(server.turns()).toBe(0);
    await openPlace("Bag");
    expect(await screen.findByText("You got away!")).toBeInTheDocument();
    expect(server.turns()).toBe(1);
    expect(screen.queryByTestId("battle-fighters")).not.toBeInTheDocument();
    expect(screen.queryByTestId("battle-banner")).not.toBeInTheDocument();
  });

  it("COMBAT-6: leaving once the fight is over runs from nothing", async () => {
    reduceMotion(true);
    const server = game({ battle: SASQUATCH });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Run" }));
    await screen.findByRole("button", { name: "Continue" });
    await openPlace("Bag");
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(server.turns()).toBe(1);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("COMBAT-10: losing sends you to the Sleep page", async () => {
    reduceMotion(true);
    game({ battle: SASQUATCH });
    vi.mocked(fetch).mockImplementation(async (url: string | URL | Request) => {
      const u = String(url);
      if (u === "/api/v1/me/battle/turns")
        return Response.json({ battle: { ...SASQUATCH, turn: 1, status: "lost" }, events: [{ type: "lost" }], stats: stats(1, 0) });
      if (u === "/api/v1/me") return Response.json({ signedIn: true });
      if (u === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(2, 100), date: dateFromDayCount(0) } });
      if (u === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (u === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (u === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "sword", quantity: 1 }] }); // docs/design/town.md
      if (u === "/api/v1/me/field") return Response.json({ slots: [] });
      if (u === "/api/v1/me/battle") return Response.json({ battle: SASQUATCH });
      throw new Error(`unexpected ${u}`);
    });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: /^Attack/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Sleep" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ready for tomorrow?" })).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent(/^0$/);
  });

  it("COMBAT-3: one begun on another device: sleeping is refused and leads to it, not offline", async () => {
    reduceMotion(true);
    const elsewhere = game();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    elsewhere.begin();
    await openPlace("Sleep");
    await userEvent.click(screen.getByRole("button", { name: "Sleep" }));
    expect(await screen.findByTestId("battle-banner", {}, { timeout: 4000 })).toHaveTextContent("You're in a battle with Sasquatch!");
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to the battle" }));
    expect(screen.getByTestId("battle-fighters")).toBeInTheDocument();
  });
});

describe("BATTLEUI-3, COMBAT-5: the Sword", () => {
  it("without one, Attack is greyed out with the reason; Run still works", async () => {
    reduceMotion(true);
    let ran = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
        if (url === "/api/v1/me/battle/turns") {
          ran = true;
          return Response.json({ battle: { ...SASQUATCH, turn: 1, status: "fled" }, events: [{ type: "escaped" }], stats: stats(10) });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    screenFor();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Attack/ })).toBeDisabled());
    expect(screen.getByRole("button", { name: /^Attack/ })).toHaveAccessibleDescription("You need a sword. Marnie Trinkett gives your first one free. You can still run.");
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    await screen.findByTestId("battle-end");
    expect(ran).toBe(true);
    expect(screen.queryByText(/You need a sword/)).not.toBeInTheDocument();
  });

  it("with one, Attack works", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "sword", quantity: 1 }] });
        throw new Error(`unexpected ${url}`);
      }),
    );
    screenFor();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Attack/ })).toBeEnabled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole("button", { name: /^Attack/ })).toBeEnabled();
  });

  it("Marnie's line after the Sword", async () => {
    const { MARNIE_TRINKETT } = await import("../src/merchants");
    expect(MARNIE_TRINKETT.thanks).toBe("Every adventurer needs one! Bring me back a story.");
  });
});

describe("BATTLEUI-7: Auto", () => {
  const auto = () => screen.getByRole("button", { name: "Auto" });
  const pass = async (ms: number) => {
    for (let t = 0; t < ms; t += 100) await act(() => vi.advanceTimersByTimeAsync(100));
  };
  /** A fight whose attacks take 100 energy and do 1 damage each; the enemy hits for `hurt`. */
  function fight({ energy = 1000, health = 10, enemyHp = 5, hurt = 1, broken = Infinity, refuse = false } = {}) {
    vi.useFakeTimers();
    reduceMotion(true);
    const sent: TurnBody[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "sword", quantity: 1 }] });
        if (refuse) return Response.json({ error: { code: "no_tool_picked", message: "Pick a sword to use." } }, { status: 409 });
        const body = JSON.parse(String(init!.body)) as TurnBody;
        sent.push(body);
        enemyHp -= 1;
        energy -= 100;
        if (enemyHp > 0) health = Math.max(0, health - hurt);
        const status = enemyHp === 0 ? "won" : health === 0 ? "lost" : "active";
        const events = [{ type: "you_hit", amount: 1 }, enemyHp === 0 ? { type: "won", drop: "tuft-of-fur" } : { type: "enemy_hit", amount: hurt }];
        return Response.json({ battle: { ...SASQUATCH, enemyHp, turn: body.turn + 1, status }, events, stats: stats(health, energy), ...(sent.length >= broken ? { tools: [], items: [] } : {}) });
      }),
    );
    function Fight() {
      const [now, setNow] = useState(stats(health, energy));
      return <BattleScreen battle={{ ...SASQUATCH, enemyHp, enemyHpMax: enemyHp }} player={{ ...PLAYER, stats: now }} onStats={setNow} onDone={() => {}} onOffline={() => {}} />;
    }
    const view = render(<Fight />);
    return { sent, ...view };
  }
  afterEach(() => setMyTools(null));

  it("attacks again and again until the fight is won; the other buttons wait", async () => {
    const { sent } = fight();
    await pass(200);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(auto());
    expect(auto()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("auto-arrows")).toHaveClass("auto-turn");
    for (const name of [/^Attack/, "Item", "Run"]) expect(screen.getByRole("button", { name })).toBeDisabled();
    await pass(300);
    expect(sent).toHaveLength(1); // the first doesn't wait
    await pass(10_000);
    expect(sent.map((t) => [t.action, t.turn])).toEqual([0, 1, 2, 3, 4].map((turn) => ["attack", turn]));
    expect(screen.getByTestId("battle-end")).toHaveTextContent("You won!");
  });

  it("the user's choice: it doesn't stop for low health, and can lose", async () => {
    const { sent } = fight({ health: 3, enemyHp: 9 });
    await pass(200);
    fireEvent.click(auto());
    await pass(10_000);
    expect(sent).toHaveLength(3);
    expect(screen.getByTestId("battle-end")).toHaveTextContent("Home to rest");
  });

  it("stops when the energy is gone, and says so", async () => {
    const { sent } = fight({ energy: 250 });
    await pass(200);
    fireEvent.click(auto());
    await pass(10_000);
    expect(sent).toHaveLength(2);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    expect(auto()).toBeDisabled();
    expect(screen.getByText(/Too tired to attack/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Run" })).toBeEnabled();
  });

  it("stops when the Sword breaks, on a refusal, and when tapped again", async () => {
    const broke = fight({ broken: 2 });
    await pass(200);
    fireEvent.click(auto());
    await pass(10_000);
    expect(broke.sent).toHaveLength(2);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    broke.unmount();
    setMyTools(null);

    const refused = fight({ refuse: true });
    await pass(200);
    fireEvent.click(auto());
    await pass(3000);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("battle-history")).toHaveTextContent("Pick a sword to use.");
    refused.unmount();

    const tapped = fight();
    await pass(200);
    fireEvent.click(auto());
    await pass(300);
    fireEvent.click(auto());
    await pass(5000);
    expect(tapped.sent).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Attack/ })).toBeEnabled();
  });

  it("BE-15: a long fight stays under half the request limit", () => {
    expect(60_000 / BATTLE_AUTO_GAP_MS).toBeLessThanOrEqual(60);
  });
});
