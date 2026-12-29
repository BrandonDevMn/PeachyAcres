import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { type InventoryItem, itemName, nameFor, medalOf } from "@shared/items";
import { type OwnedTool, toolInfo } from "@shared/tools";
import FullScreen, { FullScreenButton } from "./FullScreen";
import Tabs from "./Tabs";
import Tank from "./Tank";
import type { GuildProfile, GuildView, GuildsResponse } from "@shared/types";
import { type ReactNode, useEffect, useState } from "react";
import { type GuildAnswer, createGuild, getGuild, getGuildProfile, getGuilds, joinGuild, leaveGuild, moveChest, newGuildCode, removeMember } from "../api";
import { BUDDY } from "../guilds";
import { farmIcon, itemIcon, menuIcon, personIcon } from "../icons";
import { type Thing, isOneOf, nameOf, thingKey } from "../enchanted";
import { useMyTools } from "../myTools";
import { SKILL_NAME, skillIcon } from "../skills";
import GiftSheet from "./GiftSheet";
import { useSpare } from "./AvatarScenes";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard from "./ItemCard";
import ToolMove from "./ToolMove";
import AvatarHead from "./AvatarHead";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";
import NameField, { typedNameError } from "./NameField";
import Sheet, { sheetBody } from "./Sheet";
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

