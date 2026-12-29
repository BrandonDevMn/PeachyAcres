import { balance } from "@shared/balance";
import type { Looks, RoomSeatsResponse } from "@shared/types";
import { readPhone, writePhone } from "../phoneStore";
import { type RoomApi, RoomRefusal, thisBuild } from "./api";
import type { At, GameBase, Heard, LiveGame, PickOption, TogetherGame } from "./game";
import type { Connector, Link } from "./link";
import { type VillagerId, villagerLooks, villagerName } from "./villagers";

// A room, docs/design/rooms.md: seats, a game and its turns, shared by phones that talk to each other. The host's phone decides everything
// and tells the others; theirs ask. It knows no game's rules (ROOM-22), only what LiveGame says.

const B = balance.rooms;
const SECOND = 1000;
/** Each phone says it's there this often. */
export const PING_MS = 2 * SECOND;
/** What a slow connection is allowed on top of a turn before the host's phone passes it. */
const LATE_MS = 1.5 * SECOND;
/** Between two tries to get back to a host who isn't there. */
const RETRY_MS = 15 * SECOND;

export interface Person extends Looks {
  userName: string;
}
export interface Seat extends Person {
  id: string;
  villager: VillagerId | null;
  /** ROOM-17: "Reconnecting". */
  away: boolean;
}
/** What every phone in the room knows. */
export interface RoomState {
  host: string;
  seats: Seat[];
  game: string | null;
  stage: "room" | "picking" | "playing";
  picks: Record<string, string>;
  /** ROOM-24: who plays, in the order they were chosen; the rest watch. */
  playing: string[];
  /** ROOM-24: how many are to play. 0 until a game is picked. */
  size: number;
  play: unknown;
  /** The game that just ended, for its last screen. */
  last: unknown;
  /** Counts every move and passed turn, so a phone never shows one twice. */
  moves: number;
  /** Counts the games, so nobody mistakes where a player was in the last one for where they are. */
  games?: number;
}
/** A move to show, from the play it was made in. */
export interface Replay {
  key: number;
  seat: string;
  move: unknown;
  before: unknown;
}
export interface RoomView {
  state: RoomState;
  me: string;
  hosting: boolean;
  code: string | null;
  /** ROOM-15: friends can get in now. */
  open: boolean;
  /** This phone can't hear the host. `trying`: it's at it. */
  lost: null | "trying" | "stopped";
  /** What the player whose turn it is shows of it, such as their aim. */
  showing: { seat: string; show: unknown } | null;
  replay: Replay | null;
  /** When the turn's clock starts and ends, by this phone's clock. */
  clock: { from: number; until: number } | null;
  /** In words for the player: why something didn't work. */
  problem: string | null;
  /** ROOM-3: the server has this farmer in another room, joined on another phone. */
  elsewhere: boolean;
  /** The room is over for this player, and why; null when they left themselves. */
  over: { why: string | null } | null;
}

interface Saved {
  state: RoomState;
  me: string;
  hosting: boolean;
  code: string | null;
  commit: string;
  until: number | null;
  /** ROOM-29: in a game without turns, where everyone was, and when it began for this phone. */
  heard?: [string, Heard][];
  since?: number;
}
type ToFriend = { t: "state"; state: RoomState; seconds: number } | { t: "move"; seat: string; move: unknown; state: RoomState; seconds: number } | { t: "show"; seat: string; show: unknown } | { t: "at"; game: number; at: Record<string, At> } | { t: "word"; game: number; word: unknown } | { t: "kicked" } | { t: "closed" } | { t: "ping" };
type ToHost = { t: "hi" } | { t: "pick"; pick: string } | { t: "move"; move: unknown } | { t: "show"; show: unknown } | { t: "at"; game: number; at: At } | { t: "report"; game: number; word: unknown } | { t: "word"; game: number; word: unknown } | { t: "bye" } | { t: "ping" };

export type AnyGame = LiveGame<any, any, any> | TogetherGame<any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- each game knows its own play

export interface RoomDeps {
  api: RoomApi;
  connector: Connector;
  games: Readonly<Record<string, AnyGame>>;
  random: () => number;
}

