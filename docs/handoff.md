# Handoff

Last updated: 2026-12-28 (after change 213). Keep this to one screen: what's next and what's waiting on the user.
In-flight work is whatever is in `docs/changes/`; how to release is `docs/tech/deploy.md`.

## Now

- The docs restructure (change 058) is finished: reference docs in `docs/design/`, `docs/ux/` and
  `docs/tech/`, every game number in `backend/src/shared/balance.ts`, rule IDs cited by tests (a
  test fails if a rule has none). The old specs, ai-notes and ux-handoff are gone (git has them).
  The user reviews the new docs at their own pace; fix anything they flag.
- Change 060 shipped: the launcher (SHELL-14) replaces the Crossroads, the ☰ menu, ⓘ, Peachyville
  and the You page; the game opens on the empty launcher (SHELL-15); the farm page shows stats
  (FARMUI-1); Profile has the card, skills and Share (BAG-6, BAG-7). No API or migration change;
  migrations 0001 to 0020 applied live.
- Change 061 shipped: the deploy applies new migrations itself (`npm run deploy:ci`, DEPLOY-5);
  hand-applying is for emergencies only (DEPLOY-7). Releases are now just commit and push.
- Change 062 shipped: each game page has a scrollable page title and static 120-point location
  banner above its content (SHELL-2, SHELL-16); the footer launcher stays fixed (SHELL-11), and
  gathering animations now play in a separate stage below the banner (ACT-1, DS-9).
- Change 063 shipped: Your Farm tiles use the farm name; all seven destinations use optimized
  scene banners; Plots, Barns and Coops expand all owned content; confirmed farm-wide actions
  show targets, costs and disabled reasons; Dogs send-all is all-or-nothing; add controls route
  to the right shop while Mailbox remains action-free.
- Change 064 shipped: Plant all, Water all and Harvest all are one all-or-nothing request each
  (FARM-10), their buttons say what they're doing, and their labels count single-slot changes.
- Change 065 shipped: only a gather that finds nothing can meet a monster, and they're rarer
  (GATHER-4, COMBAT-1, TIME-8).
- Change 066 shipped: Stone to Diamond Fishing poles, Pickaxes and Axes (GATHER-8, GATHER-9,
  TOWN-7). They show the Wooden pictures until the user's art arrives.
- Change 067 shipped: new surnames, and every place in town has a name (TOWN-1).
- Change 068 shipped: all six tools have tiers, +5% success per tier (SKILL-10), the Watering can
  costs 5 to 1 energy a crop (FARM-11), Swords hit harder (COMBAT-11), dogs need a Milk pail
  (DOG-8). The user's 30 pictures are in.
- Fixed: the miner vanished after a swing (ART-2). Its find and miss poses repeat the standing one;
  the user is happy with that for now.
- Change 069 shipped: one "all" button per page that does as many as you can pay for, plots as one
  grid (FARMUI-4, FARMUI-11, ANIMALUI-2). Dogs' Send all is still all-or-nothing (DOGUI-3).
- Change 071 shipped: guilds at Join the Club (GUILD, GUILDUI; migration 0021). (070 was not used.)
- Change 072 shipped: the library, Shelf Help (LIB). When a rule changes, change its book too.
- Change 073 shipped: town places (TOWNUI-2, TOWNUI-6 to TOWNUI-8): storefront tiles, a banner of each
  place's inside, you and the townsperson face to face, and tabs ending with Talk.
- Change 074 shipped: the News Board's Jobs and Updates tabs, hearts and Relationships (NEWS;
  migration 0022). Add a version to `updates.ts` only when the user asks (NEWS-9).
- Changes 075 to 079 shipped together: Share is a launcher tile that shares only the link, Settings rows
  match (ACCOUNT); Kennels, a trough per dog (DOG-9, DOG-10; migration 0023); stages for gathering
  (STAGE; 0024); the Calendar page (CAL); log out and up to 4 farmers on a passkey (ACCOUNT-18 to
  ACCOUNT-23, BE-25; 0025). The user's 7 pictures are in.
- Changes 080 to 082 shipped together: tools wear out, players own any number and pick which is in use
  (SKILL-11 to SKILL-14, ACT-10; migration 0026, new tables only), harvesting and Run cost energy (FARM-8,
  COMBAT-6), Send all dogs sends as many as it can (DOG-5), no Wooden tools in the guild chest (GUILD-9);
  each cleared stage makes finds 2% harder (STAGE-6); names and pictures have pencils (PLAYER-16). Pop-ups
  are now drawn over the whole screen (DS-10).
- Change 083 shipped: a kennel holds 4 dogs and has one trough (DOG-1, DOG-9, DOG-10); every dog bed
  already built is now a whole kennel. Barns start at 150, coops at 100, kennels at 50, all three
  materials. No migration: `dogs.bed` is the spot, four to a kennel. `/me/dogs/beds` and `beds` stay
  for older pages (BE-7).
- Changes 084 to 086 shipped together: back and forward through the stages you've reached (STAGE-7,
  STAGE-8, ACT-11, ACT-12), the chance in the action button and XP on the skill line (ACT-2, SKILL-8), and
  tabs on a guild's page (GUILDUI-8). No migration. A guild leaderboard was postponed (design/guilds.md).
- Changes 087 to 089 shipped together: signed-out requests share 20 a minute per address, a passkey's
  farmers share 120 (BE-15); a Miscellaneous launcher section with Dice, the Life Counter and Admin
  (MISC, SHELL-14); Solitaire at The Lucky Peach (CASINO-9 to CASINO-14; migration 0027, a new table
  only). The moves stay on the phone and the server believes a win (CASINO-13, the user's choice). The
  user kept the solitaire icon's dark background. Lola has no solitaire lines yet.
- Changes 090 and 091 shipped together: solitaire's cards drag, the last three drawn stay fanned out, its
  top row runs piles, drawn cards, deck, and it has the user's card back (CASINO-10, CASINO-11,
  CASINO-15; Blackjack still has the plain back); Hay There at The Lucky Peach (HAY; migration 0028, a
  new table only). Hay There's speeds and gaps are Claude's picks, to tune once the user has played.
- Change 092 shipped: solitaire only deals games the phone has found a way to win (CASINO-16), with the
  flapping hen when a deal is slow (CASINO-17). No API or migration change.
- Change 093 shipped with it: Hay There is harder from the start (the user asked after playing): faster, tighter
  gaps, towers closer together. Still Claude's picks; ask how it feels.
- Change 094 shipped: Hay There is a lot harder. The user wants to tweak it more later: everything is in
  [issue 002](issues/002-hay-there-difficulty.md).
- Change 095 shipped: the workbench (CRAFT, CRAFTUI; migration 0029, a new table only) and Timber Woods
  merged into Walter Wall at Nailed It (TOWN-2). `/me/timber` stays for older pages (BE-7). Timber's
  hearts are ignored, not deleted. More recipes come later, when the user is ready.
- Changes 096 and 097 shipped together: resource dice, so later stages find more (GATHER-5, GATHER-10); raw ores and
  uncut gems from the mine, and nobody buys cut jewels for now (GATHER-11); the action stage in the banner's place and
  the chance card (ACT-1, ACT-13, ACT-14); money is Peachies (ITEM-6). No migration. The seasonal fish's price (50)
  and June's 20% are Claude's picks. Diamonds open at 3-5, which is a long climb: ask how it feels.
