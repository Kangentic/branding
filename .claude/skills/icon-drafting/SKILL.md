---
name: icon-drafting
description: The Kangentic brandmark/icon drafting harness - how to draft, refine, and export logo/icon candidates with the canonical scripts, the review discipline (size strips on light and dark, in-situ header renders), the frozen K glyph, the two-tier mark system, and the decision history of rejected directions. Read before any logo, favicon, app-icon, or brandmark work.
---

# Icon Drafting

How Kangentic's brandmark was drafted, and how to pivot it later without
re-learning everything. The whole exploration was done with scripted
SVG -> sharp renders - no design tools - reviewed from generated contact
sheets and live in-header renders. THIS REPO is the canonical home:
geometry lives in `scripts/lib/mark.mjs`, and no other file (in any repo)
may re-declare it.

## The chosen mark (July 2026): a two-tier system

The tier is picked by **DISPLAYED context, never raster resolution**:
card-K where the mark shows large, F4k where the OS shows it small. The
dividing line is who controls the displayed size (settled 2026-07-12):

- **Multi-resolution containers (.ico/.icns) and the desktop PNG ladder**
  supply a size-specific entry, so the mark tiers per entry: card-K at
  128+ (dock, Finder/Explorer large views), F4k at 16-64 (taskbar, tray,
  tab). `exploration/icon-concepts/preview.png` shows this boundary.
- **Single-image masters the OS downscales itself** (iOS/Play store
  icons, PWA/apple-touch/manifest icons, favicons) stay F4k. A card-K
  master shrunk to a ~60px home-screen icon is illegible - this is the
  bug that produced the rule, first mis-seen as "F4k everywhere" and then
  corrected to the container-vs-master line above.

**Card-K "F1bk knockout"** (`assets/brandmark.svg`, large surfaces):

- Rust disc (`#C0562F`).
- A rounded card punched clean through the disc (a true alpha hole, like
  the v1 blue-K logo) so the theme background flows through. The card is
  DERIVED from the glyph bbox + `CARD_MARGIN` (5), slightly portrait,
  auto-scaled so its corners sit `CARD_RING` (6) inside the disc. Never
  size the card independently of the glyph.
- A rust **K** floating in the card window: Microsoft Tai Le Bold, frozen
  as path data. The K's upper arm is severed near its end - the detached
  endpoint is filled **amber** (`#E8A33D`). The tip reads as both a status
  lamp and a card in flight, and stays typographically symmetric because
  it is literally the arm's own end (a paint.net construction,
  implemented as paint-erase-overpaint).

**The small-display mark - F4k board glyph** (`assets/brandmark-small.svg`;
every chrome-size app-icon surface): letterless - three column holes
through the rust disc, amber card mid-drop. Picked as "the clear, outright
winner" from an in-header live comparison (2026-07-12) against K-hole
disc, cream-K filled, small-cut card-K, and the pinwheel: at 24-26px the
chunky columns and amber card beat every letterform. Same knockout DNA as
the card-K (holes in the rust disc), so the tiers read as siblings.

Why two tiers: at small display the card-K fails STRUCTURALLY, not by degree -
the K is the same rust as the disc ring, so the eye merges them and reads
the cream window as the figure ("an O with a slot"). No cut or margin
tuning fixes it (`exploration/icon-concepts/_card-tight-compare.png`
documents the attempts).

**The theme-tinted in-app pair** (consumer-themed chrome, selected
2026-07-13): two `currentColor` variants for surfaces where the CONSUMER
controls the background (app sidebar/title-bar lockups on light/dark/
accent themes). Both are built in `lib/mark.mjs` as a single
`fill-rule="evenodd"` path (no defs/masks/ids, viewBox only) so consumers
can inline them repeatedly, use them as CSS `mask-image`, and tint them
with the surface's foreground; `currentColor` does NOT tint through
`<img>`.

- `brandmark-mono-amber.svg` (`f4kDuoSvg()`): theme-tinted disc, amber
  card KEPT - the DEFAULT themed lockup. Picked from a mono-vs-duotone
  render: the amber card is the gesture that makes the glyph the mark;
  pure mono at nav size drifts toward a generic monogram. The card sits
  on amber-vs-foreground contrast (subtle warm chip on dark themes,
  vivid on light ink), and amber-inside-dark-panels is the role the
  design language sanctions.
- `brandmark-mono.svg` (`f4kMonoSvg()`): ONE currentColor fill, all
  shape as alpha - the three columns AND the card are holes. The colored
  mark paints the amber card ON the rust disc, so a single-color card
  would vanish; in mono it is knocked out as a fourth hole. For strict
  monochrome contexts: hard accent themes, CSS-mask usage, and the
  source for a future macOS tray template PNG.

