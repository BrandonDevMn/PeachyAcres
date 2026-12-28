import { scaleOf } from "../../frame";
import { balance } from "@shared/balance";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { type CarromAim, type CarromMove, type CarromPlay, TEAM_NAMES, type Team, colorOf, foul, leftOf, shotOf, winnerOf } from "../../carrom/game";
import { SIZE, STEP, STRIKER, type Slide, type Spot, freeAlong, kindOf, shoot, step, strikerAt, turned } from "../../carrom/physics";
import { CARROM_PICTURES, CHESS_PICTURES } from "../../icons";
import { calm } from "../../motion";
import type { GameScreenProps } from "../../rooms/games";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { Shout, useFrames } from "../miniGames/shared";
import { AskToLeave, Clock, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton } from "../rooms/ui";

// Carrom on the screen, docs/design/carrom.md (CARROM-6, CARROM-11, CARROM-12, CARROM-14, CARROM-15). Everything is kept as the bottom of
// the board sees it, and turned to whoever's phone this is.

const C = balance.carrom;
/** A drag this long, in points, is full power; one this short is no shot. */
const FULL_DRAG = 170;
const NO_DRAG = 14;
/** How often the others are sent the aim. */
const SHOW_MS = 90;
const CALL_MS = 1100;
const share = (n: number) => `${(n / SIZE) * 100}%`;
const SEEN = { along: 0, angle: null, power: 0 } as const;