- Changes 098 to 100 shipped together: recipes are equations in a list, with a pop-up that asks first (CRAFTUI-2,
  CRAFTUI-3); the kitchen, Scrambled Eggs, and eating from the Bag or as a turn in battle (COOK, COMBAT-7,
  BAG-8); smelters, ingots, and Iron and Gold tools at the workbench (SMELT, SMELTUI, CRAFT-3). Migration 0030: two
  new tables and an empty column. The user approved every number.
- Change 101 shipped: coffee. Coffee Beans grow in every season but Winter, so planting asks which seed (FARM-1,
  FARM-5, FARMUI-13, FARMUI-14); Coffee and Cooked Fish in the kitchen (COOK-2, COOK-5, COOK-7); 2 Oak Wood smelt into
  a Coal (SMELT-3). No migration. Coffee Beans selling for 40 is Claude's pick. The user has coffee tweaks to come.
- Change 102 shipped: every skill starts at 60% instead of 50% at level 1 (SKILL-4, `balance.skills.baseChance`): gathering, abundant
  harvests, milk, eggs, dog finds and running away. No migration. Ask how it feels.
- Change 103 shipped: creameries (CREAM, CREAMUI; migration 0031, a new table only), sharing the smelters' code
  (`routes/overnight.ts`, `MachinesScreen.tsx`). Thistle grows in every season but Winter; Milk can be drunk. The user kept the thistle pictures as they
  came, soil included.
- Change 104 shipped: the launcher's Your farm shows only the buildings a player has (SHELL-17). No API or migration change. The News Board's December 23 update covers changes 084 to 104 (NEWS-9).
- Change 105 shipped: the installed app fills the whole screen (FE-21, confirmed on the phone), and the footer is cream to the bottom
  (SHELL-13). Solved: [issue 001](issues/001-ios-bottom-gap.md). No API or migration change.
- Change 106 shipped: bulk buttons start on one tap (FARMUI-5); a stage takes 1 point off instead of 2 (STAGE-6); Gold Ore
  opens at 2-5; foraging finds Honey from 2-1 (GATHER-5), so Yogurt can be made; food gives about twice the energy, with
  Cheese below Coffee (COOK-4). No migration. The user has more items coming for foraging's 1-5, 2-5 and 3-5, fishing's
  gaps and World 4.
- Change 107 shipped: the page the game opens on is Todos (TODO, SHELL-15), and the launcher starts with You; Settings and
  Share are in Miscellaneous (SHELL-14). The user's Todos picture and the four You banners are in. No API or migration change.
- Change 108 shipped: the launcher is the Farm menu, a sheet with Recent and a search (SHELL-14, SHELL-18, SHELL-19), and the
  footer is a rounded bar with the user's four-tile button (SHELL-4). From the user's mockup. No API or migration change.
- Change 109 shipped: a page's picture fills the top of the screen, behind the clock (SHELL-16), a small title shows after
  scrolling (SHELL-20), and pages run on behind the footer bar (SHELL-13). The button's picture is 10% smaller. No API or migration change.
- Changes 110 to 115 shipped together: nothing withers, only planting depends on the season (FARM-9); Town tiles show
  what each place is (TOWN-1); Auto beside the action button (ACT-15); waking up on the Sleep page, which leads to Todos
  (SLEEPUI-6), with a lost battle and "out of energy" leading to Sleep; the Farm menu is The Crossroads (SHELL-14); the
  Updater (MISC-5 to MISC-8) in place of the update banner (FE-14) and the Info page. No API or migration change.
- Changes 116 and 117 shipped together: the pole, pickaxe and axe cost 8 to 4 energy a go and every find is 1 of its item
  (GATHER-8, GATHER-9; tool uses unchanged, the user's choice after comparing); solitaire has a Hint (CASINO-19) and finishes by
  itself once every card is face up (CASINO-18). No API or migration change. Better tools now find more rare things a day: ask how it feels.
- Changes 118 to 120 shipped together: "Out of energy", one pop-up for every button that costs energy (DS-20,
  `src/energy.ts`); stages are one count that never resets (STAGE-1, STAGE-4, STAGE-9), one place each all year (GATHER-1),
  the user's eleven mining finds (GATHER-5), no seasonal finds (GATHER-12), no monsters (COMBAT-1) and no blessings from June
  to October (TIME-8); ten tool materials (SKILL-10), shops with only Wooden and Iron tools (TOWN-7), five new ores and
  ingots, and Sand with no use yet. No migration. The user's 41 pictures are in. The user approved every number.
- Changes 121 to 124 shipped the same day: pop-ups never leave the screen, and long lists scroll inside them (DS-21); a job gives a
  quarter heart and a shop's price plus 10% (NEWS-5, NEWS-6; jobs already on a board keep the pay they showed); Lazy Lure Pond,
  Pebblepick Tunnel and Acornwhistle Woods, with the user's season-less art (GATHER-1; the twelve seasonal places' pictures are
  kept but not shown); delving at Mosslantern Depths (DELVE, DELVEUI; migration 0032, a new table and an empty column), each
  Attack costs energy (COMBAT-12), Run is free and always works (COMBAT-6), and Combat levels do nothing for now (SKILL-15).
  The user approved every number. How to ask an image generator for art that fits is in `docs/ux/art.md`.
- Changes 125 to 127 shipped together: every tool but a Sword adds 5 more points, a Wooden one too (SKILL-10), and stages get
  harder every second one (STAGE-6); the battle page has the dungeon's banner, you and the enemy face to face, the whole fight in a box,
  and Auto (BATTLEUI-1, BATTLEUI-2, BATTLEUI-7); Handle all on Todos (TODO-8). No API or migration change. The leftover magenta
  under Rattlebones' and Sasquatch's feet is gone. The user chose both changes to the chance, knowing a Gold Pickaxe now
  finds something 56% of the time at stage 81 with Mining level 12.
- Changes 128 to 131 shipped together: banners with a farmer for the four activities, the tool swinging in the button and one message a go in
  place of the toast (ACT-1, ACT-4); combat with dice (COMBAT-13 to COMBAT-18: initiative, a roll to hit, damage less armor, monster moves) and
  armor (CRAFT-3); leaving a battle is running away (COMBAT-6); 1 energy to plant, start a delve and deliver a job, for now; Delve and a free Sword on
  Todos. A Sword's attack bonus is 5 a tier since change 132. The user also lowered every tool's bonus by 5 and the starting chance to 55%, and took the percentages off Profile. No migration. By simulation (40,000 fights each)
  a Wooden Sword and armor win 93% at level 01, 38% at 05 and 3% at 10; Copper 82% at 10; Gold 49% at 30; Necronium 99% at 60 and 69% at 75.
- Changes 133 to 135 shipped together: Delving says stages, and monsters show no level (DELVE-2); the closed launcher button shows where you are, with an arrow
  up (SHELL-4); stages take 2 points off every 3 (STAGE-6). Fishing's and foraging's later stages still bring nothing new: Claude suggested new finds.
