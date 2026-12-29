import { balance } from "@shared/balance";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SNAKE_PICTURES } from "../../icons";
import { calm } from "../../motion";
import { readPhone, writePhone } from "../../phoneStore";
import type { GameScreenProps } from "../../rooms/games";
import type { News } from "../../snakes/field";
import { type End, SNAKES, type SnakeId, type SnakesPlay } from "../../snakes/game";
import { Painter } from "../../snakes/paint";
import { Part, type Word } from "../../snakes/part";
import { World } from "../../snakes/world";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { useFrames } from "../miniGames/shared";
import { AskToLeave, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton, sideButton } from "../rooms/ui";
import Thumbs from "../thumbs/Thumbs";
import { type Spot, nothingThumbed } from "../thumbs/hands";

// Garden Snakes, docs/design/garden-snakes.md (SNAKE-14, SNAKE-16, SNAKE-19 to SNAKE-24). `Part` plays, `World` decides on the host's phone,
// `Painter` draws, the room carries.

const S = balance.snakes;
const HUD_SECONDS = 0.15;
/** With nothing to say, the host's phone still says it's there. */
const BEAT_SECONDS = 0.5;
/** Between two tries to come onto the field. */
const ENTER_SECONDS = 1;
/** How often the host's phone keeps the field, for when it's closed (SNAKE-23). */
const KEEP_SECONDS = 5;
const KEPT = "garden-snakes-field";
interface Kept {
  me: string;
  game: number;
  at: number;
  field: News;
}
const TOP = 3;
const outlined = "[text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c]";

interface Hud {
  board: { seat: string; place: number; len: number }[];
  say: string;
  /** This phone's snake: none yet, on the field, or crashed. */
  mine: "none" | "alive" | "crashed";
}

