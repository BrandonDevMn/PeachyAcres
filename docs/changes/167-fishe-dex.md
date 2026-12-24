# 167 Fishe-dex

**Status:** Draft
**Touches:** `docs/design/library.md`, `docs/design/fishing.md`, `docs/design/guilds.md`, `docs/design/admin.md`, `docs/ux/library.md` ,
a migration that only adds rows

## Goal

The user (2026-12-24): Shelf Help becomes the game's own wikipedia, teaching players everything, percentages, dice rolls, crafting steps and
townspeople included, with a more powerful UI. It gets a new section, the Fishe-dex, showing every fish in the game, what a player has and what's left.

It's built after the wiki (change 166), and slots into it (the user's choice, 2026-12-24).

## Decided by the user

- A fish the player hasn't got shows its picture and everything about it, and it's quick to see that they haven't got one yet. (LIB-3 stays: nothing is hidden.)
- Any fish a player has ever had counts, given ones too, not only their own catches. (Claude pointed out that one Mythic can go
  round a guild chest and count for everyone.)
- A caught fish and a given one look the same there: had or not had. No catch counts on the page.

## Rules

- **FISH-10** (new) A fish counts in the Fishe-dex once the player has ever had one: caught, taken from the guild chest, or given by an admin. It counts for
  good, whatever happens to the fish after.
- **FISH-8** (changed) Loses "Nothing shows the counts yet"; the rest stays.

The page's own rules (library and UX) follow the open questions.

## Numbers

None yet.

## Tech notes

- Fish reach a Bag from someone else in two places only: the guild chest (`routes/guilds.ts`) and Admin (`routes/admin.ts`). Each also writes a
  `fish_catches` row with `caught` 0 if there is none. So a row means "had one", and `caught` stays the player's own catches. No new table.
- Migration: the same 0 rows for fish already in Bags and aquariums, so nobody starts with a gap. Fish had and gone before this, and not caught since
  change 147, can't be known.
- Shelf Help works offline (OFF-1) and the server has the counts, so the phone would keep the last answer it saw.

## Open questions

- The name: "Fishe-dex" is the user's. Claude pointed out it leans on Pokédex, in a public repo.
- Do finished sets give anything?
- Offline: show what the player had when the phone last asked?
- What a fish's page says, the filters, and where the Fishe-dex sits on the library's page.
- "New!" on the fishing card at a first catch (an idea in `docs/design/fishing.md`): now or later?

## Acceptance

Screenshots of the Fishe-dex and of one fish's page, had and not had.
