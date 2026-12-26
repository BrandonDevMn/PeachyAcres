import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoomRefusal } from "../src/rooms/api";
import { COULDNT_CONNECT, Room, savedRoom } from "../src/rooms/room";
import { VILLAGERS } from "../src/rooms/villagers";
import { COUNT, type CountPlay, Network, ROOMS, Server, depsFor, person, seconds } from "./helpers/pretendPhones";

// Covers docs/design/rooms.md: whole rooms, on pretend phones.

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
const host = () => keep(Room.create(depsFor("Hana", server, network), person("Hana")));
async function join(name: string) {
  const joining = Room.join(depsFor(name, server, network), person(name), "abc234");
  joining.catch(() => {});
  await seconds(8);
  return keep(await joining);
}
async function together(first: string, second?: string) {
  const h = host();
  await h.showCode();
  const a = await join(first);
  const b = second ? await join(second) : a;
  await seconds(1);
  return [h, a, b] as const;
}
const names = (r: Room) => r.get().state.seats.map((s) => s.userName);
const play = (r: Room) => r.get().state.play as CountPlay;
const turn = (r: Room) => r.game?.turn(play(r));
/** Everything about the game that phones must agree on. */
const shared = (r: Room) => JSON.stringify(r.get().state);

describe("ROOM-11, ROOM-14: no server without friends", () => {
  it("a whole game with villagers makes no call at all", async () => {
    const h = host();
    h.addVillager("lola");
    h.pickGame("count");
    h.start();
    for (let i = 0; i < 3; i++) {
      expect(h.move({ n: 1 })).toBe(true);
      await seconds(6);
    }
    expect(h.get().state).toMatchObject({ stage: "room", play: null, last: { said: [1, 7, 1, 7, 1, 7] } });
    h.leave();
    expect(server.calls).toEqual([]);
  });
  it("with friends, nobody calls once everyone is in and the game is on", async () => {
    const [h, a, b] = await together("Ana", "Ben");
    h.pickGame("count");
    server.calls = [];
    h.start();
    await seconds(10 - 1);
    expect(server.calls).toEqual(["Hana shut"]); // the door closes once
    server.calls = [];
    for (const r of [h, a, b]) {
      expect(r.move({ n: 5 })).toBe(true);
      await seconds(3);
    }
    await seconds(60);
    expect(server.calls).toEqual([]);
    expect(shared(a)).toBe(shared(h));
    expect(shared(b)).toBe(shared(h));
  });
});

describe("ROOM-5 to ROOM-9: in a room", () => {
  it("ROOM-6: starts with 2, holds 8, and ROOM-7: each villager once", () => {
    const h = host();
    h.pickGame("count");
    expect(h.canStart()).toBe(false);
    h.addVillager("lola");
    h.addVillager("lola");
    expect(names(h)).toEqual(["Hana", "Lola Stakes"]);
    expect(h.canStart()).toBe(true);
    for (const v of VILLAGERS) h.addVillager(v);
    expect(h.get().state.seats).toHaveLength(ROOMS.maxPlayers);
  });
  it("ROOM-8: nobody takes a taken one, the host picks for villagers, and the rest is given out at Start", async () => {
    const [h, a] = await together("Ana");
    h.addVillager("gill");
    a.pickGame("count"); // only the host can
    expect(h.get().state.stage).toBe("room");
    h.pickGame("count");
    await seconds(1);
    a.pick("a");
    await seconds(1);
    h.pick("a");
    h.pick("a", "villager-gill");
    h.pick("nope");
    expect(h.get().state.picks).toEqual({ Ana: "a" });
    h.pick("b", "villager-gill");
    h.pick("c", "Ana"); // not the host's to pick
    h.start();
    await seconds(1);
    const { picks } = a.get().state;
    expect(picks).toMatchObject({ Ana: "a", "villager-gill": "b" });
    expect(new Set(Object.values(picks)).size).toBe(3);
  });
  it("ROOM-9: after a game everyone is back in the room and can play again", async () => {
    const [h, a] = await together("Ana");
    h.pickGame("count");
    h.start();
    await seconds(1);
    for (let i = 0; i < 6; i++) {
      (i % 2 ? a : h).move({ n: i });
      await seconds(3);
    }
    expect(a.get().state).toMatchObject({ stage: "room", last: { said: [0, 1, 2, 3, 4, 5] } });
    h.pickGame("count");
    h.start();
    await seconds(1);
    expect(a.get().state.stage).toBe("playing");
  });
  it("a turn that runs out is passed, and a friend's aim shows on every phone", async () => {
    const [h, a, b] = await together("Ana", "Ben");
    h.pickGame("count");
    h.start();
    h.show("mine");
    await seconds(1);
    expect(b.get().showing).toMatchObject({ show: "mine" });
    await seconds(10);
    expect(turn(h)).toBe("Ana");
    b.show("not my turn");
    a.show("aim");
    await seconds(0.1);
    expect([h.get().showing, b.get().showing]).toEqual([{ seat: "Ana", show: "aim" }, { seat: "Ana", show: "aim" }]);
    expect(b.move({ n: 1 })).toBe(false);
  });
  it("a move is shown once everywhere, on the mover's phone at once", async () => {
    const [h, a] = await together("Ana");
    h.pickGame("count");
    h.start();
    await seconds(1);
    h.move({ n: 1 });
    await seconds(3);
    expect(a.get().replay).toMatchObject({ seat: h.get().me, move: { n: 1 } });
    a.move({ n: 2 });
    const mine = a.get().replay;
    expect(mine).toMatchObject({ seat: "Ana", move: { n: 2 } });
    await seconds(1);
    expect(a.get().replay).toBe(mine);
    expect(h.get().replay).toMatchObject({ seat: "Ana", key: mine!.key });
  });
});

