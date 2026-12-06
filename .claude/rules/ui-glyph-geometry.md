---
paths:
  - "scripts/**"
  - "assets/ui/**"
  - "resources/web/app-*"
---

# Rule: ui glyph geometry lives only in scripts/lib/ui-glyphs.mjs

The ui set is the NAVIGATION and APP marks this repo OWNS for the desktop app,
the mobile app and the website. The kanban glyph started it: kangentic-mobile needed a Board tab icon
and found that SF Symbols ships no kanban glyph: the catalogue was searched for
`kanban`, `board`, `column` and `lane`, and the only `column` hits are
`building.columns`, a bank facade. The nearest shapes are generic split
rectangles that read as "split view", and beside Android's Material
`view_kanban` they looked like a different product.

So mobile began rasterising its own behind a private pipeline: a build script, a
checked-in PNG set, a unit test, an extra devDependency and two npm scripts, all
of which existed only because no package owned the glyph. Meanwhile Android
rendered a DIFFERENT kanban icon. That is the three-way drift the activity set
was created to end, starting over in a new place.

- Corrected 2026-07-30, twice over, and the second half matters more than the
  first. **The artifact list was short.** It read "a build script, a checked-in
  PNG set, a unit test and an extra devDependency", four items; the pipeline was
  six, adding the `build:tab-icons` and `check:tab-icons` npm scripts. The
  v2.6.0 changelog entry named only three of the six (it dropped the unit test
  as well as both scripts). That entry is published history and is left as
  shipped; this is the correction of record.
- **And "mobile rasterised its own" overstated what landed.** The pipeline was
  never on kangentic-mobile's `main`. All six artifacts live on one commit,
  `33b4171`, on the unmerged branch `produce-store-screen-0edaee3d`, and
  `git log --diff-filter=D` over those paths returns nothing, so there is no
  deletion commit either. It was work in flight on a branch, not shipped
  consumer code. A file-existence check on `main` shows all six absent and reads
  as "already deleted", which is the trap: only the history distinguishes never
  landed from removed.
- **Mobile has since declined the glyph outright, which is this set's founding
  premise.** As of 2026-07-30, `app/(tabs)/_layout.tsx:40` renders
  `<NativeTabs.Trigger.Icon sf="rectangle.split.3x1" md="view_kanban" />`, with a
  documented reason at lines 16-21: a tab bar is platform chrome where users
  expect their own platform's glyphs, and the desktop app has no bottom tab bar
  for these to stay symmetric with. Content icons stay shared precisely BECAUSE
  those must match desktop. So the set's live justification is the desktop app
  and the website, and the three `resources/mobile/kanban-tab-{25,50,75}.png`
  rasters ship unclaimed as of that date. They are kept deliberately, not by
  oversight: the geometry is owned here either way, and retiring a published
  surface is a separate decision from recording that nobody currently takes it.

