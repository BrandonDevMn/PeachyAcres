import { scaleOf } from "../frame";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Entry, type Group, PAIGE, RESULTS_SHOWN, SECTION, SECTIONS, type SectionId, groupsOf, isOpen, pageFor, search, titleOf } from "../library";
import { useSwitch } from "../switches";
import { lineText, pieces } from "../wiki/text";
import MenuItemRow from "./MenuItemRow";
import { PersonCard } from "./TownPage";

// Shelf Help, docs/ux/library.md: Paige and the search over its sections, a section's list, and one page. Nothing here
// asks the server.

type Open = (id: string) => void;
/** A section's list is opened like a page, by this id. */
export const sectionId = (section: SectionId) => `section:${section}`;
const sectionOf = (id: string) => SECTIONS.find((s) => sectionId(s) === id);

/** What the top of a library page shows: its name and picture (LIBUI-4). */
export const headOf = (id: string): { name: string; iconSrc: string } => {
  const section = sectionOf(id);
  if (section) return { name: SECTION[section].title, iconSrc: SECTION[section].icon };
  const page = pageFor(id, true);
  return { name: titleOf(id), iconSrc: page?.icon ?? SECTION.how.icon };
};

const tile = "flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl p-1 text-center active:bg-peach-100";

/** LIBUI-1, LIBUI-2: Paige, the search, and a tile for each section; or what the search found. */
export function LibraryScreen({ query, onQuery, onOpen, random = Math.random }: { query: string; onQuery: (query: string) => void; onOpen: Open; random?: () => number }) {
  const beta = useSwitch("beta");
  const [said] = useState<string>(() => PAIGE.greetings[Math.floor(random() * PAIGE.greetings.length)]!);
  const looking = query.trim() !== "";
  const found = looking ? search(query, beta) : [];
  return (
    <div className="flex flex-col gap-4">
      <PersonCard person="paige" name={PAIGE.name} line={PAIGE.menuLine} says={said} testId="paige-says" />
      <input
        type="search"
        aria-label="Search the library"
        placeholder="Search the library"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        autoComplete="off"
        className="min-h-12 w-full rounded-2xl border-2 border-peach-100 bg-white px-4 text-lg focus:border-peach-600"
      />
      {!looking ? (
        <ul aria-label="Sections" className="grid grid-cols-2 gap-3">
          {SECTIONS.map((s) => (
            <li key={s} className="flex">
              <button type="button" onClick={() => onOpen(sectionId(s))} className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-3 text-center shadow-sm active:bg-peach-100">
                <img src={SECTION[s].icon} alt="" width={96} height={96} className="h-24 w-24 rounded-2xl" />
                <span className="font-rounded font-bold leading-tight">{SECTION[s].title}</span>
                <span className="text-sm leading-tight text-bark/70">{SECTION[s].about}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : found.length === 0 ? (
        <p role="status" className="text-center text-bark/70">
          Nothing about that.
        </p>
      ) : (
        <>
          <p role="status" className="px-1 text-sm text-bark/70">
            {found.length === 1 ? "1 page" : `${found.length} pages`}
            {found.length > RESULTS_SHOWN && `, the first ${RESULTS_SHOWN} shown. Type more to narrow it down.`}
          </p>
          <ul aria-label="Results" className="flex flex-col gap-2">
            {found.slice(0, RESULTS_SHOWN).map((p) => (
              <li key={p.id}>
                <MenuItemRow iconSrc={p.icon} name={p.title} description={`${SECTION[p.section].title} · ${p.about}`} onClick={() => onOpen(p.id)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** With more groups than this, chips choose one. */
const CHIPS_FROM = 4;

/** LIBUI-3: a section's pages by group: items as pictures, the rest as rows. */
function SectionList({ section, group, onGroup, onOpen }: { section: SectionId; group: string | undefined; onGroup: (group: string | undefined) => void; onOpen: Open }) {
  const groups = groupsOf(section, useSwitch("beta"));
  const chosen = groups.some((g) => g.name === group) ? group : undefined;
  const shown = chosen ? groups.filter((g) => g.name === chosen) : groups;
  const chip = (name: string, value: string | undefined) => (
    <button key={name} type="button" aria-pressed={chosen === value} onClick={() => onGroup(value)} className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 font-semibold ${chosen === value ? "bg-peach-600 text-white" : "bg-card text-bark ring-1 ring-peach-100"}`}>
      {name}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      {groups.length >= CHIPS_FROM && (
        <div role="group" aria-label="Show" className="-mx-3 flex gap-2 overflow-x-auto px-3 py-0.5 [scrollbar-width:none]">
          {chip("All", undefined)}
          {groups.map((g) => chip(g.name, g.name))}
        </div>
      )}
      {shown.map((g) => (
        <section key={g.name} aria-label={g.name} className="flex flex-col gap-2">
          <h2 className="px-1 font-rounded text-lg font-bold">{g.name}</h2>
          {section === "items" ? <Tiles group={g} onOpen={onOpen} /> : <Rows entries={g.entries} onOpen={onOpen} />}
        </section>
      ))}
    </div>
  );
}

function Tiles({ group, onOpen }: { group: Group; onOpen: Open }) {
  return (
    <ul className="grid grid-cols-4 gap-1 rounded-2xl bg-card p-2 shadow-sm">
      {group.entries.map((e) => (
        <li key={e.id} className="flex">
          <button type="button" onClick={() => onOpen(e.id)} className={tile}>
            <img src={e.icon} alt="" loading="lazy" width={48} height={48} className="h-12 w-12 rounded-xl bg-peach-100" />
            <span className="w-full break-words text-xs font-semibold leading-tight">{e.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Rows({ entries, onOpen }: { entries: readonly Entry[]; onOpen: Open }) {
  return (
    <ul className="flex flex-col gap-2">
      {entries.map((e) => (
        <li key={e.id}>
          <MenuItemRow iconSrc={e.icon} name={e.title} description={e.about} onClick={() => onOpen(e.id)} />
        </li>
      ))}
    </ul>
  );
}

/** LIBUI-4: a line, the names in it links. */
function Say({ text, onOpen }: { text: string; onOpen: Open }): ReactNode {
  const beta = useSwitch("beta");
  return pieces(text, titleOf).map((p, i) =>
    p.to && isOpen(p.to, beta) ? (
      <button key={i} type="button" data-inline onClick={() => onOpen(p.to!)} className="inline text-left font-semibold text-peach-600 underline decoration-peach-600/40 underline-offset-2 active:opacity-70">
        {p.text}
      </button>
    ) : (
      p.text
    ),
  );
}

/** What fits in the bar at the top on a narrow phone, in letters. */
const LONG_TITLE = 18;

/** One page, or a section's list. `group` is the chip chosen in a list. */
export function WikiScreen({ id, group, part, onPart, onGroup, onOpen }: { id: string; group?: string; /** LIB-16: the part to open at, and once it has. */ part?: string; onPart?: () => void; onGroup: (group: string | undefined) => void; onOpen: Open }) {
  const beta = useSwitch("beta");
  const article = useRef<HTMLElement>(null);
  // LIBUI-10: once only, so Back finds the page as it was left. Down only: the page is still sliding in from the side.
  useEffect(() => {
    if (!part) return;
    const at = article.current?.querySelector<HTMLElement>(`[data-part="${part}"]`);
    const main = at?.closest("main");
    if (at && main) main.scrollTop += (at.getBoundingClientRect().top - main.getBoundingClientRect().top) / scaleOf(main) - (parseFloat(getComputedStyle(at).scrollMarginTop) || 0);
    onPart?.();
  }, [part]);
  const section = sectionOf(id);
  if (section) return <SectionList section={section} group={group} onGroup={onGroup} onOpen={onOpen} />;
  const page = pageFor(id, beta);
  if (!page)
    return (
      <p role="status" className="text-center text-bark/70">
        This page isn't in the library right now.
      </p>
    );
  return (
    <article ref={article} aria-label={page.title} className="flex flex-col gap-3">
      <div className="text-center">
        {/* The bar at the top cuts a long name short. */}
        {page.title.length > LONG_TITLE && <p className="font-rounded text-lg font-bold">{page.title}</p>}
        <p className="text-sm text-bark/70">
          {SECTION[page.section].title} · {page.group}
        </p>
      </div>
      {page.line && <p className="px-3 text-center font-semibold italic leading-relaxed text-bark/80">{page.line}</p>}
      {page.facts.length > 0 && (
        <dl aria-label="At a glance" className="rounded-2xl bg-card px-3 py-1 shadow-sm">
          {page.facts.map((f) => (
            <div key={f.label} className="flex items-baseline justify-between gap-4 border-b border-bark/10 py-2 last:border-0">
              <dt className="shrink-0 text-sm text-bark/70">{f.label}</dt>
              <dd className="min-w-0 text-right font-semibold">
                <Say text={f.value} onOpen={onOpen} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {page.parts.map((p, i) => (
        <section key={p.title ?? i} data-part={p.id} aria-label={p.title} className="scroll-mt-[calc(var(--safe-top,env(safe-area-inset-top))+4.25rem)] flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
          {p.title && <h2 className="font-rounded text-lg font-bold">{p.title}</h2>}
          {p.lines?.map(lineText).map((line) =>
            line.startsWith("- ") ? (
              <p key={line} className="flex gap-2 pl-1 leading-relaxed">
                <span aria-hidden="true" className="text-peach-600">
                  •
                </span>
                <span className="min-w-0">
                  <Say text={line.slice(2)} onOpen={onOpen} />
                </span>
              </p>
            ) : (
              <p key={line} className="leading-relaxed">
                <Say text={line} onOpen={onOpen} />
              </p>
            ),
          )}
          {p.table && (
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-peach-100">
                    {p.table.head.map((h, col) => (
                      <th key={col} scope="col" className="py-1.5 pr-2 align-bottom font-semibold text-bark/70 last:pr-0">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {p.table.rows.map((row, r) => (
                    <tr key={r} className="border-b border-bark/10 last:border-0">
                      {row.map((cell, col) => (
                        <td key={col} className="py-1.5 pr-2 align-top leading-relaxed last:pr-0">
                          <Say text={cell} onOpen={onOpen} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!!p.rows?.length && (
            <ul className="flex flex-col">
              {p.rows.map((r) => (
                <li key={r.id} className="border-b border-bark/10 last:border-0">
                  <button type="button" onClick={() => onOpen(r.id)} className="flex min-h-11 min-w-11 w-full items-center gap-3 rounded-lg py-1.5 text-left active:bg-peach-100">
                    <img src={pageFor(r.id, true)!.icon} alt="" loading="lazy" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg bg-peach-100" />
                    <span className="min-w-0 flex-1 font-semibold text-peach-600">{titleOf(r.id)}</span>
                    {r.note && <span className="max-w-[55%] text-right text-sm text-bark/80">{r.note}</span>}
                    <span aria-hidden="true" className="text-xl text-peach-600">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}