describe("ROOM-10: leaving and kicking", () => {
  it("the host leaving ends the game and closes the room for everyone", async () => {
    const [h, a] = await together("Ana");
    h.pickGame("count");
    h.start();
    await seconds(1);
    h.leave();
    await seconds(1);
    expect(h.get().over).toEqual({ why: null });
    expect(a.get().over).toEqual({ why: "The host closed the room." });
    expect(savedRoom("Hana")).toBeNull();
    expect(savedRoom("Ana")).toBeNull();
    expect(server.calls).toContain("Hana leave");
  });
  it("a friend leaving mid-game: the rest play on; with one left the game ends", async () => {
    const [h, a, b] = await together("Ana", "Ben");
    h.pickGame("count");
    h.start();
    await seconds(1);
    a.leave();
    await seconds(1);
    expect(b.get().state).toMatchObject({ stage: "playing" });
    expect(names(b)).toEqual(["Hana", "Ben"]);
    b.leave();
    await seconds(1);
    expect(h.get().state).toMatchObject({ stage: "room", play: null });
  });
  it("someone kicked is told, and can't come back", async () => {
    const [h, a] = await together("Ana");
    h.kick(h.get().me);
    h.kick("Ana");
    await seconds(1);
    expect(a.get().over).toEqual({ why: "The host took you out of the room." });
    expect(names(h)).toEqual(["Hana"]);
    await expect(join("Ana")).rejects.toThrow("You can't get into that room. It may be full.");
    h.addVillager("lola");
    h.kick("villager-lola");
    expect(names(h)).toEqual(["Hana"]);
  });
});

describe("ROOM-12, ROOM-13, ROOM-15, ROOM-16: getting in", () => {
  it("a refusal is said in the server's words, and a dead server too", async () => {
    server.refuse = new RoomRefusal("version_mismatch", "Your Peachy Acres is out of date.");
    await expect(join("Ana")).rejects.toThrow("Your Peachy Acres is out of date.");
    const h = host();
    await h.showCode();
    expect(h.get().problem).toBe("Your Peachy Acres is out of date.");
    server.refuse = new Error("no signal") as RoomRefusal;
    await expect(join("Ana")).rejects.toThrow("Couldn't reach Peachy Acres. Try again.");
  });
  it("the host's phone asks every few seconds, and stops by itself", async () => {
    const h = host();
    await h.showCode();
    expect(h.get()).toMatchObject({ code: "ABC234", open: true });
    await seconds(30);
    expect(server.calls.filter((c) => c === "Hana seats?")).toHaveLength(10);
    await seconds(ROOMS.inviteMinutes * 60);
    server.calls = [];
    await seconds(60);
    expect([h.get().open, server.calls]).toEqual([false, []]);
    await h.showCode();
    expect(server.calls[0]).toBe("Hana open");
  });
  it("phones that can't reach each other give up, and the seat is free again", async () => {
    const h = host();
    await h.showCode();
    network.blocked = true;
    const joining = Room.join(depsFor("Ana", server, network), person("Ana"), "abc234");
    const refused = expect(joining).rejects.toThrow(COULDNT_CONNECT);
    await seconds(ROOMS.connectSeconds + 5);
    await refused;
    expect(server.seats.has("Ana")).toBe(false);
    expect(names(h)).toEqual(["Hana"]);
  });
  it("BE-18: the details are given back as soon as they're used", async () => {
    await together("Ana");
    expect(server.calls).toContain("Ana forget");
    expect(server.seats.get("Ana")).toEqual({ offer: null, answer: null });
  });
});

