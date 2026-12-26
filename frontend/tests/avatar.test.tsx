import { existsSync } from "node:fs";
import { join } from "node:path";
import { AVATAR_COLORS, type Avatar, DEFAULT_AVATAR, type Slot, WARDROBE } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { CODE, tint } from "../src/avatar";
import { FIT, FRAME, PARTS, type Picture, cut, dress, fitArmor, lay, sheetsOf } from "../src/avatarLook";
import { headView, portrait, portraitNow } from "../src/avatarArt";
import { FITS } from "../src/avatarFits";
import { PIECES } from "../src/avatarPieces";
import { PRELOAD_IMAGES, avatarSheet, wearIcon } from "../src/icons";
import { setMyTools } from "../src/myTools";
import { pageFor, search } from "../src/library";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/avatar.md (browser side). The server's checks are in backend/tests/routes/avatar.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const put = vi.fn();
let saved: Record<string, unknown> | undefined;
let saveStatus = 200;
/** What's in the Bag. */
let bag: string[] = [];
const STARTERS = ["plaid-shirt", "overalls", "boots"];

beforeEach(() => {
  saved = undefined;
  saveStatus = 200;
  bag = STARTERS;
  put.mockClear();
  // jsdom can't draw: the pictures are blank, and what's drawn is counted.
  const blank = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: put, drawImage: vi.fn(), getImageData: blank, putImageData: vi.fn() } as unknown as never);
  vi.stubGlobal("ImageData", class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
  HTMLImageElement.prototype.decode = async () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character/avatar") {
        if (saveStatus === 409) return Response.json({ error: { code: "not_owned", message: "You don't have that to wear." } }, { status: 409 });
        if (saveStatus !== 200) return new Response("", { status: saveStatus });
        saved = JSON.parse(String(init!.body));
        return Response.json({ avatar: saved });
      }
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", ...(saved && { avatar: saved }) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: bag.map((itemId) => ({ itemId, quantity: 1 })) });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      throw new Error(`unexpected ${url}`);
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setMyTools(null);
});

async function openProfile() {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Profile");
}
async function openAvatar() {
  await openProfile();
  await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
}
async function openWardrobe(...more: string[]) {
  bag = [...STARTERS, ...more];
  await openProfile();
  await userEvent.click(screen.getByRole("tab", { name: "Wardrobe" }));
}
const farmer = () => screen.getByRole("img", { name: /^Your farmer/ });
const row = (name: string) => screen.getByRole("group", { name });
const swatch = (part: string, name: string) => within(row(part)).getByRole("button", { name });
const section = (name: string) => userEvent.click(within(screen.getByRole("group", { name: /^(Avatar|Wardrobe)$/ })).getByRole("button", { name }));
const save = () => screen.getByRole("button", { name: "Save" });

