import { useEffect, useMemo, useRef, useState } from "react";
import { type Cart, finished, lapOf, turnTo } from "../../cart/drive";
import { type CartPlay, type Fruit, paceOf, placesOf } from "../../cart/game";
import { Painter } from "../../cart/paint";
import { Race } from "../../cart/race";
import { LINE, SIZE } from "../../cart/track";
import { balance } from "@shared/balance";
import { CART_PICTURES } from "../../icons";
import { calm } from "../../motion";
import type { GameScreenProps } from "../../rooms/games";
import { useFrames } from "../miniGames/shared";
import PeachyBoy, { nothingHeld } from "../peachyBoy/PeachyBoy";
import { AskToLeave, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton } from "../rooms/ui";

// Peachy Cart on the Peachy Boy, docs/design/peachy-cart.md (CART-15 to CART-18). `Race` drives, `Painter` draws, the room carries.

const C = balance.cart;
const DOTS: Record<Fruit, string> = { peach: "#ff9a66", blueberry: "#4a6fe0", lemon: "#ffd21f", plum: "#a02a95", cherry: "#d3122a", watermelon: "#4fae2c", coconut: "#a8662c", blackberry: "#4a1440" };
/** How often the numbers change, and how often a finish is said again until the host's phone has it. */
const HUD_SECONDS = 0.1;
const AGAIN_SECONDS = 1;
/** The nearest carts have names over them. */
const NEAR = 0.1;

export const clockText = (ms: number, digits: 1 | 2 = 2): string => {
  const least = digits === 1 ? 100 : 10;
  const n = Math.floor(Math.max(0, ms) / least) * least;
  return `${Math.floor(n / 60_000)}:${((n % 60_000) / 1000).toFixed(digits).padStart(digits + 3, "0")}`;
};
export const placeText = (n: number): string => `${n}${["st", "nd", "rd"][n - 1] ?? "th"}`;

const outlined = "[text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c]";
const PATH = `M${LINE.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join("L")}Z`;

