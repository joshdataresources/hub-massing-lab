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

## Second pass, 2026-12-12 (built)

- **Inspect tool.** First button on the toolbar, above Building, with a divider. Its menu holds Building, Row, Block. It is the default tool and its menu starts folded.
- **Isolate and Measurements are always on**, with no switches. Every Inspect selection (building, row, block, industrial shed) is isolated, zoomed in and measured. The Measure toolbar button and the Display switches are removed. Older saves load with both on.
- **Display** keeps only the four display switches.
- **Tabs** under the header are text tabs with a blue underline, not a segmented control.
- **Panel shadows** are no longer cropped.
- **Background:** slow blue waves drawn by a shader behind the board. They hold still under reduced motion, and in the screenshot tests.
- **Ring rules** has six input columns: narrow and wide for each ring. Values that are one per ring span both columns.
- **Floors that fill the whole lot** is a number from 1 up to the ring's commercial floors, and it applies to every building type. Older saves convert "ground floor" to 1 and "commercial floors" to the ring's commercial floors. The one change in outcome: office buildings used to fill the whole lot on every floor under "commercial floors". Now they fill the number set.
- **Attribute table on the map.** The Table button on the toolbar docks the ring-zone table along the bottom of the map. It shows board values plus Blocks and New buildings counts. Tapping a row highlights that zone's blocks.

## Third pass, 2026-12-13 (built)

- **Dimensions on an inspected building**, like the zoning diagram. Inspect turns the view to a three-quarter look from the building's street, front on the left. Lines with end ticks show the street wall (street width × multiple = max, then built), the height (cap, then built), what points and corners add (dashed, up to the limit), the setback slope (dashed red), the rear yard and the floors that fill it, and the street width. Every number comes from the building's rules. Cap, slope and corner height are labelled placeholder.
- **Inspect turns off** from its pressed button or Escape. With no tool on, taps select nothing and the view still moves. Escape closes Ring rules first when it is open. Hovering the pressed button still opens the Inspect menu.
- **Arrow keys** move the board the way they point. Up and down were reversed against left and right.
- **The Block tool** rebuilds a block in another ring without asking. The Building tool still asks, because it offers a variance for one building.
- **Ring rules inputs** are laid out like the attribute table: one row per ring, one column per rule, in the table's order. Narrow and wide sit in pairs under one heading. Whole-board values sit under the table, and the result rows are per ring too.

## Fourth pass, 2026-12-13 (built)

- **Setback with points: Single, Layered, Ignore.** A switch in the Massing tab, and in Ring rules under Whole board. It decides where floors above the cap go (points, and the corner extra height when it is on). Single: the whole mass above the street wall sets back until its top meets the slope. Layered: the mass keeps its setback and the floors above the cap step back again until their top meets the slope, at least the smallest setback further. Ignore: they rise straight up, as before. Layered is the default since 2026-12-13 (it was Ignore at first). Saves from before then move to Layered once. The building, its dimensions, its card and the Ring rules drawings all follow the mode.
- **A use for every commercial floor.** The building panel has a picker for each bay of each commercial floor, top floor first: a Ring 1 building with 3 commercial floors and 3 bays has 9. Floors above the ground start as upper commercial. Storefront colors shows the picks on the board, also on commercial floors set back above the street wall.
- **Selected item panel.** A back arrow, then what is selected: Building, Row or Block. Zoom to building and Back to rules are gone. Inspect zooms on every tap.
- **Ring rules** drops its attribute table, which repeated the inputs. Lots needed moved into the result rows. The table stays on the map under the Table button.

## Fifth pass, 2026-12-13 (built)

- **Ring defaults from your table.** Street wall multiple narrow 1.5, 1.25, 1 and wide 1.75, 1.25, 1. Min wall 60, 45, 30 ft. Commercial floors 3, 2, 0. The other rules were already on your values. Saves from before then move any value still on the old default, and keep values typed by hand.
- **Street wall height: Same in each row or Each building.** A switch in the Massing tab, and in Ring rules under Whole board. Same in each row is the default. Every new building on a frontage builds its street wall to one height: the row's share of the lowest allowed wall in the row, at least the highest minimum wall. A shorter building rises to meet the wall. Buildings with the same floors match exactly. A different floor stack (the 18 ft manufacturing floor in Ring 3, or a row across two rings) can sit up to one floor under the wall, never above it. The building panel's street wall slider becomes Row street wall and moves the whole row.
- **Background.** The contour lines in the blue background are gone. The soft blue waves stay.

