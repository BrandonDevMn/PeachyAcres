import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { At, TogetherGame } from "../src/rooms/game";
import { Room, savedRoom } from "../src/rooms/room";
import { COUNT, Network, ROOMS, Server, depsFor, person, seconds } from "./helpers/pretendPhones";

// Covers docs/design/rooms.md ROOM-28 to ROOM-32: a game where everyone plays at once, on pretend phones.

interface Dash {
  order: string[];
  done: Record<string, number>;
  over: boolean;
}
/** Everyone says one number, whenever they like. */
const DASH: TogetherGame<Dash> = {
  id: "dash", name: "Dash", about: "", icon: "", players: COUNT.players, picks: COUNT.picks,
  start: (seats) => ({ order: [...seats], done: {}, over: false }),
  leave: (p, seat) => ({ ...p, order: p.order.filter((s) => s !== seat) }),
  together: {
    sends: 10,
    isAt: (at): at is At => Array.isArray(at) && at.length === 1,
    report: (p, seat, word) => (typeof word === "number" && p.done[seat] === undefined ? { ...p, done: { ...p.done, [seat]: word } } : null),
    tick: (p, _now, _heard, villagers) => (p.order.every((s) => villagers.has(s) || p.done[s] !== undefined) && !p.over ? { ...p, over: true } : p),
    over: (p) => p.over,
  },
};
/** The same, that goes on until the host says so, and friends can come into (ROOM-30). */
const OPEN: TogetherGame<Dash> = {
  ...DASH, id: "open", name: "Open",
  together: { ...DASH.together, dropIn: true, report: (p, seat, word) => (word === "end" && seat === p.order[0] ? { ...p, over: true } : null), tick: (p) => p },
};

let server: Server;
let network: Network;
const open: Room[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server = new Server();
  network = new Network();
});
afterEach(() => {
  for (const r of open.splice(0)) r.pause();
  vi.useRealTimers();
});
const keep = (r: Room) => (open.push(r), r);
const deps = (name: string) => ({ ...depsFor(name, server, network), games: { count: COUNT, dash: DASH, open: OPEN } });
async function together(...friends: string[]) {
  const h = keep(Room.create(deps("Hana"), person("Hana")));
  await h.showCode();
  const all = [h];
  for (const name of friends) {
    const joining = Room.join(deps(name), person(name), "abc234");
    await seconds(8);
    all.push(keep(await joining));
  }
  await seconds(1);
  h.pickGame("dash");
  h.start();
  await seconds(0.05);
  return all;
}
const me = (r: Room) => r.get().me;
const at = (r: Room, of: Room | string) => r.heardAt.get(typeof of === "string" ? of : me(of))?.at;
const last = (r: Room) => r.get().state.last as Dash | null;

