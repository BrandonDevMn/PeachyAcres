# 049 Edit your farm from the Farm page

**Status:** Draft
**Last updated:** 2026-12-19

## Goal

The user couldn't find where to change the farm's name or picture. Both move to the Farm page.

## Decided with the user (2026-12-19)

- **On the Farm page:** tap the farm banner (it shows a pencil) to change the farm's name and
  picture.
- **Profile no longer has the farm name** (spec 047 put it there); Profile is about your
  character.

## Rules (proposed, to confirm)

1. The banner opens a sheet: the name box with the dice (spec 047) and the 4 farm pictures, then
   Save. Cancel or a tap outside changes nothing.
2. Saving changes the HUD title, the banner, the Farm tab's picture and the Crossroads tile.
3. **API:** `PATCH /api/v1/me/farm` takes an optional `iconId` too (additive).

## Open questions

1. Approve the proposed rules above.
