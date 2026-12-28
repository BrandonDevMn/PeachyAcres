import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { useEffect, useRef, useState } from "react";
import type { InventoryItem } from "@shared/items";
import type { BlackjackHand, Card, PlayerStats, SlotSymbol } from "@shared/types";
import { dealBlackjack, getBlackjack, moveBlackjack, spinSlots } from "../api";
import { LOLA, PLAY_ENERGY, PLAY_GOLD, pick } from "../casino";
import { withEnergy } from "../energy";
import { itemIcon, menuIcon } from "../icons";
import { PAGES, type Page } from "../menus";
import { calm } from "../motion";
import { RANK_NAME, SUIT_NAME } from "./cards";
import type { Person } from "../rooms/room";
import { cameFromRoom, useRoomHere } from "../rooms/live";
import MenuItemRow from "./MenuItemRow";
import RoomsTab from "./rooms/RoomsTab";
import { CardBack, CardFront } from "./PlayingCard";
import type { Toast } from "./Toasts";
import TownPage from "./TownPage";

// Lola Stakes's casino, docs/design/casino.md: her page, Slots and Blackjack. The server
// rolls, deals and pays; these screens show it in Lola's words.

/** CASINO-8: free, for one. */
const MINI_GAMES = ["tug-of-war", "dig-site", "chop-chop"] as const;
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
/** How long the reels spin before they stop (a short pause with Reduce Motion). */
export const SPIN_MS = 700;
export const CALM_SPIN_MS = 150;

const button =
  "flex h-16 min-h-11 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-6 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const C = balance.casino;
const cost = <span className="text-sm font-normal opacity-90">{peachies(C.playGold)} · {C.playEnergy} energy</span>;

/** Why a play can't start yet, in Lola's words, or null. Too little energy leaves the button on (DS-20). */
function blockedBy(gold: number | null, stats: PlayerStats | undefined): string | null {
  if (gold !== null && gold < PLAY_GOLD) return LOLA.broke;
  if (stats && stats.energy.current < PLAY_ENERGY) return LOLA.tired;
  return null;
}

function Says({ line, testId = "lola-says" }: { line: string | null; testId?: string }) {
  return (
    <p role="status" data-testid={testId} className="min-h-6 text-center font-semibold text-bark/80">
      {line ?? ""}
    </p>
  );
}

/** Lola's page: a greeting and the games. */
export function LolaScreen({ onGo, me }: { onGo: (page: Page) => void; /** The player, for a room (ROOM-4). */ me: Person }) {
  const inRoom = useRoomHere(me.userName);
  const [came] = useState(cameFromRoom);
  const [said, setSaid] = useState<string>(() => pick(LOLA.greetings));
  const games = (
    <ul aria-label="Games" className="flex flex-col gap-2">
      <li>
        <MenuItemRow iconSrc={menuIcon("slots")} name="Slots" description={`${peachies(C.playGold)} · ${C.playEnergy} energy a spin`} onClick={() => onGo("slots")} />
      </li>
      <li>
        <MenuItemRow iconSrc={menuIcon("blackjack")} name="Blackjack" description={`${peachies(C.playGold)} · ${C.playEnergy} energy a hand`} onClick={() => onGo("blackjack")} />
      </li>
      <li>
        <MenuItemRow iconSrc={menuIcon("hay-there")} name="Hay There" description={`Free · ${balance.hayThere.energy} energy a run`} onClick={() => onGo("hay-there")} />
      </li>
      {MINI_GAMES.map((id) => (
        <li key={id}>
          <MenuItemRow iconSrc={menuIcon(id)} name={PAGES[id].name} description="Free, for one player" onClick={() => onGo(id)} />
        </li>
      ))}
    </ul>
  );
  return <TownPage person="lola" name={LOLA.name} line={LOLA.menuLine} says={said} testId="lola-greeting" lines={LOLA.greetings} onTalk={setSaid} tabs={[{ name: "Games", content: games }, { name: "Rooms", content: <RoomsTab me={me} onEnter={() => onGo("room")} /> }]} start={inRoom || came ? "Rooms" : undefined} />;
}

interface PlayProps {
  gold: number | null;
  stats: PlayerStats | undefined;
  onItems: (items: InventoryItem[]) => void;
  onStats: (stats: PlayerStats) => void;
  onToast?: (toast: Toast) => void;
  onOffline: () => void;
}

const REEL_ORDER: readonly SlotSymbol[] = ["strawberry", "peach", "pumpkin", "trout", "egg"];
const NAMES: Record<SlotSymbol, string> = { strawberry: "Strawberry", peach: "Peach", pumpkin: "Pumpkin", trout: "Trout", egg: "Egg" };

const broke = (gold: number | null) => gold !== null && gold < PLAY_GOLD;