export default function CartScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, lost } = view;
  const over = state.play === null;
  const play = (state.play ?? state.last) as CartPlay;
  const held = useRef(nothingHeld());
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const names = useRef(new Map<string, HTMLElement>());
  const dots = useRef(new Map<string, SVGCircleElement>());
  const camera = useRef<number | null>(null);
  const waited = useRef({ hud: 0, again: AGAIN_SECONDS });
  const [far, setFar] = useState(false);
  const [hud, setHud] = useState({ place: 0, lap: 1, ms: 0, say: "", done: false });
  const now = useRef(play);
  now.current = play;

  const race = useMemo(() => {
    const drives = new Map(hosting ? state.seats.flatMap((s) => (s.villager ? [[s.id, paceOf(s.villager)] as const] : [])) : []);
    camera.current = null;
    return new Race(now.current, me, drives, room.since, room.heardAt, Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one for each game; the rest is read as it goes
  }, [room, state.games]);
  useEffect(() => {
    painter.current = canvas.current && Painter.on(canvas.current);
  }, []);

  const farOf = (seat: string) => race.everyone.find((c) => c.seat === seat)?.far ?? 0;
  useFrames(true, (seconds) => {
    const at = Date.now();
    const { left, right, a, b, down } = held.current;
    race.advance(at, { steer: Number(right) - Number(left), gas: a, brake: b || down }, room.heardAt, (seat) => now.current.grid.includes(seat));
    const mine = race.mine[0];
    if (!mine) return;
    room.here(race.here());
    waited.current.again += seconds;
    if (waited.current.again >= AGAIN_SECONDS) {
      const unsaid = [...race.times].filter(([seat]) => now.current.times[seat] === undefined);
      if (race.time !== null && now.current.times[me] === undefined) unsaid.push([me, race.time]);
      if (!now.current.over && unsaid.length) {
        waited.current.again = 0;
        for (const [seat, s] of unsaid) room.report({ ms: Math.max(1, Math.round(s * 1000)) }, seat);
      }
    }
    camera.current = camera.current === null ? mine.heading : camera.current + turnTo(mine.heading - camera.current) * Math.min(1, 6.5 * seconds);
    const still = calm();
    const spots = painter.current?.draw({
      heading: camera.current,
      far,
      carts: race.everyone.map((c) => ({ seat: c.seat, fruit: state.picks[c.seat] as Fruit, x: c.x, y: c.y, heading: c.heading, wheel: c.wheel, shaking: !still && c === mine && !mine.onRoad && Math.abs(mine.speed) > 12 })),
    });
    for (const [seat, el] of names.current) {
      const spot = spots?.get(seat);
      el.style.opacity = spot && spot.wide > NEAR ? "1" : "0";
      if (spot) Object.assign(el.style, { left: `${spot.x * 100}%`, top: `${spot.y * 100}%` });
    }
    waited.current.hud += seconds;
    if (waited.current.hud < HUD_SECONDS && hud.place) return;
    waited.current.hud = 0;
    for (const c of race.everyone) {
      const dot = dots.current.get(c.seat);
      dot?.setAttribute("cx", String(Math.round(c.x)));
      dot?.setAttribute("cy", String(Math.round(c.y)));
    }
    const next = {
      place: placesOf(now.current, farOf).find((p) => p.seat === me)?.place ?? 0,
      lap: lapOf(mine),
      ms: (race.time ?? race.clock) * 1000,
      say: saying(mine, race),
      done: race.time !== null || finished(mine),
    };
    setHud((was) => (Object.entries(next).every(([k, v]) => was[k as keyof typeof was] === v) ? was : next));
  });

  const seatOf = (id: string) => state.seats.find((s) => s.id === id);
  const faceOf = (id: string) => CART_PICTURES.faces[state.picks[id] as Fruit];
  const board = over || hud.done;
  const places = board ? placesOf(play, over ? undefined : farOf) : [];
  const mine = places.find((p) => p.seat === me);
  const title = !mine || mine.ms === null ? (over ? "Time's up" : "Finished!") : mine.place === 1 ? "You won!" : `You came ${placeText(mine.place)}`;
  const big = /^(\d|Go!)$/.test(hud.say);

  const results = (
    <Panel title={title}>
      <ol aria-label="Results" className="mt-3 flex flex-col gap-1.5 text-left">
        {places.map(({ seat, place, ms }) => {
          const who = seatOf(seat);
          return (
            <li key={seat} className={`flex items-center gap-3 rounded-xl px-2 py-1 ${seat === me ? "bg-peach-100" : ""}`}>
              <span className="w-5 text-center font-bold tabular-nums">{ms === null && !over ? "" : place}</span>
              {who ? <Portrait seat={who} badge={faceOf(seat)} className="h-9 w-9 shrink-0" /> : <img src={faceOf(seat)} alt="" className="h-9 w-9 shrink-0" />}
              <span className="min-w-0 flex-1 truncate font-semibold">{who ? shortName(who, me) : "Left"}</span>
              <span className="text-sm tabular-nums">{ms !== null ? clockText(ms) : over ? "Didn't finish" : "Racing"}</span>
            </li>
          );
        })}
      </ol>
      {over ? (
        <button type="button" onClick={onDone} className={`${mainButton} mt-4`}>
          Back to the room
        </button>
      ) : (
        <p className="mt-4 text-sm">{lost ? "Reconnecting to the host's phone…" : "Waiting for the others."}</p>
      )}
      {!over && <Waiting room={room} hosting={hosting} />}
    </Panel>
  );

  return (
    <PeachyBoy
      label="Peachy Cart"
      shell="#ee9468"
      rules="how:peachy-cart"
      note="The race goes on."
      held={held}
      onSelect={() => setFar((was) => !was)}
      cover={board ? { shown: results, onClose: () => over && onDone() } : null}
      leaving={(stay) => <AskToLeave room={room} hosting={hosting} onStay={stay} rest="The others race on." />}
    >
      <canvas ref={canvas} data-testid="track" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      {race.everyone.slice(1).map(({ seat }) => {
        const who = seatOf(seat);
        return (
          who && (
            <span key={seat} ref={(el) => void (el ? names.current.set(seat, el) : names.current.delete(seat))} style={{ opacity: 0 }} className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap text-xs font-bold text-white ${outlined}`}>
              {shortName(who, me)}
            </span>
          )
        );
      })}
      <div className={`pointer-events-none absolute inset-x-3 top-2 flex items-start justify-between font-rounded font-bold text-white ${outlined}`}>
        <span aria-label="Place" className="text-4xl leading-none">
          {hud.place > 0 && placeText(hud.place)}
        </span>
        <span className="text-right text-lg leading-tight tabular-nums">
          <span className="block">
            Lap {hud.lap}/{C.laps}
          </span>
          <span aria-label="Time" className="block">
            {clockText(hud.ms, 1)}
          </span>
        </span>
      </div>
      <p role="status" className={`pointer-events-none absolute inset-x-4 top-[24%] text-center font-rounded font-bold leading-tight text-white ${outlined} ${big ? "text-7xl" : "text-2xl"}`}>
        {lost && !over ? "Reconnecting…" : hud.say}
      </p>
      <svg aria-hidden="true" viewBox={`40 40 ${SIZE - 60} ${SIZE - 60}`} className="pointer-events-none absolute bottom-2 left-2 h-20 w-20">
        <path d={PATH} fill="none" stroke="#34241c" strokeWidth={84} strokeLinejoin="round" />
        <path d={PATH} fill="none" stroke="#fff1df" strokeWidth={48} strokeLinejoin="round" />
        {[...race.everyone].reverse().map(({ seat, x, y }) => (
          <circle key={seat} ref={(el) => void (el ? dots.current.set(seat, el) : dots.current.delete(seat))} cx={x} cy={y} r={seat === me ? 54 : 36} fill={DOTS[state.picks[seat] as Fruit]} stroke="#34241c" strokeWidth={16} />
        ))}
      </svg>
    </PeachyBoy>
  );
}

function Waiting({ room, hosting }: Pick<GameScreenProps, "room"> & { hosting: boolean }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="mt-2">
      <LeaveButton onClick={() => setAsking(true)} />
      {asking && <AskToLeave room={room} hosting={hosting} onStay={() => setAsking(false)} rest="The others race on." />}
    </div>
  );
}

/** Big words over the track: the count, and CART-12. */
function saying(mine: Cart, race: Race): string {
  if (race.clock < 0) return String(Math.ceil(-race.clock));
  if (race.time !== null) return "";
  if (race.clock < 0.8) return "Go!";
  if (mine.skipped > 0.6) return "You missed part of the track. Go back!";
  return mine.backward ? "Wrong way!" : "";
}
