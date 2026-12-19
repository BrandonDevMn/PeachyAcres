# Implementation brief

## Architecture and constraints
React + TypeScript + Vite + Tailwind PWA; Hono on Cloudflare Workers; D1 SQLite via Drizzle; SimpleWebAuthn passkeys; Vitest in frontend and Workers runtime against local D1. One Worker serves app and API. Existing CI deploys main. Maintain >=90% coverage and 100% game-rule coverage. Inspect repository conventions rather than assuming route names, schemas or transaction APIs.

## Server and data
- Add the axe, Oak Wood, four seasonal discoveries, four woodland locations and Timber using existing content registries and stable identifiers. Suggested IDs are in ART-BRIEF.md; reconcile with existing naming conventions.
- Reuse the existing fishing/mining activity abstraction or extend it narrowly. The server validates authentication, current season, location, tool ownership/equipment as applicable, energy and all other prerequisites.
- Determine reward and energy cost on the server using existing random-roll patterns. Use deterministic injected randomness in tests. Reject unavailable seasons and invalid inputs without mutations.
- Commit energy deduction and inventory award atomically using the repository's supported D1 transaction/batch mechanism. Prevent duplicate submissions and follow existing idempotency conventions. If reliable replay protection is absent, flag it rather than claiming it exists.
- Add merchant sale support with server-authoritative prices, positive integer quantities, ownership checks, atomic inventory/gold updates and authorization. Reject overselling and invalid quantities.
- Use numbered migrations only if required. Preserve existing player saves. Verify migrations against local D1 and existing data. Do not reset player inventories or balances.
- Balance proposal: compare starting axe price, energy cost, common wood yield, rare discovery probability and sale values with equivalent mining/fishing values. Present a concrete proposed table for review; reuse existing shared defaults if appropriate and clearly document any provisional choices. No numerical values were approved in this brief.

## UI and navigation
- Add The Woods to Explore/Crossroads with a pixel-art woodland icon and subtitle naming the currently open woodland. Keep the existing navigation hierarchy; accommodate the extra destination without horizontal overflow.
- Woodland selection follows existing seasonal fishing/mining patterns. Show unavailable locations with their season if the existing UI does so; never allow a client-side bypass.
- Activity screen: contextual title, season, energy, equipped axe, woodland scene, latest reward, relevant inventory and a thumb-accessible Forage button showing actual energy cost.
- Reuse activity scene, action animation and reward components. Show Oak Wood and quantity after ordinary actions; highlight seasonal discoveries briefly without blocking repeated play. Display both rewards if the server awards both.
- Disable pending actions, explain missing tools or insufficient energy, and provide appropriate navigation to obtain tools or rest. Keep button layout stable. On network errors reconcile authoritative state before retrying; do not blindly replay mutations.
- Add Timber to Peachyville with portrait, dialogue, sellable inventory, quantities and totals. Use existing merchant components and confirmation patterns.
- Include new items in Bag and relevant filters, collection book only if already implemented, and seasonal calendar only if already implemented. Do not create unrelated features.
- Respect iPhone safe areas, 44px touch targets, VoiceOver labels, text scaling, reduced motion, and pixelated artwork rendering. Keep PWA startup fast; cache static art, not authoritative mutation results. Offline actions must not be queued without explicit safe replay support.

## Implementation order
1. Audit comparable activities, content IDs, migrations, importer and UI components. Report proposed balance and any missing art or backend dependencies.
2. Implement content definitions, server rules, merchant and tests. Verify existing saves and game rules.
3. Add navigation, woodland activity screen, inventory and merchant UI using existing components. Use clearly marked temporary artwork if final assets are unavailable.
4. Import final artwork when available, verify visual states and animation, run CI checks and provide screenshots and test results.

## Acceptance tests
- Every season opens exactly its corresponding woodland; Winturr foraging works even when crops cannot grow.
- Ordinary reward is Oak Wood; each seasonal discovery can be produced by controlled RNG only in its season; test boundary rolls and existing reward semantics.
- Missing axe, insufficient energy, invalid season/location, unauthorized request and invalid quantity cause no unintended mutations.
- Successful action deducts energy and grants correct inventory atomically; failure does not partially mutate state; repeated/concurrent requests follow established safe semantics.
- Timber buys all five resources at authoritative prices, rejects overselling, updates gold and inventory atomically.
- Existing fishing, mining, farming, sleeping, season transitions and merchants remain functional.
- Frontend tests cover pending/disabled/error states, reward display, seasonal navigation, inventory updates and merchant sales.
- Test mobile widths 320, 375, 390 and 430 CSS px, installed PWA, offline behavior and reduced motion. Maintain coverage gates.

## Deliverable
Report changed files, migration requirements, balance decisions, test and coverage results, screenshots where possible, missing artwork and unresolved risks. Do not deploy directly or push to main without following the user's established approval workflow.
