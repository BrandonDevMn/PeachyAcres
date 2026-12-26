import { balance } from "@shared/balance";
import type { Looks, RoomSeatsResponse } from "@shared/types";
import { readPhone, writePhone } from "../phoneStore";
import { type RoomApi, RoomRefusal, thisBuild } from "./api";
import type { LiveGame } from "./game";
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
  play: unknown;
  /** The game that just ended, for its last screen. */
  last: unknown;
  /** Counts every move and passed turn, so a phone never shows one twice. */
  moves: number;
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
}
type ToFriend = { t: "state"; state: RoomState; seconds: number } | { t: "move"; seat: string; move: unknown; state: RoomState; seconds: number } | { t: "show"; seat: string; show: unknown } | { t: "kicked" } | { t: "closed" } | { t: "ping" };
type ToHost = { t: "hi" } | { t: "pick"; pick: string } | { t: "move"; move: unknown } | { t: "show"; show: unknown } | { t: "bye" } | { t: "ping" };

export interface RoomDeps {
  api: RoomApi;
  connector: Connector;
  games: Readonly<Record<string, LiveGame<any, any, any>>>; // eslint-disable-line @typescript-eslint/no-explicit-any -- each game knows its own play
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
  /** The host's phone was gone itself: until then, friends get time to find it again. */
  private graceUntil = 0;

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
    const state: RoomState = { host: id, seats: [{ ...me, id, villager: null, away: false }], game: null, stage: "room", picks: {}, play: null, last: null, moves: 0 };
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
    const blank: RoomState = { host: "", seats: [{ ...me, id: reached.seat, villager: null, away: false }], game: null, stage: "room", picks: {}, play: null, last: null, moves: 0 };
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
    const { state, me, hosting, code } = saved;
    const room = new Room(deps, farmer, { state, me, hosting, code });
    room.until = saved.until;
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
  get game(): LiveGame<any, any, any> | null { // eslint-disable-line @typescript-eslint/no-explicit-any -- see RoomDeps
    return this.view.state.game ? (this.deps.games[this.view.state.game] ?? null) : null;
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
    this.tell({ ...state, seats: [...state.seats, { id: `villager-${who}`, villager: who, userName: villagerName(who), ...villagerLooks(who), away: false }] });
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
    this.tell({ ...state, game: id, stage: id ? "picking" : "room", picks: {}, last: null });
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

  canStart = (): boolean => this.view.hosting && this.view.state.stage === "picking" && this.view.state.seats.length >= B.minPlayers;

  /** ROOM-6, ROOM-8. */
  start(): void {
    const { state, code } = this.view;
    const game = this.game;
    if (!this.canStart() || !game) return;
    const picks = { ...state.picks };
    const left = game.picks.options.map((o) => o.id).filter((id) => !Object.values(picks).includes(id));
    for (const s of state.seats) picks[s.id] ??= left.splice(Math.floor(this.deps.random() * left.length), 1)[0]!;
    this.openUntil = 0;
    if (code && this.view.open) void this.deps.api.letIn(false).catch(() => {});
    this.set({ open: false, showing: null, replay: null });
    this.look(); // nobody else is coming: it stops asking
    this.tell({ ...state, picks, stage: "playing", last: null, play: game.start(state.seats.map((s) => s.id)), moves: state.moves + 1 });
    this.runTurn(0);
  }

  /** What the player is doing with their turn, for the others to see. */
  show(show: unknown): void {
    if (this.view.hosting) this.all({ t: "show", seat: this.view.me, show });
    else this.ask({ t: "show", show });
  }

  /** The player's own move. It's shown here at once; the host's phone has the last word. */
  move(move: unknown): boolean {
    const { state, me, hosting } = this.view;
    const game = this.game;
    if (state.stage !== "playing" || !game || game.turn(state.play) !== me) return false;
    if (hosting) return this.moved(me, move);
    const after = game.move(state.play, me, move);
    if (after === null) return false;
    this.ask({ t: "move", move });
    this.set({ state: { ...state, play: after, moves: state.moves + 1 }, replay: { key: state.moves + 1, seat: me, move, before: state.play }, clock: null, showing: null });
    return true;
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
    if (state.stage !== "picking" || !game?.picks.options.some((o) => o.id === option)) return;
    if (Object.entries(state.picks).some(([s, o]) => o === option && s !== seat)) return;
    this.tell({ ...state, picks: { ...state.picks, [seat]: option } });
  }

  private villagers(): Map<string, VillagerId> {
    return new Map(this.view.state.seats.flatMap((s) => (s.villager ? [[s.id, s.villager] as const] : [])));
  }

  /** A move, or a turn that ran out (null): what comes of it, told to everyone. */
  private moved(seat: string, move: unknown): boolean {
    const { state } = this.view;
    const game = this.game;
    if (state.stage !== "playing" || !game || game.turn(state.play) !== seat) return false;
    const next = move === null ? game.pass(state.play, seat) : game.move(state.play, seat, move);
    if (next === null) return false;
    const after = game.skip(next, this.villagers(), this.deps.random);
    const seconds = game.seconds(state.play, move, after);
    const over = game.turn(after) === null;
    const now: RoomState = { ...state, moves: state.moves + 1, play: over ? null : after, last: over ? after : null, stage: over ? "room" : "playing" };
    this.set({ state: now, replay: { key: now.moves, seat, move, before: state.play }, showing: null });
    this.all({ t: "move", seat, move, state: now, seconds });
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
    const game = this.game;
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
    const has = who?.away ? Math.max(B.awaySeconds * SECOND, this.graceUntil - Date.now()) : game.turnSeconds * SECOND + (seat === me ? 0 : LATE_MS);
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
    if (state.stage !== "playing") return this.tell(next);
    const game = this.game!;
    const before = game.turn(state.play);
    // GOLF-8, or any game's: not enough players left.
    if (next.seats.length < B.minPlayers) this.tell({ ...next, stage: "room", play: null, moves: state.moves + 1 });
    else {
      const play = game.leave(state.play, seat);
      const over = game.turn(play) === null;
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
      if (m.t === "hi") this.say(seat, { t: "state", state: this.view.state, seconds: this.untilClock() });
      else if (m.t === "pick") this.picked(seat, m.pick);
      else if (m.t === "bye") this.gone(seat);
      else if (m.t === "show" && this.turnOf() === seat) {
        this.set({ showing: { seat, show: m.show } });
        this.all({ t: "show", seat, show: m.show }, seat);
      } else if (m.t === "move" && !this.moved(seat, m.move)) this.say(seat, { t: "state", state: this.view.state, seconds: this.untilClock() });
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
    const welcome = () => !this.kicked.has(seat) && (known() || (this.view.state.stage !== "playing" && this.view.state.seats.length < B.maxPlayers));
    if (!welcome()) return void this.deps.api.kick(seat).catch(() => {});
    this.answering.add(seat);
    try {
      const { answer, link, cancel } = await this.deps.connector.answer(offer);
      await this.deps.api.reply(seat, answer);
      const open = await within(link, B.connectSeconds * SECOND);
      if (!open) return cancel();
      if (this.view.over || !welcome()) return open.close();
      if (!known()) this.tell({ ...this.view.state, seats: [...this.view.state.seats, { userName: who.userName, avatar: who.avatar, armor: who.armor, id: seat, villager: null, away: false }] });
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
    const again = changed && state.stage === "playing" && game ? { play: game.start(seats.map((s) => s.id)), moves: state.moves + 1 } : {};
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
    return state.stage === "playing" ? (this.game?.turn(state.play) ?? null) : null;
  }
  private setClock(seconds: number): void {
    const from = Date.now() + seconds * SECOND;
    this.set({ clock: this.turnOf() ? { from, until: from + this.game!.turnSeconds * SECOND } : null });
  }
  /** Seconds until the turn's clock starts: below zero once it runs. */
  private untilClock = (): number => (this.view.clock ? (this.view.clock.from - Date.now()) / SECOND : 0);

  private say = (seat: string, m: ToFriend): void => this.links.get(seat)?.send(JSON.stringify(m));
  private all(m: ToFriend, but?: string): void {
    const text = JSON.stringify(m);
    for (const [seat, link] of this.links) if (seat !== but) link.send(text);
  }
  private ask = (m: ToHost): void => this.links.get("host")?.send(JSON.stringify(m));

  /** The host's: a new state, for every phone. */
  private tell(state: RoomState): void {
    this.set({ state });
    this.all({ t: "state", state, seconds: this.untilClock() });
    this.save();
  }
  private set(more: Partial<RoomView>): void {
    this.view = { ...this.view, ...more };
    for (const listener of [...this.listeners]) listener();
  }
  private save(): void {
    if (this.view.over) return;
    const { state, me, hosting, code } = this.view;
    writePhone(savedKey(this.farmer), { state, me, hosting, code, commit: thisBuild().commit, until: this.until } satisfies Saved);
  }
  private stop(): void {
    window.clearInterval(this.ticker);
    window.clearTimeout(this.turnTimer);
    window.clearTimeout(this.pollTimer);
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
