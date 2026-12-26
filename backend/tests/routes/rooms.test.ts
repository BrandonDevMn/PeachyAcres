import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { versionProblem } from "../../src/game/rooms";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { DEFAULT_AVATAR } from "../../src/shared/avatar";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/rooms.md and docs/tech/backend.md BE-18, BE-26 (server side).

const MINUTE = 60_000;
let clock = NOW;
const app = createApp(() => clock);
let made = 0;
beforeEach(() => {
  clock = NOW;
});

type Player = { cookie: string; farmId: string; name: string };
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const BUILD = { commit: "abc1234", time: "2026-12-26T10:00:00.000Z" };

async function player(): Promise<Player> {
  const cookie = await signedInFarm();
  const name = `RoomRobin${100 + ++made}`;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" })).status).toBe(201);
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  return { cookie, farmId, name };
}
const ask = (p: Player, method: string, path = "", body?: unknown) => call(app, method, `/api/v1/me/room${path}`, p.cookie, body as Record<string, unknown>);
const code = async (res: Response) => [res.status, (await json(res)).error.code];
async function room() {
  const host = await player();
  const res = await ask(host, "POST", "", { build: BUILD });
  expect(res.status).toBe(201);
  return { host, room: (await json(res)).room };
}
const join = (p: Player, roomCode: unknown, more: object = {}) => ask(p, "POST", "/joins", { code: roomCode, offer: "offer-sdp", build: BUILD, ...more });
const rowOf = (p: Player) => env.DB.prepare("select * from room_seats where farm_id = ?").bind(p.farmId).first<Record<string, unknown>>();

describe("ROOM-11, BE-26: showing the code", () => {
  it("gives a code; players are named by seats, never farms", async () => {
    const { host, room: r } = await room();
    expect(r).toEqual({ code: expect.stringMatching(/^[A-HJKMNP-Z2-9]{6}$/), seat: expect.any(String), host: { seat: r.seat, userName: host.name, avatar: DEFAULT_AVATAR, armor: null } });
    expect(JSON.stringify(r)).not.toContain(host.farmId);
  });
  it("bad input is refused", async () => {
    const p = await player();
    for (const build of [undefined, {}, { commit: "", time: null }, { commit: "a", time: 5 }, { commit: "x".repeat(41), time: null }]) expect(await code(await ask(p, "POST", "", { build }))).toEqual([400, "bad_request"]);
  });
});

describe("ROOM-3: one room at most", () => {
  it("a host can't make or join another, nor can a friend", async () => {
    const a = await room();
    const b = await room();
    const friend = await player();
    expect((await join(friend, a.room.code)).status).toBe(201);
    for (const p of [a.host, friend]) {
      expect(await code(await ask(p, "POST", "", { build: BUILD }))).toEqual([409, "already_in_room"]);
      expect(await code(await join(p, b.room.code))).toEqual([409, "already_in_room"]);
    }
    const again = await ask(friend, "DELETE");
    expect(again.status).toBe(204);
    expect((await join(friend, b.room.code)).status).toBe(201);
  });
});

describe("ROOM-14, BE-26: two phones find each other", () => {
  it("the friend's details reach the host, the host's answer the friend, and then they're gone", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    const joined = await json(await join(friend, r.code.toLowerCase()));
    expect(joined.room).toEqual({ code: r.code, seat: expect.any(String), host: r.host });
    expect(await json(await ask(friend, "GET", "/answer"))).toEqual({ answer: null });
    expect(await json(await ask(host, "GET", "/seats"))).toEqual({
      seats: [joined.room.seat],
      waiting: [{ seat: joined.room.seat, userName: friend.name, avatar: DEFAULT_AVATAR, armor: null, offer: "offer-sdp" }],
    });
    expect((await ask(host, "POST", "/answers", { seat: joined.room.seat, answer: "answer-sdp" })).status).toBe(204);
    expect(await json(await ask(friend, "GET", "/answer"))).toEqual({ answer: "answer-sdp" });
    expect((await json(await ask(host, "GET", "/seats"))).waiting).toEqual([]);
    expect((await ask(friend, "DELETE", "/offer")).status).toBe(204);
    expect(await rowOf(friend)).toMatchObject({ offer: null, answer: null, details_at: null });
  });
  it("ROOM-17: a friend leaves new details to come back", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    await join(friend, r.code);
    expect((await ask(friend, "PUT", "/offer", { offer: "again", build: BUILD })).status).toBe(200);
    expect((await json(await ask(host, "GET", "/seats"))).waiting[0].offer).toBe("again");
    expect(await code(await ask(host, "PUT", "/offer", { offer: "x", build: BUILD }))).toEqual([404, "no_room"]);
    expect(await code(await ask(friend, "PUT", "/offer", { build: BUILD }))).toEqual([400, "bad_request"]);
  });
  it("only the host reads seats, answers and kicks", async () => {
    const { room: r } = await room();
    const friend = await player();
    await join(friend, r.code);
    expect(await code(await ask(friend, "GET", "/seats"))).toEqual([404, "no_room"]);
    expect(await code(await ask(friend, "POST", "/answers", { seat: r.seat, answer: "x" }))).toEqual([403, "not_host"]);
    expect(await code(await ask(friend, "POST", "/kicks", { seat: r.seat }))).toEqual([403, "not_host"]);
    expect(await code(await ask(friend, "PUT", "", { build: BUILD, open: true }))).toEqual([403, "not_host"]);
    const nobody = await player();
    for (const [method, path, body] of [["GET", "/seats"], ["GET", "/answer"], ["POST", "/answers", { seat: "x", answer: "x" }], ["PUT", "", { build: BUILD, open: true }], ["PUT", "/offer", { build: BUILD, offer: "x" }]] as const) {
      expect(await code(await ask(nobody, method, path, body))).toEqual([404, "no_room"]);
    }
  });
});

