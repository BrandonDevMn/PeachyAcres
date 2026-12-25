# Your Farm, Plots and fields

Rule prefix: `FARMUI` · Code: `frontend/src/components/FieldScreen.tsx`, `PlotsScreen.tsx`,
`ProfileCards.tsx`, the farm page in `src/App.tsx` · Game rules:
[design/farming.md](../design/farming.md) · Related UX:
[animals.md](animals.md), [dogs.md](dogs.md), [mail.md](mail.md), [sleep.md](sleep.md)

“Your Farm” is a launcher section. Its pages use one compact pattern: title, illustrated banner,
actions when the page has them, the page's complete content, and an add or buy control last.

## Shared page pattern

- **FARMUI-1** The launcher section remains titled “Your Farm”. Its farm-profile tile is titled
  with the farm's actual name instead of “Farm”; its picture remains the chosen farm picture.
- **FARMUI-2** Every page in Your Farm has an artwork-only banner at its top (SHELL-16), and its title under it.
  Banners are detailed pixel-art scenes that fit the existing world. They contain no words,
  controls or status. Different farmers may appear across the scenes.
- **FARMUI-3** Actions sit immediately under the title and scroll normally with the page; they are
  not sticky. Two or more use a two-column wrapping grid. One action may use the full width.
  Every control is at least 44 × 44 points.
- **FARMUI-4** Bulk-action labels show both the number of targets and the total cost, when they have
  either: “Water all · 14 crops · 56 energy”. A bulk action always remains visible. When there is
  nothing to do it is disabled, and its label states why:
  “Water all · Nothing thirsty”, “Water all · Pick a watering can”. Without the energy for even one it says “Water all · Need 2 more energy” and a tap opens DS-20. On Plots, the labels count an
  individual slot's change at once.
- **FARMUI-5** A bulk action starts on one tap, with no confirmation: its label already names its targets and cost
  (FARMUI-4). Only Plant all (FARMUI-14) and Load all (SMELTUI-4, CREAMUI-4) ask something first, because they
  need a choice; the choice starts them. Plant all, Water all, Milk all, Gather all, Fill all troughs and
  Send all do as many as energy, seeds, Feed and the tool in use (SKILL-14) cover, first plot or building
  first, and their labels say so: “Water all · 28 of 30 crops · 168 energy”. Individual actions remain available.
  *Why no confirmation:* the user's choice (2026-12-23).
- **FARMUI-6** Add and buy controls are not bulk actions. They appear after all existing page
  content. Existing purchase and construction confirmations remain in force.

## Farm profile

- **FARMUI-7** The farm profile is titled with the farm's name. Its banner shows a farmer standing
  proudly beside the farmhouse. The banner is not itself a control.
- **FARMUI-8** The farm's card is below the banner: its picture and name, each with a pencil (PLAYER-8).
  Below it are the farm stats: “Day {n} on the farm” (day count + 1), plots owned, barns and cows,
  coops and chickens, and dogs. A stat the game could not read is omitted.
- **FARMUI-9** Plots, Barns, Coops, Kennels, Workbench, Mailbox, Calendar and Sleep remain their own launcher tiles; the
  farm profile does not duplicate them as navigation rows.

## Plots page

- **FARMUI-10** Plots is one consolidated page; there are no separate Plot N pages. Its fixed banner
  shows a farmer hoeing the earth. Under it is one farm-wide action grid: “Plant all” and “Water all”.
- **FARMUI-11** Every owned plot's slots are on the same page as one continuous grid, 5 across, in
  plot-number order: no headings, cards or gaps between plots. Slots are numbered on from the plot
  before (Plot 2's first is “Slot 11”). VoiceOver still names each plot. The page scrolls normally.
  Messages show under the farm-wide actions and as a toast.
- **FARMUI-12** Each slot uses its crop picture (soil, a sprout, the plant once it has sprouted, and the plant with its fruit on a day it gave one)
  and one non-colour state cue (DS-18): none when empty; blue drop when it needs water; green check when watered; gold star and soft gold ring when
  it gave a fruit today. In Winter, empty slots show frosted soil and a snowflake. Until it sprouts a slot shows “{watered}/{days}”.
- **FARMUI-13** Tapping an individual slot opens its sheet:
  - empty: “What do you want to plant?” (INV-9), “12 days left of Spring. Plants die when it ends.”, and every crop of the season, its seeds, the
    energy and how many you have; a tap plants it, one with no seeds is off, and a link to Petunia shows. After the last planting day (FARM-12) it
    says “Too late to plant this season.”; in Winter “Nothing can be planted until Spring.”, with links to fishing and mining;
  - planted: until it sprouts, “Sprouting: 2 of 3 days watered”; after, whether today's watering may bring a fruit; and Water with its energy, or
    “Watered today. Come back tomorrow.” (“It gave you a fruit today.”).
  The sheet closes after a successful action and the slot changes. A plant that could have borne and didn't says “Watered. No fruit today.”
- **FARMUI-14** “Plant all” targets empty, plantable slots across all owned plots. It asks
  “What do you want to plant?” as for one slot, each crop saying what it would do (“Plants 6 of 10 slots ·
  36 energy · You have 6”). A tap plants that one, as many slots as its seeds, energy and the can's uses allow. It fills Plot 1 before Plot 2, and slots in
  numeric order within each plot. It says how many days the season has left, and is disabled in Winter, after the last planting day (“Plant all · Too late this season”) or when there are no seeds of the season,
  no empty slots or no Watering can in use (FARMUI-4). Its label counts the empty slots (“Plant all · 6 empty slots”). The choice starts it (FARMUI-5).
- **FARMUI-15** “Water all” targets every crop that needs water across all owned plots. With
  less energy or fewer uses left than that it waters as many as it can.
- **FARMUI-16** Water all says what the plants gave: “Watered 20 plants. +11 Strawberry” (FARM-8).
- **FARMUI-17** While a farm-wide action runs, its button says “Planting…” or “Watering…”. Bulk results update every affected plot, the HUD and Bag together, and show one
  concise toast or result summary. Individual Plant and Water retain their current toasts.
- **FARMUI-18** “Buy Plot N” is the final row after all owned plots. It shows its price, is disabled
  with the Peachies shortfall in its label, and retains the confirmation dialog before purchase.

## Accessibility and loading

- **FARMUI-19** Banner images are decorative (`alt=""`). Page titles, action labels, plot headings,
  slot labels and disabled reasons carry all meaning. Confirmation dialogs receive initial focus
  and return focus to their trigger.
- **FARMUI-20** A page may show cached content immediately, but bulk controls remain disabled until
  the current slots, Bag and stats needed to calculate their complete effect are fresh. A failed
  read never guesses a cost or target count.

## Ideas / not now

- Collapse or virtualize plots only if real farms demonstrate that fully expanded grids create an
  unacceptable scroll; the chosen first version shows every grid.
