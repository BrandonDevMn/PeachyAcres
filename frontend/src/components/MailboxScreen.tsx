import { type InventoryItem, itemName, nameFor } from "@shared/items";
import type { Gift, Letter } from "@shared/types";
import { useEffect, useState } from "react";
import { getMail, takeGift, takeLetter } from "../api";
import { LETTERS, SIGNATURE } from "../community";
import { itemIcon } from "../icons";
import { type Thing, nameOf } from "../enchanted";
import { known, remember } from "../known";
import ItemPicture from "./ItemPicture";
import Sheet from "./Sheet";

// The Mailbox on the farm, docs/design/community.md. Letters you open; tap Take to put
// the medal in your Bag, and the letter goes. Guildmates' gifts are here too (docs/design/guilds.md GUILD-10).

/** "5 Iron Ingots", "Gold Axe, Efficiency 1 · 142 uses left". */
const insideOf = (g: Gift): string =>
  `${g.quantity > 1 ? `${g.quantity.toLocaleString("en-US")} ` : ""}${g.rune ? nameOf(g as Thing) : nameFor(g.itemId, g.quantity)}${g.usesLeft === undefined ? "" : ` · ${g.usesLeft.toLocaleString("en-US")} uses left`}`;

export default function MailboxScreen({
  onItems,
  onLetters,
  onOffline,
  onToast,
}: {
  onItems?: (items: InventoryItem[]) => void;
  /** How many letters are left, for the Farm tab's badge. */
  onLetters?: (count: number) => void;
  onOffline: () => void;
  onToast?: (toast: { icon: string; text: string }) => void;
}) {
  const [letters, setLetters] = useState<Letter[] | null>(known<Letter[]>("mail"));
  const [gifts, setGifts] = useState<Gift[]>(known<Gift[]>("gifts") ?? []);
  const [open, setOpen] = useState<Letter | null>(null);
  const [opened, setOpened] = useState<Gift | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    getMail()
      .then((m) => {
        setLetters(m.letters);
        setGifts(m.gifts ?? []);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  useEffect(() => {
    if (!letters) return;
    remember("mail", letters);
    remember("gifts", gifts);
    onLetters?.(letters.length + gifts.length);
  }, [letters, gifts, onLetters]);

  if (!letters) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Checking the mailbox…
      </p>
    );
  }

  const take = async (letter: Letter, close: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await takeLetter(letter.id);
      if (answer.kind === "taken") {
        setLetters(answer.answer.letters);
        onItems?.(answer.answer.items);
        onToast?.({ icon: itemIcon(letter.itemId), text: `+1 ${itemName(letter.itemId)}` });
      } else {
        await load(); // already taken elsewhere
      }
      setBusy(false);
      close();
    } catch {
      onOffline();
    }
  };

  const unwrap = async (gift: Gift, close: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await takeGift(gift.id);
      if (answer.kind === "taken") {
        setLetters(answer.answer.letters);
        setGifts(answer.answer.gifts);
        onItems?.(answer.answer.items);
        onToast?.({ icon: itemIcon(gift.itemId), text: `+${gift.quantity.toLocaleString("en-US")} ${nameFor(gift.itemId, gift.quantity)}` });
      } else await load(); // already taken elsewhere
      setBusy(false);
      close();
    } catch {
      onOffline();
    }
  };
  const row = "flex min-h-11 w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-sm";

  return (
    <>
      {letters.length + gifts.length === 0 ? (
        <p className="pt-5 text-center text-bark/70">No letters right now.</p>
      ) : (
        <ul aria-label="Letters" className="flex flex-col gap-3">
          {gifts.map((gift) => (
            <li key={gift.id}>
              <button type="button" onClick={() => setOpened(gift)} className={row}>
                <ItemPicture id={gift.itemId} size={48} glows={gift.rune} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100 p-1" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">From {gift.from}</span>
                  <span className="block text-sm text-bark/70">{insideOf(gift)}</span>
                </span>
              </button>
            </li>
          ))}
          {letters.map((letter) => (
            <li key={letter.id}>
              <button
                type="button"
                onClick={() => setOpen(letter)}
                className={row}
              >
                <img src={itemIcon("letter")} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                <span className="flex-1">
                  <span className="block font-semibold">From Bonnie Fyde</span>
                  <span className="block text-sm text-bark/70">{itemName(letter.itemId)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {opened && (
        <Sheet labelledBy="gift-letter-title" onClosed={() => setOpened(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <h2 id="gift-letter-title" className="font-rounded text-lg font-bold">
                From {opened.from}
              </h2>
              <p data-testid="letter-text">A gift for you!</p>
              <div className="flex items-center gap-3 rounded-2xl bg-peach-100 p-3">
                <ItemPicture id={opened.itemId} size={48} glows={opened.rune} className="h-12 w-12 shrink-0" />
                <span className="flex-1 font-semibold">{insideOf(opened)}</span>
              </div>
              <button type="button" disabled={busy} onClick={() => void unwrap(opened, close)} className="min-h-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
                Take
              </button>
            </div>
          )}
        </Sheet>
      )}
      {open && (
        <Sheet labelledBy="letter-title" onClosed={() => setOpen(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <h2 id="letter-title" className="font-rounded text-lg font-bold">
                A letter from Bonnie
              </h2>
              <p data-testid="letter-text">{LETTERS[open.place as 1 | 2 | 3]}</p>
              <p className="font-semibold">— {SIGNATURE}</p>
              <div className="flex items-center gap-3 rounded-2xl bg-peach-100 p-3">
                <img src={itemIcon(open.itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0" />
                <span className="flex-1 font-semibold">{itemName(open.itemId)}</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void take(open, close)}
                className="min-h-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
              >
                Take
              </button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
