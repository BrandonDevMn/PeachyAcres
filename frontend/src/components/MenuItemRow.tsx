import { type ReactNode, useId } from "react";

// Menu list rows, docs/design/town.md: icon, name, one line, and "›". Dense since
// DS-13: a 40 px picture, one truncated line, at least 44 pt tall.
export default function MenuItemRow({
  iconSrc,
  icon,
  name,
  description,
  onClick,
  disabled = false,
  badge = 0,
  badgeLabel,
  label,
}: {
  /** Its picture, or `icon` for something drawn. */
  iconSrc?: string;
  icon?: ReactNode;
  name: string;
  description: string;
  onClick: () => void;
  /** Greyed out and not tappable (docs/design/farming.md: a plot you can't afford yet). */
  disabled?: boolean;
  /** docs/ux/app-shell.md: a count on the row (new letters). */
  badge?: number;
  /** What the badge means, read aloud with the description ("2 new letters"). */
  badgeLabel?: string;
  /** The accessible name, when it should differ from the visible one. */
  label?: string;
}) {
  const descId = useId();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-describedby={label ? descId : undefined}
      className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-2xl bg-white px-2 py-2 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100 disabled:opacity-50"
    >
      {icon ?? <img src={iconSrc} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg bg-peach-100" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{name}</span>
        <span id={descId} className="block truncate text-sm text-stone-600">
          {description}
          {badge > 0 && badgeLabel && <span className="sr-only">, {badgeLabel}</span>}
        </span>
      </span>
      {badge > 0 && (
        <span data-testid="row-badge" className="flex h-5 min-w-5 items-center justify-center rounded-full bg-peach-600 px-1 text-[11px] font-bold leading-none text-white">
          {badge}
        </span>
      )}
      <span aria-hidden="true" className="pr-1 text-2xl text-peach-600">
        ›
      </span>
    </button>
  );
}
