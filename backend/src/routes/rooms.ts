import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { readBuild, readRoomCode, roomCode, versionProblem } from "../game/rooms";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import type { RoomAnswerResponse, RoomPerson, RoomResponse, RoomSeatsResponse, RoomView } from "../shared/types";
import { LOOKS, type LooksRow, withLooks } from "./avatars";

// Rooms, docs/design/rooms.md, at /api/v1/me/room. The server only helps phones find each other: who is in which room, and the details
// two phones leave for one another until they connect (BE-18). It never hears about the game. Players are named by their seat (BE-26).

const { maxPlayers, inviteMinutes, detailsMinutes, roomHours } = balance.rooms;
const MINUTE = 60_000;
/** The longest connection details taken. A phone's are 1 to 3 KB. */
const MAX_DETAILS = 16_000;

interface SeatRow {
  id: string;
  code: string;
  host: number;
  build: string;
  built_at: string | null;
}

async function body(c: Context<AuthEnv>): Promise<Record<string, unknown>> {
  const value: unknown = await c.req.json().catch(() => null);
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
const details = (value: unknown): string | null => (typeof value === "string" && value.length > 0 && value.length <= MAX_DETAILS ? value : null);

/** Out of their room, or, for a host, everyone out of it (ROOM-10). In this order. */
export const leaveRoom = (DB: D1Database, farmId: string): D1PreparedStatement[] => [
  DB.prepare("delete from room_seats where host = 0 and code = (select code from room_seats where farm_id = ? and host = 1)").bind(farmId),
  DB.prepare("delete from room_seats where farm_id = ?").bind(farmId),
];

/** The same for one farm in one room each time, so a host's phone knows someone it kicked; it says nothing about the farm. */
async function seatOf(code: string, farmId: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${code}:${farmId}`));
  return [...new Uint8Array(hash).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function roomRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  // Nothing ticks here: every call first erases old details and closes old rooms (BE-18, ROOM-19).
  routes.use("*", async (c, next) => {
    const at = now();
    await c.env.DB.batch([
      c.env.DB.prepare("delete from room_seats where expires_at <= ?").bind(at),
      c.env.DB.prepare("update room_seats set offer = null, answer = null, details_at = null where details_at <= ?").bind(at - detailsMinutes * MINUTE),
    ]);
    await next();
  });

  const mine = (c: Context<AuthEnv>) => c.env.DB.prepare("select id, code, host, build, built_at from room_seats where farm_id = ?").bind(c.get("farmId")).first<SeatRow>();
  const noRoom = (c: Context<AuthEnv>) => apiError(c, 404, "no_room", "That room is closed.");
  const already = (c: Context<AuthEnv>) => apiError(c, 409, "already_in_room", "You're already in a room. Leave it first.");
  const bad = (c: Context<AuthEnv>) => apiError(c, 400, "bad_request", "Bad request");

  async function view(c: Context<AuthEnv>, { id, code }: Pick<SeatRow, "id" | "code">): Promise<RoomView> {
    const host = (await c.env.DB.prepare(`select r.id as seat, ch.user_name as userName, ${LOOKS} from room_seats r join characters ch on ch.farm_id = r.farm_id where r.code = ? and r.host = 1`)
      .bind(code)
      .first<{ seat: string; userName: string } & LooksRow>())!;
    return { code, seat: id, host: withLooks(host) };
  }

  // ROOM-11: Show code. The room was only on its host's phone until now.
  routes.post("/", async (c) => {
    const build = readBuild((await body(c)).build);
    if (!build) return bad(c);
    const farmId = c.get("farmId");
    const code = roomCode(randomInt);
    const id = await seatOf(code, farmId);
    const at = now();
    const added = await c.env.DB.prepare(
      `insert into room_seats (farm_id, id, code, host, build, built_at, open_until, expires_at)
         select ?1, ?2, ?3, 1, ?4, ?5, ?6, ?7 where exists (select 1 from characters where farm_id = ?1) on conflict do nothing`,
    )
      .bind(farmId, id, code, build.commit, build.time, at + inviteMinutes * MINUTE, at + roomHours * 60 * MINUTE)
      .run();
    if (!added.meta.changes) return already(c);
    return c.json({ room: await view(c, { id, code }) } satisfies RoomResponse, 201);
  });

  // ROOM-15: the host lets people in for a while more, or no longer (a game starts). It also says which version they run now.
  routes.put("/", async (c) => {
    const { build: sent, open } = await body(c);
    const build = readBuild(sent);
    if (!build || typeof open !== "boolean") return bad(c);
    const seat = await mine(c);
    if (!seat) return noRoom(c);
    if (!seat.host) return apiError(c, 403, "not_host", "Only the host can do that.");
    await c.env.DB.prepare("update room_seats set build = ?2, built_at = ?3, open_until = ?4 where farm_id = ?1")
      .bind(c.get("farmId"), build.commit, build.time, open ? now() + inviteMinutes * MINUTE : null)
      .run();
    return c.json({ room: await view(c, seat) } satisfies RoomResponse);
  });

  // ROOM-10: leave; a host closes it for everyone.
  routes.delete("/", async (c) => {
    await c.env.DB.batch(leaveRoom(c.env.DB, c.get("farmId")));
    return c.body(null, 204);
  });

  // ROOM-12, ROOM-13: join with a code, leaving how this phone can be reached.
  routes.post("/joins", async (c) => {
    const input = await body(c);
    const build = readBuild(input.build);
    const offer = details(input.offer);
    if (!build || !offer) return bad(c);
    if (await mine(c)) return already(c);
    const code = readRoomCode(input.code);
    const host = code ? await c.env.DB.prepare("select build, built_at, open_until from room_seats where code = ? and host = 1").bind(code).first<{ build: string; built_at: string | null; open_until: number | null }>() : null;
    if (!code || !host) return apiError(c, 404, "no_room", "No room has that code.");
    const problem = versionProblem({ commit: host.build, time: host.built_at }, build);
    if (problem) return apiError(c, 409, "version_mismatch", problem);
    const at = now();
    if ((host.open_until ?? 0) <= at) return apiError(c, 409, "room_shut", "The host isn't letting anyone in right now. Ask them to tap Show code.");
    const farmId = c.get("farmId");
    const id = await seatOf(code, farmId);
    const added = await c.env.DB.prepare(
      `insert into room_seats (farm_id, id, code, host, build, built_at, expires_at, offer, details_at)
         select ch.farm_id, ?2, ?3, 0, ?4, ?5, h.expires_at, ?6, ?7 from characters ch join room_seats h on h.code = ?3 and h.host = 1
          where ch.farm_id = ?1 and (select count(*) from room_seats where code = ?3) < ?8 on conflict do nothing`,
    )
      .bind(farmId, id, code, build.commit, build.time, offer, at, maxPlayers)
      .run();
    if (!added.meta.changes) return apiError(c, 409, "room_full", "That room is full.");
    return c.json({ room: await view(c, { id, code }) } satisfies RoomResponse, 201);
  });

  // ROOM-17: a friend whose phones lost each other tries again.
  routes.put("/offer", async (c) => {
    const input = await body(c);
    const build = readBuild(input.build);
    const offer = details(input.offer);
    if (!build || !offer) return bad(c);
    const seat = await mine(c);
    const host = seat && !seat.host ? await c.env.DB.prepare("select build, built_at from room_seats where code = ? and host = 1").bind(seat.code).first<{ build: string; built_at: string | null }>() : null;
    if (!seat || !host) return noRoom(c);
    const problem = versionProblem({ commit: host.build, time: host.built_at }, build);
    if (problem) return apiError(c, 409, "version_mismatch", problem);
    await c.env.DB.prepare("update room_seats set offer = ?2, answer = null, details_at = ?3, build = ?4, built_at = ?5 where farm_id = ?1").bind(c.get("farmId"), offer, now(), build.commit, build.time).run();
    return c.json({ room: await view(c, seat) } satisfies RoomResponse);
  });

  // BE-18: connected, or given up: both phones' details go at once.
  routes.delete("/offer", async (c) => {
    await c.env.DB.prepare("update room_seats set offer = null, answer = null, details_at = null where farm_id = ?").bind(c.get("farmId")).run();
    return c.body(null, 204);
  });

  routes.get("/answer", async (c) => {
    const row = await c.env.DB.prepare("select answer from room_seats where farm_id = ? and host = 0").bind(c.get("farmId")).first<RoomAnswerResponse>();
    return row ? c.json({ answer: row.answer } satisfies RoomAnswerResponse) : noRoom(c);
  });

  // For the host: who's in, and who's waiting to be answered.
  routes.get("/seats", async (c) => {
    const seat = await mine(c);
    if (!seat?.host) return noRoom(c);
    const { results } = await c.env.DB.prepare(
      `select r.id as seat, ch.user_name as userName, case when r.answer is null then r.offer end as offer, ${LOOKS}
         from room_seats r join characters ch on ch.farm_id = r.farm_id where r.code = ? and r.host = 0`,
    )
      .bind(seat.code)
      .all<{ seat: string; userName: string; offer: string | null } & LooksRow>();
    const people = results.map((r) => withLooks(r) as RoomPerson & { offer: string | null });
    return c.json({ seats: people.map((p) => p.seat), waiting: people.filter((p): p is RoomPerson & { offer: string } => p.offer !== null) } satisfies RoomSeatsResponse);
  });

  /** Runs one change to a friend's seat in the host's own room. */
  async function toSeat(c: Context<AuthEnv>, sql: string, id: unknown, ...more: (string | null)[]) {
    const seat = await mine(c);
    if (!seat) return noRoom(c);
    if (!seat.host) return apiError(c, 403, "not_host", "Only the host can do that.");
    await c.env.DB.prepare(sql).bind(seat.code, String(id), ...more).run();
    return c.body(null, 204);
  }
  routes.post("/answers", async (c) => {
    const input = await body(c);
    const answer = details(input.answer);
    return answer ? toSeat(c, "update room_seats set answer = ?3 where code = ?1 and id = ?2 and host = 0 and offer is not null", input.seat, answer) : bad(c);
  });
  routes.post("/kicks", async (c) => toSeat(c, "delete from room_seats where code = ?1 and id = ?2 and host = 0", (await body(c)).seat));

  return routes;
}