export default function SnakesScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting } = view;
  const over = state.play === null;
  const game = state.games ?? 0;
  // The room itself, not the view this was last drawn with: the field runs between two drawings.
  const now = () => room.get().state;
  const painter = useRef<Painter | null>(null);
  const held = useRef(nothingThumbed());
  const middle = useRef<Spot | null>(null);
  const waited = useRef({ enter: 0, hud: 0, news: 0, beat: 0, keep: 0, last: 0, clock: 0 });
  const [open, setOpen] = useState<null | "menu" | "end" | "leave">(null);
  const [hud, setHud] = useState<Hud>({ board: [], say: "", mine: "none" });
  const picked = state.picks[me] !== undefined;

  const villagers = () => new Map(now().seats.flatMap((s) => (s.villager ? [[s.id, s.villager] as const] : [])));
  const part = useMemo(() => {
    const kept = hosting ? readPhone<Kept>(KEPT) : null;
    const mine = kept?.me === me && kept.game === game ? kept : null;
    const made = new Part(me, hosting ? new World(me, Math.random, mine?.field) : null);
    // SNAKE-23: a host's phone that was closed is as gone as one asleep.
    Object.assign(waited.current, { enter: ENTER_SECONDS, hud: HUD_SECONDS, news: 0, beat: 0, keep: 0, clock: 0, last: mine ? mine.at : Date.now() });
    return made;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one for each game; the rest is read as it goes
  }, [room, game]);

  const nameOf = (seat: string) => {
    const who = now().seats.find((s) => s.id === seat);
    return who ? shortName(who, "") : "";
  };
  const again = () => {
    if (part.world) part.world.start(me);
    else room.word({ again: true } satisfies Word);
  };
  const end = () => room.report({ end: part.field.lengths } satisfies End);

  // With the canvas, not once: it's a new one if the frame it's in changes.
  const canvas = useCallback((el: HTMLCanvasElement | null) => void (painter.current = el && Painter.on(el)), []);
  useEffect(
    () =>
      room.onWord((word, from) => {
        const w = word as Word;
        if (!part.world) return part.hear(w);
        if ("whole" in w) {
          tell();
          room.word({ news: part.world.whole() } satisfies Word, from);
        } else if ("again" in w && now().picks[from]) part.world.start(from);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tell` reads what's current
    [room, part],
  );
  /** The host's: what happened, to everyone. */
  const tell = () => {
    const news = part.world?.news();
    if (news) room.word({ news } satisfies Word);
    return !!news;
  };
  const keep = () => {
    if (part.world && now().play) writePhone(KEPT, { me, game, at: Date.now(), field: part.world.whole() } satisfies Kept);
  };
  useEffect(() => {
    if (!hosting) return;
    const hidden = () => document.hidden && keep();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", keep);
      keep();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `keep` reads what's current
  }, [part, hosting]);
  useEffect(() => {
    if (over) writePhone(KEPT, null);
  }, [over]);

  useFrames(!over, (seconds) => {
    const wait = waited.current;
    const s = now();
    const { world, field } = part;
    wait.clock += seconds;
    if (world) {
      world.room(s.playing, villagers());
      const gap = (Date.now() - wait.last) / 1000;
      wait.last = Date.now();
      if (gap > S.hostSeconds) return end();
      if (gap > S.goneSeconds) world.back(room.heardAt);
    } else {
      if (part.asks(seconds)) room.word({ whole: true } satisfies Word);
      if (part.silent > S.hostSeconds) return room.giveUp({ ...(s.play as SnakesPlay), lengths: field.lengths } satisfies SnakesPlay);
    }
    // Everyone who has a snake picked comes onto the field once by themselves; after a crash they say so (SNAKE-14).
    wait.enter += seconds;
    if (wait.enter >= ENTER_SECONDS && part.ready && s.picks[me] && !part.mine) {
      wait.enter = 0;
      again();
    }
    part.advance(seconds, { want: held.current.way, fast: held.current.button }, room.heardAt);
    room.here(part.here(villagers().keys()));
    if (world) {
      wait.beat += seconds;
      wait.keep += seconds;
      if ((wait.news += seconds) >= 1 / S.sends) {
        wait.news = 0;
        if (tell()) wait.beat = 0;
        else if (wait.beat >= BEAT_SECONDS) {
          wait.beat = 0;
          room.word({ beat: true } satisfies Word);
        }
      }
      if (wait.keep >= KEEP_SECONDS) {
        wait.keep = 0;
        keep();
      }
    }
    middle.current = painter.current?.draw({ field, me, snakeOf: (seat) => s.picks[seat] as SnakeId | undefined, nameOf, hidden: (id) => part.isBitten(id), clock: wait.clock, still: calm() }) ?? null;
    if ((wait.hud += seconds) < HUD_SECONDS) return;
    wait.hud = 0;
    const all = field.order.map(({ seat, len }, i) => ({ seat, place: i + 1, len }));
    const { mine } = part;
    const next: Hud = {
      // SNAKE-4: the longest three, and yours when it isn't one of them.
      board: all.filter((b) => b.place <= TOP || b.seat === me),
      say: part.stopped ? (field.hold > 0 ? String(Math.ceil(field.hold)) : world ? "Waiting for your friends" : "Waiting for the host") : "",
      mine: !mine ? "none" : mine.alive ? "alive" : "crashed",
    };
    setHud((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  });

  const crashed = !over && hud.mine === "crashed";
  const shut = over || open !== null || hud.mine !== "alive";
  const panels = (): ReactNode => {
    if (over) return <Ended view={view} onDone={onDone} />;
    if (open === "leave") return <AskToLeave room={room} hosting={hosting} onStay={() => setOpen(null)} />;
    if (open === "end")
      return (
        <Panel title="End the game?">
          <p className="mt-2">Everyone goes back to the room.</p>
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => setOpen(null)} className={mainButton}>
              Keep playing
            </button>
            <button type="button" onClick={end} className={sideButton}>
              End game
            </button>
          </div>
        </Panel>
      );
    if (open === "menu") return <Menu room={room} view={view} onClose={() => setOpen(null)} onEnd={() => setOpen("end")} onLeave={() => setOpen("leave")} />;
    if (!picked) return <Pick view={view} onPick={(id) => room.pick(id)} onLeave={() => setOpen("leave")} />;
    if (crashed) return <Crashed part={part} view={view} onAgain={again} onLeave={() => setOpen("leave")} />;
    return null;
  };

  return (
    <FullScreen label="Garden Snakes" whole closer={false} onClose={() => (over ? onDone() : setOpen((was) => (was ? null : "menu")))}>
      <div className="absolute inset-0 select-none overflow-hidden bg-[#3f2018]" onContextMenu={(e) => e.preventDefault()}>
        <canvas ref={canvas} data-testid="field" className="absolute inset-0 h-full w-full" />
        <Thumbs held={held} shut={shut} says={{ stick: "Steer", button: "Boost" }} middle={middle} />
        <div className="pointer-events-none absolute left-[calc(env(safe-area-inset-left)+0.75rem)] top-[calc(env(safe-area-inset-top)+0.75rem)] flex items-start">
          <button type="button" aria-label="Menu" onClick={() => setOpen("menu")} className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-bark shadow-md active:bg-peach-100">
            <svg aria-hidden="true" viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
              <path d="M5 7h14M5 12h14M5 17h14" />
            </svg>
          </button>
        </div>
        <ol aria-label="Longest snakes" className={`pointer-events-none absolute right-[calc(env(safe-area-inset-right)+0.75rem)] top-[calc(env(safe-area-inset-top)+0.75rem)] flex w-40 flex-col gap-0.5 text-sm font-bold text-white ${outlined}`}>
          {hud.board.map(({ seat, place, len }) => (
            <li key={seat} className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 ${seat === me ? "bg-peach-600/90" : "bg-black/55"}`}>
              <span className="w-3 tabular-nums">{place}</span>
              {state.picks[seat] && <img src={SNAKE_PICTURES.faces[state.picks[seat] as SnakeId]} alt="" className="h-5 w-5" />}
              <span className="min-w-0 flex-1 truncate">{seat === me ? "You" : nameOf(seat)}</span>
              <span className="tabular-nums">{len}</span>
            </li>
          ))}
        </ol>
        <p role="status" className={`pointer-events-none absolute inset-x-4 top-[30%] text-center font-rounded font-bold leading-tight text-white ${outlined} ${/^\d$/.test(hud.say) ? "text-7xl" : "text-2xl"}`}>
          {over ? "" : hud.say}
        </p>
      </div>
      {panels()}
    </FullScreen>
  );
}

