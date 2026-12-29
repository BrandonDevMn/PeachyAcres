# Guilds

Rule prefix: `GUILD` · Numbers: `balance.guilds` · Code: `backend/src/routes/guilds.ts`,
`game/guilds.ts`, `frontend/src/guilds.ts` (Buddy's words, verbatim) · Tables: `guilds`,
`guild_members`, `guild_chest` · Screens: [ux/guilds.md](../ux/guilds.md)

Players start guilds and join each other's at Join the Club, Buddy Upp's guild hall. Members see
each other's profiles and share one chest. Everything here is the user's choice (2026-12-21) unless
it says otherwise.

## Rules

- **GUILD-1** A player can be in any number of guilds.
- **GUILD-2** Starting a guild costs `balance.guilds.createPrice` Peachies (409 `not_enough_gold`), taken
  in the same write. Its name follows PLAYER-4's rules for typed names; two guilds can share a name.
  Whoever starts it is its guild master. Joining is free.
- **GUILD-3** Only a guild's members can see or change anything in it. To anyone else it answers 404,
  like a guild that doesn't exist.
- **GUILD-4** Players join by typing the guild's code: 8 letters and digits without look-alikes,
  shown as "ABCD-EFGH", read in any case and with or without the dash. A wrong one is 404
  `no_guild`. Tries count against the smaller rate limit (BE-15's names limit). Only the guild master
  sees the code.
- **GUILD-5** Joining a guild you're in is 409 `already_member`; one with `balance.guilds.maxMembers`
  members is 409 `guild_full` (the cap is Claude's pick).
- **GUILD-6** The guild master can remove any other member and change the code; anyone else gets 403
  `not_master`. Removing someone changes the code in the same write.
  *Why:* the removed player still knows the old one.
- **GUILD-7** Anyone can leave. When the guild master does, the longest member takes over. When the
  last member does, the guild closes and what's in its chest is lost. Deleting your account
  (ACCOUNT-13) leaves every guild the same way.
- **GUILD-8** Members can look at each other's profile: name, portrait (AVATAR-29), level, skills, farm, day,
  what they own, their aquarium, and their whole Bag with its Peachies. Nothing about signing in, and never a farm id.
- **GUILD-9** Every member can put anything from their Bag into the guild chest and take anything
  out, tools and Peachies included, 1 to `balance.guilds.maxMove` at a time. More than there is,
  is 409 `not_enough`. Tools and armor of one tier
  with the same uses left and the same enchantment (MAGIC-7) move together, that many at a time, and each keeps its durability (SKILL-11). Going in, the one in use goes last. Clothes being worn stay (AVATAR-28). Trusty tools can't be put in (409
  `no_wooden_tools`, "Trusty tools can't go in the chest."). A fish taken out goes in the Fishe-dex (FISH-10). Each move is one write: two at once never make or lose items.
  *Why no Trusty tools:* a free one could be stored and claimed again without end (TOWN-4).
  *Why no log and no limits:* the user's choice; the guild master can remove a thief.
- **GUILD-10** A member can send another member of a guild they share one kind of thing from their Bag, 1 to `balance.guilds.maxMove` at a time, as a letter in
  their Mailbox (COMM-8). It's free, with no limit, and waits until it's taken, however long that is. It says who it's from and "A gift for you!", the same
  every time. What can go is as for the chest (GUILD-9): no Trusty tools (409 `no_wooden_tools`), a tool keeps its uses and rune, a fish goes in the
  Fishe-dex when it's taken. It leaves the Bag in the same write that makes the letter, and Take is one write too. A gift already sent still arrives if either
  one leaves the guild; deleting an account deletes the gifts waiting for it.
  *Why one fixed text:* no typed messages means nothing to moderate (the user's choice, 2026-12-25).
- **GUILD-11** Medals can't be put in the chest or sent as a gift (409 `no_medals`, "Medals can't be given away."). One already in a chest or a Mailbox can still be taken.
  *Why:* they show what a player gave the town (the user's choice, 2026-12-28).

## Ideas / not now

- A leaderboard of members' furthest stages in mining and foraging (postponed 2026-12-22). Each
  farmer has their own season, so it needs a saved best to be fair.
- A log of who took what, and Peachies or tools kept out of the chest (offered and declined 2026-12-21).