export default function CarromScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, replay, showing, clock, lost } = view;
  const latest = (state.play ?? state.last) as CarromPlay;
  /** What's on the board now: behind `latest` while a shot goes on. */
  const [shown, setShown] = useState<CarromPlay>(latest);
  const [rolling, setRolling] = useState(false);
  const [striker, setStriker] = useState<string | null>(null);
  const [call, setCall] = useState<({ text: string; key: number } & Spot) | null>(null);
  const [along, setAlong] = useState(0);
  const [drag, setDrag] = useState<{ angle: number; power: number } | null>(null);
  const [asking, setAsking] = useState(false);
  const roll = useRef<{ slide: Slide; move: CarromMove; color: string; owed: number } | null>(null);
  const things = useRef(new Map<number, HTMLElement>());
  const now = useRef(latest);
  now.current = latest;
  const seatOf = (id: string | undefined) => state.seats.find((s) => s.id === id);
  const strikerOf = (id: string) => CARROM_PICTURES.strikers[state.picks[id] as keyof typeof CARROM_PICTURES.strikers];
  // CARROM-11: whoever watches sits at the bottom too.
  const mySide = latest.sides[me] ?? 0;
  const back = (4 - mySide) % 4;

  const put = useCallback(
    (id: number, spot: Spot, there = true) => {
      const el = things.current.get(id);
      if (!el) return;
      if (there) {
        const at = turned(spot, back);
        const r = id === STRIKER ? C.strikerRadius : C.pieceRadius;
        el.style.left = share(at.x - r);
        el.style.top = share(at.y - r);
      }
      el.style.opacity = there ? "1" : "0";
      el.style.transform = there || calm() ? "" : "scale(0.5)";
      el.style.transition = there || calm() ? "" : "opacity 0.2s, transform 0.2s";
    },
    [back],
  );

  // A move by anyone: it's played here as it was there (CARROM-12).
  const lastKey = useRef(replay?.key ?? 0);
  useEffect(() => {
    if (!replay || replay.key === lastKey.current) return;
    lastKey.current = replay.key;
    setDrag(null);
    const before = replay.before as CarromPlay | null;
    const move = replay.move as CarromMove | null;
    if (!before || !move) return setShown(now.current);
    setShown(before);
    setStriker(replay.seat);
    roll.current = { slide: shoot(before.pieces, strikerAt(before.sides[replay.seat]!, move.along), move.angle, move.power), move, color: colorOf(before, before.teams[replay.seat]!), owed: 0 };
    setRolling(true);
  }, [replay]);
  // Anything else that changed: someone left, or this phone just came back.
  useEffect(() => {
    if (!roll.current) setShown(now.current);
  }, [state.play, state.last]);

  useFrames(rolling, (seconds) => {
    const r = roll.current;
    if (!r) return;
    r.owed += seconds;
    while (r.owed >= STEP && r.slide.moving) {
      r.owed -= STEP;
      step(r.slide);
      for (const e of r.slide.events) {
        put(e.id, e, false);
        const kind = e.id === STRIKER ? null : kindOf(e.id);
        const text = kind === null ? "Foul!" : kind === "queen" ? "Queen!" : kind === r.color ? "In!" : "Wrong color!";
        setCall({ text, ...turned(e, back), key: r.slide.steps });
      }
    }
    for (const p of r.slide.pieces) put(p.id, p);
    if (r.slide.moving) return;
    roll.current = null;
    // The shooter's ending, not this phone's (CARROM-12).
    if (foul(r.move)) setCall({ text: "Foul!", x: SIZE / 2, y: SIZE / 2, key: r.slide.steps + 1 });
    window.setTimeout(() => {
      setRolling(false);
      setStriker(null);
      setShown(now.current);
    }, 300);
  });

  useEffect(() => {
    if (!call) return;
    const timer = window.setTimeout(() => setCall(null), CALL_MS);
    return () => window.clearTimeout(timer);
  }, [call]);

  const over = latest.at < 0;
  const settled = !rolling && shown === latest;
  const turn = settled && !over ? latest.turns[latest.at]! : null;
  const myTurn = turn === me && !lost;
  const aim: CarromAim = turn === me ? { along, angle: drag?.angle ?? null, power: drag?.power ?? 0 } : showing && showing.seat === turn ? (showing.show as CarromAim) : SEEN;
  const stands = turn ? freeAlong(latest.pieces, latest.sides[turn]!, aim.along) : 0;
  const strikerSpot = turn ? strikerAt(latest.sides[turn]!, stands) : null;

  useEffect(() => {
    if (rolling) return;
    for (const p of shown.pieces) put(p.id, p);
    if (strikerSpot) put(STRIKER, strikerSpot);
  });

  // CARROM-6: the drag, from anywhere but the slider.
  const from = useRef<{ x: number; y: number; id: number } | null>(null);
  const sent = useRef(0);
  const tell = (what: CarromAim) => {
    if (Date.now() - sent.current < SHOW_MS) return;
    sent.current = Date.now();
    room.show(what);
  };
  const aimOf = (e: PointerEvent) => {
    const dx = from.current!.x - e.clientX;
    const dy = from.current!.y - e.clientY;
    const long = Math.hypot(dx, dy) / scaleOf(e.currentTarget as Element);
    return long < NO_DRAG ? null : { angle: Math.atan2(dy, dx) + (mySide * Math.PI) / 2, power: Math.min(1, long / FULL_DRAG) };
  };
  const down = (e: PointerEvent) => {
    if (!myTurn || from.current || (e.target as Element).closest("button, [role=slider]")) return;
    from.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const drags = (e: PointerEvent) => {
    if (!from.current || e.pointerId !== from.current.id || !myTurn) return;
    const next = aimOf(e);
    setDrag(next);
    if (next) tell({ along: stands, ...next });
  };
  const up = (e: PointerEvent, shot: boolean) => {
    if (!from.current || e.pointerId !== from.current.id) return;
    const next = shot ? aimOf(e) : null;
    from.current = null;
    setDrag(null);
    if (next && myTurn) room.move(shotOf(latest, me, stands, next.angle, next.power));
  };
  const slideTo = (to: number) => {
    const next = Math.min(1, Math.max(-1, to));
    setAlong(next);
    tell({ along: next, angle: null, power: 0 });
  };

  const turnSeat = seatOf(turn ?? undefined);
  const status = lost ? "Reconnecting…" : !turnSeat ? "" : turnSeat.away ? `${turnSeat.userName} is reconnecting` : turn === me ? (drag ? "Let go to shoot" : latest.cover === me ? "Cover the queen: sink one of yours" : "Your turn: slide, then drag back") : `${turnSeat.userName}'s turn`;
  const winner = winnerOf(latest);
  const teamOf = (t: Team) => [...new Set(shown.turns)].filter((id) => shown.teams[id] === t);
  const nameOf = (t: Team) => teamOf(t).flatMap((id) => seatOf(id)?.userName ?? []).join(" and ") || TEAM_NAMES[t];
  const title = () => {
    const team = winner!;
    const two = teamOf(team).length > 1;
    if (latest.teams[me] === team) return two ? "Your team wins!" : "You win!";
    return `${nameOf(team)} ${two ? "win" : "wins"}!`;
  };
  /** How it was won: CARROM-5, CARROM-10, CARROM-19, CARROM-20. */
  const how = (): string => {
    const loser: Team = winner === 0 ? 1 : 0;
    if (latest.gone !== null) return "Nobody is left on the other side";
    if (latest.won?.why === "early") return `${latest.teams[me] === loser ? "Your side's" : `${nameOf(loser)}'s`} last piece went in before the queen was covered`;
    if (latest.won?.why === "given") return `The other side sank the last ${colorOf(latest, winner!)} piece`;
    return `Every ${colorOf(latest, winner!)} piece is in, and the queen is covered`;
  };
  const myTeam = latest.teams[me];
  const who = striker ?? turn;

  return (
    <FullScreen label="Carrom" closer={false} onClose={() => (over ? onDone() : setAsking(true))}>
      <div
        data-testid="carrom"
        onPointerDown={down}
        onPointerMove={drags}
        onPointerUp={(e) => up(e, true)}
        onPointerCancel={(e) => up(e, false)}
        className="absolute inset-0 flex touch-none select-none flex-col gap-2 bg-[#7a4524] bg-cover bg-center pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.75rem)]"
        style={{ backgroundImage: `url(${CHESS_PICTURES.table})` }}
      >
        <div className="flex gap-2 px-3">
          {([0, 1] as const).map((t) => (
            <section key={t} aria-label={TEAM_NAMES[t]} className={`min-w-0 flex-1 rounded-xl border-t-4 bg-card/95 p-2 ${t ? "border-teal-600" : "border-orange-500"}`}>
              <p className="flex items-center justify-between gap-1 px-1 font-bold">
                <span className="flex items-center gap-1.5 text-xl tabular-nums">
                  <img src={CARROM_PICTURES.pieces[colorOf(shown, t)]} alt={colorOf(shown, t)} className="h-6 w-6" />
                  {leftOf(shown, t)}
                  <span className="text-sm text-bark/70"> left</span>
                  {shown.covered === t && <img src={CARROM_PICTURES.pieces.queen} alt="has the queen" className="h-5 w-5" />}
                </span>
                {turn && latest.teams[turn] === t && <Clock clock={clock} seconds={C.turnSeconds} />}
              </p>
              {shown.owes[t] > 0 && <p className="px-1 text-xs font-semibold text-red-700">Owes {shown.owes[t]}</p>}
              <ul className="mt-1 flex gap-1">
                {teamOf(t).map((id) => {
                  const seat = seatOf(id);
                  return (
                    seat && (
                      <li key={id} aria-current={turn === id ? "true" : undefined} className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-xs font-semibold ${turn === id ? "bg-peach-600 text-white" : ""}`}>
                        <Portrait seat={seat} badge={strikerOf(id)} className="h-9 w-9 shrink-0" />
                        <span className="min-w-0 truncate">{shortName(seat, me)}</span>
                      </li>
                    )
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center px-1 [container-type:size]">
          <div role="img" aria-label="Carrom board" className="relative aspect-square w-[min(100cqw,100cqh)] [container-type:inline-size]">
            <img src={CARROM_PICTURES.board} alt="" draggable={false} className="absolute inset-0 h-full w-full rounded-xl shadow-[0_4px_14px_4px_rgba(0,0,0,0.45)]" />
            {shown.pieces.map((p) => (
              <img
                key={p.id}
                ref={(el) => void (el ? things.current.set(p.id, el) : things.current.delete(p.id))}
                data-testid={`piece-${p.id}`}
                src={CARROM_PICTURES.pieces[kindOf(p.id)]}
                alt=""
                draggable={false}
                className="absolute rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
                style={{ width: share(C.pieceRadius * 2) }}
              />
            ))}
            {who && (
              <img
                key={`striker-${who}`}
                ref={(el) => void (el ? things.current.set(STRIKER, el) : things.current.delete(STRIKER))}
                data-testid="striker"
                src={strikerOf(who)}
                alt=""
                draggable={false}
                className="absolute z-10 rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.8),0_2px_4px_rgba(0,0,0,0.5)]"
                style={{ width: share(C.strikerRadius * 2) }}
              />
            )}
            {strikerSpot && aim.angle !== null && <Arrow at={turned(strikerSpot, back)} angle={aim.angle - (mySide * Math.PI) / 2} power={aim.power} />}
            {call && (
              <span key={call.key} className="pointer-events-none absolute z-30 w-max -translate-x-1/2 -translate-y-1/2" style={{ left: share(Math.min(340, Math.max(60, call.x))), top: share(Math.min(350, Math.max(50, call.y))) }}>
                <Shout>{call.text}</Shout>
              </span>
            )}
          </div>
        </div>
        <div className="flex h-16 items-center gap-3 px-3">
          {myTeam !== undefined && (
            <p className="flex shrink-0 flex-col items-center rounded-xl bg-card/90 px-2 py-1 text-xs font-bold leading-tight">
              Yours
              <img src={CARROM_PICTURES.pieces[colorOf(latest, myTeam)]} alt={colorOf(latest, myTeam)} className="h-7 w-7" />
            </p>
          )}
          {myTeam !== undefined && <Slider along={myTurn ? stands : along} picture={strikerOf(me)} on={myTurn} onSlide={slideTo} />}
        </div>
        <div className="flex h-14 items-center gap-3 px-3">
          <LeaveButton onClick={() => setAsking(true)} />
          <RulesButton page="how:carrom" clock={myTurn && <Clock clock={clock} seconds={C.turnSeconds} />} />
          <p role="status" className="min-w-0 flex-1 rounded-xl bg-card/90 px-3 py-2 text-center text-sm font-semibold empty:invisible">
            {status}
          </p>
          {myTeam === undefined && <p className="rounded-xl bg-card/90 px-3 py-2 text-sm font-semibold">Watching</p>}
        </div>
        {over && settled && !asking && (
          <Panel title={title()}>
            <p className="mt-2 text-lg font-semibold">{how()}</p>
            <button type="button" onClick={onDone} className={`${mainButton} mt-5`}>
              Back to the room
            </button>
          </Panel>
        )}
        {asking && <AskToLeave room={room} hosting={hosting} onStay={() => setAsking(false)} />}
      </div>
    </FullScreen>
  );
}

/** CARROM-6: slides the striker along its line. A finger anywhere on it, or the arrow keys. */
function Slider({ along, picture, on, onSlide }: { along: number; picture: string; on: boolean; onSlide: (to: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const holding = useRef<number | null>(null);
  const move = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    onSlide(((e.clientX - box.left) / box.width) * 2 - 1);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key];
    if (on && by) onSlide(along + by);
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Slide your striker"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(along * 100)}
      aria-disabled={!on}
      onKeyDown={keys}
      onPointerDown={(e) => {
        if (!on) return;
        holding.current = e.pointerId;
        move(e);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // The finger is already gone: nothing to follow.
        }
      }}
      onPointerMove={(e) => on && holding.current === e.pointerId && move(e)}
      onPointerUp={() => (holding.current = null)}
      onPointerCancel={() => (holding.current = null)}
      className={`h-14 min-w-0 flex-1 touch-none rounded-full border-4 border-[#8a3a20] bg-[#f6c98a] px-7 shadow-inner ${on ? "" : "opacity-60"}`}
    >
      <div ref={track} className="relative h-full">
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-bark/40" />
        <img src={picture} alt="" draggable={false} className="absolute top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md" style={{ left: `${(along + 1) * 50}%` }} />
      </div>
    </div>
  );
}

/** CARROM-6: where the shot goes, and how hard. */
function Arrow({ at, angle, power }: { at: Spot; angle: number; power: number }) {
  const long = 22 + power * 95;
  return (
    <span data-testid="aim" className="pointer-events-none absolute z-20" style={{ left: share(at.x), top: share(at.y - 7), width: share(long), height: share(14), transform: `rotate(${angle}rad)`, transformOrigin: "0 50%" }}>
      <svg viewBox={`0 0 ${long} 14`} className="h-full w-full overflow-visible" aria-hidden="true">
        <path d={`M14 7 L${long - 11} 4.5 L${long - 11} 0.5 L${long} 7 L${long - 11} 13.5 L${long - 11} 9.5 Z`} fill="#fff" stroke="#34241c" strokeWidth={1.4} strokeLinejoin="round" />
      </svg>
      <span className="absolute rounded bg-bark/80 px-1 text-xs font-bold text-white" style={{ right: 0, bottom: "110%", transform: `rotate(${-angle}rad)` }}>
        {Math.round(power * 100)}%
      </span>
    </span>
  );
}
