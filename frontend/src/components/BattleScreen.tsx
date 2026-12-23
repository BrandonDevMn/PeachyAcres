import type { InventoryItem as BagItem } from "@shared/items";
import { pickOne, toolInfo } from "@shared/tools";
import { stageName } from "@shared/stages";
import { remember } from "../known";
import { useEffect, useRef, useState } from "react";
import { foodInfo, isDrink, noUse } from "@shared/food";
import { ITEMS, type InventoryItem, type ItemId, itemName } from "@shared/items";
import type { Battle, BattleEvent, PlayerStats } from "@shared/types";
import { getInventory, takeTurn } from "../api";
import { type Enemy, type Scene, characterIcon, enemyIcon, itemIcon, sceneSrc } from "../icons";
import { gainText } from "../itemInfo";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import ToolCard from "./ToolCard";
import { inUse, ownsAny, useMyTools } from "../myTools";

// A battle, docs/design/combat.md: the place's scene with the enemy upper right
// and your portrait lower left, a message, and Attack, Item and Run. The server rolls and decides
// everything; this shows what it answered. A failed request can be tried again with the same
// request id, so nothing happens twice.

export const ENEMY_NAMES: Record<Enemy, string> = { rattlebones: "Rattlebones", "pond-serpent": "Pond Serpent", sasquatch: "Sasquatch" };
const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
/** How long the enemy shows its attack or hit frame after a turn. */
export const POSE_MS = 600;

/** Rule 4: what each event says. */
export function eventText(event: BattleEvent, enemy: string): string {
  switch (event.type) {
    case "you_hit":
      return `You hit ${enemy} for ${event.amount}!`;
    case "enemy_hit":
      return `${enemy} hits you for ${event.amount}!`;
    case "ate":
      return `You ${isDrink(event.itemId) ? "drank" : "ate"} ${itemName(event.itemId)}: ${gainText(event)}!`;
    case "escaped":
      return "You got away!";
    case "no_escape":
      return "You couldn't get away!";
    case "won":
      return `You won! You found a ${NAMES[event.drop]}.`;
    case "lost":
      return "You're worn out... You head home to rest.";
  }
}

const prefersCalm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function HealthBar({ label, current, max }: { label: string; current: number; max: number }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={current} aria-valuetext={`${current} of ${max}`} className="flex items-center gap-1.5">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-bark/15">
        <div className="h-full rounded-full bg-orchard transition-[width] duration-300" style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} />
      </div>
      <span className="text-xs font-bold tabular-nums">
        {current}/{max}
      </span>
    </div>
  );
}