describe("ROOM-28: everyone at once", () => {
  it("each phone says where its player is, and the host's passes it on, with no turn and no clock", async () => {
    const [h, a, b] = (await together("Ana", "Ben")) as [Room, Room, Room];
    expect(h.get().clock).toBeNull();
    server.calls = [];
    h.here({ [me(h)]: [1] });
    a.here({ [me(a)]: [2] });
    b.here({ [me(b)]: [3] });
    await seconds(0.5);
    for (const r of [h, a, b]) expect([at(r, h), at(r, a), at(r, b)]).toEqual([[1], [2], [3]]);
    a.here({ [me(a)]: [20] });
    await seconds(0.3);
    expect(at(b, a)).toEqual([20]);
    // Ten a second from each friend, and ten to each: no more.
    network.quicks = 0;
    await seconds(1);
    expect(network.quicks).toBeLessThanOrEqual(42);
    expect(server.calls).toEqual([]);
    expect(h.move({ n: 1 })).toBe(false); // nobody has turns
  });
  it("words that get lost aren't missed: the next is newer, and what counts always arrives", async () => {
    network.lossy = 60;
    const [h, a, b] = (await together("Ana", "Ben")) as [Room, Room, Room];
    for (let n = 1; n <= 30; n++) {
      a.here({ [me(a)]: [n] });
      await seconds(0.1);
    }
    expect(at(b, a)![0]).toBeGreaterThan(20);
    a.report(7);
    await seconds(0.1);
    b.report(8);
    h.report(9);
    a.report(1); // said already
    await seconds(0.1);
    for (const r of [h, a, b]) {
      expect(r.get().state.stage).toBe("room");
      expect(last(r)!.done).toEqual({ [me(h)]: 9, [me(a)]: 7, [me(b)]: 8 });
    }
    expect(JSON.stringify(a.get().state)).toBe(JSON.stringify(h.get().state));
  });
  it("only the host's phone speaks for villagers, and nobody for anyone else", async () => {
    const [h, a] = (await together("Ana")) as [Room, Room];
    a.report(5, me(h));
    await seconds(0.1);
    expect(h.get().state.play).toMatchObject({ done: { [me(a)]: 5 } });
    h.report(1, me(a));
    expect((h.get().state.play as Dash).done[me(a)]).toBe(5);
    network.wires[0]![0].send(JSON.stringify({ t: "at", game: h.get().state.games, at: "nonsense" }));
    network.wires[0]![0].send(JSON.stringify({ t: "at", game: 99, at: [4] }));
    await seconds(0.1);
    expect(at(h, a)).toBeUndefined();
  });
  it("with villagers: they're where the host's phone says, and the game ends with the people", async () => {
    const h = keep(Room.create(deps("Hana"), person("Hana")));
    h.addVillager("lola");
    h.pickGame("dash");
    h.start();
    h.here({ [me(h)]: [1], "villager-lola": [2] });
    h.report(3, "villager-lola");
    expect(h.get().state.stage).toBe("playing");
    h.report(4);
    expect(last(h)!.done).toEqual({ [me(h)]: 4, "villager-lola": 3 });
    // The next one starts with nobody anywhere.
    h.pickGame("dash");
    h.start();
    expect(h.heardAt.size).toBe(0);
    expect(h.get().state.games).toBe(2);
    h.report(1);
    h.here({ [me(h)]: [9] }); // over: nobody listens
    expect(h.heardAt.size).toBe(0);
  });
  it("a game with turns after one without has its turns", async () => {
    const [h, a] = (await together("Ana")) as [Room, Room];
    h.report(1);
    a.report(1);
    await seconds(0.1);
    h.pickGame("count");
    h.start();
    await seconds(0.1);
    expect(h.get().clock).not.toBeNull();
    expect(h.move({ n: 1 })).toBe(true);
    await seconds(0.1);
    expect(a.get().state.play).toMatchObject({ said: [1] });
    a.report(3);
    await seconds(0.1);
    expect(h.get().state.play).toMatchObject({ said: [1] });
  });
});

describe("ROOM-29: losing each other", () => {
  it("nobody waits for a friend who's gone, who comes back to where they were and the same clock", async () => {
    const [h, a, b] = (await together("Ana", "Ben")) as [Room, Room, Room];
    a.here({ [me(a)]: [42] });
    const { since } = a;
    await seconds(1.2);
    a.pause(); // the game was closed
    h.here({ [me(h)]: [5] });
    await seconds(ROOMS.lostSeconds + 3);
    expect(h.get().state.seats.find((s) => s.id === me(a))!.away).toBe(true);
    b.here({ [me(b)]: [6] });
    await seconds(0.3);
    expect(at(h, b)).toEqual([6]); // the others play on
    expect(at(h, a)).toEqual([42]);
    expect(savedRoom("Ana")!.heard!.length).toBeGreaterThan(0);
    const again = keep(Room.resume(deps("Ana"), "Ana")!);
    await seconds(10);
    expect(again.since).toBe(since);
    expect(at(again, again)).toEqual([42]);
    expect(at(again, b)).toEqual([6]);
    again.report(3);
    await seconds(0.1);
    expect((h.get().state.play as Dash).done[me(a)]).toBe(3);
  });
  it("while the host's phone is gone the others are still in it, and a finish said again later counts", async () => {
    const [h, a] = (await together("Ana")) as [Room, Room];
    h.here({ [me(h)]: [1] });
    await seconds(1.2);
    h.pause();
    await seconds(ROOMS.lostSeconds + 3);
    expect(a.get()).toMatchObject({ lost: "trying", state: { stage: "playing" } });
    a.here({ [me(a)]: [50] });
    a.report(7); // nobody hears
    const back = keep(Room.resume(deps("Hana"), "Hana")!);
    await seconds(40);
    expect(a.get().lost).toBeNull();
    expect(back.get().state.play).toMatchObject({ done: {} });
    a.report(7);
    await seconds(0.1);
    back.report(8);
    await seconds(0.1);
    expect(last(a)!.done).toEqual({ [me(a)]: 7, [me(back)]: 8 });
  });
  it("someone who leaves is out of it, and with one left it ends", async () => {
    const [h, a, b] = (await together("Ana", "Ben")) as [Room, Room, Room];
    h.report(1);
    a.report(2);
    b.leave(); // the last one everybody waited for
    await seconds(0.1);
    expect(last(h)!.order).toEqual([me(h), me(a)]);
    h.pickGame("dash");
    h.start();
    await seconds(0.1);
    a.leave();
    await seconds(0.1);
    expect(h.get().state).toMatchObject({ stage: "room", play: null });
  });
});