- Changes 136 and 137 shipped together: each find's die has two more sides than the one before, in the mine and the woods (GATHER-5); eight
  bosses in the mine, on stages 10 to 80, that have to be beaten to go on (BOSS, STAGE-10, ACT-16; migration 0033, a new table that
  counts bosses already passed as cleared). The user's 40 pictures are in. Their stats are Claude's picks for the user's 6 wins in 10;
  fights costing what a delve does is Claude's pick too.
- Change 138 shipped: a boss's stage in the mine is only the fight, with nothing to mine, and the boss is there as soon as the stage before is
  cleared (BOSS-2, STAGE-10, ACT-16). The climb is 80 finds shorter for it. No migration.
- Change 139 shipped: an aquarium from Walter for 20 Oak Wood, 20 Glass and 500 Peachies, with up to 10 fish swimming in it (AQUA, AQUAUI;
  migration 0034, two new tables only), and Glass from Sand and Coal (SMELT-3). Decoration only for now. A new fish goes in `FISH`
  (`shared/fish.ts`), with a side view facing right. The user has lots of fish coming, and probably more tanks later. Their 2 pictures are in.
- Change 140 shipped: the Aquarium page has the user's banner (AQUAUI-1). No API or migration change.
- Change 141 shipped: Diamonds are cut at the workbench for energy (CRAFT-7), and make Diamond tools and armor (CRAFT-3). No migration. The
  user chose it over needing Seymour's Diamond Monocle. The user's picture is in. Shelf Help's one-item recipes read right.
- Change 142 shipped: the Aquarium page follows the user's mockup: a curved page top with a badge (SHELL-21), a progress bar, pill
  buttons, a painted tank with rising bubbles, and full screen (AQUAUI-2, AQUAUI-8, AQUAUI-9). No API or migration change.
- Change 143 shipped: the Aquarium page never scrolls, and its tank fills the room above the bar (SHELL-22); the badge is gone from its curved top (SHELL-21). No API or migration change. The user
  saw the blurred band behind the clock (SHELL-16) as in the way, then said to ignore it for now: Claude suggested plain terracotta.
- Change 144 shipped: each level gives 2 max health instead of 1 (PLAYER-13; migration 0035 gives it for past levels too), and the bosses
  are stronger, for 6 wins in 10 at a likely level and gear (BOSS-5). Bosses already beaten stay beaten. Delving's monsters didn't change, so
  they're easier now. Talked about, not decided: losing takes all your energy (COMBAT-10), which Claude suggested softening first.
- Changes 145 and 146 shipped together: the aquarium costs 5 Oak Wood, 5 Glass and 500 Peachies (AQUA-1), with nothing back for those built
  before (the user's choice); and a bonfire from Walter for 25 Oak Wood and 25 Peachies, only to watch, with full screen (FIRE, FIREUI;
  migration 0036, a new table only). The user's 5 pictures are in. How it moves and glows is Claude's pick.
- Change 147 shipped: fishing is opening packs (FISH, FISHUI; migration 0037, a new table only, which counts catches for a later collection
  page). No stages, one fish a catch, six rarities with fixed odds, and a glowing card to turn over; Auto waits on Epic and up. The user chose
  every number; the fish names and rarity colors are Claude's. The user's 11 pictures are in. No more Trout jobs or Trout weeks (NEWS-2, COMM-1), and
  Cooked Fish takes any Common fish (COOK-2). Fishing stages already climbed just went.
- Change 148 shipped: one inventory for the Bag, the guild chest, a member's Bag, Admin and every pop-up that picks an item (INV), from the
  user's pack and mockup: 5 across, chips with pictures, search, sort, a list, a panel above the bar and a card with everything about an
  item. Using a tool from the Bag (BAG-4) and throwing away what nobody buys (ITEM-7, BAG-9). No migration. The user said no to a size limit, stars, a
  new-item dot, total worth and changing the shops' Sell tabs. The sort and view kept for all places at once is Claude's pick.
- Change 149 shipped: a tap on an item opens one card with tabs (About, Yours, Compare, Used in; INV-14) in place of the panel, selling is
  in the Bag at the shop's price (BAG-10), the Bag has a Sell filter by shopkeeper (INV-15), and a shop's Sell is a button to the Bag
  with only what it buys (BAG-11). No migration. The user said: same price, one item at a time, the catchphrase in the toast, no asking first.
- Change 150 shipped: the screen stays awake while the game is on it (MISC-9), with a switch in Settings (MISC-10). Phone only, no server change.
- Change 151 shipped: Sounds and Music switches in Settings, both off (MISC-12 to MISC-16). The user picked the tune and approved the four sounds; Claude made
  them all with `scripts/make-sounds.py`. The volumes are Claude's picks.
- Change 152 shipped: a Beta features switch in Settings, off for everyone (MISC-17). It hides Delving for now (MISC-18, `src/beta.ts`); the user will say when
  it's finished. Phone only, no server change.
- Change 153 shipped: Dice has the user's pictures and parchment, a tumble, a sound and the last five rolls (MISC-2, MISC-13, MISC-19 to MISC-22). The rolls are as
  before: on the phone, fair, repeats and all. The user picked the sound. The tumble is Claude's pick. Phone only, no server change. The user
  wants every page's banner and name to stay alike, so their mockup's wood page and hanging sign weren't built.
- Changes 154 and 155 shipped together: Solitaire left the casino for its own tile (SOLI): no energy, no Peachies, no server, no banner, and the
  user's painted table, buttons and icon; and offline mode (OFF): Solitaire, Dice, the Life Counter and Shelf Help with no connection, and a
  switch in Settings. No migration. Next, after a while: remove solitaire's old endpoints and table (`docs/tech/backend.md`, Gotchas).
- Change 156 shipped: the Life Counter has −20, −10, +10 and +20, and full-screen tables for two or four players (MISC-3, MISC-23 to MISC-28), from the user's
  screenshots. The user chose asking the starting life (10, 20, 30 or 40; 20 for two and 40 for four already chosen) and Exit with Reset in the middle;
  the panel colors are Claude's pick. Phone only, no server change.
- Change 159 shipped: the d2 says "Heads (1)" or "Tails (2)" (MISC-31). Phone only, no server change.
- Change 157 shipped: a Reduce motion switch in Settings, on and grayed out while the phone's own is on (MISC-29, MISC-30, `src/motion.ts`). The user kept that it
  also makes goes and the night faster. Phone only, no server change.
- Change 158 shipped: every Solitaire win pays 5 Peachies, with a connection only (SOLI-17 to SOLI-19; migration 0038, a new table only). The user chose no
  limit and no pay for offline wins, knowing the server believes the phone. A daily cap was offered.
- Change 160 shipped: Solitaire and Blackjack have the user's farm cards (CARDS, `docs/ux/cards.md`): always 5 by 7, so never squeezed on an iPhone 16e, with
  dogs for hearts, hens for diamonds, pigs for clubs and cows for spades. Solitaire's felt has no frame (SOLI-3), a tap counts while a wrong drop slides back
  (SOLI-20), and a fishing catch has the cards' peach back (FISHUI-2). The user's 21 pictures are in. No API or migration change. The dogs' clothes are navy
  and the cows' red, from before the user swapped them; new art for those six was offered, and for the New game, Solitaire and Blackjack icons.
