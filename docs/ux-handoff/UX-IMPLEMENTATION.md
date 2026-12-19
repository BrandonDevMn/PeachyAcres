# Peachy Acres — Mobile UX/UI modernization

## Objective and architecture
Make the menu-based cozy farming RPG feel like a native iPhone game: Stardew Valley personality, Animal Crossing charm, Apple-like clarity. Retain menu-based gameplay, existing mechanics and art. React/TypeScript/Vite/Tailwind PWA with service worker; Hono on Cloudflare Workers; D1 SQLite via Drizzle, numbered migrations and existing atomic action semantics; SimpleWebAuthn passkeys; one Worker serves app and API; main builds/tests/deploys automatically; Vitest on both sides, real Workers runtime/local D1 server tests, minimum 90% coverage and 100% game-rule coverage. Inspect repository before changes; preserve API contracts, auth, economy, server-authoritative random rolls, prices, energy, inventory, crop growth and season transitions. No new engine, framework, database or unnecessary dependencies. No migrations for purely visual changes. Flag features requiring server support separately. Verify existing transaction implementation rather than assuming a particular D1 API.

## 1. Design system
Vanilla #FFF6E9 background; cream #FFFDF8 cards; soft peach #F8D4B8 secondary surfaces; terracotta #B64D32 primary actions; espresso #493127 text; orchard green #527A43 success; blue energy and gold currency. Verify contrast. System typography, rounded headings, 4px spacing scale, restrained shadows, generous padding, rounded surfaces. Pixel artwork provides personality; avoid pixel fonts for body copy and excessive borders/nested cards. Reuse components for HUD, destination tiles, navigation, activity scenes, action buttons, item icons/counts, rewards, merchants, inventory slots, sheets, dialogs, loading/empty/error/offline states.

## 2. Header and navigation
Compact readable HUD with location, season/day/year, energy and health bars plus numeric values, gold. Use existing stat icons. Crossroads wordmark may use thin line swooping around centered peach; simpler contextual headers elsewhere. Four persistent tabs: Explore (Crossroads, town, fishing, mining), Farm, Bag, You (profile/settings). Clearly selected state; contextual back buttons; preserve scroll and history; avoid duplicate destinations. Activity screens may simplify tabs if exit remains obvious. Respect safe areas and standalone mode.

## 3. Crossroads
Daily home base: two-column illustrated tiles for Your Farm, Peachyville, Go Fishing, Go Mining. Use existing pixel icons. Contextual subtitles from actual state (harvest-ready crops, open seasonal locations). Compact Today on the farm section for watering and harvest needs. No mandatory quests or new mechanics in initial redesign. Avoid empty space and dense text.

## 4. Fishing and mining
Dominant seasonal scene, integrate existing action sprites into or adjacent to environment. Preserve aspect ratio and pixel clarity. Predictable thumb-accessible action button with cost, equipped tool, remaining energy, latest reward and relevant bag count. Illustrated reward item/name/quantity; brief distinct rare/seasonal celebration; no routine modal. Stable button dimensions across states. Prevent duplicate submissions; animations never determine outcomes or delay authoritative updates. Optional haptics only where supported. Explain insufficient energy and next steps. No invented drop rates or costs.

## 5. Farming
Use selected farm biome (cottage, tech dome, swamp hut, desert oasis) as visual identity. Consistent grid of field tiles using sheet 6. Show empty, planted, growing, needs water, watered, ripe, dormant states with subtle accessible indicators. Tap plot for contextual sheet: eligible seeds/counts; water and growth progress; harvest and crop type. Sprong strawberries, Soomer peaches, Fumble pumpkins, Winturr no crops. Respect actual growth, watering, energy and season rules; no additional crop types. Bulk actions only if already supported; otherwise propose separately. Intentional winter dormancy and links to available activities.

## 6. Town and merchants
Portrait-led shops with name, short dialogue, gold, buy/sell sections as applicable, relevant inventory, prices, quantity selector where supported, total transaction value, clear sale confirmation. Gill McReel buys fish, exaggerates catches; Rocky McPebble buys stone/jewels, pet pebble Gerald; Petunia McSprout sells seeds/buys crops, talks to plants and hates Winturr. Flavor text must not obscure transactions. Friendly empty states; no needless trips between bag and shop.