/** SNAKE-20. The field goes on behind it. */
function Menu({ room, view, onClose, onEnd, onLeave }: { room: GameScreenProps["room"]; view: GameScreenProps["view"]; onClose: () => void; onEnd: () => void; onLeave: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <Panel title="Garden Snakes">
      <p className="mt-2">The others play on, and your snake goes straight.</p>
      {/* Sideways a phone is too low for all of them in one column. */}
      <div className="mt-4 flex flex-col gap-2 landscape:grid landscape:grid-cols-2 landscape:[&>:first-child]:col-span-2 landscape:[&>[role=alert]]:col-span-2">
        <button type="button" onClick={onClose} className={mainButton}>
          Keep playing
        </button>
        <RulesButton look="wide" page="how:garden-snakes" />
        {view.hosting &&
          (view.open && view.code ? (
            <p aria-label="Room code" className="rounded-xl bg-peach-100 py-2 text-center font-rounded text-2xl font-bold tracking-[0.3em]">
              {view.code}
            </p>
          ) : (
            <button
              type="button"
              disabled={asking}
              onClick={() => {
                setAsking(true);
                void room.showCode().finally(() => setAsking(false));
              }}
              className={sideButton}
            >
              {asking ? "Getting your code…" : "Show code"}
            </button>
          ))}
        {view.problem && (
          <p role="alert" className="font-semibold text-red-700">
            {view.problem}
          </p>
        )}
        {view.hosting && (
          <button type="button" onClick={onEnd} className={sideButton}>
            End game
          </button>
        )}
        <LeaveButton onClick={onLeave} />
      </div>
    </Panel>
  );
}

/** SNAKE-16: for whoever drops in. */
function Pick({ view, onPick, onLeave }: { view: GameScreenProps["view"]; onPick: (id: SnakeId) => void; onLeave: () => void }) {
  const taken = Object.values(view.state.picks);
  return (
    <Panel title="Pick your snake">
      <ul aria-label="Pick your snake" className="mt-4 grid grid-cols-4 gap-2">
        {SNAKES.map(({ id, name }) => (
          <li key={id}>
            <button type="button" disabled={taken.includes(id)} onClick={() => onPick(id)} className="flex w-full flex-col items-center gap-1 rounded-xl bg-white p-2 text-xs font-semibold ring-1 ring-peach-100 active:bg-peach-100 disabled:opacity-35">
              <img src={SNAKE_PICTURES.faces[id]} alt="" className="h-12 w-12" />
              {name}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-2">
        <RulesButton look="wide" page="how:garden-snakes" />
        <LeaveButton onClick={onLeave} />
      </div>
    </Panel>
  );
}

/** SNAKE-14. */
function Crashed({ part, view, onAgain, onLeave }: { part: Part; view: GameScreenProps["view"]; onAgain: () => void; onLeave: () => void }) {
  const mine = part.mine!;
  const by = mine.crash?.by ? view.state.seats.find((s) => s.id === mine.crash!.by) : undefined;
  const { hits } = mine;
  return (
    <Panel title="You crashed!">
      <p className="mt-2 font-rounded text-4xl font-bold tabular-nums">{mine.len}</p>
      <p className="text-sm">{mine.crash?.how === "edge" ? "You ran into the hedge." : mine.crash?.how === "gone" ? "Your phone was gone for a while." : by ? `You ran into ${shortName(by, "")}.` : "You ran into a snake."}</p>
      {hits > 0 && <p className="text-sm">{hits === 1 ? "1 snake crashed into you." : `${hits} snakes crashed into you.`}</p>}
      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={onAgain} className={mainButton}>
          Play again
        </button>
        <RulesButton look="wide" page="how:garden-snakes" />
        <LeaveButton onClick={onLeave} />
      </div>
    </Panel>
  );
}

/** SNAKE-2, SNAKE-23: everyone's length at the end. */
function Ended({ view, onDone }: { view: GameScreenProps["view"]; onDone: () => void }) {
  const { state, me } = view;
  const lengths = Object.entries((state.last as SnakesPlay | null)?.lengths ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <Panel title="Game over">
      <ol aria-label="Lengths" className="mt-3 flex flex-col gap-1.5 text-left">
        {lengths.flatMap(([seat, len]) => {
          const who = state.seats.find((s) => s.id === seat);
          if (!who) return [];
          return (
            <li key={seat} className={`flex items-center gap-3 rounded-xl px-2 py-1 ${seat === me ? "bg-peach-100" : ""}`}>
              <Portrait seat={who} badge={SNAKE_PICTURES.faces[state.picks[seat] as SnakeId]} className="h-9 w-9 shrink-0" />
              <span className="min-w-0 flex-1 truncate font-semibold">{shortName(who, me)}</span>
              <span className="font-bold tabular-nums">{len}</span>
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={onDone} className={`${mainButton} mt-4`}>
        Back to the room
      </button>
    </Panel>
  );
}