const savedKey = (farmer: string) => `peachy-room:${farmer.toLowerCase()}`;
/** The room this farmer was in when the game last closed, if it can still be there (ROOM-19). */
export function savedRoom(farmer: string): Saved | null {
  const saved = readPhone<Saved>(savedKey(farmer));
  return saved && (saved.until === null || saved.until > Date.now()) ? saved : null;
}
export const COULDNT_CONNECT = "Couldn't connect. Try the same Wi-Fi.";
const NO_SERVER = "Couldn't reach Peachy Acres. Try again.";
const inWords = (e: unknown) => (e instanceof RoomRefusal ? e.message : NO_SERVER);
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** A game for any number: everyone in the room plays, and there's nothing to choose. */
export const forEveryone = (game: AnyGame): boolean => game.players.length > 2;
/** ROOM-24: how many can play this with so many in the room: as many as fit, or `wanted` when that does. */
function sizeFor(game: AnyGame, seats: number, wanted: number): number {
  const fits = game.players.filter((n) => n <= seats);
  return fits.includes(wanted) && !forEveryone(game) ? wanted : (fits.at(-1) ?? game.players[0]!);
}
/** What this many players can pick from. */
export const offersOf = (game: GameBase<unknown>, players: number): readonly PickOption[] => game.offers?.(players) ?? game.picks.options;
/** Drops picks of anyone who doesn't play now, and of what isn't on offer. */
function tidyPicks(game: AnyGame, state: RoomState): RoomState {
  const offered = offersOf(game, state.size).map((o) => o.id);
  return { ...state, picks: Object.fromEntries(Object.entries(state.picks).filter(([seat, o]) => state.playing.includes(seat) && offered.includes(o))) };
}
/** ROOM-24: the players when who's in the room, the game or its size changed: those chosen stay, and whoever came first fills up. */
function choosePlayers(game: AnyGame | null, state: RoomState, wanted = state.size): RoomState {
  if (!game) return { ...state, playing: [], size: 0 };
  const size = sizeFor(game, state.seats.length, wanted);
  const stay = state.playing.filter((id) => state.seats.some((s) => s.id === id)).slice(0, size);
  const more = state.seats.map((s) => s.id).filter((id) => !stay.includes(id));
  return tidyPicks(game, { ...state, size, playing: [...stay, ...more.slice(0, size - stay.length)] });
}