- Changes 161 to 163 shipped together, from the user's list: a fish card turns itself over, any rarity, Auto or not (FISHUI-3, FISHUI-4); fish are Common
  50.26%, Uncommon 35% and Rare 13%, the top three as before (FISH-3); one energy table for all six tools, 6 down to 2, dogs included (SKILL-16), and Todos
  says Sleep below 6. Crops sell for 80 (Claude's suggestion, the user's yes), so Cheese is 115: Claude kept the rule that it pays 15 more than what goes in,
  and told the user after. Bosses didn't change: 57 to 61 wins in 100 by simulation. Auto's arrows point the way they turn. No API or migration change.
  Talked about and dropped: a Necronium pole as the only one at 100%.
- Change 164 shipped: 105 fish in five sets of 21, Core all year and one for each season (FISH-6, FISH-9, FISHUI-9). The user's 89 new pictures are in
  (`import-fish.py`); the names are Claude's. The four old seasonal fish are Rares at 40, Aurora Ray is Winter's Mythic. The rarity odds didn't change. No API
  or migration change.
- Change 165 shipped: on an iPad or a computer a farm in the game's season fills the space beside the game (SHELL-23 to SHELL-25), and the night stays inside
  the game's strip (SLEEPUI-5). The user's 4 pictures are in, and they chose one a season and a full-height strip. The dimming and the 700 by 601 points are
  Claude's picks. Phones neither show nor download it. No API or migration change.
- Change 166 shipped: Shelf Help is a wiki (LIB, LIBUI) in place of its books: a page for every item, person, place and monster, 36 How to play pages, a
  search, and links. The first library icons are on Fishing, Mining and Foraging, in place of the chance card (ACT-13, ACT-14, the user's choice, knowing
  the player's own sum then shows nowhere). The user's 8 pictures are in. The guides' words and
  groups are Claude's. No API or migration change.
- Change 168 shipped, before 167, at the user's request: what the library lacked. The chance per cast, tables for the chance to hit, who each boss is a fair
  fight for (the user said yes to telling players), Auto, when weeks and months turn, your farmers, and pages for the animals and for Todos,
  Profile, Relationships, Mailbox and Calendar. Only words and `balance.workedOut`, which changes nothing in the game. No API or migration change.
- Change 169 shipped: no profit math in the library (LIB-14: players do that on their own), and a Getting around group: The Crossroads, the Bag, the "all"
  buttons and Settings, with more on guilds, the Life Counter, what each boss is, and the crops' own lines. No API or migration change.
- Shipped with 169: the library icon looks like a button, with a frame and the word "Library" (LIBUI-9), after the user said it didn't look tappable.
- Change 170 shipped: a line about every item, animal and monster (LIB-15), and the last small rules the library lacked. No API or migration change.
- Change 171 shipped: every page has a Library button on the right of its name (LIBUI-7), Fishing, Mining and Foraging too. Barns, Coops and Kennels no
  longer say the player's Ranching chance (the user's choice, knowing it then shows nowhere). No API or migration change.
- Change 172 shipped: the Library button opens the boss's own page on its stage and in its fight, the News Board's on the News Board, and Relationships and the
  Updater open their part of a page. The user said item cards and the pages without a button don't need one. No API or migration change.
- Change 167 shipped, after 172: the Fishe-dex (FISH-10, FISH-11, DEX), under You. Any fish ever had fills it, and the first of one opens a pop-up and stops Auto. Migration 0039
  only adds rows: the fish already in Bags and aquariums. Claude's picks, for the user to check: the chips (DEX-4), the arrows in an entry (DEX-5), and no pop-up for an
  admin's gift (DEX-7).
- Change 174 shipped: Reduce motion is only the game's switch; the phone's own setting is ignored (MISC-29; MISC-30 retired), the user's choice. A player who relied on
  the phone's setting sees everything move until they switch ours on. No API or migration change.
- Change 175 shipped: tools and armor with the same uses left go in and out of the guild chest many at a time, the one in use last (GUILD-9, GUILDUI-7).
  `POST /me/guilds/chest` takes `usesLeft`; `toolId` stays for older pages (BE-7). No migration.
- Change 173 shipped: every energy number is ten times what it was, except watering, harvesting and planting, and Watering cans last ten times as long
  (SKILL-16, SKILL-11, FARM-11, SHELL-4). Farmers are converted on their first visit (PLAYER-17, `routes/convert.ts`; migration 0040 adds a column and does the
  cans in guild chests). The user chose it over charging per plot, knowing a Coffee costs about 52 energy to grow and brew and gives 500. Below 60 energy Todos
  still shows only Sleep, though 60 now waters 10 crops or more: Claude told the user. Later: remove `convert.ts` once everyone is converted (`docs/tech/backend.md`, Gotchas).
- Changes 176 to 180 shipped together, from the user's list. 176: the bottom bar has four equal spots, thin bars in place of the maximums, Peachies over "Lv N"
  and the date over the year (SHELL-4). 177: the Fishe-dex's banner is in, and its numbers go set by set, Common to Mythic (FISH-11). 178: a Fishing pole adds 3 points
  a tier, not 5 (SKILL-10), and Gill pays double, Claude's suggestion after pushing back on weaker poles. 179: planting and harvesting need the Watering can, cost
  what watering does and wear it (FARM-5, FARM-8, FARM-11). 180: finds roll a d100 each, with new chances (GATHER-5), and Rocky pays half from Uncut Diamond on, so a hit at stage 81
  earns about 50 Peachies (41 before). An Uncut Diamond now pays the same as Gold Ore (25): Claude told the user. The user said no to new finds in the woods for now. No migration.
- Change 181 shipped: the wizard, Brewce Charmwell at Brewitched (TOWN-1), alchemy stands and Health Potions (ALCH), the magic table with Firebolt Scrolls and
  enchanting (MAGIC), and Glass Bottles and Paper at the workbench (CRAFT-8). Migration 0041: two new tables and an empty column on `tools` and `guild_chest_tools`. The user's 15
  pictures and Brewce's words are in. The user knows a Firebolt is no better than the free Wooden Sword until something is weak to fire, and that no rune can be
  found yet: an admin adds one to test. Claude's picks, approved: the energies, 37 for the enchanted axe, one enchantment a tool. For the user to check: his place in
  the town's order (after Nailed It), a Magic chip in the Bag, and the five library lines (LIB-15).
- Change 188 shipped: the avatar (AVATAR), a second tab on Profile: a farmer whose skin, hair and eyes the player colors. Migration 0045 adds three empty columns. The user
  wants it to grow: tools, hats, armor, walking, battles (`docs/ux/avatar.md`, Ideas). They chose the angle (partway, facing right) and to keep it sharp; the colors
  are Claude's picks, approved.
- Change 189 shipped, in beta: the farmer on the bar (AVATAR-13 to AVATAR-17), using every tool, with a hop for a find and a slump for nothing. No new art, API or
  migration. The user chose that it always stays and covers what's there, and that a tap makes it hop, knowing it blocks what's behind it. The moves are Claude's picks.
