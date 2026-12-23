# 118 Out of energy pop-up

**Status:** Approved (Draft → Approved → deleted when built; git keeps it)
**Touches:** `ux/design-system.md`, `ux/action-screens.md`, every screen with a button that costs energy

## Goal

Tapping something you haven't the energy for says so, and lets you eat or sleep right there.

## Rules

- **DS-20** (new) A button that costs more energy than the player has stays tappable. Tapping it sends nothing and
  opens a pop-up (DS-10), "Out of energy": what the action needs and what the player has, each food in the Bag that
  gives energy with its picture, amount and an Eat button (COOK-4), and "Go to sleep", which opens the Sleep page. With
  no such food it offers only sleep. It stays open after eating until it's closed or there's enough energy. A server
  `too_tired` opens it too. Any other reason a button is off (nothing to do, missing materials) comes first (DS-14).
- **ACT-6** (changed) Too little energy is DS-20, not a greyed button. No tool and none picked stay as they are.
- **ACT-15** (changed) Auto running out of energy turns off and opens the pop-up.

## Numbers

None.
