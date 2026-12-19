// The − / number / + control, docs/specs/033-ux-town-bag-you.md rule 3. It never goes below 1 or
// above `max`; VoiceOver hears "Fewer Trout", "More Trout" and "3 Trout".

export default function QuantityPicker({
  value,
  max,
  name,
  onChange,
  disabled = false,
}: {
  value: number;
  max: number;
  name: string;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  const step = "flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-peach-100 text-xl font-bold text-bark disabled:opacity-40";
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={`Fewer ${name}`} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} className={step}>
        −
      </button>
      <span aria-label={`${value} ${name}`} className="min-w-8 text-center text-lg font-bold tabular-nums">
        {value}
      </span>
      <button type="button" aria-label={`More ${name}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} className={step}>
        +
      </button>
    </div>
  );
}
