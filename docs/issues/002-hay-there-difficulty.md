# 002 How hard Hay There should be

**Status:** Open. The user wants to tweak it more later (2026-12-22). Don't change it until they bring it back
or send results.
**Rules:** `docs/design/hay-there.md` HAY-3, HAY-4. Numbers: `balance.hayThere`.

## Start here

1. Ask how many bales they pass on the live numbers (change 094), over about five runs, and whether it felt
   fair. **They haven't said yet.**
2. Check they're on the newest version: Settings → Info shows the build.
3. Still passing 20 easily: tighten. Can't reach 10: ease back. The aim, 10 bales for a run with some effort,
   is Claude's guess; ask the user if it's right.

## What we tried

| Change | speed / step | gap / step | apart | What the user said |
| ------ | ------------ | ---------- | ----- | ------------------ |
| 091 | 125 / 9 | 168 / 5 | 200 | "can we make hey there more difficult?" |
| 093 | 145 / 9 | 146 / 4 | 190 | "getting past 20 with minimal effort every time" |
| 094 (live) | 165 / 7 | 112 / 1 | 172 | Not yet |

In all three it gets harder every 10 bales, 8 times at most, and a gap moves at most 100 from the last one
(`DRIFT` in `frontend/src/hayThere.ts`; at 130 some drops between gaps were unfairly far).

## What the robots say

Each cell: the bales the middle robot of 200 passed, and how many reached 20. "Miss" is how far off, in points,
the robot's flaps are. The user passing 20 every time on 093 looks like a miss of 11 or less.

| Numbers | miss 14 | miss 11 | miss 8 | miss 5 |
| ------- | ------- | ------- | ------ | ------ |
| 093: 145/9, 146/4, 190 | 40, 81% | 67, 99% | 93, 100% | 110, 100% |
| 155/9, 126/2, 180 | 11, 27% | 30, 71% | 62, 98% | 70, 100% |
| 160/8, 118/1.5, 176 | 6, 8% | 13, 33% | 40, 86% | 56, 97% |
| **094: 165/7, 112/1, 172** | 3, 2% | 7, 17% | 22, 56% | 45, 91% |
| 165/7, 106/0.5, 170 | 2, 0% | 4, 1% | 11, 24% | 33, 71% |

All five could be survived at their hardest in 12 of 12 runs by a pilot that looks ahead (`wayThrough` in
`frontend/tests/hay-there.test.tsx`), so the next step either way is ready: the row above or below 094.

**The robot** (a throwaway test, not kept): it flaps when it's falling and below `gap bottom - 12 - (gap - 77) / 2`
plus a random miss, drawn again after each flap.

## Lessons

- **The gap matters most.** Speed alone barely hurts: towers go by with fewer flaps each, so fewer chances to
  miss. One flap lifts her about 53 and she's 24 tall, so 77 of any gap is used before a mistake is allowed.
- Robots are only a guide. The first guesses at the user's skill were too low, twice.
- The server's time check (HAY-7) reads the same numbers, so it follows by itself.
- Other knobs not tried: `harderEvery`, `DRIFT`, and how she falls and flaps (`GRAVITY`, `FLAP`), which would
  change how she feels, so ask first.