## Sixth pass, 2026-12-13 (built)

- **Tower box on the envelope.** A tower adds its floors (12 by default) on top of the building, whatever the cap, points or slope, and no tower limit is set in the rules. So when you inspect a tower building, a rose box shows where its tower may go: the tower's footprint, from the top of the building up to the tower on the tallest building allowed there (cap plus points). The label reads "Tower: 12 floors over the building = 380 ft at most". The zoom now frames the whole box. The Ring rules drawings still show no towers.
- **Slope follows the multiple.** The setback slope is no longer an input. It is always twice the street wall multiple, so the line runs from the street's centerline at the ground through the top of the wall. Ring rules shows it read only under "Slope, ft up per ft back", and it changes as you type a multiple. Wide multiples now match the narrow ones: 1.5, 1.25, 1. Saves still on the old 1.75 move to 1.5. The button "Cap and slope from multiples" is now "Caps from multiples".
- **Side view: the same building across the street.** The street sits in the middle, lot line to lot line, with the same building mirrored on a lot on each side. The setback lines start at the street's centerline at the ground, pass through each wall top, run solid to the cap and dashed to the cap with points, making a V. Labels: the street width, the wall (multiple × width), the minimum wall, the slope, and how far behind the wall the line reaches the cap. A 6 ft person stands on the sidewalk for scale. All six panels share one scale. To let the drawings breathe like the iso view, the levels sit inside the drawing (the cap and the cap with points over the street, the commercial floors on the right building), which frees the label column so the buildings draw about 40% larger, and the lines and fills are lighter. The building's own setback at the wall is left out of the drawing. It is in the Result table as "Setback at max wall". The iso view is unchanged.
- **Narrow street width.** The narrow panels read the board's "Narrow street width", 60 ft at both sites. On every saved board checked (live site, Chrome and the app's browser) they showed 60 ft, so the 100 ft narrow panel did not reproduce. With 100 ft wide streets (St. George) the six panels match the brief: walls 90, 150, 75, 125, 60 and 100 ft, reaching the cap 36.7, 33.3, 30, 30, 20 and 12.5 ft behind the wall. Sunset Park's wide streets are 80 ft, so its wide panels show walls of 120, 100 and 80 ft, reaching the cap 43.3, 40 and 22.5 ft back.

## Seventh pass, 2026-12-14 (built)

- **Inspect's panel docks on the left on a desktop.** As in Climate Suite, the selected building, row or block opens in a panel beside the tool rail, 360 px wide, the same size as the right column. Ring rules and Display stay on the right. The panel fits its content and scrolls inside itself. Its back arrow becomes a close button on the right of the title, since the rules are already in view.
- **Desktop only.** It docks with a mouse and a window at least 1360 px wide, which leaves 500 px for the view between the columns. On an iPad, or in a narrower window, the panel takes the rules' place in the right column as before.
- **Inspect only.** The Building tool, which places buildings without zooming, keeps its card in the right column, so the whole board stays clear to place on.
- **The zoom centers the selection between the two columns.** The view's center moves when the panel opens or closes, and the camera moves with it, so the board does not jump. In the isometric view nothing moves at all. In perspective the selected building holds still and the far background shifts a little.
- **Dimension labels fit the view.** Once its labels are drawn, the zoom backs out just enough that every label clears both columns, the top of the view and the legend. This also applies when the panel is on the right.
- The legend and the attribute table move right to clear the docked panel. The Inspect menu opens over it.

## Eighth pass, 2026-12-14 (built)

