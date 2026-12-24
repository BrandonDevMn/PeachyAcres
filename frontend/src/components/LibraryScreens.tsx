import { useState } from "react";
import { itemIcon } from "../icons";
import { booksFor, ITEM_ENTRIES, PAIGE } from "../library";
import { useSwitch } from "../switches";
import MenuItemRow from "./MenuItemRow";
import TownPage from "./TownPage";

// Shelf Help, docs/design/library.md: Paige's page with the shelf, and one book. Nothing here asks
// the server: the books are part of the page.

/** The item guide's id, next to the books'. */
export const ITEMS_BOOK = { id: "items", title: "Every item" } as const;

/** LIB-1, LIB-2: Paige, then the shelf. */
export function LibraryScreen({ onOpen, random = Math.random }: { onOpen: (book: { id: string; title: string }) => void; random?: () => number }) {
  const shelf = booksFor(useSwitch("beta"));
  const [said, setSaid] = useState<string>(() => PAIGE.greetings[Math.floor(random() * PAIGE.greetings.length)]!);
  const books = (
    <ul aria-label="Books" className="flex flex-col gap-2">
      <li>
        <MenuItemRow iconSrc={itemIcon("trout")} name={ITEMS_BOOK.title} description="What it's for, where it's from, who buys it" onClick={() => onOpen(ITEMS_BOOK)} />
      </li>
      {shelf.map((b) => (
        <li key={b.id}>
          <MenuItemRow iconSrc={b.icon} name={b.title} description={b.about} onClick={() => onOpen({ id: b.id, title: b.title })} />
        </li>
      ))}
    </ul>
  );
  return <TownPage person="paige" name={PAIGE.name} line={PAIGE.menuLine} says={said} testId="paige-says" lines={PAIGE.greetings} onTalk={setSaid} random={random} tabs={[{ name: "Books", content: books }]} />;
}

/** LIB-4: every item, with a search box. */
function ItemsBook() {
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const found = ITEM_ENTRIES.filter((e) => [e.name, ...e.lines].join(" ").toLowerCase().includes(wanted));
  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        aria-label="Search items"
        placeholder="Search items"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        className="min-h-11 w-full rounded-xl border-2 border-peach-100 bg-white px-3 text-lg focus:border-peach-600"
      />
      {found.length === 0 ? (
        <p role="status" className="text-center text-bark/70">
          Nothing by that name.
        </p>
      ) : (
        <ul aria-label="Items" className="flex flex-col gap-2">
          {found.map((e) => (
            <li key={e.id} className="flex items-start gap-3 rounded-2xl bg-card p-3 shadow-sm">
              <img src={e.icon} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
              <div className="min-w-0">
                <h2 className="font-bold">{e.name}</h2>
                {e.lines.map((line) => (
                  <p key={line} className="text-sm text-bark/80">
                    {line}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** LIB-2: one book, a card for each part. */
export function BookScreen({ id }: { id: string }) {
  const books = booksFor(useSwitch("beta"));
  if (id === ITEMS_BOOK.id) return <ItemsBook />;
  const book = books.find((b) => b.id === id);
  return (
    <div className="flex flex-col gap-3">
      {book?.sections.map((s, i) => (
        <section key={s.title ?? i} aria-label={s.title ?? book.title} className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
          {s.title && <h2 className="font-rounded text-lg font-bold">{s.title}</h2>}
          {s.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      ))}
    </div>
  );
}