export default function BattleScreen({
  battle: start,
  player,
  onStats,
  onItems,
  onDone,
  onOffline,
}: {
  battle: Battle;
  player: { userName: string; iconId: string; stats?: PlayerStats };
  onStats: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  /** Rule 6: Continue after the end. */
  onDone: (battle: Battle) => void;
  onOffline: () => void;
}) {
  const [battle, setBattle] = useState(start);
  const enemyName = ENEMY_NAMES[battle.enemy];
  const [message, setMessage] = useState(`${enemyName} blocks your way!`);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  /** DELVE-2: the level this win opened. */
  const [opened, setOpened] = useState<number | null>(null);
  const [pose, setPose] = useState<1 | 2 | 3>(1);
  // The request being sent; kept after a failure so "Try again" repeats it exactly.
  const pending = useRef<{ action: "attack" | "run" | "item"; itemId?: ItemId; requestId: string; turn: number } | null>(null);
  const health = player.stats?.health ?? { current: 0, max: 0 };
  // COMBAT-5: Attack needs a Sword. Unknown (the backpack didn't load) leaves it to the server.
  const [bag, setBag] = useState<BagItem[] | null>(null);
  useEffect(() => {
    getInventory()
      .then(setBag)
      .catch(() => {});
  }, []);
  const tools = useMyTools(bag);
  const hasSword = ownsAny("sword", tools);
  const sword = inUse("sword", tools);
  const cost = (sword && toolInfo(sword.itemId)?.energyPerGo) || 0;
  // COMBAT-12: a plain reason here, not DS-20's pop-up: its food and its bed don't work in a battle.
  const tired = !!sword && !!player.stats && player.stats.energy.current < cost;
  const cantAttack = hasSword === false || (hasSword === true && !sword) || tired;
  const over = battle.status !== "active";
  const foods = (bag ?? []).filter((i) => foodInfo(i.itemId));
  // COOK-5: why this food would add nothing now; unknown stats leave it to the server.
  const useless = (id: unknown) => (player.stats ? noUse(foodInfo(id)!, player.stats) : null);

  const act = async (action: "attack" | "run" | "item", itemId?: ItemId) => {
    if (busy) return;
    pending.current ??= { action, itemId, requestId: crypto.randomUUID(), turn: battle.turn };
    setBusy(true);
    setTrouble(false);
    try {
      const answer = await takeTurn({ battleId: battle.id, ...pending.current });
      pending.current = null;
      if (answer.kind === "turn") {
        const { result } = answer;
        if (result.opened) {
          setOpened(result.opened);
          remember("delving", { deepest: result.opened });
        }
        onStats(result.stats);
        if (result.items) {
          onItems?.(result.items);
          setBag(result.items);
        }
        setMessage(result.events.map((e) => eventText(e, enemyName)).join(" "));
        setBattle(result.battle);
        // The enemy flinches or lunges, only after the server answered (rule 5).
        if (!prefersCalm() && result.battle.status === "active") {
          setPose(result.events.some((e) => e.type === "enemy_hit") ? 2 : 3);
          window.setTimeout(() => setPose(1), POSE_MS);
        }
      } else if (answer.kind === "moved") {
        setBattle(answer.battle); // another device or tab moved it on
      } else {
        pending.current = null; // refused: no turn was used
        setMessage(answer.message);
      }
      setBusy(false);
    } catch {
      // Not knowing whether it counted: offer to send the very same request again (rule 3).
      setTrouble(true);
      setBusy(false);
    }
  };

  const frame = battle.status === "won" ? 4 : pose;
  const button = "flex min-h-11 min-w-11 h-16 flex-1 flex-col items-center justify-center rounded-2xl font-rounded text-lg font-bold shadow-sm disabled:opacity-50";

  return (
    <div className="flex flex-col gap-3">
      {/* Rule 5: the place's scene; the enemy upper right, you lower left. */}
      <div data-testid="battle-scene" className="relative aspect-[256/240] w-full overflow-hidden rounded-2xl shadow-sm ring-1 ring-peach-100">
        <img src={sceneSrc(`${battle.placeId}-1` as Scene)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute left-2 top-2 rounded-xl bg-card/90 px-2 py-1 shadow-sm">
          <p className="font-rounded text-sm font-bold">
            {enemyName}
            {battle.level !== undefined && <span className="text-peach-600"> Lvl {battle.level}</span>}
          </p>
          <HealthBar label={`${enemyName}'s health`} current={battle.enemyHp} max={battle.enemyHpMax} />
        </div>
        <img
          data-testid="enemy"
          data-frame={frame}
          src={enemyIcon(`${battle.enemy}-${frame}`)}
          alt={enemyName}
          width={48}
          height={48}
          className="absolute right-[6%] top-[14%] h-[42%] w-auto drop-shadow-[0_6px_0_rgba(0,0,0,0.25)]"
        />
        <span className="absolute bottom-[6%] left-[6%] rounded-2xl bg-card p-1 shadow-md ring-4 ring-peach-600">
          <img src={characterIcon(player.iconId)} alt={player.userName} width={48} height={48} className="block h-20 w-20 rounded-xl bg-peach-100" />
        </span>
        <div className="absolute bottom-2 right-2 rounded-xl bg-card/90 px-2 py-1 text-right shadow-sm">
          <p className="font-rounded text-sm font-bold">{player.userName}</p>
          <HealthBar label="Your health" current={health.current} max={health.max} />
        </div>
      </div>

      <p role="status" aria-live="polite" data-testid="battle-message" className="min-h-14 rounded-2xl bg-card p-3 font-semibold shadow-sm">
        {message}
      </p>

      {over ? (
        // Rule 6: the end, with Continue.
        <div data-testid="battle-end" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-4 shadow-sm">
          {battle.status === "won" && (
            <img src={itemIcon(battle.enemy === "rattlebones" ? "bone" : battle.enemy === "pond-serpent" ? "serpent-scale" : "tuft-of-fur")} alt="" width={48} height={48} className="h-16 w-16 rounded-xl bg-peach-100" />
          )}
          <p className="font-rounded text-xl font-bold">{battle.status === "won" ? "You won!" : battle.status === "fled" ? "You got away!" : "Home to rest"}</p>
          {opened && <p className="font-semibold text-orchard">Level {stageName(opened)} is open!</p>}
          <button type="button" autoFocus onClick={() => onDone(battle)} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500">
            Continue
          </button>
        </div>
      ) : (
        <>
          {trouble && (
            <div role="alert" className="flex items-center justify-between gap-2 rounded-xl bg-peach-100 p-3 text-sm font-semibold">
              <span>Connection trouble. Your turn may not have gone through.</span>
              <button type="button" onClick={() => void act(pending.current!.action)} className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 text-white">
                Try again
              </button>
            </div>
          )}
          {/* Rule 5: three steady buttons. */}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || trouble || cantAttack}
              aria-describedby={cantAttack ? "no-sword" : undefined}
              onClick={() => void act("attack")}
              className={`${button} bg-peach-600 text-white`}
            >
              Attack{" "}
              {cost > 0 && <span className="text-xs font-normal opacity-90">{cost} energy</span>}
            </button>
            <button type="button" disabled={busy || trouble} onClick={() => setItemsOpen(true)} className={`${button} bg-card text-bark`}>
              Item
            </button>
            <button type="button" disabled={busy || trouble} onClick={() => void act("run")} className={`${button} bg-card text-bark`}>
              Run
            </button>
          </div>
        </>
      )}

      {!over && cantAttack && (
        <p id="no-sword" className="text-center text-sm text-bark/80">
          {tired ? `Too tired to attack. You need ${cost} energy. Eat something, or run.` : `${hasSword ? pickOne("sword") : "You need a sword. Marnie Trinkett gives your first one free."} You can still run.`}
        </p>
      )}
      {!over && <ToolCard kind="sword" items={bag} noTool="You need a sword. Marnie Trinkett gives your first one free." onOffline={onOffline} />}

      {itemsOpen && (
        // COMBAT-7: food uses the turn; closing costs nothing.
        <Sheet labelledBy="battle-items-title" onClosed={() => setItemsOpen(false)}>
          {(close) => (
            <div className={`${sheetBody} items-center`}>
              <h2 id="battle-items-title" className="font-rounded text-xl font-bold">
                Items
              </h2>
              {foods.length === 0 ? (
                <p>You have no food. Cook some in your kitchen.</p>
              ) : (
                <>
                  <p className="text-sm text-bark/80">Eating uses your turn.</p>
                  <ul aria-label="Food" className={`${sheetList} self-stretch`}>
                    {foods.map((f) => (
                      <li key={f.itemId} className="flex shrink-0 items-center gap-3 rounded-xl bg-card p-2 text-left shadow-sm ring-1 ring-bark/10">
                        <img src={itemIcon(f.itemId)} alt="" width={48} height={48} className="h-12 w-12 rounded-lg bg-peach-100" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">
                            {itemName(f.itemId)} ×{f.quantity}
                          </span>
                          <span className="block text-sm text-bark/80">{gainText(foodInfo(f.itemId)!)}</span>
                          {useless(f.itemId) && <span className="block text-sm text-bark/80">{useless(f.itemId)}</span>}
                        </span>
                        <button
                          type="button"
                          aria-label={`${isDrink(f.itemId) ? "Drink" : "Eat"} ${itemName(f.itemId)}`}
                          disabled={useless(f.itemId) !== null}
                          onClick={() => {
                            close();
                            void act("item", f.itemId as ItemId);
                          }}
                          className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-4 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
                        >
                          {isDrink(f.itemId) ? "Drink" : "Eat"}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <button type="button" autoFocus onClick={close} className="min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600">
                Cancel
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
