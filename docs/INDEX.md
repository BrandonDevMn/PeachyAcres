# Docs index

Read this, then open only what the task needs. Every reference doc is listed here (a test fails
otherwise). The reference docs describe the game as it is now; numbers live in
`backend/src/shared/balance.ts`.

## Design: how the game works

| Doc | Prefix | What's in it |
| --- | ------ | ------------ |
| [design/player.md](design/player.md) | PLAYER | Character and farm setup, names, editing the farm, energy and health, character level |
| [design/time.md](design/time.md) | TIME | The calendar and seasons, sleep, monthly blessings and the News Board |
| [design/skills.md](design/skills.md) | SKILL | Six skills, XP per try, levels, success chances, where skills show |
| [design/gathering.md](design/gathering.md) | GATHER | Fishing, mining, foraging: the places, a go's checks and rolls, the tickets every find gets |
| [design/fishing.md](design/fishing.md) | FISH | The pond: six rarities and their odds, the fish, one a catch, no stages |
| [design/stages.md](design/stages.md) | STAGE | Stages for mining and foraging: catches, worlds, no going back |
| [design/mine-bosses.md](design/mine-bosses.md) | BOSS | The mine's eight bosses: their stages, items, strength, and how they block the way |
| [design/delving.md](design/delving.md) | DELVE | Mosslantern Depths: its levels, the monsters there and their health, starting a fight |
| [design/town.md](design/town.md) | TOWN | Peachyville's order, the shops (who buys and gives what), selling, buying, their words |
| [design/animals.md](design/animals.md) | ANIMAL | Barns and coops, buying cows and chickens, troughs, milking and eggs |
| [design/dogs.md](design/dogs.md) | DOG | Kennels, Cavaliers, daily adventures |
| [design/crafting.md](design/crafting.md) | CRAFT | The workbench Walter builds, the recipes, sawing planks, what a craft takes |
| [design/kitchen.md](design/kitchen.md) | COOK | The kitchen Walter builds, its recipes, eating and what food gives |
| [design/smelters.md](design/smelters.md) | SMELT | Smelters: their cost, the recipes (ingots, Glass from Sand, and Coal from planks), ready the next day |
| [design/creameries.md](design/creameries.md) | CREAM | Creameries: their cost, the recipes (Mayonnaise, Cheese, Yogurt), ready the next day |
| [design/alchemy.md](design/alchemy.md) | ALCH | Alchemy stands: their cost, the Health Potion, ready the next day |
| [design/magic.md](design/magic.md) | MAGIC | The magic table: spell scrolls, making runes and enchanting a tool |
| [design/aquarium.md](design/aquarium.md) | AQUA | The aquarium Walter builds: its cost, what goes in it, adding and taking out |
| [design/bonfire.md](design/bonfire.md) | FIRE | The bonfire Walter builds, only to look at: its cost |
| [design/mini-games.md](design/mini-games.md) | MINI | The casino's free games for one: a round, its score, the three games |
| [design/casino.md](design/casino.md) | CASINO | Lola's casino: cost and payout, Slots, Blackjack, what else is on her Games tab, the Rooms tab |
| [design/hay-there.md](design/hay-there.md) | HAY | Hay There at the casino: the flapping hen, how it gets harder, what a run costs and pays |
| [design/rooms.md](design/rooms.md) | ROOM | Rooms at the casino: live games between phones, who plays and who watches, villagers, codes, the host, coming back, adding a game |
| [design/golf.md](design/golf.md) | GOLF | Golf, a room's first game: shots, scores, four courses a season, what the colored edges mean, villagers' aim, its screen |
| [design/chess.md](design/chess.md) | CHESS | Chess in a room: a minute a move, how it ends, villagers, its screen |
| [design/peachy-cart.md](design/peachy-cart.md) | CART | Peachy Cart in a room: the race, driving, villagers, how it ends, how it's drawn |
| [design/peachy-dash.md](design/peachy-dash.md) | DASH | Peachy Dash in a room: the level, running and jumping, dangers, checkpoints, villagers, ghosts |
| [design/garden-snakes.md](design/garden-snakes.md) | SNAKE | Garden Snakes in a room: an endless field, eating and boosting, crashing, dropping in and out, a host who's gone, villagers, how phones agree |
| [design/carrom.md](design/carrom.md) | CARROM | Carrom in a room: teams and colors, covering the queen, fouls, how it's won, the shot, its screen |
| [design/poker.md](design/poker.md) | POKER | Texas Hold'em in a room: blinds, betting, side pots, what's hidden, villagers, its screen |
| [design/mexican-train.md](design/mexican-train.md) | TRAIN | Mexican Train dominoes in a room: trains, a turn, covering doubles, how it ends, what's hidden, villagers, its screen |
| [design/community.md](design/community.md) | COMM | Bonnie's weekly goal, giving, ranks and medals, the Mailbox |
| [design/news-board.md](design/news-board.md) | NEWS | The News Board: daily jobs, what they pay, hearts and Relationships, the Updates tab |
| [design/guilds.md](design/guilds.md) | GUILD | Starting, joining and leaving guilds, codes, the guild master, profiles, the shared chest |
| [design/library.md](design/library.md) | LIB | Shelf Help, the game's wiki: what every page says, where its numbers come from, page ids |
| [design/farming.md](design/farming.md) | FARM | Crops, plots and their prices, planting, watering, fruit, the season's end |
| [design/combat.md](design/combat.md) | COMBAT | Battles: when they start, enemies and drops, turns, winning and losing |
| [design/items.md](design/items.md) | ITEM | The item list, stacks, starting with nothing, item pictures and categories, throwing away |
| [design/account.md](design/account.md) | ACCOUNT | Signing in and out, several farmers on one passkey, profile, settings, deleting a farmer, sharing |
| [design/admin.md](design/admin.md) | ADMIN | Who is an admin, the player list and a player's tabs, Bag changes and their log |