/** GUILDUI-3 to GUILDUI-5: one guild: its members, the master's code, the chest, and leaving. */
export function GuildScreen({ guildId, bag, openTab, onMember, onLeft, onItems, onOffline, onToast }: Common & { guildId: string; bag: InventoryItem[] | null; openTab?: string; onMember: (member: { id: string; name: string }) => void; onLeft: () => void }) {
  const [guild, setGuild] = useState<GuildView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<null | "leave" | "code" | { id: string; name: string }>(null);
  const [putting, setPutting] = useState(false);
  const [giving, setGiving] = useState<Thing | null>(null);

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
  // GUILD-9, GUILD-11: Trusty tools and Medals can't go in, nor what's being worn (AVATAR-28).
  const mine = useSpare(bag ?? []).filter((i) => !toolInfo(i.itemId)?.lasting && !medalOf(i.itemId));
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
  const move = (item: InventoryItem, way: "put" | "take", n: number, which?: OwnedTool) =>
    run(
      () => moveChest(guild.id, way, item.itemId, n, which),
      ({ guild: now, items }) => {
        setGuild(now);
        onItems?.(items);
        onToast?.({ icon: itemIcon(item.itemId), text: `${way === "put" ? "−" : "+"}${n.toLocaleString("en-US")} ${which ? nameOf(which) : nameFor(item.itemId, n)}` });
      },
    );
  /** How many to put in or take (GUILDUI-5). */
  const moveButton = (item: InventoryItem, way: "put" | "take", done?: () => void) => (
    <HowMany key={`${item.itemId}-${item.quantity}`} max={Math.min(item.quantity, balance.guilds.maxMove)} name={itemName(item.itemId)}>
      {(n) => (
        <button
          type="button"
          disabled={busy || n === null}
          onClick={async () => {
            await move(item, way, n!);
            done?.();
          }}
          className={`${primary} w-full`}
        >
          {way === "put" ? "Put in" : "Take"}
          {n !== null && ` ${n.toLocaleString("en-US")}`}
        </button>
      )}
    </HowMany>
  );
  /** GUILDUI-7: how many of these tools, and which ones if they don't all have the same uses left. */
  const moveTools = (item: Thing, way: "put" | "take", done: () => void) => (
    <ToolMove
      item={item}
      word={way === "put" ? "Put in" : "Take"}
      tools={((way === "put" ? myTools : guild.chestTools) ?? []).filter((t) => isOneOf(t, item))}
      busy={busy}
      onMove={async (n, which) => {
        await move(item, way, n, which);
        done();
      }}
    />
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
                <button type="button" disabled={busy || mine.length === 0} onClick={() => setPutting(true)} className={primary}>
                  Put something in
                </button>
                {guild.chest.length === 0 ? (
                  <p className="text-bark/70">The chest is empty.</p>
                ) : (
                  <Inventory
                    label="In the chest"
                    items={guild.chest}
                    tools={guild.chestTools}
                    card={(item, closed) => (
                      <ItemCard key={thingKey(item)} item={item} onClosed={closed}>
                        {(close) => (toolInfo(item.itemId) ? moveTools(item, "take", close) : moveButton(item, "take", close))}
                      </ItemCard>
                    )}
                  />
                )}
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
                          <AvatarHead avatar={m.avatar} armor={m.armor} className="h-10 w-10 rounded-xl" />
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
            <div className={sheetBody}>
              <h2 id="put-title" className="font-rounded text-xl font-bold">
                From your Bag
              </h2>
              <Inventory
                label="Your Bag"
                items={mine}
                tools={myTools}
                onPick={(item) => {
                  setGiving(item);
                  setPutting(false);
                }}
              />
              <button type="button" onClick={close} className="min-h-11 w-full rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
      {giving && (
        <ItemCard item={giving} onClosed={() => setGiving(null)}>
          {(close) => (toolInfo(giving.itemId) ? moveTools(giving, "put", close) : moveButton(giving, "put", close))}
        </ItemCard>
      )}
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

/** GUILDUI-6: a member's profile: card, skills, farm and Bag, to look at; and a gift for them (GUILDUI-9). */
export function GuildMemberScreen({ guildId, memberId, bag, openTab, onAquarium, onLeft, onItems, onToast, onOffline }: Common & { guildId: string; memberId: string; bag: InventoryItem[] | null; /** Farm, coming back from their aquarium. */ openTab?: string; onAquarium?: (tank: MemberTank) => void; onLeft: () => void }) {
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
      {/* GUILDUI-6 */}
      <Tabs
        label={them.userName}
        start={openTab}
        tabs={[
          {
            name: "Farmer",
            content: (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
                  <AvatarHead avatar={them.avatar} armor={them.armor} className="h-24 w-24 rounded-2xl" />
                  <div className="min-w-0">
                    <p className="font-rounded text-xl font-bold">{them.userName}</p>
                    <p className="text-bark/80">Level {them.level}</p>
                  </div>
                </div>
                {!them.you && <GiftSheet guildId={guildId} memberId={memberId} name={them.userName} bag={bag} onItems={onItems} onToast={onToast} onOffline={onOffline} />}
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
                  {them.items.length === 0 ? <p className="text-bark/70">Nothing in it.</p> : <Inventory label="Their Bag" items={them.items} card={(item, closed) => <ItemCard item={item} onClosed={closed} />} />}
                </section>
              </div>
            ),
          },
          {
            name: "Farm",
            content: (
              <div className="flex flex-col gap-4">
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
                {them.aquarium && (
                  <button type="button" onClick={() => onAquarium?.({ name: them.userName, ...them.aquarium! })} className={`${primary} flex items-center justify-center gap-2`}>
                    <img src={menuIcon("aquarium")} alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
                    Visit aquarium
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export type MemberTank = { name: string } & NonNullable<GuildProfile["aquarium"]>;
/** GUILDUI-10: a guildmate's tank, only to look at. */
export function GuildAquariumScreen({ tank: { name, fish, capacity } }: { tank: MemberTank }) {
  const [full, setFull] = useState(false);
  const whose = `${name}${name.endsWith("s") ? "'" : "'s"}`;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <p className="text-center font-semibold tabular-nums text-bark/80">
        {fish.length} of {capacity} fish
      </p>
      <div className="relative min-h-40 flex-1">
        <Tank fish={fish} whose={whose} paused={full} />
        <FullScreenButton onClick={() => setFull(true)} />
      </div>
      {full && (
        <FullScreen label={`${whose} aquarium, full screen`} onClose={() => setFull(false)}>
          <Tank fish={fish} whose={whose} full />
        </FullScreen>
      )}
    </div>
  );
}
