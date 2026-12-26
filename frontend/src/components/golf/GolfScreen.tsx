import { balance } from "@shared/balance";
import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { type Course, FENCE, type Spot } from "../../golf/courses";
import { type GolfAim, type GolfMove, type GolfPlay, SCORES_SECONDS, courseOf, lieFor, shotOf, totalOf, winnersOf } from "../../golf/game";
import { type Ball, type Lie, type Roll, STEP, heightOf, shoot, step } from "../../golf/physics";
import { GOLF_PICTURES, iconSrc } from "../../icons";
import { calm } from "../../motion";
import type { GameScreenProps } from "../../rooms/games";
import type { Seat } from "../../rooms/room";
import AvatarHead from "../AvatarHead";
import FullScreen from "../FullScreen";
import { Shout, useFrames } from "../miniGames/shared";
import { mainButton, sideButton } from "../rooms/ui";

// Golf on the screen, docs/design/golf.md (GOLF-5, GOLF-12, GOLF-17 to GOLF-20). The course is 300 by 400 of its own units, and the
// screen only scales it: `u` turns units into a share of its width.

const G = balance.golf;
const T = GOLF_PICTURES.things;
/** A drag this long, in points, is full power; one this short is no shot (GOLF-5). */
const FULL_DRAG = 170;
const NO_DRAG = 14;
/** How often the others are sent the aim. */
const SHOW_MS = 90;
const BITS_MS = 500;
/** How long "Splash!" and "In!" stay. */
const CALL_MS = 900;

const u = (n: number) => `${n / 3}cqw`;
const GROUND: Record<Course["season"], string> = { spring: "bg-[#7fae24]", summer: "bg-[#1f6409]", fall: "bg-[#8d971c]", winter: "bg-[#dfe6fb]" };
/** Pictures of the game's own, and golf's: how wide, and how tall for that width. */
const STANDING: Record<string, { src: string; w: number; h: number; pixel?: true }> = {
  hay: { src: T.hay, w: 42, h: heightOf("hay") },
  rock: { src: iconSrc("item-stone"), w: 40, h: 1, pixel: true },
  cow: { src: iconSrc("animal-cow"), w: 52, h: 1, pixel: true },
  chicken: { src: iconSrc("animal-chicken"), w: 34, h: 1, pixel: true },
  pot: { src: T.pot, w: 24, h: heightOf("pot") },
  crate: { src: T.crate, w: 26, h: heightOf("crate") },
  pumpkin: { src: iconSrc("item-pumpkin"), w: 32, h: 1, pixel: true },
  snowman: { src: T.snowman, w: 27, h: heightOf("snowman") },
};

/** A picture standing on the ground with its base around (x, y): what's lower on the screen is in front. */
function Standing({ what, x, y, r, children }: { what: string; r: number; children?: ReactNode } & Spot) {
  const { src, w, h, pixel } = STANDING[what]!;
  return (
    <span className="absolute" style={{ left: u(x - w / 2), top: u(y + r - w * h), width: u(w), height: u(w * h), zIndex: Math.round(y) }}>
      {children ?? <img src={src} alt="" draggable={false} className={`h-full w-full ${pixel ? "[image-rendering:pixelated]" : ""}`} />}
    </span>
  );
}
/** GOLF-11: something smashed, flying apart in quarters. */
function Bits({ what, ...at }: { what: string; r: number } & Spot) {
  const { src } = STANDING[what]!;
  return (
    <Standing what={what} {...at}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`golf-bit golf-bit-${i} absolute h-1/2 w-1/2`} style={{ left: i % 2 ? "50%" : 0, top: i > 1 ? "50%" : 0, backgroundImage: `url(${src})`, backgroundSize: "200% 200%", backgroundPosition: `${i % 2 ? 100 : 0}% ${i > 1 ? 100 : 0}%` }} />
      ))}
    </Standing>
  );
}

function Fence({ at: [x1, y1, x2, y2] }: { at: readonly [number, number, number, number] }) {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const pieces = Math.max(1, Math.round(long / 70));
  return (
    <>
      <span className="absolute flex" style={{ left: u(x1), top: u(y1 - FENCE), width: u(long), height: u(FENCE * 2), transform: `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`, transformOrigin: "0 50%", zIndex: 1 }}>
        {Array.from({ length: pieces }, (_, i) => (
          <img key={i} src={T.rail} alt="" draggable={false} className="h-full min-w-0 flex-1" />
        ))}
      </span>
      {[[x1, y1], [x2, y2]].map(([x, y]) => (
        <img key={`${x}-${y}`} src={T.post} alt="" draggable={false} className="absolute" style={{ left: u(x! - 8), top: u(y! - 8), width: u(16), zIndex: 2 }} />
      ))}
    </>
  );
}