## 7. Inventory
Visual item grid, quantities, categories All/Tools/Fish/Stone and jewels/Seeds/Crops as implemented. Tap for name, description, category, seasonal availability, server-provided sale value and relevant actions. Only actual rarity/season data; no invented capacity or equipment mechanics.

## 8. Onboarding
Welcome, choose character, name, choose farm, farm name, move in (adapt to existing account flow). Featured selected portrait and farm, unmistakable border/checkmark and accessible state, reachable continuation button. Preserve passkeys and existing auth requirements. Biome flavor without implying unsupported bonuses. Contextual installation instructions, not repeated after installation.

## 9. Sleep and seasons
Preserve moon/night animation. Optional end-of-day summary of actual available fish/stone/crops/gold/energy data; warn about unwatered crops only if rules warrant. Keep sleep low friction. Clearly announce new day and season, available locations and crops. Reduced motion and skippable transitions.

## 10. Feedback
Routine: small item icon, quantity and confirmation. Rare/seasonal: brief illustrated highlight. Milestone: larger celebration only for existing achievements. Subtle balance, energy, inventory, plant/water/harvest and transaction transitions. No artificial waiting or excessive confetti.

## 11. Profile and settings
Character card with portrait/name/farm and existing progression. Separate settings (appearance, sound/motion if implemented, account, about). Technical links in About. Destructive actions separated with explicit consequences and confirmation. Admin separate from player navigation; preserve server authorization.

## 12. Mobile/PWA/accessibility
44×44 CSS px minimum touch targets; thumb reach; safe-area insets; dynamic viewport sizing; no horizontal overflow or fixed controls obscuring content. iOS keyboard/input font size, text scaling, VoiceOver, visible focus, reduced motion, pinch zoom. Pixelated rendering for native pixel assets, integer scaling where practical, reserve image dimensions. Preserve fast startup and static asset caching. Never treat stale cached API as authoritative; offline read-only states clearly labeled. No replay of economy mutations without explicit idempotent backend support. Handle ambiguous network failures with reconciliation rather than blind retries; prevent duplicate rewards, purchases and energy deductions.

## 13. Delivery phases
1. Audit routes/components; tokens/shared components; HUD/navigation/safe areas; Crossroads.
2. Farming, fishing/mining, rewards, energy-depleted states.
3. Merchants, inventory, character/farm profiles.
4. Onboarding, sleep/season transitions, accessibility/motion, PWA polish.
Small reviewable commits; working gameplay between phases. First produce plan listing existing routes/components, proposed shared components, tokens, frontend-only vs server-dependent work, risks/tests. Then implement phase 1. Provide before/after screenshots where possible, changed files, test results, limitations. Do not deploy automatically on behalf of user without following repository workflow/authorization.

## 14. Acceptance checks
Maintain coverage requirements; tests for navigation/back, selection, loading/disabled states, duplicate prevention, rewards, inventory, merchant transactions, crop states, energy, seasonal restrictions, offline/errors, destructive confirmations. Check 320/375/390/430 CSS px, browser and installed PWA; visual screenshots if tooling permits. Verify VoiceOver labels, keyboard, safe areas, reduced motion. No weakened game-rule tests.

## 15. Future ideas (not initial scope)
Peachypedia collection book with undiscovered silhouettes; seasonal calendar; town request board; farm milestones; cosmetic customization. Prioritize navigation/Crossroads, farming, fishing/mining feedback, collection book, merchants, onboarding, cosmetic polish. New mechanics require separate approval and server design.

## Evidence and limitations
Review based on supplied screen recording and architecture, not source code. Farming not shown in recording. Current UI observations: nested menus, dense header, plain navigation cards, activity art disconnected from controls, text-heavy reward feedback, functional merchant screens, large portrait grid and unused space. Wireframes and palette are proposed design choices, not measured analytics. Sample counts/costs are placeholders; replace with real state. Use supplied art rather than generic symbols wherever legible.