## UX: how it looks and feels

| Doc | Prefix | What's in it |
| --- | ------ | ------------ |
| [ux/design-system.md](ux/design-system.md) | DS | Palette, type, pixel pictures, motion, sheets, toasts, rows, can't-act states, loading, accessibility |
| [ux/app-shell.md](ux/app-shell.md) | SHELL | Pages and parents, top bar, footer, the launcher, moving between pages |
| [ux/layouts.md](ux/layouts.md) | LAYOUT | The vertical and horizontal layouts on any screen, the Layout setting, and what a new page must (not) do for them |
| [ux/todos.md](ux/todos.md) | TODO | Todos, where the game opens: the rows, their order, what each button does |
| [ux/onboarding.md](ux/onboarding.md) | ONBOARD | The welcome, the setup steps |
| [ux/inventory.md](ux/inventory.md) | INV | The one inventory every place uses: chips, search, sort, the Sell filter, an item's card and its tabs, picking and how many |
| [ux/bag-and-you.md](ux/bag-and-you.md) | BAG | The Bag: eating, using, selling (and a shop's Sell page) and throwing away; Profile's card |
| [ux/action-screens.md](ux/action-screens.md) | ACT | The pond, tunnel and woodland screen: banner, button, finds, can't-act help |
| [ux/fishe-dex.md](ux/fishe-dex.md) | DEX | The Fishe-dex: every fish by number, dark shapes, entries, the first-of-a-fish pop-up |
| [ux/fishing.md](ux/fishing.md) | FISHUI | The Fishing page: a catch as a glowing card to turn over, the odds, Auto |
| [ux/delving.md](ux/delving.md) | DELVEUI | The Delving page: the dungeon, choosing a level, Delve |
| [ux/town-screens.md](ux/town-screens.md) | TOWNUI | A shop's card, Buy, its Sell button, choosing how many |
| [ux/farm.md](ux/farm.md) | FARMUI | The farm page, Plots, the field grid and slot sheets |
| [ux/animals.md](ux/animals.md) | ANIMALUI | Consolidated Barns and Coops pages, farm-wide and individual animal work |
| [ux/dogs.md](ux/dogs.md) | DOGUI | The Dogs farm page, adventures and Daisy link |
| [ux/workbench.md](ux/workbench.md) | CRAFTUI | The Workbench and Kitchen pages: recipes as equations, the pop-up, the crafting scene |
| [ux/smelters.md](ux/smelters.md) | SMELTUI | The Smelters page: a card for each, Take all, Load all and its pop-up |
| [ux/creameries.md](ux/creameries.md) | CREAMUI | The Creamery page: the Smelters page with its own words and pictures |
| [ux/alchemy.md](ux/alchemy.md) | ALCHUI | The Alchemy page: the Smelters page with its own words, and picking the fish |
| [ux/magic.md](ux/magic.md) | MAGICUI | The Magic Table page: scrolls, enchanting, and how an enchanted tool shows |
| [ux/aquarium.md](ux/aquarium.md) | AQUAUI | The Aquarium page: Add fish, Remove fish, and the tank they swim in |
| [ux/avatar.md](ux/avatar.md) | AVATAR | The avatar: the body, clothes as items and the wardrobe, portraits, showing armor, how it's drawn and moves, in fights, on the action stages, and the townspeople as avatars in their shops |
| [ux/bonfire.md](ux/bonfire.md) | FIREUI | The Bonfire page: the fire, how it moves, full screen |
| [ux/math.md](ux/math.md) | MATH | The Math button: the player's own numbers on each page that rolls, line by line |
| [ux/library.md](ux/library.md) | LIBUI | Shelf Help's front page, search, lists and pages, and the library icon used all over the game |
| [ux/calendar.md](ux/calendar.md) | CAL | The Calendar page: this season's days, first fruits, job deadlines, the season change |
| [ux/solitaire.md](ux/solitaire.md) | SOLI | Solitaire: the card game on the phone, its table, deals that can be won, hints |
| [ux/cards.md](ux/cards.md) | CARDS | The playing cards of Solitaire and Blackjack: suits and their animals, their shape, the paintings |
| [ux/offline.md](ux/offline.md) | OFF | What works with no connection, and the Offline mode switch |
| [ux/misc.md](ux/misc.md) | MISC | Dice and the Life Counter (on the phone only), the Updater, keeping the screen awake, sounds and music, and Beta features |
| [ux/mail.md](ux/mail.md) | MAILUI | The illustrated Mailbox page and individual letters |
| [ux/guilds.md](ux/guilds.md) | GUILDUI | Join the Club, a guild's page, a member's profile |
| [ux/battle.md](ux/battle.md) | BATTLEUI | The battle screen: layout, messages, buttons, the end card |
| [ux/sleep.md](ux/sleep.md) | SLEEPUI | The sleep page, the night, the morning |
| [ux/peachy-boy.md](ux/peachy-boy.md) | PBOY | The Peachy Boy: a handheld on the screen for games played with buttons, its menu, and how to put a game on it |
| [ux/thumbs.md](ux/thumbs.md) | THUMB | A stick and a button that appear under one's thumbs, for games that fill the whole screen |
| [ux/art.md](ux/art.md) | ART | Art folders, asking the user for art, importing a zip |

## Tech: how it's built

| Doc | Prefix | What's in it |
| --- | ------ | ------------ |
| [tech/deploy.md](tech/deploy.md) | DEPLOY | Live ids, releasing (the deploy applies migrations), checking the build, rollback |
| [tech/backend.md](tech/backend.md) | BE | API shape and compatibility, player isolation, rate limits, passkeys and sessions, backend gotchas |
| [tech/frontend.md](tech/frontend.md) | FE | Installed app and install gate, the page lock, service worker, apiFetch and the reload/slow-down screens, build stamps, test gotchas |
| [tech/codebase-map.md](tech/codebase-map.md) | – | Where code lives and the patterns to copy |

## Other

- [handoff.md](handoff.md): what's next, what's waiting on the user.
- `changes/`: proposals in flight. Template: [templates/change.md](templates/change.md).
- [issues/README.md](issues/README.md): open problems spanning sessions.
- `templates/`: design, UX and change templates.
- `art/`: the artist brief, sheets and reference pictures.
