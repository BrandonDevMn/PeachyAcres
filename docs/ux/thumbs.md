# Thumbs

Rule prefix: `THUMB` · Code: `frontend/src/components/thumbs/` (`hands.ts` which finger does what, `Thumbs.tsx`) · Pictures: `CONTROL_PICTURES`, written by `make-garden-snakes.py`

A stick and a button that appear wherever a thumb is put down, for games that fill the whole screen (LAYOUT-10). That they appear under the finger, the stick on the left, two thirds of it upright, and a second
finger anywhere being the button are the user's (2026-12-28). [Garden Snakes](../design/garden-snakes.md) is on it.

- **THUMB-1** A finger put down on the left gets a stick under it; one put down on the right gets the button under it. Sideways the left is half of the screen, and upright two thirds.
  With no finger down, neither shows.
- **THUMB-2** While a finger steers, any other finger is the button, wherever it's put down. A finger keeps its job until it's lifted, even when it crosses the middle.
- **THUMB-3** The stick says a direction, not how hard. Inside its small middle it says nothing. When the finger goes past its rim, the stick follows it.
- **THUMB-4** It knows nothing of the game under it. A game says what the direction and the button do.
- **THUMB-5** Everything is let go when the game goes to the background, a pop-up opens or the screen turns.
- **THUMB-6** On a computer the arrow keys or the mouse steer, and Space or the mouse's button is the button.
- **THUMB-7** Until each has been used once, it says "Steer" and "Boost". Kept on the phone.
- **THUMB-8** (device) Holding and sliding, from the very edges too, never selects, zooms, scrolls or goes back a page.

## Putting a game on it

- Lay `Thumbs` over the game, and what can be tapped over that. Give it `held`, a ref of `nothingThumbed()`, and read it once a frame: `way` in radians, clockwise from right, or null, and `button`.
- `says` is what the two are for. `middle` is where a mouse points away from, such as the player.
- `shut` while something is over the game.

## Ideas / not now

- How hard the stick is pushed, and a second button.
