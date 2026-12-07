---
paths:
  - "scripts/**"
  - "assets/activity/**"
---

# Rule: activity icon geometry lives only in scripts/lib/activity.mjs

The activity set is the agent, Command Terminal, workflow rail and pause/stop
marks this repo OWNS for the desktop app, the mobile app and the website. It
exists because those marks were stock library defaults whose ink boxes
disagreed: the loader and the terminal filled 18x18 but the mail filled 20x16,
about 11% wider and 11% shorter, so a project sidebar row sat unevenly. Aspect differs, so scaling could
not reconcile them - only redrawing could.

The same drift had already started inside the consumers. The working ring's dash
is a hand-computed `47 16` pair, and it is duplicated verbatim in two desktop
files; change the radius and both break silently. That is the failure this set
is owned here to prevent.

## The rule

- All activity geometry is DECLARED once, in `scripts/lib/activity.mjs`. Every
  generator imports from it and declares none of its own.
- **One grid, one stroke, TWO keylines - one per ROLE.** 24 viewBox, stroke 2,
  round caps and joins. An INDICATOR is a 14px label in a counter row and sits
  on the 18-unit slot, x 3 to 21. A CONTROL is a 20px target in a header and
  sits on x 2 to 22 (`CONTROL_RING_R` = 10). Both spans are declared in
  `KEYLINES` and a mark is assigned one by `keylineFor()`, on its id prefix.
  Within its keyline each form is sized **optically**, not stretched to a
  shared rectangle.
  - A keyline is the invariant WITHIN A ROLE because width is what aligns the
    row: icons in a horizontal row behave like glyphs in a line of type, where
    width is the advance and height is absorbed by centring. The counts beside
    these marks already render `tabular-nums`, so keyline parity is that same
    discipline extended one element left. Height never contributed to that
    column. Roles do not share a row, which is why they need not share a span:
    a header's controls and a counter row's indicators are never adjacent.
  - **Geometric parity is not optical parity.** At an identical 18x18 box the
    ring encloses ~21% less area than the chip (a circle fills only pi/4 of its
    box) and carries 39% less ink. Forcing one silhouette onto every mark
    produces disparity that nobody chose; sizing each form to look right within
    the slot is what actually delivers parity.
  - So height is per-form. The envelope is **18 x 16**: an envelope's aspect
    is its identity, and it also needs a silhouette that is not the terminal
    chip's exact rect. Boxes are declared in `ENVELOPE_CANDIDATES`.
  - `agent-question` (added 2026-10-29) is a speech bubble: an **18 x 14** body
    with a tail that brings the ink to y 21, so its outline is one `<path>`
    rather than a rect. It shares `agent-idle`'s amber, so its silhouette alone
    has to tell the two apart, and it has to do that at the 12px sidebar size.
    That is why it carries no interior: a "?" inside a frame was measured at
    about 5 device px tall at 12px and blurred. The rounds and their reasons
    are in `QUESTION_CANDIDATES`.
  - `agent-approval` (added 2026-10-29, the same release) is a crested shield,
    **18 x 20**: the third amber idle mark, told apart from the bubble and the
    envelope by its pointed base. It is the one indicator TALLER than the 18
    slot, by a unit at the peak and at the point (y 2 to 22). That is a
    recorded overshoot, the correction a typeface makes for a pointed letter,
    and it was chosen at maintainer sign-off over an 18 x 18 version, whose
    square slot left short sides and a soft point. Width stays on the 3..21
    keyline, and the gate checks width and the lattice, not height. The
    construction follows lucide's `shield` proportions (see
    `THIRD-PARTY-NOTICES.md`) in this set's own circular arcs; no path data is
    copied. The rounds and their reasons are in `APPROVAL_CANDIDATES`.
    - Quartered 2026-11-05 (round 8), at maintainer sign-off. The bubble and the
      shield were the closest amber pair at 16px, and both were an empty outline
      with a small point. Two opposite quarters are now solid and the outline did
      not change by a byte. The cost, accepted at sign-off, is about 40% more ink
      than the envelope, which makes it the heaviest amber mark.
    - **A pair of ambers separates on what is inside it, not on shape alone.** The
      maintainer's read, and it overturned this round's own theory that a silhouette
      problem needs a silhouette answer: the envelope and the bubble work because of
      the line inside the box. Every outline-only redraw of the shield still sat
      beside the bubble as an empty box.
    - **Distance rules a drawing out; it cannot select one.** The band scored well
      and looked like an acorn, and the badge scored best of the field and looked
      torn. Read the number after the pixels, never instead of them.
  - `agent-stopped` (added 2026-11-04) is a pennant, **18 x 18**: the fourth
    amber mark, for a card the board will not move until a person acts, and the
    only one of the four with an open outline, which is what tells it apart. It
    must not read as a failure or as `control-stop-idle`, so it has no ring, no
    fill and no centred glyph. A round mark has no room here at all: five of a
    card's other glyphs are circles, and the octagon, the obvious stop, renders as
    one at true size (distance 0.31 from the ring at 12px, where the closest
    shipped amber pair is 0.57). The drawing is round 3's `TURN_FLAG_D`. The
    rounds and their reasons are in `STOPPED_CANDIDATES`.
  - `workflow-idle` / `workflow-working` (added 2026-12-05, Kangentic #1351)
    are the app rail's Workflows item: two 8 x 8 boxes at radius 2, top-left
    and bottom-right, joined by a radius-2 elbow, **18 x 18** on the indicator
    keyline (`WORKFLOW`). They are the terminal pair's pattern exactly, the
    #1351 canvas's pick 2A: the boxes hold and only the connector blinks, with
    the set's one shipped blink. The proportions follow lucide's `workflow`
    (see `THIRD-PARTY-NOTICES.md`), whose layout already sat on this grid, so
    fitting it moved nothing; the path data is the set's own.
    - **The outline is ONE `<path>` carrying both boxes as subpaths.** Two
      `<rect>`s paint the same, but the gate bounds one outline element, and a
      first `<rect>` alone measures 3..11 and fails the keyline. It is the
      first outline in the set made of two closed subpaths.
    - **Needs you is no third mark.** It is `workflow-idle` in the attention
      tone, still, as a muted terminal is `terminal-idle` in the rest tone.
      `workflow-idle` is the first `-idle` mark whose DEFAULT tone is `rest`
      (`statePair()`'s `idleTone`), because the rail item sits grey while
      nothing runs; its manifest `role` says how needs-you is drawn, so a
      consumer does not look for a third file.
    - Signed off 2026-12-05 from `exploration/activity/workflow.html`, every
      decision on the page's recommendation: as drawn, the shipped blink, no
      third mark, the 12px floor. Measured there: the connector moves 9.14
      visible units against the terminal prompt's 11.81 (77%), 7.6px at the
      rail's 20px; the boxes' inner corners keep a 2.49-unit gap, 1.2px at 12,
      which keeps two boxes in the blink's trough. Rejected: the canvas's soft
      fade (a second blink primitive), a third needs-you mark, the 16px control
      floor (12 reads in both frames), two `<rect>`s as the outline (above),
      and, upstream on the canvas, 2B (the whole icon breathing) and 2C (a
      tinted tile). The full record is the comment at `WORKFLOW` in the lib.
  - `agent-paused` (added 2026-12-06, Kangentic #1366) is `agent-working`'s
    ring, closed and still, **18 x 18** on the indicator keyline, with two
    `<rect>` bars inside (`PAUSED_BARS`, `PAUSED_DEFAULT`). Its tone is `rest`,
    the first agent mark whose tone is grey (`workflow-idle`, a rail item, is
    the only other mark whose default tone is `rest`), because a paused agent
    is neither running nor waiting on you. In a sidebar row it is the only
    grey mark: the Command Terminal's rest tone appears only while its activity
    is unknown. The desktop draws it as a third count in each project row of
    the sidebar, beside the idle and working counts, at 16, and on a paused
    card's footer at 16 in place of lucide's CirclePause. 12 is the manifest
    floor, not a size it draws at.
    - Corrected 2026-12-06 (branding #28). This read "at 16 (12 in a group
      row), and on a paused card's footer at 12". Round 1 was decided on those
      sizes. The #1366 branch has no group-row paused count
      (`SidebarPausedCount` renders only in `ProjectListItem`), and it moved
      the footer from 12 to 16 because round 1's bars "were hard to make out
      at the 12 of the footer's other icons" (`task-card-view.tsx:488`).
    - **The pick is A, `on-16`, since round 2** (branding #28, signed off
      2026-12-06 from `exploration/activity/paused-16.html`,
      https://claude.ai/artifact/5VewkfM6tQGLMjumzv6bSs): bars 3 wide and 9
      tall, set 3 apart, round corners (rx 1.5), at x 7.5 to 10.5 and 13.5 to
      16.5, y 7.5 to 16.5. At 16px on 1x and 2x every bar edge falls on a whole
      device pixel, so each bar is a solid 2px column with a 2px gap. Its ink is
      0.98 of the envelope's at 16, against on-12's 0.85. It is round 1's D,
      reopened on new information: the footer is now 16, not 12, and the owner
      saw on-12 blur at 16 in use. **The accepted costs:** the bars are 2px
      against the ring's 1.33px stroke, so the interior outweighs the outline,
      which is round 1's other reason for rejecting D and still true; and at
      1.5x every bar edge lands on a half pixel (softness 1.00, where on-12
      scored 0.00), while at 1.25x they stay soft (0.50, against on-12's
      0.67). The owner's display is 1x. Every decision took the page's
      recommendation: 1A, 2 round corners, 3 the pause button left as it is,
      4 the manifest entry unchanged, 5 the ring stays r 9.
    - **Rejected in round 2:**
      - B, `on-16-light` (1.5 wide): crisp at 16, but at the 12px floor its
        0.75px bars and 1.5px gap merge into one grey block.
      - C, `on-16-square` (A with rx 0): only the corner pixels differ, which
        is hard to see at true size, and it would be the set's first square
        corner, beside a pause button whose bars are round.
      - D, `on-3` (edges on multiples of 3, sharp at 1x, 1.5x and 2x): its bars
        sit 0.67px inside the ring at 16 and run into it, so the sign reads as
        a barred circle.
      - Redrawing `control-pause-*` for 16: the button draws at 20 and its bars
        are hinted for 20 through `CTRL`, so a 16px redraw would soften it where
        it draws.
      - A bigger ring, raised in review because the paused ring felt smaller
        than the green working ring. It is the same circle, 13.3px of ink at
        16; the difference is tone (grey against bright green) and the bars
        filling the centre. r 10 is `control-pause-idle`'s ring and fails the
        indicator keyline 3..21, and r 9.5 puts the outline off the integer
        lattice. Neither was drawn.
    - **A measured correction to the brief.** It said the envelope, ring and
      terminal strokes land on whole pixels at 16 and the bars do not. Every
      2-unit stroke is 1.33px at 16, so none of them does: the ring's side
      edges score the same softness as on-12's bars (0.67). What A fixes is
      COVERAGE: a 1.33px bar spreads over two columns at about two-thirds
      strength, a 2px bar fills two columns. Checked on the running #1366
      preview the same day at dpr 1: `ActivityMark` inlines the shipped bytes at
      16 in zinc-400, and an 8x crop of its sidebar matches the page's on-12
      row, so the blur was the geometry, not the integration.
    - **Round 1's pick was C, `on-12`**, shipped in 2.18.0 only and superseded
      by A above: bars 2 wide and 8 tall, set 4 apart, at x 8
      to 10 and 14 to 16, y 8 to 16. At 12px and dpr 1 every edge of the ring
      and both bars falls on a whole pixel, so the bars draw as two 1px bars
      with a 2px gap. The same holds at 16px on a 1.5x display and at 12px on
      2x. The accepted cost: at 16px on 1x and 2x the bar edges are soft and
      the sign sits a little loose.
    - **Rejected in round 1:** A, the #1366 canvas as drawn (bars 2.2 wide, 2.4
      apart), because its 1.2px gap at 12 blurs the bars into one block, which
      fails the footer. B, bars at the ring's own weight 2 apart, because at 12
      its edges sit half a pixel off and the 1px gap fills in. D, heavier bars on
      multiples of 1.5, sharpest at 16 on 1x and 2x, because its bars soften
      at 12, where the footer draws, and outweigh the ring's stroke. (D was
      reopened and shipped in round 2, above: its first reason stopped holding
      when the footer moved to 16.)
    - **This is not a re-litigation of d7 or the onGrid control.** Both used
      nearly this geometry: d7 (2026-07-28) to mean "finished, something here
      for you", which a pause sign cannot say, and the onGrid control
      (2026-07-29) as the pause button, which rendered about 10% small. Here
      the pause sign IS the meaning, and the button keeps r 10. Measured at
      true size, every round 1 setting sits 0.51 to 0.62 from
      `control-pause-idle` by ink distance (round 1's C: 0.56 at 12px, 0.62 at
      16px; round 2's A, shipped: 0.54 and 0.59, from the distance tables on
      `paused-16.html`), nearly all of it r 9
      against r 10: at one scale they are
      the same sign. Role and context separate them, a grey indicator beside a
      count against a 20px target in a header.
    - **The bars are interior,** so the lattice gate never reads them. Their
      hinting is a review claim, measured on the page with `strokeCoverage()`.
      They borrow no lucide proportion: CirclePause's bars sit at x 9 to 11 and
      13 to 15, so no `THIRD-PARTY-NOTICES.md` entry.
    - Round 1 signed off 2026-12-06 from `exploration/activity/paused.html`,
      both decisions on the page's recommendation: C, and the manifest entry as
      written (state `paused`, tone `rest`, silhouette `ring`, floor 12,
      static). Round 2 left the entry unchanged. The settings and their dated
      reasons are in `PAUSED_CANDIDATES` (round 1) and `PAUSED_16_CANDIDATES`
      (round 2). The generator throws if round 2's selected row ever differs
      from the shipped mark, or if round 1's pick stops being round 2's
      "before" row. `gen:activity` runs in the CI determinism gate, so both
      throws block a merge. Verified to bite 2026-12-06 by pointing
      `PAUSED_DEFAULT` back at `on-12`:

      ```
      Error: paused round 2: on-16's interior differs from the shipped agent-paused
      ```
  - Corrected 2026-07-31. This read **18 x 14.4** from 2026-07-29 until the
    pixel-hinting round replaced that box; see the hinting bullet below for
    what moved it and what the move cost.
  - Corrected 2026-07-29. This bullet used to read "one ink box... a mark that
    does not fill the ink box reintroduces the exact misalignment this set
    removes." That asserted an invariant the stock glyphs never had (their own
    mail was 20x16, loader 18 wide, circle 20 wide), conflated two separable
    properties, and ruled out the fix categorically rather than on evidence.
  - Corrected again 2026-07-29, second pass. This bullet and the Enforcement
    bullet below both used to read "Every mark's outline spans x 3 to 21",
    asserting ONE keyline for the whole set. That had been false for the four
    `control-*` marks since the per-role split: they ship at r=10, so they span
    2 to 22, and `KEYLINES` has declared two spans since. Holding both roles to
    one span is precisely what shrank the controls by 10 percent in 2.5.0. The
    change that restored `CONTROL_RING_R = 10` and made the gate per-role
    updated only the envelope half of this rule, so the sentence its own
    decision had just falsified survived it. That is the point worth keeping:
    this is the record-drift failure the same change was correcting, committed
    by that change, in this file. It is why `brand-record-fidelity.md` exists.
- **A flap ratio is not a flap angle.** Flap ratios are fractions of the box,
  so transplanting them onto a box of a different aspect does NOT carry the
  angle across: half-width moves with the width, depth moves with the height.
  The angle is `2*atan((w/2)/depth)` and it is what the eye reads. Getting this
  wrong is how the shipped envelope ended up 11.6 degrees pointier than the
  reference it was derived from, while the record claimed the angle was
  preserved. Only a uniform scale preserves an angle. A candidate may therefore
  declare a target `angle` instead of a flap variant (`candidateFlap()`), which
  pins the V across any box; prefer that over ratios whenever a box moves.
- **Every outline extremum sits on the integer lattice.** Stroke 2 on a 24 grid
  renders `2 * px / 24` device pixels, which is fractional at every size in the
  14-16 indicator band, so no coordinate can put both stroke edges on a pixel
  boundary. What a coordinate DOES control is how far off it lands, and an
  integer is the best available. Added 2026-07-31, after the envelope shipped on
  y 4.8 / 19.2 while every other outline in the set sat on integers.
  - **Measure it, never assert it.** `strokeCoverage()` in the lib returns a
    `softness` score: the mean greyness of the two stroke edges, 0 when both sit
    exactly on boundaries. Two earlier metrics were wrong in ways worth keeping
    on record. Ranking by the largest covered pixel row SATURATES - past about a
    2px device stroke every candidate scores 1.0, so it reports "no difference"
    on exactly the displays where there still is one. Ranking by the fraction of
    ink in fully covered rows is worse: a step function whose output swings from
    0 to 0.8 on a 0.083 change in coverage, so it ranks by whether a value
    happened to land on an exact integer. Both picked a different winner.
  - **Display scaling is part of the question.** The lattice is in DEVICE
    pixels; a consumer sizes in CSS pixels, and the two are equal only at
    `devicePixelRatio` 1. It changes the answer, not just the magnitude: at
    1.5x a 16px render is scale 1.0 with a 2.0px stroke, so every integer
    coordinate is perfectly hard, while at 2x the withdrawn box scores
    identically to the promoted one in every cell. Any hinting claim names the
    scaling it was measured at, and the review sheet prints the whole matrix
    rather than one column.
  - **This governs OUTLINES, not interiors, and that is a real limit.** A
    diagonal (the envelope flap) and a curve away from its extrema anti-alias
    wherever their coordinates sit, so hinting them buys nothing. The control
    interiors are genuinely fractional and deliberately so: they are hinted for
    their own 20px render via `CTRL = VIEW / CONTROL_RENDER_PX`, which lands
    every one of them exactly on a device pixel there.
  - The 2026-07-31 promotion, recorded because it OVERTURNED a settled
    direction on new information rather than on taste: `mail` (18 x 14.4) to
    `between` (18 x 16). What decided it is that the 20 x 16 glyph this set
    replaced sat at y 4 / 20, already on the lattice, and the uniform 0.9 scale
    that correctly restored the 120.4 degree flap moved it off. `between` is 18
    x 16, so y 4 / 20 as well: identical edges to the replaced glyph, on this
    set's own 18 keyline. Measured at dpr 1 the ring and the chip both score
    1.92, exactly what any icon-library glyph on an 18 box scores, so they were
    already at parity and the envelope was the single outlier at 1.95.
    **What it cost, accepted rather than argued away:** aspect drops from 1.25
    to 1.125, and the 2026-07-29 judgement that this reads squat beside the ring
    is NOT overturned, only outweighed. Enclosed area goes from +0.5% to +11.8%
    against the ring, and the task card swaps idle for working in place, so that
    was checked on a rendered swap strip before being accepted.
- **An activity candidate is reviewed ALONE, not only in adjacency.** Stacked
  rows, adjacency pairs and counters against a hairline datum measure alignment;
  they cannot see a recognition failure, because every glyph in them has a
  neighbour. The board renders one mark on a card. `gen:activity` emits
  `_isolation-*.png` and `_isolation-zoom-*.png` for exactly this, and a
  candidate reviewed only in adjacency is unreviewed.
- **A pixel sheet rasterizes FIRST, in its own sharp pipeline.** One-step
  `sharp(svg).resize(...)` re-renders the vector at the larger size, so a sheet
  captioned "nearest x8" shows a smooth drawing and no pixels. Both activity zoom
  sheets did this until 2026-11-04, so rounds 1 to 6 were signed off without real
  pixels on those sheets, and the true-size bands beside them were the only pixel
  evidence. Measured on a 12px ring along one row, one step gives run lengths 8 1
  7 1 62 and two steps give 8 8 8 48. `pixelTile()` in `gen-activity.mjs` is the
  one way these sheets rasterize. The stop sign's failure in round 7 was only
  visible on the corrected sheet.
- **A solid region is a `<rect>` or a stroke, never a `fill` on another shape.**
  kangentic-mobile's `syncBranding.mjs` throws on a path, circle or polygon that
  carries its own fill or stroke, because its renderer draws fill on a rect only.
  So a non-rect solid is overlapping strokes inside ONE `<path>`, which paints as a
  single shape and leaves no seams (`SHIELD_SOLID`). Compared with a true fill on
  2026-11-05 there were no seam pixels at any size from 12px to 192px and about 1%
  mean difference at indicator sizes; the one visible difference is a slightly
  rounded inner corner at 48px and up.
- **`currentColor` only. Never a hex.** The three consumers do not share status
  token values (desktop `#34d399`/`#e3b341`, mobile `#3ddc84`/`#d9b83f`, web
  `#218a4c`/`#d98324`), and a hex in a mark would pick one surface's palette for
  all of them. Tone is the consumer's to apply.
  - **The divergence is deliberate and forced, verified 2026-07-30 rather than
    assumed.** It looks like drift because the web pair matches
    `design-language`'s lamps character for character, which invites the reading
    that two consumers wandered off. The opposite is true: that skill is kept in
    sync with kangentic.com's copy, so the lamp table IS the cream-surface
    palette, and the match is structural. Ground luminance then forces the rest.
    All four dark-theme values measure 1.73-1.88:1 on cream, under the 3:1
    non-text floor, so the website cannot adopt them; the web pair clears 3:1 on
    both dark grounds but at about half the native contrast, on a 2px stroke with
    a 12px floor. Each surface anchors to its own system (a Tailwind ramp, a
    terminal ANSI palette, these lamps).
  - The clinching argument for keeping a hex out of the geometry is that one hex
    already means two things: `#d9b83f` is mobile's ATTENTION amber and the
    desktop's CAUTION band, the latter deliberately chosen so a caution band
    would not borrow a session-state hue. A mark carrying that value would be
    correct on one surface and wrong on the other.
- **States are named marks, never composed.** `agent-idle` and `agent-working`
  are two files; a consumer picks one. It must never assemble a state out of a
  base glyph plus a tone plus an animation class, because that assembly step is
  where three renderings drift apart. Rest is the `-idle` geometry in a muted
  tone, which is why there is no `-rest` mark. `agent-paused` is drawn muted
  too, but it is a state of its own with its own file, not an agent at rest.
- **Motion ships as data plus CSS and is never re-authored in a consumer.**
  `activity.css` carries the keyframes and durations; `activity.json` carries
  the same contract as framework-agnostic data for runtimes with no CSS. A
  consumer reads those; it never hardcodes a duration or a dash.
- **Every dash ships in both forms.** Browsers honour `pathLength`, but librsvg
  and react-native-svg do not reliably, and a ratio dash silently falls back to
  user units there - where a "75" dash covers a 56-unit circle entirely and the
  motion disappears. The manifest carries `dash` and `dashUserUnits` for every
  mark that has one.
- **No animation fill mode.** The desktop's animations-off setting zeroes
  `animation-duration`, and a filled zero-duration animation snaps to its 100%
  keyframe instead of resting on the canonical frame.
- **Two legibility floors.** Indicators bottom out at 12px, where a 2px stroke
  on a 24 grid falls under one device pixel. Controls bottom out at 16px,
  because their centred glyph gets a fraction of an already small box. Below a
  floor, a consumer uses a dot, not a mark.
- Iterate in named constants (`INK_BOX`, `R_CHIP`, `FLAP_VARIANTS`,
  `DASH_SPINNER`), never ad-hoc numbers at a call site. A rejected candidate
  keeps its `draft` flag and its dated reason rather than being deleted.

## Enforcement (self-maintaining)

- **Gate (blocking):** `npm run check`'s `ACTIVITY` check. It globs
  `assets/activity/*.svg` rather than enumerating them, so a new mark cannot be
  invisible to it, and its strongest assertion is behavioural: the shipped SVG
  bytes, `activity.css` and `activity.json` must equal what `lib/activity.mjs`
  produces, so a hand-edit or a stale commit fails there rather than at the next
  regeneration. It also enforces the grid, `currentColor`, the dash pair, the
  declared reduced-motion rendering, the fill-mode ban, and that no file outside
  the lib re-declares a named geometry constant.
- **Keyline parity is mechanical, PER ROLE.** The same check measures every
  shipped mark's outline span and fails any mark that runs off the keyline
  `keylineFor()` gives it, so the column-alignment property this set exists for
  is enforced rather than reviewed, without holding a 20px target to a 14px
  label's extent. Verified to bite 2026-07-29 by reintroducing the 2.5.0
  regression itself - setting `CONTROL_RING_R = 9`, regenerating so the
  byte-equality assertion still passes, then running the gate:

  ```
  ACTIVITY  FAIL
      - control-pause-idle: outline spans x 3..21, off its keyline 2..22 (20px target in a header)
  ```

  (one such line per control mark, four in total).
- **Gate (blocking): the pixel lattice.** The same check reads every shipped
  mark's outline extrema and fails any that is not an integer. It catches a
  class the byte-equality assertion structurally cannot: a hand-edit fails
  there, but a geometry change that is REGENERATED is byte-correct by
  construction and sails through. Verified to bite 2026-07-31 by pointing
  `ENVELOPE_DEFAULT` back at `mail`, regenerating so byte equality passed, then
  running the gate:

  ```
  ACTIVITY  FAIL
      - agent-idle: outline extrema x 3..21 y 4.8..19.2 are off the integer pixel lattice (4.8, 19.2)
  ```

  Scope it honestly: it reads `mark.outline` only, inheriting the blindness
  `outlineXSpan` already has, so flaps, prompts and control interiors are
  unchecked. See the hinting bullet for why that is correct for the first two
  and deliberate for the third.
- **Path outlines are bounded exactly or not at all.** Both checks above read
  rect, circle and polygon outlines, and as of 2026-10-29 `<path>` outlines
  too, through `pathBounds()`. It accepts absolute M, L, H, V and Z, bounded by
  their endpoints, and CIRCULAR arcs, which `arcExtrema()` bounds from their
  centre (any compass point of the circle the sweep passes through counts as
  an extremum). A cubic or an ellipse can bulge past its endpoints in ways it
  does not model, so it returns null, and the mark is reported as unverifiable
  rather than measured wrong. The first version accepted quarter-circle
  corners only; the shield's sides, which are wider arcs, are what widened it.
  Verified to bite 2026-10-29 by moving `BUBBLE_BODY_OPEN` to y0 3.5,
  regenerating so byte equality passed, then running the gate:

  ```
  ACTIVITY  FAIL
      - agent-question: outline extrema x 3..21 y 3.5..21 are off the integer pixel lattice (3.5)
  ```

  The rejection branch was verified the same day by pointing
  `QUESTION_DEFAULT` at the retired `bell`, whose flares are cubics:

  ```
  ACTIVITY  FAIL
      - agent-question: outline shape not recognised, keyline unverifiable
      - agent-question: outline shape not recognised, pixel lattice unverifiable
  ```

  And the arc branch, by turning the bubble's top-right corner into a
  270-degree arc whose endpoints are unchanged, so only a centre-based bound
  can see the bulge:

  ```
  ACTIVITY  FAIL
      - agent-question: outline spans x 3..23, off its keyline 3..21 (14-16px label in a counter row)
  ```

  And the multi-subpath case, which the workflow pair is the first outline to
  use: the bound walks EVERY subpath of the one outline path, not only the
  first. The shipped PASS already shows the keyline half: a bound that stopped
  at the first `Z` would measure x 3..11 and fail the correct drawing. The
  lattice half was verified to bite 2026-12-05 by moving `WORKFLOW.b`, the
  second box's corner, to 13.5, regenerating so byte equality passed, then
  running the gate. The first box was untouched, so every 21.5 below can only
  have come from the second subpath:

  ```
  ACTIVITY  FAIL
      - workflow-idle: outline spans x 3..21.5, off its keyline 3..21 (14-16px label in a counter row)
      - workflow-working: outline spans x 3..21.5, off its keyline 3..21 (14-16px label in a counter row)
      - workflow-idle: outline extrema x 3..21.5 y 3..21.5 are off the integer pixel lattice (21.5, 21.5)
      - workflow-working: outline extrema x 3..21.5 y 3..21.5 are off the integer pixel lattice (21.5, 21.5)
  ```
- **Gate (blocking): the paint contract.** The same check fails any shipped mark
  whose path, circle or polygon carries its own fill or stroke, because that stops
  kangentic-mobile's next branding sync and nothing else in this repo can see it.
  Verified to bite 2026-11-05 by putting `fill="currentColor"` on the quartered
  shield's interior, regenerating so byte equality passed, then running the gate:

  ```
  ACTIVITY  FAIL
      - agent-approval: a non-rect shape carries its own fill or stroke, which breaks the phone's branding sync (only a <rect> may paint solid)
  ```
- **BOTH keyline spans are written out, NOT derived.** The control span was
  always a literal, for the reason below. The INDICATOR span was `[INK_MIN,
  INK_MAX]` until 2026-07-31, which was the same trap one step from biting.
  Verified that day by setting `INK_BOX` to 16 and running the gate both ways.
  Derived, the four marks whose geometry comes from `INK_BOX` - the ring and all
  three terminal marks - silently moved from x 3..21 to x 4..20 and the keyline
  reported nothing, because it had moved with them; the single finding was
  `agent-idle`, which caught it only by accident, because `ENVELOPE_CANDIDATES`
  declares `w: 18` as a literal. Written out, the same change reports all four.
  So the derived form was not merely tautological, it was INVERTED: it caught
  the one mark that does not derive from the constant and missed every mark
  that does.
- **The control keyline's span is written out, NOT derived from
  `CONTROL_RING_R`.** It looks like a constant begging to be substituted, and
  substituting it silently disables the check above: the keyline is the
  SPECIFICATION and the ring radius is the implementation, so coupling them
  makes the assertion compare a value to itself. Verified 2026-07-29: with
  `CONTROL_RING_R = 9` and the keyline derived from it, the four findings quoted
  above disappear and `ACTIVITY` reports PASS on the exact regression it exists
  to catch. This is the one place in the lib where an inline number is correct.
- **CI gate (blocking):** `npm run gen:activity` runs in the determinism gate
  alongside the other generators, on every pull request and every push to
  `main`, and again on the version tag in `publish.yml`.

## Scope

`scripts/**` and `assets/activity/**`. This is a THIRD visual vocabulary,
distinct from the brandmark (`lib/mark.mjs`, knockout-disc geometry) and the
mascot (`lib/sprite.mjs`, pixel-art rect grids). The pixel-art rule's ban on
freehand `<path>` governs sprites, not these: a stroked UI affordance glyph is
not illustration. Review artifacts under `exploration/activity/` are exempt from
byte determinism.
