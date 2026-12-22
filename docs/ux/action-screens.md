# Action screens (pond, tunnel, woodland)

Rule prefix: `ACT` · Code: `frontend/src/components/ActivityScreen.tsx` (one screen for all
three), `src/activities.ts` (each activity's words and pictures) · Game rules:
[design/gathering.md](../design/gathering.md)

One screen for every gathering place: the static location scene on top, a separate activity stage,
the button, then what you found and what you carry. Built to be tapped over and over with a thumb.

## Layout (top to bottom)

- **ACT-1** The place's scene is a static location banner 120 points tall. During a go, the action's
  4 frames (DS-9) play in a separate, fixed-height activity stage immediately below the banner.
- **ACT-2** The activity stage is followed by the button, one size in every state: "Cast your line" / "Swing your pickaxe" /
  "Forage", with "{energy} energy · {chance}% chance" under the label (the cost with the tool in use, GATHER-8; the chance with the skill, that
  tool and the stage being played, SKILL-10, STAGE-6), and "Casting…" / "Swinging…" while it
  works. Only one go at a time.
(ACT-3 is retired: how many goes are left.)
- **ACT-9** Between the stage and the skill line, the activity's stage and its bar (STAGE-5). From 1-2 on
  it also says what the stage takes off: "2% harder". The chance in the button has it taken off
  (STAGE-6); Profile shows the chance without it.
- **ACT-11** The stage bar has a back button on its left and a forward button on its right, one stage a tap
  (STAGE-7). Back is off at 1-1, forward is off at the furthest stage, and both are off during a go. A
  cleared stage shows "Cleared" and a full bar.
- **ACT-12** Each activity's page opens on the furthest stage, and remembers the one picked until the
  game is closed or the season changes. Clearing the furthest stage moves on to the next.
- **ACT-4** The latest find, once there has been a go on this visit: the item's picture, name and
  "×{n}"; the place's own find also says "Seasonal find!" in orchard green and the card glows once
  (no glow with Reduce Motion). A miss says "Nothing bit. Try again." / "Just dust. Try again." /
  "Just leaves. Try again." During the next go the last find stays, dimmed to half, until the new
  result replaces it. A find also shows a toast ("+{n} Oak Wood", DS-11).
- **ACT-5** "Currently using": the picture and name of the tool in use, "142 of 200 uses left" and a bar
  (terracotta for the last fifth). Tapping it opens "Your tools" (DS-10): every tool of that kind you
  own, best tier first, each with its uses left, new ones of a tier together ("×2"), and the one in use
  marked. Tapping one puts it in use (SKILL-13) and closes the popup. What you carry is read aloud:
  "In your bag: {n} fish" / "{n} stone and jewels" / "{n} wood and finds".
- **ACT-10** The same card and popup (`ToolCard.tsx`) are on Plots (Watering can), Barns, Coops and
  Kennels (Milk pail) and the battle screen (Sword).
- **ACT-6** When you can't act (DS-14): less energy than the tool costs, "You're out of energy. Sleep at your farm to
  fill it up." with "Go to your farm"; no tool, "You need a fishing pole. Gill Netter gives your
  first one free." with "Visit Gill" (Rocky and the pickaxe, Timber and the axe); some but none in use,
  "Pick a fishing pole to use." with "Your tools", which opens the popup. A server refusal
  shows its message.
- **ACT-7** Dice and roll numbers never show on screen: the server sends them, the screen shows the
  animation and the result.
  *Why:* the tumbling dice made players dizzy (the user, 2026-12-18).
- **ACT-8** Leaving mid-go still counts on the server; the result just isn't shown.

## Ideas / not now

- None yet.