Both carry the SMALL-SIZE BREAKOFF TUNING (`F4K_MONO_MID_H` /
`F4K_MONO_CARD` in `lib/mark.mjs`, selected 2026-07-13): middle column
shortened 24 -> 20 units, card grown to 17 units and squared (rx 2),
card bottom still aligned with the outer columns. Theme tinting exposes
what amber-on-rust hides - with the canonical rects the 6-unit
column-to-card gap smudges shut at 20-24px and the card rounds to a
blob. The colored F4k keeps the canonical geometry; shipped icons are
untouched.

**The mobile OS-variant set** (added 2026-07-27, maintainer sign-off from
`exploration/review/mobile.png` the same day, `resources/mobile/`): the
platforms now ask for renditions of the SAME F4k glyph under system
recoloring, so all of them keep the CANONICAL geometry and vary only color:

- **iOS dark** (`ios-appstore-1024-dark.png`): the plain knockout - rust
  disc, alpha holes, amber card, NO background. iOS composites its own
  dark material behind it, so baking one in would double it.
- **iOS tinted** (`ios-appstore-1024-tinted.png`): grayscale, because iOS
  maps luminance onto the user's tint. Disc `#a8a8a8`, card `#ffffff` -
  the brand pair converted to sRGB luma (rust 113 / amber 172, ratio
  0.658) and normalised so the card lands at white. Keeping the card as a
  BRIGHTER CHIP is the same call the mono-vs-duotone review made: the
  card is the gesture that makes the glyph a mark.
- **Android themed** (`android-adaptive-monochrome.png`): white,
  alpha-shaped, card knocked out as a fourth hole (a painted card vanishes
  once the whole layer is one color). Same 66% safe zone as the foreground.
- **Android notification** (`notification-icon.png`): the ONE mobile
  surface on the MONO-TUNED geometry, because it displays at 24dp -
  exactly the band that tuning was selected for. Pure white on
  transparency (Android discards color and keeps only alpha), inset to
  Material's circular keyline (20 of 24dp) so it does not read oversized
  beside system icons.

Alternates kept viable as exports: `kdisc-knockout.svg` (K is the hole),
`kdisc-filled.svg` (cream K painted), F5k pinwheel (spinners/motion).
`assets/brandmark-filled.svg` is the fixed-appearance card-K for contexts
that reject alpha or sit on unknown grounds.

