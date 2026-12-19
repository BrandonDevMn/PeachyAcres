import { useState } from "react";
import { deleteAccount } from "../api";
import { menuIcon } from "../icons";
import { SOURCE_CODE_URL } from "../menus";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";

// The Settings content, docs/specs/009-settings.md rules 2 to 4 and 8 (after the back row).
export default function SettingsScreen({
  onInfo,
  onDeleted,
  onOffline,
}: {
  onInfo: () => void;
  onDeleted: () => void;
  onOffline: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  const remove = async () => {
    setConfirming(false);
    try {
      await deleteAccount();
    } catch {
      onOffline();
      return;
    }
    onDeleted();
  };

  return (
    <>
      {/* Spec 033 rule 9: About, then Account. */}
      <h2 className="font-rounded text-lg font-bold">About</h2>
      <MenuItemRow iconSrc={menuIcon("settings")} name="Info" description="Build details" onClick={onInfo} />
      <a
        href={SOURCE_CODE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100"
      >
        <img src={menuIcon("settings")} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Source code</span>
          <span className="block text-sm text-stone-600">See how the game is made</span>
        </span>
        <span aria-hidden="true" className="pr-2 text-2xl text-peach-600">
          ›
        </span>
      </a>
      <h2 className="mt-4 font-rounded text-lg font-bold">Account</h2>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-describedby="delete-line"
        className="min-h-11 min-w-11 w-full rounded-xl border-2 border-red-700 bg-white px-6 font-semibold text-red-700 active:bg-red-50"
      >
        Delete my character
      </button>
      <p id="delete-line" className="text-center text-sm text-bark/70">
        Erases your character, farm and backpack.
      </p>
      {confirming && (
        <ConfirmDialog
          title="Delete everything?"
          text="This erases your character, your farm and everything in your backpack. It cannot be undone."
          confirmLabel="Delete everything"
          cancelLabel="Keep playing"
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