- Change 190 shipped: the avatar's outfit (AVATAR-19, AVATAR-20), rebuilt so new things are easy to add: the Straw hat and the Jack-o'-lantern mask, and Show armor. For
  everyone, on the Avatar tab, free; the farmer on the bar stays in beta, with a lower, longer slump, a clearer blink and the arm going up behind. Migration 0046 adds one
  empty column; 0045's three stay and are still written. The user's pictures are in.
- Change 191 shipped, all in beta (AVATAR-1), the user's five requests in one: the Avatar tab hides with the switch; a wardrobe (AVATAR-21); the avatar in fights, with a
  flinch (AVATAR-22); action stages on Fishing, Mining and Foraging (AVATAR-23); and all 11 townspeople as avatars in their shops' banners (AVATAR-24). The farmer on the bottom bar (change 189) is gone, the user's choice. The user's art is
  in. No API route or migration: the outfit's JSON has more in it. Claude's picks: names, colors, where they stand, the line and the chips, and Daisy's hat, which is
  Petunia's hat's art with a rose ribbon. The user said they have one more request after this one. Not deleted, and no longer used in beta: `public/activity/*-stage.png`.
- Change 192 shipped: avatars are out of beta and are everyone's picture (AVATAR-29); clothes are 49 items, one color each, in the Bag and on a Wardrobe tab
  (AVATAR-26 to AVATAR-28); the body is free to change, and made at setup (PLAYER-2). Everyone starts with one outfit, the user's choice, knowing farmers look
  alike until there's a way to get clothes: **suggest that next**. The Flower and Sun hats are gone; Petunia and Daisy wear the Straw Hat. Migration 0047 adds a
  column; the starter clothes come the first time a farmer plays. The overalls have their buttons back. Claude's picks: the Plain Shirt white, Jeans denim and
  Sneakers red, two scarves, the last worn piece stays, and 49 library lines.
- Change 193 shipped: Taylor Hemmings sells clothes at Seams Right (TOWN-8, TOWN-9), 42 pieces in the Core set at 250 each, and any piece can be any color
  (AVATAR-30). Ten look-alikes are gone and the townspeople who wore them wear the twin. No migration; a new route, `/me/taylor`. Claude's picks: each piece
  remembers its color, a piece given away is back in its own, Taylor buys nothing, 3 library lines, and Taylor's colors. The old profile pictures and three action
  banners are deleted. The Jack-o'-lantern waits for a Fall set, **a natural next step**; the user hasn't asked for it yet.
  **On the phone:** Seams Right, the Wardrobe with a recolored hat and shirt, and Rocky's and Paige's shops.
- Change 194 shipped, in beta: mini games (MINI) on Fishing, Mining and Foraging, in place of the button and Auto: Tug of War, Dig Site and Chop Chop. Migration
  0048, a new table only. The user chose: 5 goes a round, the button's odds, keep only what's earned, a failed go or leaving costs what a miss does, easygoing for
  everyone, full screen, and never naming a fish that got away. They left the three games to Claude. Claude's picks: every number but the 5. The user's 12 pictures are in.
- The user asked about storage (2026-12-24): iOS 17 and later gives a Home Screen app about 60% of the disk; everything in `public/` is about 20 MB, the avatars' 5 of them read only when worn.
- The repo is MIT licensed, code and art, under "BrandonDevMn" (the user's choice, 2026-12-22). Everything added must be
  the user's to share: no look-alikes of known characters, and no fonts, sounds or code with other terms.
- The user chose to leave "Send all · 1 dogs" as it is (2026-12-22).
- Change 195 shipped: rooms at The Lucky Peach and Golf, the first live game between players' phones (ROOM, GOLF; migration 0049, one new table). Free and
  for nothing. Villagers fill seats, and a room without friends never calls the server. The user's 26 pictures are in. Claude's picks to revisit: the
  course layouts, the speeds and friction, which villager plays how well, and the times in `balance.rooms`.
- Changes 196 to 198 shipped together: chess (CHESS), carrom (CARROM) and poker (POKER) in rooms, from the user's three recordings, with people who watch when a
  game seats fewer (ROOM-24, ROOM-25) and cards each phone is only told its own of (ROOM-26). No API change or migration. The user's 36 pictures are in. The user
  chose the rules one by one, all villagers easy, and approved the rest as drafted. Claude's picks to revisit: carrom's speed, friction and pockets, how
  the villagers play, and poker's blinds, for about 15 minutes a game (POKER-4's why has the simulated times).
- Changes 199 to 203 shipped together, from the user's list (2026-12-28). 199: classic carrom from their rules file: a color each, the queen to cover, one board. What the file left open
  is Claude's reading, approved (CARROM-2, CARROM-18, CARROM-20). By simulation a game against a villager takes about 5 minutes, at most 12. 200: 16 golf holes, one of four each season at random, none
  finished with a straight shot (GOLF-21), and colored edges (GOLF-22). The 12 new layouts, Winter's fix and the shades are Claude's picks. 201: a Rules button on every game (LIBUI-11), in the Library
  button's place on game pages. 202: the mini games left beta for Lola's Games tab: free, for one, a score and a best on the phone; their server code is deleted, the user's yes, and `mini_rounds` waits to be
  dropped (`docs/tech/backend.md`, Gotchas). The scores are Claude's picks. The user's 3 icons are in. 203: poker names your hand (POKER-11). No migration.
- Change 204 shipped: Peachy Cart (CART), a race for 2 to 8 in rooms, the first game where everyone plays at once (ROOM-28, ROOM-29), on the Peachy Boy (PBOY), which later
  games can use. The user's 13 pictures are in. No API change or migration. Claude's picks to revisit: the track's shape, all of `balance.cart` but the laps, and the random grid.
  In simulated races Lola wins about half against seven others.
- Change 205 shipped: Peachy Dash (DASH), a side-scrolling race for 2 to 8 in rooms, on the Peachy Boy, with one level. The user chose the checkpoints, the length, the
  fruits with legs, the pound, no pickups, the dangers, the setting and the 30 seconds, one by one. Their 21 pictures are in. No API change or migration. Claude's picks to
  revisit: the level's layout, all of `balance.dash` but `finishSeconds`, and that beetles and crows can be squashed by any landing.
- Change 206 shipped: Mexican Train (TRAIN), dominoes for 2 to 8 in rooms, one round a game, from the user's rules file. Their 15 pictures are in. No API change or
  migration. Claude's picks, approved by the user: 30 seconds a turn, having to play when one fits, a double nobody can cover, leaving, and the screen.
- Change 207 shipped: two layouts on any screen, vertical and horizontal, with Auto, Vertical and Horizontal in Settings (LAYOUT). The user's goals: vertical comes first,
  horizontal is nice to have, and **neither should take our effort again**: design pages in the vertical one only. Upright iPhones look as before (compared pixel by
  pixel on 34 pages). The rotate prompt is gone. The user chose a scene on the left over two others, growing over more room, and the season farms around it. Claude's picks: the two sizes, `BANNER_FOCUS`, the
  setting's words, and full-screen games staying vertical. No API change or migration.