The APP marks joined on 2026-12-06 (branding #26): `app-desktop` (a monitor),
`app-mobile` (a phone) and `app-website` (a globe), which name one of
Kangentic's apps wherever a surface lists them. Their first consumer is the
Umami analytics boards (kangentic-relay #30), which draw each app's icon as a
16px `<img>` from one `FAVICON_URL` template that kangentic.com answers
(kangentic.com #181). The owner decided they ship from this package rather than
being drawn in kangentic.com, because the marks have uses beyond Umami: a
paired-device row in the desktop and phone apps, the website's download
section, the relay's `/admin`. Each ships twice: bare, `currentColor`, in
`assets/ui/`, and as a disc LOCKUP with its colours baked in, in
`resources/web/`.

## The rule

- All ui glyph geometry is DECLARED once, in `scripts/lib/ui-glyphs.mjs`. Every
  generator imports from it and declares none of its own.
- **The grid is IMPORTED, never restated.** `VIEW`, `INK_BOX`, `INK_MIN`,
  `STROKE` and `LEGIBILITY_FLOOR_PX` come from `lib/activity.mjs`. A ui glyph
  and an activity mark share one 24 grid, one 18-unit layout slot and stroke 2,
  so they sit level in the same row. Declaring a second copy of those numbers is
  the drift this repo's single-source rules exist to prevent, and
  `npm run check` fails on it.
- **The slot fixes a form's LONGER side.** That side spans 3 to 21, the
  activity set's INDICATOR keyline, which every ui glyph sits on (that set's
  controls take a wider one, and nothing here is a control). The shorter side
  is centred on 12 and sized OPTICALLY rather than stretched to a shared
  rectangle, per `activity-icon-geometry.md`. A landscape form (the monitor,
  x 3 to 21) is held to the width, the way an advance aligns a line of type; a
  portrait form (the phone, y 3 to 21, x 6 to 18) is held to the height. The
  kanban frame and the globe are square, so for them the slot and the box
  coincide. Every outline extremum sits on the integer lattice.
  - Corrected 2026-12-06 (decision 6A, branding #26). This read "The slot fixes
    width, not height. Every outline spans x 3 to 21". That held while the set
    was one square glyph, and the phone is the first form it cannot hold: a
    phone 18 wide is a tablet, and one 18 tall and 12 wide fails x 3 to 21.
    Holding the phone to the width anyway (6B, keep the rule and ship no bare
    phone) was rejected, because the desktop and phone apps need the bare
    `currentColor` phone to name a paired device. Width still aligns a row of
    landscape and square marks exactly as before; nothing that shipped moved.
- **`currentColor` only in `assets/ui/`. Never a hex there.** Same reason as the
  activity set: the three consumers do not share foreground token values, and a
  hex would pick one surface's palette for all of them. Tone is the consumer's
  to apply.
- **The app lockup is the one place this set paints explicit colour, and only
  in `resources/web/app-*`.** It is an app glyph in `CREAM` on the `RUST` disc,
  a 32-unit document with the glyph at scale 1 (`translate(4 4)`), so the
  18-unit slot is 0.5625 of the disc and stroke 2 is 1px at 16. Its colours are
  baked in because it is served as an `<img>` beside other sites' favicons, and
  an `<img>` resolves no stylesheet. Exactly those two hexes, never
  `currentColor`. It ships as an SVG, the file to serve because it
  re-rasterizes at the display's resolution, and one 64px PNG for a surface
  that refuses SVG.
  - **It is not a brandmark.** It borrows the disc's rust but carries no K and
    no F4k, so the two-tier rule (`mark-geometry-single-source.md`) and the
    `TIERING` check do not govern it, and `icon-drafting` records it as such.
- **The app marks' floor is 16px, bare and in the lockup (`APP_MIN_PX`), not
  the set's 12px indicator floor.** The review drew them at 16, 24 and 32 only,
  so 12 would be a promise nobody looked at, and the speaker slot and the
  globe's lens are the parts at risk below 16. `kanban` keeps 12. Lowering the
  app floor is a Design round with a 12px row on its page, not an edit.
- **A bare app glyph's manifest `role` names only self-toned surfaces.** Umami
  shows an app's icon as an `<img>`, where `currentColor` resolves to nothing,
  so the role sends it to the lockup instead. A role that listed Umami on the
  bare file would hand a consumer following `ui.json` literally a black glyph.
- **No state, no motion.** These are navigation marks. A glyph that needs an
  idle/working pair or a dash belongs in the activity set, which already owns
  that contract. Nothing here carries `pathLength`, because that attribute
  exists to normalize a dash and nothing here moves.
- **Never rasterize the currentColor master.** librsvg (the renderer behind
  sharp) has no cascade to resolve `currentColor` against, so the result is
  unspecified and has drifted between versions. `glyphRasterSvg()` rebuilds the
  same geometry with an explicit hex; only that reaches sharp.
- **iOS tab rasters ship only for a `tab` glyph (`kanban`), and they are
  TEMPLATE images that must be alpha-only.** UIKit discards
  every color channel and renders the alpha channel in the bar's tint, so an
  opaque background survives as a tinted block filling the tab slot. The rasters
  ship as pure white on transparency, and `gen-ui.mjs` asserts it rather than
  trusting it. This failure is invisible in this repo: it first appears in a
  store screenshot.
- **Tab raster sizes and stroke are keyed to the iOS tab bar.** 25pt at 1x/2x/3x,
  stroke 2, chosen for that surface against a 2.5 variant and a filled-lane
  variant. If another surface wants a different optical weight, that is a
  VARIANT, not a replacement: changing these invalidates the store screenshots
  captured against them.
- Iterate in named constants (`FRAME_R`, `LANE_X`, `LANE_TOP`, `LANE_END`,
  `MONITOR`, `PHONE_BODY_12`, `PHONE_HOME_BAR`, `PHONE_DETAIL_INSET`, `GLOBE`,
  `GLOBE_BULGE_WIDE`, `LOCKUP_VIEW`, `LOCKUP_SCALE`, `LOCKUP_FILL`), never ad-hoc
  numbers at a call site. A radius under review keeps an entry in
  `FRAME_R_ALTERNATES` with its reason rather than living as a magic number in
  the review sheet, and a rejected app-mark candidate keeps its entry in
  `APP_CANDIDATES`, `PHONE_DETAIL_CANDIDATES`, `LOCKUP_FILLS` or
  `LOCKUP_SCALES` with its dated `rejected` reason. `APP_PICKS` names the
  shipped ones, and both `GLYPHS` and the review page read it.
- **A Design round on the app marks renders with `--review`.** `node
  scripts/gen-ui.mjs --review` writes `exploration/ui/apps.html` from the lib
  and leaves `assets/` and `resources/` untouched, the `gen-priority.mjs`
  precedent.
- **Proportions may follow an icon library; path data may not be copied.** The
  activity set's blanket "no glyph comes from an icon library" does not govern
  here, because a navigation glyph has a shape users already recognise and
  inventing a novel kanban mark would cost legibility for nothing. What carries
  over is the METHOD: take the proportions, redraw them on this repo's ink box,
  and record the derivation. `THIRD-PARTY-NOTICES.md` names the source and its
  licence.

## Decision history: the app marks (do not re-litigate without new information)

Signed off by the owner on 2026-12-06 from the review page
https://claude.ai/artifact/NspbnSVBKF9eiUFXknR8UF (regenerated by `node
scripts/gen-ui.mjs --review` into `exploration/ui/apps.html`), over two rounds.
The owner named no picks of their own, so every decision took the page's
recommendation: **1A, 2A, 3C, 4B, 5B, 6A, 7A, 8B, 9A**. The starting point was
relay #30's canvas (artboard 6, "App names and icons"): white strokes 1.8 wide
on a 22-unit disc, with the owner's note "mobile needs some work". Its disc was
`#c0562e`, a one-digit slip for `RUST`; nothing ships the slip.

1. **Home: A, `lib/ui-glyphs.mjs` and `assets/ui/`**, ids `app-desktop`,
   `app-mobile`, `app-website` (the prefix keeps clear of `resources/mobile/`
   and of the F4k "board"). Rejected B, a seventh vocabulary
   (`lib/app-icons.mjs`, `assets/apps/`): one more lib, rule and gate for three
   marks that differ from `kanban` only in carrying a disc.
2. **Desktop: A, a monitor on a stand** (`MONITOR`: an 18 x 10 screen at r 2, a
   centred neck, a 10-unit base; ink box 20 x 16). Rejected B, a laptop (a
   14 x 10 screen over a full-width deck): the monitor is the canvas's form and
   lands crisp at 16, and the laptop's deck floats 2 units under the screen.
3. **Mobile body: C, 12 x 18 at r 3** (`PHONE_BODY_12`, ink box 14 x 20).
   Rejected A, the canvas phone ported (8 x 18, square corners, a 1-unit tick):
   it reads as a bar with a dot at 16. Rejected B, 10 wide, round 1's
   recommendation: the owner read it as "kind of skinny". Rejected D, 14 wide:
   its proportion closes on the monitor's (contrast 1.56) and at 16 it reads as
   a tablet or a small monitor, against the owner's round-2 note that "desktop
   and mobile (when rendered small) should look different enough visually from
   each other". Rejected E, 10 x 14: hard edges, but the least ink of the
   three marks, so it looks small beside its neighbours.
4. **Mobile detail: B, a speaker slot**, a 4-unit bar `PHONE_DETAIL_INSET` (4)
   below the body's top edge, so y 7. Rejected A, a home bar 4 above the bottom:
   it sits where the monitor's stand sits, so at 16 both read as a box with a
   bar at the bottom. Rejected C, nothing inside: the outline alone reads as a
   rounded card. Rejected the canvas's 1-unit tick: it merges to a dot at 16.
5. **Website: B, a wide lens** (`GLOBE` r 9, an equator, one meridian lens of
   two circular arcs bulged `GLOBE_BULGE_WIDE` 5, extrema on x 7 and 17).
   Rejected A, the canvas's narrow lens (bulge 3): its lines sit within about a
   pixel of the centre line at 16 and smudge into the equator.
6. **Keyline: A, the longer side fills 3 to 21, the shorter side is centred**,
   the correction to "The slot fixes a form's LONGER side" above. Rejected B,
   keep x 3 to 21 and ship no bare phone: it drops the `currentColor` phone the
   apps need to name a paired device.
7. **Lockup fill: A, a cream glyph on the rust disc.** Rejected B, the glyph
   knocked out of the disc (the brandmark's own move): the glyph takes whatever
   ground is behind it, so it goes dark on Umami's dark theme, and Umami's
   hover and selected tints show through it. Cream is one rendering on every
   ground.
8. **Glyph size in the lockup: B, scale 1** (`LOCKUP_VIEW` 32, `LOCKUP_SCALE`
   1). Measured at 16 CSS px with `strokeCoverage()` over the picked glyphs'
   straight strokes: softness 0.25 / 0.41 / 0.50 / 0.00 at 1x / 1.25x / 1.5x /
   2x, total 1.16, the best total of the three. It does not win every cell: at
   1.5x A is less soft (0.41 against 0.50). Rejected A, the canvas proportion
   (slot 15 of 32): stroke 0.83px at 16 and the softest total, 1.95. Rejected
   C, a larger glyph (slot 22 of 32): off the lattice at every size (1.93) and
   the thinnest rust ring.
9. **Files: A, the lockup SVG plus a 64 PNG**, both in `resources/web/`.
   Rejected B, the 64 PNG only: at 1.25x and 1.5x the browser resamples it and
   keeps none of its pixel alignment. Rejected C, adding 16 and 32 PNGs: no
   surface in view picks an exact raster.

Measured on the page at 16px, 1x: the picked phone against the monitor has a
proportion contrast of 1.79 (1.25 against 0.70) and an ink distance of 0.90
(alpha difference over union, `gen-activity.mjs`'s formula). The monitor
against the globe is 0.68.

**Accepted cost:** the 12-wide phone's side walls sit on even x (6 and 18), so
at 16 on a 1x screen each blurs across two pixels. They are hard at 2x. The
owner took this over the crisp but skinny 10-wide body.

- Corrected 2026-12-06, at the build. The review page offered 3C as "the icon
  libraries' proportion", and round 1 had put that at 0.7. Measured against
  lucide-react 1.88.0, lucide's `smartphone` is 12 x 20, 0.6: 3C shares its
  width, not its proportion. The pick stands, because it rested on the owner's
  read of the pixels, not on the comparison. `PHONE_BODY_12`'s comment carries
  the same correction.

## Enforcement (self-maintaining)

- **Gate (blocking):** `npm run check`'s `UI` check. It globs `assets/ui/*.svg`
  rather than enumerating them, so a new glyph cannot be invisible to it, and its
  strongest assertion is behavioural: the shipped SVG bytes, the app lockups in
  `resources/web/` and `ui.json` must equal what `lib/ui-glyphs.mjs` produces, so
  a hand-edit or a stale commit fails there rather than at the next
  regeneration. It also enforces the grid, `currentColor` in `assets/ui/`, that
  a lockup paints exactly `RUST` and `CREAM` and no `currentColor`, that every
  declared iOS tab raster and lockup raster EXISTS, that no undeclared SVG, tab
  raster or `resources/web/app-*` file sits beside them, and that no file
  outside the lib re-declares a named geometry constant. `SHIPPED_SVG` takes the
  lockup SVGs too, so `PALETTE` and `BANNED` read them.
  - Verified to bite 2026-12-06. A hand-edit of a shipped lockup (the disc's
    `r="16"` to `r="15"`) reports:

    ```
    UI        FAIL
        - resources/web/app-desktop.svg: drifts from lib/ui-glyphs.mjs output (regenerate, never hand-edit)
    ```

    Deleting `app-mobile-64.png` reports:

    ```
    UI        FAIL
        - resources/web/app-mobile-64.png: missing (declared by lib/ui-glyphs.mjs, run npm run gen:ui)
    ```

    And a knockout lockup (`LOCKUP_FILL` pointed at the rejected 7B), which the
    generator refuses below, also fails the paint assertion here:

    ```
    UI        FAIL
        - resources/web/app-desktop.svg: paints #000 #c0562f #fff, a lockup paints exactly RUST #c0562f and CREAM #fdfbf7
    ```

- **Gate (blocking): the keyline and the lattice.** Byte equality cannot see a
  geometry change that was REGENERATED, so the same check reads every shipped
  `assets/ui/*.svg`, takes EVERY element inside the root (not a list of known
  shapes), bounds each with the activity check's own `outlineBounds()` (rects,
  circles, polygons, and paths of absolute lines and circular arcs), and unions
  them. The longer side must span the indicator keyline, which it takes from
  `keylineFor()` in `lib/activity.mjs`, the written-out span, never derived
  from a ui constant; the shorter side must be centred on it; every extremum
  must be an integer. An element it cannot bound is reported as unverifiable,
  never passed. Verified 2026-12-06 by redrawing the phone's speaker bar as a
  `<line>`, regenerated: a shape list would have skipped it and measured the
  body alone.

  ```
  UI        FAIL
      - assets/ui/app-mobile.svg: an element's outline is not recognised, keyline unverifiable
  ```

  - The geometry itself was verified to bite the same day, each change
    regenerated first so byte equality passed. `PHONE_BODY_12.y` at 4 reports
    the longer side; `PHONE_BODY_12.x` at 5 the shorter one; `GLOBE_BULGE_WIDE`
    at 4.5 the lattice, whose 7.5 and 16.5 can only come from the arc bound,
    since every endpoint of the lens is on x 12:

    ```
    UI        FAIL
        - assets/ui/app-mobile.svg: outline x 6..18 y 4..22, its longer side is off the keyline 3..21
    UI        FAIL
        - assets/ui/app-mobile.svg: outline x 5..17 y 3..21, its shorter side is not centred on 12
    UI        FAIL
        - assets/ui/app-website.svg: outline extrema off the integer pixel lattice (7.5, 16.5)
    ```

- **Generator assertions (blocking):** `gen-ui.mjs` verifies every tab raster is
  alpha-only white on transparency, and every lockup raster is 64 x 64 RGBA with
  transparent corners, an opaque `RUST` pixel on the ring and at least one
  opaque `CREAM` pixel, before writing it, and throws otherwise. They live there
  rather than in the checker because they need sharp, and the checker is
  deliberately sync and dependency-free. The lockup's was verified to bite
  2026-12-06 with `LOCKUP_FILL` at `knockout`:

  ```
  Error: app-desktop-64.png: no opaque #fdfbf7 pixel, so the glyph never painted (a lockup is the glyph in CREAM #fdfbf7 on the RUST #c0562f disc)
  ```
- **CI gate (blocking):** `npm run gen:ui` runs in the determinism gate
  alongside the other generators, and CI runs `npm run check`, both on every
  pull request and every push to `main`.

## Scope

`scripts/**`, `assets/ui/**` and the app lockups `resources/web/app-*`. This is
a FOURTH visual vocabulary, distinct
from the brandmark (`lib/mark.mjs`, knockout-disc geometry), the mascot
(`lib/sprite.mjs`, pixel-art rect grids) and the activity set
(`lib/activity.mjs`, status marks with a motion contract). A fifth, the demo
pointer (`lib/pointer.mjs`), and a sixth, the priority meter
(`lib/priority.mjs`), have since joined and are not on this grid; see
`pointer-geometry.md` and `priority-meter-geometry.md`. The pixel-art rule's
ban on freehand `<path>` governs sprites, not these: a stroked navigation glyph
is not illustration. Review artifacts under `exploration/ui/` are exempt from
byte determinism.

Do not name a ui glyph `board`. The F4k brandmark is already documented
throughout this repo as "the board glyph", and two different assets under one
name is exactly the ambiguity these rules exist to prevent.