- **A bigger board keeps your layout.** Sections across and Sections deep in the Board tab used to reset the board: stations, parks, zones, streets and building edits were lost. Now they stay on their blocks, and each building keeps its height, lot group, type and storefronts. New blocks get the ring they fall in, as on a fresh board.
- **Where new blocks go.** Deep sections alternate north, then south, so the stations stay near the middle. Taking sections off removes them in the reverse order. Across grows east, inland, so the waterfront stays on the west edge. With water on the north or south side, deep grows on the dry side.
- **The waterfront carries on.** New blocks along a waterfront are industrial when the nearest block on that edge is, so the west strip runs the board's full length.
- **Sections deep goes to 6.** It was 5. Sections across stays at 5. A typed number is held to these limits.
- **The board changes when the slider is let go,** or when a typed number is entered. Dragging the slider down and back up no longer trims the layout on the way. Taking a section off drops what was on it.

## Ninth pass, 2026-12-14 (built)

- **No towers.** Points are the only way above the cap, up to 6 points at one 10 ft floor each, so the full-height building with its points is the tower. The Towers settings, the Tower switch in the building panel, the tower box and label on zoom and the tower text are gone. A save with towers on loads without them. The buildings under the towers are unchanged.
- **Points floors are translucent blue,** in the model and in the legend, so the bonus reads apart from the building under it.
- **A building that uses points fills its height.** It builds to the cap, then goes straight up with its points floors, past the slope line. It no longer draws a random height. A height set by hand on one building still holds.
- **Ignore is the default again under Setback with points.** Single and Layered stay as choices. Older saves move to Ignore once, and a later pick stays.
- **Narrow corner lots often can't reach the cap.** A corner building sets back from both streets, so on a 20 to 60 ft lot the floors below the cap run out of width, and it gets no points floors. On the default board every mid-block building that uses points gets its 6 floors (267 of 267), and 32 of 65 on corners do.
- **Points floors are as wide as the building.** They can step back from the street, by the points setback (Single, Layered or Ignore), but never from the side. On a corner the floors above the cap used to step back from the side street too.
- **Corner height is unchanged.** Corner buildings on the avenues still rise 20 ft above the cap under "Extra height on corners", with or without points. Those floors show in the same blue.

## Tenth pass, 2026-12-15 (built)

- **Sections deep goes to 8.** It was 6. The two more sections make room for an elevated train. As before, one goes on the north and one on the south, and every block keeps its buildings.
- **Elevated highways have a median and two lanes each way.** The deck still takes 70% of its street, and the lanes fill it, so they widen with "Street width under an elevated highway". Where two highways cross, the median and the lane lines stop, so the junction is open.
- **Your Sunset Park board is saved** in `docs/boards`, as the app stores it.

## Eleventh pass, 2026-12-15 (built)

- **Export is in the app.** The Display panel has an Export button for the board as an SVG or a PNG. Ring rules has Download SVG for all six drawings, and a small SVG button on each one. It came from the `claude/svg-export-66dee9` branch, applied here by hand, so that branch does not need merging.
- **The SVG matches the screen again.** Points floors are see-through, with the roof under them lit. Long decks are cut where they cross, so lane lines and rails no longer disappear under their own deck.
- **Elevated rail has two tracks.** Rails run the length of the line and ties sit under them. Where two lines cross, the rails carry on and the ties stop. The sizes are shares of the deck, a look, not measurements.
- **A station can be elevated from its own panel.** Tap its pin and turn on Elevated. It gets a platform and a roof on each side of the rail line at its corner, and turns to run along that avenue or street. With no line there it stands on a short deck of its own, and the panel says so. Its pin points at the roof.
- **Dragging an elevated station keeps it elevated.** Before, a drag put it back on the ground.

## Twelfth pass, 2026-12-15 (built)

