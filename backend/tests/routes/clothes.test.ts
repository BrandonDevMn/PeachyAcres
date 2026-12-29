import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { AVATAR_COLORS, CLOTHES, DEFAULT_AVATAR, STARTER_CLOTHES, clothesIn, wholeAvatar } from "../../src/shared/avatar";
import { looksOf } from "../../src/routes/avatars";
import { ITEMS } from "../../src/shared/items";
import { NOW, call, signedInFarm, wearClothes } from "../helpers/session";

// Covers docs/ux/avatar.md: clothes as items (server side).

const app = createApp(() => NOW);
const PATH = "/api/v1/me/character/avatar";
const BODY = { skin: "deep", hair: "platinum", eyes: "violet", haircut: "bun", beard: "full", beardColor: "pink" };
const LOOK = { ...DEFAULT_AVATAR, ...BODY, headwear: "straw-hat", top: "raincoat", topColor: "yellow" };
const STARTERS = { "plaid-shirt": 1, overalls: 1, boots: 1 };

beforeAll(async () => void (await wearClothes()));

async function farmer(userName: string) {
  const cookie = await signedInFarm();
  await call(app, "POST", "/api/v1/me/character", cookie, { userName });
  return cookie;
}
const farmOf = async (cookie: string) => (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
async function own(cookie: string, ...ids: string[]) {
  const farmId = await farmOf(cookie);
  for (const id of ids) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?1, ?2, 1) on conflict (farm_id, item_id) do update set quantity = quantity + 1").bind(farmId, id).run();
}
const bagOf = async (cookie: string) =>
  Object.fromEntries(((await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()) as { items: { itemId: string; quantity: number }[] }).items.map((i) => [i.itemId, i.quantity]));
const avatarOf = async (cookie: string) => ((await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { avatar?: unknown } }).character.avatar;
const code = async (res: Response) => [res.status, ((await res.json()) as { error?: { code: string } }).error?.code];

describe("AVATAR-26: clothes are items", () => {
  it("43 of them, 42 in Core, each in the item list under its own id, with a color it comes in", () => {
    const by = (from: typeof CLOTHES) => ["headwear", "top", "bottoms", "shoes", "glasses", "scarf"].map((slot) => from.filter((w) => w.slot === slot).length);
    expect(by(CLOTHES.filter((w) => w.set === "core"))).toEqual([6, 14, 9, 10, 2, 1]);
    expect(CLOTHES.filter((w) => !w.set).map((w) => w.id)).toEqual(["jack-o-lantern"]);
    for (const { id, name, color } of CLOTHES) {
      expect(ITEMS.filter((i) => i.id === id)).toEqual([{ id, name }]);
      expect(AVATAR_COLORS.topColor.some((c) => c.id === color), id).toBe(true);
    }
  });
});

describe("AVATAR-30: any color for anything worn", () => {
  it("what's worn has the color picked for that piece, or its own; a slot's color from an older page is ignored", () => {
    const look = wholeAvatar({ ...DEFAULT_AVATAR, top: "raincoat", topColor: "pink", headwear: "wizard-hat", dyes: { "wizard-hat": "purple", jeans: "tan" } });
    expect(look).toMatchObject({ topColor: "yellow", headwearColor: "purple", bottomsColor: "denim" });
    expect(wholeAvatar({ ...look, bottoms: "jeans" }).bottomsColor).toBe("tan");
    expect(wholeAvatar({ dyes: { gone: "pink", boots: "tartan", overalls: "red" } } as never)).toMatchObject({ dyes: { overalls: "red" }, bottomsColor: "red" });
    expect(clothesIn(look)).toEqual(["wizard-hat", "raincoat", "overalls", "boots"]);
  });

  it("is saved by piece, kept through an older page's save, and others get only the ones that show", async () => {
    const cookie = await farmer("ClothesDye1");
    const look = { ...DEFAULT_AVATAR, dyes: { boots: "pink", jeans: "tan" }, shoesColor: "pink" };
    expect((await call(app, "PUT", PATH, cookie, look)).status).toBe(200);
    expect(await avatarOf(cookie)).toEqual(look);
    const { dyes: _, ...older } = DEFAULT_AVATAR;
    expect((await call(app, "PUT", PATH, cookie, older)).status).toBe(200);
    expect(await avatarOf(cookie)).toEqual(look);
    const row = { avatarLook: JSON.stringify(look), avatarSkin: null, avatarHair: null, avatarEyes: null, armorInUse: null };
    expect(looksOf(row).avatar).toEqual({ ...look, dyes: { boots: "pink" } });
  });
});

describe("AVATAR-21: only what you own", () => {
  it("something they don't have is refused, and nothing changes; once they have it, it goes on", async () => {
    const cookie = await farmer("ClothesOwn1");
    await own(cookie, "raincoat");
    expect(await code(await call(app, "PUT", PATH, cookie, LOOK))).toEqual([409, "not_owned"]);
    expect(await avatarOf(cookie)).toBeUndefined();
    await own(cookie, "straw-hat");
    expect((await call(app, "PUT", PATH, cookie, LOOK)).status).toBe(200);
    expect(await avatarOf(cookie)).toEqual(LOOK);
  });
});