describe("ROOM-17 to ROOM-20: losing each other", () => {
  it("ROOM-18: a silent friend is Reconnecting, and their turns pass quickly", async () => {
    const [h, , b] = await together("Ana", "Ben");
    h.pickGame("count");
    h.start();
    await seconds(1);
    network.dead.add("Ana");
    await seconds(ROOMS.lostSeconds + 3);
    expect(b.get().state.seats.find((s) => s.id === "Ana")!.away).toBe(true);
    if (turn(h) === h.get().me) h.move({ n: 1 });
    await seconds(2 + ROOMS.awaySeconds + 0.5);
    expect(turn(h)).toBe("Ben");
  });
  it("a friend whose app closed comes back to the same seat and the same game", async () => {
    const [h, a] = await together("Ana");
    h.pickGame("count");
    h.start();
    await seconds(1);
    a.pause(); // the app closes
    network.wires[0]![0].close();
    await seconds(5);
    expect(h.get().state.seats[1]!.away).toBe(true);
    expect(savedRoom("Ana")).not.toBeNull();
    const back = keep(Room.resume(depsFor("Ana", server, network), "Ana")!);
    expect(back.get().lost).toBe("trying");
    await seconds(12);
    expect(back.get().lost).toBeNull();
    expect(shared(back)).toBe(shared(h));
    expect(h.get().state.seats[1]!.away).toBe(false);
  });
  it("the host's app closing pauses the game, and everyone finds each other again", async () => {
    const [h, a] = await together("Ana");
    h.pickGame("count");
    h.start();
    await seconds(1);
    h.move({ n: 4 });
    await seconds(1);
    h.pause();
    network.wires[0]![1].close();
    await seconds(5);
    expect(a.get().lost).toBe("trying");
    const again = keep(Room.resume(depsFor("Hana", server, network), "Hana")!);
    for (let i = 0; i < 45 && a.get().lost; i++) await seconds(1);
    expect(a.get().lost).toBeNull();
    expect(play(again).said).toEqual([4]); // nobody's turn ran out meanwhile
    expect(shared(a)).toBe(shared(again));
  });
  it("a friend who can't find the host stops asking, and can try again", async () => {
    const [h, a] = await together("Ana");
    h.pause();
    network.wires[0]![1].close();
    await seconds(ROOMS.inviteMinutes * 60 + 60);
    expect(a.get()).toMatchObject({ lost: "stopped", problem: "Can't find the host's phone." });
    server.calls = [];
    await seconds(60);
    expect(server.calls).toEqual([]);
    server.hosted = null;
    server.seats.clear();
    a.tryAgain();
    await seconds(1);
    expect(a.get().over).toEqual({ why: "The room closed." });
  });
  it("a sleeping phone that wakes is heard again without the server", async () => {
    const [h, a] = await together("Ana");
    network.dead.add("Ana");
    await seconds(ROOMS.lostSeconds + 4);
    expect(h.get().state.seats[1]!.away).toBe(true);
    network.dead.clear();
    await seconds(3);
    expect(h.get().state.seats[1]!.away).toBe(false);
    await seconds(20);
    expect(a.get().lost).toBeNull();
    expect(shared(a)).toBe(shared(h));
  });
  it("ROOM-20: on another version the room stays and the game starts over", async () => {
    const h = host();
    h.addVillager("lola");
    h.pickGame("count");
    h.start();
    h.move({ n: 9 });
    await seconds(1);
    h.pause();
    const key = Object.keys(localStorage).find((k) => k.startsWith("peachy-room"))!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), commit: "older" }));
    const again = keep(Room.resume(depsFor("Hana", server, network), "Hana")!);
    expect(play(again).said).toEqual([]);
    expect(names(again)).toEqual(["Hana", "Lola Stakes"]);
  });
  it("ROOM-19: a room past its hours isn't there any more", async () => {
    await together("Ana");
    vi.setSystemTime(Date.now() + ROOMS.roomHours * 3_600_000 + 1);
    expect(savedRoom("Ana")).toBeNull();
    expect(Room.resume(depsFor("Ana", server, network), "Ana")).toBeNull();
  });
});

