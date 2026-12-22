# 064 One request for farm-wide plot actions

**Status:** Draft (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/design/farming.md`, `docs/ux/farm.md`, no numbers, no migration

## Goal

"Plant all" and "Harvest all" send one request per slot, one after another: 10 crops took almost 6
seconds on the phone (recording, 2026-12-21), and a dropped connection halfway leaves the job half
done. Each farm-wide plot action becomes one request that the server does all at once.

## Rules

- **FARM-10** (new) Plant all, Water all and Harvest all are one request each for every owned plot,
  saved together: all of it happens or none of it does. Planting stops at the seeds the player has.
  Watering refuses with `too_tired` unless energy covers every thirsty crop. Each harvested slot
  makes its own abundant roll (FARM-8), and XP is the same as doing each slot by hand.
- **FARMUI-17** (changed) … While a farm-wide action runs, its button says "Planting…",
  "Watering…" or "Harvesting…".

## Numbers

None.

## Tech notes

- New `POST /api/v1/me/field/all` with `{ "action": "plant" | "water" | "harvest" }`, one D1 batch,
  using the same marks as the single-slot actions (FARM-7), so a repeated tap can't count twice.
- The single-slot endpoints stay as they are: old pages keep working.

## Acceptance

A phone recording of Harvest all on 10 or more crops: the button says "Harvesting…" and the result
shows in about a second.

## Open questions

1. Are the button words "Planting…", "Watering…" and "Harvesting…" right?
