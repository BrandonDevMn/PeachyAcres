import { existsSync } from "node:fs";
import { join } from "node:path";
import { AVATAR_COLORS, AVATAR_PARTS, DEFAULT_AVATAR, HEADWEAR } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { colorFarmer } from "../src/avatar";
import { FARMER, FARMER_AT, FRAME, type Art, type Picture, cut, dress, fitArmor, lay } from "../src/avatarLook";
import { PIECE_SHEET, PIECES } from "../src/avatarPieces";
import { AVATAR_PICTURES, PRELOAD_IMAGES, headwearPictures } from "../src/icons";
import { setMyTools } from "../src/myTools";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/avatar.md (browser side). The server's checks are in backend/tests/routes/avatar.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const put = vi.fn();
let saved: Record<string, unknown> | undefined;
let saveStatus = 200;

beforeEach(() => {
  saved = undefined;
  saveStatus = 200;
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
        if (saveStatus !== 200) return new Response("", { status: saveStatus });
        saved = JSON.parse(String(init!.body));
        return Response.json({ avatar: saved });
      }
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", ...(saved && { avatar: saved }) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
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
const farmer = () => screen.getByRole("img", { name: /^Your farmer/ });
const row = (name: string) => screen.getByRole("group", { name });
const swatch = (part: string, name: string) => within(row(part)).getByRole("button", { name });
const save = () => screen.getByRole("button", { name: "Save" });

describe("AVATAR-1, AVATAR-8: the tabs", () => {
  it("Profile opens on Profile, as it was, with Avatar beside it", async () => {
    await openProfile();
    const tabs = within(screen.getByRole("tablist", { name: "Profile" })).getAllByRole("tab");
    expect(tabs.map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Profile", "true"], ["Avatar", "false"]]);
    expect(screen.getByTestId("character-card")).toBeVisible();
    expect(screen.getByTestId("character-card").querySelector("img")).toHaveAttribute("src", "/icons/character-fox.png");
    expect(screen.queryByRole("img", { name: /^Your farmer/ })).not.toBeInTheDocument();
  });
});

describe("AVATAR-2, AVATAR-3, AVATAR-4, AVATAR-6: the Avatar tab", () => {
  it("shows the farmer in the default colors, three rows of named swatches and Save", async () => {
    await openAvatar();
    expect(farmer()).toHaveAccessibleName("Your farmer: Tan skin, Brown hair, Brown eyes");
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Skin", "Hair", "Eyes"]);
    expect(screen.getByRole("button", { name: "None" })).toHaveAttribute("aria-pressed", "true");
    for (const [part, title] of [["skin", "Skin"], ["hair", "Hair"], ["eyes", "Eyes"]] as const) {
      const buttons = within(row(title)).getAllByRole("button");
      expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(AVATAR_COLORS[part].map((c) => c.name));
      const chosen = buttons.filter((b) => b.getAttribute("aria-pressed") === "true");
      expect(chosen).toHaveLength(1);
      expect(chosen[0]).toHaveTextContent("✓");
      for (const b of buttons) expect(b.className).toContain("min-h-11 w-11 min-w-11");
    }
    expect(save()).toBeDisabled();
  });

  it("AVATAR-12: the farmer stays in view while the swatches scroll", async () => {
    await openAvatar();
    expect(screen.getByTestId("avatar-card")).toContainElement(farmer());
    expect(screen.getByTestId("avatar-card").className).toContain("sticky");
  });
});

describe("AVATAR-5, AVATAR-7, AVATAR-11: choosing and saving", () => {
  it("a tap colors the farmer at once, sends nothing, and Save waits for a change", async () => {
    await openAvatar();
    await waitFor(() => expect(put).toHaveBeenCalled());
    const drawn = put.mock.calls.length;
    await userEvent.click(swatch("Hair", "Pink"));
    expect(farmer()).toHaveAccessibleName("Your farmer: Tan skin, Pink hair, Brown eyes");
    expect(put.mock.calls.length).toBe(drawn + 1);
    expect(saved).toBeUndefined();
    expect(save()).toBeEnabled();
    await userEvent.click(swatch("Hair", "Brown"));
    expect(save()).toBeDisabled();
  });

  it("Save sends the whole outfit, says so, and they're there next time", async () => {
    await openAvatar();
    await userEvent.click(swatch("Skin", "Deep"));
    await userEvent.click(swatch("Eyes", "Violet"));
    await userEvent.click(save());
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(saved).toEqual({ skin: "deep", hair: "brown", eyes: "violet", headwear: "none", showArmor: true });
    expect(save()).toBeDisabled();
    await openPlace("Todos");
    await openPlace("Profile");
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect(farmer()).toHaveAccessibleName("Your farmer: Deep skin, Brown hair, Violet eyes");
  });

  it("the other tab keeps what's tapped; leaving Profile drops it", async () => {
    await openAvatar();
    await userEvent.click(swatch("Hair", "Blue"));
    await userEvent.click(screen.getByRole("tab", { name: "Profile" }));
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect(farmer()).toHaveAccessibleName(/Blue hair/);
    await openPlace("Todos");
    await openPlace("Profile");
    await userEvent.click(screen.getByRole("tab", { name: "Avatar" }));
    expect(farmer()).toHaveAccessibleName(/Brown hair/);
  });

  it("a save that fails shows the offline screen", async () => {
    await openAvatar();
    saveStatus = 500;
    await userEvent.click(swatch("Hair", "Blue"));
    await userEvent.click(save());
    await waitFor(() => expect(screen.queryByRole("group", { name: "Hair" })).not.toBeInTheDocument());
  });
});

describe("AVATAR-9: one picture, colored on the phone", () => {
  const paint = (parts: number[], look = DEFAULT_AVATAR) => [...colorFarmer(new Uint8ClampedArray([10, 20, 30, 255]), new Uint8ClampedArray([...parts, 255]), look)];
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  it("each part gets its own color, from shadow to light", () => {
    AVATAR_PARTS.forEach((part, n) => {
      const { id, shades } = AVATAR_COLORS[part][3]!;
      const look = { ...DEFAULT_AVATAR, [part]: id };
      [0, 153, 255].forEach((light, s) => expect(paint([80 * (n + 1), light, 255], look)).toEqual([...hex(shades[s]!), 255]));
    });
  });

  it("clothes and outline never change, and a soft edge is part color, part outline", () => {
    expect(paint([0, 200, 255])).toEqual([10, 20, 30, 255]);
    const main = hex(AVATAR_COLORS.skin.find((c) => c.id === DEFAULT_AVATAR.skin)!.shades[1]);
    const half = paint([80, 153, 128]);
    [10, 20, 30].forEach((v, n) => expect(Math.abs(half[n]! - (v + main[n]!) / 2)).toBeLessThanOrEqual(1));
  });

  it("both pictures are there, and loaded up front", () => {
    for (const file of Object.values(AVATAR_PICTURES)) {
      expect(existsSync(join(__dirname, "../public", file))).toBe(true);
      expect(PRELOAD_IMAGES).toContain(file);
    }
  });
});

/** A picture of one color, clear outside `box`. */
function filled({ width, height }: { width: number; height: number }, color: number[], box = [0, 0, width, height]): Picture {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = box[1]!; y < box[3]!; y++) for (let x = box[0]!; x < box[2]!; x++) data.set(color, (y * width + x) * 4);
  return { width, height, data };
}
const at = (p: Picture, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];
const [CLOTH, HAT, BACK, METAL] = [[50, 60, 70, 255], [200, 150, 40, 255], [150, 90, 20, 255], [180, 180, 200, 255]];
/** A farmer that's all cloth, with hair down to row 300. */
function art(more: Partial<Art> = {}): Art {
  const parts = filled(FARMER, [160, 153, 255, 255], [0, 0, FARMER.width, 300]);
  return { farmer: filled(FARMER, CLOTH), parts, pieces: filled(PIECE_SHEET, CLOTH), piecesParts: filled(PIECE_SHEET, [0, 0, 0, 255]), ...more };
}
const on = (x: number, y: number) => [x + FARMER_AT.x, y + FARMER_AT.y] as const;

describe("AVATAR-9, AVATAR-19: dressing the farmer once", () => {
  const headwear = { front: filled(FRAME, HAT, [100, 100, 600, 250]), back: filled(FRAME, BACK, [0, 200, 700, 260]), fit: filled(FRAME, [255, 0, 0, 255], [0, 0, 700, 200]) };

  it("a hat goes over the hair, its far brim behind the head, and nothing pokes out above it", () => {
    const { still, eyes, lids } = dress(art({ headwear }), DEFAULT_AVATAR, "hat");
    expect(at(still, 300, 220)).toEqual(HAT);
    expect(at(still, 20, 230)).toEqual(BACK);
    expect(at(still, 98, 180)[3]).toBe(0);
    expect(at(still, ...on(250, 280))[3]).toBe(255);
    expect(eyes && lids).toBeTruthy();
  });

  it("a mask takes the hair and the eyes too, and leaves the body", () => {
    const { still, eyes, lids } = dress(art({ headwear }), DEFAULT_AVATAR, "mask");
    expect([eyes, lids]).toEqual([null, null]);
    expect(at(still, ...on(10, 290))[3]).toBe(0);
    expect(at(still, ...on(10, 500))).toEqual(CLOTH);
  });

  it("with nothing on, it's the farmer as painted, and the pieces are where they were cut", () => {
    const { still, shoulder, sleeve } = dress(art(), DEFAULT_AVATAR, "none");
    expect(at(still, ...on(200, 600))).toEqual(CLOTH);
    expect(at(still, 2, 2)[3]).toBe(0);
    expect(shoulder).toBeNull();
    expect(sleeve).toMatchObject({ x: PIECES.sleeve.x + FARMER_AT.x, y: PIECES.sleeve.y + FARMER_AT.y, picture: { width: PIECES.sleeve.width } });
  });

  it("laying and cutting stay inside their pictures", () => {
    const small = filled({ width: 4, height: 4 }, CLOTH);
    lay(small, filled({ width: 4, height: 4 }, HAT, [0, 0, 3, 3]), 2, -1);
    expect([at(small, 2, 0), at(small, 3, 1), at(small, 1, 0), at(small, 3, 3)]).toEqual([HAT, HAT, CLOTH, CLOTH]);
    lay(small, filled({ width: 2, height: 2 }, HAT, [0, 0, 0, 0]), 0, 0, true);
    expect(at(small, 0, 0)[3]).toBe(0);
    expect(cut(small, 2, 0, 2, 1)).toMatchObject({ width: 2, height: 1 });
  });

  it("every hat and mask has its pictures, and its button shows it", async () => {
    for (const { id, kind } of HEADWEAR) if (kind !== "none") for (const file of Object.values(headwearPictures(id))) expect(existsSync(join(__dirname, "../public", file))).toBe(true);
    await openAvatar();
    await userEvent.click(screen.getByRole("button", { name: "Jack-o'-lantern" }));
    expect(screen.getByRole("button", { name: "Jack-o'-lantern" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "None" })).toHaveAttribute("aria-pressed", "false");
    expect(farmer()).toHaveAccessibleName(/Brown eyes, Jack-o'-lantern$/);
    await userEvent.click(save());
    expect(saved).toMatchObject({ headwear: "jack-o-lantern" });
  });
});

describe("AVATAR-20: armor", () => {
  const icon = filled({ width: 48, height: 48 }, METAL, [2, 6, 46, 40]);

  it("sits on the chest whatever the edge round its picture, behind the chin, with its near shoulder apart", () => {
    const { all, shoulder } = fitArmor(icon, filled(FARMER, CLOTH));
    expect(at(all, 268, 480)).toEqual(METAL);
    expect([at(all, 268, 700)[3], at(all, 20, 480)[3], at(all, 268, 355)[3]]).toEqual([0, 0, 0]);
    expect([at(shoulder, 80, 420), at(shoulder, 268, 480)[3]]).toEqual([METAL, 0]);
    expect(at(dress(art({ armor: icon }), DEFAULT_AVATAR, "none").still, ...on(268, 480))).toEqual(METAL);
  });

  it("is the one in use, and Show armor only hides it", async () => {
    setMyTools([{ id: null, itemId: "gold-armor", inUse: true, usesLeft: 5, uses: 5 }] as never);
    await openAvatar();
    const show = screen.getByRole("switch", { name: "Show armor" });
    expect(show).toHaveAttribute("aria-checked", "true");
    expect(show).toHaveAccessibleDescription(/Gold Armor.*doesn't take it off/);
    expect(farmer()).toHaveAccessibleName(/Gold Armor$/);
    await userEvent.click(show);
    expect(farmer()).not.toHaveAccessibleName(/Gold Armor/);
    await userEvent.click(save());
    expect(saved).toMatchObject({ showArmor: false });
  });

  it("with none in use it says so, and the farmer wears overalls", async () => {
    await openAvatar();
    expect(screen.getByRole("switch", { name: "Show armor" })).toHaveAccessibleDescription("You're not using any armor.");
    expect(farmer()).toHaveAccessibleName("Your farmer: Tan skin, Brown hair, Brown eyes");
  });
});