- Changes 208 to 211 shipped together, from the user's list of 16 (2026-12-28). 208: everything starts at 40%, not 55% (SKILL-4), a hit in the mine or the woods brings one thing from a pool whose older ores fade
  (GATHER-5), buttons say a chance in words with a circle (ACT-17), and a list of every stage reached (ACT-18). The user chose slower loot, knowing a level 10 miner at stage 81 gets about a quarter of what they did. The pool's
  shares are Claude's picks, approved. "Neutral" may get another word. 209: Trusty tools never wear out (SKILL-20), Wooden Armor is gone, Iron Armor at Marnie's. Migration 0050 changes data only. 210: nearly everything
  sells for half of its materials (TOWN-10, TOWN-11), to Taylor and Brewce too, who **have no words for buying yet**; Peachies in the Bag; rarity dots on fish; Medals can't be given away (GUILD-11).
  That a tool's sale asks first (BAG-12) is Claude's pick, as are Sand 2, Honey 10 and runes 50, 100 and 200. 211: bigger fish that can be tapped (AQUAUI-10), the Bag's view for Add fish, and a guildmate's page
  in two tabs with their aquarium (GUILDUI-6, GUILDUI-10).
- Change 212 shipped: Garden Snakes (SNAKE), an endless game for up to 8 in rooms that friends drop into, from the user's recording and 15 pictures. New for later games too: a game that takes the whole screen in either layout
  (LAYOUT-10), a stick and a button that appear under one's thumbs (THUMB), and dropping into a game under way (ROOM-30 to ROOM-32). The user chose the host's phone to judge every crash, over Claude's advice. All numbers in
  `balance.snakes` but `goneSeconds` and `hostSeconds` are Claude's picks. No API change or migration.
- Change 213 shipped: one rule of tickets for every find of the mine and the woods (GATHER-5), so Coal no longer holds and Honey fades; six new finds in the woods; any wood sawn into Wood Planks,
  which everything but the workbench takes (CRAFT-9, CRAFT-10); all 24 runes can be made (MAGIC-11); Fortune is gone. Migration 0051 changes data only. The user's 7 pictures are in. Claude's picks: the six
  finds' prices (as the ore that opens on the same stage), planks at 2, mixing the fish of a Water rune. Runes sell for 70 to 625 now (TOWN-10). Not in Updates yet (NEWS-9).

## Waiting on the user

- **From change 213**, on the phone: sawing planks from the workbench; the Runes on the Magic Table, a Water rune with several kinds of fish; Mining's list of stages. Ask how fast Coal and a new ore
  come: the first ten stages of an ore bring about 9 of it where they brought 17, and the ten after about 32 to 48 where they brought 20. Coal comes to about 70 on the whole way down.

- **From change 212**, on the phone: five minutes of Garden Snakes against 7 villagers, upright and sideways (SNAKE-22, THUMB-8), with a screenshot of each: is it smooth, is anything under the island, does holding near the edge ever
  go back a page? Is turning too slow or quick, and the field too empty or full? With a second phone: cut each other off a few times, does any crash feel unfair (SNAKE-12)? Drop out and back in, and lock the host's phone for ten seconds.

- **From changes 208 to 211**, on the phone: Mining's button and its list of stages at the furthest one; Attack in a fight; Rocky's Buy tab with and without the Trusty Pickaxe; the Bag with fish and Peachies, and a worn
  tool's card with Sell; a full tank (AQUAUI-7: do ten 96-point fish swim smoothly, is a moving one easy to tap?); a guildmate's Farmer and Farm tabs. Ask how the climb feels at 40%, and how fast Coal comes. Taylor's and
  Brewce's words for buying something.

- **From change 207**, on the phone: turn the iPhone sideways in the installed app (LAYOUT-9): does the game turn too, with nothing under the island? With a screenshot. If it
  doesn't turn, ask whether Horizontal in Settings works, and try removing the app and adding it again (the manifest asked for portrait only). On an iPad, if there is one: is the text sharp?

- **From change 206**, on the phone: a whole game of Mexican Train against 7 villagers (TRAIN-24: does everything fit, are the dots easy to tell apart, is a domino easy to
  tap?), with a screenshot of your turn and of the results. Is 30 seconds enough, and are the villagers' turns slow enough to follow?
- **From change 205**, on the phone: a race against 7 villagers (DASH-24: is it smooth, does the jump feel right?), with a screenshot. Are 30 seconds after the first finish
  enough when a mistake costs up to 15? With a second phone: do the ghosts glide?
- **From change 204**, on the phone: a race against 7 villagers (CART-19: is it smooth?), with a screenshot of the race and of the results; does holding A while sliding on the
  D-pad ever select, zoom or scroll (PBOY-7)? Is Lola too hard or too easy? With a second phone on the same Wi-Fi: a whole race, and one phone closed and opened again halfway.
- **From changes 199 to 203**, on the phone: a whole game of carrom, with a screenshot (is it clear which color is yours, and when to cover the queen?); a hole of golf in each season (do the colored edges read well, is
  any hole too hard or dull?); a round of each mini game (MINI-14: holding to reel never selects or zooms, quick chops all count; are the scores fun to beat?); poker with 8 seated, to see your hand's name and Rules fit.

- **From changes 196 to 198**, on the phone only: a whole game of chess and poker against a villager (CHESS-13, POKER-16), with a screenshot of each; poker
  with 8 seated, and how long it took. With a second phone: a game of poker, and one of
  chess with somebody watching.
- **From change 192**: screenshots of Profile's three tabs, the Bag's Clothes chip, "Who's playing?" and a guild's Members; a new farmer's setup. Does the starter
  outfit look right? Read the 49 lines (`src/wiki/lines.ts`, Clothes).
- **From change 191**: a fight, two or three shops, and a recording of Mining and of Fishing with Auto. Ask whether anyone in town looks unlike their portrait, and
  whether a tall hat in a fight is in the way.
- **From change 187** (migration 0044, a new table): the Math button (MATH), gifts by mail (GUILD-10), the Magic Table's one card (MAGICUI-2), +3% a tier for the Watering
  can and Milk pail (SKILL-10). Screenshots: Fishing's name with both buttons, Delving's Math pop-up scrolled to its end, the Magic Table card with both squares filled, and
  a gift in a guildmate's Mailbox. Nothing tells a player a gift came (COMM-8): offer something if they miss them.
- **From change 186**: plants sprout after 3 waterings, may give a fruit each day they're watered, and die with their season; crops sell for 15,
  Cheese for 55, Coffee gives 100 energy. Screenshots of Plots with sprouts, plants and one with its fruit, the planting pop-up with the days left, and
  the first morning of a season. Ask how farming earns now. Optional art: the Coffee and Thistle field pictures don't match the others.
