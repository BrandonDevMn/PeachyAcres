import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { AVATAR_COLORS, AVATAR_PARTS, DEFAULT_AVATAR, HEADWEAR, isAvatar } from "../../src/shared/avatar";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/ux/avatar.md (server side).

const app = createApp(() => NOW);
const PATH = "/api/v1/me/character/avatar";
const COLORS = { skin: "deep", hair: "platinum", eyes: "violet" };
const LOOK = { ...COLORS, headwear: "straw-hat", showArmor: false };

async function farmer(userName: string) {
  const cookie = await signedInFarm();
  await call(app, "POST", "/api/v1/me/character", cookie, { userName, iconId: "fox" });
  return cookie;
}
const avatarOf = async (cookie: string) => ((await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { avatar?: unknown } }).character.avatar;

describe("AVATAR-4: the colors", () => {
  it("8 for skin, 12 for hair and 8 for eyes, each with its own id, name and three shades", () => {
    expect(AVATAR_PARTS.map((p) => AVATAR_COLORS[p].length)).toEqual([8, 12, 8]);
    for (const part of AVATAR_PARTS) {
      const colors = AVATAR_COLORS[part];
      expect(new Set(colors.map((c) => c.id)).size).toBe(colors.length);
      expect(new Set(colors.map((c) => c.name)).size).toBe(colors.length);
      for (const shade of colors.flatMap((c) => c.shades)) expect(shade).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("AVATAR-6: before the first save", () => {
  it("the server sends none, and the default is on the list", async () => {
    expect(await avatarOf(await farmer("AvatarNone1"))).toBeUndefined();
    expect(DEFAULT_AVATAR).toEqual({ skin: "tan", hair: "brown", eyes: "brown", headwear: "none", showArmor: true });
    expect(isAvatar(DEFAULT_AVATAR)).toBe(true);
  });
});

describe("AVATAR-7: saving", () => {
  it("BE-23: needs a session", async () => {
    expect((await call(app, "PUT", PATH, undefined, LOOK)).status).toBe(401);
  });

  it("keeps the whole outfit, as often as you like, and only for you", async () => {
    const mine = await farmer("AvatarMine1");
    const other = await farmer("AvatarOther1");
    await call(app, "PUT", PATH, mine, DEFAULT_AVATAR);
    const res = await call(app, "PUT", PATH, mine, { ...LOOK, farmId: "someone-else" });
    expect([res.status, await res.json()]).toEqual([200, { avatar: LOOK }]);
    expect(await avatarOf(mine)).toEqual(LOOK);
    expect(await avatarOf(other)).toBeUndefined();
  });

  it("a new name or profile picture keeps it (AVATAR-8), and it costs no energy", async () => {
    const cookie = await farmer("AvatarName1");
    const read = async () => ((await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { stats: unknown } }).character.stats;
    const before = await read();
    await call(app, "PUT", PATH, cookie, LOOK);
    expect(await read()).toEqual(before);
    const patched = (await (await call(app, "PATCH", "/api/v1/me/character", cookie, { userName: "AvatarName2", iconId: "frog" })).json()) as { character: { avatar?: unknown; iconId: string } };
    expect(patched.character).toMatchObject({ iconId: "frog", avatar: LOOK });
  });

  it.each([
    ["a color that isn't there", { ...LOOK, hair: "rainbow" }],
    ["another part's color", { ...LOOK, eyes: "platinum" }],
    ["one missing", { skin: "deep", hair: "black" }],
    ["headwear that isn't there", { ...LOOK, headwear: "crown" }],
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

  it("a page from before headwear sends only colors: what's worn stays (BE-7)", async () => {
    const cookie = await farmer("AvatarOlder1");
    expect(await (await call(app, "PUT", PATH, cookie, COLORS)).json()).toEqual({ avatar: { ...COLORS, headwear: "none", showArmor: true } });
    await call(app, "PUT", PATH, cookie, LOOK);
    expect(await (await call(app, "PUT", PATH, cookie, { ...COLORS, hair: "pink" })).json()).toEqual({ avatar: { ...LOOK, hair: "pink" } });
  });

  it("colors saved before the outfit was one thing are still there", async () => {
    const cookie = await farmer("AvatarOld1");
    await env.DB.prepare("update characters set avatar_skin = 'deep', avatar_hair = 'platinum', avatar_eyes = 'violet' where user_name = 'AvatarOld1'").run();
    expect(await avatarOf(cookie)).toEqual({ ...COLORS, headwear: "none", showArmor: true });
  });

  it("anything saved that's no longer on a list is the default's, and the rest stays", async () => {
    const cookie = await farmer("AvatarGone1");
    await env.DB.prepare("update characters set avatar_look = ? where user_name = 'AvatarGone1'").bind(JSON.stringify({ ...LOOK, hair: "gone", headwear: "gone" })).run();
    expect(await avatarOf(cookie)).toEqual({ ...LOOK, hair: "brown", headwear: "none" });
  });
});

describe("AVATAR-19: headwear", () => {
  it("None, a hat and a mask, free for everyone", () => {
    expect(HEADWEAR.map((h) => [h.name, h.kind])).toEqual([["None", "none"], ["Straw hat", "hat"], ["Jack-o'-lantern", "mask"]]);
  });
});