- **The attribute table has every building rule.** Each ring row now lists the same rules as Ring rules in the same order, then holdouts, then what the rules add up to: lots needed, street wall built, setback at the max wall and tallest with points. Under it, Whole board lists the rules with one value for the board, from Ring rules and from the Massing and Uses tabs. It is read only. The columns come from one list that Ring rules uses too (`src/ui/ring-cols.js`), so a new rule shows up in both.
- **It stays inside its panel.** The rules scroll sideways while the ring names stay put, and the panel stands clear of the color legend when that takes a second line.
- **Every commercial floor has shop types.** Upper commercial and Vacant are gone as types. Floors above the ground draw from the same mix. Bays set to Vacant by hand in an older save go back to the mix. Floors of homes stay plain, and office and manufacturing floors keep their own color.
- **Neighbors of one type join into one shop,** along the street and up the building, but not across two buildings or a setback.
- **No doors.**

## Thirteenth pass, 2026-12-15 (built)

- **Points are picked for each building.** The building panel has a Points stepper, from 0 to the points the board has, in place of the Uses points checkbox. Each point is one 10 ft step above the cap.
- **Picking a number fills the building to its cap,** even at 0, because points start there. It also replaces a height set by hand. Setting the height afterwards can still stop the building short, and the panel says so. It also says when the setback and rear yard leave no room for every floor, which is common on narrow corners.
- **Back to the ring rules** clears the pick along with the other changes to that building.
- Buildings nobody picked for are as they were: the share set on the Massing tab uses every point. Older saves with the checkbox on or off still mean all or none.
- **Your Sunset Park board is saved again** in `docs/boards`, now 8 deep with the train and stations. The 6 deep copy is still there.

## Fourteenth pass, 2026-12-15 (built)

- **The app opens with the Sunset Park board.** It is `src/state/start-board.json`, exactly as the app saved it, also kept in `docs/boards`. To open with a newer one, save that board over the file. Only the board counts: the open tab, the tool and what a tap selects start as they always did.
- **Nobody loses a board.** A first visit gets it. Someone who only looked before has the plain board saved without choosing it, so they move to it. A board with anything changed on it stays.
- **Reset goes back to it** too, since it is the board the app starts with.
- **`?board=plain`** on the address opens the plain 4 deep board. The tests use it, so a new starting board does not touch them.

## Fifteenth pass, 2026-12-16 (built)

- **An NYC Ferry waits at the last pier on the west water.** On the Sunset Park board that pier is at the end of the elevated train line. The boat is simple shapes with windows, white with blue bands, next to a floating dock with a gangway, six piles and a shelter. It comes and goes with Water on the west side, like the piers.
- **The sizes are published ones.** The boat is 85.3 by 26.3 ft. The barge is 35 by 90 ft, the gangway 76 by 8 ft and the piles 3 ft wide, from the 2026 design for the Hunters Point South landing. Heights, decks and windows follow a picture, a look, not measurements. At true size it is small on the whole board, so zoom in to see it.
- **It is in the SVG and PNG exports,** as its own group in the SVG.

## Sixteenth pass, 2026-12-16 (built)

- **A tap on a train or highway finds the one you see.** Before, a tap looked for the street on the ground behind the deck. With the deck 60 ft up, taps near an avenue missed the line, added a new one on the avenue, or turned a highway into rail. Now the tap goes to the deck itself, with some slack when it is thin on screen.
- **Lines can be selected.** With Inspect, tap a train or a highway to open its panel: where it runs, how long it is, and Remove this line. The Delete key removes it too. A tap on an elevated station with no line opens that station.
- **Lines drag.** A selected line drags to another street from anywhere on its deck, or from the blue dot in its middle. It skips streets that already have a line. Every station on a rail line moves with it, on the ground or elevated. A station stays when its new corner already has one.
- **Lines have a length.** Drag the white dot at either end. It snaps to quarters of a block and stays at least one block long. An end at a corner runs 130 ft past it, so a station there sits on the line whole. Run edge to edge puts it back. An end left at the edge of the board stays there when the board grows.
- **With Elevated rail or Elevated highway picked in Features,** a tap on a street adds a line, a tap on a line of that kind removes it, and any line of that kind drags. The other kind opens instead of changing.
- **Removing a train line brings its elevated stations down,** unless another line holds them up, so no loose pieces of track are left behind.
- A short highway still widens its whole street, because streets are one width from edge to edge.
- Where lines start and stop is saved as `elevEnds`, next to `elev`. Older saves open as before, with lines from edge to edge.
