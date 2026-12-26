import { type Avatar, DEFAULT_AVATAR } from "@shared/avatar";
import type { InventoryItem as BagItem } from "@shared/items";
import { pickOne, toolInfo } from "@shared/tools";
import { BOSSES, type BossId, bossOf } from "@shared/bosses";
import { MOVE_NAMES, hitChance, monsterStats } from "@shared/combat";
import { stageName } from "@shared/stages";
import { remember } from "../known";
import { useContext, useEffect, useRef, useState } from "react";
import { foodInfo, isDrink, noUse } from "@shared/food";
import { spellInfo } from "@shared/magic";
import { ITEMS, type InventoryItem, type ItemId, itemName } from "@shared/items";
import type { Battle, BattleEvent, PlayerStats } from "@shared/types";
import { getInventory, takeTurn } from "../api";
import { type Enemy, characterIcon, enemyIcon, itemIcon } from "../icons";
import { gainText } from "../itemInfo";
import Inventory from "./Inventory";
import Sheet, { sheetBody } from "./Sheet";
import AutoArrows from "./AutoArrows";
import ToolCard, { NO_ARMOR } from "./ToolCard";
import { calm } from "../motion";
import { playSound } from "../sound";
import { useWornArmor } from "../avatarArt";
import { inUse, ownsAny, useMyTools, ownInfo } from "../myTools";
import AvatarFigure from "./AvatarFigure";
import { AvatarsContext } from "./AvatarScenes";

// A battle, docs/design/combat.md: you and the enemy face to face, what has happened so far, and
// Attack, Auto, Item and Run. The place's banner and name are the page's own. The server rolls and decides
// everything; this shows what it answered. A failed request can be tried again with the same
// request id, so nothing happens twice.

export const ENEMY_NAMES: Record<Enemy, string> = { rattlebones: "Rattlebones", "pond-serpent": "Pond Serpent", sasquatch: "Sasquatch", ...(Object.fromEntries(BOSSES.map((b) => [b.id, b.name])) as Record<BossId, string>) };
/** What each leaves behind (COMBAT-2, BOSS-1), for the end card. */
const DROPS: Partial<Record<Enemy, ItemId>> = { rattlebones: "bone", "pond-serpent": "serpent-scale", sasquatch: "tuft-of-fur" };
const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
/** How long the enemy shows its attack or hit frame after a turn. */
export const POSE_MS = 600;
/** BATTLEUI-7: the pause before Auto's next attack: time to read the last turn, and under the request limit (BE-15). */
export const BATTLE_AUTO_GAP_MS = 1000;

/** BATTLEUI-2: what each event says. `sword` is the one that attacked. */
export function eventText(event: BattleEvent, id: Enemy, sword = "Sword"): string {
  const enemy = ENEMY_NAMES[id];
  switch (event.type) {
    case "you_hit":
      if (event.spell) {
        const spell = spellInfo(event.spell)!;
        return `You cast ${spell.name} at ${enemy}! It hit, dealing ${event.amount} ${spell.type} damage.${event.weak ? ` ${enemy} is weak to ${spell.type}!` : ""}`;
      }
      return `You swung your ${sword} at ${enemy}! It hit, dealing ${event.amount} ${event.element ? `${event.element} ` : ""}damage.${event.element && event.weak ? ` ${enemy} is weak to ${event.element}!` : ""}`;
    case "you_miss":
      return `${event.spell ? `You cast ${spellInfo(event.spell)!.name}` : `You swung your ${sword}`} at ${enemy}! It missed.`;
    case "enemy_hit":
      return `${enemy} ${event.move ? `used ${MOVE_NAMES[event.move]}` : "attacked"}! It hit, dealing ${event.amount} damage.`;
    case "enemy_miss":
      return `${enemy} used ${MOVE_NAMES[event.move]}! It missed.`;
    case "initiative":
      return `You rolled ${event.you}, ${enemy} rolled ${event.enemy}. ${event.first === "you" ? "You go" : `${enemy} goes`} first!`;
    case "ate":
      return `You ${isDrink(event.itemId) ? "drank" : "ate"} ${itemName(event.itemId)}: ${gainText(event)}!`;
    case "escaped":
      return "You got away!";
    case "no_escape":
      return "You couldn't get away!";
    case "won":
      return `You won! You found ${/^[AEIOU]/.test(NAMES[event.drop]!) ? "an" : "a"} ${NAMES[event.drop]}.`;
    case "lost":
      return "You're worn out... You head home to rest.";
  }
}