describe("BE-18: connection details are only kept while phones connect", () => {
  it("after `detailsMinutes` they're never given out, and any call about any room erases them", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    await join(friend, r.code);
    clock += balance.rooms.detailsMinutes * MINUTE;
    const stranger = await player();
    await ask(stranger, "DELETE", "/offer");
    expect(await rowOf(friend)).toMatchObject({ offer: null, answer: null });
    expect((await json(await ask(host, "GET", "/seats"))).waiting).toEqual([]);
  });
  it("details that are too long are refused", async () => {
    const { room: r } = await room();
    expect(await code(await join(await player(), r.code, { offer: "x".repeat(16_001) }))).toEqual([400, "bad_request"]);
  });
});

describe("ROOM-12: the versions must match", () => {
  it("says who is behind", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    const older = await json(await join(friend, r.code, { build: { commit: "old", time: "2026-12-25T10:00:00.000Z" } }));
    expect(older.error).toEqual({ code: "version_mismatch", message: "Your Peachy Acres is out of date. Close it and open it again, then join." });
    const newer = { commit: "new", time: "2026-12-27T10:00:00.000Z" };
    expect((await json(await join(friend, r.code, { build: newer }))).error.message).toBe("The host's Peachy Acres is out of date. Ask them to close it and open it again, then join.");
    expect((await ask(host, "PUT", "", { build: newer, open: true })).status).toBe(200);
    expect((await join(friend, r.code, { build: newer })).status).toBe(201);
    expect(await code(await ask(friend, "PUT", "/offer", { offer: "x", build: BUILD }))).toEqual([409, "version_mismatch"]);
  });
  it("two development builds match", () => expect(versionProblem({ commit: "dev", time: null }, { commit: "dev", time: null })).toBeNull());
});

describe("ROOM-13, ROOM-15: who can come in", () => {
  it("a wrong code, a room not letting anyone in, and a full one", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    for (const wrong of ["AAAAAA", "ABC", 5, null]) expect(await code(await join(friend, wrong))).toEqual([404, "no_room"]);
    await ask(host, "PUT", "", { build: BUILD, open: false });
    expect(await code(await join(friend, r.code))).toEqual([409, "room_shut"]);
    await ask(host, "PUT", "", { build: BUILD, open: true });
    clock += balance.rooms.inviteMinutes * MINUTE;
    expect(await code(await join(friend, r.code))).toEqual([409, "room_shut"]);
    await ask(host, "PUT", "", { build: BUILD, open: true });
    for (let i = 1; i < balance.rooms.maxPlayers; i++) expect((await join(await player(), r.code)).status).toBe(201);
    expect(await code(await join(friend, r.code))).toEqual([409, "room_full"]);
  });
});

describe("ROOM-10, ROOM-19: leaving and closing", () => {
  it("a kicked friend is free at once, and keeps the same seat id if they come back", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    const { seat } = (await json(await join(friend, r.code))).room;
    expect((await ask(host, "POST", "/kicks", { seat })).status).toBe(204);
    expect(await code(await ask(friend, "GET", "/answer"))).toEqual([404, "no_room"]);
    expect((await json(await join(friend, r.code))).room.seat).toBe(seat);
  });
  it("a host leaving, or deleting their farmer, closes the room for everyone", async () => {
    for (const path of ["/api/v1/me/room", "/api/v1/me"]) {
      const { host, room: r } = await room();
      const friend = await player();
      await join(friend, r.code);
      expect((await call(app, "DELETE", path, host.cookie)).status).toBe(204);
      expect([await rowOf(host), await rowOf(friend)]).toEqual([null, null]);
    }
  });
  it("a room closes by itself after `roomHours`, and stops nobody", async () => {
    const { host, room: r } = await room();
    const friend = await player();
    await join(friend, r.code);
    clock += balance.rooms.roomHours * 60 * MINUTE;
    expect((await ask(friend, "POST", "", { build: BUILD })).status).toBe(201);
    expect(await rowOf(host)).toBeNull();
  });
});