describe("AVATAR-27: the starter clothes", () => {
  it("are in a new farmer's Bag, and PLAYER-2: they start with the body they made, in them", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", "/api/v1/me/character", cookie, { userName: "ClothesNew1", avatar: { ...LOOK, headwear: "wizard-hat" } });
    const look = { ...DEFAULT_AVATAR, ...BODY };
    expect([res.status, ((await res.json()) as { character: { avatar: unknown } }).character.avatar]).toEqual([201, look]);
    expect(await avatarOf(cookie)).toEqual(look);
    expect(await bagOf(cookie)).toEqual(STARTERS);
    expect(STARTER_CLOTHES).toEqual(clothesIn(DEFAULT_AVATAR));
  });

  it("a farmer from before gets them once; what they wore for free comes off, and their looks stay", async () => {
    const cookie = await farmer("ClothesOld1");
    const farmId = await farmOf(cookie);
    await env.DB.batch([
      env.DB.prepare("delete from inventory where farm_id = ?").bind(farmId),
      env.DB.prepare("update characters set clothed = 0, avatar_look = ?2 where farm_id = ?1").bind(farmId, JSON.stringify({ ...LOOK, scarf: "scarf", showArmor: false })),
    ]);
    expect(await avatarOf(cookie)).toEqual({ ...DEFAULT_AVATAR, ...BODY, showArmor: false });
    expect(await bagOf(cookie)).toEqual(STARTERS);
    // Thrown away later, they don't come back.
    await own(cookie, "sneakers");
    await call(app, "PUT", PATH, cookie, { ...DEFAULT_AVATAR, shoes: "sneakers" });
    expect((await call(app, "POST", "/api/v1/me/inventory/discards", cookie, { itemId: "boots", quantity: 1 })).status).toBe(200);
    expect(await bagOf(cookie)).toEqual({ "plaid-shirt": 1, overalls: 1, sneakers: 1 });
  });
});

describe("AVATAR-28: what's worn stays", () => {
  it("the last one can't be thrown away, whether an outfit was ever saved or not; a spare can", async () => {
    const cookie = await farmer("ClothesWorn1");
    const throwAway = (quantity: number) => call(app, "POST", "/api/v1/me/inventory/discards", cookie, { itemId: "boots", quantity });
    expect(await code(await throwAway(1))).toEqual([409, "being_worn"]);
    await call(app, "PUT", PATH, cookie, DEFAULT_AVATAR);
    expect(await code(await throwAway(1))).toEqual([409, "being_worn"]);
    await own(cookie, "boots");
    expect(await code(await throwAway(2))).toEqual([409, "being_worn"]);
    expect((await throwAway(1)).status).toBe(200);
    expect(await code(await throwAway(3))).toEqual([409, "not_enough"]);
    expect(await bagOf(cookie)).toEqual(STARTERS);
  });

  it("nor given, to the guild chest or by mail; what isn't worn goes", async () => {
    const [from, to] = [await farmer("ClothesGive1"), await farmer("ClothesTake1")];
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 1000)").bind(await farmOf(from)).run();
    const post = (cookie: string, path: string, body: unknown) => call(app, "POST", `/api/v1/me/guilds${path}`, cookie, body);
    const { guild } = (await (await post(from, "", { name: "Peach Pals" })).json()) as { guild: { id: string; code: string } };
    await post(to, "/joins", { code: guild.code });
    const hall = (await (await call(app, "GET", `/api/v1/me/guilds/hall?guild=${guild.id}`, to)).json()) as { members: { id: string; you: boolean }[] };
    const memberId = hall.members.find((m) => m.you)!.id;
    const put = (itemId: string) => post(from, "/chest", { guildId: guild.id, move: "put", itemId, quantity: 1 });
    const send = (itemId: string) => post(from, "/gifts", { guildId: guild.id, memberId, itemId, quantity: 1 });
    expect([await code(await put("overalls")), await code(await send("overalls"))]).toEqual([[409, "being_worn"], [409, "being_worn"]]);
    await own(from, "clogs");
    expect((await put("clogs")).status).toBe(200);
    await own(from, "clogs");
    expect((await send("clogs")).status).toBe(201);
    expect(await bagOf(from)).toEqual(STARTERS);
  });

  it("ADMIN-4: an admin can add clothes and take them, but not off somebody", async () => {
    const [admin, player] = [await farmer("ClothesAdmin1"), await farmer("ClothesPlay1")];
    await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(await farmOf(admin)).run();
    const playerId = await farmOf(player);
    const change = (n: number) => call(app, "POST", `/api/v1/admin/players/${playerId}/items`, admin, { itemId: "overalls", change: n });
    expect(await code(await change(-1))).toEqual([409, "being_worn"]);
    expect((await change(2)).status).toBe(200);
    expect((await change(-9)).status).toBe(200);
    expect(await bagOf(player)).toEqual(STARTERS);
  });
});

describe("AVATAR-8, AVATAR-29: everyone sees it", () => {
  it("is sent with each farmer, with the armor in use unless it's hidden", async () => {
    const cookie = await farmer("ClothesSeen1");
    const seen = async () => ((await (await call(app, "GET", "/api/v1/me/farmers", cookie)).json()) as { farmers: { avatar: unknown; armor: unknown }[] }).farmers[0]!;
    expect(await seen()).toMatchObject({ avatar: DEFAULT_AVATAR, armor: null });
    await own(cookie, "stone-armor", "iron-armor");
    expect(await seen()).toMatchObject({ armor: "iron-armor" });
    await call(app, "POST", "/api/v1/me/tools/picks", cookie, { itemId: "stone-armor" });
    expect(await seen()).toMatchObject({ armor: "stone-armor" });
    await call(app, "PUT", PATH, cookie, { ...DEFAULT_AVATAR, ...BODY, showArmor: false });
    expect(await seen()).toMatchObject({ avatar: BODY, armor: null });
    expect(JSON.stringify(await seen())).not.toMatch(/avatarLook|avatarSkin|armorInUse/);
  });
});
