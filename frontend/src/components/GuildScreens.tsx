import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { type InventoryItem, itemName, nameFor } from "@shared/items";
import { toolInfo } from "@shared/tools";
import Tabs from "./Tabs";
import type { GuildProfile, GuildView, GuildsResponse } from "@shared/types";
import { type ReactNode, useEffect, useState } from "react";
import { type GuildAnswer, createGuild, getGuild, getGuildProfile, getGuilds, joinGuild, leaveGuild, moveChest, newGuildCode, removeMember } from "../api";
import { BUDDY } from "../guilds";
import { characterIcon, farmIcon, itemIcon, personIcon } from "../icons";
import type { OwnedTool } from "@shared/tools";
import { useMyTools } from "../myTools";
import { SKILL_NAME, skillIcon } from "../skills";
import { UsesBar, usesText } from "./ToolCard";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";
import NameField, { typedNameError } from "./NameField";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";
import TownPage from "./TownPage";

// Join the Club, docs/design/guilds.md and docs/ux/guilds.md: Buddy's page with your guilds, one
// guild (members, code, chest), and a fellow member's profile. The server decides everything.

const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600 disabled:opacity-50";
const card = "flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm";
const heading = "font-rounded text-lg font-bold";
const field = "min-h-11 min-w-0 flex-1 rounded-xl border-2 border-peach-100 bg-white px-3 text-lg font-semibold text-peach-600 focus:border-peach-600";
const PRICE = balance.guilds.createPrice;
const members = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

const Waiting = ({ children }: { children: ReactNode }) => (
  <p role="status" className="pt-5 text-center text-stone-600">
    {children}
  </p>
);

interface Common {
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
}

