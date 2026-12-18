# 001 Farming

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

The core loop of the game: the player plants seeds in plots on their farm, waits for them to
grow in real time, and harvests the crops. Everything else (shop, market, skills) builds on this.

## Rules

> All numbers below are placeholders to react to. None are decided.

- Each player owns a number of plots. New players start with **4**.
- A plot is either empty or holds one crop.
- Planting consumes one seed of that type from the player's inventory.
- A crop has a **grow time** in seconds. It is ready when `now >= planted_at + grow_time`.
- Growth is computed from timestamps when requested. Nothing ticks in the background.
- Harvesting a ready crop empties the plot and adds the crop's yield to the inventory.
- Harvesting a crop that is not ready is an error.
- Crops do not spoil: a ready crop waits indefinitely until harvested.

### Starter crops (placeholder)

| Crop   | Grow time | Yield | Sell price |
| ------ | --------- | ----- | ---------- |
| Radish | 5 min     | 1     | 10         |
| Carrot | 30 min    | 1     | 40         |
| Potato | 2 hours   | 1     | 130        |

## Data

- `players`: id, name, created_at
- `plots`: id, player_id, slot (0..n-1), crop_id (nullable), planted_at (nullable)
- `inventory`: player_id, item_id, quantity

## API

| Method | Path                   | Request                | Response                | Errors                                   |
| ------ | ---------------------- | ---------------------- | ----------------------- | ---------------------------------------- |
| GET    | `/api/farm`            | none                   | plots with computed state | 401 not signed in                      |
| POST   | `/api/farm/plant`      | `{ slot, cropId }`     | updated plot            | 400 plot occupied, 400 no seeds, 404 bad slot |
| POST   | `/api/farm/harvest`    | `{ slot }`             | updated plot, items gained | 400 not ready, 400 empty plot, 404 bad slot |

## UI

- **Farm screen:** a grid of plots. Each shows empty, growing (with time remaining), or ready.
- Tapping an empty plot opens a seed picker. Tapping a ready plot harvests it.
- Time remaining updates on the client, but readiness is always confirmed by the server.

## Edge cases

- Client clock is wrong: the server clock is the only one that matters.
- Two harvest requests for the same plot at once: only one may succeed.
- Planting with the last seed, then a second plant request: second fails with "no seeds".

## Acceptance criteria

- [ ] AC-1: A new player has 4 empty plots.
- [ ] AC-2: Planting consumes exactly one seed and fills the plot.
- [ ] AC-3: Planting in an occupied plot fails and consumes nothing.
- [ ] AC-4: Planting with no seeds fails and changes nothing.
- [ ] AC-5: A crop is not ready before its grow time and is ready at exactly its grow time.
- [ ] AC-6: Harvesting a ready crop empties the plot and adds the yield to the inventory.
- [ ] AC-7: Harvesting a not-ready or empty plot fails and changes nothing.
- [ ] AC-8: Concurrent harvests of one plot grant the yield only once.

## Open questions

1. Are plots a fixed grid, or can the player buy more? What do they cost?
2. Do seeds come from a shop, from drops, or both? What do they cost?
3. Should the starter crops and times above be kept, or is there a design in mind?
4. Is there a player energy or stamina limit on actions, as in Stardew?
5. Do crops have quality or random yield, or is yield fixed?
6. How do players sign in? Name only, email, or a social login? (Affects `players`.)