The Overseer mascot (amber pixel blob, three sparkle eyes - see the
`design-language` skill) is a SEPARATE asset: personality, not the icon.
Mascot != brandmark is deliberate (Claude Code's Clawd-vs-starburst split).

## The harness (canonical scripts)

| Script | Purpose |
|--------|---------|
| `scripts/lib/mark.mjs` | THE geometry: frozen K path, split-tip cuts, tight card, F4k glyph, knockout/square document builders, the `partsFor(size)` tier picker. Import from here; never re-declare. |
| `scripts/gen-brandmark.mjs` | Exploration harness: concept rounds, contact sheets, canonical SVG exports to `assets/`. `npm run gen`. |
| `scripts/gen-icons.mjs` | Production tree: every size/type for web, desktop (ICO/ICNS), and mobile into `resources/`. `npm run gen:icons`. |
| `scripts/lib/feature-graphic.mjs` | THE store art lockup and its copy (`STORE_LINE`), set at an integer multiplier in three frames: the Play feature graphic (1024x500, 1x) and the App Store header (3840x1646) and search art (3840x2560, both 2x). Imported by `gen-icons.mjs` (ships all three), `gen-review.mjs` (review bands) and `check-invariants.mjs` (the STORE gate). |
| `scripts/lib/pixelfont.mjs` | THE 5x7 plate font shared by the social image and the store art. Narrow coverage on purpose; `word()` throws on an unknown glyph. |

Still in kangentic.com `scripts/` pending migration: `gen-sprites.mjs`
(mascot), `gen-app-icons.mjs` (mascot icon sets), `gen-brand.mjs` (OG
image). The kangentic.com copy of `gen-brandmark.mjs` is slated for
removal - do not evolve geometry there.

Key mechanics:

- **The frozen K**: `K_PATH` is the Microsoft Tai Le Bold "K" outline,
  extracted ONCE via WPF (`FormattedText.BuildGeometry` ->
  `GetFlattenedPathGeometry`) at em=100, baseline 92.723. Never render
  brandmark text with `<text>` - path data keeps renders deterministic and
  SVGs portable. To change the typeface, re-run the extraction and update
  `K_PATH`/`K_B`/`K_BASELINE_IN_EM` in `lib/mark.mjs`.
- **The split-K (severed tip)**: paint-erase-overpaint. (1) full K,
  (2) `bandRect()` erases a gap band rotated to `ARM_A` across the upper
  arm, (3) `tipClipped()` overpaints everything past the gap in amber.
  The cut can sit anywhere on the arm with no clipping side effects.
  Cuts are in glyph space so they scale with the K: `CUT_CANON` (refined,
  128px+) vs `CUT_SMALL` (exaggerated tip + gap, below 128) via
  `cutFor(size)`.
- **Knockouts**: `knockout(size, holes, filled)` builds a rust disc with
  alpha holes via an SVG mask, then filled overlays on top. This is the
  theme-following rendition. `discOnSquare()` is the opaque rendition for
  surfaces that reject alpha (iOS, stores): holes reveal the cream square.
- **The tier rule**: `markFor(size)` in `gen-icons.mjs` picks
  `cardKParts(size)` at 128+ and `f4kParts()` below, but ONLY for
  size-specific entries the OS selects from (the .ico/.icns containers and
  the desktop PNG ladder). Every `squarePng`/single-master surface the OS
  downscales itself (stores, PWA, favicons) is hard-wired to `f4kParts()`,
  regardless of raster size - a 1024 store master is still F4k because it
  becomes the small home-screen icon. Feeding `cardKParts()` into a
  downscaled master is the wrong-icon bug; do not.
- **The native-vs-renderer boundary**: the tier rule above governs
  OS-owned icon surfaces, which are raster by requirement (electron-builder
  takes .ico/.icns/.png; Electron `nativeImage`/`Tray` decode no SVG) and
  always colored. Surfaces the APP renders itself (sidebar/title-bar
  lockups, empty states) consume `assets/*.svg` instead:
  `brandmark-mono-amber.svg` for themed lockups, `brandmark-mono.svg` for
  strict monochrome, `brandmark-small.svg` where the fixed palette works.

## Review discipline (what made this work)

1. Every candidate renders on a contact sheet at 192px AND
   48/32/26/24/16 strips, on cream/white AND warm-black/black. Judge marks
   at 16-32px FIRST - that is where icons live. **The mark must be
   unmistakable at 24x24** (the legibility floor).
2. For pixel truth, render at target size and nearest-upscale x8
   (`_zoom24.png` pattern in `exploration/icon-concepts/`).
3. **Contact sheets alone did NOT predict the F4k win; the live nav
   did.** For the final call, render candidates in an exact replica of the
   consuming surface (site header light + docs dark + browser-tab mocks)
   and review in place. `npm run gen:review` also writes
   `exploration/review/mobile.png` for the OS-owned mobile surfaces -
   home screen (light/dark/tinted), status bar, launcher mask, Play
   listing - because none of those are visible in the header mocks. That
   sheet reads the SHIPPED files back out of `resources/mobile/`, so it
   reviews the real artifact rather than a re-derivation.
4. Iterate in numbers, not adjectives: tip length, gap width, margin,
   ring, corner radius are all named constants in `lib/mark.mjs`.
5. Contrast math is non-negotiable: amber on cream is 2.05:1 (never text,
   soft as a graphic); amber on warm black 8.1:1; rust holds both modes
   (4.3:1 / 3.8:1) which is why the disc is rust.
6. Symmetry rules: nothing pokes past the glyph's box; arm
   terminals flush with cap/baseline; the tip must read as the arm's own
   severed end, not a foreign shape.

## Decision history (do not re-litigate without new information)

- Plain K-in-circle: too basic alone -> evolved into product-anatomy K.
- Pixel-glyph K in the disc: display concerns at icon sizes.
- Invader / pacman / plain block-with-eyes creatures: collide with
  OpenClaw, Pac-Man, Claude Code's icon.
- Rust-bodied creature: one shade from Claude Code's terracotta - the
  mascot went amber for agent-agnosticism.
- Ink marks: read "scary/dark"; ochre: dull; ink outline on the mascot:
  swallowed the silhouette; amber-as-K or amber-as-text on cream: fails
  contrast.
- Letterless-first branding (Slack argument): rejected for LARGE display
  on a young product. REVISED 2026-07-12 for small display: F4k board
  glyph IS the small-tier front door - at 24-26px letterless-and-chunky
  beats every K form. F5k pinwheel remains secondary (spinners/motion).
- K-hole disc and cream-K disc at nav size: legible and viable, but lost
  the live header review to F4k - the board glyph reads as a product mark
  where the tiny K reads as generic monogram.
- Card-K at nav size, any tuning: bigger tip cut, tight card - all failed;
  the rust-K-in-rust-ring merge is structural. Ink K in the card also
  rejected: the dark theme flows through the card window and swallows it.
- Hand-built polygon Ks (v3/v4): joint nubs, weave artifacts, clipped
  terminals -> replaced by the real font glyph. Lesson: use a real
  typeface for letterforms; construct only what type can't give you.
- The original fixed 56-unit card: 7-13 units of uneven cream margin -
  dead pixels at icon sizes -> replaced by the glyph-derived tight card.
- Mono-tuned geometry for the iOS tinted icon: rejected 2026-07-27. The
  tuning is scoped to 20-24px themed chrome; light and tinted sit in the
  same asset-catalog slot and the user toggles between them on one home
  screen, so a geometry change reads as the icon morphing. Tinted keeps
  canonical geometry and varies color only.
- Card knocked out (strict-mono logic) for the iOS tinted icon: rejected
  at maintainer sign-off 2026-07-27, from the side-by-side in
  `exploration/review/mobile.png`. Knocking the card out drops it to the
  columns' value, so the card stops reading as a card and the gesture
  that distinguishes the mark from three bars is lost. The
  duotone-grayscale variant (card as a brighter chip, disc `#a8a8a8` /
  card `#ffffff`) won and shipped.
  - Corrected 2026-07-29. This entry also claimed "at 60px the card hole
    and the shortened middle column merge into one notch". Measured down
    the centre column, they never merge: at 60px the disc bridge between
    them is 5px, about 8% of icon height and visible in an x8 crop (at
    120px it is 8px). The decision stands on the value-collapse reason
    above, which the render does support; the merge claim would have sent
    later work chasing a defect that is not there.
- Cream ground for the Play feature graphic: rejected at maintainer
  sign-off 2026-07-27. Play warns off pure-white grounds and cream is a
  near-white; the panel tint is the warmer, compliant ground and shipped.
  A dark/terminal ground was rendered in the same review and rejected -
  the ink wordmark vanishes on it and it would need a separately
  recolored lockup.
  - Corrected 2026-10-12. The panel tint is no longer what ships. The
    2026-08-03 redesign moved the graphic to the RUST ground with a cream
    wordmark (`lib/feature-graphic.mjs`; `gen-review.mjs` labels PANEL as
    "shipped through 2.7.1"). The cream rejection above still stands, and
    so does the dark ground's, for the reason `gen-review.mjs` now gives
    (dark-as-mood is off-system), not the vanishing ink wordmark, which no
    longer exists.
- Proof line on the store art: replaced 2026-10-12 at maintainer
  sign-off, from four rendered copy sets. The store stack now sets
  `STORE_LINE` ("NO ACCOUNT / E2E ENCRYPTED / 100% LOCAL") instead of
  `PROOF_LINE`. There were three reasons. Both stores bar price claims, so
  "$0 FOREVER" could not stay. The CLI count went stale with every new CLI.
  And the store art sells the mobile app. The backup is "what the app does"
  ("WATCH AGENTS / ANSWER PROMPTS / REVIEW DIFFS"). A blend of the two sets
  was rejected; each set stays one idea. A two-line price-free proof stack,
  with an even-spacing variant, was rendered and dropped, because three
  lines keep the settled stack rhythm. The social image keeps `PROOF_LINE`.
- App Store 16:9 universal asset (5244x2950): not shipped, 2026-10-12.
  Its reported safe box (1402 wide) only fits a 1x lockup, 15.6% of the
  canvas width against 42.5% in the dedicated 21:9 header. The dedicated
  header and search files cover both slots at full size.
- Canonical F4k rects in the mono pair: review finding 2026-07-13, the
  breakoff is illegible at 20-24px when theme-tinted. Five geometries
  (v0-v4) rendered at 16/24 and 64/192, pixel-truth zooms; the
  maintainer picked v4 (column 20, card y52 h17 rx2) from the
  side-by-side. Wider-gap-only v1/v2 and the shorter-column v3
  superseded. Scope deliberately mono-pair-only: amber-on-rust masks
  the smudge on colored surfaces and shipped icons stay byte-identical.
- The app marks' disc lockups (`resources/web/app-*`, signed off
  2026-12-06, branding #26) are NOT brandmarks and are not a third tier.
  They put a ui glyph (a monitor, a phone, a globe) in cream on the rust
  disc so Umami can show an app's icon beside other sites' favicons, but
  they carry no K and no F4k, so neither the two-tier rule nor `TIERING`
  governs them, and a review should not flag them as card-K on a
  downscaled surface. Their geometry and decision history live in
  `lib/ui-glyphs.mjs` and `ui-glyph-geometry.md`, not here. The glyph
  knocked out of the disc (this mark's own move) was rejected for them:
  it takes the ground behind it and goes dark on Umami's dark theme.

## Where everything lives

- `assets/` - the canonical SVG marks (both tiers + filled + the
  mono/mono-amber in-app pair).
- `resources/` - the production tree per surface (web/desktop/mobile);
  see `resources/README.md` for the per-file table. Consumers copy from
  here or take the npm package; they never generate icons themselves.
- `archive/v1/` - the blue-K brand, frozen verbatim. Never regenerate,
  never edit. A future rebrand archives the v2 line the same way before
  the major bump (`/release` enforces this).
- `exploration/` - concept renders and every review contact sheet.
