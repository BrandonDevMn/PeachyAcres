// Menu list rows, docs/specs/007-peachyville.md: icon, name, one line, and "›".
export default function MenuItemRow({
  iconSrc,
  name,
  description,
  onClick,
  disabled = false,
}: {
  iconSrc: string;
  name: string;
  description: string;
  onClick: () => void;
  /** Greyed out and not tappable (spec 044: a plot you can't afford yet). */
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100 disabled:opacity-50"
    >
      <img src={iconSrc} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{name}</span>
        <span className="block text-sm text-stone-600">{description}</span>
      </span>
      <span aria-hidden="true" className="pr-2 text-2xl text-peach-600">
        ›
      </span>
    </button>
  );
}
