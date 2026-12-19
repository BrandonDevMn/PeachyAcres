# 032 UX modernization, phase 2: the play screens

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Phase 2 of the UX/UI handoff (`docs/ux-handoff/UX-IMPLEMENTATION.md` sections 4, 5 and 10): make
the farm, the pond and the tunnel feel like a game. The scene or the field is the centre, the
main button sits where the thumb is, rewards show as pictures, and when the player can't act the
screen says why and what to do next. Same rules, same art, same server; nothing new to earn.

## Rules

These are screen rules only. Every number below already exists in specs 020 to 030.

### Fishing and mining (one shared screen)

1. **Scene first.** The scene keeps its place and size at the top (spec 020). During a go, the
   cast or swing frames (spec 028) play **on the scene**, in its lower left corner on a soft
   cream circle, instead of under it.
2. **Latest find card**, under the scene, once there has been a go on this visit:
   - A find: the item's icon, its name and "×1".
   - The place's own fish or jewel (Bloom Bass, Bloomstone and so on, specs 021 and 025) also
     says "Seasonal find!" in orchard green, and the card glows once (a 0.6 s pulse; Reduce
     Motion: no pulse).
   - Nothing: "Nothing bit. Try again." / "Just dust this time." as today.
3. **What you carry**, one line each under the card:
   - "Tool: Fishing pole" (or "Tool: Pickaxe"), or "Tool: none".
   - "In your bag: {n} fish" (trout and the four seasonal fish) or "In your bag: {n} stone and
     jewels". It counts up right after a find.
4. **The button** keeps one size in every state. It reads "Cast your line" / "Swing your
   pickaxe" with "Costs 10 energy" under it, and "Casting…" / "Swinging…" while it works. Under
   the button: "{n} casts left today" / "{n} swings left today", where n is energy ÷ 10, rounded
   down. Only one go at a time (as today).
5. **Can't act, and what to do:**
   - Not enough energy: "You're out of energy. Sleep at your farm to fill it up." and a "Go to
     your farm" button (Farm tab).
   - No tool: "You need a fishing pole. Gill McReel gives your first one free." and a "Visit
     Gill" button (Rocky and the pickaxe for mining).
   - A refusal from the server (spec 011 codes) shows its message, as today.

### Farming

6. **Farm header.** The farm page opens with a banner: the farm's picture and a line about the
   season (the farm's name is already the HUD's title) ("Strawberries grow in Sprong" or "Winturr: the ground is frozen"), on a tint
   for the farm's look: cottage green, tech dome blue-grey, swamp hut moss, desert oasis sand.
   The tint is only colour; it means nothing for the game.
7. **The field** stays 5 x 2 with spec 029's pictures. Each slot has one small badge in its
   corner, so the state can be read without colour alone:
   - empty: none
   - growing, needs water today: a blue drop
   - growing, watered today: a green check
   - ripe: a gold star, and a soft gold ring around the slot
   - Winturr: every slot shows frosted soil (the soil picture under a pale blue tint) and a
     snowflake badge.
   The "3/10" days count stays at the bottom of growing slots.
8. **Tapping a slot opens a sheet** (spec 014's sheet) about that slot, instead of acting at once:
   - Empty: "Plant {crop}", "You have {n} {seed name}", and a Plant button. With no seeds the
     button is replaced by "Buy seeds from Petunia" (goes to Petunia). In Winturr: "The ground is
     frozen until Sprong." and buttons to Go fishing and Go mining.
   - Growing: the crop's name and picture, a progress bar "{n} of 10 days", and either a "Water
     (1 energy)" button or "Watered today. Come back tomorrow."
   - Ripe: "{crop} is ready!" and a Harvest button.
   The sheet closes after the action and the slot changes (user, 2026-12-18: sheet first).
9. **Water all** stays under the field (it already exists): "Water all ({n} need water)" with
   "1 energy each"; it is greyed out with "Nothing needs water" when none do.
10. **Sleep** moves under the field as a row (it was above it), so the field is the first thing
    on the page.

### Feedback everywhere (plant, water, harvest, a find)

11. A short toast rises from the bottom of the content: the item's icon and "+1 Strawberry",
    "−1 Strawberry seeds" or "Watered 3 plants" for about 2 seconds, then fades. VoiceOver reads
    it once (polite). Reduce Motion: it appears and fades without moving.
12. Animations never decide or delay anything: the server's answer is shown as soon as the
    animation's fixed time is over, as today.

## Data

None. All of it comes from existing answers: the field (`GET /me/field`), the backpack
(`GET /me/inventory`, and the `items` in plant, harvest, cast and swing answers), the
character's stats and date, the farm's picture.

## API

No changes.

## UI

The farm page (Farm tab), the pond and the tunnel. Phase 1's HUD and tabs stay.

## Edge cases

- The backpack can't be read on the farm: the sheet shows the Plant button without a count, and
  the server still refuses with "no_seed" if there are none.
- A sheet left open across sleep or another device's change: the action's refusal message shows
  and the field is read again (as today).
- Leaving the pond mid-cast still counts and shows nothing (as today).
- Energy below 10 but above 0 shows "0 casts left today" and the out-of-energy help.

## Acceptance criteria

- [x] AC-1: Cast and swing frames play on the scene; the scene keeps its size.
- [x] AC-2: The latest find card shows icon, name and ×1; the place's own fish or jewel says
      "Seasonal find!" and pulses once (not with Reduce Motion).
- [x] AC-3: Tool and bag lines are right and count up after a find.
- [x] AC-4: The button keeps its size in every state; "{n} casts left today" is energy ÷ 10.
- [x] AC-5: Out of energy and no tool each explain and offer the next step, which goes there.
- [x] AC-6: The farm banner shows the picture, the season line and the farm's tint.
- [x] AC-7: Each slot state has its badge and label; Winturr slots are frosted.
- [x] AC-8: The slot sheet offers the right action for empty, growing, watered, ripe, no seeds
      and Winturr, and the action works as spec 029 says.
- [x] AC-9: Water all shows how many need water and greys out at none; Sleep is under the field.
- [x] AC-10: Toasts show after plant, water, harvest and finds, are read once, and respect
      Reduce Motion. Coverage thresholds hold.

## Notes from building

- Approved by the user on 2026-12-18 (sheet first for slots).
- "Water all (1 needs water)" is singular for one slot.
- On the pond and in the tunnel (no tab bar) toasts sit lower, near the bottom edge.
- Tests: `frontend/tests/ux-play-screens.test.tsx`; spec 029's farming tests now go through the
  sheet.

## Open questions

None.