function Portrait({ seat, ball, className = "" }: { seat: Seat; ball?: string; className?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <AvatarHead avatar={seat.avatar} armor={seat.armor} className={`h-full w-full rounded-xl ${seat.away ? "opacity-40" : ""}`} />
      {ball && <img src={ball} alt="" className="absolute -bottom-1 -right-1 h-1/2 w-1/2 rounded-full ring-2 ring-white" />}
    </span>
  );
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="absolute inset-0 z-[600] flex items-center justify-center bg-black/35 px-5">
    <section aria-label={title} className="max-h-[80%] w-full overflow-y-auto rounded-2xl bg-card p-5 text-center text-bark shadow-lg">
      <h2 className="font-rounded text-2xl font-bold text-peach-600">{title}</h2>
      {children}
    </section>
  </div>
);

/** GOLF-3: everyone's holes and total, lowest first. */
function Scores({ play, seats, ballOf }: { play: GolfPlay; seats: readonly Seat[]; ballOf: (seat: string) => string | undefined }) {
  const order = [...play.order].sort((a, b) => totalOf(play, a) - totalOf(play, b));
  return (
    <table className="mt-3 w-full text-left font-semibold">
      <thead className="text-sm text-bark/70">
        <tr>
          <th className="font-semibold">Hole</th>
          {(play.scores[order[0]!] ?? []).map((_, i) => (
            <th key={i} className="w-8 text-center font-semibold">
              {i + 1}
            </th>
          ))}
          <th className="w-14 text-right font-semibold">Total</th>
        </tr>
      </thead>
      <tbody>
        {order.map((id) => {
          const seat = seats.find((s) => s.id === id);
          return (
            seat && (
              <tr key={id}>
                <td className="flex min-w-0 items-center gap-2 py-1">
                  <Portrait seat={seat} ball={ballOf(id)} className="h-9 w-9 shrink-0" />
                  <span className="max-w-32 truncate">{seat.userName}</span>
                </td>
                {(play.scores[id] ?? []).map((n, i) => (
                  <td key={i} className="text-center">
                    {n}
                  </td>
                ))}
                <td className="text-right text-lg font-bold">{totalOf(play, id)}</td>
              </tr>
            )
          );
        })}
      </tbody>
    </table>
  );
}

