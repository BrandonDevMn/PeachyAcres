# 016 Share the game

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Let players invite a friend: a Share button at the bottom of their page opens the phone's share
sheet with a short invite and the game's link.

## Decided with the user (2026-12-18)

- At the bottom of your page, a button that opens the share sheet.
- The message: "Come farm with me in Peachy Acres! 🍑" plus the link.

## Rules

1. **Where.** Your page (spec 006), under the Inventory, Profile and Settings rows: a full-width
   peach button "Share Peachy Acres" with the iOS share symbol (square with an arrow), at least 44
   points tall.
2. **What it shares.** Title "Peachy Acres", text "Come farm with me in Peachy Acres! 🍑", link
   https://peachyacres.2cgyzybd7r.workers.dev/ (the site's own address, so it stays right if the
   address ever changes).
3. **Share sheet.** Uses the phone's own share sheet (Messages, Mail, AirDrop, Copy and so on).
   Closing the sheet without sharing does nothing.
4. **No share sheet** (some desktop browsers): the button copies the text and link, and the button
   reads "Link copied" for 2 seconds.
5. **Nothing personal, nothing tracked.** The link is the same for everyone: no farm name, no
   player id, no referral code. The server is not told.

## Data

None.

## API

None.

## UI

Your page: the Share button below the rows.

## Edge cases

- Copy blocked too (no clipboard access): the button reads "Couldn't share" for 2 seconds.
- Tapping again while the sheet is open does nothing.
- The friend who opens the link on a phone sees the install page (spec 001) first, as usual.

## Acceptance criteria

- [x] AC-1: Your page shows "Share Peachy Acres" below the rows, at least 44 points tall.
- [x] AC-2: Tapping it opens the share sheet with the title, the invite text and the site link.
- [x] AC-3: Closing the sheet without sharing shows no error.
- [x] AC-4: Without a share sheet, it copies the text and link and shows "Link copied".
- [x] AC-5: If copying fails too, it shows "Couldn't share".
- [x] AC-6: The shared link carries nothing about the player.

Tests: `frontend/tests/share.test.tsx`. Code: `frontend/src/components/ShareButton.tsx`.

## Open questions

None. Approved as written.
