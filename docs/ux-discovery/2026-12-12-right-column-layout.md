# Right column layout: brief

Status: agreed direction, not built. 2026-12-12.

## Problem

The right column mixes three kinds of controls (settings, on/off switches, one-off actions) and several heights compete for one scroll. It is hard to tell what is a setting, what is a view switch and what changes the board.

## Structure: three zones

1. **Header, fixed.** Same background as the rest of the panel (the glass surface over the blue page, no separate white or blue fill). Title "Hub Massing Lab" and a solid blue (`#437efc`) Ring rules button. Board stats are removed.
2. **Settings, the only part that scrolls.** Tabs: Board, Lots and streets, Massing, Uses. Settings only, no actions. Placeholder tags stay on every control.
3. **Display, fixed at the bottom.**
   - Building, Row, Block switch (small)
   - Isolate selection
   - Measurements
   - divider
   - Zone volumes and use colors
   - Storefront colors
   - Zone outlines on the ground
   - Street and block dimensions

   Titles only, no descriptions. None of these carry a placeholder tag.

## Left toolbar

After Streets, one divider, then Clear, Reset, Shuffle. Reset gets a confirmation like Clear. Randomize in Infill is removed because Shuffle does the same thing (both re-roll the seed). Zoom in and out shrink to fit 1440 × 800.

## Visual rules

- No all-caps text anywhere. Remove every `text-transform: uppercase` (11 rules: control labels, card field names, table headers, stats, eyebrow, pop-up titles, Ring rules group rows and attribute table title). Text shows as written, in sentence case.
- Every switch is small: short grey track, selected option in white. This covers tabs, Building / Row / Block, Ring rules Side / Iso, Street wall set by and Commercial set by. Checkboxes become small switches.
- US spelling for "colors".
- UI copy: plain, short, no em dashes, no semicolons.

## Storefront mix

Rename it "Storefront types". It is the table of placeholder weights that picks a type for each ground-floor storefront. Show it in the Uses tab, only when Storefront colors is on.

## Checks

- New e2e screenshots for each tab and the fixed Display at 1440 × 800 and iPad. The layout test checks that only the settings zone scrolls.
- The existing flows (Building tool, drag, zoom to building, Ring rules, Clear, reload) keep passing.
- Review afterwards with `ux-superpowers:ux-validate` and a fresh-eyes screenshot review.