describe("AVATAR-1, AVATAR-29: the tabs", () => {
  it("Profile opens on Profile, with your portrait, and Avatar and Wardrobe beside it, whatever Beta features says", async () => {
    await openProfile();
    const tabs = within(screen.getByRole("tablist", { name: "Profile" })).getAllByRole("tab");
    expect(tabs.map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Profile", "true"], ["Avatar", "false"], ["Wardrobe", "false"]]);
    expect(within(screen.getByTestId("character-card")).getByTestId("avatar-head")).toBeVisible();
    expect(screen.queryByRole("img", { name: /^Your farmer/ })).not.toBeInTheDocument();
    expect(JSON.stringify(pageFor("place:profile", false))).toMatch(/Avatar.*Wardrobe/);
    expect(search("avatar", false).map((p) => p.id)).toContain("place:profile");
  });
});

describe("AVATAR-2, AVATAR-3, AVATAR-4, AVATAR-6: the Avatar tab", () => {
  it("shows the farmer as everyone starts, their body in sections, and Save", async () => {
    await openAvatar();
    expect(farmer()).toHaveAccessibleName("Your farmer: Tousled hair, Plaid Shirt, Overalls, Boots");
    await waitFor(() => expect(put).toHaveBeenCalled());
    const sections = within(row("Avatar")).getAllByRole("button");
    expect(sections.map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([["Body", "true"], ["Hair", "false"], ["Beard", "false"]]);
    for (const b of sections) expect(b.className).toContain("min-h-11 min-w-11");
    expect(save()).toBeDisabled();
  });

  it.each([
    ["Body", [["Skin", "skin"], ["Eyes", "eyes"]]],
    ["Hair", [["Haircut", "haircut"], ["Hair color", "hair"]]],
    ["Beard", [["Beard", "beard"]]],
  ] as const)("%s has what it should, each named, with one chosen and ticked", async (name, rows) => {
    await openAvatar();
    await section(name);
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Avatar", ...rows.map(([title]) => title)]);
    for (const [title, field] of rows) {
      const things = field in WARDROBE ? WARDROBE[field as Slot] : AVATAR_COLORS[field as keyof typeof AVATAR_COLORS];
      const buttons = within(row(title)).getAllByRole("button");
      expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(things.map((c) => c.name));
      const chosen = buttons.filter((b) => b.getAttribute("aria-pressed") === "true");
      expect(chosen).toHaveLength(1);
      expect(chosen[0]).toHaveTextContent("✓");
      for (const b of buttons) expect(b.className).toContain("min-w-11");
    }
  });

  it("a beard's color comes with it", async () => {
    await openAvatar();
    await section("Beard");
    expect(screen.queryByRole("group", { name: "Beard color" })).not.toBeInTheDocument();
    await userEvent.click(swatch("Beard", "Full"));
    await userEvent.click(swatch("Beard color", "White"));
    expect(farmer()).toHaveAccessibleName("Your farmer: Tousled hair, Full beard, Plaid Shirt, Overalls, Boots");
    await userEvent.click(save());
    expect(saved).toEqual({ ...DEFAULT_AVATAR, beard: "full", beardColor: "white" });
  });

  it("AVATAR-12: the farmer stays in view while the swatches scroll", async () => {
    await openAvatar();
    expect(farmer().closest("[data-testid=avatar-card]")!.className).toContain("sticky");
  });
});

describe("AVATAR-21: the Wardrobe tab", () => {
  it("has only what you own, each with its picture, and None where it can come off", async () => {
    await openWardrobe("wizard-hat", "raincoat");
    const shown = async (name: string, title: string) => {
      await section(name);
      return within(row(title)).getAllByRole("button").map((b) => b.querySelector("img")?.getAttribute("src") ?? b.getAttribute("aria-label"));
    };
    expect(within(row("Wardrobe")).getAllByRole("button").map((b) => b.textContent)).toEqual(["Headwear", "Shirts", "Pants", "Shoes", "Extras"]);
    expect(await shown("Headwear", "Headwear")).toEqual(["None", "/avatar/headwear/wizard-hat-icon.webp"]);
    expect(await shown("Shirts", "Shirt")).toEqual(["/avatar/top/plaid-shirt-icon.webp", "/avatar/top/raincoat-icon.webp"]);
    expect(await shown("Pants", "Pants")).toEqual(["/avatar/bottoms/overalls-icon.webp"]);
    expect(await shown("Shoes", "Shoes")).toEqual(["/avatar/shoes/boots-icon.webp"]);
    expect(await shown("Extras", "Scarf")).toEqual(["None"]);
    expect(row("Scarf")).toHaveTextContent("You don't have any yet");
    for (const [slot, things] of Object.entries(WARDROBE)) for (const { id } of things) if (id !== "none") expect(existsSync(join(__dirname, "../public", wearIcon(slot, id)))).toBe(true);
  });

  it("a tap tries it on, in its own color, and Save keeps it", async () => {
    await openWardrobe("raincoat");
    await section("Shirts");
    await userEvent.click(swatch("Shirt", "Raincoat"));
    expect(farmer()).toHaveAccessibleName(/Raincoat/);
    await userEvent.click(save());
    expect(saved).toEqual({ ...DEFAULT_AVATAR, top: "raincoat", topColor: "yellow" });
  });

  it("AVATAR-30: any color under a piece, kept for that piece; its own color again keeps nothing", async () => {
    await openWardrobe("raincoat");
    await section("Shirts");
    expect(within(row("Shirt color")).getAllByRole("button")).toHaveLength(24);
    expect(swatch("Shirt color", "Peach")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(swatch("Shirt color", "Teal"));
    expect(farmer()).toHaveAccessibleName("Your farmer: Tousled hair, Plaid Shirt in Teal, Overalls, Boots");
    await userEvent.click(swatch("Shirt", "Raincoat"));
    expect(row("Shirt color")).toHaveTextContent("Shirt color · Yellow");
    await userEvent.click(swatch("Shirt color", "Pink"));
    await userEvent.click(save());
    expect(saved).toEqual({ ...DEFAULT_AVATAR, top: "raincoat", topColor: "pink", dyes: { "plaid-shirt": "teal", raincoat: "pink" } });
    await userEvent.click(swatch("Shirt", "Plaid Shirt"));
    expect(swatch("Shirt color", "Teal")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(swatch("Shirt color", "Peach"));
    await userEvent.click(save());
    await waitFor(() => expect(saved).toEqual({ ...DEFAULT_AVATAR, dyes: { raincoat: "pink" } }));
    await section("Extras");
    expect(screen.queryByRole("group", { name: /color/ })).not.toBeInTheDocument();
  });

  it("saving one tab leaves the other's changes alone", async () => {
    await openWardrobe("raincoat");
    await section("Shirts");
    await userEvent.click(swatch("Shirt", "Raincoat"));
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    await userEvent.click(swatch("Skin", "Deep"));
    await userEvent.click(save());
    expect(saved).toEqual({ ...DEFAULT_AVATAR, skin: "deep" });
    await userEvent.click(screen.getByRole("tab", { name: "Wardrobe" }));
    await userEvent.click(save());
    await waitFor(() => expect(saved).toEqual({ ...DEFAULT_AVATAR, skin: "deep", top: "raincoat", topColor: "yellow" }));
  });

  it("something that's gone since shows the server's words, and comes off again", async () => {
    await openWardrobe("raincoat");
    saveStatus = 409;
    await section("Shirts");
    await userEvent.click(swatch("Shirt", "Raincoat"));
    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("You don't have that to wear.");
    expect(farmer()).toHaveAccessibleName(/Plaid Shirt/);
  });
});

describe("AVATAR-29: portraits", () => {
  it("are cut from just over the hair or hat to the shoulders", () => {
    const from = (top: number) => headView({ still: filled(FRAME, [1, 1, 1, 255], [0, top, FRAME.width, FRAME.height]) });
    const [bare, hat, tall] = [from(280), from(180), from(20)];
    expect(bare).toEqual({ x: expect.any(Number), y: 256, width: 509 });
    expect([hat.width > bare.width, hat.y + hat.width, bare.y + bare.width]).toEqual([true, 765, 765]);
    expect([tall.width <= FRAME.width, tall.x >= 0, tall.x + tall.width <= FRAME.width]).toEqual([true, true, true]);
  });

  it("are drawn once for each look, one after another", async () => {
    const look = { ...DEFAULT_AVATAR, hair: "lilac" };
    const [one, two] = await Promise.all([portrait(look, null), portrait(look, null)]);
    expect(one).toBe(two);
    expect(portraitNow(look, null)).toBe(one);
    expect(portraitNow({ ...look, hair: "blue" }, null)).toBeNull();
  });
});

describe("AVATAR-5, AVATAR-7, AVATAR-11: choosing and saving", () => {
  it("a tap colors the farmer at once, sends nothing, and Save waits for a change", async () => {
    await openAvatar();
    await waitFor(() => expect(put).toHaveBeenCalled());
    const drawn = put.mock.calls.length;
    await section("Hair");
    await userEvent.click(swatch("Hair color", "Pink"));
    expect(row("Hair color")).toHaveTextContent("Hair color · Pink");
    expect(put.mock.calls.length).toBe(drawn + 1);
    expect(saved).toBeUndefined();
    expect(save()).toBeEnabled();
    await userEvent.click(swatch("Hair color", "Brown"));
    expect(save()).toBeDisabled();
  });

  it("Save sends the whole outfit, says so, and they're there next time", async () => {
    await openAvatar();
    await userEvent.click(swatch("Skin", "Deep"));
    await userEvent.click(swatch("Eyes", "Violet"));
    await userEvent.click(save());
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(saved).toEqual({ ...DEFAULT_AVATAR, skin: "deep", eyes: "violet" });
    expect(save()).toBeDisabled();
    await openPlace("Todos");
    await openPlace("Profile");
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect([row("Skin"), row("Eyes")].map((r) => r.querySelector("p")!.textContent)).toEqual(["Skin · Deep", "Eyes · Violet"]);
  });

  it("the other tab keeps what's tapped; leaving Profile drops it", async () => {
    await openAvatar();
    await section("Hair");
    await userEvent.click(swatch("Haircut", "Bob"));
    await userEvent.click(screen.getByRole("tab", { name: "Profile" }));
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect(farmer()).toHaveAccessibleName(/Bob hair/);
    await openPlace("Todos");
    await openPlace("Profile");
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect(farmer()).toHaveAccessibleName(/Tousled hair/);
  });

  it("a save that fails shows the offline screen", async () => {
    await openAvatar();
    saveStatus = 500;
    await userEvent.click(swatch("Eyes", "Blue"));
    await userEvent.click(save());
    await waitFor(() => expect(screen.queryByRole("group", { name: "Eyes" })).not.toBeInTheDocument());
  });
});

describe("AVATAR-9: one picture, colored on the phone", () => {
  const paint = (parts: number[], shades: Parameters<typeof tint>[2]) => [...tint(new Uint8ClampedArray([10, 20, 30, 255]), new Uint8ClampedArray([...parts, 255]), shades)];
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const { shades } = AVATAR_COLORS.hair[3]!;

  it("each part gets its own color, from shadow to light", () => {
    for (const part of Object.keys(CODE) as (keyof typeof CODE)[]) [0, 153, 255].forEach((light, s) => expect(paint([CODE[part], light, 255], { [part]: shades })).toEqual([...hex(shades[s]!), 255]));
  });

  it("outline and what has no color here never change, and a soft edge is part color, part outline", () => {
    expect(paint([0, 200, 255], { skin: shades })).toEqual([10, 20, 30, 255]);
    expect(paint([CODE.own, 200, 255], { skin: shades })).toEqual([10, 20, 30, 255]);
    const half = paint([CODE.skin, 153, 128], { skin: shades });
    [10, 20, 30].forEach((v, n) => expect(Math.abs(half[n]! - (v + hex(shades[1])[n]!) / 2)).toBeLessThanOrEqual(1));
  });

  it("AVATAR-30: a painted picture's own colors never show through another", () => {
    const painted = (share: number) => [...tint(new Uint8ClampedArray([250, 200, 40, 255]), new Uint8ClampedArray([CODE.own, 153, share, 255]), { own: shades }, true)];
    expect(painted(255)).toEqual([...hex(shades[1]), 255]);
    [66, 28, 4].forEach((v, n) => expect(Math.abs(painted(128)[n]! - (v + hex(shades[1])[n]!) / 2)).toBeLessThanOrEqual(1));
    const sheets = (color: string) => [...sheetsOf({ ...DEFAULT_AVATAR, headwear: "straw-hat", headwearColor: color }).keys()].filter((k) => k.startsWith("headwear"));
    expect(sheets("mustard")).toEqual(["headwear/straw-hat", `headwear/straw-hat${FIT}`]);
    expect(sheets("teal")).toContain(`headwear/straw-hat${PARTS}`);
  });

  it("every outfit's pictures are there, and only read when they're worn", () => {
    for (const [slot, things] of Object.entries(WARDROBE)) {
      for (const { id } of things) {
        for (const color of ["pink", "mustard"]) for (const sheet of sheetsOf({ ...DEFAULT_AVATAR, headwearColor: color, glassesColor: color, [slot]: id }).keys()) expect(existsSync(join(__dirname, "../public", avatarSheet(sheet))), sheet).toBe(true);
      }
    }
    expect(PRELOAD_IMAGES.filter((src) => src.startsWith("/avatar") && !src.startsWith("/avatar/stages/"))).toEqual([]);
  });
});

/** A picture of one color, clear outside `box`. */
function filled({ width, height }: { width: number; height: number }, color: number[], box = [0, 0, width, height]): Picture {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = box[1]!; y < box[3]!; y++) for (let x = box[0]!; x < box[2]!; x++) data.set(color, (y * width + x) * 4);
  return { width, height, data };
}
const at = (p: Picture, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];
const METAL = [180, 180, 200, 255];
/** Sheets of one color each, by slot, with nothing to recolor. */
const PAINT: Record<string, number[]> = { body: [9, 9, 9, 255], haircut: [1, 0, 0, 255], beard: [2, 0, 0, 255], headwear: [3, 0, 0, 255], glasses: [4, 0, 0, 255], scarf: [5, 0, 0, 255], top: [6, 0, 0, 255], bottoms: [7, 0, 0, 255], shoes: [8, 0, 0, 255] };
/** The fit hides everything above the row, and shades nothing. */
function wear(more: Partial<Avatar>, { armor = null, hides = 0 }: { armor?: Picture | null; hides?: number } = {}) {
  const look = { ...DEFAULT_AVATAR, ...more };
  const sizes = sheetsOf(look);
  return dress(look, (name) => (name.endsWith(FIT) ? filled(FRAME, [255, 0, 0, 255], [0, 0, FRAME.width, hides]) : name.endsWith(PARTS) ? filled(sizes.get(name)!, [0, 0, 0, 255]) : filled(sizes.get(name)!, PAINT[name.split("/")[0]!]!)), armor);
}
/** The middle of a piece, on the frame. */
const middle = (key: string, piece: string) => {
  const [, x, y, width, height] = (PIECES[key] ?? FITS[key])!.pieces[piece]!;
  return [Math.round(x + width / 2), Math.round(y + height / 2)] as const;
};
const top = (key: string, piece: string) => {
  const [, x, y, width] = (PIECES[key] ?? FITS[key])!.pieces[piece]!;
  return [Math.round(x + width / 2), y + 2] as const;
};

describe("AVATAR-9, AVATAR-19, AVATAR-21: dressing the farmer once", () => {
  it("a hat goes over the hair, with its far brim behind the head, and nothing pokes out above it", () => {
    const { still, eyes, lids } = wear({ headwear: "straw-hat" }, { hides: 400 });
    expect(at(still, ...middle("headwear/straw-hat", "front"))).toEqual(PAINT.headwear);
    const [, x, y, width, height] = PIECES["haircut/tousled"]!.pieces.head!;
    expect(at(still, Math.round(x + width / 2), y + height - 3)).toEqual(PAINT.haircut);
    const bare = wear({});
    expect(at(bare.still, ...top("haircut/tousled", "head"))).toEqual(PAINT.haircut);
    expect(eyes && lids).toBeTruthy();
  });

  it("goggles lie on the hair and hide nothing", () => {
    expect([...sheetsOf({ ...DEFAULT_AVATAR, headwear: "goggles" }).keys()].filter((k) => k.endsWith(FIT))).toEqual([]);
    const { still } = wear({ headwear: "goggles" });
    expect(at(still, ...top("haircut/tousled", "head"))).toEqual(PAINT.haircut);
  });

  it("a mask takes the head: no hair, face, beard, glasses or eyes, and leaves the body", () => {
    const look = { ...DEFAULT_AVATAR, headwear: "jack-o-lantern", beard: "full", glasses: "round-glasses" };
    expect([...sheetsOf(look).keys()].some((k) => /^(haircut|beard|glasses)/.test(k))).toBe(false);
    const { still, eyes, lids } = wear(look);
    expect([eyes, lids]).toEqual([null, null]);
    expect(at(still, ...middle("shoes/boots", "shoes"))).toEqual(PAINT.shoes);
  });

  it("overalls go over the shirt; a shirt goes over anything else", () => {
    const [x, y] = middle("bottoms/overalls", "bottoms");
    expect(at(wear({ bottoms: "overalls" }).moving, x, y)).toEqual(PAINT.bottoms);
    const [hem, left] = [PIECES["top/plaid-shirt"]!.pieces.bare![2] + PIECES["top/plaid-shirt"]!.pieces.bare![4] - 5, 374];
    expect(at(wear({ bottoms: "jeans" }).moving, left, hem)).toEqual(PAINT.top);
  });

  it("tall boots go over trousers, not over a skirt, and long trousers over the shoes", () => {
    const [x, y] = top("shoes/rubber-boots", "shoes");
    const under = PIECES["shoes/rubber-boots"]!.pieces.shoes!;
    // Somewhere the long skirt and the boots both are.
    const skirt = PIECES["bottoms/long-skirt"]!.pieces.bottoms!;
    expect(skirt[2] + skirt[4]).toBeGreaterThan(under[2]);
    expect(at(wear({ bottoms: "jeans", shoes: "rubber-boots" }).still, x, y)).toEqual(PAINT.shoes);
    expect(at(wear({ bottoms: "long-skirt", shoes: "rubber-boots" }).still, x, y)).toEqual(PAINT.bottoms);
    const trousers = PIECES["bottoms/slim-trousers"]!.pieces.bottoms!;
    expect(at(wear({ bottoms: "slim-trousers", shoes: "clogs" }).still, trousers[1] + 40, trousers[2] + trousers[4] - 2)).toEqual(PAINT.bottoms);
  });

  it("a scarf, a beard and glasses go on in that order, and a hat over them all", () => {
    const { still } = wear({ scarf: "scarf", beard: "full", glasses: "round-glasses" });
    expect(at(still, ...middle("glasses/round-glasses", "front"))).toEqual(PAINT.glasses);
    expect(at(still, ...middle("beard/full", "beard"))).toEqual(PAINT.beard);
    const scarf = FITS["scarf/scarf"]!.pieces.front!;
    expect(at(still, scarf[1] + Math.round(scarf[3] / 2), scarf[2] + scarf[4] - 2)).toEqual(PAINT.scarf);
  });

  it("with no hat, the arm's pieces are where they were cut, and it has no shoulder of its own", () => {
    const { still, moving, shoulder, sleeve, forearm } = wear({});
    expect(at(still, 2, 2)[3]).toBe(0);
    expect(shoulder).toBeNull();
    for (const [piece, name] of [[sleeve, "sleeve"], [forearm, "forearm"]] as const) {
      const [, x, y, width, height] = PIECES["top/plaid-shirt"]!.pieces[name]!;
      expect(piece).toMatchObject({ x, y, picture: { width, height } });
    }
    const [x, y] = middle("top/plaid-shirt", "forearm");
    expect([at(still, x, y), at(moving, x, y)]).toEqual([PAINT.top, expect.not.arrayContaining(PAINT.top!)]);
  });

  it("laying and cutting stay inside their pictures", () => {
    const small = filled({ width: 4, height: 4 }, [50, 60, 70, 255]);
    lay(small, { picture: filled({ width: 4, height: 4 }, METAL, [0, 0, 3, 3]), x: 2, y: -1 });
    expect([at(small, 2, 0), at(small, 3, 1), at(small, 1, 0), at(small, 3, 3)]).toEqual([METAL, METAL, [50, 60, 70, 255], [50, 60, 70, 255]]);
    expect(cut(small, [2, 7, 8, 2, 1])).toMatchObject({ x: 7, y: 8, picture: { width: 2, height: 1 } });
  });
});

describe("AVATAR-20: armor", () => {
  const icon = filled({ width: 48, height: 48 }, METAL, [2, 6, 46, 40]);

  it("sits on the chest whatever the edge round its picture, behind the chin, with its near shoulder apart", () => {
    const { all, shoulder } = fitArmor(icon);
    const chest = [374, 760] as const;
    const on = (piece: typeof all, x: number, y: number) => at(piece.picture, x - piece.x, y - piece.y);
    expect([on(all, ...chest), on(shoulder, 190, 700), on(shoulder, ...chest)[3]]).toEqual([METAL, METAL, 0]);
    const { still, shoulder: near } = wear({}, { armor: icon });
    expect(at(still, ...chest)).toEqual(METAL);
    expect([at(still, 374, 1000)[3] === 255 && at(still, 374, 1000)[0] === METAL[0], at(near!, 190, 700)]).toEqual([false, METAL]);
    expect(at(still, ...middle("haircut/tousled", "head"))).toEqual(PAINT.haircut);
  });

  it("is the one in use, and Show armor only hides it", async () => {
    await openWardrobe("gold-armor");
    await section("Shirts");
    const show = screen.getByRole("switch", { name: "Show armor" });
    expect(show).toHaveAttribute("aria-checked", "true");
    expect(show).toHaveAccessibleDescription(/Gold Armor.*doesn't take it off/);
    expect(farmer()).toHaveAccessibleName(/Gold Armor$/);
    await userEvent.click(show);
    expect(farmer()).not.toHaveAccessibleName(/Gold Armor/);
    await userEvent.click(save());
    expect(saved).toMatchObject({ showArmor: false });
  });

  it("with none in use it says so, and the farmer wears their clothes", async () => {
    await openWardrobe();
    await section("Shirts");
    expect(screen.getByRole("switch", { name: "Show armor" })).toHaveAccessibleDescription("You're not using any armor.");
    expect(farmer()).toHaveAccessibleName("Your farmer: Tousled hair, Plaid Shirt, Overalls, Boots");
  });
});
