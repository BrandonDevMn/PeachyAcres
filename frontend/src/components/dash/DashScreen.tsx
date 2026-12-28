import { balance } from "@shared/balance";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Fruit } from "../../cart/game";
import { DASH_PICTURES } from "../../icons";
import { calm } from "../../motion";
import type { GameScreenProps } from "../../rooms/games";
import { type RacePlay, clockText, placeText, placesOf } from "../../rooms/race";
import { skillOf } from "../../dash/game";
import { GOAL, START } from "../../dash/level";
import { Painter } from "../../dash/paint";
import { Race } from "../../dash/race";
import { useFrames } from "../miniGames/shared";
import PeachyBoy, { nothingHeld } from "../peachyBoy/PeachyBoy";
import RaceResults from "../rooms/RaceResults";
import { AskToLeave, shortName } from "../rooms/gameUi";

// Peachy Dash on the Peachy Boy, docs/design/peachy-dash.md (DASH-20 to DASH-23). `Race` plays, `Painter` draws, the room carries.

/** How often the numbers change, and how often a finish is said again until the host's phone has it. */
const HUD_SECONDS = 0.1;
const AGAIN_SECONDS = 1;
const FLAG_SECONDS = 1.2;
const outlined = "[text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c]";
const along = (x: number) => `${Math.max(0, Math.min(1, (x - START) / (GOAL - START))) * 100}%`;

export default function DashScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, lost } = view;
  const over = state.play === null;
  const play = (state.play ?? state.last) as RacePlay;
  const held = useRef(nothingHeld());
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const names = useRef(new Map<string, HTMLElement>());
  const heads = useRef(new Map<string, HTMLElement>());
  const waited = useRef({ hud: 0, again: AGAIN_SECONDS, flags: 0, flagAt: -9 });
  const [hud, setHud] = useState({ place: 0, ms: 0, say: "", done: false });
  const now = useRef(play);
  now.current = play;
  const fruitOf = (seat: string) => state.picks[seat] as Fruit;

  const race = useMemo(() => {
    const skills = new Map(hosting ? state.seats.flatMap((s) => (s.villager ? [[s.id, skillOf(s.villager, now.current.grid.indexOf(s.id))] as const] : [])) : []);
    const made = new Race(now.current, me, skills, room.since, room.heardAt, Date.now());
    Object.assign(waited.current, { flags: made.me.flags, flagAt: -9 });
    return made;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one for each game; the rest is read as it goes
  }, [room, state.games]);
  useEffect(() => {
    painter.current = canvas.current && Painter.on(canvas.current);
  }, []);

  const farOf = (seat: string) => race.farOf(seat);
  useFrames(true, (seconds) => {
    const { left, right, a, b } = held.current;
    race.advance(Date.now(), { left, right, jump: a, pound: b }, room.heardAt);
    room.here(race.here());
    const wait = waited.current;
    wait.again += seconds;
    const unsaid = now.current.over ? [] : [...race.times].filter(([seat]) => now.current.times[seat] === undefined);
    if (wait.again >= AGAIN_SECONDS && unsaid.length) {
      wait.again = 0;
      for (const [seat, s] of unsaid) room.report({ ms: Math.max(1, Math.round(s * 1000)) }, seat);
    }
    if (race.me.flags > wait.flags) Object.assign(wait, { flags: race.me.flags, flagAt: race.clock });
    const ghosts = race.ghosts((seat) => now.current.grid.includes(seat));
    const spots = painter.current?.draw({ me: race.me, seat: me, fruit: fruitOf(me), ghosts: ghosts.map((g) => ({ ...g, fruit: fruitOf(g.seat) })), clock: race.clock, still: calm() });
    for (const [seat, el] of names.current) {
      const spot = spots?.get(seat);
      el.style.opacity = spot ? "0.85" : "0";
      if (spot) Object.assign(el.style, { left: `${spot.x * 100}%`, top: `${spot.y * 100}%` });
    }
    wait.hud += seconds;
    if (wait.hud < HUD_SECONDS && hud.place) return;
    wait.hud = 0;
    for (const [seat, el] of heads.current) el.style.left = along(race.farOf(seat));
    const mine = race.times.get(me);
    const { clock } = race;
    const next = {
      place: placesOf(now.current, farOf).find((p) => p.seat === me)?.place ?? 0,
      ms: (mine ?? clock) * 1000,
      say: clock < 0 ? String(Math.ceil(-clock)) : clock < 0.8 ? "Go!" : mine === undefined && clock - wait.flagAt < FLAG_SECONDS ? "Checkpoint!" : "",
      done: mine !== undefined,
    };
    setHud((was) => (Object.entries(next).every(([k, v]) => was[k as keyof typeof was] === v) ? was : next));
  });

  const board = over || hud.done;
  const everyone = play.grid.map((id) => state.seats.find((s) => s.id === id)).filter((s) => s !== undefined);
  const big = /^(\d|Go!)$/.test(hud.say);
  return (
    <PeachyBoy
      label="Peachy Dash"
      shell="#8fc45a"
      rules="how:peachy-dash"
      note="The race goes on."
      held={held}
      cover={board ? { shown: <RaceResults room={room} view={view} onDone={onDone} play={play} farOf={farOf} faceOf={(id) => DASH_PICTURES.faces[fruitOf(id)]} />, onClose: () => over && onDone() } : null}
      leaving={(stay) => <AskToLeave room={room} hosting={hosting} onStay={stay} rest="The others race on." />}
    >
      <canvas ref={canvas} data-testid="level" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      {everyone.filter((s) => s.id !== me).map((s) => (
        <span key={s.id} ref={(el) => void (el ? names.current.set(s.id, el) : names.current.delete(s.id))} style={{ opacity: 0 }} className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap text-xs font-bold text-white ${outlined}`}>
          {shortName(s, me)}
        </span>
      ))}
      <div role="img" aria-label="How far everyone is" className="pointer-events-none absolute inset-x-7 top-5 h-1.5 rounded-full bg-cream ring-2 ring-[#34241c]">
        {[...everyone].sort((s) => (s.id === me ? 1 : -1)).map((s) => (
          <img key={s.id} ref={(el) => void (el ? heads.current.set(s.id, el) : heads.current.delete(s.id))} src={DASH_PICTURES.faces[fruitOf(s.id)]} alt="" style={{ left: "0%" }} className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${s.id === me ? "h-8 w-8" : "h-5 w-5 opacity-75"}`} />
        ))}
      </div>
      <div className={`pointer-events-none absolute inset-x-3 top-10 flex items-start justify-between font-rounded font-bold text-white ${outlined}`}>
        <span aria-label="Place" className="text-4xl leading-none">
          {hud.place > 0 && placeText(hud.place)}
        </span>
        <span aria-label="Time" className="text-lg tabular-nums">
          {clockText(hud.ms, 1)}
        </span>
      </div>
      <p role="status" className={`pointer-events-none absolute inset-x-4 top-[26%] text-center font-rounded font-bold leading-tight text-white ${outlined} ${big ? "text-7xl" : "text-2xl"}`}>
        {lost && !over ? "Reconnecting…" : hud.say}
      </p>
    </PeachyBoy>
  );
}
