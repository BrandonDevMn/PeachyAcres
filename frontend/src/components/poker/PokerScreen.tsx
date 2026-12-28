import { balance } from "@shared/balance";
import type { Card } from "@shared/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CHESS_PICTURES, POKER_PICTURES } from "../../icons";
import { type HandEnd, POKER, type PokerMove, type PokerPlay, blindsOf, choices, endSeconds, inHand, potOf, roundsOf, winnerOf } from "../../poker/game";
import { type HANDS, nameOf as handName, scoreOf } from "../../poker/hands";
import type { GameScreenProps } from "../../rooms/games";
import { CardBack, CardFront } from "../PlayingCard";
import { RANK_NAME, SUIT_NAME } from "../cards";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { AskToLeave, Clock, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton } from "../rooms/ui";

// Poker on the screen, docs/design/poker.md (POKER-4, POKER-5, POKER-7, POKER-9, POKER-11, POKER-12, POKER-15, POKER-16).

const P = balance.poker;
const spoken = (cards: readonly Card[]) => cards.map((c) => `${RANK_NAME[c.rank]} of ${SUIT_NAME[c.suit]}`).join(", ");

/** After "wins 24 with". */
const WITH: Record<(typeof HANDS)[number], string> = {
  "High card": "the highest card",
  Pair: "a pair",
  "Two pair": "two pair",
  "Three of a kind": "three of a kind",
  Straight: "a straight",
  Flush: "a flush",
  "Full house": "a full house",
  "Four of a kind": "four of a kind",
  "Straight flush": "a straight flush",
};

/** Cards side by side, read aloud as one. */
const Cards = ({ cards, label, width }: { cards: readonly Card[]; label: string; width: string }) => (
  <span role="img" aria-label={`${label}: ${spoken(cards)}`} className="flex gap-[1px]">
    {cards.map((c) => (
      <span key={`${c.rank}${c.suit}`} className="poker-in block" style={{ width }}>
        <CardFront card={c} />
      </span>
    ))}
  </span>
);

