# 167 Fishe-dex

**Status:** Draft
**Touches:** `docs/design/fishing.md`, `docs/design/dogs.md`, `docs/design/guilds.md`, `docs/design/admin.md`, `docs/ux/fishing.md`, `docs/ux/app-shell.md`,
a new `docs/ux/fishe-dex.md`, the library's fishing pages, a migration that only adds rows

## Goal

A numbered book of every fish, filled in one by one, that makes players want the next one. (The user, 2026-12-24.)

## Decided by the user

- A fish not had yet is a dark shape with hints. The library stays open, so anyone who wants to look can (LIB-3).
- Any fish ever had fills its slot, gifts too, knowing guild friends could finish it for each other.
- The first of a fish is a full pop-up, and Auto stops: players need a moment to take it in.
- No sizes for now, no counts, no difference between caught and given, and nothing extra for a finished set.
- It opens from The Crossroads, under You.

## Rules

`docs/design/fishing.md`:

- **FISH-10** (new) A fish is in the Fishe-dex once the player has ever had one: caught, taken from a guild chest, brought back by a dog, or given by an
  admin. It stays for good, whatever happens to the fish after.
- **FISH-11** (new) Every fish has a number that never changes, 001 to 105: Core, Spring, Summer, Fall, Winter, each from Common to Mythic. New fish go on the end.
- **FISH-8** (changed) Every catch is counted for the player, by fish (`fish_catches`), in the same write as the catch. The counts aren't shown.

`docs/ux/fishe-dex.md`, new, prefix `DEX`:

- **DEX-1** Fishe-dex is a tile in The Crossroads, under You, after Bag. Its page has the total on top, "42 of 105", with a bar.
- **DEX-2** Under it, the five sets in order, each with its own count ("6 of 21") and its fish by number, four to a row: the picture, number and name.
- **DEX-3** A fish not had yet is its dark shape and number, with "???" for its name. VoiceOver says "Number 042, not found yet".
- **DEX-4** Chips on one row: All, Missing, and In the pond now (Core and this season's, FISH-9).
- **DEX-5** Tapping one opens its entry, a pop-up with arrows to the one before and after. Had: a big picture, number, name, its line (LIB-15), rarity, set and
  what Gill pays. Not had: the shape, number, rarity and when it's in the pond ("All year", "Only in Winter").
- **DEX-6** The first of a fish opens a pop-up over the page: the dark shape fills with color, then its number, its name, "Added to your Fishe-dex!", its rarity and its
  line, with Close. After a cast it comes once the card has turned over (FISHUI-3). It closes only with a tap. With Reduce Motion there's no filling in.
- **DEX-7** A fish from an admin, or one had before this was built, is just there, with no pop-up.
- **FISHUI-4** (changed) Auto never stops for a rarity, but always for a first (DEX-6), and stays off until it's tapped again.

## Numbers

None.

## Tech notes

- A `fish_catches` row means "had one": `caught` 0 for a gift. No new table. The guild chest, dogs and Admin each write a 0 row if there is none.
- Migration: 0 rows for the fish already in Bags and aquariums. Fish had and gone before change 147 can't be known.
- `GET /me/fish` answers the ids had. A cast, a guild take and a dog's find say `first` when it is. All additions (BE-7).
- It needs the internet, like the Bag.
- The tile's picture is in already (`menu-lib-fishe-dex`). The page needs a banner from the user; until then the tile's picture stands in.

## Claude's picks, for the user to check

The order of the numbers, the layout and chips (DEX-2, DEX-4), the arrows in an entry, no pop-up for an admin's gift.

## Acceptance

Screenshots of the page, an entry had and not had, and the pop-up. On the phone: the color fills in smoothly.
