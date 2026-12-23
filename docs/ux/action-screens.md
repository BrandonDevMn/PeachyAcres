# Action screens (pond, tunnel, woodland)

Rule prefix: `ACT` · Code: `frontend/src/components/ActivityScreen.tsx` (one screen for all
three), `src/activities.ts` (each activity's words and pictures) · Game rules:
[design/gathering.md](../design/gathering.md)

One screen for every gathering place: the character at work in the place, the stage and skill bars, the
button, your chances, then your tool. Built to be tapped over and over with a thumb.

## Layout (top to bottom)

- **ACT-1** The activity stage is at the very top, in the banner's place (SHELL-16): 168 points below the status bar, with the scene going on up behind it, the
  place's own scene with the character in front. During a go the action's 4 frames play there (DS-9).
- **ACT-2** The activity stage is followed by the button, one size in every state: "Cast your line" / "Swing your pickaxe" /
  "Forage", with "{energy} energy · {chance}% chance" under the label (the cost with the tool in use, GATHER-8; the chance with the skill, that
  tool, this month's blessing and the stage being played, SKILL-10, TIME-8, STAGE-6), and "Casting…" / "Swinging…" while it
  works. Only one go at a time.
(ACT-3 is retired: how many goes are left.)
- **ACT-9** Between the stage and the skill line, the activity's stage and its bar (STAGE-5). From 1-2 on
  it also says what the stage takes off: "2% harder". The chance in the button has it taken off
  (STAGE-6); Profile shows the chance without it.
- **ACT-11** The stage bar has a back button on its left and a forward button on its right, one stage a tap
  (STAGE-7). Back is off at 1-1, forward is off at the furthest stage, and both are off during a go or Auto. A
  cleared stage shows "Cleared" and a full bar.
- **ACT-12** Each activity's page opens on the furthest stage, and remembers the one picked until the
  game is closed or the season changes. Clearing the furthest stage moves on to the next.
- **ACT-4** A hit shows one toast (DS-11) for everything it found: one thing as its picture, name and "×{n}"; several
  as each one's picture and "×{n}". The chance card marks what was found in orchard green, "got {n}", until the next
  go. VoiceOver hears it in words ("You found 3 Stone, 1 Coal and 1 Iron Ore!"), and a miss too: "Nothing bit. Try
  again." / "Just dust. Try again." / "Just leaves. Try again."
- **ACT-5** "Currently using": the picture and name of the tool in use, "142 of 200 uses left" and a bar
  (terracotta for the last fifth). Tapping it opens "Your tools" (DS-10): every tool of that kind you
  own, best tier first, each with its uses left, new ones of a tier together ("×2"), and the one in use
  marked. Tapping one puts it in use (SKILL-13) and closes the popup. What you carry is read aloud:
  "In your bag: {n} fish" / "{n} stone, ores and jewels" / "{n} wood and finds".
- **ACT-13** Between the button and the tool, the chance card (`ChanceCard.tsx`) says why the chance is what it is, one
  line each: what everyone starts with (`balance.skills.baseChance`), the skill's level, the tool in use, this
  month's blessing when it helps, and what the stage takes off. The lines add up to the button's chance; when a
  limit holds it, a last line says so ("It never goes below 5%.").
- **ACT-14** Below that, everything a hit can bring here, with its picture and its odds in percent ("Every time" for the
  main item). One that isn't open yet is dimmed and says where it opens: "From stage 1-5" (GATHER-10).
- **ACT-10** The same card and popup (`ToolCard.tsx`) are on Plots (Watering can), Barns, Coops and
  Kennels (Milk pail) and the battle screen (Sword).
- **ACT-15** To the right of the action button, "Auto": a refresh symbol over the word. Tapped, it turns green and its
  arrows turn slowly (still with Reduce Motion), and one go starts after another as if the player kept tapping, with every
  toast and animation. While it's on, the action button and the stage arrows wait. It turns off when it's tapped again (the
  go under way finishes), when a monster turns up, when there's no energy for another, when the tool breaks, on any
  refusal, and when the player leaves the page. It's never on when a page opens.
  *Why off after a battle:* so nobody spends energy they didn't mean to (the user's choice, 2026-12-23).
  *How:* it sends the same requests as tapping; the pause between goes (`AUTO_GAP_MS`) keeps it under BE-15's limit.
- **ACT-6** When you can't act (DS-14): less energy than the tool costs, "You're out of energy. Sleep at your farm to
  fill it up." with "Go to sleep", which opens the Sleep page; no tool, "You need a fishing pole. Gill Netter gives your
  first one free." with "Visit Gill" (Rocky and the pickaxe, Walter and the axe); some but none in use,
  "Pick a fishing pole to use." with "Your tools", which opens the popup. A server refusal
  shows its message.
- **ACT-7** Dice and roll numbers never show on screen: the server sends them, the screen shows the
  animation and the result.
  *Why:* the tumbling dice made players dizzy (the user, 2026-12-18).
- **ACT-8** Leaving mid-go still counts on the server; the result just isn't shown.

## Ideas / not now

- None yet.
