import { existsSync } from "node:fs";
import { join } from "node:path";
import { AVATAR_COLORS, AVATAR_PARTS, DEFAULT_AVATAR } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { colorFarmer } from "../src/avatar";
import { AVATAR_SIZE } from "../src/components/AvatarPicture";
import { AVATAR_PICTURES, PRELOAD_IMAGES } from "../src/icons";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/avatar.md (browser side). The server's checks are in backend/tests/routes/avatar.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const put = vi.fn();
let saved: Record<string, string> | undefined;
let saveStatus = 200;

beforeEach(() => {
  saved = undefined;
  saveStatus = 200;
  put.mockClear();
  // jsdom can't draw: the pictures are blank, and what's drawn is counted.
  const blank = () => ({ data: new Uint8ClampedArray(AVATAR_SIZE.width * AVATAR_SIZE.height * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn(), getImageData: blank, putImageData: put } as unknown as never);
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

  it("Save sends all three, says so, and they're there next time", async () => {
    await openAvatar();
    await userEvent.click(swatch("Skin", "Deep"));
    await userEvent.click(swatch("Eyes", "Violet"));
    await userEvent.click(save());
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(saved).toEqual({ skin: "deep", hair: "brown", eyes: "violet" });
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
