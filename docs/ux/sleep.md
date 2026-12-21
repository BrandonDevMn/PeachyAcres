# Sleep and the morning

Rule prefix: `SLEEPUI` · Code: `frontend/src/components/SleepNight.tsx`, `src/App.tsx` (the
sleep page) · Game rules: [design/time.md](../design/time.md)

Going to bed is a small moment: a page that says what the new day brings, a short night, and a
morning that announces a new season.

## Rules

- **SLEEPUI-1** Sleep is its own launcher page. It asks "Ready for tomorrow?" and says "Your energy
  and health fill up, and it becomes {tomorrow's long date}." with one "Sleep" action. Under it, only when true:
  "{n} crops still need water today."; and on day 30 with crops growing, "Tomorrow is a new
  season. Crops that aren't ripe will wither." If the field can't be read, those lines are left out.
- **SLEEPUI-2** After "Sleep", a full-screen night covers the app: dark blue, twinkling stars, a
  moon and floating "Z"s, for `NIGHT_MS` (longer only if the server is slow). A tap ends it as soon
  as the server has answered. With Reduce Motion nothing twinkles or floats; it only fades.
- **SLEEPUI-3** Then "Good morning!" with the new long date and "Start the day", which returns to
  the farm page with full stats. On the first day of a month it also shows the month's icon large
  and "A new season: {Month}!" ("A new year: Year {n}!" above it when Spring begins a new year),
  "Open now: {pond}, {tunnel} and {woodland}", and "{Crop} grow this season." or "The ground is
  frozen this season."
- **SLEEPUI-4** If sleeping fails, the offline screen shows; after Try again the bars show
  whatever the server has.

## Ideas / not now

- An end-of-day summary (needs per-day totals the server doesn't keep).
