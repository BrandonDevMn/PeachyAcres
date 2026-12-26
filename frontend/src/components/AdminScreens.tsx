import { type BagItemId, ITEMS, type InventoryItem, MEDAL_COLORS, itemName, nameFor, medalId, medalOf } from "@shared/items";
import AvatarHead from "./AvatarHead";
import type { AdminLogResponse, AdminPlayer, AdminPlayerDetails, AdminPlayerResponse, AdminPlayersResponse, Card } from "@shared/types";
import { type ReactNode, useEffect, useState } from "react";
import { adminChange, adminLog, adminPlayer, adminPlayers } from "../api";
import { animalIcon, itemIcon, menuIcon } from "../icons";
import { SKILL_NAME, skillIcon } from "../skills";
import { COAT_NAME, sleepingPicture } from "../dogs";
import { ENEMY_NAMES } from "./BattleScreen";
import ConfirmDialog from "./ConfirmDialog";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard from "./ItemCard";
import MenuItemRow from "./MenuItemRow";
import Sheet, { sheetBody } from "./Sheet";

// The admin panel, docs/design/admin.md: every player (search), one player's Bag with add
// and remove (removals ask first; docs/ux/inventory.md), and the log of changes. The server checks every call. docs/design/admin.md:
// a player's page has tabs (Summary, Bag, Skills, Farm, Animals), read-only but for the Bag, and
// times show the date and time in the phone's own time zone.

/** "Dec 19, 2026, 3:42 PM" in the phone's time zone, or "never". */
export const dateTime = (ms: number | null) =>
  ms === null ? "never" : new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const date = dateTime;

const failed = "Couldn't load that. Admins only.";