export default function GolfScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, replay, showing, clock, lost } = view;
  const latest = (state.play ?? state.last) as GolfPlay;
  /** What's on the course now: behind `latest` while a shot rolls or scores are up. */
  const [shown, setShown] = useState<GolfPlay>(latest);
  const [rolling, setRolling] = useState(false);
  const [scores, setScores] = useState<GolfPlay | null>(state.play ? null : latest);
  const [broken, setBroken] = useState<readonly number[]>(latest.broken);
  const [bits, setBits] = useState<readonly { id: number; thing: number }[]>([]);
  const [call, setCall] = useState<({ text: string; key: number } & Spot) | null>(null);
  const [drag, setDrag] = useState<GolfAim | null>(null);
  const [asking, setAsking] = useState(false);
  const roll = useRef<{ roll: Roll; move: GolfMove; before: GolfPlay; owed: number } | null>(null);
  const balls = useRef(new Map<string, HTMLElement>());
  const spun = useRef(new Map<string, { x: number; y: number; turn: number }>());
  const flag = useRef<HTMLImageElement>(null);
  const now = useRef(latest);
  now.current = latest;
  const seatOf = (id: string | null) => state.seats.find((s) => s.id === id);
  const ballOf = (id: string) => room.game?.picks.options.find((o) => o.id === state.picks[id])?.picture;
  const course = courseOf(shown);

  /** Puts every ball where it is, without drawing the page again. */
  const place = useCallback((where: readonly (Ball & { who: string })[], hole: Spot) => {
    let near = false;
    for (const b of where) {
      const el = balls.current.get(b.who);
      if (!el) continue;
      const was = spun.current.get(b.who) ?? { x: b.x, y: b.y, turn: 0 };
      const turn = was.turn + ((b.x - was.x) + (b.y - was.y)) / G.ballRadius / 2;
      spun.current.set(b.who, { x: b.x, y: b.y, turn });
      el.style.left = u(b.x - G.ballRadius);
      el.style.top = u(b.y - G.ballRadius);
      el.style.zIndex = String(Math.round(b.y));
      (el.firstElementChild as HTMLElement).style.transform = `rotate(${turn}rad)`;
      el.style.opacity = b.in ? "0" : "1";
      near ||= !b.in && Math.abs(b.x - hole.x) < 30 && b.y < hole.y + 20 && b.y > hole.y - 100;
    }
    if (flag.current) flag.current.style.opacity = near ? "0.35" : "1";
  }, []);

  /** On to what everyone else has: the scores first, when a hole just ended. */
  const settle = useCallback((before: GolfPlay) => {
    const after = now.current;
    const done = after.turn === null || after.hole !== before.hole;
    if (done) setScores(after);
    else {
      setShown(after);
      setBroken(after.broken);
    }
  }, []);

  // A move by anyone: it's played here as it was there (GOLF-13).
  const lastKey = useRef(replay?.key ?? 0);
  useEffect(() => {
    if (!replay || replay.key === lastKey.current) return;
    lastKey.current = replay.key;
    setDrag(null);
    const before = replay.before as GolfPlay | null;
    const move = replay.move as GolfMove | null;
    if (!before) {
      setScores(null);
      setShown(now.current);
      setBroken(now.current.broken);
      return;
    }
    if (!move) return settle(before);
    setScores(null);
    const lie: Lie = lieFor(before, replay.seat);
    setShown({ ...before, balls: lie.balls });
    setBroken(before.broken);
    roll.current = { roll: shoot(courseOf(before), lie, replay.seat, move.angle, move.power), move, before, owed: 0 };
    setRolling(true);
  }, [replay, settle]);
  // Anything else that changed: someone left, or this phone just came back.
  useEffect(() => {
    if (!roll.current && !scores && (state.play as GolfPlay | null)) {
      setShown(latest);
      setBroken(latest.broken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the game itself did
  }, [state.play]);

  useFrames(rolling, (seconds) => {
    const r = roll.current;
    if (!r) return;
    r.owed += seconds;
    while (r.owed >= STEP && r.roll.moving) {
      r.owed -= STEP;
      step(r.roll);
      for (const e of r.roll.events) {
        if (e.what === "splash" || e.what === "sink") setCall({ text: e.what === "sink" ? "In!" : "Splash!", x: e.x, y: e.y, key: r.roll.steps });
        if (e.what !== "smash") continue;
        const thing = e.thing!;
        setBroken((b) => [...b, thing]);
        if (!calm()) {
          const id = Math.random();
          setBits((b) => [...b, { id, thing }]);
          window.setTimeout(() => setBits((b) => b.filter((x) => x.id !== id)), BITS_MS);
        }
      }
    }
    place(r.roll.balls, r.roll.course.hole);
    if (r.roll.moving) return;
    roll.current = null;
    setRolling(false);
    // The shooter's ending, not this phone's (GOLF-13).
    setShown({ ...r.before, balls: r.move.balls, broken: r.move.broken });
    setBroken(r.move.broken);
    window.setTimeout(() => settle(r.before), 400);
  });

  const resting = shown.turn && !rolling ? lieFor(shown, shown.turn).balls : shown.balls;
  useEffect(() => {
    if (!rolling) place(Object.entries(resting).map(([who, b]) => ({ who, ...b })), course.hole);
  });

  useEffect(() => {
    if (!call) return;
    const timer = window.setTimeout(() => setCall(null), CALL_MS);
    return () => window.clearTimeout(timer);
  }, [call]);

  // GOLF-3: a hole's scores go by themselves; the game's wait for a tap.
  const over = !!scores && scores.turn === null;
  useEffect(() => {
    if (!scores || over) return;
    const timer = window.setTimeout(() => {
      setScores(null);
      setShown(now.current);
      setBroken(now.current.broken);
    }, SCORES_SECONDS * 1000 - 400);
    return () => window.clearTimeout(timer);
  }, [scores, over]);

  const settled = !rolling && !scores && shown === latest;
  const myTurn = settled && latest.turn === me && !lost;

  // GOLF-5: the drag, from anywhere.
  const from = useRef<{ x: number; y: number; id: number } | null>(null);
  const sent = useRef(0);
  const aimOf = (e: PointerEvent): GolfAim | null => {
    const dx = from.current!.x - e.clientX;
    const dy = from.current!.y - e.clientY;
    const long = Math.hypot(dx, dy);
    return long < NO_DRAG ? null : { angle: Math.atan2(dy, dx), power: Math.min(1, long / FULL_DRAG) };
  };
  const down = (e: PointerEvent) => {
    if (!myTurn || from.current || (e.target as Element).closest("button")) return;
    from.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const drags = (e: PointerEvent) => {
    if (!from.current || e.pointerId !== from.current.id || !myTurn) return;
    const aim = aimOf(e);
    setDrag(aim);
    if (aim && Date.now() - sent.current >= SHOW_MS) {
      sent.current = Date.now();
      room.show(aim);
    }
  };
  const up = (e: PointerEvent, shot: boolean) => {
    if (!from.current || e.pointerId !== from.current.id) return;
    const aim = shot ? aimOf(e) : null;
    from.current = null;
    setDrag(null);
    if (aim && myTurn) room.move(shotOf(latest, me, aim.angle, aim.power));
  };

  const turnSeat = seatOf(latest.turn);
  const aim = settled ? (latest.turn === me ? drag : showing && showing.seat === latest.turn ? (showing.show as GolfAim) : null) : null;
  const at = shown.turn ? resting[shown.turn] : undefined;
  const status = lost ? "Reconnecting…" : !settled || !turnSeat ? "" : turnSeat.away ? `${turnSeat.userName} is reconnecting` : latest.turn === me ? (latest.shots[me] || drag ? "Your turn" : "Your turn: drag back anywhere, then let go") : `${turnSeat.userName}'s turn`;
  const winners = scores && over ? winnersOf(scores).map((id) => (id === me ? "You" : (seatOf(id)?.userName ?? ""))) : [];

  return (
    <FullScreen label="Golf" closer={false} onClose={() => (over ? onDone() : setAsking(true))}>
      <div
        data-testid="golf"
        onPointerDown={down}
        onPointerMove={drags}
        onPointerUp={(e) => up(e, true)}
        onPointerCancel={(e) => up(e, false)}
        className={`absolute inset-0 flex touch-none select-none flex-col gap-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)] ${GROUND[course.season]}`}
      >
        <div className="flex flex-col gap-2 px-3">
          <div className="flex items-center justify-between rounded-xl bg-card/90 px-3 py-1 text-sm font-bold">
            <span>
              Hole {shown.hole + 1} of 4 · {course.name}
            </span>
            <Clock clock={settled ? clock : null} seconds={G.turnSeconds} />
          </div>
          <ul aria-label="Players" className="flex justify-center gap-1.5 rounded-xl bg-card/90 p-1.5">
            {shown.order.map((id) => {
              const seat = seatOf(id);
              return (
                seat && (
                  <li key={id} aria-current={settled && id === latest.turn ? "true" : undefined} className={`flex w-12 min-w-0 flex-col items-center rounded-lg p-0.5 text-[11px] font-semibold leading-tight ${settled && id === latest.turn ? "bg-peach-600 text-white" : ""}`}>
                    <Portrait seat={seat} ball={ballOf(id)} className="h-9 w-9" />
                    <span className="mt-1 w-full truncate text-center">{id === me ? "You" : seat.villager ? seat.userName.split(" ")[0] : seat.userName}</span>
                    <span aria-label={`${totalOf(shown, id) + (shown.shots[id] ?? 0)} shots`}>{totalOf(shown, id) + (shown.shots[id] ?? 0)}</span>
                  </li>
                )
              );
            })}
          </ul>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div role="img" aria-label={`${course.name} course`} className="relative aspect-[3/4] w-[min(100cqw,75cqh)] [container-type:inline-size]">
            <img src={GOLF_PICTURES.ground[course.season]} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
            {course.hazards.map((h, i) => (
              <img key={i} src={T[h.what]} alt="" draggable={false} className="absolute" style={{ left: u(h.x - h.w / 2), top: u(h.y - (h.w * heightOf(h.what)) / 2), width: u(h.w) }} />
            ))}
            <Fence at={[FENCE, FENCE, 300 - FENCE, FENCE]} />
            <Fence at={[300 - FENCE, FENCE, 300 - FENCE, 400 - FENCE]} />
            <Fence at={[300 - FENCE, 400 - FENCE, FENCE, 400 - FENCE]} />
            <Fence at={[FENCE, 400 - FENCE, FENCE, FENCE]} />
            {course.fences.map((f) => (
              <Fence key={f.join()} at={f} />
            ))}
            <span className="absolute rounded-full border-2 border-dashed border-white/70" style={{ left: u(course.tee.x - 13), top: u(course.tee.y - 13), width: u(26), height: u(26) }} />
            <img src={T.hole} alt="" draggable={false} className="absolute" style={{ left: u(course.hole.x - G.holeRadius), top: u(course.hole.y - G.holeRadius), width: u(G.holeRadius * 2) }} />
            <img ref={flag} src={T.flag} alt="" draggable={false} className="absolute transition-opacity" style={{ left: u(course.hole.x - 2), top: u(course.hole.y - 20 * heightOf("flag")), width: u(20), zIndex: Math.round(course.hole.y) + 1 }} />
            {course.blocks.map((b) => (
              <Standing key={`${b.what}${b.x}`} {...b} />
            ))}
            {course.things.map((t, i) => !broken.includes(i) && <Standing key={i} what={course.smash} {...t} />)}
            {bits.map(({ id, thing }) => course.things[thing] && <Bits key={id} what={course.smash} {...course.things[thing]!} />)}
            {Object.keys(resting).map((id) => (
              <span
                key={id}
                ref={(el) => {
                  if (el) balls.current.set(id, el);
                  else {
                    balls.current.delete(id);
                    spun.current.delete(id);
                  }
                }}
                data-testid={`ball-${id}`}
                className="absolute rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,0.85),0_2px_3px_1px_rgba(0,0,0,0.35)]"
                style={{ width: u(G.ballRadius * 2), height: u(G.ballRadius * 2) }}
              >
                <img src={ballOf(id)} alt="" draggable={false} className="block h-full w-full" />
              </span>
            ))}
            {call && (
              <span key={call.key} className="pointer-events-none absolute w-max -translate-x-1/2 -translate-y-full" style={{ left: u(Math.min(250, Math.max(50, call.x))), top: u(call.y - 10), zIndex: 501 }}>
                <Shout>{call.text}</Shout>
              </span>
            )}
            {aim && at && <Arrow at={at} aim={aim} />}
          </div>
        </div>
        <div className="flex h-14 items-center gap-3 px-3">
          <button type="button" onClick={() => setAsking(true)} className="min-h-11 rounded-xl bg-card px-4 font-semibold text-peach-600 shadow-sm active:bg-peach-100">
            Leave
          </button>
          <p role="status" className="min-w-0 flex-1 rounded-xl bg-card/90 px-3 py-2 text-center text-sm font-semibold empty:invisible">
            {status}
          </p>
          <p className="rounded-xl bg-card/90 px-3 py-2 text-sm font-semibold">
            {Math.max(0, G.maxShots - (shown.shots[me] ?? 0))} left
          </p>
        </div>
        {scores && !asking && (
          <Panel title={over ? (winners.length > 1 ? `${winners.slice(0, -1).join(", ")} and ${winners.at(-1)} tie!` : `${winners[0]} ${winners[0] === "You" ? "win" : "wins"}!`) : `Hole ${shown.hole + 1}`}>
            <Scores play={scores} seats={state.seats} ballOf={ballOf} />
            {over && (
              <button type="button" onClick={onDone} className={`${mainButton} mt-5`}>
                Back to the room
              </button>
            )}
          </Panel>
        )}
        {asking && (
          <Panel title="Leave the game?">
            <p className="mt-2">{hosting ? "You're the host: the game ends and the room closes for everyone." : "You leave the room too. The others play on."}</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => setAsking(false)} className={mainButton}>
                Keep playing
              </button>
              <button type="button" onClick={() => room.leave()} className={sideButton}>
                Leave
              </button>
            </div>
          </Panel>
        )}
      </div>
    </FullScreen>
  );
}

/** GOLF-5: where the shot goes, and how hard. */
function Arrow({ at, aim }: { at: Spot; aim: GolfAim }) {
  const long = 16 + aim.power * 90;
  return (
    <span data-testid="aim" className="pointer-events-none absolute" style={{ left: u(at.x), top: u(at.y - 6), width: u(long), height: u(12), transform: `rotate(${aim.angle}rad)`, transformOrigin: "0 50%", zIndex: 500 }}>
      <svg viewBox={`0 0 ${long} 12`} className="h-full w-full overflow-visible" aria-hidden="true">
        <path d={`M9 6 L${long - 9} 4 L${long - 9} 0.5 L${long} 6 L${long - 9} 11.5 L${long - 9} 8 Z`} fill="#fff" stroke="#34241c" strokeWidth={1.2} strokeLinejoin="round" />
      </svg>
      <span className="absolute rounded bg-bark/80 px-1 text-xs font-bold text-white" style={{ right: 0, bottom: "110%", transform: `rotate(${-aim.angle}rad)` }}>
        {Math.round(aim.power * 100)}%
      </span>
    </span>
  );
}

/** GOLF-7: what's left of the turn. */
function Clock({ clock, seconds }: { clock: { from: number; until: number } | null; seconds: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!clock) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [clock]);
  const left = clock ? Math.min(seconds, Math.max(0, Math.ceil((clock.until - Date.now()) / 1000))) : seconds;
  return (
    <span role="timer" aria-label={`${left} seconds left`} className={`tabular-nums ${clock ? "" : "opacity-0"} ${left <= 5 ? "text-red-700" : ""}`}>
      {left}s
    </span>
  );
}
