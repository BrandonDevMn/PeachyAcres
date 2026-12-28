# Sleep and the morning

Rule prefix: `SLEEPUI` · Code: `frontend/src/components/SleepNight.tsx`, `src/App.tsx` (the
sleep page) · Game rules: [design/time.md](../design/time.md) · Shared farm layout:
[farm.md](farm.md)

Going to bed is a small moment: a farm page that says what the new day brings, a short night, and a
morning that announces a new season and leads to Todos.

## Sleep page

- **SLEEPUI-1** Sleep is titled under an artwork-only detailed pixel-art banner showing a
  farmer climbing into bed.
- **SLEEPUI-2** The single action directly under the title is “Sleep until morning”. It uses the
  full available width and retains the existing sleep confirmation and warnings; it is not a bulk
  farm action.
- **SLEEPUI-3** Below the action, “Ready for tomorrow?” says “Your energy and health fill up, and it
  becomes {tomorrow's long date}.” When true, it also says “{n} crops still need water
  today.” If the farm cannot be read, that line is omitted rather than guessed.
- **SLEEPUI-4** The banner is decorative. The date, warnings and action label contain all meaning
  and are available to assistive technology.

## Night and morning

- **SLEEPUI-5** After confirmed sleep, a night covers the game's frame, the whole screen on an upright phone (LAYOUT-1): dark blue, twinkling
  stars, a moon and floating “Z”s, for `NIGHT_MS` (longer only if the server is slow). A tap ends it
  as soon as the server has answered. With Reduce Motion nothing twinkles or floats; it only fades.
- **SLEEPUI-6** Then you wake on the Sleep page, which says “Good morning!”, the new long date and “You're rested, with
  full energy and health.” in place of “Ready for tomorrow?”, with one button, “Go to Todos”. On the first day of a month
  it also shows the month's icon large and “A new season: {Month}!” (“A new year: Year {n}!” above it when Spring begins a
  new year), “Your Spring plants are done for the year.” if any died (FARM-9), and “You can plant {crops} this season.” (“Strawberries and
  Thistles”) or “Nothing grows this season. Your plots rest until Spring.” It's said once:
  leaving the page, or opening Sleep again, brings back the ordinary one.
- **SLEEPUI-7** If sleeping fails, the offline screen shows; after Try again the bars show whatever
  the server has.

## Ideas / not now

- An end-of-day summary (needs per-day totals the server does not keep).
