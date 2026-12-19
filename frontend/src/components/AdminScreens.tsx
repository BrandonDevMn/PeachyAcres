import { ITEMS, MEDAL_COLORS, type MedalColor, itemName, medalId } from "@shared/items";
import type { AdminLogResponse, AdminPlayer, AdminPlayerResponse, AdminPlayersResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { adminChange, adminLog, adminPlayer, adminPlayers } from "../api";
import { characterIcon, itemIcon, menuIcon } from "../icons";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";

// The admin panel, docs/specs/051-admin-panel.md: every player (search), one player's Bag with add
// and remove (removals ask first), and the log of changes. The server checks every call.

const date = (ms: number | null) =>
  ms === null ? "never" : new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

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
                iconSrc={characterIcon(p.iconId ?? "fox")}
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

/** Every item an admin can give: the game's items, then medals by colour (the tier is typed). */
const CHOICES = [...ITEMS.map((i) => i.id), ...MEDAL_COLORS.map((c) => `${c}-medal`)];

export function AdminPlayerScreen({ id }: { id: string }) {
  const [answer, setAnswer] = useState<AdminPlayerResponse | null>(null);
  const [error, setError] = useState(false);
  const [choice, setChoice] = useState<string>("gold");
  const [tier, setTier] = useState(1);
  const [amount, setAmount] = useState(1);
  const [asking, setAsking] = useState(false);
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

  const { player, items } = answer;
  const itemId = choice.endsWith("-medal") ? medalId(choice.replace("-medal", "") as MedalColor, Math.max(1, tier)) : choice;
  const okAmount = Number.isInteger(amount) && amount >= 1 && amount <= 9999;
  const who = player.userName ?? "this player";

  const apply = async (change: number) => {
    setBusy(true);
    try {
      setAnswer(await adminChange(player.id, itemId, change));
      setSaid(`${change > 0 ? "Added" : "Removed"} ${Math.abs(change)} ${itemName(itemId as never)}.`);
    } catch {
      setSaid("That didn't work. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <img src={characterIcon(player.iconId ?? "fox")} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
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

      <section aria-labelledby="admin-bag" className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="admin-bag" className="font-rounded text-lg font-bold">
          Their Bag
        </h2>
        {items.length === 0 ? (
          <p className="text-bark/70">Empty.</p>
        ) : (
          <ul aria-label="Their items" className="flex flex-col gap-1">
            {items.map((i) => (
              <li key={i.itemId} className="flex items-center gap-2">
                <img src={itemIcon(i.itemId)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
                <span className="flex-1">{itemName(i.itemId)}</span>
                <span className="font-semibold tabular-nums">×{i.quantity}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-change" className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="admin-change" className="font-rounded text-lg font-bold">
          Add or remove
        </h2>
        <label htmlFor="admin-item" className="text-sm font-semibold">
          Item
        </label>
        <select id="admin-item" value={choice} onChange={(e) => setChoice(e.target.value)} className="min-h-11 rounded-xl border-2 border-peach-100 bg-white px-2">
          {CHOICES.map((id) => (
            <option key={id} value={id}>
              {id.endsWith("-medal") ? `${id.charAt(0).toUpperCase()}${id.slice(1, -6)} Community Medal` : itemName(id as never)}
            </option>
          ))}
        </select>
        {choice.endsWith("-medal") && (
          <>
            <label htmlFor="admin-tier" className="text-sm font-semibold">
              Tier
            </label>
            <input id="admin-tier" type="number" min={1} value={tier} onChange={(e) => setTier(Number(e.target.value))} className="min-h-11 rounded-xl border-2 border-peach-100 bg-white px-3" />
          </>
        )}
        <label htmlFor="admin-amount" className="text-sm font-semibold">
          Amount (1 to 9,999)
        </label>
        <input id="admin-amount" type="number" min={1} max={9999} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="min-h-11 rounded-xl border-2 border-peach-100 bg-white px-3" />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !okAmount}
            onClick={() => void apply(amount)}
            className="min-h-11 min-w-11 flex-1 rounded-xl bg-peach-600 px-3 font-semibold text-white disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            disabled={busy || !okAmount}
            onClick={() => setAsking(true)}
            className="min-h-11 min-w-11 flex-1 rounded-xl border-2 border-red-700 bg-white px-3 font-semibold text-red-700 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
        {said && (
          <p role="status" className="font-semibold text-peach-600">
            {said}
          </p>
        )}
      </section>

      {asking && (
        <ConfirmDialog
          title="Remove items?"
          text={`Remove ${amount} ${itemName(itemId as never)} from ${who}?`}
          confirmLabel="Remove"
          cancelLabel="Cancel"
          onConfirm={() => {
            setAsking(false);
            void apply(-amount);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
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
          <span className="font-semibold">{e.adminName}</span> {e.change > 0 ? "added" : "removed"} {Math.abs(e.change)} {itemName(e.itemId as never)}{" "}
          {e.change > 0 ? "to" : "from"} <span className="font-semibold">{e.playerName}</span>
          <span className="block text-bark/70">{new Date(e.at).toLocaleString("en-US", { timeZone: "UTC" })} UTC</span>
        </li>
      ))}
    </ul>
  );
}
