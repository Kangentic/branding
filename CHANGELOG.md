# @kangentic/branding Changelog

<!-- releases -->

## [v2.19.0] - 2026-12-06

### Features
- Redraw `agent-paused`'s bars so they render crisp at 16px (ea93437, Kangentic
  #1366). **One file changes in `assets/`**:
  `assets/activity/agent-paused.svg`. `activity.json`, `activity.css`, the ring
  and the other fourteen marks are byte-identical. Signed off 2026-12-06.
  - The bars are now 3 units wide, 9 tall and 3 apart, at x 7.5 and 13.5. They
    were 2 wide, 8 tall and 4 apart, at x 8 and 14.
  - At 16px on 1x and 2x each bar is a solid 2px column with a 2px gap.
  - At 16px on a 1.25x or 1.5x screen the bar edges are soft.
  - A consumer that asserts the old bar positions in a test updates them with
    the bump.

### Other
- Scope `agent-paused`'s measured distances to the review round each came from
  (d3cbb54).

## [v2.18.0] - 2026-12-06

### Features
- Ship `agent-paused` for the desktop sidebar's paused count and the card's
  Paused footer (e043a3d, Kangentic #1366). **One new file in
  `assets/activity/`** and one additive entry in `activity.json`; the other
  fourteen marks, `activity.css` and every earlier entry are byte-identical. The
  `agent-working` ring, closed and still, with two bars: state `paused`, tone
  `rest`, silhouette `ring`, floor 12px. Signed off 2026-12-06.
  - Draw it in your muted tone. A surface that counts agents draws it as its own
    count after idle and working, never folded into the idle count.
  - It is not the pause button, which stays `control-pause-*` on the wider
    control ring.
  - At 12px on a 1x screen every edge of the ring and both bars is a whole
    pixel. At 16px on 1x and 2x the bar edges are soft.
  - Desktop: add `agent-paused` to `ACTIVITY_MARK_NAMES` and `RAW_MARKS`.
  - Phone: add `agent-paused` to the synced marks when a phone surface draws it.
  - Website: the file and the manifest entry arrive with the bump.

### Other
- State `agent-paused`'s measured distance from the pause button, 0.51 to 0.62,
  in place of a rounded range, and record that it is not an agent at rest
  (b2fa31f).

## [v2.17.0] - 2026-12-06

### Features
- Ship the Desktop, Mobile and Website app marks (9e60084): a monitor, a phone
  and a globe, for any surface that names one of the three apps. Signed off
  2026-12-06.
  - `assets/ui/app-{desktop,mobile,website}.svg`: bare `currentColor` glyphs,
    for surfaces that tint them.
  - `resources/web/app-{desktop,mobile,website}.svg` and `-64.png`: cream on the
    rust disc, for `<img>` surfaces such as Umami's `FAVICON_URL`. Never tinted.
  - Floor 16px, the smallest size reviewed. At 16px on a 1x screen the phone's
    walls are soft; they are sharp at 2x.
  - `ui.json` gains three entries with `kind: "app"` and a `lockup` block. Only
    `kanban` has `rasters`, so check for each key. `kanban`'s own entry,
    `kanban.svg` and the iOS tab rasters are unchanged.

## [v2.16.0] - 2026-12-05

### Features
- Ship `workflow-idle` and `workflow-working` for the desktop app rail's
  Workflows item (1278ac1, Kangentic #1351). **Two new files in
  `assets/activity/`**, and two additive entries in `activity.json`; the other
  twelve marks, `activity.css` and every earlier entry are byte-identical, and
  the default motion stays `spin`. Two 8 x 8 boxes joined by an elbow, 18 x 18
  on the indicator keyline, following lucide's `workflow` proportions with the
  set's own path data. `workflow-working` holds the boxes and blinks only the
  connector with the existing `kng-activity-blink`, as `terminal-working` does
  its prompt. **Needs you is no third mark:** draw `workflow-idle` in your
  attention tone, still. `workflow-idle` is the first `-idle` mark whose
  manifest tone is `rest` rather than `attention`, because the rail item is grey
  while nothing runs, and its `role` says how needs-you is drawn. Floor 12px.

### Other
- Correct two claims in the workflow record, found by checking them against git
  history and the page's measurements (7d42002).
- State what the bite test and the lucide line actually show (913fcd6).

## [v2.15.0] - 2026-11-22

### Features
- Ship the priority meter contract (d7e5230, Kangentic #1160). The desktop app,
  its web demo and kangentic-mobile can now draw one priority meter from this
  package instead of each keeping its own. **A new `assets/priority/` folder**,
  built from kangentic #1160's Design canvas and branding #24's Design round,
  both signed off 2026-11-22. The meter is a **rule, not a fixed glyph**: users
  rename and extend the priority scale, so the bar count follows it.
  - `meter.json`: one bar per level above the scale's bottom entry, lit up to
    the task's level, a level past the end lighting every bar. Each bar is 3px
    wide and 10px tall, 2px apart, with a 1px corner radius, so the default
    scale draws 18 by 10. Lit bars are at full strength, unlit bars at 0.3, and
    every bar of level 0 at 0.45. The rules ship as expressions, with 18 worked
    example rows across scales of 1, 2, 3, 5 and 7 levels that a consumer's
    tests can assert against, plus placement, level 0 and accessibility
    guidance.
  - `meter-0.svg` to `meter-4.svg`: the default scale (None to Urgent) in
    `currentColor`, one `<rect>` per bar, `fill-opacity` on the unlit bars.
    **These are a reference, not what every consumer renders.** The phone draws
    Views from `meter.json`: its activity renderer strokes a rect with no `fill`
    attribute as an outline and reads no `fill-opacity`.
  - **Bars snap to whole device pixels.** Drawn at plain 3px, the four bars come
    out unequal at 125%, 150% and 175% display scaling, because a renderer rounds
    each edge on its own (measured in Chromium: 4 4 4 3, 4 5 4 5 and 6 5 5 5).
    Round the bar width, the gap and the height once, half up, and give every
    bar those values: the same capture paints 4 4 4 4, 5 5 5 5 and 5 5 5 5.
    `pixelSnap` in `meter.json` states the rule and tabulates nine display
    scales. On the phone it is `PixelRatio.roundToNearestPixel`.
  - **The meter has no color of its own.** It is `currentColor`, tinted with the
    level's own color as its user picked it. A level past the end of the scale
    takes the consumer's fallback gray.
  - `maxLevels` is 7 (six bars, 28px). A consumer that lets a user add levels
    stops there. Kangentic's Priorities popover does not enforce it yet, so that
    is a follow-up in kangentic. A scale that is already longer still draws by
    the rule.
  - On a card the meter sits in the title row: title, #N, the meter, then the
    corner glyph. A card draws nothing at level 0 and keeps no slot for it.
  - Where each consumer draws the meter stays with that consumer. Adoption is not
    tracked in this repo: kangentic's `PriorityMeter.tsx` can import its numbers
    from `meter.json`, and kangentic-mobile can replace its flag pill with the
    meter, on their own schedules.
  - New `PRIORITY` invariant check, a `priority-meter-geometry` rule holding the
    decision history, and `npm run gen:priority` in CI, the publish workflow and
    the four skills that list the generators. `gen-priority.mjs` also takes a
    review-only switch, so a Design card can render its page without writing
    `assets/`. The README has a section and an example.

## [v2.14.0] - 2026-11-17

### Features
- Ship the demo pointer's dot and click (4886709, Kangentic #1096). The hero on
  kangentic.com and the app's web demo now draw one pointer from this package
  instead of each keeping a copy. **A new `assets/pointer/` folder**, built from
  app #1096's Design canvas, signed off 2026-11-17.
  - `pointer.svg`: the dot, an 8px core and an 18px halo. `currentColor`, so the
    consumer tints it cream over a dark ground and ink over a light one. **There
    is no aura**: the hero's 30px breathing aura is dropped, the hero's included.
  - `pointer-ring.svg`: the ring one press leaves, a 1.5px hairline that runs
    from 18.72px out to 72px and stays where the press landed.
  - `pointer.json`: the click as data in the shape `element.animate()` takes
    (the core's squash to 0.7, the halo's pop to 1.5 in 160ms and back in 320ms,
    the ring's growth and fade), the cream and ink weights, the rule for picking
    a tone (cream below a ground luminance of 0.4, crossfaded over 120ms), and
    the held press for a drag. **No CSS file ships**: the hero's click sits
    inside an 8s beat and the demo animates from script, so neither could use
    one.
  - Every length is in page pixels. A frame its host shows at scale `s` divides
    them by `s`, and that includes the ring's stroke, which is
    `non-scaling-stroke` and so needs `1.5 / s` set by the consumer.
    `pointer.json` names this under `units`. The README has an example.
  - Where the pointer goes and when stays with each consumer: the hero's beat in
    `DemoPointer.astro`, the demo's travel and drags in `demo/choreography.ts`.
  - New `POINTER` invariant check, a `pointer-geometry` rule, and
    `npm run gen:pointer` in CI, the publish workflow and the four skills that
    list the generators. kangentic-mobile is unaffected: its sync script reads
    only `assets/mascot/` and `assets/activity/`.

### Other
- Add a Design column and the sibling boards' turn-end automations to the board
  (f01049e).
- State the `npm view` lag as it was observed in the release skill (7fd4c66).

## [v2.13.0] - 2026-11-05

### Features
- Add the `agent-stopped` activity mark and quarter the `agent-approval`
  shield (34aaa8b, Kangentic #994). **The set goes from eleven marks to
  twelve, and from seven silhouettes to eight**, so a consumer that documents
  the count should update it.
  - `agent-stopped`: a pennant for a card the board has stopped. The agent
    finished, and nothing will move the card until a person acts, because an
    automation spent its run limit or a review step is one only a person can
    do. Nothing went wrong, so it is not a failure mark. Amber, static,
    `currentColor`, 18 wide. It has no ring, fill or centred glyph, so it
    cannot read as `control-stop-idle`.
  - `agent-approval` now has two opposite solid quarters, so it separates from
    the `agent-question` bubble at a glance. **Its outline is unchanged byte
    for byte**, so the look changes on a package bump with no code change. It
    is now the heaviest amber mark, about 40% more rendered ink than the
    envelope.
  - The solid quarters are overlapping strokes in one path, not a `fill`,
    because kangentic-mobile's `syncBranding.mjs` throws on a path that carries
    its own fill. Against a true fill there are no seams at any size.
  - A surface that counts agents (a sidebar row, a monitor summary) keeps ONE
    idle count drawn with `agent-idle`, as before.
  - Desktop: add `agent-stopped` to `ACTIVITY_MARK_NAMES` and `RAW_MARKS`. The
    quartered shield arrives with the bump alone. `activity-mark.test.ts` pins
    the shield outline with `toContain`, so it stays green and no longer guards
    the whole mark.
  - Phone: add `agent-stopped` to the synced marks. The shield updates after
    `syncBranding` runs.
  - The `ACTIVITY` gate now fails any shipped mark whose path, circle or
    polygon carries its own fill or stroke. Verified to bite by shipping a
    filled path on purpose.
  - Both activity zoom sheets now rasterize before enlarging. They called a
    one-step `sharp(svg).resize()`, which re-renders the vector, so they never
    showed real pixels. Earlier rounds were signed off with the true-size bands
    beside those sheets.
  - Every candidate from this round stays declared in `lib/activity.mjs` with
    its dated reason, and the review page is
    `exploration/activity/stopped.html`.

## [v2.12.0] - 2026-10-29

### Features
- Add the `agent-question` and `agent-approval` activity marks (a05bab0),
  taking the set from nine marks to eleven. An idle agent is in one of three
  states, and all three drew the same amber envelope (GitHub #452). Each now
  has its own mark, told apart by outline alone so it holds at the 12px
  sidebar size, all static, `currentColor`, in the attention amber:
  - `agent-question`: an empty speech bubble. A pick-an-option question is
    waiting. An agent wait whose kind is not reported also takes the bubble.
  - `agent-approval`: a crested shield, 18 wide and 20 tall. A tool approval
    prompt, or a plan waiting to be approved. It is the one indicator taller
    than the 18 slot, by a unit at the peak and the point, a recorded
    overshoot. Its proportions follow lucide's `shield`, redrawn in this set's
    own arcs with no path data copied (`THIRD-PARTY-NOTICES.md`).
  - `agent-idle` keeps its envelope geometry. Its `activity.json` `role` moves
    from "needs you" to "turn finished; the idle count".
  - A surface that counts agents (a sidebar row, a monitor summary) keeps ONE
    idle count drawn with `agent-idle`, covering all three kinds. A split count
    does not fit the row, and a bubble-only count would leave approvals out, so
    no counting mark was added.
  - Consumers adopt the new names themselves: add `agent-question` and
    `agent-approval` to the desktop's `ACTIVITY_MARK_NAMES` and the phone's
    `ACTIVITY_MARKS`. Each is a single stroked `<path>`. Until a consumer
    adopts them, `agent-idle` still covers all three states.
  - The `ACTIVITY` gate now bounds `<path>` outlines exactly (absolute M, L, H,
    V, Z and circular arcs, the latter from their centre) and reports anything
    else as unverifiable. Verified to bite on a mark off the pixel lattice, an
    outline with curves it cannot measure, and a corner arc bulging past the
    keyline.
  - Every candidate from six review rounds stays declared in
    `lib/activity.mjs` with its dated reason.

### Other
- Forward `CONTEXT7_API_KEY` to the context7 HTTP endpoint (c87af84)
- Serve context7 over HTTP instead of npx (766ba25)
- Add a Release column after Merge that runs `/release` (08b7993)

## [v2.11.0] - 2026-10-12

### Features
- Add the App Store product-page art and make the Play feature graphic
  store-safe (da8125a). New in `resources/mobile/`:
  `ios-appstore-header-3840x1646.png` (the 21:9 header) and
  `ios-appstore-search-3840x2560.png` (the 3:2 search-results art), for App
  Store Connect's "Header and Search Results" tab. Both are flattened (no
  alpha, which both stores reject) and set the feature graphic's lockup at 2x.
  The lockup now lives in `lib/feature-graphic.mjs` as `lockupSvg(k)` at an
  integer multiplier, so the Play graphic (1x) and both App Store files read
  as one family.
  - **The stack copy changed on all three store files** to NO ACCOUNT / E2E
    ENCRYPTED / 100% LOCAL (`STORE_LINE`). Both stores bar price claims in
    this art, so "$0 FOREVER" could not stay; the CLI count also went stale
    with every new CLI, and this art sells the mobile app. The social image
    keeps the "15 AGENT CLIS" proof line. Adds U, Y, P, D to the 5x7 font.
    **The Play feature graphic changed: re-upload it to Play Console.**
  - The App Store art-safe boxes are third-party readings of Apple's
    templates, not Apple figures, and the header has 7px of slack. Check both
    files in App Store Connect's Preview before the first upload. Filling the
    Search Results slot replaces a listing's screenshots in App Store search.
  - Apple's 16:9 universal (5244x2950) is not shipped: its safe box only fits
    a 1x lockup, so the two dedicated files cover both slots at full size.
  - New `STORE` check in `npm run check`: reads each store PNG's header for the
    exact slot size and colour type 2 (no alpha, no tRNS), and asserts the
    stack fits under the wordmark and every App Store lockup sits inside its
    safe box.

### Other
- Let /release run from a task worktree as well as main (a9aaa2e).
- Migrate column commands to onEnter automations (9a3a164).

## [v2.10.0] - 2026-09-16

### Features
- Bump the pixelfont proof line to 15 agent CLIs, add the 5x7 "5" (22be79c).
  Goose CLI landed as the fifteenth agent adapter on the desktop app's main
  branch (Kangentic/kangentic#416), whose agent registry now registers 15
  adapters (recounted against that repo, not assumed). Both surfaces the
  constant feeds move together: the Play feature graphic and the social
  image. The new "5" is the classic round-bowl form, picked from three
  rendered candidates; every glyph in the font is 5 columns wide, so "14"
  and "15" set at the same 11-unit advance and neither composition shifts a
  pixel beyond the digit itself.

## [v2.9.0] - 2026-08-16

### Features
- Bump the pixelfont proof line to 14 agent CLIs, add the 5x7 "4" (d582244).
  Grok Build and Antigravity CLI landed on the desktop app's main branch, and
  its agent registry now registers 14 adapters (recounted against that repo,
  not assumed). Both surfaces the constant feeds move together: the Play
  feature graphic and the social image. The new "4" is the open-top diagonal
  form, picked from three rendered candidates; every glyph in the font is 5
  columns wide, so "12" and "14" set at the same 11-unit advance and neither
  composition shifts a pixel beyond the digit itself.

### Other
- Run the board's Planning and Executing columns on Fable 5 (02145d8).

## [v2.8.1] - 2026-08-07

### Fixes
- Blink the whole terminal prompt, not the bar alone (cd7b0a2).
  **`terminal-working` changes again**, one release after 2.8.0 introduced the
  blink. If you have not adopted 2.8.0 yet, go straight to this.

  2.8.0 put the chip's working state on a blinking prompt BAR. It was reported
  illegible within the hour, in the consumer's project sidebar, which is where
  this mark actually lives at 16px. The report is measurable: the bar is 4
  units, so it draws 2.7px at a 16px render, against the 15.6px of perimeter
  the march it replaced put in motion. A sixth of the moving ink, placed on the
  smallest element in the mark. The whole prompt is 11.8 units, 7.9px.

  Only the grouping changed - no geometry moved, and every other mark is
  byte-identical:

  ```diff
  -<rect .../><path d="M7.5 9.5 L10.5 12 L7.5 14.5"/><g class="kng-blink"><path d="M12.5 14.5 H16.5"/></g>
  +<rect .../><g class="kng-blink"><path d="M7.5 9.5 L10.5 12 L7.5 14.5"/><path d="M12.5 14.5 H16.5"/></g>
  ```

  **Why not blink more.** The outline, or the whole mark, moves considerably
  more ink (44.6px and 52.4px), and both were rendered side by side at 16px
  before being rejected. Both fade the glyph as a whole, and the consumers
  encode state in TONE: a working terminal in the active token, a resting one
  muted. A whole-mark fade therefore makes a working terminal periodically read
  as a resting one, so the motion would fight the colour channel it is meant to
  complement. Holding the outline at full strength prevents that.

  **The process defect, recorded because it is the reusable part.** The bar was
  judged at 88px, where it draws 14.7px and reads perfectly well. This set
  already had an answer for that: `gen:activity` emits `_isolation-*.png` and
  the 14/15/16px pixel-truth zooms precisely because a candidate reviewed only
  at review size is unreviewed. That rule was written about FORM; it applies to
  MOTION identically. Now stated in `chip()`'s doc comment.

  Internal: the `chip()` option is renamed `cursor` -> `blink` and the mark
  field with it, since it no longer carries a cursor specifically - it carries
  whatever the blink primitive rides.

## [v2.8.0] - 2026-08-07

### Features
- Put every working mark's motion on a composited property (d3c8cb3).
  **Two marks change how they move, and one of them changes how it looks.**

  `stroke-dashoffset` is a paint property, so Chromium cannot composite the
  march: a marching mark stops producing frames for exactly as long as the
  consumer's main thread is blocked. The desktop app measured 194 renderer
  stalls in 3.6 hours, worst 703ms, and the indicators visibly hitched every
  time. Measured in the shipping runtime (Electron 41, Chromium 146) via CDP
  `Page.startScreencast`, which is pushed from the compositor, against a 4000ms
  main-thread block with a rAF witness confirming the block landed: an HTML
  rotation produced 349 distinct frames during the block, an SVG `<g>` rotation
  355, and the dashoffset march ZERO.

  Which composited primitive a mark can take is decided by its geometry, not by
  taste. To travel a dash along a perimeter, a transform has to map the shape
  onto ITSELF while advancing arc length, which is the shape's symmetry group.

  - **`agent-working`, `control-pause-working`, `control-stop-working` now
    rotate** (`.kng-spin` instead of `.kng-march`). No visual change: a circle's
    symmetry group is continuous, and with `pathLength` normalizing the
    perimeter to 100 a dash-offset shift of d is exactly a rotation of d percent
    of 360 degrees. Verified by pixel diff across eight phases rather than taken
    on trust - 0 to 2.2 percent of ink differing once edge antialiasing is
    averaged out. Geometry, dash and period are untouched.
  - **`terminal-working` is redrawn**: a SOLID outline whose prompt bar blinks
    (`.kng-blink`, a new `opacity` primitive), instead of a `65 35` dash
    travelling the perimeter. A rounded square's symmetry group is discrete -
    four 90 degree rotations, nothing between - so no transform can travel a
    dash around it at all. Its `reducedMotion` changes from `drop-dash` to
    `static`, which is not a behavior change at rest: `drop-dash` already
    resolved this mark to byte-identical geometry with `terminal-idle`, so the
    two states have only ever differed by tone with motion off.

  Rejected before redesigning the chip, recorded so they are not re-tried: a
  rotating mask (a rigid boundary sweeps at constant ANGULAR rate, and the chip
  runs 9 units from centre at a side midpoint to 12.73 at a corner, so the gap
  would stretch and shrink about 41% per lap); N dash segments crossfading
  opacity (quantized with `steps()`, a comet tail with a linear ramp, and N
  composited layers per mark on a glyph that renders at 16px); and giving the
  chip the ring silhouette (collides with `agent-working`, which shares its
  sidebar row, and with the control marks, which are already ring-plus-interior).

  **Adopting consumers:** the marks are `currentColor` and same-size as before,
  so a straight version bump is enough for the three rotating marks. A consumer
  that implements only `march` and `spin` degrades gracefully on the chip - it
  renders as a solid outline with a static prompt, which is its correct rest
  form. To get the blink, honor `motion: "blink"` from `activity.json` or the
  `.kng-blink` class from `activity.css`. Anything asserting
  `terminal-working`'s `65 35` dash or its `drop-dash` strategy needs updating.

  Also: `SPIN_MS` is now `MARCH_MS` (1400ms), so every primitive shares one
  period and marks of different primitives stay in lockstep in a shared row.
  `transform-box: view-box` is written out on `.kng-spin` rather than inherited,
  so a dashed arc's px origin cannot resolve against its own fill-box and wobble
  instead of spinning. `.kng-march` still ships but no mark uses it. And
  `motion.default` in the manifest is now DERIVED from the shipped marks rather
  than a literal, reporting `null` at a tie - it read `"march"` while three of
  the four working marks rotated, which is the record drift this repo's gates
  exist to stop.
- Redesign the Play feature graphic on the rust ground (5a60686).
- Bump the pixelfont proof line to 12 agent CLIs, add the 5x7 "2" (497d353).

## [v2.7.1] - 2026-07-31

### Fixes
- Pixel-hint the needs-you envelope so the indicator band renders crisp (257ac40).
  **`agent-idle` changes shape: the box goes from 18 x 14.4 to 18 x 16**, so its
  y edges move from 4.8 / 19.2 onto 4 / 20. Everything else is byte-identical.
  Adopting consumers should re-run their branding sync and update any pinned
  height; the flap angle (120.4 degrees), the 18 ink width and the keyline are
  unchanged.

  The reported defect was that the marks render softer than the icon-library
  glyphs beside them at 14, 15 and 16px. Measured, it localizes to one mark: at
  a `devicePixelRatio` of 1 the ring and the chip both score 1.92 on the edge
  softness scale, which is exactly what any library glyph on an 18 box scores,
  so they were already at parity. The envelope was the single outlier at 1.95
  against the 0.92 of the 20 x 16 Mail glyph it replaced. That glyph sat at
  y 4 / 20, already on the pixel lattice, and the uniform 0.9 scale that
  correctly restored its flap angle in 2.6.0 moved it off. 18 x 16 lands back on
  y 4 / 20, so it reproduces the replaced glyph's edges on this set's own
  18 keyline.

  **What it costs, recorded rather than argued away:** the aspect drops from
  1.25 to 1.125, and the 2026-07-29 finding that this reads squat beside the
  ring is not overturned, only outweighed. Enclosed area goes from +0.5% to
  +11.8% against the ring, and the task card swaps idle for working in place,
  so the swap was reviewed rendered before this was accepted. A sweep of every
  height from 12 to 18 established the trade is structural: sharpness at 1x and
  the reference mail aspect pull in opposite directions on an 18-wide box.

  Scope it honestly: the effect is largest at 100% display scaling and shrinks
  as `devicePixelRatio` rises. At 2x the withdrawn box scores identically to the
  promoted one in every cell.

  `ACTIVITY` now asserts every outline extremum is an integer, which catches a
  class byte-equality structurally cannot (a regenerated geometry change is
  byte-correct by construction). Verified to bite. The indicator keyline span is
  now a written-out literal like the control span already was; derived, it was
  not merely tautological but inverted, catching the one mark that does not
  derive from `INK_BOX` and missing all four that do.

- Hold the gate's own roster to its records, and correct the claims measurement
  falsified (a2d196e). Adds the `RECORD` check, which derives the registered
  check list from the checker's `order` array and fails any record that
  enumerates it staler. It was added after three such records had each drifted:
  the checker header named six of nine, `CLAUDE.md` named five in one place and
  three in another, and `ci.yml` named a different five. Verified to bite in
  both directions.

### Records
- The review sheets now cover the whole 14/15/16 indicator band rather than one
  size, print the softness matrix across four display scalings, and carry the
  16-unit second master as a rendered comparison (257ac40). Five drifted records
  fixed in the same pass: the task card was documented at 14px and renders at
  16; the surface map named the wrong sizes; **15px appeared nowhere in this
  repo** while three desktop surfaces render indicators at it, which is why that
  band had never been reviewed; the mark table said "five marks", listed eight,
  and the set is nine; and the README described an 18x18 ink box the envelope
  has not filled since 2.6.0.
- Name the CI gate the records understate (2e87767). The rules described `npm
  run check` and the determinism gate as review or local pre-flight steps when
  both actually run in CI on every pull request and every push to `main`, and
  are required to merge. Each rule now names the strongest rung its enforcement
  actually reaches.
- Retire the pre-CI branches in the workflow skills, and record `/release`'s
  admin-push dependency (2809144). The release pipeline pushes directly to a
  protected `main`, which succeeds only because admin enforcement is off; that
  dependency is now written down along with the recovery path if it is ever
  turned on.

**Consumer note.** `agent-idle.svg` is the only shipped asset that changes in
this release. Both the desktop app and kangentic-mobile declare `^2.7.0`, so
they pick this up on their next install without a deliberate bump. Desktop pins
the envelope's height in `tests/unit/activity-mark.test.ts` and that test will
fail until it is updated; mobile needs `npm run sync:branding` re-run and the
regenerated output committed, or its lint job fails on drift.

## [v2.7.0] - 2026-07-29

### Fixes
- Ship the frame mount set consumers need for reduced motion (bd9b884).
  `animations.json` now carries `mountFrames` per sequence: the played clip
  PLUS the frame the sequence rests on. It previously told a consumer which
  frames a sequence PLAYS but not which it must MOUNT, and `running-loop` and
  `waiting-loop` both rest on `rest` without ever naming it in their clip, so a
  consumer following the README mounted only the played poses and rendered
  NOTHING AT ALL under `prefers-reduced-motion`. That shipped in 2.5.0 and
  2.6.0. **Adopt `mountFrames` when mounting frame divs**; `clip` remains what
  to play. Additive and backward compatible, so upgrading breaks nothing, but
  a consumer that does not adopt it keeps the reduced-motion bug. The
  `ANIMATION` check now asserts the set, and CI runs `npm run check` on every
  push. Verified to bite: stripping `rest` from `running-loop` reports
  `mountFrames is [step-a,step-b], must be [step-a,step-b,rest]`. The mount
  contract was wrong in four places (README, the `animations.css` header,
  MOTION.md and `sprite-drafting`) and is corrected in all of them.
- Render the tints the review sheet promises, correct the keyline claims
  (0c96c51). Record-fidelity only: no shipped asset changes. sharp's `.tint()`
  maps chroma in LAB with luminance preserved, so it cannot move a white pixel,
  and three bands of the mobile review sheet were built on it while every
  artwork they tint is white or near-white by design. The notification mock drew
  white on a white card and was invisible; the two Android themed tiles came out
  byte-identical under captions promising two different wallpaper tints; the
  tinted band's candidate A rendered three identical cells. The alpha-only
  surfaces now reuse the existing `templateTinted`, the genuinely grayscale iOS
  master takes a luminance ramp, and `assertRecolored` throws if a recolor
  leaves an opaque pixel pure white. Separately,
  `activity-icon-geometry.md` asserted twice that every mark spans x 3 to 21,
  false for the four `control-*` marks since the per-role split, and quoted a
  gate message the checker can no longer emit; both now describe the two
  keylines the code declares, and `controlRing`'s docstring stops arguing a
  premise a dated note 100 lines below records as reverted.

### Other
- Remove the Brand Review column (ee4364c). Its code-review half became
  `.claude/rules/brand-record-fidelity.md`, enforced by `/code-review` on the
  PR; `npm run check` already gates in CI.

## [v2.6.0] - 2026-07-29

### Features
- Own the kanban board glyph as a shared asset (962e6c2). New
  `assets/ui/kanban.svg`, a FOURTH visual vocabulary distinct from the
  brandmark, the mascot and the activity status set. kangentic-mobile
  needed a Board tab icon; SF Symbols ships no kanban glyph, so mobile had
  rasterised lucide `SquareKanban` locally behind a private pipeline (a
  build script, a checked-in PNG set, a devDependency) that existed only
  because no package owned the glyph, while Android rendered Material
  `view_kanban`, close but not identical. `lib/ui-glyphs.mjs` imports the
  activity set's 24 grid, 18x18 ink box and stroke 2 rather than restating
  them, so a navigation icon and an agent status mark sit level in one
  row. Proportions follow lucide `SquareKanban` (ISC), declared as named
  constants rather than vendored path data. Web and desktop take the SVG
  directly; iOS gets `resources/mobile/kanban-tab-{25,50,75}.png` as
  template images (alpha-only white on transparency, verified before
  writing). A new mechanical check (`gen:ui` in the determinism gate,
  `npm run check` now wired into both CI workflows) closes a pre-existing
  gap where CI only checked for byte drift.

### Fixes
- Correct the envelope aspect and restore the control ring radius
  (2e47ca7). The 2.5.0 activity set held every mark to one 18x18 ink box;
  that premise broke two marks. The needs-you envelope squared from 20x16
  to 18x18, which read as a photo placeholder on a real task card and
  sharpened its flap angle 11.6 degrees past the reference glyph. It now
  uses an 18x14.4 box, a uniform 0.9 scale of the reference glyph, fixing
  the aspect and the flap angle together while keeping the 18-unit width
  that aligns the tabular counter column. The pause/stop controls were
  shrunk from their shipped `r=10` to `r=9` on the same premise, silently
  overriding a human judgement recorded in the desktop app's own source
  ("r=9 rendered ~10% smaller"); restored to `r=10`, which also makes the
  normalized dash resolve to `47.12/15.71`, matching the app's original
  hand-computed `47 16` almost exactly. The mechanical gate now asserts
  ink extent per ROLE (indicator vs. control) instead of one hardcoded
  span, so this class of regression cannot reoccur silently.

## [v2.5.0] - 2026-07-29

### Features
- Own the agent, terminal and control status marks (aae8b99). New
  `assets/activity/`: nine marks across four silhouettes on one 24 grid
  with an 18x18 ink box, stroke 2, `currentColor` only, plus
  `activity.css` (drop-in keyframes) and `activity.json` (the same
  contract as framework-agnostic data). These were stock library defaults
  on every surface, and their ink boxes disagreed: measured live, the
  loader and the terminal chip filled 18x18 but the mail filled 20x16,
  about 11% wider and 11% shorter. Bounding boxes matched and areas were
  within 1%, but the aspect ratios did not, so scaling could not
  reconcile them and only redrawing could. Because all three consumers
  inherited the same defaults, fixing one surface alone would have broken
  cross-surface parity rather than restored it. States ship as NAMED
  marks (`agent-idle`, `agent-working`, `terminal-idle`,
  `terminal-working`, `terminal-new`, and idle/working pairs for the
  pause and stop controls) rather than a base glyph a consumer composes
  with a tone and an animation class, because that assembly step is where
  three renderings drift apart; rest is the `-idle` geometry in a muted
  tone, so there is no `-rest` file to fall out of sync with its twin.
  The set also absorbs a live instance of that drift: the pause and stop
  controls carried a hand-computed `47 16` dash duplicated verbatim
  across two desktop files, which breaks silently if the ring radius
  changes. Motion is one primitive, a dash marching via
  `stroke-dashoffset` normalized by `pathLength="100"`, and every dash
  ships in user units alongside the ratio because browsers honour
  `pathLength` while librsvg and react-native-svg do not, where a `75`
  dash covers a 56-unit circle entirely and the motion disappears. Nine
  directions were drawn and eight retired, each keeping its `draft` flag
  and a dated reason in `scripts/lib/activity.mjs`.

### Other
- Set per-column model and effort overrides (41a5c95).

## [v2.4.0] - 2026-07-27

### Features
- Add the missing store and OS-owned mobile assets. Six new files under
  `resources/mobile/`: the Play Store feature graphic
  (`android-feature-graphic-1024x500.png`, REQUIRED by Google Play on every
  track beyond internal testing and the one output in the package with no
  alpha channel), the Android notification icon (`notification-icon.png`,
  white on transparent - Android discards RGB on the small icon and keeps
  only alpha, so the full-color asset consumers pointed at rendered as a
  silhouette that lost the amber card), the iOS 18+ dark and tinted home
  screen variants (`ios-appstore-1024-dark.png`, `-tinted.png`, both
  background-free because the system composites its own material, tinted
  grayscale because iOS maps luminance onto the user's tint), the Android
  13+ themed icon (`android-adaptive-monochrome.png`), and a dedicated
  `splash-1024.png` that ends the mobile splash silently following a
  desktop asset. Every variant keeps the CANONICAL F4k geometry and varies
  color only, so the three iOS icons stay pixel-consistent as the user
  toggles appearance; the notification icon is the sole exception, taking
  the mono-tuned geometry because it displays at 24dp. Two new libs keep
  this single-source: `lib/pixelfont.mjs` (the 5x7 plate font, extracted
  from `gen-og.mjs`) and `lib/feature-graphic.mjs` (the 1024x500
  composition). `lib/mark.mjs` gains COLOR parameters only, no new
  geometry, so every existing asset stays byte-identical (7c30579)

### Other
- Add context7 MCP server (05c7b19)

## [v2.3.0] - 2026-07-25

### Features
- Ship the Overseer animation contract and a waiting-state pose vocabulary.
  The package now owns the mascot's MOTION, not just its pixels: sequences
  and timings are declared once and generated into
  `assets/mascot/animations.json` (framework-agnostic data, usable in React
  Native where there is no CSS) and `assets/mascot/animations.css` (a
  drop-in stepped frame swap for any browser or Electron surface). The
  format splits `clip` (the frame timeline) from `idle` (the scheduling
  policy), so a consumer keeps a randomised right-skewed cadence instead of
  being flattened to a bare interval. Eight sequences: `none`,
  `blink-loop`, `wave-once`, `double-arm-wave-once`,
  `double-arm-alternating-wave-once`, `looking-left-and-right-loop`,
  `running-loop`, `waiting-loop`. Seven new frames back them (10 total),
  including two compound running-plus-gaze frames. Purely additive: no
  existing frame changed and no `exports` map was introduced, which would
  have broken every consumer's `assets/*.svg?raw` deep imports. A new
  `ANIMATION` invariant enforces the motion budget mechanically for the
  first time (e65750f)

### Other
- Add a GitHub-viewable motion reference: `exploration/mascot/MOTION.md`
  renders every sequence as a looping GIF inline on GitHub, generated from
  the same declaration as the shipped files so it cannot drift (91a03a7)

## [v2.2.0] - 2026-07-13

### Features
- Add Overseer blink and wave pose frames for consumer-side animation:
  `assets/mascot/overseer-blink.svg` (all three eyes closed) and
  `assets/mascot/overseer-wave.svg` (viewer-right arm lifted one row, a
  2-pose toggle with rest). Frames share the canonical 18x12 grid and
  overlay pixel-perfectly; an `assertPose` guard keeps non-animated rows
  byte-identical to the canonical map. Sequencing is consumer-side and
  stepped, with `prefers-reduced-motion` resting on the canonical frame;
  the generated `exploration/mascot/animation-preview.html` is the
  reference recipe (425f883)

### Other
- Fix pose-frame names in the sprite-drafting mascot asset list (cc7b8f6)

## [v2.1.0] - 2026-07-13

### Features
- Add theme-safe mono brandmark variant for in-app chrome:
  `assets/brandmark-mono.svg`, a single-currentColor F4k (all shape as
  alpha holes) that inlines and tints with the consumer's theme (6874040)
- Add mono-amber duotone variant as the default themed in-app lockup:
  `assets/brandmark-mono-amber.svg`, currentColor disc with the amber card
  kept (5a321d7)
- Tune mono-pair breakoff for small-size legibility (v4): wider
  column-to-card gap and a larger squared card so the gesture survives
  20-24px; colored marks unchanged (d751e33)
- Add /brand-review skill and mechanical invariant gate (`npm run check`),
  now covering the mono pair (currentColor-only, inline-safe) (3739332)

### Other
- Document the raster-vs-SVG boundary (native OS surfaces decode no SVG;
  in-app renderer marks consume `assets/*.svg`) and the vector home in the
  READMEs (part of 6874040)
- Simplify README and drop stale migration section (8a4166e)
- Add pull-request and merge-pull-request skills (5191b3a)
- Fix npm OIDC trusted publishing config (case-sensitive trusted publisher;
  registry-url restored) (b3a3f31, 8c76eae)

## [v2.0.1] - 2026-07-13

### Added
- CI publishing: a `v*` tag push now builds and publishes
  `@kangentic/branding` to npm from GitHub Actions with provenance, via npm
  OIDC Trusted Publishing (no stored token). Every release carries a
  provenance attestation linking the tarball to its source commit and run.

### Changed
- The social image (`resources/social/og-image.png`) proof-line caption is
  drawn in the 5x7 pixel font (uppercase plate register) instead of a system
  monospace, so all type on the image is crisp rects and the PNG is
  byte-identical on any OS.

### Removed
- `preview.png` (the icon tier-boundary contact sheet) is no longer shipped
  in the package; it moved to `exploration/icon-concepts/` as a review
  artifact.

### Fixed
- The determinism gate is now cross-platform reproducible: `.gitattributes`
  pins LF so a Windows checkout no longer trips the gate on phantom CRLF
  diffs, and the text-bearing composites regenerate byte-identically on
  Linux CI.

## [v2.0.0] - 2026-07-12

Initial release of the Warm Craft (v2) brand line: cream, ink, rust, amber.

### Added
- Two-tier app icon keyed to displayed context: the card-K (letter with a
  severed amber arm-tip) for large display, the F4k board glyph for small
  and OS-chrome sizes. Knockout (theme-through) and opaque renditions.
- Canonical brandmark vectors in `assets/` (brandmark, brandmark-small,
  brandmark-filled) and the full production icon tree in `resources/`
  (web, desktop `.ico`/`.icns`/ladder, mobile store + adaptive).
- The Overseer pixel-art mascot (`assets/mascot/overseer.svg`) and the
  social share image (`resources/social/og-image.png`).
- Deterministic generators (`gen`, `gen:icons`, `gen:sprites`, `gen:og`)
  built on the frozen Tai Le K glyph and the shared sprite engine.

### Archived
- The v1 blue-K brand (`archive/v1/`) and the full mascot/creature
  exploration with the superseded mascot-icon sets
  (`archive/mascot-explorations/`), so the progression is never lost.
