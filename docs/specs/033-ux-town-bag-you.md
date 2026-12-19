# 033 UX modernization, phase 3: the town, the Bag and You

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Phase 3 of the UX/UI handoff (`docs/ux-handoff/UX-IMPLEMENTATION.md` sections 6, 7 and 11):
the three shops lead with their person and make trades clear; the Bag sorts and explains what
you carry; your page becomes a character card. No new items, prices, mechanics or server work.

## Rules

### Shops (Gill, Rocky, Petunia; specs 023, 026, 027, 030)

1. **Portrait first.** A card on top: the portrait (112 points), the name and what they do ("Buys
   anything with fins", "Buys stone and jewels", "Sells seeds, buys crops"), and the speech
   bubble under it, as today (greetings, catchphrase, thanks, Winturr line).
2. **Two sections:** "Buy" (today's "For sale": starter tools and seeds) and "Sell" (what you
   carry that they buy). Each says why when empty ("Nothing for sale this season." /
   today's empty lines, such as "Come back when you've hooked something!").
3. **Choosing how many** (user, 2026-12-18: − / + with a total): each row has a − / number / + control and one
   button with the total: "Sell 3 for 15 Gold", "Buy 4 for 40 Gold". The number starts at 1.
   Selling goes up to what you carry (and has an "All" shortcut); buying seeds goes up to 99 (the
   server's limit, spec 030) and never past what your Gold pays for. Starter tools stay one
   button: "Take one (free)" / "You have one".
4. **After a trade:** a toast (spec 032) with "+15 Gold" or "−40 Gold", the HUD's Gold changes
   (spec 031), and the person says their catchphrase or thanks as today. The in-shop "You have
   {n} Gold" line goes away, because the HUD shows Gold.

### The Bag (spec 008)

5. **Categories:** chips above the grid: All, Tools, Fish, Stone and jewels, Seeds, Crops. Only
   chips with something in them show (All always). Gold is not a tile any more; the HUD shows it.
   *(Gold stays in the backpack on the server; this is only where it shows.)*
6. **Tapping an item** opens a sheet: its picture, name, how many, its category, and facts the
   game already has:
   - where it comes from: "Caught at Puddlewick Pond in Sprong", "Found in Sproutstone Tunnel",
     "Grows in Sprong", "From Gill McReel" (starter tools), "Petunia sells these in Sprong";
   - who buys it and for how much, read from that shop (`GET /me/{gill|rocky|petunia}`) when the
     sheet opens: "Gill pays 5 Gold each", with a "Sell at Gill's" button that goes there.
     Nothing shows for items nobody buys.
   No made-up descriptions or rarity.

### You (specs 006, 009, 010, 016)

7. **Character card** at the top of your page: your portrait (96 points), your name, your farm's
   picture and name, and "Day {n} on the farm" (the day count + 1, spec 019).
8. Under it the rows stay: Profile, Settings, then Share.
9. **Settings** gets two headed groups: "About" (Info, Source code) and "Account" (Delete my
   character, with its line "Erases your character, farm and backpack." under it). The delete
   confirmation stays as it is (spec 009).

## Data

None new. Item categories and where things come from are worked out in the app from the shared
lists (`items`, `ponds`, `tunnels`, `crops`) and the merchants' answers.

## API

No changes.

## UI

Gill, Rocky and Petunia's pages, the Bag tab, your page, Settings.

## Edge cases

- A shop answer that fails when an item sheet opens: the sheet leaves the price out (no
  offline screen).
- Gold changing elsewhere while choosing: the server refuses with `not_enough_gold` and the
  shop reads itself again, as today.
- Selling the last of something: its row goes and the number resets.
- The Bag with only Gold: "Your backpack is empty." (Gold is in the HUD.)

## Acceptance criteria

- [x] AC-1: Each shop shows the portrait card, the speech bubble, and Buy and Sell sections with
      their empty lines.
- [x] AC-2: The quantity control stays between 1 and the limit (carried, 99, or what Gold pays
      for), the total is price × number, and the trade sends that number.
- [x] AC-3: A trade shows the toast, updates the HUD's Gold and the person's line.
- [x] AC-4: The Bag's chips filter by category; only non-empty ones show; Gold is not a tile.
- [x] AC-5: An item's sheet shows its facts and, for items someone buys, the price and a button
      to that shop; a failed price read leaves the price out.
- [x] AC-6: Your page shows the character card; Settings has About and Account groups.
- [x] AC-7: Buttons are 44 x 44 or larger; VoiceOver names the quantity controls ("Fewer
      Trout", "More Trout", "3 Trout"); coverage thresholds hold.

## Notes from building

- Approved by the user on 2026-12-18.
- Tests: `frontend/tests/ux-town-bag-you.test.tsx`; the shop and Bag tests of specs 008, 023,
  026, 027 and 030 now use the − / + control and the HUD's Gold.

## Open questions

None.
