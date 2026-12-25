/** A row that's on or off: a setting (docs/ux/misc.md) or the avatar's armor (docs/ux/avatar.md). */
export default function SettingSwitch({ id, name, about, on, disabled = false, onChange }: { id: string; name: string; about: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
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
