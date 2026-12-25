# The Fishe-dex

Rule prefix: `DEX` · Code: `frontend/src/components/FisheDexScreen.tsx`, `src/fisheDex.ts`, `dex-*` in `index.css` · Game rules:
[design/fishing.md](../design/fishing.md) (FISH-10, FISH-11)

A numbered book of every fish, filled in one by one, that makes players want the next one.

- **DEX-1** Fishe-dex is a tile in The Crossroads, under You, after Bag. Its page has the total on top, "42 of 105", with a bar. It's read at game start
  (SHELL-10), kept up by every answer that brings a new fish, and needs a connection.
- **DEX-2** Under it, the five sets in order, each with its own count ("6 of 21") and its fish by number, four to a row: the picture, number and name.
- **DEX-3** A fish not had yet is its dark shape and number, with "???" for its name. VoiceOver says "Number 042, not found yet".
  *Why it's no secret:* the library shows every fish to anyone who looks (the user's choice, 2026-12-24).
- **DEX-4** Chips on one row: All, Missing, and In the pond now (Core and this season's, FISH-9). A set with nothing to show isn't there. The counts are
  always of the whole set.
- **DEX-5** Tapping one opens its entry, a pop-up with arrows to the one before and after on the page. Had: a big picture, number, name, its line (LIB-15), rarity,
  set and what Gill pays. Not had: the shape, number, rarity and when it's in the pond ("All year", "Only in Winter").
- **DEX-6** The first of a fish opens a pop-up over the page: the dark shape fills with color, then its number, its name, "Added to your Fishe-dex!", its rarity
  and its line, with Close. After a cast it comes once the card has turned over (`FIRST_FISH_MS`), and nothing can be cast before it; leaving the page first brings it
  at once. Any other fish shows right away. It closes only with Close, never a tap outside. With Reduce Motion nothing fills in or fades.
  *Why:* players need a moment to take it in (the user, 2026-12-24), and they're often tapping away when it comes.
- **DEX-7** A fish from an admin, or one had before the Fishe-dex, is just there, with no pop-up.
- **DEX-8** (device) The color fills in smoothly, and the page scrolls smoothly with every shape on it.

The page has no banner of its own yet: the tile's picture stands in.

## Ideas / not now

- Sizes, how many were caught, and something for a finished set (all offered and declined 2026-12-24).
