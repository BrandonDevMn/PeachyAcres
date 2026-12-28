# The Peachy Boy

Rule prefix: `PBOY` · Code: `frontend/src/components/peachyBoy/PeachyBoy.tsx`

A handheld drawn on the screen, for any game played with buttons. The name, and that other games will use it, are the user's (2026-12-28).
[Peachy Cart](../design/peachy-cart.md) and [Peachy Dash](../design/peachy-dash.md) are on it.

- **PBOY-1** The Peachy Boy fills the screen with nothing else of the app on it: a game on top, and below it a D-pad, A, B, Select and Start.
- **PBOY-2** It knows nothing of the game on it. It says which buttons are held, and a game says what they do and which color the shell is.
- **PBOY-3** Any number of buttons can be held at once. A thumb can slide across the D-pad without lifting, between two directions is both, and a thumb that
  lands near A or B presses the nearer one.
- **PBOY-4** Every button is let go when the game goes to the background or a pop-up opens over it.
- **PBOY-5** Start (or Escape) opens a menu with Keep playing, Rules (LIBUI-11) and Leave, which asks first (ROOM-10). A game can add to it.
- **PBOY-6** On a keyboard: the arrow keys, X for A, Z for B, Enter for Start and Shift for Select.
- **PBOY-7** (device) Holding and sliding never selects, zooms, scrolls or opens a menu of the phone's.

## Putting a game on it

- One thumb is one button (PBOY-3), so no game can ask for A and B together.
- Give it the game as `children`, a `shell` color, the game's library page as `rules`, and `leaving`, which asks before leaving.
- Pass `held`, a ref of `nothingHeld()`, and read it whenever the game likes, such as once a frame. Nothing is drawn again for a press but the button.
- `cover` puts something of the game's over everything, such as the results. The buttons then do nothing, and Escape calls its `onClose`.

## Ideas / not now

- More buttons (L and R), and buttons that can be moved.