export function AdminScreen({ onOpen, onLog }: { onOpen: (player: AdminPlayer) => void; onLog: () => void }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<AdminPlayersResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      adminPlayers(q.trim())
        .then((l) => live && setList(l))
        .catch(() => live && setError(true));
    }, q ? 250 : 0);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [q]);

  return (
    <div className="flex flex-col gap-3">
      <MenuItemRow iconSrc={menuIcon("settings")} name="Recent changes" description="Every add and remove, newest first" onClick={onLog} />
      <label htmlFor="admin-search" className="font-semibold">
        Search players
      </label>
      <input
        id="admin-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Character or farm name"
        className="min-h-11 rounded-xl border-2 border-peach-100 bg-white px-3"
      />
      {error ? (
        <p role="alert" className="text-red-700">
          {failed}
        </p>
      ) : !list ? (
        <p role="status" className="text-center text-stone-600">
          Loading players…
        </p>
      ) : list.players.length === 0 ? (
        <p className="text-center text-bark/70">No players match.</p>
      ) : (
        <ul aria-label="Players" className="flex flex-col gap-2">
          {list.players.map((p) => (
            <li key={p.id}>
              <MenuItemRow
                icon={<AvatarHead avatar={p.avatar} armor={p.armor} className="h-10 w-10 rounded-lg" />}
                name={p.userName ?? "(no character yet)"}
                description={`${p.farmName ?? "No farm"} · ${p.level ? `Lv ${p.level} · ` : ""}${p.stats ? `Day ${p.stats.dayCount + 1} · ` : ""}last played ${date(p.lastPlayedAt)}`}
                onClick={() => onOpen(p)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Every item an admin can give: the game's items, then a medal of each colour (the tier is typed). */
const EVERY_ITEM: InventoryItem[] = [...ITEMS.map((i) => i.id), ...MEDAL_COLORS.map((c) => medalId(c, 1))].map((itemId) => ({ itemId, quantity: 1 }));
/** ADMIN-4: the most in one change, as the server says. */
const MOST = 9_999;
const add = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const remove = "min-h-11 min-w-11 w-full rounded-xl border-2 border-red-700 bg-white px-3 font-semibold text-red-700 disabled:opacity-50";

/** ADMIN-4: how many of a new item to add; a medal's tier too. */
function AddCard({ item, busy, onAdd, onClosed }: { item: InventoryItem; busy: boolean; onAdd: (itemId: BagItemId, n: number) => Promise<void>; onClosed: () => void }) {
  const [tier, setTier] = useState("1");
  const medal = medalOf(item.itemId);
  const itemId = medal ? medalId(medal.color, Math.max(1, Number(tier))) : item.itemId;
  return (
    <ItemCard item={{ itemId, quantity: 1 }} count={false} onClosed={onClosed}>
      {(close) => (
        <>
          {medal && (
            <label className="flex items-center gap-2 text-sm font-semibold">
              Tier
              <input type="text" inputMode="numeric" value={tier} onChange={(e) => setTier(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-peach-100 bg-white px-3 text-base" />
            </label>
          )}
          <HowMany max={MOST} name={itemName(itemId)} all={false}>
            {(n) => (
              <button
                type="button"
                disabled={busy || n === null}
                onClick={async () => {
                  await onAdd(itemId, n!);
                  close();
                }}
                className={add}
              >
                Add{n === null ? "" : ` ${n.toLocaleString("en-US")}`}
              </button>
            )}
          </HowMany>
        </>
      )}
    </ItemCard>
  );
}

export function AdminPlayerScreen({ id }: { id: string }) {
  const [answer, setAnswer] = useState<AdminPlayerResponse | null>(null);
  const [error, setError] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [adding, setAdding] = useState<InventoryItem | null>(null);
  const [asking, setAsking] = useState<{ itemId: BagItemId; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    adminPlayer(id)
      .then(setAnswer)
      .catch(() => setError(true));
  }, [id]);

  if (error) {
    return (
      <p role="alert" className="text-red-700">
        {failed}
      </p>
    );
  }
  if (!answer) {
    return (
      <p role="status" className="text-center text-stone-600">
        Loading player…
      </p>
    );
  }

  const { player, items, details } = answer;
  const who = player.userName ?? "this player";

  const apply = async (itemId: BagItemId, change: number) => {
    setBusy(true);
    try {
      setAnswer(await adminChange(player.id, itemId, change));
      setSaid(`${change > 0 ? "Added" : "Removed"} ${Math.abs(change)} ${nameFor(itemId, Math.abs(change))}.`);
    } catch {
      setSaid("That didn't work. Try again.");
    }
    setBusy(false);
  };

  const header = (
      <section className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <AvatarHead avatar={player.avatar} armor={player.armor} className="h-16 w-16 rounded-xl" />
        <div>
          <h2 className="font-rounded text-lg font-bold">{player.userName ?? "(no character yet)"}</h2>
          <p className="text-sm text-bark/70">{player.farmName ?? "No farm yet"}</p>
          <p className="text-sm text-bark/70">
            Joined {date(player.joinedAt)} · last played {date(player.lastPlayedAt)}
          </p>
          {player.stats && (
            <p data-testid="admin-stats" className="text-sm text-bark/70">
              {player.level ? `Level ${player.level} · ` : ""}Day {player.stats.dayCount + 1} · energy {player.stats.energy} · health {player.stats.health} · {player.stats.plots} plots · {player.stats.barns} barns · {player.stats.coops} coops
            </p>
          )}
        </div>
      </section>
  );

  const bagSections = (
    <section aria-labelledby="admin-bag" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="admin-bag" className="font-rounded text-lg font-bold">
          Their Bag
        </h2>
        <button type="button" disabled={busy} onClick={() => setChoosing(true)} className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-4 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
          Add an item
        </button>
      </div>
      {said && (
        <p role="status" className="font-semibold text-peach-600">
          {said}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-bark/70">Empty.</p>
      ) : (
        <Inventory
          label="Their items"
          items={items}
          card={(item, closed) => (
            <ItemCard item={item} onClosed={closed}>
              {(close) => (
                <HowMany max={MOST} name={itemName(item.itemId)} all={false}>
                  {(n) => (
                    <>
                      <button type="button" disabled={busy || n === null} onClick={() => {
                          setAsking({ itemId: item.itemId, n: n! });
                          close();
                        }} className={remove}>
                        Remove
                      </button>
                      <button type="button" disabled={busy || n === null} onClick={async () => {
                          await apply(item.itemId, n!);
                          close();
                        }} className={add}>
                        Add
                      </button>
                    </>
                  )}
                </HowMany>
              )}
            </ItemCard>
          )}
        />
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      {header}
      {details ? <PlayerTabs details={details} bag={bagSections} /> : bagSections}
      {choosing && (
        <Sheet labelledBy="every-item-title" onClosed={() => setChoosing(false)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="every-item-title" className="font-rounded text-xl font-bold">
                Add which item?
              </h2>
              <Inventory
                label="Every item"
                items={EVERY_ITEM}
                counts={false}
                onPick={(item) => {
                  setAdding(item);
                  setChoosing(false);
                }}
              />
              <button type="button" onClick={close} className="min-h-11 min-w-11 w-full shrink-0 rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
      {adding && <AddCard item={adding} busy={busy} onAdd={(itemId, n) => apply(itemId, n)} onClosed={() => setAdding(null)} />}
      {asking && (
        <ConfirmDialog
          title="Remove items?"
          text={`Remove ${asking.n.toLocaleString("en-US")} ${itemName(asking.itemId)} from ${who}?`}
          confirmLabel="Remove"
          cancelLabel="Cancel"
          onConfirm={() => {
            setAsking(null);
            void apply(asking.itemId, -asking.n);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
  );
}

const TABS = ["Summary", "Bag", "Skills", "Farm", "Animals"] as const;
type Tab = (typeof TABS)[number];

const card = "flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm";
const SUIT: Record<Card["suit"], string> = { hearts: "♥", diamonds: "♦", clubs: "♣", spades: "♠" };
const cardText = (c: Card | null) => (c ? `${c.rank}${SUIT[c.suit]}` : "🂠");
const yes = (b: boolean, word: string) => (b ? word : `not ${word}`);

/** docs/design/admin.md: the tabs; only the Bag changes anything. */
function PlayerTabs({ details, bag }: { details: AdminPlayerDetails; bag: ReactNode }) {
  const [tab, setTab] = useState<Tab>("Summary");
  const d = details;
  return (
    <>
      <div role="tablist" aria-label="Player" className="grid grid-cols-5 gap-1 rounded-2xl bg-card p-1 shadow-sm">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`admin-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="admin-tab-panel"
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-xl px-1 text-sm font-semibold ${tab === t ? "bg-peach-600 text-white" : "text-bark"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="admin-tab-panel" aria-labelledby={`admin-tab-${tab}`} className="flex flex-col gap-3">
        {tab === "Summary" && (
          <>
            <section aria-label="Level" className={card}>
              <p className="font-semibold">Level {d.level}</p>
              <p className="text-sm text-bark/70">
                Skill levels {d.levelProgress.sum} of {d.levelProgress.next} for level {d.level + 1}
              </p>
            </section>
            <section aria-label="Right now" className={card}>
              <h3 className="font-rounded font-bold">Right now</h3>
              <p data-testid="admin-battle">
                {d.battle ? `In a battle with ${ENEMY_NAMES[d.battle.enemy as keyof typeof ENEMY_NAMES] ?? d.battle.enemy} (${d.battle.enemyHp}/${d.battle.enemyHpMax} health, turn ${d.battle.turn})` : "Not in a battle"}
              </p>
              <p data-testid="admin-blackjack">
                {d.blackjack
                  ? `Blackjack hand open: ${d.blackjack.player.map(cardText).join(" ")} (${d.blackjack.playerTotal}) vs the dealer's ${d.blackjack.dealer.map(cardText).join(" ")} (${d.blackjack.dealerTotal})`
                  : "No Blackjack hand open"}
              </p>
              <p data-testid="admin-letters">{d.letters === 0 ? "No letters waiting" : `${d.letters} ${d.letters === 1 ? "letter" : "letters"} waiting`}</p>
            </section>
          </>
        )}
        {tab === "Bag" && bag}
        {tab === "Skills" && (
          <ul aria-label="Their skills" className={card}>
            {d.skills.map((s) => (
              <li key={s.skill} className="flex items-center gap-2">
                <img src={skillIcon(s.skill)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
                <span className="flex-1 font-semibold">
                  {SKILL_NAME[s.skill]} · Level {s.level}
                </span>
                <span className="text-sm tabular-nums text-bark/70">
                  {s.xp}/{s.xpToNext} XP{s.skill === "combat" ? "" : ` · ${s.chance}%`}
                </span>
              </li>
            ))}
          </ul>
        )}
        {tab === "Farm" &&
          (d.plots.length === 0 ? (
            <p className="text-bark/70">No plots.</p>
          ) : (
            d.plots.map((p) => (
              <section key={p.plot} aria-label={`Plot ${p.plot}`} className={card}>
                <h3 className="font-rounded font-bold">Plot {p.plot}</h3>
                <ul className="grid grid-cols-2 gap-1 text-sm">
                  {p.slots.map((s) => (
                    <li key={s.slot}>
                      {s.slot}: {s.crop ? `${itemName(s.crop as never)}, ${s.fruited ? "gave a fruit today" : s.wateredToday ? "watered today" : "thirsty"}` : "empty"}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          ))}
        {tab === "Animals" && (
          <>
            {d.barns.length + d.coops.length + d.kennels.length === 0 && <p className="text-bark/70">No barns, coops or kennels yet.</p>}
            {d.barns.map((b) => (
              <section key={`b${b.barn}`} aria-label={`Barn ${b.barn}`} className={card}>
                <h3 className="font-rounded font-bold">
                  Barn {b.barn} · trough {b.trough ? "full" : "empty"}
                </h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {b.stalls.map((cow, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <img src={animalIcon("cow")} alt="" width={24} height={24} className={`h-6 w-6 ${cow ? "" : "opacity-30"}`} />
                      {cow ? `${cow.name}: ${yes(cow.fed, "fed")}, ${yes(cow.milkedToday, "milked today")}` : `Stall ${i + 1}: empty`}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {d.coops.map((c) => (
              <section key={`c${c.coop}`} aria-label={`Coop ${c.coop}`} className={card}>
                <h3 className="font-rounded font-bold">
                  Coop {c.coop} · trough {c.trough ? "full" : "empty"}
                </h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {c.nests.map((hen, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <img src={animalIcon("chicken")} alt="" width={24} height={24} className={`h-6 w-6 ${hen ? "" : "opacity-30"}`} />
                      {hen ? `${hen.name}: ${yes(hen.fed, "fed")}, ${yes(hen.gatheredToday, "gathered today")}` : `Nest ${i + 1}: empty`}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {d.kennels.map((k) => (
              <section key={`k${k.kennel}`} aria-labelledby={`k${k.kennel}`} className={card}>
                <h3 id={`k${k.kennel}`} className="font-rounded font-bold">
                  Kennel {k.kennel} · trough {k.trough ? "full" : "empty"}
                </h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {k.dogs.map((dog, i) => (
                    <li key={i} className="flex items-center gap-2">
                      {dog && <img src={sleepingPicture(dog.coat)} alt="" width={24} height={24} className="h-6 w-6" />}
                      {dog ? `${dog.name} (${COAT_NAME[dog.coat]}): ${yes(dog.fed, "fed")}, ${dog.wentToday ? "been on today's adventure" : "not out yet today"}` : `Spot ${i + 1}: empty`}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </>
  );
}

export function AdminLogScreen() {
  const [log, setLog] = useState<AdminLogResponse | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    adminLog()
      .then(setLog)
      .catch(() => setError(true));
  }, []);
  if (error) {
    return (
      <p role="alert" className="text-red-700">
        {failed}
      </p>
    );
  }
  if (!log) {
    return (
      <p role="status" className="text-center text-stone-600">
        Loading changes…
      </p>
    );
  }
  if (log.entries.length === 0) return <p className="text-center text-bark/70">No changes yet.</p>;
  return (
    <ul aria-label="Recent changes" className="flex flex-col gap-2">
      {log.entries.map((e) => (
        <li key={e.id} className="rounded-xl bg-card p-3 text-sm shadow-sm">
          <span className="font-semibold">{e.adminName}</span> {e.change > 0 ? "added" : "removed"} {Math.abs(e.change)} {nameFor(e.itemId as never, Math.abs(e.change))}{" "}
          {e.change > 0 ? "to" : "from"} <span className="font-semibold">{e.playerName}</span>
          <span className="block text-bark/70">{new Date(e.at).toLocaleString("en-US", { timeZone: "UTC" })} UTC</span>
        </li>
      ))}
    </ul>
  );
}