/** `promise`, or null after `ms`. */
async function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer = 0;
  try {
    return await Promise.race([promise, new Promise<null>((r) => (timer = window.setTimeout(() => r(null), ms)))]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** ROOM-16: offers, waits for the host's answer, and connects. Throws a RoomRefusal, or answers null when it can't. */
async function reach({ api, connector }: RoomDeps, tell: (offer: string) => Promise<{ code: string; seat: string }>, stop: () => boolean): Promise<{ code: string; seat: string; link: Link } | null> {
  const offered = await connector.offer();
  let told = false;
  try {
    const at = await tell(offered.offer);
    told = true;
    const until = Date.now() + B.connectSeconds * SECOND;
    while (Date.now() < until && !stop()) {
      await wait(B.pollSeconds * SECOND);
      const answer = await api.answer();
      if (answer === null) continue;
      const link = await within(offered.finish(answer), Math.max(SECOND, until - Date.now()));
      if (link) return { ...at, link };
      break;
    }
    offered.cancel();
    return null;
  } catch (e) {
    offered.cancel();
    throw e;
  } finally {
    // BE-18: connected or not, the details aren't needed any more.
    if (told) void api.forgetOffer().catch(() => {});
  }
}

export class Room {
  private view: RoomView;
  private readonly listeners = new Set<() => void>();
  /** The host's: every friend's phone, by seat. A friend's: only the host's phone, by the host's seat. */
  private readonly links = new Map<string, Link>();
  private readonly heard = new Map<string, number>();
  private readonly kicked = new Set<string>();
  private readonly answering = new Set<string>();
  private ticker = 0;
  private turnTimer = 0;
  private showTimers: number[] = [];
  private pollTimer = 0;
  private lastTick = Date.now();
  private openUntil = 0;
  private lookUntil = 0;
  /** Bumped to call off whatever is trying to find the host. */
  private attempt = 0;
  private trying = false;
  private until: number | null = null;
  /** ROOM-28: where everyone is, for the screen to read once a frame. Not in the view: the page would be drawn again for each. */
  private readonly places = new Map<string, Heard>();
  private sinceStart = 0;
  private paceTimer = 0;
  private beats = 0;
  /** The host's phone was gone itself: until then, friends get time to find it again. */
  private graceUntil = 0;
  /** ROOM-32: the game's screen, for words between phones that only it understands. */
  private listener: ((word: unknown, from: string) => void) | null = null;

  private constructor(
    private readonly deps: RoomDeps,
    private readonly farmer: string,
    start: Pick<RoomView, "state" | "me" | "hosting" | "code">,
  ) {
    this.view = { ...start, open: false, lost: null, showing: null, replay: null, clock: null, problem: null, elsewhere: false, over: null };
    this.ticker = window.setInterval(() => this.tick(), PING_MS);
  }

  /** ROOM-11: a new room, only on this phone. */
  static create(deps: RoomDeps, me: Person): Room {
    const id = crypto.randomUUID();
    const state: RoomState = { host: id, seats: [{ ...me, id, villager: null, away: false }], game: null, stage: "room", picks: {}, playing: [], size: 0, play: null, last: null, moves: 0 };
    const room = new Room(deps, me.userName, { state, me: id, hosting: true, code: null });
    room.save();
    return room;
  }

  /** ROOM-12 to ROOM-16. Throws an Error with words for the player. */
  static async join(deps: RoomDeps, me: Person, code: string): Promise<Room> {
    let reached;
    try {
      reached = await reach(deps, async (offer) => { const r = await deps.api.join(code, offer); return { code: r.code, seat: r.seat }; }, () => false);
    } catch (e) {
      if (!(e instanceof RoomRefusal && e.code === "already_in_room")) void deps.api.leave().catch(() => {});
      // The host's phone turned them away: full of villagers, or kicked.
      throw e instanceof RoomRefusal && e.message === "That room is closed." ? new Error("You can't get into that room. It may be full.") : e instanceof RoomRefusal ? e : new Error(NO_SERVER);
    }
    if (!reached) {
      void deps.api.leave().catch(() => {});
      throw new Error(COULDNT_CONNECT);
    }
    const blank: RoomState = { host: "", seats: [{ ...me, id: reached.seat, villager: null, away: false }], game: null, stage: "room", picks: {}, playing: [], size: 0, play: null, last: null, moves: 0 };
    const room = new Room(deps, me.userName, { state: blank, me: reached.seat, hosting: false, code: reached.code });
    room.until = Date.now() + B.roomHours * 3600 * SECOND;
    room.hearHost(reached.link);
    room.save();
    return room;
  }

  /** ROOM-17: back into the room this phone was in. */
  static resume(deps: RoomDeps, farmer: string): Room | null {
    const saved = savedRoom(farmer);
    if (!saved) return null;
    const { me, hosting, code } = saved;
    // A room kept from before games had watchers: everyone in it played.
    const all = saved.state.game ? saved.state.seats.map((s) => s.id) : [];
    const state: RoomState = { ...saved.state, playing: saved.state.playing ?? all, size: saved.state.size ?? all.length };
    const room = new Room(deps, farmer, { state, me, hosting, code });
    room.until = saved.until;
    for (const [seat, h] of saved.heard ?? []) room.places.set(seat, h);
    room.sinceStart = saved.since ?? Date.now();
    if (hosting) room.takeUp(saved.commit !== thisBuild().commit);
    else void room.goBack();
    return room;
  }

  // What screens use.

  readonly get = (): RoomView => this.view;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  get game(): AnyGame | null {
    return this.view.state.game ? (this.deps.games[this.view.state.game] ?? null) : null;
  }
  /** The game, when it has turns; when it has none, `free` has it. */
  private get turns() {
    const { game } = this;
    return game && !game.together ? game : null;
  }
  private get free() {
    const { game } = this;
    return game?.together ? game : null;
  }

  /** ROOM-11, ROOM-15: gets a code the first time, and lets friends in for a while. */
  async showCode(): Promise<void> {
    if (!this.view.hosting) return;
    this.set({ problem: null, elsewhere: false });
    try {
      const { code } = this.view.code ? await this.deps.api.letIn(true) : await this.deps.api.create();
      if (this.view.over) return void this.deps.api.leave().catch(() => {});
      this.until ??= Date.now() + B.roomHours * 3600 * SECOND;
      this.openUntil = Date.now() + B.inviteMinutes * 60 * SECOND;
      this.set({ code, open: true });
      this.save();
      this.look();
    } catch (e) {
      this.set({ problem: inWords(e), elsewhere: e instanceof RoomRefusal && e.code === "already_in_room" });
    }
  }

  /** ROOM-3: out of the room this farmer is in on another phone, and on with this one. */
  async leaveOther(): Promise<void> {
    await this.deps.api.leave().catch(() => {});
    await this.showCode();
  }

  addVillager(who: VillagerId): void {
    const { state, hosting } = this.view;
    if (!hosting || state.stage === "playing" || state.seats.length >= B.maxPlayers || state.seats.some((s) => s.villager === who)) return;
    this.tell(choosePlayers(state.stage === "picking" ? this.game : null, { ...state, seats: [...state.seats, { id: `villager-${who}`, villager: who, userName: villagerName(who), ...villagerLooks(who), away: false }] }));
  }

  /** ROOM-5: anyone but the host, villagers too. */
  kick(seat: string): void {
    const { state, hosting, me, code } = this.view;
    const who = state.seats.find((s) => s.id === seat);
    if (!hosting || seat === me || !who) return;
    if (!who.villager) {
      this.kicked.add(seat);
      this.say(seat, { t: "kicked" });
      if (code) void this.deps.api.kick(seat).catch(() => {});
    }
    this.gone(seat);
  }

  /** ROOM-8: the host picks a game, and everyone picks theirs; null goes back to the list. */
  pickGame(id: string | null): void {
    const { state, hosting } = this.view;
    if (!hosting || state.stage === "playing" || (id !== null && !this.deps.games[id])) return;
    this.tell(choosePlayers(id ? this.deps.games[id]! : null, { ...state, game: id, stage: id ? "picking" : "room", picks: {}, playing: [], size: 0, last: null }, 0));
  }

  /** ROOM-24: how many play, such as 1 v 1 or 2 v 2. */
  setSize(size: number): void {
    const { state, hosting } = this.view;
    if (hosting && state.stage === "picking" && this.game?.players.includes(size)) this.tell(choosePlayers(this.game, state, size));
  }

  /** ROOM-24: the host takes a player out, or puts someone who watches in the free place. */
  setPlaying(seat: string, plays: boolean): void {
    const { state, hosting } = this.view;
    if (!hosting || state.stage !== "picking" || !this.game || !state.seats.some((s) => s.id === seat)) return;
    if (plays === state.playing.includes(seat) || (plays && state.playing.length >= state.size)) return;
    this.tell(tidyPicks(this.game, { ...state, playing: plays ? [...state.playing, seat] : state.playing.filter((id) => id !== seat) }));
  }

  /** ROOM-8: your own, or a villager's when you host. */
  pick(option: string, seat: string = this.view.me): void {
    const { hosting, me, state } = this.view;
    if (!hosting) {
      if (seat === me) this.ask({ t: "pick", pick: option });
      return;
    }
    if (seat === me || state.seats.find((s) => s.id === seat)?.villager) this.picked(seat, option);
  }

  canStart = (): boolean => this.view.hosting && this.view.state.stage === "picking" && !!this.game?.players.includes(this.view.state.playing.length) && this.view.state.playing.length === this.view.state.size;

  /** ROOM-6, ROOM-8. */
  start(): void {
    const { state, code } = this.view;
    const game = this.game;
    if (!this.canStart() || !game) return;
    const picks = { ...state.picks };
    const left = offersOf(game, state.size).map((o) => o.id).filter((id) => !Object.values(picks).includes(id));
    for (const id of state.playing) picks[id] ??= left.splice(Math.floor(this.deps.random() * left.length), 1)[0]!;
    if (!game.together?.dropIn) {
      this.openUntil = 0;
      if (code && this.view.open) void this.deps.api.letIn(false).catch(() => {});
      this.set({ open: false });
      this.look(); // nobody else is coming: it stops asking
    }
    this.set({ showing: null, replay: null });
    this.tell({ ...state, picks, stage: "playing", last: null, play: this.begin(game, state.playing, picks), moves: state.moves + 1, games: (state.games ?? 0) + 1 });
    this.runTurn(0);
  }

  /** A new game, in the order people sit in the room. */
  private begin(game: AnyGame, playing: readonly string[], picks: Record<string, string>): unknown {
    const play = game.start(this.view.state.seats.map((s) => s.id).filter((id) => playing.includes(id)), picks, this.deps.random);
    return (!game.together && game.deal?.(play, this.deps.random)) || play;
  }

  /** What the player is doing with their turn, for the others to see. */
  show(show: unknown): void {
    if (this.view.hosting) this.all({ t: "show", seat: this.view.me, show });
    else this.ask({ t: "show", show });
  }

  /** The player's own move. It's shown here at once; the host's phone has the last word. */
  move(move: unknown): boolean {
    const { state, me, hosting } = this.view;
    const game = this.turns;
    if (state.stage !== "playing" || !game || game.turn(state.play) !== me) return false;
    if (hosting) return this.moved(me, move);
    // ROOM-26: this phone can't know what comes of it. The host's says.
    if (game.seenBy) return this.ask({ t: "move", move }), true;
    const after = game.move(state.play, me, move);
    if (after === null) return false;
    this.ask({ t: "move", move });
    this.set({ state: { ...state, play: after, moves: state.moves + 1 }, replay: { key: state.moves + 1, seat: me, move, before: state.play }, clock: null, showing: null });
    return true;
  }

  // ROOM-28, ROOM-29: a game without turns.

  /** When this game began for this phone. */
  get since(): number {
    return this.sinceStart;
  }
  /** Where this phone's player is now, and the host's villagers. It's sent when it's next time to. */
  here(at: Readonly<Record<string, At>>): void {
    if (this.view.state.stage !== "playing") return;
    for (const [seat, a] of Object.entries(at)) this.places.set(seat, { at: a, when: Date.now() });
  }
  /** Where everyone was last heard to be. */
  get heardAt(): ReadonlyMap<string, Heard> {
    return this.places;
  }
  /** Something that counts: the player's own, or on the host's phone a villager's. A phone that can't reach the host says it again later. */
  report(word: unknown, seat: string = this.view.me): void {
    const { hosting, me, state } = this.view;
    if (hosting) {
      if (seat === me || this.villagers().has(seat)) this.reported(seat, word);
    }
    else this.ask({ t: "report", game: state.games ?? 0, word });
  }

  // ROOM-32: what a game without turns says that isn't where a player is. It always arrives, in order, and only the game's screen knows what it means.

  /** The host's: to everyone, or to one phone. A friend's: to the host's phone. */
  word(word: unknown, to?: string): void {
    const { hosting, state } = this.view;
    const m = { t: "word", game: state.games ?? 0, word } as const;
    if (!hosting) this.ask(m);
    else if (to) this.say(to, m);
    else this.all(m);
  }
  /** Hears them, until the answer is called. */
  onWord(listener: (word: unknown, from: string) => void): () => void {
    this.listener = listener;
    return () => {
      if (this.listener === listener) this.listener = null;
    };
  }
  /** ROOM-31: a friend's phone stops waiting for a host who doesn't come back; `last` is for the game's last screen. */
  giveUp(last: unknown): void {
    const { state, hosting } = this.view;
    if (hosting || state.stage !== "playing") return;
    this.set({ state: { ...state, stage: "room", play: null, last, moves: state.moves + 1 } });
    this.save();
  }

  /** ROOM-10. */
  leave(): void {
    if (this.view.over) return;
    if (this.view.hosting) this.all({ t: "closed" });
    else this.ask({ t: "bye" });
    if (this.view.code) void this.deps.api.leave().catch(() => {});
    this.end(null);
  }

  /** ROOM-17: tries again to reach the host. */
  tryAgain(): void {
    if (this.view.lost === "stopped") void this.goBack();
  }

  /** Stops, keeping the room on the phone: another farmer is playing now. */
  pause(): void {
    this.stop();
  }

  // The host's phone.

  private picked(seat: string, option: string): void {
    const { state } = this.view;
    const game = this.game;
    // ROOM-30: whoever drops into a game picks then, and only once.
    const late = state.stage === "playing" && !!this.free?.together.dropIn && !state.picks[seat];
    if ((state.stage !== "picking" && !late) || !game || !state.playing.includes(seat) || !offersOf(game, state.size).some((o) => o.id === option)) return;
    if (Object.entries(state.picks).some(([s, o]) => o === option && s !== seat)) return;
    this.tell({ ...state, picks: { ...state.picks, [seat]: option } });
  }

  private villagers(): Map<string, VillagerId> {
    return new Map(this.view.state.seats.flatMap((s) => (s.villager ? [[s.id, s.villager] as const] : [])));
  }

  private reported(seat: string, word: unknown): void {
    const { state } = this.view;
    const game = this.free;
    if (state.stage !== "playing" || !game || !state.playing.includes(seat)) return;
    const next = game.together.report(state.play, seat, word, Date.now());
    if (next !== null) this.settle(next);
  }

  /** The host's: what time makes of the play, told to everyone when it changed. */
  private settle(play: unknown): void {
    const { state } = this.view;
    const game = this.free;
    if (state.stage !== "playing" || !game) return;
    const after = game.together.tick(play, Date.now(), this.places, this.villagers());
    if (after === state.play) return;
    const over = game.together.over(after);
    this.tell({ ...state, play: over ? null : after, last: over ? after : null, stage: over ? "room" : "playing", moves: state.moves + 1 });
  }

  /** While a game without turns is on: says where everyone is, and once a second keeps it and looks at the time. */
  private pace(): void {
    const { state, over } = this.view;
    const game = state.stage === "playing" && !over ? this.free : null;
    if (!game) {
      window.clearInterval(this.paceTimer);
      this.paceTimer = 0;
      return;
    }
    if (this.paceTimer) return;
    const { sends } = game.together;
    this.paceTimer = window.setInterval(() => {
      const { hosting, me } = this.view;
      const n = this.view.state.games ?? 0;
      if (hosting) {
        for (const [to, link] of this.links) link.quick(JSON.stringify({ t: "at", game: n, at: Object.fromEntries([...this.places].flatMap(([seat, h]) => (seat === to ? [] : [[seat, h.at]]))) } satisfies ToFriend));
      } else {
        const mine = this.places.get(me);
        if (mine) this.links.get("host")?.quick(JSON.stringify({ t: "at", game: n, at: mine.at } satisfies ToHost));
      }
      if (++this.beats % sends) return;
      if (hosting) this.settle(this.view.state.play);
      this.save();
    }, SECOND / sends);
  }

  /** A new game has begun: nobody is where they were. */
  private fresh(): void {
    this.places.clear();
    this.sinceStart = Date.now();
  }

  /** A move, or a turn that ran out (null): what comes of it, told to everyone. */
  private moved(seat: string, move: unknown): boolean {
    const { state } = this.view;
    const game = this.turns;
    if (state.stage !== "playing" || !game || game.turn(state.play) !== seat) return false;
    const next = move === null ? game.pass(state.play, seat) : game.move(state.play, seat, move);
    if (next === null) return false;
    const after = game.skip(game.deal?.(next, this.deps.random) ?? next, this.villagers(), this.deps.random);
    const seconds = game.seconds(state.play, move, after);
    const over = game.turn(after) === null;
    const now: RoomState = { ...state, moves: state.moves + 1, play: over ? null : after, last: over ? after : null, stage: over ? "room" : "playing" };
    this.set({ state: now, replay: { key: now.moves, seat, move, before: state.play }, showing: null });
    this.each((to) => ({ t: "move", seat, move, state: this.seen(now, to), seconds }));
    this.save();
    this.runTurn(seconds);
    return true;
  }

  /** The clock of the turn that starts in `seconds`, and what the host's phone does about it. */
  private runTurn(seconds: number): void {
    window.clearTimeout(this.turnTimer);
    for (const t of this.showTimers.splice(0)) window.clearTimeout(t);
    this.setClock(seconds);
    const { state, me } = this.view;
    const game = this.turns;
    const seat = state.stage === "playing" && game ? game.turn(state.play) : null;
    if (!seat || !game) return;
    const who = state.seats.find((s) => s.id === seat);
    const start = seconds * SECOND;
    if (who?.villager) {
      const { villager } = who;
      this.turnTimer = window.setTimeout(() => {
        const { move, shows } = game.villager(this.view.state.play, seat, villager, this.deps.random);
        const each = (B.villagerSeconds * SECOND) / (shows.length + 1);
        shows.forEach((show, i) =>
          this.showTimers.push(
            window.setTimeout(() => {
              this.set({ showing: { seat, show } });
              this.all({ t: "show", seat, show });
            }, each * i),
          ),
        );
        this.showTimers.push(window.setTimeout(() => this.moved(seat, move), B.villagerSeconds * SECOND));
      }, start);
      return;
    }
    // ROOM-18: nobody waits long for someone who's gone.
    const has = who?.away ? Math.max((game.awaySeconds ?? B.awaySeconds) * SECOND, this.graceUntil - Date.now()) : game.turnSeconds * SECOND + (seat === me ? 0 : LATE_MS);
    this.turnTimer = window.setTimeout(() => this.moved(seat, null), start + has);
  }

  /** A seat empties for good. */
  private gone(seat: string): void {
    const { state } = this.view;
    const link = this.links.get(seat);
    this.links.delete(seat);
    this.heard.delete(seat);
    if (link) window.setTimeout(() => link.close(), 200); // the last words get out first
    if (!state.seats.some((s) => s.id === seat)) return;
    const { [seat]: _, ...picks } = state.picks;
    const next: RoomState = { ...state, seats: state.seats.filter((s) => s.id !== seat), picks };
    if (state.stage !== "playing") return this.tell(state.stage === "picking" ? choosePlayers(this.game, next) : next);
    // ROOM-25: only someone watching.
    if (!state.playing.includes(seat)) return this.tell(next);
    next.playing = state.playing.filter((id) => id !== seat);
    this.places.delete(seat);
    const free = this.free;
    if (free) {
      const play = next.playing.length < B.minPlayers && !free.together.dropIn ? null : free.leave(state.play, seat);
      this.tell({ ...next, play, stage: play ? "playing" : "room", moves: state.moves + 1 });
      return this.settle(play);
    }
    const game = this.turns!;
    const before = game.turn(state.play);
    const left = game.leave(state.play, seat);
    const play = game.deal?.(left, this.deps.random) ?? left;
    const over = game.turn(play) === null;
    // GOLF-8: one player left, in a game that doesn't say who won by that.
    if (!over && next.playing.length < B.minPlayers) this.tell({ ...next, stage: "room", play: null, moves: state.moves + 1 });
    else {
      this.tell({ ...next, play: over ? null : play, last: over ? play : null, stage: over ? "room" : "playing", moves: state.moves + 1 });
      if (!over && before !== seat) return;
    }
    this.set({ showing: null });
    this.runTurn(0);
  }

  /** A friend's phone, connected. */
  private hearFriend(seat: string, link: Link): void {
    this.links.get(seat)?.close();
    this.links.set(seat, link);
    this.heard.set(seat, Date.now());
    link.onClosed = () => {
      if (this.links.get(seat) !== link) return;
      this.links.delete(seat);
      this.away(seat, true);
    };
    link.onText = (text) => {
      if (this.links.get(seat) !== link) return;
      this.heard.set(seat, Date.now());
      this.away(seat, false);
      const m = JSON.parse(text) as ToHost;
      const now = this.view.state;
      if (m.t === "at") {
        if (m.game === now.games && now.stage === "playing" && now.playing.includes(seat) && this.free?.together.isAt(m.at)) this.places.set(seat, { at: m.at, when: Date.now() });
      } else if (m.t === "report") {
        if (m.game === now.games) this.reported(seat, m.word);
      } else if (m.t === "word") {
        if (m.game === now.games && now.playing.includes(seat)) this.listener?.(m.word, seat);
      } else if (m.t === "hi") this.say(seat, { t: "state", state: this.seen(this.view.state, seat), seconds: this.untilClock() });
      else if (m.t === "pick") this.picked(seat, m.pick);
      else if (m.t === "bye") this.gone(seat);
      else if (m.t === "show" && this.turnOf() === seat) {
        this.set({ showing: { seat, show: m.show } });
        this.all({ t: "show", seat, show: m.show }, seat);
      } else if (m.t === "move" && !this.moved(seat, m.move)) this.say(seat, { t: "state", state: this.seen(this.view.state, seat), seconds: this.untilClock() });
    };
  }

  private away(seat: string, away: boolean): void {
    const { state } = this.view;
    const who = state.seats.find((s) => s.id === seat);
    if (!who || who.away === away) return;
    this.tell({ ...state, seats: state.seats.map((s) => (s.id === seat ? { ...s, away } : s)) });
    // Back in the middle of their own turn: a whole one.
    if (this.turnOf() === seat) this.runTurn(away ? this.untilClock() : Math.max(0, this.untilClock()));
    if (away) this.lookOut();
  }

  /** ROOM-17: watches the server for a friend coming back, for as long as an invitation lasts. */
  private lookOut(): void {
    if (!this.view.code) return;
    this.lookUntil = Date.now() + B.inviteMinutes * 60 * SECOND;
    this.look();
  }

  /** ROOM-14, ROOM-15: the host's phone asks the server only while someone may be coming. */
  private look(): void {
    window.clearTimeout(this.pollTimer);
    if (this.view.over || !this.view.code) return;
    const now = Date.now();
    if (this.view.open && now >= this.openUntil) this.set({ open: false });
    if (!this.view.open && !(now < this.lookUntil && this.view.state.seats.some((s) => s.away))) return;
    this.pollTimer = window.setTimeout(() => {
      void this.deps.api
        .seats()
        .then((answer) => this.answerAll(answer))
        .catch((e: unknown) => {
          if (e instanceof RoomRefusal && e.code === "no_room") this.end("The room closed.");
        })
        .finally(() => this.look());
    }, B.pollSeconds * SECOND);
  }

  private answerAll({ seats, waiting }: RoomSeatsResponse): void {
    if (this.view.over) return;
    // Someone who's away and has left meanwhile.
    for (const s of this.view.state.seats) if (s.away && !seats.includes(s.id)) this.gone(s.id);
    for (const { offer, ...who } of waiting) if (!this.answering.has(who.seat)) void this.answer(who, offer);
  }

  private async answer({ seat, ...who }: Person & { seat: string }, offer: string): Promise<void> {
    const known = () => this.view.state.seats.some((s) => s.id === seat);
    const dropIn = () => this.view.state.stage === "playing" && !!this.free?.together.dropIn;
    /** ROOM-30: the villager who makes room, when that's what it takes. */
    const spare = () => (dropIn() ? this.view.state.seats.filter((s) => s.villager).at(-1) : undefined);
    const welcome = () => !this.kicked.has(seat) && (known() || ((this.view.state.stage !== "playing" || dropIn()) && (this.view.state.seats.length < B.maxPlayers || !!spare())));
    if (!welcome()) return void this.deps.api.kick(seat).catch(() => {});
    this.answering.add(seat);
    try {
      const { answer, link, cancel } = await this.deps.connector.answer(offer);
      await this.deps.api.reply(seat, answer);
      const open = await within(link, B.connectSeconds * SECOND);
      if (!open) return cancel();
      if (this.view.over || !welcome()) return open.close();
      if (!known()) {
        if (this.view.state.seats.length >= B.maxPlayers) this.gone(spare()!.id);
        const { state } = this.view;
        const next: RoomState = { ...state, seats: [...state.seats, { userName: who.userName, avatar: who.avatar, armor: who.armor, id: seat, villager: null, away: false }] };
        this.tell(dropIn() ? { ...next, playing: [...state.playing, seat], size: state.playing.length + 1 } : choosePlayers(state.stage === "picking" ? this.game : null, next));
      }
      this.hearFriend(seat, open);
      this.away(seat, false);
    } catch {
      // The friend's phone gives up, says so and can try again.
    } finally {
      this.answering.delete(seat);
    }
  }

  /** The host's phone opens its room again. `changed`: on another version of the game (ROOM-20). */
  private takeUp(changed: boolean): void {
    const { state, me, code } = this.view;
    const game = this.game;
    const seats = state.seats.map((s) => ({ ...s, away: !s.villager && s.id !== me }));
    const again = changed && state.stage === "playing" && game ? { play: this.begin(game, state.playing, state.picks), moves: state.moves + 1, games: (state.games ?? 0) + 1 } : {};
    this.set({ state: { ...state, seats, last: null, ...again } });
    this.save();
    if (code) {
      this.graceUntil = Date.now() + B.connectSeconds * SECOND + RETRY_MS + 5 * SECOND;
      void this.deps.api
        .letIn(false)
        .then(() => this.lookOut())
        .catch((e: unknown) => (e instanceof RoomRefusal ? this.end("The room closed.") : this.lookOut()));
    }
    this.runTurn(1);
  }

  // A friend's phone.

  private hearHost(link: Link): void {
    this.links.get("host")?.close();
    this.links.set("host", link);
    this.heard.set("host", Date.now());
    link.onClosed = () => {
      if (this.links.get("host") !== link) return;
      this.links.delete("host");
      if (!this.view.lost) void this.goBack();
    };
    link.onText = (text) => {
      if (this.links.get("host") !== link || this.view.over) return;
      this.heard.set("host", Date.now());
      if (this.view.lost) {
        this.set({ lost: null }); // back by itself; a new connection already on its way is used all the same
        this.ask({ t: "hi" });
      }
      const m = JSON.parse(text) as ToFriend;
      if (m.t === "kicked") this.end("The host took you out of the room.");
      else if (m.t === "closed") this.end("The host closed the room.");
      else if (m.t === "show") this.set({ showing: { seat: m.seat, show: m.show } });
      else if (m.t === "word") {
        if (m.game === this.view.state.games) this.listener?.(m.word, this.view.state.host);
      }
      else if (m.t === "at") {
        const { state, me } = this.view;
        if (m.game !== state.games || state.stage !== "playing") return;
        for (const [seat, at] of Object.entries(m.at)) if (seat !== me && this.free?.together.isAt(at)) this.places.set(seat, { at, when: Date.now() });
      }
      else if (m.t === "state" || m.t === "move") {
        const { state } = this.view;
        // A move of one's own is already on screen.
        const fresh = m.t === "move" && m.state.moves > state.moves;
        const skipped = !fresh && m.state.moves !== state.moves;
        this.set({
          state: m.state,
          ...(fresh && { replay: { key: m.state.moves, seat: m.seat, move: m.move, before: state.moves === m.state.moves - 1 ? state.play : null }, showing: null }),
          ...(skipped && { replay: null, showing: null }),
        });
        this.setClock(m.seconds);
        this.save();
      }
    };
    this.ask({ t: "hi" });
  }

  /** ROOM-17: looks for the host through the server, for as long as an invitation lasts. */
  private async goBack(): Promise<void> {
    this.set({ lost: "trying", clock: null, showing: null, problem: null });
    if (this.trying) return;
    this.trying = true;
    const mine = this.attempt;
    const stale = () => mine !== this.attempt;
    const until = Date.now() + B.inviteMinutes * 60 * SECOND;
    try {
      while (Date.now() < until && this.view.lost && !stale()) {
        const reached = await reach(this.deps, async (offer) => { const r = await this.deps.api.offerAgain(offer); return { code: r.code, seat: r.seat }; }, stale).catch((e: unknown) => {
          if (stale() || !(e instanceof RoomRefusal)) return null;
          if (e.code === "no_room") this.end("The room closed.");
          else this.set({ lost: "stopped", problem: e.message }); // ROOM-12
          return "over" as const;
        });
        if (stale() || reached === "over") return reached && reached !== "over" ? reached.link.close() : undefined;
        if (reached) {
          this.set({ lost: null });
          return this.hearHost(reached.link);
        }
        if (this.view.lost) await wait(RETRY_MS);
      }
      if (!stale() && this.view.lost) this.set({ lost: "stopped", problem: "Can't find the host's phone." });
    } finally {
      this.trying = false;
    }
  }

  // Both.

  private tick(): void {
    const now = Date.now();
    // A phone that slept heard nobody: everyone gets a fresh start.
    if (now - this.lastTick > PING_MS * 2.5) for (const id of this.heard.keys()) this.heard.set(id, now);
    this.lastTick = now;
    const silent = (id: string) => now - (this.heard.get(id) ?? 0) > B.lostSeconds * SECOND;
    if (this.view.hosting) {
      this.all({ t: "ping" });
      for (const id of this.links.keys()) if (silent(id)) this.away(id, true);
    } else {
      this.ask({ t: "ping" });
      if (!this.view.lost && this.links.has("host") && silent("host")) void this.goBack();
    }
  }

  private turnOf(): string | null {
    const { state } = this.view;
    return state.stage === "playing" ? (this.turns?.turn(state.play) ?? null) : null;
  }
  private setClock(seconds: number): void {
    const from = Date.now() + seconds * SECOND;
    this.set({ clock: this.turnOf() ? { from, until: from + this.turns!.turnSeconds * SECOND } : null });
  }
  /** Seconds until the turn's clock starts: below zero once it runs. */
  private untilClock = (): number => (this.view.clock ? (this.view.clock.from - Date.now()) / SECOND : 0);

  private say = (seat: string, m: ToFriend): void => this.links.get(seat)?.send(JSON.stringify(m));
  private all(m: ToFriend, but?: string): void {
    const text = JSON.stringify(m);
    for (const [seat, link] of this.links) if (seat !== but) link.send(text);
  }
  /** To every phone, its own words. */
  private each(m: (seat: string) => ToFriend): void {
    for (const [seat, link] of this.links) link.send(JSON.stringify(m(seat)));
  }
  /** ROOM-26: the room as one phone may know it. Someone watching sees what everyone may. */
  private seen(state: RoomState, seat: string): RoomState {
    const game = state.game ? this.deps.games[state.game] : null;
    if (!game || game.together || !game.seenBy) return state;
    const as = (play: unknown) => (play ? game.seenBy!(play, state.playing.includes(seat) ? seat : null) : play);
    return { ...state, play: as(state.play), last: as(state.last) };
  }
  private ask = (m: ToHost): void => this.links.get("host")?.send(JSON.stringify(m));

  /** The host's: a new state, for every phone. */
  private tell(state: RoomState): void {
    this.set({ state });
    this.each((to) => ({ t: "state", state: this.seen(state, to), seconds: this.untilClock() }));
    this.save();
  }
  private set(more: Partial<RoomView>): void {
    const { games } = this.view.state;
    this.view = { ...this.view, ...more };
    if (this.view.state.games !== games) this.fresh();
    this.pace();
    for (const listener of [...this.listeners]) listener();
  }
  private save(): void {
    if (this.view.over) return;
    const { state, me, hosting, code } = this.view;
    writePhone(savedKey(this.farmer), { state, me, hosting, code, commit: thisBuild().commit, until: this.until, ...(this.paceTimer && { heard: [...this.places], since: this.sinceStart }) } satisfies Saved);
  }
  private stop(): void {
    window.clearInterval(this.ticker);
    window.clearTimeout(this.turnTimer);
    window.clearTimeout(this.pollTimer);
    window.clearInterval(this.paceTimer);
    for (const t of this.showTimers.splice(0)) window.clearTimeout(t);
    this.attempt++;
    const links = [...this.links.values()];
    this.links.clear();
    window.setTimeout(() => links.forEach((l) => l.close()), 200);
  }
  private end(why: string | null): void {
    if (this.view.over) return;
    writePhone(savedKey(this.farmer), null);
    this.set({ over: { why }, clock: null });
    this.stop();
  }
}
