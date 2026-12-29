# Guild screens

Rule prefix: `GUILDUI` · Code: `frontend/src/components/GuildScreens.tsx` · Game rules:
[design/guilds.md](../design/guilds.md)

Join the Club (Buddy Upp) → a guild → a member → their aquarium. Each is its own page with Back (SHELL-6).

## Rules

- **GUILDUI-1** Join the Club shows Buddy's card (TOWNUI-2); its Guilds tab starts with "Your guilds": a row each with the
  name, how many members and whether you lead it. With none, Buddy says his no-guild line.
- **GUILDUI-2** Under them, "Join a guild" (a code box and Join) and "Start a guild" (a name and
  "Start it for 1,000 Peachies", or "You need 1,000 Peachies"), which asks first. Buddy says his joined,
  created and wrong-code lines; other refusals show in his bubble in the server's words.
- **GUILDUI-8** A guild's page has tabs: Chest, Members and, for the guild master only, Guild. It opens on
  Chest; Back from a member's page returns to Members. Someone who becomes the guild master gets the
  Guild tab.
- **GUILDUI-3** A guild's page is titled with its name. The Members tab lists them, longest first: picture,
  name, level, "Guild master" and "You". Tapping one opens their profile. The guild master has a
  Remove button on everyone else, which asks first. Last, "Leave guild" asks first and says what
  happens: who takes over, or that the guild closes and the chest is lost.
- **GUILDUI-4** The Guild tab shows the code in large letters that select as one, with Copy
  ("Code copied") and New code, which asks first.
- **GUILDUI-5** The Chest tab is the inventory ([inventory.md](inventory.md)) of what's in it, Peachies included; an item's card has how
  many and Take, and closes after. Above it, "Put something in" picks from the Bag, then asks how many on the item's card. If you're no
  longer in the guild, the page goes back to Join the Club.
- **GUILDUI-6** A member's page has two tabs, and opens on Farmer: their card, Send a gift (GUILDUI-9), skills and Bag (the inventory, only to look at: INV-8). Farm has their farm, its
  day, its plots, buildings and animals, and last, only with an aquarium built, "Visit aquarium".
- **GUILDUI-10** A member's aquarium is a page of its own, "Goose's aquarium", like the player's (AQUAUI) with the count, the tank and full screen, but no Add or Remove. A tapped
  fish's pop-up has only Close. Back returns to the Farm tab.
- **GUILDUI-7** A tool, going in or out, shows a row for each number of uses left, with how many ("350 of 350 uses left ×3"). Enchanted ones are a square of their own (MAGICUI-5). Tapping one
  on its own moves it; tapping several asks how many, as for anything else (INV-10: "Take 3"), with "Different ones" to go back. When
  all have the same uses left it asks how many at once, and with a single one the button says its uses left. Trusty tools aren't offered to put in (GUILD-9).
- **GUILDUI-9** Another member's page has "Send a gift" under their card: it opens the Bag, without Trusty tools, then asks how many or which one as the
  chest does (GUILDUI-7), "Send 5". A toast says "Sent Goose 5 Peachies". A refusal is shown in the server's words. Your own page has none.

## Ideas / not now

- A note before joining that members see your Bag (offered and declined 2026-12-21).