- **From change 185**: a screenshot of a 4 player Life Counter table with a 6 and a 9 (MISC-32).
- **From change 184**: 27 runes (Wisdom, Fortune and four elements are new), Combat XP for a hit taken in armor, and XP ten times bigger with watering
  at a tenth. Screenshots of the Bag with the new glows (is Earth's sandy tan strong enough?), of a skill's XP bar, and of a fight with an element
  Sword. Next: monsters' elements and weaknesses, what the seasons do with them, and where runes come from. Also 18 new library lines (LIB-15).
- **From change 183**: runes in three kinds and tiers. Screenshots of the Magic Table with its nine rows, and of a tool with Luck (green) and one with
  Unbreaking (gold). Next: where runes come from ("nowhere yet"). Also the 8 new library lines (LIB-15).
- **From change 182**: a screenshot of the Bag with an enchanted Iron Axe and a plain one: two squares, the enchanted one glowing blue, its card "Iron Axe, Efficiency 1" with 37 energy (MAGICUI-5).
  Two squares was Claude's call: the user asked for the new name and numbers.
- **From change 181**: screenshots of Brewitched, of Alchemy with a stand empty, working and ready, of the Magic Table, of an enchanted Iron Axe on the foraging page, and of a Firebolt in a
  boss fight. Next for magic: where runes come from, and who is weak to fire.
- **From changes 176 to 180**: screenshots of the bottom bar, best on a two-digit Summer or Winter day, and of the Fishe-dex's top. Ask how farming feels at 18 energy a crop with a Wooden can
  (plant, one watering, harvest), how fishing pays, and whether ore comes fast enough.
- **Screenshots from change 167**: the Fishe-dex, an entry had and not had, and the first-of-a-fish pop-up filling with color (DEX-8).

- **From change 166**: screenshots of Shelf Help's front page, of an item's page and of Mining with its library icon. On the phone only (LIBUI-8): links in
  sentences are easy to tap, long pages scroll smoothly, and the search box stays in view with the keyboard up.
- **From change 165**: on the iPhone, one look that nothing changed, a night's sleep included; and an iPad, if there is one.
- **From change 164**: screenshots of a new fish on its card, of the line under the rarities, and of the aquarium with a few new fish.
- **From changes 161 to 163**: screenshots of a catch turned over, and of Todos. On the phone only: Auto's arrows turn the way they point, and cards turning
  over by themselves feels right (0.7 seconds face down, 3 seconds for Epic and up with Auto). Ask how watering at 6 to 2 a crop feels, and eggs, which sell for 10.
- **From change 160**, on the iPhone 16e: screenshots of Solitaire some moves in and of a catch face down. On the phone only: dragging the wider cards feels good
  (SOLI-16), a deck tap right after a quick flick of a card counts, and the catch turns over smoothly (FISHUI-8).
- **From change 158**: a screenshot of a Solitaire win with a connection, and one in Offline mode.
- **From change 173**: screenshots of Plots with Water all, and a used Watering can's card. Ask how farming and Coffee feel now.
- **From change 175**: a screenshot of a tool's card in the guild chest, with how many, and one with two different uses left.
- **From change 174**: with the iPhone's Reduce Motion on, the switch in Settings can be tapped, and pages slide while it's off.
- **From change 156**: screenshots of the Life Counter, and of both tables. On the phone only (MISC-28): two players tapping at once both count, a quick
  double tap doesn't zoom, and nothing sits under the clock.
- **From changes 154 and 155**: screenshots of a Solitaire game some moves in, and of the offline page. On the phone only: dragging cards still
  feels as good (SOLI-16); and with Airplane Mode on, the game closed and opened again, all four places open with their pictures (OFF-7).
- **From change 153**: screenshots of Dice after a d6 and after a d100. On the phone only: the tumble is smooth, and with Sounds on the
  rattle comes with the tap and is loud enough (MISC-22).
- **From change 151**, on the phone only (MISC-15): on silent there's no sound; a podcast keeps playing with Sounds and Music on; the tune loops with no gap and
  comes back after leaving the game; and whether the music and sounds are too loud or too quiet.
- **From change 150**, on the phone only (MISC-11): with the game open and left alone past the Auto-Lock time, the screen stays lit; the same after
  going to the Home Screen and back; with the switch off it locks as usual.
- **From changes 148 and 149**: screenshots of an item's card (a tool on Compare, and one on Used in), the Bag with Sell on, a shop with its
  Sell button, and the message after a sale. On the phone only: the search box and the number box stay in view with the keyboard up, on a
  page and in a pop-up (INV-13).
- **From change 147**: screenshots of a catch before and after the tap, and of Cooked Fish with two kinds of Common fish. On the phone only: the card pops up,
  glows and turns over smoothly (FISHUI-8). Ask how the odds feel: a new farmer averages an Epic every 12 days, a Legendary every 91 and a
  Mythic every 455.
- **From changes 145 and 146**: screenshots of the Bonfire page and of its full screen (does the fire sit on the logs, and is anything
  under the clock in the way?). On the phone only: it burns smoothly (FIREUI-6), and its speed feels right. Walter's words after building
  it; a plain fact stands in (`BONFIRE_BUILT`).
- **From change 144**: how do the bosses and Delving feel with more health?
- **From change 143**: does the Aquarium page stay still when dragged, and is the gap above the bar right?
- **From change 142**: a screenshot of full screen (is anything under the clock in the way?). If the look feels right:
  the curved top on every page with a banner, then pill buttons and progress bars, a few screens at a
  time. Unanswered: should the ⓘ button in the mockup come back, opening the page's book?
- **From change 141**: a screenshot of the workbench's Diamond section.
- **From change 139**: a screenshot of the aquarium with a few fish, and of Walter's Buy tab. On the phone only: ten fish swim smoothly
  (AQUAUI-7), and their speed feels right. Walter's words after building it; a plain fact stands in (`AQUARIUM_BUILT`).

- **From changes 136 to 138**: screenshots of the tunnel on stage 10 (go back to 10 if you're past it), a boss
  fight with the four buttons, and Sir Mortimer Gloom's or Count Snackula's name if you get that far. Ask how Hissy Fitz feels with Stone
  gear, and how the climb to Copper feels now that Coal and Copper are rarer.
- **From changes 133 to 135**: a screenshot of the closed button on a few pages, a town shop included.

- **From changes 128 to 131**: screenshots of Fishing after a find and after a miss, Mining with several finds, Delving, a battle some turns in (do the four
  buttons fit, with the chance on Attack?), and the workbench's armor. Ask how the energy for a fight feels (one hard fight can take most of a day), and
  finding things 10 points less often for a new farmer.
- **Can Claude delete the pictures nothing shows now?** `public/scenes/`, `public/activity/`.

- **From changes 125 to 127** (2026-12-23): screenshots of a battle some turns in (do the four buttons and "Rattlebones Lvl 10" fit?)
  and of Todos with Handle all. On the phone only: Auto's pace in a battle, and the turning arrows while Handle all works.
- **From changes 121 to 124** (2026-12-23): screenshots of the smelter pop-up scrolled to its end, a quarter heart, the pond, and a
  delving fight at level 05. Ask how the attacks' energy and the climb feel: by simulation a Wooden Sword is stopped at about 10
  and a Necronium one at about 50.
- **Ideas offered** (2026-12-23): an entry
  on the News Board's Updates for changes 105 to 131 (NEWS-9); deleting the seasonal places' unused pictures.
- **From changes 118 to 120** (2026-12-23): screenshots of the pop-up with food and without, the tunnel's chance card (eleven
  finds), the Workbench's list (48 recipes: is it too long to scroll?) and the smelter pop-up (eight recipes). Ask how 10 energy
  a go with Wooden tools and the climb to each new ore feel.
- **Later, the user's** (2026-12-23): minions and bosses for delving; the mine bosses' items as crafting materials; more to find in the woods, whose later stages only get harder for now; the 8 seasonal finds that aren't fish.
- **From changes 116 and 117** (2026-12-23): a screenshot of a solitaire Hint. On the phone only: the cards going up by themselves
  look smooth.
- **From changes 110 to 115** (2026-12-23): screenshots of the Town section (do two-line labels fit?), a pond with Auto
  on, the Sleep page after a night, and the Updater. On the phone only: Auto's pace feels right; the Updater finds the
  next release and starts the game again on it.
- **From change 104** (2026-12-22): a new farmer's launcher (five tiles under Your farm), and again after building something.
- **From change 109** (2026-12-23): the user's recording shows the clock, the scrolling, the small title and the menu working.
  Still to see: a pull down at a page's top (terracotta now, it was cream), and a toast on a page with a picture.
- **From change 108** (2026-12-23): screenshots of the Farm menu, top and bottom, and of the bar. On the phone only:
  dragging the menu down closes it smoothly; search with the keyboard up; the bar in a battle.
- **From change 107** (2026-12-23): screenshots of Todos in the morning, below 10 energy, and for a new farmer; the
  launcher's top and bottom; the new banners on Todos, Bag, Profile and Relationships.
- **From change 106** (2026-12-23): screenshots of a tunnel's and a woodland's chance card at 2-1 or later. How do 1 point a
  stage and one-tap buttons feel?
- **From change 105** (2026-12-23): dragging the footer or the top bar doesn't move the page, and typing a name
  still works.
- **From change 103** (2026-12-22): screenshots of the Creamery with one working and one ready, "What do you want to
  load?", a thistle growing and ripe, Milk and Cheese open in the Bag, and Daisy's Sell tab.

- **From change 101** (2026-12-22): screenshots of "What do you want to plant?" from one slot and from Plant all, a
  coffee plant growing and ripe, the smelter pop-up with three recipes, the Kitchen's list, and Coffee open in the Bag.

- **From changes 098 to 100** (2026-12-22): screenshots of the Workbench list (does every equation fit on one
  line?), the Kitchen, Smelters with one lit and one ready, the "What do you want to load?" pop-up, Scrambled
  Eggs open in the Bag, and the Item sheet in a battle.

- **From changes 096 and 097** (2026-12-22): screenshots of a pond, a tunnel and a woodland (is the character clear
  against the scene?), scrolled down to the chance card; the toast when a hit brings several things; a shop's Buy tab.
- **Can Claude delete the three old action backdrops** (`frontend/public/activity/*-stage.png`)? Nothing uses them now.
- **Walter's words** (from change 095): after buying wood or finds; with nothing to sell him; giving the
  free Axe; the workbench built. Plain facts stand in for them (`WALTER_WALL`, `WORKBENCH_BUILT` in
  `carpenter.ts`).
- **From change 095** (2026-12-22): screenshots of Nailed It's Buy and Sell tabs, the launcher's Your farm,
  the Workbench page and a recipe. On the phone only: the crafting scene is smooth.

- **From changes 090 and 091** (2026-12-22): on the phone only: dragging solitaire cards follows the finger and
  the page doesn't scroll with it (the user, after playing: "solitaire feels great now"); Hay There is smooth and flaps at once; how many bales five runs
  pass (issue 002). Screenshots of both mid-game.

- **From changes 087 to 089** (2026-12-22): screenshots of the launcher's bottom, Dice after a roll, the Life
  Counter, and a solitaire game some moves in. On the phone only: suits are plain symbols, not emoji;
  tapping overlapped cards is comfortable; the life total and an unfinished solitaire game are still
  there after closing the app.

- **From changes 084 to 086** (2026-12-22): screenshots of a pond at the furthest stage and at a cleared
  one, and a guild's three tabs.

- **From change 083** (2026-12-22): screenshots of Kennels (dogs together four to a card, one trough
  each) and Nailed It's Buy tab.

- **From changes 080 to 082** (2026-12-22): screenshots of a pond's "Currently using" card and its popup, Plots,
  a battle, a tool opened in the Bag, Profile and its two popups, and a new farmer's empty card. On the phone
  only: any pop-up covers the whole screen, top bar included; the keyboard doesn't hide the name popup's Save;
  use a tool up and pick the next one.

- **From change 195** (2026-12-26), on the phone only: a whole game of Golf against a villager (GOLF-20), with a screenshot of each hole; with a second phone on
  the same Wi-Fi: join by code, play, close one app and go back (ROOM-21); once with one phone on cellular, to see whether it connects (ROOM-16).

- **From changes 075 to 079** (2026-12-22): screenshots of Kennels, a pond with its stage, the Calendar and
  Settings. On the phone only: Share sends just the link; New farmer, then switching back; Log out,
  then Sign in with Face ID shows "Who's playing?".

- **Screenshots from change 074** (2026-12-22): both News Board tabs, right after finishing a job (the
  toasts), Relationships.
- **Screenshots from change 073** (2026-12-22): the launcher's Town section, Off the Hook on each tab,
  The Moo-tique's Buy tab, All Together Now, the News Board.
- **Screenshots from changes 068 to 072** (2026-12-21): Plots (one grid, no gaps), Barns, mining
  after a swing (the miner stays), Join the Club and a guild's page, copying a guild code (only the
  phone shows if it copies), Shelf Help and a book.