/** Slots: three reels and a Spin button (rule 3). */
export function SlotsScreen({ gold, stats, onItems, onStats, onToast, onOffline }: PlayProps) {
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>(["strawberry", "peach", "pumpkin"]);
  const [spinning, setSpinning] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const blocked = blockedBy(gold, stats);

  const spin = async () => {
    if (spinning || broke(gold)) return;
    setSpinning(true);
    setLine(null);
    // The reels tumble through the pictures until the answer and the pause are both in.
    let tick = 0;
    const timer = calm()
      ? undefined
      : window.setInterval(() => {
          tick++;
          if (alive.current) setReels([REEL_ORDER[tick % 5]!, REEL_ORDER[(tick + 2) % 5]!, REEL_ORDER[(tick + 4) % 5]!]);
        }, 90);
    try {
      const [answer] = await Promise.all([spinSlots(), wait(calm() ? CALM_SPIN_MS : SPIN_MS)]);
      window.clearInterval(timer);
      if (!alive.current) return;
      if (answer.kind === "refused") {
        setLine(answer.code === "no_gold" ? LOLA.broke : LOLA.tired);
      } else {
        const { result } = answer;
        setReels(result.reels);
        onItems(result.items);
        onStats(result.stats);
        setLine(pick(result.win ? LOLA.slots.win : LOLA.slots.lose));
        if (result.win) onToast?.({ icon: itemIcon("gold"), text: `+${peachies(result.goldWon)}` });
      }
      setSpinning(false);
    } catch {
      window.clearInterval(timer);
      if (alive.current) onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Reels" className="grid grid-cols-3 gap-2 rounded-2xl bg-peach-600 p-3 shadow-sm">
        {reels.map((s, i) => (
          <li key={i} className="flex aspect-square items-center justify-center rounded-xl bg-card">
            <img src={itemIcon(s)} alt={NAMES[s]} width={64} height={64} className="h-16 w-16" />
          </li>
        ))}
      </ul>
      <button type="button" onClick={withEnergy(stats?.energy.current, PLAY_ENERGY, spin)} disabled={spinning || broke(gold)} className={button}>
        <span className="text-xl">{spinning ? "Spinning…" : "Spin"}</span>
        {cost}
      </button>
      <Says line={blocked && !spinning ? blocked : line} />
    </div>
  );
}

/** A card of the dealer's or yours, or the back while it's face down. */
const CardFace = ({ card }: { card: Card | null }) => (
  <li aria-label={card ? `${RANK_NAME[card.rank]} of ${SUIT_NAME[card.suit]}` : "Face-down card"} className="w-[62px]">
    {card ? <CardFront card={card} /> : <CardBack />}
  </li>
);

function Row({ title, total, cards }: { title: string; total: number; cards: (Card | null)[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-bark/80">
        {title} · <span data-testid={`${title === "Dealer" ? "dealer" : "your"}-total`}>{total}</span>
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {cards.map((card, i) => (
          <CardFace key={i} card={card} />
        ))}
      </ul>
    </section>
  );
}

/** Blackjack: Deal, then Hit or Stand (rule 4). An open hand comes back after a reload. */
export function BlackjackScreen({ gold, stats, onItems, onStats, onToast, onOffline }: PlayProps) {
  const [hand, setHand] = useState<BlackjackHand | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    getBlackjack()
      .then((h) => alive.current && setHand(h))
      .catch(() => alive.current && onOffline());
    return () => {
      alive.current = false;
    };
  }, [onOffline]);

  const ended = (h: BlackjackHand) => {
    if (h.status === "active") return;
    setLine(pick(h.status === "won" ? LOLA.blackjack.win : h.status === "bust" ? LOLA.blackjack.bust : LOLA.blackjack.lose));
    if (h.status === "won") onToast?.({ icon: itemIcon("gold"), text: `+${peachies(h.goldWon)}` });
  };

  const run = async (act: () => ReturnType<typeof dealBlackjack>) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await act();
      if (!alive.current) return;
      if (answer.kind === "refused") {
        if (answer.code === "no_gold") setLine(LOLA.broke);
        else if (answer.code === "too_tired") setLine(LOLA.tired);
        else setHand(answer.hand ?? (await getBlackjack())); // the hand moved on, or one is already open
      } else {
        const { result } = answer;
        setLine(null);
        setHand(result.hand);
        onItems(result.items);
        if (result.stats) onStats(result.stats);
        ended(result.hand);
      }
      setBusy(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  if (hand === undefined) return <p role="status" className="pt-5 text-center text-stone-600">Shuffling…</p>;
  const open = hand?.status === "active";
  const blocked = open ? null : blockedBy(gold, stats);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-56 flex-col justify-center gap-3 rounded-2xl bg-[#3f6b46] p-3 text-card shadow-sm [&_p]:text-card">
        {hand ? (
          <>
            <Row title="Dealer" total={hand.dealerTotal} cards={hand.dealer} />
            <Row title="You" total={hand.playerTotal} cards={hand.player} />
          </>
        ) : (
          <p className="text-center font-semibold">Deal to start a hand.</p>
        )}
      </div>
      {open ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => void run(() => moveBlackjack({ handId: hand.id, turn: hand.turn, action: "hit" }))} className={button}>
            <span className="text-xl">Hit</span>
          </button>
          <button type="button" disabled={busy} onClick={() => void run(() => moveBlackjack({ handId: hand.id, turn: hand.turn, action: "stand" }))} className={button}>
            <span className="text-xl">Stand</span>
          </button>
        </div>
      ) : (
        <button type="button" disabled={busy || broke(gold)} onClick={withEnergy(stats?.energy.current, PLAY_ENERGY, () => run(dealBlackjack))} className={button}>
          <span className="text-xl">{hand ? "Deal again" : "Deal"}</span>
          {cost}
        </button>
      )}
      <Says line={blocked && !busy ? blocked : line} />
    </div>
  );
}