const At = ({ x, y, z, children }: { x: number; y: number; z?: number; children: ReactNode }) => (
  <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%`, zIndex: z }}>
    {children}
  </div>
);

export default function PokerScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, replay, clock, lost } = view;
  // POKER-12: the host's phone has everyone's cards. Its screen is drawn from what its own player may see.
  const play = POKER.seenBy!((state.play ?? state.last) as PokerPlay, me);
  /** The hand that just ended, while it's shown, and how many of the table's cards are up. */
  const [ending, setEnding] = useState<HandEnd | null>(null);
  const [up, setUp] = useState(5);
  const [to, setTo] = useState(0);
  const [sent, setSent] = useState(false);
  const [asking, setAsking] = useState(false);
  const seatOf = (id: string) => state.seats.find((s) => s.id === id);
  const winner = winnerOf(play);

  // A move that ended a hand: how it ended stays up for as long as the host's phone waits.
  const lastKey = useRef(replay?.key ?? 0);
  useEffect(() => {
    if (!replay || replay.key === lastKey.current) return;
    lastKey.current = replay.key;
    const before = replay.before as PokerPlay | null;
    if (!before || play.ends.length === 0) return setEnding(null);
    const timers: number[] = [];
    let from = 0;
    const later = (seconds: number, then: () => void) => void (seconds === 0 ? then() : timers.push(window.setTimeout(then, seconds * 1000)));
    for (const end of play.ends) {
      later(from, () => (setEnding(end), setUp(end.bet)));
      const rounds = roundsOf(end);
      for (let i = 1; i <= rounds; i++) later(from + i * P.dealSeconds, () => setUp(end.table.length - rounds + i));
      from += endSeconds(end);
    }
    later(from, () => setEnding(null));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each move
  }, [replay]);

  const myTurn = !ending && play.turn === me && !lost && !sent;
  const { call, raise } = choices(play, me);
  const amount = raise ? Math.min(raise.to, Math.max(raise.from, to)) : 0;
  useEffect(() => {
    setSent(false);
    setTo(0);
  }, [state.play]);
  const act = (move: PokerMove) => {
    if (!myTurn) return;
    // A friend's phone hears from the host's what comes of it.
    if (room.move(move) && !hosting) setSent(true);
  };

  const pot = potOf(play);
  const table = ending ? ending.table.slice(0, up) : play.table;
  const told = ending && up >= ending.table.length;
  const still = ending ? Object.keys(ending.shown) : inHand(play);
  const mine = ending ? ending.shown[me] : play.cards[me];
  /** POKER-11: what they make with the table's cards that are up. */
  const have = mine && !play.folded.includes(me) ? handName(scoreOf([...mine, ...table])) : null;
  const out = play.seats.includes(me) && play.chips[me] === 0 && !(me in play.cards) && !ending?.shown[me];

  const nameOf = (id: string) => (id === me ? "You" : (seatOf(id)?.userName ?? "Someone who left"));
  const says = (): string => {
    if (lost) return "Reconnecting…";
    if (ending) {
      if (!told) return "All in";
      return ending.wins.map((w) => `${nameOf(w.seat)} ${w.seat === me ? "win" : "wins"} ${w.chips}${w.name ? ` with ${WITH[w.name]}` : ""}`).join(". ");
    }
    if (winner || !play.turn) return "";
    if (play.turn === me) return "Your turn";
    const who = seatOf(play.turn);
    return `${out ? "You're out. " : ""}${who ? (who.away ? `${who.userName} is reconnecting` : `${who.userName}'s turn`) : ""}`;
  };

  // Everyone around the table, this phone's player at the bottom.
  const at = Math.max(0, play.seats.indexOf(me));
  const around = [...play.seats.slice(at), ...play.seats.slice(0, at)];
  const place = (i: number) => {
    const turn = (i / around.length) * 2 * Math.PI;
    const [x, y] = [-Math.sin(turn), Math.cos(turn)];
    // A bet lies between its player and the middle, but never on the table's cards.
    const by = 50 + y * 28;
    return { x: 50 + x * 42, y: 50 + y * 43, bx: 50 + x * (Math.abs(y) < 0.3 ? 27 : 18), by: by > 34 && by < 47 ? 32 : by >= 47 && by < 62 ? 62 : by };
  };
  const presets = raise
    ? ([
        ["Min", raise.from],
        ["½ pot", play.toCall + Math.round((pot + call) / 2)],
        ["Pot", play.toCall + pot + call],
        ["All in", raise.to],
      ] as const)
    : [];
  const [small, big] = blindsOf(ending ? ending.hand : Math.max(1, play.hand));

  return (
    <FullScreen label="Poker" closer={false} onClose={() => (winner ? onDone() : setAsking(true))}>
      <div
        data-testid="poker"
        className="absolute inset-0 flex select-none flex-col gap-1.5 overflow-hidden bg-[#7a4524] bg-cover bg-center pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.5rem)]"
        style={{ backgroundImage: `url(${CHESS_PICTURES.table})` }}
      >
        <div className="flex items-center gap-2 px-3">
          <LeaveButton onClick={() => setAsking(true)} />
          <RulesButton page="how:poker" clock={myTurn && <Clock clock={clock} seconds={P.turnSeconds} />} />
          <p className="flex min-h-11 flex-1 items-center justify-between rounded-xl bg-card/90 px-3 text-sm font-bold">
            <span>
              Hand {ending ? ending.hand : play.hand} · Blinds {small} / {big}
            </span>
            <Clock clock={!ending && play.turn ? clock : null} seconds={P.turnSeconds} />
          </p>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="relative aspect-[1000/1542] w-[min(96cqw,64.8cqh)] [container-type:inline-size]">
            <img src={POKER_PICTURES.table} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
            {!ending && pot > 0 && (
              <At x={50} y={36}>
                <p className="rounded-full bg-black/45 px-3 py-0.5 text-sm font-bold text-white">Pot {pot}</p>
              </At>
            )}
            <At x={50} y={47}>
              <div role="img" aria-label={table.length ? `On the table: ${spoken(table)}` : "No cards on the table yet"} className="flex gap-[1cqw]">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className="block w-[12.6cqw]">
                    {table[i] ? (
                      <span key={`${table[i].rank}${table[i].suit}`} className="poker-in block">
                        <CardFront card={table[i]} />
                      </span>
                    ) : (
                      <span className="block aspect-[5/7] rounded-lg border-2 border-white/15 bg-black/10" />
                    )}
                  </span>
                ))}
              </div>
            </At>
            <ul aria-label="Players">
              {around.map((id, i) => {
                const seat = seatOf(id);
                const spot = place(i);
                const wins = told && ending.wins.some((w) => w.seat === id);
                const inIt = still.includes(id);
                const turn = !ending && play.turn === id;
                const chips = (ending ?? play).chips[id]!;
                const gone = !seat || (chips === 0 && !inIt && !(id in play.cards));
                const did = ending ? undefined : play.did[id];
                const bet = ending ? 0 : (play.bets[id] ?? 0);
                const shown = ending?.shown[id];
                return (
                  <li key={id} aria-label={seat ? nameOf(id) : "Left"} aria-current={turn ? "true" : undefined}>
                    <At x={spot.x} y={spot.y} z={2}>
                      <div className={`flex w-[17cqw] flex-col items-center rounded-xl p-0.5 text-center text-[11px] font-bold leading-tight text-white ${turn ? "bg-peach-600 shadow-[0_0_0_2px_#fff]" : wins ? "bg-orchard shadow-[0_0_0_2px_#fff]" : "bg-black/60"} ${gone ? "opacity-45" : ""}`}>
                        <span className={`relative ${inIt || gone ? "" : "opacity-50"}`}>
                          {shown && id !== me ? (
                            <span className="flex h-[13cqw] items-start">
                              <Cards cards={shown} label={`${nameOf(id)} had`} width="9.4cqw" />
                            </span>
                          ) : seat ? <Portrait seat={seat} badge={POKER_PICTURES.chips[state.picks[id] as keyof typeof POKER_PICTURES.chips]} className="h-[11cqw] w-[11cqw]" /> : <span className="block h-[11cqw] w-[11cqw]" />}
                          {!ending && inIt && id !== me && (
                            <span data-testid="hidden-cards" className="absolute -left-2 -top-1 flex">
                              {[0, 1].map((n) => (
                                <span key={n} className={`block w-[4.6cqw] ${n ? "-ml-1.5 rotate-6" : "-rotate-6"}`}>
                                  <CardBack />
                                </span>
                              ))}
                            </span>
                          )}
                          {!ending && play.dealt && play.dealer === id && <img src={POKER_PICTURES.dealer} alt="Dealer" className="absolute -right-2.5 -top-1.5 w-[5.5cqw]" />}
                        </span>
                        <span className="mt-1 w-full truncate">{seat ? shortName(seat, me) : "Left"}</span>
                        <span className="tabular-nums">{gone ? "Out" : chips}</span>
                        {did && <span className="absolute -bottom-3.5 w-max rounded-full bg-card px-1.5 text-[10px] text-bark">{did}</span>}
                      </div>
                    </At>
                    {bet > 0 && (
                      <At x={spot.bx} y={spot.by} z={1}>
                        <span key={bet} aria-label={`Bet ${bet}`} className="poker-in flex items-center gap-0.5 rounded-full bg-black/45 pr-1.5 text-xs font-bold text-white">
                          <img src={POKER_PICTURES.chips[state.picks[id] as keyof typeof POKER_PICTURES.chips] ?? POKER_PICTURES.chips.red} alt="" className="h-5 w-5" />
                          {bet}
                        </span>
                      </At>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <div className="flex h-20 items-center gap-3 px-3">
          <div className={`relative flex w-[7.25rem] shrink-0 justify-center ${have ? "" : "opacity-50"}`}>
            {mine ? <Cards cards={mine} label="Your cards" width="3.55rem" /> : null}
            {have && (
              <p data-testid="your-hand" className="absolute inset-x-0 -bottom-1 mx-auto w-max rounded-full bg-bark px-2.5 py-0.5 text-xs font-bold text-white shadow-[0_0_0_2px_#fff]">
                <span className="sr-only">You have: </span>
                {have}
              </p>
            )}
          </div>
          <p role="status" className="flex min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-card/90 px-3 text-center font-semibold leading-tight empty:invisible">
            {says()}
          </p>
        </div>
        <div className={`flex flex-col gap-1.5 px-3 ${out ? "invisible" : ""}`}>
          <div className="grid h-11 grid-cols-4 gap-1.5">
            {(presets.length ? presets : ([["Min", 0], ["½ pot", 0], ["Pot", 0], ["All in", 0]] as const)).map(([name, n]) => (
              <button key={name} type="button" disabled={!myTurn || !raise} onClick={() => raise && setTo(Math.min(raise.to, Math.max(raise.from, n)))} className="rounded-xl bg-card/95 text-sm font-semibold active:bg-peach-100 disabled:opacity-65">
                {name}
              </button>
            ))}
          </div>
          <input
            type="range"
            aria-label="Raise to"
            min={raise?.from ?? 0}
            max={raise?.to ?? 1}
            value={amount}
            disabled={!myTurn || !raise}
            onChange={(e) => setTo(Number(e.target.value))}
            className="h-8 w-full accent-peach-600 disabled:opacity-65"
          />
          <div className="grid h-12 grid-cols-3 gap-1.5 font-semibold">
            <button type="button" disabled={!myTurn} onClick={() => act({ do: "fold" })} className="rounded-xl bg-card text-peach-600 active:bg-peach-100 disabled:opacity-65">
              Fold
            </button>
            <button type="button" disabled={!myTurn} onClick={() => act({ do: "call" })} className="rounded-xl bg-card text-peach-600 active:bg-peach-100 disabled:opacity-65">
              {call === 0 ? "Check" : call === play.chips[me] ? `All in ${call}` : `Call ${call}`}
            </button>
            <button type="button" disabled={!myTurn || !raise} onClick={() => act({ do: "raise", to: amount })} className="rounded-xl bg-peach-600 text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
              {!raise ? "Raise" : amount === raise.to ? `All in ${amount}` : `${play.toCall === 0 ? "Bet" : "Raise to"} ${amount}`}
            </button>
          </div>
        </div>
        {winner && !ending && !asking && (
          <Panel title={winner === me ? "You win!" : `${nameOf(winner)} wins!`}>
            <p className="mt-2 text-lg font-semibold">
              All {play.chips[winner]} chips, after {play.hand} {play.hand === 1 ? "hand" : "hands"}
            </p>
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
