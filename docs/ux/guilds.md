# Guild screens

Rule prefix: `GUILDUI` · Code: `frontend/src/components/GuildScreens.tsx` · Game rules:
[design/guilds.md](../design/guilds.md)

Join the Club (Buddy Upp) → a guild → a member. Each is its own page with Back (SHELL-6).

## Rules

- **GUILDUI-1** Join the Club shows Buddy's card (TOWNUI-2); its Guilds tab starts with "Your guilds": a row each with the
  name, how many members and whether you lead it. With none, Buddy says his no-guild line.
- **GUILDUI-2** Under them, "Join a guild" (a code box and Join) and "Start a guild" (a name and
  "Start it for 1,000 Gold", or "You need 1,000 Gold"), which asks first. Buddy says his joined,
  created and wrong-code lines; other refusals show in his bubble in the server's words.
- **GUILDUI-3** A guild's page is titled with its name. First its members, longest first: picture,
  name, level, "Guild master" and "You". Tapping one opens their profile. The guild master has a
  Remove button on everyone else, which asks first.
- **GUILDUI-4** The guild master then sees the code in large letters that select as one, with Copy
  ("Code copied") and New code, which asks first.
- **GUILDUI-5** Then the chest: a grid of what's in it, 4 across. Tapping an item asks how many (a
  number, or All) and takes it; "Put something in" picks from the Bag the same way. Last, "Leave
  guild" asks first and says what happens: who takes over, or that the guild closes and the chest is
  lost. If you're no longer in the guild, the page goes back to Join the Club.
- **GUILDUI-6** A member's page shows their card, farm, skills and Bag, with nothing to change.
- **GUILDUI-7** A tool, going in or out, asks which one: each of that tier with its uses left. Wooden tools
  aren't offered to put in (GUILD-9).

## Ideas / not now

- A note before joining that members see your Bag (offered and declined 2026-12-21).
