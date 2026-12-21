# 062 Location page layout

**Status:** Approved
**Touches:** `docs/ux/app-shell.md`, `docs/ux/action-screens.md`, `docs/ux/design-system.md`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/ActivityScreen.tsx`, page tests

## Goal

Every game page reads as a place. The current page title appears first, followed by a static location banner matching the current Fishing banner's 120-point size and rounded treatment, then the page's content. The persistent launcher footer remains visible. The title and banner scroll away with the page.

## Rules

- **SHELL-2** (changed) At the top of each game page's scrollable content, a row at least 44 points tall shows “‹ Back” on the left on deep pages only and the current page name centred in the rounded font, truncated to one line. Nothing is on the right. The title scrolls with its page.
- **SHELL-11** (changed) The footer and launcher remain fixed. The title, location banner and page content share one scroll area and may scroll when they do not fit above the footer.
- **SHELL-16** (new) Every game page is presented as a place. Directly below its title it shows a static, 120-point-tall, full-width, rounded location banner with cover-cropped pixel art. The banner identifies the current location and scrolls with the title and content. Banners contain no controls or animation.
- **DS-9** (changed) Action animations appear in the page content below the static location banner, never inside the banner.
- **ACT-1** (changed) The place's scene is a static 120-point-tall location banner. During a go, the action's four frames play in a separate activity stage immediately below the banner.
- **ACT-2** (changed) The action stage is followed by the steady action button, then the remaining action-screen content.

## Numbers

No game numbers change. The 120-point banner height is the user's choice, taken from the current Fishing page.

## Tech notes

Use one shared page-header/banner component from the app shell so the order and sizing cannot drift. Seasonal gathering scenes use their first scene frame as the static banner. Existing page art supplies the initial banner source for other pages; do not generate new art. Move the gathering animation to a separate fixed-height stage below the banner so starting an action does not shift the button.

## Acceptance

- Tests cover the title → static banner → content order and verify the title/banner live inside the scroll area.
- Tests verify every game page receives a location banner.
- Tests verify gathering animation renders below, not inside, the static scene banner.
- Full coverage and typecheck pass.
- Ask the user for iPhone screenshots of Fishing and one non-activity page, at the top and after scrolling.

## Open questions

None. The user approved the layout decisions one at a time on 2026-12-21.
