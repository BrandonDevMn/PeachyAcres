# Specs (being replaced)

**These old specs are being moved into reference docs by change 058**
(`docs/changes/058-docs-restructure.md`). A spec is deleted once every part of it has moved.
Until then, a spec still here holds rules not yet moved; where a reference doc covers a system,
the reference doc wins. Don't write new specs: new work is a change file in `docs/changes/`.

## Status legend

| Status   | Meaning                                              |
| -------- | ---------------------------------------------------- |
| Draft    | Being written or discussed. No code yet.             |
| Approved | Signed off by the user. Ready to build.              |
| Built    | Implemented, tests passing, coverage thresholds met. |
| Changed  | Approved change in progress; code does not match yet. |

## Naming

`NNN-short-name.md`, numbered in the order they were created, for example `001-farming.md`.
Test files are named after the feature: `farming.test.ts`.

## Index

| Spec | Status |
| ---- | ------ |
| [001 Mobile layout and PWA](001-mobile-pwa.md) | Built (AC-9 on-device checklist pending) |
| [002 Passkey sign-in](002-passkey-sign-in.md) | Built (on-device check pending) |
| [003 Character creation](003-character-creation.md) | Built (on-device check pending) |
| [004 Farm setup](004-farm-setup.md) | Built (on-device check pending) |
| [005 Menus and the Crossroads](005-menus-crossroads.md) | Built (on-device check pending) |
| [006 Player page and menu info](006-player-page-menu-info.md) | Built (on-device check pending) |
| [007 Peachyville](007-peachyville.md) | Built (on-device check pending) |
| [008 Inventory](008-inventory.md) | Built (on-device check pending) |
| [009 Settings](009-settings.md) | Built (on-device check pending) |
| [010 Profile](010-profile.md) | Built (on-device check pending) |
| [011 API rules](011-api-rules.md) | Built |
| [012 Pixel-art icons](012-pixel-icons.md) | Built |
| [013 Rate limits](013-rate-limits.md) | Built |
| [014 UX polish](014-ux-polish.md) | Built (on-device recording pending) |
| [015 Tap hints](015-tap-hints.md) | Superseded by 031 |
| [016 Share the game](016-share.md) | Built (on-device check pending) |
| [017 Go to your farm](017-your-farm.md) | Built (on-device check pending) |
| [018 Energy and health](018-energy-health.md) | Built (on-device check pending) |
| [019 Calendar](019-calendar.md) | Built (on-device check pending) |
| [020 Go fishing](020-fishing.md) | Built; Trout pond replaced by 021 |
| [021 Seasonal ponds](021-seasonal-ponds.md) | Built (on-device check pending) |
| [022 Sleep](022-sleep.md) | Built (on-device check pending) |
| [023 Gill McReel](023-gill-mcreel.md) | Built (on-device check pending) |
| [024 Player isolation](024-player-isolation.md) | Built |
| [025 Go mining](025-mining.md) | Built (on-device check pending) |
| [026 Rocky McPebble](026-rocky-mcpebble.md) | Built (on-device check pending) |
| [027 Tools in the shops](027-shop-tools.md) | Built (on-device check pending) |
| [028 Action animations](028-action-animations.md) | Built (on-device check pending) |
| [029 Farming](029-farming.md) | Built (on-device check pending) |
| [030 Petunia McSprout](030-petunia-mcsprout.md) | Built (on-device check pending) |
| [031 UX modernization](031-ux-modernization.md) | Built, phase 1; HUD, tabs and Crossroads tiles replaced by 052 |
| [032 UX play screens](032-ux-play-screens.md) | Built (on-device check pending) |
| [033 UX town, Bag and You](033-ux-town-bag-you.md) | Built (on-device check pending) |
| [034 UX welcome, night, access](034-ux-welcome-night-access.md) | Built (on-device check pending) |
| [035 UX recording fixes](035-ux-recording-fixes.md) | Built (on-device check pending) |
| [036 Real season names](036-real-season-names.md) | Built (on-device check pending) |
| [037 Foraging](037-foraging.md) | Built (on-device check pending) |
| [038 Timber McStump](038-timber-mcstump.md) | Built (on-device check pending) |
| [039 Battles](039-battles.md) | Built (on-device check pending) |
| [040 Marnie McKeepsake](040-marnie-mckeepsake.md) | Built (on-device check pending) |
| [041 Sword and starters](041-sword-and-starters.md) | Built (on-device check pending) |
| [042 Monthly blessings](042-monthly-blessings.md) | Built (on-device check pending) |
| [043 Community Center and Mailbox](043-community-center.md) | Built (on-device check pending) |
| [044 Plots](044-plots.md) | Built (on-device check pending) |
| [045 The carpenter and barns](045-carpenter-and-barns.md) | Built (on-device check pending) |
| [046 Peachyville as a grid](046-town-grid.md) | Built (on-device check pending) |
| [047 Typed names](047-typed-names.md) | Built (on-device check pending) |
| [048 Livestock](048-livestock.md) | Built (on-device check pending) |
| [049 Edit your farm](049-edit-farm.md) | Built (on-device check pending) |
| [050 Chicken coops](050-chicken-coops.md) | Built (on-device check pending) |
| [051 Admin panel](051-admin-panel.md) | Built (on-device check pending) |
| [052 UI rewrite](052-ui-rewrite.md) | Built (on-device check pending) |
| [053 Skills](053-skills.md) | Built (on-device check pending) |
| [054 Character level](054-character-level.md) | Built (on-device check pending) |
| [055 Lola McLucky's casino](055-lola-casino.md) | Built (on-device check pending) |
| [056 Cavaliers](056-cavaliers.md) | Built (on-device check pending) |
| [057 Admin: everything about a player](057-admin-player-details.md) | Built (on-device check pending) |

## Process

1. Copy `TEMPLATE.md` to a new numbered file.
2. Fill it in. Keep rules exact: numbers, units, and edge cases.
3. Resolve every open question before approving.
4. Each acceptance criterion gets an ID (AC-1, AC-2, ...) and at least one test that
   references that ID in its name.
