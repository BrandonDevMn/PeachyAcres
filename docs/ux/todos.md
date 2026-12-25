# Todos

Rule prefix: `TODO` · Numbers: `balance.todos` · Code: `frontend/src/todos.ts` (which rows),
`components/TodosScreen.tsx` · The page's place in the game: [app-shell.md](app-shell.md) (SHELL-15)

Where the game opens: a list of what's worth doing now, most of it one tap each, so a player can clear a morning
without leaving the page, or with one tap on "Handle all".

- **TODO-1** Each row has a picture on the left, what there is to do and its count and cost in the middle, and one
  button on the right.
- **TODO-2** Below `balance.todos.sleepBelow` energy the only row is Sleep, and its button opens the Sleep page.
  *Why:* the user's choice (2026-12-23), knowing that some things cost less and that food could help.
- **TODO-3** Otherwise the rows with something to do show, in this order: fill troughs (barns, coops, kennels), milk the
  cows, gather eggs, harvest, take from smelters, take from creameries, take potions, send dogs, water, plant, load smelters, load
  creameries, brew potions, finish a job, then fish, mine, forage and delve, which always show (delve only with Beta features on, MISC-18).
  *Why troughs first:* tomorrow's milk and eggs are safe before energy runs low (the user's choice).
- **TODO-4** A button does its job there, on one tap, as the page's own bulk button would (FARMUI-5): as many as energy,
  Feed and the tool in use cover, with the count and cost in the row (“3 of 5 cows · 180 energy”) and what came of it in
  toasts. A done row goes. Animals and dogs that weren't fed are counted (“2 not fed”): they give nothing. What needs a
  choice (plant, load) or a place (jobs, fish, mine, forage, delve) opens its page. Buttons that do something wait until the
  farm has been read again (FARMUI-20), which happens each time the page opens.
- **TODO-5** When a row needs Feed or a Milk pail, it says so and its button opens Daisy's shop. With a Milk pail or
  Watering can owned but none in use (SKILL-13), it opens the page where one is picked.
- **TODO-6** A farmer without a Fishing pole, Pickaxe, Axe, Watering can or Sword sees a row for each at the top, leading to
  the shop that gives the free one. Each goes once they have it. With no Watering can, that row stands in for Harvest and Water.
- **TODO-7** Load rows show only when there's enough for a recipe; Plant only with seeds of the season and an empty
  slot; a job only when the player has all its items.
- **TODO-8** At the top, when at least one row can do its job there, "Handle all" with how many ("8 jobs"). One tap does every
  one-tap row (fill, milk, gather, harvest, take, send, water) in the rows' order, once each, as TODO-4 does it. What's left is
  worked out again after each, so it covers as much as energy, Feed and the tools allow, even below `balance.todos.sleepBelow`
  once it's going, and skips what it can't do. A refusal doesn't stop it; leaving the page does, after the job under way. While it
  works, the arrows of Auto turn (still with Reduce Motion), the button says "Working…" and the job it's on, and every other
  one-tap button waits. At the end, one toast shows everything it brought back, one says what it did ("Filled 3 troughs, watered
  12 plants"), and each refusal shows once.

## Ideas / not now

- "Drink Coffee" below `sleepBelow` energy: offered and declined (the user, 2026-12-23).