/** GUILDUI-1, GUILDUI-2: Buddy, your guilds, joining with a code and starting one. */
export function GuildsScreen({ gold: have, onOpen, onItems, onOffline, random = Math.random }: Common & { gold: number | null; onOpen: (guild: { id: string; name: string }) => void; random?: () => number }) {
  const [answer, setAnswer] = useState<GuildsResponse | null>(null);
  const [greeting] = useState(() => BUDDY.greetings[Math.floor(random() * BUDDY.greetings.length)]!);
  const [said, setSaid] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getGuilds().then(setAnswer).catch(onOffline);
  }, [onOffline]);

  if (!answer) return <Waiting>Buddy is finding the right key…</Waiting>;

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      setBusy(false);
    } catch {
      onOffline();
    }
  };
  const join = () =>
    run(async () => {
      const result = await joinGuild(code);
      if (result.kind === "refused") return setSaid(result.code === "no_guild" ? BUDDY.wrongCode : result.message);
      setCode("");
      setSaid(BUDDY.joined);
      setAnswer(await getGuilds());
    });
  const create = () =>
    run(async () => {
      const result = await createGuild(name);
      if (result.kind === "refused") return result.code === "invalid_name" ? setRefusal(result.message) : setSaid(result.message);
      onItems?.(result.answer.items);
      setName("");
      setSaid(BUDDY.created);
      setAnswer(await getGuilds());
    });
  const short = have !== null && have < PRICE;

  const guilds = (
    <div className="flex flex-col gap-4">
      {answer.guilds.length > 0 && (
        <section aria-labelledby="your-guilds" className="flex flex-col gap-2">
          <h2 id="your-guilds" className={heading}>
            Your guilds
          </h2>
          <ul className="flex flex-col gap-2">
            {answer.guilds.map((g) => (
              <li key={g.id}>
                <MenuItemRow iconSrc={personIcon("buddy")} name={g.name} description={`${members(g.members)}${g.master ? " · You're the guild master" : ""}`} onClick={() => onOpen(g)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="join-guild" className={card}>
        <h2 id="join-guild" className={heading}>
          Join a guild
        </h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void join();
          }}
        >
          <input aria-label="Guild code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} className={`${field} tracking-wider`} />
          <button type="submit" disabled={busy || code.trim() === ""} className={primary}>
            Join
          </button>
        </form>
      </section>

      <section aria-labelledby="start-guild" className={card}>
        <h2 id="start-guild" className={heading}>
          Start a guild
        </h2>
        <NameField
          id="guild-name"
          label="Guild name"
          value={name}
          onChange={(v) => {
            setName(v);
            setRefusal(null);
          }}
          refusal={name === "" ? "3 to 20 characters" : refusal}
        />
        <button type="button" disabled={busy || short || name === "" || typedNameError(name) !== null || refusal !== null} onClick={() => setAsking(true)} className={primary}>
          {short ? `You need ${peachies(PRICE)}` : `Start it for ${peachies(PRICE)}`}
        </button>
      </section>

      {asking && (
        <ConfirmDialog
          tone="normal"
          title={`Start ${name.trim()}?`}
          text={`It costs ${peachies(PRICE)}. You'll be the guild master.`}
          confirmLabel="Start it"
          cancelLabel="Not now"
          onConfirm={() => {
            setAsking(false);
            void create();
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );

  return <TownPage person="buddy" name={BUDDY.name} line={BUDDY.menuLine} says={said ?? (answer.guilds.length === 0 ? BUDDY.none : greeting)} testId="buddy-says" lines={BUDDY.greetings} onTalk={setSaid} random={random} tabs={[{ name: "Guilds", content: guilds }]} />;
}

/** A grid of items to pick from. */
function ItemGrid({ label, items, onPick }: { label: string; items: InventoryItem[]; onPick?: (item: InventoryItem) => void }) {
  return (
    <ul aria-label={label} className="grid grid-cols-4 gap-2">
      {items.map((item) => {
        const inside = (
          <>
            <img src={itemIcon(item.itemId)} alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-peach-100" />
            <span className="line-clamp-2 text-[11px] font-semibold leading-tight">{itemName(item.itemId)}</span>
            <span className="text-[11px] tabular-nums text-bark/70">×{item.quantity.toLocaleString("en-US")}</span>
          </>
        );
        const look = "flex min-h-11 min-w-11 w-full flex-col items-center gap-0.5 rounded-xl p-1 text-center";
        return (
          <li key={item.itemId} className="flex">
            {onPick ? (
              <button type="button" aria-label={`${itemName(item.itemId)}, ${item.quantity}`} onClick={() => onPick(item)} className={`${look} active:bg-peach-100`}>
                {inside}
              </button>
            ) : (
              <div className={look}>{inside}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** How many of one thing to move, typed or all of it. A tool taken out is always one (GUILD-9). */
function MoveSheet({ item, move, busy, onMove, onClosed }: { item: InventoryItem; move: "put" | "take"; busy: boolean; onMove: (n: number) => Promise<void>; onClosed: () => void }) {
  const max = move === "take" && toolInfo(item.itemId) ? 1 : Math.min(item.quantity, balance.guilds.maxMove);
  const [typed, setTyped] = useState("1");
  const n = Number(typed);
  const ok = Number.isInteger(n) && n >= 1 && n <= max;
  const word = move === "put" ? "Put in" : "Take";
  return (
    <Sheet labelledBy="move-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex flex-col items-center gap-3">
          <img src={itemIcon(item.itemId)} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
          <h2 id="move-title" className="font-rounded text-xl font-bold">
            {itemName(item.itemId)} ×{item.quantity.toLocaleString("en-US")}
          </h2>
          {max > 1 && (
            <div className="flex w-full gap-2">
              <input aria-label="How many" type="text" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value.replace(/[^0-9]/g, ""))} className={`${field} text-center`} />
              <button type="button" onClick={() => setTyped(String(max))} className={secondary}>
                All
              </button>
            </div>
          )}
          <button
            type="button"
            disabled={busy || !ok}
            onClick={async () => {
              await onMove(n);
              close();
            }}
            className={`${primary} w-full`}
          >
            {ok ? `${word} ${n.toLocaleString("en-US")}` : `1 to ${max.toLocaleString("en-US")}`}
          </button>
          <button type="button" onClick={close} className="min-h-11 w-full rounded-xl px-6 font-semibold text-bark/70">
            Close
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** GUILDUI-7: which of these tools to move; each keeps its uses left. */
function MoveToolSheet({ item, move, tools, busy, onMove, onClosed }: { item: InventoryItem; move: "put" | "take"; tools: OwnedTool[]; busy: boolean; onMove: (toolId: string | null) => Promise<void>; onClosed: () => void }) {
  return (
    <Sheet labelledBy="move-tool-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex flex-col gap-3 text-left">
          <h2 id="move-tool-title" className="font-rounded text-xl font-bold">
            {move === "put" ? "Put in" : "Take out"} which {itemName(item.itemId)}?
          </h2>
          <ul aria-label="Which one" className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto p-1">
            {tools.map((t) => (
              <li key={`${t.id}-${t.inUse}`}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await onMove(t.id);
                    close();
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-sm ring-1 ring-bark/10 active:bg-peach-100"
                >
                  <img src={itemIcon(t.itemId)} alt="" width={40} height={40} className="h-10 w-10 rounded-xl bg-peach-100" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{usesText(t)}{t.count > 1 ? ` ×${t.count}` : ""}</span>
                    <UsesBar tool={t} />
                  </span>
                  {t.inUse && <span className="shrink-0 text-sm font-semibold text-orchard">In use</span>}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={close} className="min-h-11 w-full rounded-xl px-6 font-semibold text-bark/70">
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** GUILDUI-3 to GUILDUI-5: one guild: its members, the master's code, the chest, and leaving. */
export function GuildScreen({ guildId, bag, openTab, onMember, onLeft, onItems, onOffline, onToast }: Common & { guildId: string; bag: InventoryItem[] | null; openTab?: string; onMember: (member: { id: string; name: string }) => void; onLeft: () => void }) {
  const [guild, setGuild] = useState<GuildView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<null | "leave" | "code" | { id: string; name: string }>(null);
  const [putting, setPutting] = useState(false);
  const [moving, setMoving] = useState<{ item: InventoryItem; move: "put" | "take" } | null>(null);

  // Out of the guild (removed, or it closed): back to Buddy.
  const load = async () => {
    const result = await getGuild(guildId);
    if (result.kind === "done") setGuild(result.answer);
    else onLeft();
  };
  useEffect(() => {
    load().catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per guild
  }, [guildId]);

  const myTools = useMyTools(bag);
  if (!guild) return <Waiting>Knocking on the clubhouse door…</Waiting>;

  /** Runs one action; a refusal shows the server's words and reads the guild again. */
  const run = async <T,>(action: () => Promise<GuildAnswer<T>>, after: (answer: T) => void) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      if (result.kind === "done") after(result.answer);
      else {
        setMessage(result.message);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };
  const move = (item: InventoryItem, way: "put" | "take", n: number, toolId?: string | null) =>
    run(
      () => moveChest(guild.id, way, item.itemId, n, toolId),
      ({ guild: now, items }) => {
        setGuild(now);
        onItems?.(items);
        onToast?.({ icon: itemIcon(item.itemId), text: `${way === "put" ? "−" : "+"}${n.toLocaleString("en-US")} ${nameFor(item.itemId, n)}` });
      },
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guild.code!);
      onToast?.({ text: "Code copied" });
    } catch {
      setMessage("Couldn't copy. Press and hold the code instead.");
    }
  };
  const alone = guild.members.length === 1;
  // GUILD-9: Wooden tools can't go in.
  const mine = (bag ?? []).filter((i) => i.quantity > 0 && toolInfo(i.itemId)?.tier !== "wooden");

  return (
    <div className="flex flex-col gap-4">
      {message && (
        <p role="status" className="text-center font-semibold text-peach-600">
          {message}
        </p>
      )}

      {/* GUILDUI-8: the Guild tab is the guild master's. */}
      <Tabs
        label={guild.name}
        start={openTab}
        tabs={[
          {
            name: "Chest",
            content: (
              <section aria-labelledby="guild-chest" className={card}>
                <h2 id="guild-chest" className={heading}>
                  Guild chest
                </h2>
                {guild.chest.length === 0 ? <p className="text-bark/70">The chest is empty.</p> : <ItemGrid label="In the chest" items={guild.chest} onPick={(item) => setMoving({ item, move: "take" })} />}
                <button type="button" disabled={busy || mine.length === 0} onClick={() => setPutting(true)} className={primary}>
                  Put something in
                </button>
              </section>
            ),
          },
          {
            name: "Members",
            content: (
              <div className="flex flex-col gap-4">
                <section aria-labelledby="members" className={card}>
                  <h2 id="members" className={heading}>
                    {members(guild.members.length)}
                  </h2>
                  <ul aria-label="Members" className="flex flex-col gap-2">
                    {guild.members.map((m) => (
                      <li key={m.id} className="flex items-center gap-2">
                        <button type="button" aria-label={`${m.userName}, level ${m.level}${m.master ? ", guild master" : ""}${m.you ? ", you" : ""}`} onClick={() => onMember({ id: m.id, name: m.userName })} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left active:bg-peach-100">
                          <img src={characterIcon(m.iconId)} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl bg-peach-100" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{m.userName}</span>
                            <span className="block text-sm text-bark/70">{[`Lv ${m.level}`, m.master && "Guild master", m.you && "You"].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span aria-hidden="true" className="text-2xl text-peach-600">›</span>
                        </button>
                        {guild.master && !m.you && (
                          <button type="button" aria-label={`Remove ${m.userName}`} disabled={busy} onClick={() => setAsking({ id: m.id, name: m.userName })} className={`${secondary} text-sm`}>
                            Remove
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
                <button type="button" disabled={busy} onClick={() => setAsking("leave")} className={secondary}>
                  Leave guild
                </button>
              </div>
            ),
          },
          ...(guild.code
            ? [
                {
                  name: "Guild",
                  content: (
                    <section aria-labelledby="guild-code" className={card}>
                      <h2 id="guild-code" className={heading}>
                        Guild code
                      </h2>
                      <p data-testid="guild-code" className="select-all rounded-xl bg-peach-100 p-3 text-center font-mono text-2xl font-bold tracking-widest [-webkit-user-select:all]">
                        {guild.code}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => void copy()} className={primary}>
                          Copy
                        </button>
                        <button type="button" disabled={busy} onClick={() => setAsking("code")} className={secondary}>
                          New code
                        </button>
                      </div>
                    </section>
                  ),
                },
              ]
            : []),
        ]}
      />

      {putting && (
        <Sheet labelledBy="put-title" onClosed={() => setPutting(false)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <h2 id="put-title" className="font-rounded text-xl font-bold">
                From your Bag
              </h2>
              <div className="max-h-[55vh] overflow-y-auto">
                <ItemGrid
                  label="Your Bag"
                  items={mine}
                  onPick={(item) => {
                    setMoving({ item, move: "put" });
                    setPutting(false);
                  }}
                />
              </div>
              <button type="button" onClick={close} className="min-h-11 w-full rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
      {moving && toolInfo(moving.item.itemId) && (
        <MoveToolSheet
          item={moving.item}
          move={moving.move}
          tools={((moving.move === "put" ? myTools : guild.chestTools) ?? []).filter((t) => t.itemId === moving.item.itemId)}
          busy={busy}
          onMove={(toolId) => move(moving.item, moving.move, 1, toolId)}
          onClosed={() => setMoving(null)}
        />
      )}
      {moving && !toolInfo(moving.item.itemId) && <MoveSheet item={moving.item} move={moving.move} busy={busy} onMove={(n) => move(moving.item, moving.move, n)} onClosed={() => setMoving(null)} />}
      {asking && (
        <ConfirmDialog
          title={asking === "leave" ? `Leave ${guild.name}?` : asking === "code" ? "Get a new code?" : `Remove ${asking.name}?`}
          text={
            asking === "leave"
              ? alone
                ? `You're the last one here, so the guild closes${guild.chest.length > 0 ? " and everything in the chest is lost" : ""}.`
                : guild.master
                  ? "The longest member becomes the guild master."
                  : "You'll need the code to come back."
              : asking === "code"
                ? "The old one stops working."
                : "They're out right away, and the guild gets a new code."
          }
          confirmLabel={asking === "leave" ? "Leave" : asking === "code" ? "New code" : "Remove"}
          cancelLabel="Not now"
          onConfirm={() => {
            const what = asking;
            setAsking(null);
            if (what === "leave") void run(() => leaveGuild(guild.id), onLeft);
            else if (what === "code") void run(() => newGuildCode(guild.id), setGuild);
            else void run(() => removeMember(guild.id, what.id), setGuild);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
  );
}

/** GUILDUI-6: a member's profile: card, skills, farm and Bag, read-only. */
export function GuildMemberScreen({ guildId, memberId, onLeft, onOffline }: { guildId: string; memberId: string; onLeft: () => void; onOffline: () => void }) {
  const [them, setThem] = useState<GuildProfile | null>(null);
  useEffect(() => {
    getGuildProfile(guildId, memberId)
      .then((r) => (r.kind === "done" ? setThem(r.answer) : onLeft()))
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per member
  }, [guildId, memberId]);
  if (!them) return <Waiting>Looking them up…</Waiting>;
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <img src={characterIcon(them.iconId)} alt="" width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl bg-peach-100" />
        <div className="min-w-0">
          <p className="font-rounded text-xl font-bold">{them.userName}</p>
          <p className="text-bark/80">Level {them.level}</p>
        </div>
      </div>
      <section aria-labelledby="their-farm" className={card}>
        <h2 id="their-farm" className={`${heading} flex items-center gap-2`}>
          {them.farm && <img src={farmIcon(them.farm.iconId)} alt="" width={40} height={40} className="h-10 w-10 rounded-xl bg-peach-100" />}
          {them.farm?.name ?? "No farm yet"}
        </h2>
        <ul className="text-sm">
          <li>Day {them.dayCount + 1} on the farm</li>
          <li>{count(them.plots, "plot")}</li>
          <li>{count(them.barns, "barn")} · {count(them.cows, "cow")}</li>
          <li>{count(them.coops, "coop")} · {count(them.chickens, "chicken")}</li>
          <li>{count(them.dogs, "dog")}</li>
        </ul>
      </section>
      <section aria-labelledby="their-skills" className={card}>
        <h2 id="their-skills" className={heading}>
          Skills
        </h2>
        <ul className="grid grid-cols-2 gap-2">
          {them.skills.map((s) => (
            <li key={s.skill} className="flex items-center gap-2 text-sm">
              <img src={skillIcon(s.skill)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
              <span>
                <span className="font-semibold">{SKILL_NAME[s.skill]}</span> · {s.level}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="their-bag" className={card}>
        <h2 id="their-bag" className={heading}>
          Bag
        </h2>
        {them.items.length === 0 ? <p className="text-bark/70">Nothing in it.</p> : <ItemGrid label="Their Bag" items={them.items} />}
      </section>
    </div>
  );
}
