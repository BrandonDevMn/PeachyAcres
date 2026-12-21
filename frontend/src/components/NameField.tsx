import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "@shared/names";

// A typed name with a dice for a suggestion, docs/design/player.md. It warns as you type
// with the same rules the server checks; the server's own refusal ("That name is taken") shows too.

/** The problem with a typed name, in the player's words, or null. */
export function typedNameError(value: string): string | null {
  if (typeof value !== "string") return NAME_PROBLEM_TEXT.length; // a broken suggestion
  const problem = nameProblem(cleanName(value));
  return problem ? NAME_PROBLEM_TEXT[problem] : null;
}

export default function NameField({
  id,
  label,
  value,
  onChange,
  onDice,
  diceLabel,
  busy = false,
  refusal = null,
}: {
  id: string;
  label: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  /** Fills the box with a suggestion; without it there's no dice (a cow's name, docs/design/animals.md). */
  onDice?: () => void;
  diceLabel?: string;
  busy?: boolean;
  /** The server's last word on this name, shown until it changes. */
  refusal?: string | null;
}) {
  const error = value == null ? null : (refusal ?? typedNameError(value));
  return (
    <div className="flex w-full flex-col gap-1 text-left">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        {value == null ? (
          <span data-testid="name-placeholder" className="inline-block h-11 flex-1 animate-pulse rounded-xl bg-peach-100" />
        ) : (
          <input
            id={id}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            aria-invalid={error !== null}
            aria-describedby={`${id}-hint`}
            className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-peach-100 bg-white px-3 text-lg font-semibold text-peach-600 focus:border-peach-600"
          />
        )}
        {onDice && (
          <button
            type="button"
            aria-label={diceLabel}
            disabled={busy}
            onClick={onDice}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 border-peach-600 bg-white text-xl disabled:opacity-50"
          >
            🎲
          </button>
        )}
      </div>
      <p id={`${id}-hint`} className={`text-sm ${error ? "font-semibold text-red-700" : "text-bark/70"}`} role={error ? "alert" : undefined}>
        {error ?? (onDice ? "Don't use your real name." : "3 to 20 characters")}
      </p>
    </div>
  );
}
