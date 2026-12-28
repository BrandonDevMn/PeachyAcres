import { scaleOf } from "../../frame";
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import { CHESS, type ChessPlay, PROMOTIONS, sideOfSeat } from "../../chess/game";
import { type Promotion, type Side, type Step, inCheck, kindOf, kingAt, other, sideOf, squareName, steps } from "../../chess/rules";
import { CHESS_PICTURES } from "../../icons";
import { calm } from "../../motion";
import type { GameScreenProps } from "../../rooms/games";
import type { Seat } from "../../rooms/room";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { AskToLeave, Clock, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton, sideButton } from "../rooms/ui";

// Chess on the screen, docs/design/chess.md (CHESS-3, CHESS-6 to CHESS-9, CHESS-11 to CHESS-13).

const NAME = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" } as const;
const SIDE = { w: "White", b: "Black" } as const;
const pictureOf = (piece: string) => CHESS_PICTURES[sideOf(piece) === "w" ? "light" : "dark"][kindOf(piece)];
/** A finger moved less than this is a tap. */
const TAP = 8;
/** How long the last position is seen before the end card. */
const END_MS = 900;
const WORTH = "qrbnp";

/** One player: who, what they've taken (CHESS-9), and their clock. */
function Strip({ seat, side, play, me, view }: { seat: Seat | undefined; side: Side; me: string; play: ChessPlay } & Pick<GameScreenProps, "view">) {
  const taken = [...play.taken].filter((p) => sideOf(p) === other(side)).sort((a, b) => WORTH.indexOf(kindOf(a)) - WORTH.indexOf(kindOf(b)));
  const turn = !play.end && play.now.side === side;
  return (
    <div aria-label={SIDE[side]} role="group" className={`flex items-center gap-3 rounded-xl p-1.5 ${turn ? "bg-peach-600 text-white" : "bg-card/90"}`}>
      {seat ? <Portrait seat={seat} badge={CHESS_PICTURES[side === "w" ? "light" : "dark"].p} className="h-11 w-11 shrink-0" /> : <span className="h-11 w-11" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{seat ? shortName(seat, me) : "Left"}</span>
        <span role="img" aria-label={taken.length ? `Took ${taken.map((p) => NAME[kindOf(p)]).join(", ")}` : "Took nothing"} className="flex h-5">
          {taken.map((p, i) => (
            <img key={i} src={pictureOf(p)} alt="" className="-mr-2 h-5 w-5" />
          ))}
        </span>
      </span>
      {turn && (
        <span className="rounded-lg bg-card px-2 py-1 text-lg font-bold text-bark">
          <Clock clock={view.clock} seconds={CHESS.turnSeconds} />
        </span>
      )}
    </div>
  );
}

export default function ChessScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, lost } = view;
  const play = (state.play ?? state.last) as ChessPlay;
  const { now, last, end } = play;
  const mySide = sideOfSeat(play, me);
  const [picked, setPicked] = useState<number | null>(null);
  const [dragging, setDragging] = useState<{ from: number; dx: number; dy: number } | null>(null);
  const [promoting, setPromoting] = useState<Pick<Step, "from" | "to"> | null>(null);
  const [asking, setAsking] = useState<"leave" | "resign" | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const down = useRef<{ at: number; x: number; y: number; id: number; moved: boolean } | null>(null);
  /** The move the player dragged there themselves: it needs no sliding. */
  const dropped = useRef(-1);
  const seatOf = (id: string) => state.seats.find((s) => s.id === id);

  const myTurn = !end && mySide === now.side && !lost;
  const ways = myTurn ? steps(now) : [];
  const from = dragging?.from ?? picked;
  const targets = new Set(ways.filter((s) => s.from === from).map((s) => s.to));

  // Whatever was picked belongs to the move before.
  useEffect(() => {
    setPicked(null);
    setPromoting(null);
    setDragging(null);
    down.current = null;
    setAsking((a) => (a === "resign" ? null : a));
  }, [state.moves]);
  useEffect(() => {
    if (!end) return;
    const timer = window.setTimeout(() => setShowEnd(true), END_MS);
    return () => window.clearTimeout(timer);
  }, [end]);

  const go = (step: Pick<Step, "from" | "to">, dragged: boolean) => {
    if (dragged) dropped.current = state.moves + 1;
    // CHESS-3.
    if (ways.some((s) => s.from === step.from && s.to === step.to && s.promote)) return setPromoting(step);
    room.move(step);
  };
  const promote = (to: Promotion) => promoting && room.move({ ...promoting, promote: to });

  const tap = (at: number) => {
    if (down.current?.moved || !myTurn || promoting) return;
    if (picked !== null && targets.has(at)) return go({ from: picked, to: at }, false);
    setPicked(sideOf(now.board[at]!) === mySide && at !== picked ? at : null);
  };
  // CHESS-8: Black's phone has the board turned around.
  const turned = mySide === "b";
  const seen = (at: number) => (turned ? 63 - at : at);
  const squareUnder = (e: PointerEvent): number | null => {
    const box = board.current!.getBoundingClientRect();
    const c = Math.floor(((e.clientX - box.left) / box.width) * 8);
    const r = Math.floor(((e.clientY - box.top) / box.height) * 8);
    return c < 0 || c > 7 || r < 0 || r > 7 ? null : seen(r * 8 + c);
  };
  const press = (e: PointerEvent, at: number) => {
    if (down.current && !down.current.moved && down.current.id !== e.pointerId) return;
    down.current = { at, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  };
  const drags = (e: PointerEvent) => {
    const d = down.current;
    if (!d || d.id !== e.pointerId || !myTurn || promoting || sideOf(now.board[d.at]!) !== mySide || e.buttons === 0) return;
    const scale = scaleOf(board.current);
    const [dx, dy] = [(e.clientX - d.x) / scale, (e.clientY - d.y) / scale];
    if (!d.moved && Math.hypot(dx, dy) < TAP) return;
    d.moved = true;
    setPicked(null);
    setDragging({ from: d.at, dx, dy });
  };
  const drop = (e: PointerEvent, kept: boolean) => {
    if (!dragging || down.current?.id !== e.pointerId) return;
    const to = kept ? squareUnder(e) : null;
    setDragging(null);
    if (to !== null && targets.has(to)) go({ from: dragging.from, to }, true);
  };

  const checked = inCheck(now, now.side) ? kingAt(now.board, now.side) : -1;
  const turnSeat = seatOf(play.seats[now.side]);
  const status = lost
    ? "Reconnecting…"
    : end || !turnSeat
      ? ""
      : turnSeat.away
        ? `${turnSeat.userName} is reconnecting`
        : `${checked >= 0 ? "Check! " : ""}${mySide === now.side ? "Your turn" : `${turnSeat.userName}'s turn`}`;
  const below: Side = mySide ?? "w";
  const winner = end?.winner ? play.seats[end.winner] : null;
  const slide = (at: number): CSSProperties | undefined => {
    if (!last || last.to !== at || calm() || dropped.current === state.moves) return undefined;
    const [a, b] = [seen(last.from), seen(at)];
    return { "--dx": `${((a % 8) - (b % 8)) * 100}%`, "--dy": `${(Math.floor(a / 8) - Math.floor(b / 8)) * 100}%` } as CSSProperties;
  };

  return (
    <FullScreen label="Chess" closer={false} onClose={() => (end ? onDone() : setAsking("leave"))}>
      <div
        data-testid="chess"
        onPointerMove={drags}
        onPointerUp={(e) => drop(e, true)}
        onPointerCancel={(e) => drop(e, false)}
        className="absolute inset-0 flex touch-none select-none flex-col gap-2 bg-[#7a4524] bg-cover bg-center pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.75rem)]"
        style={{ backgroundImage: `url(${CHESS_PICTURES.table})` }}
      >
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
          <div className="px-3">
            <Strip seat={seatOf(play.seats[other(below)])} side={other(below)} me={me} play={play} view={view} />
          </div>
          <div className="flex min-h-0 shrink items-center justify-center px-1">
            <div ref={board} role="group" aria-label="Board" className="grid aspect-square w-full max-w-[min(100%,calc(100*var(--vh,1dvh)-20rem))] grid-cols-8 grid-rows-8 rounded-sm shadow-[0_0_0_4px_#4a2414,0_4px_14px_4px_rgba(0,0,0,0.45)]">
              {Array.from({ length: 64 }, (_, i) => {
                const at = seen(i);
                const piece = now.board[at]!;
                const dark = (Math.floor(at / 8) + (at % 8)) % 2 === 1;
                const moving = dragging?.from === at;
                const style = slide(at);
                return (
                  <button
                    key={at}
                    type="button"
                    aria-label={`${squareName(at)}${piece === "." ? "" : `, ${SIDE[sideOf(piece)!]} ${NAME[kindOf(piece)]}`}${targets.has(at) ? ", can go here" : ""}`}
                    aria-pressed={from === at}
                    onPointerDown={(e) => press(e, at)}
                    onClick={() => tap(at)}
                    className="relative touch-none bg-[length:800%_800%]"
                    style={{ backgroundImage: `url(${CHESS_PICTURES.square[dark ? "dark" : "light"]})`, backgroundPosition: `${((i % 8) / 7) * 100}% ${(Math.floor(i / 8) / 7) * 100}%`, zIndex: moving ? 20 : style ? 10 : undefined }}
                  >
                    {(last?.from === at || last?.to === at) && <span data-testid="last-move" className="absolute inset-0 bg-yellow-300/45" />}
                    {from === at && <span className="absolute inset-0 bg-lime-400/60" />}
                    {checked === at && <span data-testid="check" className="absolute inset-0 bg-[radial-gradient(circle,rgba(220,38,38,0.95)_20%,transparent_75%)]" />}
                    {piece !== "." && (
                      <img
                        key={style ? state.moves : "still"}
                        src={pictureOf(piece)}
                        alt=""
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 h-full w-full ${style ? "chess-slide" : ""} ${moving ? "drop-shadow-lg" : ""}`}
                        style={moving ? { transform: `translate(${dragging.dx}px, ${dragging.dy - 18}px) scale(1.35)` } : style}
                      />
                    )}
                    {targets.has(at) && <span data-testid="target" className={`absolute rounded-full ${piece === "." ? "inset-[34%] bg-bark/45" : "inset-[4%] border-4 border-bark/45"}`} />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="px-3">
            <Strip seat={seatOf(play.seats[below])} side={below} me={me} play={play} view={view} />
          </div>
        </div>
        <div className="flex h-14 items-center gap-3 px-3">
          <LeaveButton onClick={() => setAsking("leave")} />
          <RulesButton page="how:chess" clock={myTurn && <Clock clock={view.clock} seconds={CHESS.turnSeconds} />} />
          <p role="status" className="line-clamp-2 min-w-0 flex-1 rounded-xl bg-card/90 px-2 py-1.5 text-center text-sm font-semibold leading-tight empty:invisible">
            {status}
          </p>
          {mySide ? (
            <button type="button" disabled={!myTurn} onClick={() => setAsking("resign")} className="min-h-11 rounded-xl bg-card px-4 font-semibold text-peach-600 shadow-sm active:bg-peach-100 disabled:opacity-60">
              Resign
            </button>
          ) : (
            <p className="rounded-xl bg-card/90 px-3 py-2 text-sm font-semibold">Watching</p>
          )}
        </div>
        {promoting && mySide && (
          <Panel title="What does your pawn become?">
            <div className="mt-4 grid grid-cols-4 gap-2">
              {PROMOTIONS.map((p) => (
                <button key={p} type="button" onClick={() => promote(p)} className="flex flex-col items-center gap-1 rounded-xl bg-peach-100 p-2 text-sm font-semibold capitalize active:bg-peach-200">
                  <img src={CHESS_PICTURES[mySide === "w" ? "light" : "dark"][p]} alt="" className="h-14 w-14" />
                  {NAME[p]}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => (setPromoting(null), setPicked(null))} className={`${sideButton} mt-4`}>
              Take it back
            </button>
          </Panel>
        )}
        {asking === "resign" && myTurn && (
          <Panel title="Resign?">
            <p className="mt-2">You lose this game.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => setAsking(null)} className={mainButton}>
                Keep playing
              </button>
              <button type="button" onClick={() => room.move({ resign: true })} className={sideButton}>
                Resign
              </button>
            </div>
          </Panel>
        )}
        {end && showEnd && asking !== "leave" && (
          <Panel title={!winner ? "It's a draw" : winner === me ? "You win!" : `${seatOf(winner)?.userName ?? SIDE[end.winner!]} wins!`}>
            <p className="mt-2 text-lg font-semibold">{end.why}</p>
            <button type="button" onClick={onDone} className={`${mainButton} mt-5`}>
              Back to the room
            </button>
          </Panel>
        )}
        {asking === "leave" && <AskToLeave room={room} hosting={hosting} onStay={() => setAsking(null)} rest={mySide && !end ? "You lose this game." : "The others stay."} />}
      </div>
    </FullScreen>
  );
}