- **Screenshots from changes 066 and 067** (2026-12-21): the launcher's Town section (even rows,
  nothing cut off), Rock Bottom's Buy section, "Your tools" at the pond, The Lucky Peach.

- **Device checks** (the `(device)` rules): FE-5 (installed app, safe areas), SHELL-11 (nothing
  scrolls on the main screens), ACCOUNT-5 (reinstall
  and sign in again). Also never checked on the phone: Community Center and Mailbox, plots, barns
  and cows, coops and chickens, typed names, farm editing, admin, skills, levels, casino,
  Cavaliers. Ask for screenshots.
- **Screenshots from change 059** (2026-12-21): the cow confirm sheet, and the News Board's
  December blessing.
- **Screenshots from change 060** (2026-12-21): the footer with the longest values on one row; the
  launcher open, top and bottom; the Welcome arrow lining up with the button.
- **Screenshots from change 062** (2026-12-21): Fishing and one non-activity page at the top and
  after scrolling; confirm the title and banner scroll away while the footer stays visible.
- **Screenshots from change 063** (2026-12-21): all seven Your Farm pages; include a long Plots
  page and the enabled, disabled and confirmation states for each farm-wide action.
- **Screen recording for the no-pop-in fix** (2026-12-21): Farm, Plots, Barns, Mail and Sleep opened
  one after another, then a sleep and straight to Plots; no page may show another page's banner or
  a loading line.
- **Screen recording from change 064** (2026-12-21): Harvest all on 10 or more crops; it should take
  about a second and the button should say "Harvesting…".

## Next

1. Whatever the user asks; new work starts as a change file (CLAUDE.md, "Change workflow").
