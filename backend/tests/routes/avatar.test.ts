import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { AVATAR_COLORS, type ColorOf, DEFAULT_AVATAR, WARDROBE, colorOf, isAvatar, worn } from "../../src/shared/avatar";
import { hashToken } from "../../src/auth/session";
import { NOW, call, signedInFarm, wearClothes } from "../helpers/session";

// Covers docs/ux/avatar.md (server side).

const app = createApp(() => NOW);
beforeAll(async () => void (await wearClothes()));
const PATH = "/api/v1/me/character/avatar";
const COLORS = { skin: "deep", hair: "platinum", eyes: "violet" };
const LOOK = { ...DEFAULT_AVATAR, ...COLORS, headwear: "straw-hat", top: "raincoat", topColor: "yellow", beard: "full", showArmor: false };
/** What a page from change 190 sends and saved. */
const OLDER = { ...COLORS, headwear: "straw-hat", showArmor: false };

async function farmer(userName: string) {
  const cookie = await signedInFarm();
  await call(app, "POST", "/api/v1/me/character", cookie, { userName, iconId: "fox" });
  // Something to wear besides the starter clothes (AVATAR-21).
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) select farm_id, value, 1 from sessions join json_each('[\"straw-hat\",\"raincoat\"]') where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).run();
  return cookie;
}
const avatarOf = async (cookie: string) => ((await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { avatar?: unknown } }).character.avatar;