describe("ROOM-30 to ROOM-32: a game friends can drop into", () => {
  async function going(...villagers: ("lola" | "gill" | "rocky" | "marnie" | "daisy" | "taylor" | "paige")[]) {
    const h = keep(Room.create(deps("Hana"), person("Hana")));
    await h.showCode();
    for (const v of villagers) h.addVillager(v);
    h.pickGame("open");
    h.pick("a");
    h.start();
    return h;
  }
  async function drops(name: string) {
    const joining = Room.join(deps(name), person(name), "abc234");
    await seconds(8);
    const r = keep(await joining);
    await seconds(1);
    return r;
  }
  it("ROOM-8, ROOM-15, ROOM-30: the code still works after Start; who comes picks what's left, once, and plays", async () => {
    const h = await going("lola");
    expect(h.get().open).toBe(true);
    const a = await drops("Ana");
    expect(a.get().state).toMatchObject({ stage: "playing", game: "open" });
    expect(a.get().state.playing).toContain(me(a));
    expect(a.get().state.picks[me(a)]).toBeUndefined();
    a.pick("a"); // the host's
    await seconds(0.1);
    expect(a.get().state.picks[me(a)]).toBeUndefined();
    a.pick("h");
    await seconds(0.1);
    a.pick("g");
    await seconds(0.1);
    expect(h.get().state.picks[me(a)]).toBe("h");
    a.here({ [me(a)]: [5] });
    await seconds(0.3);
    expect(at(h, a)).toEqual([5]);
  });
  it("ROOM-13, ROOM-30: in a full room the villager who came last makes room", async () => {
    const h = await going("lola", "gill", "rocky", "marnie", "daisy", "taylor", "paige");
    const a = await drops("Ana");
    const seats = h.get().state.seats.map((s) => s.id);
    expect(seats).toHaveLength(ROOMS.maxPlayers);
    expect(seats).not.toContain("villager-paige");
    expect(seats).toContain("villager-taylor");
    expect(h.get().state.playing).toEqual(expect.arrayContaining([me(a)]));
    expect(h.get().state.playing).toHaveLength(8);
  });
  it("ROOM-30: it goes on with one player left, and a game nobody can drop into still turns people away", async () => {
    const h = await going("lola");
    h.kick("villager-lola");
    expect(h.get().state.stage).toBe("playing");
    h.report("end");
    h.addVillager("lola");
    h.pickGame("dash");
    h.start();
    expect(h.get().open).toBe(false);
    expect(server.open).toBe(false);
  });
  it("ROOM-31: the host ends it for everyone, back to the room; a friend can stop waiting for a host who's gone", async () => {
    const h = await going("lola");
    const a = await drops("Ana");
    a.report("end");
    await seconds(0.1);
    expect(h.get().state.stage).toBe("playing");
    h.giveUp({}); // only for friends
    expect(h.get().state.stage).toBe("playing");
    a.giveUp({ order: [], done: {}, over: true });
    expect(a.get().state).toMatchObject({ stage: "room", play: null, last: { over: true } });
    h.report("end");
    await seconds(0.1);
    for (const r of [h, a]) expect(r.get().state).toMatchObject({ stage: "room", play: null });
    expect(h.get().over).toBeNull();
  });
  it("ROOM-32: a game's own words arrive in order, from the host to everyone or to one, and from a friend to the host", async () => {
    const h = await going("lola");
    const [a, b] = [await drops("Ana"), await drops("Ben")];
    const said: Record<string, unknown[]> = { h: [], a: [], b: [] };
    const stops = [h.onWord((w, from) => said.h!.push([w, from])), a.onWord((w) => said.a!.push(w)), b.onWord((w) => said.b!.push(w))];
    h.word(1);
    h.word(2, me(b));
    h.word(3);
    a.word("hi");
    await seconds(0.1);
    expect(said).toEqual({ h: [["hi", me(a)]], a: [1, 3], b: [1, 2, 3] });
    stops[1]!();
    h.word(4);
    await seconds(0.1);
    expect(said.a).toEqual([1, 3]);
  });
});
