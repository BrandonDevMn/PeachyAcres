# Action screens (pond, tunnel, woodland)

Rule prefix: `ACT` · Code: `frontend/src/components/ActivityScreen.tsx` (one screen for all
three), `src/activities.ts` (each activity's words and pictures) · Game rules:
[design/gathering.md](../design/gathering.md) · What's different at the pond: [fishing.md](fishing.md)

One screen for every gathering place: its banner, the stage and skill bars, the button, what you found, then your tool. Built to be tapped over and over with a thumb.

## Layout (top to bottom)

- **ACT-1** At the top, a banner like every page's (SHELL-16), with the player's own avatar at work in it (AVATAR-23), then the place's name. The tool alone is in the
  action button, on the left: at rest, and swinging through its 4 frames while a go is under way (DS-9), the same for every
  tier, find or miss.
- **ACT-2** Under the bars, the button, one size in every state: "Cast your line" / "Swing your pickaxe" /
  "Forage", with "{energy} energy" under the label (the cost with the tool in use, GATHER-8) and the word for the chance under that (ACT-17: with the
  skill, that tool, this month's blessing and the stage being played, SKILL-10, TIME-8, STAGE-6), and "Casting…" / "Swinging…" while it
  works. Only one go at a time.
- **ACT-17** A chance on a button is a word with a small circle, never a number: 80 and up "Very favorable" and 60 to 79 "Favorable", green; 40 to 59
  "Neutral", yellow; 20 to 39 "Unfavorable" and under 20 "Very unfavorable", red (`ODDS` in `shared/chance.ts`, `Odds.tsx`). Attack in a fight has
  it too (BATTLEUI-2). The Math button has the number (MATH). *Why:* the user's choice and words (2026-12-28).
(ACT-3 is retired: how many goes are left.)
- **ACT-9** Above the skill line, but not at the pond (FISHUI-1), the activity's stage and its bar (STAGE-5). From 03 on
  it also says what the stage takes off: "1% harder". The word on the button counts it
  (STAGE-6); Profile shows the chance without it.
- **ACT-11** The stage bar has a back button on its left and a forward button on its right, one stage a tap
  (STAGE-7). Back is off at 01, forward is off at the furthest stage, and both are off during a go or Auto. A
  cleared stage shows "Cleared" and a full bar.
- **ACT-12** Each activity's page opens on the furthest stage, and remembers the one picked until the
  game is closed. Clearing the furthest stage moves on to the next.
- **ACT-18** Before the forward button is a list button. It opens "Stages" (`StageList.tsx`), a pop-up that scrolls through every stage reached, the
  furthest first, opened at the one being played, which says "You're here". A row has the stage, the word for the player's chance there now (ACT-17), and every find in its pool
  with its picture and share, the biggest first, Fortune counted. A boss's stage shows the boss, and "Beaten" or "Blocks the way". A tap goes to that stage and closes it.
  Off during a go or Auto, as the arrows are.
- **ACT-4** Under the button, a box of one height, so nothing moves, with one message for the whole go,
  and no toast. A find is in green: a cheer, then what it was ("Clink! You found Stone!"), with
  its picture. A miss says something kind ("Just a nibble. It got
  away."). Each activity has three cheers and three misses (`activities.ts`), one at random and never the last one again. The last
  message stays, dimmed, during the next go. VoiceOver hears the find by name.
- **ACT-5** "Currently using": the picture and name of the tool in use, "142 of 200 uses left" and a bar
  (terracotta for the last fifth), or "Never wears out" with none (SKILL-20). Tapping it opens "Your tools" (DS-10, `ToolRows.tsx`): every tool of that kind you
  own, best tier first, each with its uses left, new ones of a tier together ("×2"), and the one in use
  marked. Tapping one puts it in use (SKILL-13) and closes the popup. What you carry is read aloud:
  "In your bag: {n} fish" / "{n} stone, ores and jewels" / "{n} wood and finds".
(ACT-13 and ACT-14 are retired: the chance card. The library explains the chance and the finds, LIBUI-7.)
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

- Another word for "Neutral" (ACT-17): the user is fine with it for now, and may change it (2026-12-28).
- Different bands: at the start of a climb nearly everyone reads "Neutral". Offered and declined (2026-12-28).