describe("AVATAR-4: the colors", () => {
  it("8 for skin, 18 for hair, 8 for eyes and 24 for clothes, each with its own id, name and three shades", () => {
    const parts = Object.keys(AVATAR_COLORS) as ColorOf[];
    expect(parts.map((p) => [p, AVATAR_COLORS[p].length])).toEqual([["skin", 8], ["hair", 18], ["eyes", 8], ["beardColor", 18], ["headwearColor", 24], ["glassesColor", 24], ["scarfColor", 24], ["topColor", 24], ["bottomsColor", 24], ["shoesColor", 24]]);
    for (const part of parts) {
      const colors = AVATAR_COLORS[part];
      expect(new Set(colors.map((c) => c.id)).size).toBe(colors.length);
      expect(new Set(colors.map((c) => c.name)).size).toBe(colors.length);
      for (const shade of colors.flatMap((c) => c.shades)) expect(shade).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(colorOf("hair", "gone")).toBe(AVATAR_COLORS.hair[0]);
  });
});

describe("AVATAR-6: before the first save", () => {
  it("the server sends none, and the default is on the list", async () => {
    expect(await avatarOf(await farmer("AvatarNone1"))).toBeUndefined();
    expect(DEFAULT_AVATAR).toMatchObject({ skin: "tan", hair: "brown", eyes: "brown", haircut: "tousled", headwear: "none", beard: "none", glasses: "none", scarf: "none", top: "plaid-shirt", bottoms: "overalls", shoes: "boots", showArmor: true });
    expect(isAvatar(DEFAULT_AVATAR)).toBe(true);
  });
});

describe("AVATAR-7: saving", () => {
  it("BE-23: needs a session", async () => {
    expect((await call(app, "PUT", PATH, undefined, LOOK)).status).toBe(401);
  });

  it("keeps the whole outfit, as often as you like, and only yours", async () => {
    const mine = await farmer("AvatarMine1");
    const other = await farmer("AvatarOther1");
    await call(app, "PUT", PATH, mine, DEFAULT_AVATAR);
    const res = await call(app, "PUT", PATH, mine, { ...LOOK, farmId: "someone-else" });
    expect([res.status, await res.json()]).toEqual([200, { avatar: LOOK }]);
    expect(await avatarOf(mine)).toEqual(LOOK);
    expect(await avatarOf(other)).toBeUndefined();
  });

  it("a new name keeps it, and it costs no energy", async () => {
    const cookie = await farmer("AvatarName1");
    const read = async () => ((await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { stats: unknown } }).character.stats;
    const before = await read();
    await call(app, "PUT", PATH, cookie, LOOK);
    expect(await read()).toEqual(before);
    const patched = (await (await call(app, "PATCH", "/api/v1/me/character", cookie, { userName: "AvatarName2" })).json()) as { character: { avatar?: unknown; iconId: string } };
    expect(patched.character).toMatchObject({ iconId: "fox", avatar: LOOK });
  });

  it.each([
    ["a color that isn't there", { ...LOOK, hair: "rainbow" }],
    ["another part's color", { ...LOOK, eyes: "platinum" }],
    ["one missing", { skin: "deep", hair: "black" }],
    ["headwear that isn't there", { ...LOOK, headwear: "crown" }],
    ["shoes as a shirt", { ...LOOK, top: "sneakers" }],
    ["a scarf's color that isn't there", { ...LOOK, scarfColor: "tartan" }],
    ["AVATAR-30: a piece in a color that isn't there", { ...LOOK, dyes: { raincoat: "tartan" } }],
    ["AVATAR-30: a color for what isn't clothes", { ...LOOK, dyes: { sword: "pink" } }],
    ["AVATAR-30: colors that aren't a list by piece", { ...LOOK, dyes: ["pink"] }],
    ["armor that isn't yes or no", { ...LOOK, showArmor: "yes" }],
    ["not text", { ...LOOK, skin: 3 }],
    ["nothing", "null"],
  ])("refuses %s, and changes nothing", async (_, body) => {
    const cookie = await farmer(`Avatar${Math.floor(Math.random() * 1e9)}`);
    const res = await call(app, "PUT", PATH, cookie, body);
    expect([res.status, ((await res.json()) as { error: { code: string } }).error.code]).toEqual([400, "invalid_avatar"]);
    expect(await avatarOf(cookie)).toBeUndefined();
  });

  it("refuses what isn't JSON, and a farm with no character", async () => {
    expect((await call(app, "PUT", PATH, await farmer("AvatarBad1"), "{")).status).toBe(400);
    expect((await call(app, "PUT", PATH, await signedInFarm(), LOOK)).status).toBe(404);
  });

  it("a page from before the wardrobe sends less: what's worn stays (BE-7)", async () => {
    const cookie = await farmer("AvatarOlder1");
    expect(await (await call(app, "PUT", PATH, cookie, COLORS)).json()).toEqual({ avatar: { ...DEFAULT_AVATAR, ...COLORS } });
    await call(app, "PUT", PATH, cookie, LOOK);
    expect(await (await call(app, "PUT", PATH, cookie, { ...COLORS, hair: "pink" })).json()).toEqual({ avatar: { ...LOOK, hair: "pink" } });
    expect(await (await call(app, "PUT", PATH, cookie, { ...OLDER, headwear: "none" })).json()).toEqual({ avatar: { ...LOOK, headwear: "none" } });
  });

  it("colors saved before the outfit was one thing are still there", async () => {
    const cookie = await farmer("AvatarOld1");
    await env.DB.prepare("update characters set avatar_skin = 'deep', avatar_hair = 'platinum', avatar_eyes = 'violet' where user_name = 'AvatarOld1'").run();
    expect(await avatarOf(cookie)).toEqual({ ...DEFAULT_AVATAR, ...COLORS });
    // And an outfit from before there were clothes to choose.
    await env.DB.prepare("update characters set avatar_look = ? where user_name = 'AvatarOld1'").bind(JSON.stringify(OLDER)).run();
    expect(await avatarOf(cookie)).toEqual({ ...DEFAULT_AVATAR, ...OLDER });
  });

  it("anything saved that's no longer on a list is the default's, and the rest stays", async () => {
    const cookie = await farmer("AvatarGone1");
    await env.DB.prepare("update characters set avatar_look = ? where user_name = 'AvatarGone1'").bind(JSON.stringify({ ...LOOK, hair: "gone", headwear: "gone" })).run();
    expect(await avatarOf(cookie)).toEqual({ ...LOOK, hair: "brown", headwear: "none" });
  });
});

describe("AVATAR-19, AVATAR-21: the wardrobe", () => {
  it("every slot has its things, each with its own id and name; only what can be left off starts with None", () => {
    const slots = Object.entries(WARDROBE).map(([slot, things]) => [slot, things.length, things[0].id === "none"]);
    expect(slots).toEqual([["haircut", 13, false], ["beard", 5, true], ["headwear", 8, true], ["glasses", 3, true], ["scarf", 2, true], ["top", 14, false], ["bottoms", 9, false], ["shoes", 10, false]]);
    for (const things of Object.values(WARDROBE)) {
      expect(new Set(things.map((w) => w.id)).size).toBe(things.length);
      expect(new Set(things.map((w) => w.name)).size).toBe(things.length);
    }
    expect([worn("headwear", "jack-o-lantern").kind, worn("headwear", "goggles").kind, worn("top", "gone").id]).toEqual(["mask", "over", "plaid-shirt"]);
  });
});
