import { balance } from "@shared/balance";
import { useEffect, useState } from "react";
import { CHESS_PICTURES, TRAIN_PICTURES } from "../../icons";
import type { GameScreenProps } from "../../rooms/games";
import { placeText } from "../../rooms/race";
import { type Domino as Tile, MEXICAN, TRAIN, type TrainMove, type TrainPlay, canPlay, endOf, fitsOn, isDouble, placesOf, same } from "../../train/game";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { AskToLeave, Clock, LeaveButton, Panel, Portrait, shortName } from "../rooms/gameUi";
import { mainButton } from "../rooms/ui";
import Domino, { spoken } from "./Domino";

// Mexican Train on the screen, docs/design/mexican-train.md (TRAIN-14 to TRAIN-24).

const T = balance.train;
/** How many of a train's newest dominoes its row has room for. */
const NEWEST = 3;

export default function TrainScreen({ room, view, onDone }: GameScreenProps) {
  const { state, me, hosting, clock, lost } = view;
  // TRAIN-18: the host's phone has everyone's dominoes. Its screen is drawn from what its own player may see.
  const play = TRAIN.seenBy!((state.play ?? state.last) as TrainPlay, me);
  const [picked, setPicked] = useState<Tile | null>(null);
  const [looking, setLooking] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    setSent(false);
    setPicked(null);
  }, [state.play]);

  const over = play.turn === null;
  const myTurn = play.turn === me && !lost && !sent;
  const hand = play.hands[me] ?? [];
  const able = myTurn && canPlay(play, me);
  const lit = myTurn && picked ? fitsOn(play, me, picked) : [];
  const act = (move: TrainMove) => {
    if (!myTurn) return;
    // A friend's phone hears from the host's what comes of it.
    if (room.move(move) && !hosting) setSent(true);
  };

  const seatOf = (id: string) => state.seats.find((s) => s.id === id);
  const nameOf = (id: string) => (id === me ? "You" : (seatOf(id)?.userName ?? "Someone who left"));
  const shortOf = (id: string) => (seatOf(id) ? shortName(seatOf(id)!, me) : "Left");
  const trainOf = (id: string) => (id === MEXICAN ? "the Mexican Train" : id === me ? "your train" : `${nameOf(id)}'s train`);
  const titleOf = (id: string) => trainOf(id).replace(/^[ty]/, (c) => c.toUpperCase());
  const engineOf = (id: string) => (id === MEXICAN ? TRAIN_PICTURES.mexican : TRAIN_PICTURES.engines[state.picks[id] as keyof typeof TRAIN_PICTURES.engines] ?? TRAIN_PICTURES.engines.peach);
  const faceOf = (id: string) => TRAIN_PICTURES.faces[state.picks[id] as keyof typeof TRAIN_PICTURES.faces] ?? TRAIN_PICTURES.faces.peach;

  const says = (): string => {
    if (lost) return "Reconnecting…";
    if (over) return "";
    if (play.turn !== me) {
      const who = seatOf(play.turn!);
      return who?.away ? `${who.userName} is reconnecting` : `${nameOf(play.turn!)}'s turn`;
    }
    const cover = play.cover ? `Cover the double on ${trainOf(play.cover)}` : null;
    if (!canPlay(play, me)) return cover ? `${cover}: you have nothing for it` : "Nothing you have fits";
    if (play.last?.did === "drew" && play.last.seat === me && play.last.domino) return `You drew ${spoken(play.last.domino)}, and it fits`;
    return cover ?? "Your turn";
  };
  /** What happened just before. */
  const before = (): string => {
    const { last } = play;
    if (!last || over) return "";
    const who = nameOf(last.seat);
    const opens = last.seat === me ? "Your train is open" : "Their train is open";
    if (last.did === "played") return `${who} played ${spoken(last.domino!)} on ${last.train === last.seat && last.seat !== me ? "their train" : trainOf(last.train!)}`;
    if (last.did === "drew") return play.turn === last.seat ? `${who} drew one` : `${who} drew ${last.domino ? spoken(last.domino) : "one"}. ${opens}`;
    return last.did === "left" ? "Someone left. Their train is open" : `${who} passed. ${opens}`;
  };

  // TRAIN-20: yours first, then everyone's, then the others as they sit.
  const at = Math.max(0, play.seats.indexOf(me));
  const rows = [me, MEXICAN, ...play.seats.slice(at + 1), ...play.seats.slice(0, at)].filter((id) => id in play.trains);
  const places = over ? placesOf(play) : [];
  const mine = places.find((p) => p.seat === me);
  const shared = places.filter((p) => p.place === mine?.place).length > 1;

  return (
    <FullScreen label="Mexican Train" closer={false} onClose={() => (looking ? setLooking(null) : over ? onDone() : setAsking(true))}>
      <div
        data-testid="mexican-train"
        className="absolute inset-0 flex select-none flex-col gap-1.5 overflow-hidden bg-[#7a4524] bg-cover bg-center px-2.5 pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.5rem)]"
        style={{ backgroundImage: `url(${CHESS_PICTURES.table})` }}
      >
        <div className="flex items-center gap-2">
          <LeaveButton onClick={() => setAsking(true)} />
          <RulesButton page="how:mexican-train" clock={myTurn && <Clock clock={clock} seconds={T.turnSeconds} />} />
          <p className="flex min-h-11 flex-1 items-center justify-between rounded-xl bg-card/90 px-3 text-sm font-bold">
            <span aria-label={`${play.boneyardCount} in the boneyard`} className="flex items-center gap-1.5">
              <img src={TRAIN_PICTURES.back} alt="" className="h-7" />
              {play.boneyardCount} left
            </span>
            <Clock clock={over ? null : clock} seconds={T.turnSeconds} />
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span role="img" aria-label={`In the middle: double ${play.center}`} className="relative h-14 w-14 shrink-0">
            <img src={TRAIN_PICTURES.station} alt="" className="h-full w-full" />
            <Domino tile={[play.center, play.center]} className="absolute left-1/2 top-1/2 h-9 -translate-x-1/2 -translate-y-1/2" />
          </span>
          <div role="status" className="flex h-14 min-w-0 flex-1 flex-col justify-center rounded-xl bg-card/90 px-3 text-center leading-tight">
            <span className={`line-clamp-2 font-semibold ${play.turn === me ? "text-peach-600" : ""}`}>{says()}</span>
            <span className="truncate text-xs">{before()}</span>
          </div>
        </div>
        <ul aria-label="Trains" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {rows.map((id) => {
            const train = play.trains[id]!;
            const mexican = id === MEXICAN;
            const open = mexican || play.open.includes(id);
            const covering = play.cover === id;
            const turn = play.turn === id;
            const fits = lit.includes(id);
            const count = play.counts[id];
            const about = [`ends in ${endOf(play, id)}`, mexican ? "for everyone" : open ? "open" : "closed", covering && "cover the double", !mexican && !play.left.includes(id) && `${count} left to play`].filter(Boolean).join(", ");
            return (
              <li key={id} aria-current={turn ? "true" : undefined} className="flex max-h-16 min-h-10 flex-1">
                <button
                  type="button"
                  aria-label={fits ? `Play ${spoken(picked!)} on ${trainOf(id)}, ${about}` : `${titleOf(id)}, ${about}`}
                  onClick={() => (fits ? act({ do: "play", domino: picked!, train: id }) : setLooking(id))}
                  className={`flex w-full min-w-0 items-center gap-1.5 rounded-xl px-1.5 text-left ${fits ? "bg-[#fff1b8] shadow-[inset_0_0_0_3px_var(--color-orchard)]" : turn ? "bg-card shadow-[inset_0_0_0_3px_var(--color-peach-600)]" : "bg-card/85"} ${picked && !fits ? "opacity-60" : ""}`}
                >
                  <img src={engineOf(id)} alt="" draggable={false} className="h-9 w-[3.45rem] shrink-0 object-contain" />
                  <span className="w-[3.9rem] shrink-0 text-xs leading-tight">
                    <span className="block truncate font-bold">{mexican ? "Mexican" : shortOf(id)}</span>
                    <span className="block truncate tabular-nums">{mexican ? "For all" : play.left.includes(id) ? "" : `${count} left`}</span>
                  </span>
                  <img src={open ? TRAIN_PICTURES.signal.open : TRAIN_PICTURES.signal.closed} alt="" className="h-8 w-[1.1rem] shrink-0 object-contain" />
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-0.5 overflow-hidden">
                    {covering ? <span className="mr-auto rounded-full bg-peach-600 px-1.5 py-0.5 text-[10px] font-bold leading-tight text-white">Cover the double</span> : train.length > NEWEST && <span className="mr-auto text-xs font-semibold tabular-nums">+{train.length - NEWEST}</span>}
                    {train.slice(covering ? -1 : -NEWEST).map((d) => (
                      <Domino key={`${d[0]}-${d[1]}`} tile={d} lying={!isDouble(d)} className={`shrink-0 ${isDouble(d) ? "h-9 w-[1.125rem]" : "h-[1.45rem] w-[2.9rem]"} ${play.last?.did === "played" && play.last.train === id && d === train.at(-1) ? "domino-in" : ""}`} />
                    ))}
                  </span>
                  <span className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg bg-bark text-base font-bold tabular-nums text-white">{endOf(play, id)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul aria-label="Your dominoes" className="grid max-h-[15.5rem] min-h-[9.9rem] shrink-0 grid-cols-9 content-start gap-1 overflow-y-auto rounded-xl bg-black/35 p-1.5 pt-2.5">
          {hand.map((d) => {
            const fits = able && fitsOn(play, me, d).length > 0;
            const chosen = picked !== null && same(picked, d);
            return (
              <li key={`${d[0]}-${d[1]}`}>
                <button
                  type="button"
                  aria-label={`${spoken(d)}${fits ? ", fits" : ""}`}
                  aria-pressed={chosen}
                  disabled={!fits}
                  onClick={() => setPicked(chosen ? null : d)}
                  className={`block w-full rounded-md ${fits ? "-translate-y-1" : myTurn ? "opacity-55" : ""} ${chosen ? "shadow-[0_0_0_3px_#fff,0_0_0_5px_var(--color-orchard)]" : ""}`}
                >
                  <Domino tile={d} className="w-full" />
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={!myTurn || able} onClick={() => act({ do: "draw" })} className="min-h-12 shrink-0 rounded-xl bg-peach-600 px-4 font-semibold text-white active:bg-peach-500 disabled:bg-card/90 disabled:text-bark">
          {able ? (picked ? "Tap a train that's lit up" : "Tap a domino that's raised") : !myTurn ? "Wait for your turn" : play.boneyardCount > 0 ? "Draw a domino" : "Pass: the boneyard is empty"}
        </button>
        {looking && !over && (
          <Panel title={titleOf(looking)}>
            <p className="mt-1">
              From the double {play.center}
              {play.trains[looking]!.length === 0 ? ". Nobody has played on it yet." : `, ${play.trains[looking]!.length} so far. It ends in ${endOf(play, looking)}.`}
            </p>
            <ol aria-label="Dominoes on it" className="mt-3 flex flex-wrap items-center gap-1">
              {play.trains[looking]!.map((d) => (
                <li key={`${d[0]}-${d[1]}`}>
                  <Domino tile={d} lying={!isDouble(d)} label={spoken(d)} className={isDouble(d) ? "h-14 w-7" : "h-7 w-14"} />
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setLooking(null)} className={`${mainButton} mt-4`}>
              Close
            </button>
          </Panel>
        )}
        {over && !asking && (
          <Panel title={!mine ? "It's over" : mine.place === 1 ? (shared ? "You share the win!" : "You won!") : `You came ${placeText(mine.place)}`}>
            <p className="mt-1">{!play.winner ? "Nobody could play any more. The fewest dots win." : places.length === 1 ? "Everyone else left." : `${nameOf(play.winner)} played ${play.winner === me ? "your" : "their"} last domino.`}</p>
            <ol aria-label="Results" className="mt-3 flex flex-col gap-1.5 text-left">
              {places.map(({ seat, place, dots }) => (
                <li key={seat} className={`flex items-center gap-2.5 rounded-xl px-2 py-1 ${seat === me ? "bg-peach-100" : ""}`}>
                  <span className="w-4 text-center font-bold tabular-nums">{place}</span>
                  {seatOf(seat) ? <Portrait seat={seatOf(seat)!} badge={faceOf(seat)} className="h-9 w-9 shrink-0" /> : <img src={faceOf(seat)} alt="" className="h-9 w-9 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-semibold">{shortOf(seat)}</span>
                      <span className="shrink-0 text-sm tabular-nums">{seat === play.winner ? "Out" : `${dots} ${dots === 1 ? "dot" : "dots"}`}</span>
                    </span>
                    <span className="flex flex-wrap gap-0.5">
                      {(play.hands[seat] ?? []).map((d) => (
                        <Domino key={`${d[0]}-${d[1]}`} tile={d} label={spoken(d)} className="h-7 w-3.5" />
                      ))}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={onDone} className={`${mainButton} mt-4`}>
              Back to the room
            </button>
          </Panel>
        )}
        {asking && <AskToLeave room={room} hosting={hosting} onStay={() => setAsking(false)} />}
      </div>
    </FullScreen>
  );
}
