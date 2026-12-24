# Action screens (pond, tunnel, woodland)

Rule prefix: `ACT` · Code: `frontend/src/components/ActivityScreen.tsx` (one screen for all
three), `src/activities.ts` (each activity's words and pictures) · Game rules:
[design/gathering.md](../design/gathering.md) · What's different at the pond: [fishing.md](fishing.md)

One screen for every gathering place: its banner, the stage and skill bars, the button, what you found, your chances, then your tool. Built to be tapped over and over with a thumb.

## Layout (top to bottom)

- **ACT-1** At the top, a banner like every page's (SHELL-16), with a farmer at the activity, then the place's name. The tool alone is in the
  action button, on the left: at rest, and swinging through its 4 frames while a go is under way (DS-9), the same for every
  tier, find or miss.
- **ACT-2** Under the bars, the button, one size in every state: "Cast your line" / "Swing your pickaxe" /
  "Forage", with "{energy} energy · {chance}% chance" under the label (the cost with the tool in use, GATHER-8; the chance with the skill, that
  tool, this month's blessing and the stage being played, SKILL-10, TIME-8, STAGE-6), and "Casting…" / "Swinging…" while it
  works. Only one go at a time.
(ACT-3 is retired: how many goes are left.)
- **ACT-9** Above the skill line, but not at the pond (FISHUI-1), the activity's stage and its bar (STAGE-5). From 03 on
  it also says what the stage takes off: "1% harder". The chance in the button has it taken off
  (STAGE-6); Profile shows the chance without it.
- **ACT-11** The stage bar has a back button on its left and a forward button on its right, one stage a tap
  (STAGE-7). Back is off at 01, forward is off at the furthest stage, and both are off during a go or Auto. A
  cleared stage shows "Cleared" and a full bar.
- **ACT-12** Each activity's page opens on the furthest stage, and remembers the one picked until the
  game is closed. Clearing the furthest stage moves on to the next.
- **ACT-4** Under the button, a box of one height, so nothing moves, with one message for the whole go, however many kinds of
  things it found, and no toast. A find is in green: a cheer, then what it was ("Clink! You found Stone, Coal and Sand!"), with
  each one's picture; more than three are pictures alone, after "Look at all this!". A miss says something kind ("Just a nibble. It got
  away."). Each activity has three cheers and three misses (`activities.ts`), one at random and never the last one again. The last
  message stays, dimmed, during the next go. The chance card marks what was found in orchard green, "got {n}", until the next
  go. VoiceOver hears every find by name.
- **ACT-5** "Currently using": the picture and name of the tool in use, "142 of 200 uses left" and a bar
  (terracotta for the last fifth). Tapping it opens "Your tools" (DS-10, `ToolRows.tsx`): every tool of that kind you
  own, best tier first, each with its uses left, new ones of a tier together ("×2"), and the one in use
  marked. Tapping one puts it in use (SKILL-13) and closes the popup. What you carry is read aloud:
  "In your bag: {n} fish" / "{n} stone, ores and jewels" / "{n} wood and finds".
- **ACT-13** Between the button and the tool, the chance card (`ChanceCard.tsx`) says why the chance is what it is, one
  line each: what everyone starts with (`balance.skills.baseChance`), the skill's level, the tool in use, this
  month's blessing when it helps, and what the stage takes off. The lines add up to the button's chance; when a
  limit holds it, a last line says so ("It never goes below 5%.").
- **ACT-14** Below that, in the mine and the woods (FISHUI-6 for the pond), everything a hit can bring here, with its picture and its odds in percent ("Every time" for the
  main item). One that isn't open yet is dimmed and says where it opens: "From stage 05" (GATHER-10).
- **ACT-10** The same card and popup (`ToolCard.tsx`) are on Plots (Watering can), Barns, Coops and
  Kennels (Milk pail) and the battle screen (Sword and armor, which says "Wearing", "Your armor" and how much it blocks). Delving has both too.
- **ACT-15** To the right of the action button, "Auto": a refresh symbol, its arrows pointing clockwise, over the word. Tapped, it turns green and its
  arrows turn slowly the way they point (still with Reduce Motion), and one go starts after another as if the player kept tapping, with every
  message and animation. While it's on, the action button and the stage arrows wait. It turns off when it's tapped again (the
  go under way finishes), when there's no energy for another (DS-20's pop-up says so), when the tool breaks, when a find leads to a boss (ACT-16), on any
  refusal, and when the player leaves the page. It's never on when a page opens.
  *How:* it sends the same requests as tapping; the pause between goes (`AUTO_GAP_MS`) keeps it under BE-15's limit.
- **ACT-16** A boss's stage of the mine (BOSS-2) has only the stage bar, which says "Boss" (or "Cleared") with no bar, and the boss's card
  (`BossCard.tsx`): its picture, "Blocks the way to stage 11", its health and stats, what it drops, and Fight, with its energy
  under the word, then "Not ready? Go back a stage and keep mining." and the Sword and armor in use (ACT-10). Beaten, it says
  "Ready for a rematch" instead. The find that led there stays under it to be read. Without a Sword, or none in use, Fight is off
  and says why, as on the Delving page (DELVEUI-4); with too little energy it opens DS-20's pop-up.
- **ACT-6** With less energy than the tool costs, the button and Auto open "Out of energy" (DS-20). When you can't act
  (DS-14): no tool, "You need a fishing pole. Gill Netter gives your
  first one free." with "Visit Gill" (Rocky and the pickaxe, Walter and the axe); some but none in use,
  "Pick a fishing pole to use." with "Your tools", which opens the popup. A server refusal
  shows its message.
- **ACT-7** Dice and roll numbers never show on screen: the server sends them, the screen shows the
  animation and the result.
  *Why:* the tumbling dice made players dizzy (the user, 2026-12-18).
- **ACT-8** Leaving mid-go still counts on the server; the result just isn't shown.

## Ideas / not now

- None yet.
