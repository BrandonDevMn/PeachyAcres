import { useState } from "react";
import { deleteFarmer, logOut } from "../api";
import { canStayAwake, setAwake, wantsAwake } from "../awake";
import { menuIcon } from "../icons";
import { SOURCE_CODE_URL } from "../menus";
import { useReduceMotion } from "../motion";
import { rememberFarmer } from "../offline";
import { restart } from "../pwa/restart";
import { setOn, useSwitch } from "../switches";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";

/** A setting that's on or off, at once, on this phone (docs/ux/misc.md). */
function SettingSwitch({ id, name, about, on, disabled = false, onChange }: { id: string; name: string; about: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-line`}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100 disabled:bg-stone-100"
    >
      <span className="min-w-0 flex-1">
        <span id={`${id}-name`} className={`block font-bold ${disabled ? "text-stone-600" : ""}`}>
          {name}
        </span>
        <span id={`${id}-line`} className="block text-sm text-stone-600">
          {about}
        </span>
      </span>
      <span aria-hidden="true" className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${on ? "justify-end" : "justify-start"} ${on && !disabled ? "bg-orchard" : disabled ? "bg-stone-400" : "bg-stone-300"}`}>
        <span className="h-6 w-6 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

// The Settings content, docs/design/account.md.
export default function SettingsScreen({
  names,
  onFarmers,
  onDeleted,
  onOffline,
}: {
  /** The farmer and farm being played, for the delete question. */
  names: { farmer: string; farm: string };
  onFarmers: () => void;
  /** How many of the passkey's farmers are left. */
  onDeleted: (left: number) => void;
  onOffline: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const able = canStayAwake();
  const [awake, setAwakeShown] = useState(wantsAwake);
  const motion = useReduceMotion(); // MISC-29, MISC-30
  const beta = useSwitch("beta"); // MISC-17
  const sounds = useSwitch("sounds"); // MISC-12
  const music = useSwitch("music");
  const offline = useSwitch("offline"); // OFF-3

  const leave = async () => {
    setLeaving(false);
    try {
      await logOut();
    } catch {
      onOffline();
      return;
    }
    rememberFarmer(null); // OFF-6
    restart();
  };

  const remove = async () => {
    setConfirming(false);
    let left: number;
    try {
      left = await deleteFarmer();
    } catch {
      onOffline();
      return;
    }
    onDeleted(left);
  };

  return (
    <>
      {/* ACCOUNT-9: This phone, About, then Account. */}
      <h2 className="font-rounded text-lg font-bold">This phone</h2>
      <SettingSwitch id="awake" name="Keep the screen awake" about={able ? "While the game is open. Uses more battery." : "This phone can't do this."} on={able && awake} disabled={!able} onChange={(on) => { setAwake(on); setAwakeShown(on); }} />
      <SettingSwitch id="calm" name="Reduce motion" about={motion.phone ? "Your phone has this on." : "Less movement: short fades instead of slides."} on={motion.phone || motion.chosen} disabled={motion.phone} onChange={(on) => setOn("calm", on)} />
      <SettingSwitch id="sounds" name="Sounds" about="When you fish, mine, forage, swing a sword or roll dice." on={sounds} onChange={(on) => setOn("sounds", on)} />
      <SettingSwitch id="music" name="Music" about="A farm tune in the background." on={music} onChange={(on) => setOn("music", on)} />
      <SettingSwitch id="offline" name="Offline mode" about="Only what works without the internet. Your farm waits." on={offline} onChange={(on) => setOn("offline", on)} />
      <SettingSwitch id="beta" name="Beta features" about="Show things that aren't finished yet." on={beta} onChange={(on) => setOn("beta", on)} />
      <h2 className="mt-4 font-rounded text-lg font-bold">About</h2>
      <a
        href={SOURCE_CODE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-2xl bg-white px-2 py-2 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100"
      >
        <img src={menuIcon("settings")} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg bg-peach-100" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Source code</span>
          <span className="block text-sm text-stone-600">See how the game is made</span>
        </span>
        <span aria-hidden="true" className="pr-1 text-2xl text-peach-600">
          ›
        </span>
      </a>
      <h2 className="mt-4 font-rounded text-lg font-bold">Account</h2>
      <MenuItemRow iconSrc={menuIcon("switch-farmer")} name="Switch farmer" description="Play another, or start a new one" onClick={onFarmers} />
      <button
        type="button"
        onClick={() => setLeaving(true)}
        className="min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600 active:bg-peach-100"
      >
        Log out
      </button>
      {/* ACCOUNT-9: apart from the everyday buttons. */}
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-describedby="delete-line"
        className="mt-8 min-h-11 min-w-11 w-full rounded-xl border-2 border-red-700 bg-white px-6 font-semibold text-red-700 active:bg-red-50"
      >
        Delete this farmer
      </button>
      <p id="delete-line" className="text-center text-sm text-bark/70">
        Erases this farmer, their farm and backpack. Your other farmers stay.
      </p>
      {leaving && (
        <ConfirmDialog
          tone="normal"
          title="Log out?"
          text="Your farm stays saved. You'll need your Peachy Acres passkey to sign in again."
          confirmLabel="Log out"
          cancelLabel="Keep playing"
          onConfirm={() => void leave()}
          onCancel={() => setLeaving(false)}
        />
      )}
      {confirming && (
        <ConfirmDialog
          title={`Delete ${names.farmer} and ${names.farm}?`}
          text="This erases this farmer, their farm and everything in their backpack. It cannot be undone."
          confirmLabel="Delete this farmer"
          cancelLabel="Keep playing"
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
