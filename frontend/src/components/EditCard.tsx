import { type ReactNode, useState } from "react";
import NameField, { typedNameError } from "./NameField";
import Sheet from "./Sheet";

// A name and a picture, each with a pencil that opens its own popup (docs/design/player.md PLAYER-16):
// for a farm; a character has only the name. In setup and later. Nothing changes until a popup's Save.

export interface Picture {
  id: string;
  label: string;
  src: string;
}
/** What the server said when it refused, or null when it's saved. A failed call is the caller's to handle. */
type Save = (value: string) => Promise<string | null>;

const primary = "min-h-11 min-w-11 flex-1 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:opacity-50";
const secondary = "min-h-11 min-w-11 flex-1 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600";

const Pencil = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" data-testid="edit-pencil" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-base shadow-md ring-1 ring-bark/10 ${className}`}>
    ✏️
  </span>
);

function PicturePopup({ title, pictures, current, onSave, onClosed }: { title: string; pictures: readonly Picture[]; current: string | null; onSave: Save; onClosed: () => void }) {
  const [picked, setPicked] = useState(current);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const few = pictures.length <= 4;
  return (
    <Sheet labelledBy="edit-picture-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex flex-col gap-4">
          <h2 id="edit-picture-title" className="font-rounded text-xl font-bold">{title}</h2>
          <ul aria-label="Pictures" className={`grid max-h-[calc(55*var(--vh,1vh))] gap-3 overflow-y-auto p-1.5 ${few ? "grid-cols-2" : "grid-cols-4"}`}>
            {pictures.map(({ id, label, src }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={picked === id}
                  aria-label={label}
                  onClick={() => setPicked(id)}
                  className={`relative block min-h-11 min-w-11 w-full overflow-hidden rounded-2xl ${picked === id ? "ring-4 ring-peach-600" : "ring-1 ring-peach-100"}`}
                >
                  <img src={src} alt="" width={few ? 144 : 72} height={few ? 144 : 72} className="block aspect-square w-full bg-peach-100" />
                  {few && <span className="block py-1 text-sm font-semibold">{label}</span>}
                  {picked === id && (
                    <span aria-hidden="true" data-testid="chosen-check" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-peach-600 text-sm font-bold text-white ring-2 ring-white">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {refusal && <p role="alert" className="text-sm font-semibold text-red-700">{refusal}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={close} className={secondary}>Cancel</button>
            <button
              type="button"
              disabled={busy || picked === null || picked === current}
              onClick={async () => {
                setBusy(true);
                const refused = await onSave(picked!);
                setBusy(false);
                if (refused === null) close();
                else setRefusal(refused);
              }}
              className={primary}
            >
              Save
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function NamePopup({ title, label, diceLabel, current, refused, suggest, onSave, onClosed, onOffline }: { title: string; label: string; diceLabel: string; current: string; refused: string | null; suggest: () => Promise<string>; onSave: Save; onClosed: () => void; onOffline: () => void }) {
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(refused);
  const change = (v: string) => {
    setName(v);
    setRefusal(null);
  };
  const dice = async () => {
    setBusy(true);
    try {
      change(await suggest());
      setBusy(false);
    } catch {
      onOffline();
    }
  };
  return (
    <Sheet labelledBy="edit-name-title" onClosed={onClosed}>
      {(close) => (
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || name === current || typedNameError(name) !== null || refusal !== null) return;
            setBusy(true);
            const answer = await onSave(name);
            setBusy(false);
            if (answer === null) close();
            else setRefusal(answer);
          }}
        >
          <h2 id="edit-name-title" className="font-rounded text-xl font-bold">{title}</h2>
          <NameField id="edit-name" label={label} value={name} onChange={change} onDice={() => void dice()} diceLabel={diceLabel} busy={busy} refusal={refusal} quietWhenEmpty />
          {refusal !== null && <p className="-mt-2 text-left text-sm text-bark/70">Tap the dice for a free one.</p>}
          <div className="flex gap-2">
            <button type="button" onClick={close} className={secondary}>Cancel</button>
            <button type="submit" disabled={busy || name === current || typedNameError(name) !== null || refusal !== null} className={primary}>Save</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

export default function EditCard({
  whose,
  name,
  iconId = null,
  pictures,
  portrait,
  suggest,
  diceLabel,
  onName,
  onPicture,
  onOffline,
  nameRefusal = null,
  showName = false,
  onNameClosed,
  big = false,
  caption,
  testId,
  children,
}: {
  /** "your" for a character, "your farm's" for a farm. */
  whose: string;
  name: string | null;
  /** None for a character: `portrait` shows them, and their looks have their own tabs (AVATAR-29). */
  iconId?: string | null;
  pictures?: readonly Picture[];
  portrait?: ReactNode;
  suggest: () => Promise<string>;
  diceLabel: string;
  onName: Save;
  onPicture?: Save;
  onOffline: () => void;
  /** The server's words about the name, until it changes; setup opens the popup with them (`showName`). */
  nameRefusal?: string | null;
  showName?: boolean;
  onNameClosed?: () => void;
  /** Setup: the picture large and centred. */
  big?: boolean;
  /** Under the picture in setup: the farm's look. */
  caption?: string;
  testId: string;
  /** Under the name: the level. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState<"name" | "picture" | null>(null);
  const picture = pictures?.find((p) => p.id === iconId);
  const label = `${whose.charAt(0).toUpperCase()}${whose.slice(1)} name`;
  const size = big ? "h-32 w-32 rounded-3xl" : "h-24 w-24 rounded-2xl";
  const pictureTitle = picture ? `Change ${whose} picture` : "Choose a picture";
  const nameTitle = name ? `Change ${whose} name` : "Choose a name";
  return (
    <div data-testid={testId} className={`flex items-center rounded-2xl bg-card p-4 shadow-sm ${big ? "w-full flex-col gap-2" : "gap-4"}`}>
      {portrait}
      {pictures && (
        <button type="button" aria-label={pictureTitle} onClick={() => setOpen("picture")} className={`relative min-h-11 min-w-11 shrink-0 ${size}`}>
          {picture ? (
            <img src={picture.src} alt="" width={big ? 128 : 96} height={big ? 128 : 96} className={`${size} bg-peach-100 ${big ? "shadow-md" : ""}`} />
          ) : (
            <span className={`flex items-center justify-center border-2 border-dashed border-peach-600 bg-peach-100 px-2 text-center text-sm font-semibold text-peach-600 ${size}`}>Choose a picture</span>
          )}
          <Pencil className="absolute -bottom-1.5 -right-1.5" />
        </button>
      )}
      {caption && <span className="text-sm font-semibold">{caption}</span>}
      <div className={`flex min-w-0 flex-col ${big ? "max-w-full items-center" : "flex-1 items-start gap-1"}`}>
        <button type="button" aria-label={nameTitle} onClick={() => setOpen("name")} className="flex min-h-11 min-w-11 max-w-full items-center gap-2 text-left">
          <span className={`truncate font-rounded text-xl font-bold ${name ? "" : "text-peach-600 underline decoration-dashed underline-offset-4"}`}>{name ?? "Choose a name"}</span>
          <Pencil />
        </button>
        {children}
      </div>

      {open === "picture" && pictures && onPicture && <PicturePopup title={pictureTitle} pictures={pictures} current={iconId} onSave={onPicture} onClosed={() => setOpen(null)} />}
      {(open === "name" || showName) && (
        <NamePopup
          title={nameTitle}
          label={label}
          diceLabel={diceLabel}
          current={name ?? ""}
          refused={nameRefusal}
          suggest={suggest}
          onSave={onName}
          onOffline={onOffline}
          onClosed={() => {
            setOpen(null);
            onNameClosed?.();
          }}
        />
      )}
    </div>
  );
}