function HealthBar({ label, current, max }: { label: string; current: number; max: number }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={current} aria-valuetext={`${current} of ${max}`} className="flex w-full items-center gap-1.5">
      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-bark/15">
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
  opening = [],
  combat,
  player,
  onStats,
  onItems,
  onDone,
  onOffline,
}: {
  battle: Battle;
  /** COMBAT-15: what already happened as it began. */
  opening?: readonly BattleEvent[];
  /** The Combat level, for the chance on Attack; left out until it has been read. */
  combat?: number;
  player: { userName: string; iconId: string; stats?: PlayerStats; avatar?: Avatar };
  onStats: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  /** Rule 6: Continue after the end. */
  onDone: (battle: Battle) => void;
  onOffline: () => void;
}) {
  const [battle, setBattle] = useState(start);
  const enemyName = ENEMY_NAMES[battle.enemy];
  /** BATTLEUI-2: everything said so far, a turn at a time, the newest first. */
  const [turns, setTurns] = useState<string[][]>([[`${enemyName} blocks your way!`, ...opening.map((e) => eventText(e, start.enemy))]]);
  const historyRef = useRef<HTMLDivElement>(null);
  const say = (lines: string[]) => setTurns((before) => [lines, ...before]);
  useEffect(() => {
    if (historyRef.current) historyRef.current.scrollTop = 0;
  }, [turns]);
  /** BATTLEUI-7 */
  const [auto, setAuto] = useState(false);
  /** The turn Auto was tapped on: its first attack doesn't wait. */
  const autoFrom = useRef(-1);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  /** DELVE-2, BOSS-3: the stage this win opened. */
  const [opened, setOpened] = useState<number | null>(null);
  const [pose, setPose] = useState<1 | 2 | 3>(1);
  // The request being sent; kept after a failure so "Try again" repeats it exactly.
  const pending = useRef<{ action: "attack" | "run" | "item"; itemId?: ItemId; requestId: string; turn: number; sword?: string } | null>(null);
  const health = player.stats?.health ?? { current: 0, max: 0 };
  // COMBAT-5: Attack needs a Sword. Unknown (the backpack didn't load) leaves it to the server.
  const [bag, setBag] = useState<BagItem[] | null>(null);
  useEffect(() => {
    getInventory()
      .then(setBag)
      .catch(() => {});
  }, []);
  const tools = useMyTools(bag);
  const avatars = useContext(AvatarsContext);
  const armor = useWornArmor(bag);
  const hasSword = ownsAny("sword", tools);
  const sword = inUse("sword", tools);
  const cost = (sword && ownInfo(sword).energyPerGo) || 0;
  // COMBAT-13: what Attack's chance is now, as the server will work it out.
  const chance = sword && combat !== undefined ? hitChance(combat, ownInfo(sword).attackBonus, monsterStats(battle.enemy, battle.level ?? 1).defense) : null;
  // COMBAT-12: a plain reason here, not DS-20's pop-up: its food and its bed don't work in a battle.
  const tired = !!sword && !!player.stats && player.stats.energy.current < cost;
  const cantAttack = hasSword === false || (hasSword === true && !sword) || tired;
  const over = battle.status !== "active";
  /** COMBAT-7, COMBAT-19: food, and spell scrolls. */
  const usable = (bag ?? []).filter((i) => foodInfo(i.itemId) || spellInfo(i.itemId));
  const scrolls = usable.some((i) => spellInfo(i.itemId));
  // COOK-5: why this food would add nothing now; unknown stats leave it to the server.
  const useless = (id: unknown) => {
    const spell = spellInfo(id);
    if (!player.stats) return null;
    if (spell) return player.stats.energy.current < spell.energy ? `You need ${spell.energy} energy.` : null;
    return noUse(foodInfo(id)!, player.stats);
  };

  const act = async (action: "attack" | "run" | "item", itemId?: ItemId) => {
    if (busy) return;
    if (action === "attack") void playSound("sword"); // MISC-13
    pending.current ??= { action, itemId, requestId: crypto.randomUUID(), turn: battle.turn, sword: sword ? itemName(sword.itemId) : undefined };
    setBusy(true);
    setTrouble(false);
    try {
      const { sword: swung, ...turn } = pending.current;
      const answer = await takeTurn({ battleId: battle.id, ...turn });
      pending.current = null;
      if (answer.kind === "turn") {
        const { result } = answer;
        if (result.opened) {
          setOpened(result.opened);
          if (!bossOf(battle.enemy)) remember("delving", { deepest: result.opened });
        }
        onStats(result.stats);
        if (result.items) {
          onItems?.(result.items);
          setBag(result.items);
        }
        say(result.events.map((e) => eventText(e, battle.enemy, swung)));
        setBattle(result.battle);
        // The enemy flinches or lunges, only after the server answered (rule 5).
        if (!calm() && result.battle.status === "active") {
          setPose(result.events.some((e) => e.type === "enemy_hit") ? 2 : 3);
          window.setTimeout(() => setPose(1), POSE_MS);
        }
      } else if (answer.kind === "moved") {
        setAuto(false);
        setBattle(answer.battle); // another device or tab moved it on
      } else {
        pending.current = null; // refused: no turn was used
        setAuto(false);
        say([answer.message]);
      }
      setBusy(false);
    } catch {
      // Not knowing whether it counted: offer to send the very same request again (rule 3).
      setAuto(false);
      setTrouble(true);
      setBusy(false);
    }
  };

  // BATTLEUI-7: while Auto is on, the next attack starts by itself, until the fight ends or it can't.
  const next = useRef(act);
  next.current = act;
  useEffect(() => {
    if (!auto || busy) return;
    if (over || cantAttack) return setAuto(false);
    const timer = window.setTimeout(() => void next.current("attack"), battle.turn === autoFrom.current ? 0 : BATTLE_AUTO_GAP_MS);
    return () => window.clearTimeout(timer);
  }, [auto, busy, over, cantAttack, battle.turn]);

  const frame = battle.status === "won" ? 4 : pose;
  const portrait = "h-24 w-24 rounded-2xl bg-peach-100";
  const button = "flex min-h-11 min-w-11 h-[4.5rem] flex-1 flex-col items-center justify-center rounded-2xl font-rounded text-lg leading-tight font-bold shadow-sm disabled:opacity-50";

  return (
    <div className="flex flex-col gap-3">
      {/* BATTLEUI-1: you and the enemy, face to face like in a shop (TOWNUI-6), each with their health. */}
      <div data-testid="battle-fighters" className="grid grid-cols-2 gap-4 rounded-2xl bg-card p-3 text-center shadow-sm">
        <div className="flex min-w-0 flex-col items-center gap-1">
          {avatars ? (
            // AVATAR-22: the player's avatar, a little over the card's edge for a tall hat.
            <div data-testid="battle-avatar" className="flex h-24 w-24 items-end justify-center rounded-2xl bg-peach-100">
              <AvatarFigure avatar={player.avatar ?? DEFAULT_AVATAR} armor={armor} acts label={player.userName} className="h-30 shrink-0" />
            </div>
          ) : (
            <img src={characterIcon(player.iconId)} alt={player.userName} width={96} height={96} className={`${portrait} -scale-x-100`} />
          )}
          <p className="w-full truncate font-rounded font-bold">{player.userName}</p>
          <HealthBar label="Your health" current={health.current} max={health.max} />
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1">
          {/* The enemies are drawn facing left, towards you. */}
          <img data-testid="enemy" data-frame={frame} src={enemyIcon(`${battle.enemy}-${frame}`)} alt={enemyName} width={96} height={96} className={portrait} />
          <p className="w-full text-balance font-rounded font-bold">
            {enemyName}
          </p>
          <HealthBar label={`${enemyName}'s health`} current={battle.enemyHp} max={battle.enemyHpMax} />
        </div>
      </div>

      {/* BATTLEUI-2: the whole fight, the newest on top. VoiceOver hears each turn once, in order. */}
      <p role="status" aria-live="polite" data-testid="battle-message" className="sr-only">
        {turns[0]!.join(" ")}
      </p>
      <div ref={historyRef} role="region" aria-label="What happened" tabIndex={0} data-testid="battle-history" className="h-36 overflow-y-auto overscroll-contain rounded-2xl bg-card px-3 shadow-sm">
        <ol className="divide-y divide-bark/10">
          {turns.map((lines, i) => (
            <li key={turns.length - i} className={`flex flex-col gap-1 py-2 text-sm ${i === 0 ? "font-semibold" : "text-bark/70"}`}>
              {[...lines].reverse().map((line, n) => (
                <p key={n}>{line}</p>
              ))}
            </li>
          ))}
        </ol>
      </div>

      {over ? (
        // Rule 6: the end, with Continue.
        <div data-testid="battle-end" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-4 shadow-sm">
          {battle.status === "won" && (
            <img src={itemIcon((bossOf(battle.enemy)?.drop ?? DROPS[battle.enemy])!)} alt="" width={48} height={48} className="h-16 w-16 rounded-xl bg-peach-100" />
          )}
          <p className="font-rounded text-xl font-bold">{battle.status === "won" ? "You won!" : battle.status === "fled" ? "You got away!" : "Home to rest"}</p>
          {opened && <p className="font-semibold text-orchard">Stage {stageName(opened)} is open!</p>}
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
          {/* BATTLEUI-2: four steady buttons. While Auto is on, the others wait. */}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || trouble || auto || cantAttack}
              aria-describedby={cantAttack ? "no-sword" : undefined}
              onClick={() => void act("attack")}
              className={`${button} bg-peach-600 text-white`}
            >
              Attack{" "}
              {cost > 0 && <span className="text-xs font-normal leading-tight opacity-90">{cost} energy</span>}{" "}
              {chance !== null && <span className="text-xs font-normal leading-tight opacity-90">{chance}% to hit</span>}
            </button>
            <button
              type="button"
              aria-pressed={auto}
              disabled={!auto && (busy || trouble || cantAttack)}
              onClick={() => {
                autoFrom.current = battle.turn;
                setAuto((on) => !on);
              }}
              className={`${button} border-2 ${auto ? "border-orchard bg-orchard text-white" : "border-peach-600 bg-card text-peach-600"}`}
            >
              <AutoArrows turning={auto} />
              <span className="text-base leading-tight">Auto</span>
            </button>
            <button type="button" disabled={busy || trouble || auto} onClick={() => setItemsOpen(true)} className={`${button} bg-card text-bark`}>
              Item
            </button>
            <button type="button" disabled={busy || trouble || auto} onClick={() => void act("run")} className={`${button} bg-card text-bark`}>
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
      {!over && <ToolCard kind="armor" items={bag} noTool={NO_ARMOR} onOffline={onOffline} />}

      {itemsOpen && (
        // COMBAT-7, COMBAT-19: food or a scroll uses the turn; closing costs nothing.
        <Sheet labelledBy="battle-items-title" onClosed={() => setItemsOpen(false)}>
          {(close) => (
            <div className={`${sheetBody} items-center`}>
              <h2 id="battle-items-title" className="font-rounded text-xl font-bold">
                Items
              </h2>
              {usable.length === 0 ? (
                <p>You have no food. Cook some in your kitchen.</p>
              ) : (
                <>
                  <p className="text-sm text-bark/80">{scrolls ? "Using one takes your turn." : "Eating uses your turn."}</p>
                  <div className="flex min-h-0 self-stretch *:flex-1">
                    <Inventory
                      label={scrolls ? "Things to use" : "Food"}
                      view="list"
                      items={usable}
                      onPick={(f) => {
                        close();
                        void act("item", f.itemId as ItemId);
                      }}
                      words={(f) => {
                        const verb = spellInfo(f.itemId) ? "Cast" : isDrink(f.itemId) ? "Drink" : "Eat";
                        return { verb, why: useless(f.itemId), label: `${verb} ${itemName(f.itemId)}` };
                      }}
                    />
                  </div>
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