describe("ROOM-6, ROOM-24, ROOM-25: more people than play", () => {
  /** Count, but only for two, or for four. */
  const pairs = { ...COUNT, id: "pairs", players: [2, 4], offers: (n: number) => COUNT.picks.options.slice(0, n) };
  const long = { ...pairs, id: "long", awaySeconds: 30 };
  const deps = (name: string) => ({ ...depsFor(name, server, network), games: { count: COUNT, pairs, long } });
  const withThree = async () => {
    const h = keep(Room.create(deps("Hana"), person("Hana")));
    await h.showCode();
    const joining = Room.join(deps("Ana"), person("Ana"), "abc234");
    await seconds(8);
    const a = keep(await joining);
    h.addVillager("lola");
    h.pickGame("pairs");
    await seconds(1);
    return [h, a] as const;
  };
  const playing = (r: Room) => r.get().state.playing;

  it("the host and whoever came first are chosen, and the host can swap them", async () => {
    const [h, a] = await withThree();
    const me = h.get().me;
    expect(playing(a)).toEqual([me, "Ana"]);
    h.setPlaying("villager-lola", true); // no room
    expect(playing(h)).toEqual([me, "Ana"]);
    a.pick("a");
    await seconds(1);
    h.setPlaying("Ana", false);
    expect([h.canStart(), h.get().state.picks]).toEqual([false, {}]);
    h.setPlaying("villager-lola", true);
    expect(h.canStart()).toBe(true);
    a.setPlaying("Ana", true); // only the host can
    a.pick("a"); // whoever watches picks nothing
    await seconds(1);
    expect(h.get().state).toMatchObject({ playing: [me, "villager-lola"], picks: {} });
  });
  it("with four, the host says two or four, and picks no longer on offer go", async () => {
    const [h] = await withThree();
    expect(h.get().state.size).toBe(2);
    h.addVillager("gill");
    expect(playing(h)).toHaveLength(2); // still two, until the host says four
    h.setSize(4);
    expect(playing(h)).toHaveLength(4);
    h.pick("d", "villager-gill");
    h.pick("a");
    h.setSize(2);
    expect(h.get().state.picks).toEqual({ [h.get().me]: "a" });
    h.setSize(3);
    expect(h.get().state.size).toBe(2);
  });
  it("whoever watches sees every move, can't make one, and may leave without ending it", async () => {
    const [h, a] = await withThree();
    h.setPlaying("Ana", false);
    h.setPlaying("villager-lola", true);
    h.start();
    await seconds(1);
    expect((play(h)).order).toEqual([h.get().me, "villager-lola"]);
    expect(a.move({ n: 5 })).toBe(false);
    h.move({ n: 1 });
    await seconds(1);
    expect(a.get().replay).toMatchObject({ move: { n: 1 } });
    a.leave();
    await seconds(1);
    expect(h.get().state.stage).toBe("playing");
    expect(names(h)).toEqual(["Hana", "Lola Stakes"]);
  });
  it("a game for any number takes everyone, whenever they come", async () => {
    const h = host();
    h.addVillager("lola");
    h.pickGame("count");
    h.addVillager("gill");
    expect(playing(h)).toHaveLength(3);
    h.kick("villager-lola");
    expect(playing(h)).toEqual([h.get().me, "villager-gill"]);
  });
  it("someone leaving while players are chosen makes way for whoever watches", async () => {
    const [h, a] = await withThree();
    a.leave();
    await seconds(1);
    expect(playing(h)).toEqual([h.get().me, "villager-lola"]);
  });
  it("ROOM-18: a game may give someone who's gone longer", async () => {
    const [h] = await withThree();
    h.pickGame("long");
    h.start();
    h.move({ n: 1 });
    network.dead.add("Ana");
    await seconds(20);
    expect(turn(h)).toBe("Ana");
    await seconds(15);
    expect(turn(h)).not.toBe("Ana");
  });
  it("a room kept from before games had watchers goes on with everyone playing", async () => {
    const h = host();
    h.addVillager("lola");
    h.pickGame("count");
    h.start();
    h.pause();
    const key = Object.keys(localStorage).find((k) => k.startsWith("peachy-room"))!;
    const kept = JSON.parse(localStorage.getItem(key)!) as { state: Record<string, unknown> };
    delete kept.state.playing;
    delete kept.state.size;
    localStorage.setItem(key, JSON.stringify(kept));
    const again = keep(Room.resume(depsFor("Hana", server, network), "Hana")!);
    expect(playing(again)).toEqual([again.get().me, "villager-lola"]);
  });
});
