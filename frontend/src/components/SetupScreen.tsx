import { type ReactNode, useState } from "react";
import EditCard, { type Picture } from "./EditCard";

// One setup step, docs/ux/onboarding.md (ONBOARD-3 to ONBOARD-5): an empty card to fill in with its
// pencils, and the button that saves it. Nothing reaches the server before that button.

export default function SetupScreen({
  step,
  title,
  whose,
  pictures,
  below,
  captions = false,
  suggest,
  diceLabel,
  action,
  save,
  onDone,
  onOffline,
  children,
}: {
  step: string;
  title: string;
  whose: string;
  /** None for a character: its avatar is made in `below` (PLAYER-2). */
  pictures?: readonly Picture[];
  below?: ReactNode;
  /** Show the chosen picture's name under it (the farm's look). */
  captions?: boolean;
  suggest: () => Promise<string>;
  diceLabel: string;
  /** The button: "Start farming" or "Move in". */
  action: string;
  save: (name: string, iconId: string) => Promise<{ saved: true } | { refused: string }>;
  onDone: () => void;
  onOffline: () => void;
  children?: ReactNode;
}) {
  const [name, setName] = useState<string | null>(null);
  const [icon, setIcon] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The server's refusal of the name: shown in the name's popup, and the button waits for another.
  const [refusal, setRefusal] = useState<string | null>(null);
  const [showing, setShowing] = useState(false);

  const finish = async () => {
    if (!name || (pictures && !icon)) return;
    setBusy(true);
    try {
      const result = await save(name, icon ?? "");
      if ("saved" in result) return onDone(); // the button stays busy until the next screen (DS-16)
      setRefusal(result.refused);
      setShowing(true);
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      {children}
      <p className="text-sm font-semibold text-bark/70">{step}</p>
      <h2 className="-mt-3 font-rounded text-2xl font-bold">{title}</h2>
      <EditCard
        testId="setup-card"
        big
        whose={whose}
        name={name}
        iconId={icon}
        pictures={pictures}
        caption={captions ? pictures?.find((p) => p.id === icon)?.label : undefined}
        suggest={suggest}
        diceLabel={diceLabel}
        nameRefusal={refusal}
        showName={showing}
        onNameClosed={() => setShowing(false)}
        onName={async (v) => {
          setName(v);
          setRefusal(null);
          return null;
        }}
        onPicture={async (id) => {
          setIcon(id);
          return null;
        }}
        onOffline={onOffline}
      />
      {below}
      {refusal && !showing && <p role="alert" className="text-sm font-semibold text-red-700">{refusal}</p>}
      {/* ONBOARD-5: always reachable. */}
      <div data-testid="setup-action" className="sticky bottom-[calc(-1*(var(--safe-bottom,env(safe-area-inset-bottom))+1rem))] -mx-4 w-[calc(100%+2rem)] bg-cream px-4 pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+1.25rem)] pt-2">
        <button
          type="button"
          disabled={busy || !name || (pictures && !icon) || refusal !== null}
          onClick={() => void finish()}
          className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500 disabled:opacity-50"
        >
          {action}
        </button>
      </div>
    </section>
  );
}
