import { existsSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_AVATAR, isAvatar } from "@shared/avatar";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { MOVE_MS } from "../src/avatarMoves";
import { ActionStage, AvatarsContext, ShopScene } from "../src/components/AvatarScenes";
import BattleScreen from "../src/components/BattleScreen";
import { type PersonIcon, STAGE_PICTURES, TOWN_BANNERS, characterIcon, personIcon } from "../src/icons";
import { TOOL_USE_EVENT, type UsedTool } from "../src/toolUse";
import { TOWN_LOOKS } from "../src/townLooks";
import { setOn } from "../src/switches";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/avatar.md: the avatar in fights (AVATAR-22), on the action stages (AVATAR-23) and in the shops (AVATAR-24).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const SASQUATCH = { id: "b", enemy: "sasquatch", placeId: "mosslantern-depths", level: 1, enemyHp: 8, enemyHpMax: 10, turn: 0, status: "active" } as const;
let battle: unknown = null;

beforeEach(() => {
  battle = null;
  const blank = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: vi.fn(), drawImage: vi.fn(), getImageData: blank, putImageData: vi.fn() } as unknown as never);
  vi.stubGlobal("ImageData", class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
  HTMLImageElement.prototype.decode = async () => {};
  const answers: Record<string, () => unknown> = {
    "/me": () => ({ signedIn: true }),
    "/me/character": () => ({ character: { userName: "SunnyPeach42", iconId: "fox", stats: { energy: { current: 900, max: 1000 }, health: { current: 10, max: 10 } } } }),
    "/me/farm": () => ({ farm: { name: "Bramble Farm", iconId: "cottage" } }),
    "/health": () => ({ ok: true, db: true }),
    "/me/inventory": () => ({ items: [] }),
    "/me/battle": () => ({ battle }),
  };
  // Anything else is still on its way.
  vi.stubGlobal("fetch", vi.fn((url: string) => { const answer = answers[url.replace("/api/v1", "")]; return answer ? Promise.resolve(Response.json(answer())) : new Promise(() => {}); }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setOn("beta", false);
  setOn("calm", false);
});

async function visit(place: string | RegExp, beta: boolean) {
  setOn("beta", beta);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace(place);
}
const hero = () => screen.getByTestId("location-banner");
const picture = () => hero().querySelector("img")!.getAttribute("src");
const use = (kind: UsedTool) => act(() => void window.dispatchEvent(new CustomEvent(TOOL_USE_EVENT, { detail: kind })));

describe("AVATAR-23: action stages", () => {
  const PLACES = [["Fishing", "fishing"], ["Mining", "mining"], ["Foraging", "foraging"]] as const;

  it.each(PLACES)("%s: in beta the farmer stands in the empty place", async (place, skill) => {
    await visit(place, true);
    expect(picture()).toBe(STAGE_PICTURES[skill]);
    expect(within(hero()).getByRole("img", { name: "Your farmer" })).toBeInTheDocument();
    expect(existsSync(join(__dirname, "../public", STAGE_PICTURES[skill]))).toBe(true);
  });

  it.each(PLACES)("MISC-18: %s keeps its banner with Beta features off", async (place, skill) => {
    await visit(place, false);
    expect(picture()).not.toBe(STAGE_PICTURES[skill]);
    expect(screen.queryByTestId("action-stage")).not.toBeInTheDocument();
    expect(screen.queryByTestId("avatar-figure")).not.toBeInTheDocument();
  });

  it.each([["mining", "pickaxe", "/icons/item-stone.png"], ["foraging", "axe", "/icons/item-oak-wood.png"]] as const)("%s: what it hits shakes and chips as the swing lands, not before", (skill, tool, target) => {
    vi.useFakeTimers();
    render(<ActionStage skill={skill} avatar={DEFAULT_AVATAR} items={null} />);
    expect(screen.getByTestId("stage-target")).toHaveAttribute("src", target);
    use(tool);
    act(() => void vi.advanceTimersByTime(MOVE_MS * 0.5));
    expect(screen.getByTestId("stage-target").className).not.toContain("stage-hit");
    act(() => void vi.advanceTimersByTime(MOVE_MS * 0.3));
    expect(screen.getByTestId("stage-target").className).toContain("stage-hit");
    expect(document.querySelectorAll(".stage-chip")).toHaveLength(5);
    // The next one flies again; another tool is nobody's business here.
    use("sword");
    use(tool);
    act(() => void vi.advanceTimersByTime(MOVE_MS));
    expect(screen.getByTestId("action-stage")).toHaveAttribute("data-hits", "2");
  });

  it("fishing: the line lands in the pond", () => {
    vi.useFakeTimers();
    render(<ActionStage skill="fishing" avatar={DEFAULT_AVATAR} items={null} />);
    expect(screen.queryByTestId("stage-line")).not.toBeInTheDocument();
    use("fishing-pole");
    act(() => void vi.advanceTimersByTime(MOVE_MS));
    expect(screen.getByTestId("stage-line")).toBeInTheDocument();
  });

  it("AVATAR-17: with Reduce motion nothing shakes or flies", () => {
    vi.useFakeTimers();
    setOn("calm", true);
    render(<ActionStage skill="mining" avatar={DEFAULT_AVATAR} items={null} />);
    use("pickaxe");
    act(() => void vi.advanceTimersByTime(MOVE_MS));
    expect(screen.getByTestId("action-stage")).toHaveAttribute("data-hits", "0");
  });
});

describe("AVATAR-24: the shops", () => {
  const SHOPS = [[/^Off the Hook/, "gill"], [/^Rock Bottom/, "rocky"], [/^Seed You Later/, "petunia"], [/^Bone to Pick/, "marnie"], [/^All Together Now/, "bonnie"], [/^Nailed It/, "walter"], [/^Brewitched/, "brewce"], [/^The Moo-tique/, "daisy"], [/^The Lucky Peach/, "lola"], [/^Join the Club/, "buddy"], [/^Shelf Help/, "paige"]] as const;

  it.each(SHOPS)("%s: in beta you and the shopkeeper stand in the shop's own picture", async (place, person) => {
    await visit(place, true);
    expect(Object.values(TOWN_BANNERS)).toContain(picture());
    expect(within(hero()).getByTestId("shop-scene")).toBeInTheDocument();
    expect(within(hero()).getAllByTestId("avatar-figure")).toHaveLength(2);
    expect(document.querySelector(`[src="${personIcon(person)}"][width="96"]`)).toBeNull();
  });

  it("the player is on the left facing right, the shopkeeper on the right facing them", () => {
    render(<ShopScene person="gill" avatar={DEFAULT_AVATAR} items={null} />);
    const [you, keeper] = screen.getAllByTestId("avatar-figure");
    expect([you!.parentElement!.className.includes("left-[32%]"), you!.closest(".-scale-x-100")]).toEqual([true, null]);
    expect(keeper!.closest(".-scale-x-100")!.parentElement!.className).toContain("left-[68%]");
  });

  it("MISC-18: with Beta features off, the portraits are there and nobody's in the picture", async () => {
    await visit(/^Off the Hook/, false);
    const card = await screen.findByTestId("person-card");
    expect([...card.querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual([characterIcon("fox"), personIcon("gill")]);
    expect(screen.queryByTestId("shop-scene")).not.toBeInTheDocument();
  });

  it("every shopkeeper is made of what players can wear, and no two are dressed alike", () => {
    expect(Object.keys(TOWN_LOOKS)).toHaveLength(SHOPS.length);
    for (const [person, look] of Object.entries(TOWN_LOOKS)) expect(isAvatar(look), person).toBe(true);
    expect(new Set(Object.values(TOWN_LOOKS).map((l) => JSON.stringify(l))).size).toBe(SHOPS.length);
    const hats = (["gill", "petunia", "daisy", "walter", "brewce", "buddy", "marnie"] satisfies PersonIcon[]).map((p) => TOWN_LOOKS[p].headwear);
    expect(new Set(hats).size).toBe(hats.length);
  });
});

describe("AVATAR-22: fights", () => {
  const player = { userName: "SunnyPeach42", iconId: "fox", stats: { energy: { current: 900, max: 1000 }, health: { current: 10, max: 10 } } };
  const fight = (beta: boolean) =>
    render(
      <AvatarsContext.Provider value={beta}>
        <BattleScreen battle={SASQUATCH as never} player={player as never} onStats={vi.fn()} onDone={vi.fn()} onOffline={vi.fn()} />
      </AvatarsContext.Provider>,
    );

  it("in beta the avatar faces the monster and uses the Sword as it attacks", () => {
    fight(true);
    const fighters = screen.getByTestId("battle-fighters");
    const you = within(fighters).getByRole("img", { name: "SunnyPeach42" });
    expect(you).toHaveAttribute("data-testid", "avatar-figure");
    expect(you.closest(".-scale-x-100")).toBeNull();
    expect(within(fighters).getAllByRole("img").map((i) => i.tagName)).toEqual(["DIV", "IMG"]);
    vi.useFakeTimers();
    use("sword");
    expect(within(fighters).getByTestId("avatar-tool")).toHaveAttribute("src", "/icons/item-sword.png");
  });

  it("MISC-18: with Beta features off it's the profile picture", () => {
    fight(false);
    expect(within(screen.getByTestId("battle-fighters")).getByRole("img", { name: "SunnyPeach42" })).toHaveAttribute("src", characterIcon("fox"));
    expect(screen.queryByTestId("avatar-figure")).not.toBeInTheDocument();
  });

  it("in the game too", async () => {
    battle = SASQUATCH;
    setOn("beta", true);
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("battle-avatar")).toBeInTheDocument());
  });
});

describe("AVATAR-8: only where it does something", () => {
  it("nobody stands on the bottom bar, or on any other page", async () => {
    setOn("beta", true);
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    for (const place of ["Settings", "Profile"]) {
      expect(screen.queryByTestId("avatar-figure")).not.toBeInTheDocument();
      await openPlace(place);
    }
    expect(screen.queryByTestId("avatar-figure")).not.toBeInTheDocument();
  });
});
