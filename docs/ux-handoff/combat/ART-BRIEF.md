# Original combat artwork request
Match existing cozy retro pixel art: dark brown outlines, warm colors, no text, no gore. Use existing art-kit importer conventions; inspect templates before generating final sheets. Suggested native 48×48 sprites, 4× nearest-neighbor display, max 32 colors per sprite, pure #FF00FF outside sprite (converted to transparency by importer). Larger sprites only if existing pipeline supports them.

Enemy sprites: Rattlebones (friendly spooky skeleton, rusty sword), Pond Serpent (curled teal aquatic snake, expressive eyes, small water ripples), Sasquatch (shaggy brown giant, oversized feet, surprised expression). Each faces down-left toward player. For each: idle, attack, hit reaction, defeat (non-graphic, e.g. retreat or collapse into harmless bones). Maintain anchor, scale and palette across frames.

Player: lower-left, back/three-quarter view facing up-right. Prefer selected avatar identity. Audit existing portraits: they may not support full-body sprites. MVP can use a generic farmer battle sprite with selected portrait in HUD, explicitly disclose this compromise; request matching battle sprites for all selectable characters as follow-up. Player frames: idle, attack, hit, item use, retreat. Do not imply player owns a sword unless approved; use simple activity tool or neutral attack animation consistent with existing rules.

Backgrounds: reuse existing seasonal pond, tunnel and woodland scenes if composition permits; otherwise request battle variants with clear lower-left and upper-right staging areas. Keep camera fixed, no text. No need to redraw all 12 seasonal backgrounds for MVP. Optional UI icons: attack, item bag, run boot, health. Use existing icons where available.

Developer should produce exact numbered art templates and manifest after inspecting importer. This package contains a wireframe, not final sprites.
