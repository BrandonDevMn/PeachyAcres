# Mailbox

Rule prefix: `MAILUI` · Code: `frontend/src/components/MailboxScreen.tsx` · Game rules:
[design/community.md](../design/community.md) · Shared farm layout: [farm.md](farm.md)

## Rules

- **MAILUI-1** Mailbox is titled above a 120-point, artwork-only detailed pixel-art banner showing
  a farmer opening the mailbox.
- **MAILUI-2** Mailbox is the deliberate exception to the farm action-row pattern: it has no action
  row. Opening letters and taking their rewards remain individual, meaningful actions in the
  letter flow.
- **MAILUI-3** The letters list begins immediately below the banner. Each row keeps its sender and
  reward summary. Tapping it opens the existing letter sheet with its text, signature, reward and
  Take action.
- **MAILUI-4** Taking a reward removes that letter, updates the launcher badge and Bag, and shows
  the existing item toast. No “Take all” control is added.
- **MAILUI-5** With no letters, the title and banner remain, followed by “No letters right now.”
- **MAILUI-6** The banner is decorative. Sender, letter contents, reward and Take action remain
  fully available to assistive technology.

## Ideas / not now

- Bulk reward collection; reading each letter is intentionally preserved.
