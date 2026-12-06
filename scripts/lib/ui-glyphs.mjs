// lib/ui-glyphs.mjs - THE ui glyph geometry: the NAVIGATION and surface marks
// the desktop app, the mobile app, and the website all render. Every generator
// imports from here; no other file may re-declare these constants (the
// mark.mjs / sprite.mjs / activity.mjs precedent).
//
// This is the repo's FOURTH visual vocabulary. lib/mark.mjs is knockout-disc
// brand geometry; lib/sprite.mjs is pixel-art rect grids (illustration, per
// design-language); lib/activity.mjs is agent STATUS marks, which carry state
// pairs and a motion contract. These are stroked glyphs: no state, no motion,
// no brand color of their own. They inherit currentColor from the surface that
// renders them. The pixel-art "never freehand <path>" rule governs sprites, not
// this file.
//
// Two kinds of glyph live here:
//   - kanban, the NAVIGATION mark for the board surface, with iOS tab rasters.
//   - app-desktop, app-mobile, app-website, the APP MARKS that name one of
//     Kangentic's apps wherever a surface lists them (branding #26, signed off
//     2026-12-06). Each also ships a disc LOCKUP, the one place this file emits
//     explicit color: see "The disc lockup" below.
//
// It shares the activity set's grid rather than restating it: same 24 viewBox,
// same 18-unit layout slot, same stroke 2, so a board tab icon and an agent
// status mark sit on one baseline in the same row. Those constants are DECLARED
// in lib/activity.mjs and IMPORTED here, because declaring them twice is the
// drift this repo's single-source rules exist to prevent.
//
// The slot fixes a form's LONGER side, not a shared rectangle: that side spans
// 3 to 21 (the activity set's INDICATOR keyline) and the shorter side is centred
// on 12, sized optically (see activity-icon-geometry). The kanban frame is
// square, so there the slot and the box coincide. The phone is the portrait case
// that forced the wording: it spans y 3 to 21 and x 6 to 18.
//
// ---------------------------------------------------------------------------
// PROVENANCE
//
// The kanban glyph's proportions follow lucide's `SquareKanban` (ISC licensed),
// which is the shape kangentic-mobile reviewed and chose for its Board tab at
// stroke 2.0, against a 2.5 variant and a filled-lane variant. See
// THIRD-PARTY-NOTICES.md for the full ISC notice.
//
// The geometry is DECLARED here as named constants rather than vendored as path
// data, following the precedent this repo already set with lucide Mail's flap
// ratios (exploration/activity/compare.html): the angle is lucide's and the ink
// box is ours. That distinction is load-bearing rather than ceremonial. The
// activity set exists precisely BECAUSE stock library glyphs disagreed about
// their ink boxes, and copying a path in would reintroduce the coupling those
// marks were redrawn to remove. Here the redraw is exact, not approximate:
// SquareKanban's frame is already 3,3,18,18, which IS this repo's ink box.
//
// The app marks are common forms (a monitor on a stand, a phone, a globe with
// an equator and a meridian lens); lucide's `monitor`, `smartphone` and `globe`
// are the nearest references, and THIRD-PARTY-NOTICES.md names them. They are
// drawn from relay #30's canvas drafts on this grid, at their own proportions;
// no path data is copied. Measured against lucide-react 1.88.0 on 2026-12-06:
// the phone shares `smartphone`'s 12 width (lucide 12 x 20, here 12 x 18), and
// the globe shares `globe`'s construction, one lens of two circular arcs
// (lucide bulges it 4 on radius 10, here 5 on radius 9).
//
// The consuming apps still depend on an icon library for their several hundred
// OTHER icons, and that is untouched. This set is additive.
// ---------------------------------------------------------------------------

import { VIEW, INK_BOX, INK_MIN, STROKE, LEGIBILITY_FLOOR_PX } from "./activity.mjs";
import { CREAM, RUST } from "./mark.mjs";

// Every derived number is rounded here so float error never reaches the path
// data (determinism + clean diffs), per lib/mark.mjs and lib/activity.mjs.
const n = (v) => +v.toFixed(4);

// ---------------------------------------------------------------------------
// Element builders. No pathLength anywhere in this set: that attribute exists to
// normalize a dash for motion, and nothing here moves.
// ---------------------------------------------------------------------------

const rect = (x, y, w, h, r) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}"/>`;
const path = (d) => `<path d="${d}"/>`;
const hline = (x0, x1, y) => path(`M${n(x0)} ${n(y)}H${n(x1)}`);
const vline = (x, y0, y1) => path(`M${n(x)} ${n(y0)}V${n(y1)}`);
const circle = (cx, cy, r) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`;
const box = ({ x, y, w, h, r }) => rect(x, y, w, h, r);

// ---------------------------------------------------------------------------
// The kanban glyph. A board frame with three lanes of unequal fill.
// ---------------------------------------------------------------------------

// The frame's corner radius. 2, not the activity chip's 3: this reads as a board
// edge rather than a screen bezel, and 2 is the value reviewed and chosen for
// the mobile tab bar. Iterating it means changing this constant, never a call
// site. A 3 alternate renders on the contact sheet for comparison.
export const FRAME_R = 2;

// The lanes. Three columns of DIFFERENT length is the whole idea: equal bars
// read as a list or a split view (which is exactly how the SF Symbols
// `rectangle.split.3x1` candidates failed), while unequal ones read as columns
// holding different amounts of work.
//
// x at 8/12/16 is symmetric about the grid centre (12) and leaves equal 5-unit
// margins to each ink-box wall. All three share a top edge so the row reads as
// one board rather than three floating bars.
export const LANE_TOP = 7;
export const LANE_X = [8, 12, 16];
export const LANE_END = [14, 11, 16];

const inkBox = (r) => rect(INK_MIN, INK_MIN, INK_BOX, INK_BOX, r);

// A vertical lane from the shared top edge down to its own end.
const lane = (x, top, end) => path(`M${n(x)} ${n(top)}V${n(end)}`);

// Parameterized on the radius ONLY so the review sheet can draw the alternate
// beside the shipped one. The shipped glyph always uses FRAME_R; nothing else
// may pass a radius, or the byte-equality check has no stable value to compare.
export const kanbanBodyWithFrameR = (r) =>
  inkBox(r) + LANE_X.map((x, i) => lane(x, LANE_TOP, LANE_END[i])).join("");

const kanbanBody = () => kanbanBodyWithFrameR(FRAME_R);

// Radii drawn side by side on the contact sheet. The maintainer settles this
// from pixels; until then the shipped value is FRAME_R above.
export const FRAME_R_ALTERNATES = [
  { r: 2, note: "SHIPPED - lucide's radius" },
  { r: 3, note: "the activity chip radius" },
];

// ===========================================================================
// THE APP MARKS (branding #26). Signed off 2026-12-06 by the owner, every
// decision on the review page's recommendation (1A, 2A, 3C, 4B, 5B, 6A, 7A,
// 8B, 9A): https://claude.ai/artifact/NspbnSVBKF9eiUFXknR8UF, regenerated by
// `node scripts/gen-ui.mjs --review` into exploration/ui/apps.html.
//
// Three marks that name one of Kangentic's apps wherever a surface lists them:
// Desktop (a monitor), Mobile (a phone), Website (a globe). First consumer:
// the Umami analytics boards (kangentic-relay #30), which draw each app's icon
// as a 16px <img> through one FAVICON_URL template that kangentic.com answers
// (kangentic.com #181). Others named at sign-off: the desktop and phone apps
// when they show a paired device, kangentic.com's download section, and the
// relay's /admin page.
//
// The starting point was relay #30's canvas (artboard 6, "App names and
// icons"): white strokes 1.8 wide on a 22-unit disc. It is redrawn here on
// this set's own 24 grid and stroke 2, so every candidate below is a port of
// it or a departure from it, never the canvas path. The canvas drew its disc
// #c0562e, a one-digit slip for RUST; nothing here uses the slip.
//
// Every candidate the review drew is kept, the rejected ones with their dated
// reason (the activity set's precedent), so the review page regenerates and
// the record cannot be lost. APP_PICKS names the shipped ones; GLYPHS reads it.
// ===========================================================================

/** The canvas drafts exactly as relay #30 drew them: 22 viewBox, stroke 1.8. */
export const CANVAS_DRAFT = {
  view: 22,
  stroke: 1.8,
  desktop: "M6 7h10v7H6z M9 17h4 M11 14v3",
  mobile: "M8.5 5h5v12h-5z M10.5 15h1",
  website: "M11 5.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11z M5.5 11h11 M11 5.5c-2 2-2 9 0 11 M11 5.5c2 2 2 9 0 11",
};

// Coordinates are chosen ODD where a stroke runs straight. The lockup (below)
// draws this grid at scale 1 inside a 32-unit disc, so a 16px lockup is half
// scale: an odd coordinate lands on a pixel centre and its 1px stroke is hard,
// an even one straddles two pixels. At the bare 24 every integer is hard.
// The centred strokes (the monitor's neck, the globe's equator) cannot be odd
// and are the known soft lines, and so are the shipped phone's side walls
// (PHONE_BODY_12, an accepted cost recorded at sign-off).

// --- Desktop -----------------------------------------------------------------

// SHIPPED (2A). A 16:9-ish screen on a stand. The canvas's form, refitted to
// the slot: screen 18 x 10 (1.8, against 16:9's 1.78), neck down the centre,
// base 10. Ink box 20 x 16 with the stroke, proportion 1.25.
export const MONITOR = { screen: { x: 3, y: 5, w: 18, h: 10, r: 2 }, neck: { x: 12, y0: 15, y1: 19 }, base: { x0: 7, x1: 17, y: 19 } };

// Rejected (2B). A laptop: a smaller screen over a deck wider than it.
export const LAPTOP = { screen: { x: 5, y: 5, w: 14, h: 10, r: 2 }, deck: { x0: 3, x1: 21, y: 19 } };

// --- Mobile ------------------------------------------------------------------

// Rejected (3A). The canvas body, ported: 5 x 12 on 22 is 0.42 wide-to-tall,
// here 8 x 18, square-cornered (the canvas drew a plain rect; round joins
// soften it to r 1), with the canvas's 1-unit tick 3 units above the bottom.
export const PHONE_BODY_DRAFT = { x: 8, y: 3, w: 8, h: 18, r: 0 };
export const PHONE_TICK_DRAFT = { x0: 11.5, x1: 12.5, y: 18 };

// Rejected (3B, round 1). 10 x 18 (0.56) with r 3, the corner a modern phone
// actually has, between a real handset's 0.49 and lucide's `smartphone` at
// 0.6. Every edge on odd x. The owner read it as "kind of skinny".
export const PHONE_BODY = { x: 7, y: 3, w: 10, h: 18, r: 3 };

// Round 2, each changing ONE dimension of PHONE_BODY.
// SHIPPED (3C). 12 x 18 (0.67). Centred on x 12, a 12-unit body has to sit on
// EVEN x (6 and 18), which straddles two pixels in a 16px lockup on a 1x
// screen; hard at 2x. Accepted at sign-off.
//   Corrected 2026-12-06, at the build. The review offered this as "the icon
//   libraries' proportion" (and round 1 put that at 0.7). Measured against
//   lucide-react 1.88.0, lucide's `smartphone` is 12 x 20, 0.6: this body
//   shares lucide's WIDTH, not its proportion, and is the stouter of the two.
//   The pick stands, because it rested on the owner's read of the pixels
//   ("kind of skinny" for 10 wide), not on the comparison.
export const PHONE_BODY_12 = { x: 6, y: 3, w: 12, h: 18, r: 3 };
// Rejected (3D). 14 x 18 (0.78), odd x again, but its proportion closes on
// the monitor's.
export const PHONE_BODY_14 = { x: 5, y: 3, w: 14, h: 18, r: 3 };
// Rejected (3E). 10 x 14 (0.71): less skinny by losing height.
export const PHONE_BODY_SHORT = { x: 7, y: 5, w: 10, h: 14, r: 3 };

// The detail bar: 4 wide, centred. Its y comes from the body: it sits
// PHONE_DETAIL_INSET inside the top edge (a speaker slot, SHIPPED 4B) or the
// bottom edge (a home bar, rejected 4A).
export const PHONE_HOME_BAR = { x0: 10, x1: 14, y: 17 };
export const PHONE_DETAIL_INSET = 4;

export const PHONE_BODIES = [
  { id: "10", body: PHONE_BODY, note: "10 x 18, round 1" },
  { id: "12", body: PHONE_BODY_12, note: "12 x 18" },
  { id: "14", body: PHONE_BODY_14, note: "14 x 18" },
  { id: "short", body: PHONE_BODY_SHORT, note: "10 x 14" },
];
export const PHONE_DETAILS = ["home-bar", "speaker", "bare"];

/** A phone: one body carrying one detail. The two were decided separately. */
export function phoneGlyph(bodyId, detail) {
  const b = PHONE_BODIES.find((x) => x.id === bodyId)?.body;
  if (!b) throw new Error(`ui-glyphs: no phone body "${bodyId}"`);
  if (!PHONE_DETAILS.includes(detail)) throw new Error(`ui-glyphs: no phone detail "${detail}"`);
  const y = detail === "speaker" ? b.y + PHONE_DETAIL_INSET : b.y + b.h - PHONE_DETAIL_INSET;
  return box(b) + (detail === "bare" ? "" : hline(PHONE_HOME_BAR.x0, PHONE_HOME_BAR.x1, y));
}

// --- Website -----------------------------------------------------------------

// A globe: the outline, the equator, and one meridian lens. The lens is two
// circular arcs (no cubics, so check-invariants' bounder can measure them)
// through the poles; `bulge` is how far each swings off the centre line.
export const GLOBE = { cx: 12, cy: 12, r: 9 };
// Rejected (5A). The canvas lens, ported: 0.27 of the radius there, 3 units
// here (0.33, the nearest that keeps the lens extrema on odd x: 9 and 15).
export const GLOBE_BULGE_DRAFT = 3;
// SHIPPED (5B). The wide lens: 5 units (0.56 of the radius), extrema on x 7
// and 17, arc radius 10.6.
export const GLOBE_BULGE_WIDE = 5;

const lensArcR = (bulge) => n(((GLOBE.r * 2) ** 2 / 4 + bulge ** 2) / (2 * bulge));
const globeBody = (bulge) => {
  const { cx, cy, r } = GLOBE;
  const R = lensArcR(bulge);
  return (
    circle(cx, cy, r) +
    hline(cx - r, cx + r, cy) +
    path(`M${cx} ${cy - r}A${R} ${R} 0 0 0 ${cx} ${cy + r}A${R} ${R} 0 0 0 ${cx} ${cy - r}`)
  );
};

// --- The candidates ------------------------------------------------------------
//
// One idea each. `hint` lists the straight stroke centrelines (x, y) the review
// page's softness matrix scores; curves anti-alias wherever they sit and are
// left out (the globe's circle is scored at its four extrema only, which is
// generous). `rejected` carries the dated reason a candidate did not ship.

export const APP_CANDIDATES = {
  desktop: [
    {
      id: "monitor",
      idea: "A monitor on a stand",
      note: "The canvas's form on this grid: 18 x 10 screen, centred neck, 10-unit base.",
      body: () => {
        const { screen, neck, base } = MONITOR;
        return box(screen) + vline(neck.x, neck.y0, neck.y1) + hline(base.x0, base.x1, base.y);
      },
      hint: { x: [3, 21, 12], y: [5, 15, 19] },
    },
    {
      id: "laptop",
      idea: "A laptop",
      note: "A 14 x 10 screen over a full-width deck. Most desktop installs run on one.",
      rejected: "2026-12-06: the monitor is the canvas's form and lands crisp at 16; the laptop's deck floats 2 units under the screen.",
      body: () => box(LAPTOP.screen) + hline(LAPTOP.deck.x0, LAPTOP.deck.x1, LAPTOP.deck.y),
      hint: { x: [5, 19], y: [5, 15, 19] },
    },
  ],
  mobile: [
    {
      id: "draft",
      idea: "The canvas phone, ported",
      note: "8 x 18, square corners, the canvas's 1-unit tick.",
      before: true,
      rejected: "2026-12-06: reads as a bar with a dot at 16. The owner's note on the canvas: mobile needs some work.",
      body: () => box(PHONE_BODY_DRAFT) + hline(PHONE_TICK_DRAFT.x0, PHONE_TICK_DRAFT.x1, PHONE_TICK_DRAFT.y),
      hint: { x: [8, 16], y: [3, 21] },
    },
    // The BODY candidates, drawn bare so only the silhouette changes. The
    // detail inside is its own decision, PHONE_DETAIL_CANDIDATES below. Round 1
    // offered body and detail together on the 10-wide body; round 2 split them
    // after the owner's two notes (skinny; desktop and mobile must look
    // different enough when small).
    {
      id: "body-10",
      bodyId: "10",
      idea: "10 wide",
      note: "10 x 18 (0.56), round 1's body. Every edge on odd x, hard at 16.",
      rejected: "2026-12-06: the owner read it as \"kind of skinny\".",
      body: () => phoneGlyph("10", "bare"),
      hint: { x: [7, 17], y: [3, 21] },
    },
    {
      id: "body-12",
      bodyId: "12",
      idea: "12 wide",
      note: "12 x 18 (0.67), lucide's smartphone width on an 18 height (lucide's is 12 x 20, 0.6). Its side walls sit on even x, so they blur across two pixels at 16 on a 1x screen; hard at 2x.",
      body: () => phoneGlyph("12", "bare"),
      hint: { x: [6, 18], y: [3, 21] },
    },
    {
      id: "body-14",
      bodyId: "14",
      idea: "14 wide",
      note: "14 x 18 (0.78), hard edges again. Stout, and its proportion closes on the monitor's.",
      rejected: "2026-12-06: proportion contrast with the monitor falls to 1.56 and at 16 it reads as a tablet or a small monitor, against the owner's note that desktop and mobile must look different enough when small.",
      body: () => phoneGlyph("14", "bare"),
      hint: { x: [5, 19], y: [3, 21] },
    },
    {
      id: "body-short",
      bodyId: "short",
      idea: "10 wide, shorter",
      note: "10 x 14 (0.71). Less skinny by losing height instead of gaining width, hard edges.",
      rejected: "2026-12-06: the least ink of the three marks, so it looks small beside its neighbours.",
      body: () => phoneGlyph("short", "bare"),
      hint: { x: [7, 17], y: [5, 19] },
    },
  ],
  website: [
    {
      id: "globe",
      idea: "The canvas globe, ported",
      note: "Outline, equator and a narrow lens (bulge 3), the canvas's proportions.",
      rejected: "2026-12-06: the lens lines sit within about a pixel of the centre line at 16 and smudge into the equator.",
      body: () => globeBody(GLOBE_BULGE_DRAFT),
      hint: { x: [3, 21], y: [3, 21, 12] },
    },
    {
      id: "globe-wide",
      idea: "A globe with a wide lens",
      note: "The lens swings to bulge 5, so its lines sit clear of the centre at 16.",
      body: () => globeBody(GLOBE_BULGE_WIDE),
      hint: { x: [3, 21], y: [3, 21, 12] },
    },
  ],
};

// The phone's detail, decided apart from its body and drawn on the shipped body.
export const PHONE_DETAIL_CANDIDATES = [
  {
    id: "home-bar",
    idea: "A home bar",
    note: "A 4-unit bar 4 units above the bottom edge, where a phone's gesture bar sits. It sits where the monitor's stand sits.",
    rejected: "2026-12-06: it sits where the monitor's stand sits, so at 16 both read as a box with a bar at the bottom.",
  },
  {
    id: "speaker",
    idea: "A speaker slot",
    note: "The same bar 4 units below the top edge. The phone's mark sits at the top, the monitor's at the bottom.",
  },
  {
    id: "bare",
    idea: "Nothing inside",
    note: "The outline alone. The silhouette has to say phone by itself.",
    rejected: "2026-12-06: the outline alone reads as a rounded card rather than a phone.",
  },
];

/** The shipped picks, one per decision. GLYPHS and the review page both read it. */
export const APP_PICKS = { desktop: "monitor", mobile: "body-12", mobileDetail: "speaker", website: "globe-wide" };

export const appCandidate = (app, id) => {
  const c = APP_CANDIDATES[app]?.find((x) => x.id === id);
  if (!c) throw new Error(`ui-glyphs: no ${app} candidate "${id}"`);
  return c;
};

/** The straight strokes a detail adds, for the softness matrix. */
export const phoneDetailHintY = (bodyId, detail) => {
  const b = PHONE_BODIES.find((x) => x.id === bodyId).body;
  if (detail === "bare") return [];
  return [detail === "speaker" ? b.y + PHONE_DETAIL_INSET : b.y + b.h - PHONE_DETAIL_INSET];
};

/** A shipped app mark's body, from APP_PICKS. The phone is the picked body carrying the picked detail. */
export const appBody = (app) =>
  app === "mobile"
    ? phoneGlyph(appCandidate("mobile", APP_PICKS.mobile).bodyId, APP_PICKS.mobileDetail)
    : appCandidate(app, APP_PICKS[app]).body();

// The bare glyph's role names only surfaces that supply its tone. Umami shows an
// app's icon as an <img>, where currentColor resolves to nothing, so it takes
// the lockup, and the role says so rather than letting a consumer find out.
const appRole = (name) =>
  `the ${name} app, in the surface's own tone (a paired-device row, the download section, the relay's /admin). As an <img> beside other sites' favicons (Umami), use its lockup instead.`;

// The smallest size the app marks were REVIEWED at: Umami's 16px <img>. The
// review drew 16, 24 and 32 only, so the set's 12px indicator floor
// (LEGIBILITY_FLOOR_PX) would be a promise nobody looked at; the speaker slot
// and the globe's lens are the parts at risk below 16. Lowering it is a Design
// round, not an edit here.
export const APP_MIN_PX = 16;

// ---------------------------------------------------------------------------
// The set.
//
// `tab: true` marks a glyph that ships iOS tab rasters (kanban only).
// `kind: "app"` marks an app mark, which also ships a disc lockup.
// ---------------------------------------------------------------------------

export const GLYPHS = [
  {
    id: "kanban",
    role: "the board surface (mobile Board tab, desktop and web board nav)",
    body: kanbanBody(),
    minPx: LEGIBILITY_FLOOR_PX,
    tab: true,
  },
  { id: "app-desktop", kind: "app", role: appRole("Desktop"), body: appBody("desktop"), minPx: APP_MIN_PX },
  { id: "app-mobile", kind: "app", role: appRole("Mobile"), body: appBody("mobile"), minPx: APP_MIN_PX },
  { id: "app-website", kind: "app", role: appRole("Website"), body: appBody("website"), minPx: APP_MIN_PX },
];

export const glyphById = (id) => {
  const g = GLYPHS.find((x) => x.id === id);
  if (!g) throw new Error(`ui-glyphs: no glyph "${id}"`);
  return g;
};

// ---------------------------------------------------------------------------
// Tab rasters. iOS is the ONLY consumer that cannot take the SVG: UITabBarItem
// needs a real UIImage. Web and desktop render assets/ui/*.svg directly and get
// no PNG, deliberately. Only `tab` glyphs get them.
//
// 25pt is the iOS tab-bar metric, at 1x/2x/3x. These sizes and the stroke were
// chosen for that surface specifically; a different optical weight elsewhere is
// a VARIANT, not a replacement, and changing these invalidates the store
// screenshots captured against them.
// ---------------------------------------------------------------------------

export const TAB_PT = 25;
export const TAB_SCALES = [1, 2, 3];
export const TAB_SIZES = TAB_SCALES.map((s) => TAB_PT * s);

/** A shipped glyph's vector filename. One glyph, one file, named as its id. */
export const fileFor = (glyph) => `${glyph.id}.svg`;

/** A shipped tab raster's filename. */
export const rasterFileFor = (glyph, size) => `${glyph.id}-tab-${size}.png`;

// ---------------------------------------------------------------------------
// The disc lockup.
//
// Where a surface shows app icons beside other sites' favicons (Umami), a bare
// currentColor glyph has no ground to read on. The lockup puts the glyph on the
// brand's rust disc, so the three read as one product there. It is NOT a
// brandmark: it carries no K and no F4k, so the brandmark tiering does not
// govern it.
//
// The lockup is its own 32-unit document. A glyph is placed by a uniform scale
// `s` about the centre. At s 1 the 24 grid sits at 4..28, so the 18-unit slot
// is 0.5625 of the disc, every lockup unit is half a px at 16 and one px at 32,
// and the stroke stays 2 units (1px at 16).
//
// It is the one place this file emits explicit color, and only into
// resources/web/: it is served as an <img> and rasterized by sharp, neither of
// which resolves a cascade. assets/ui/ stays currentColor only.
// ---------------------------------------------------------------------------

export const LOCKUP_VIEW = 32;
// SHIPPED (8B): scale 1. SHIPPED (7A): the cream glyph.
export const LOCKUP_SCALE = 1;
export const LOCKUP_FILL = "cream";
// SHIPPED (9A): the SVG plus one 64px PNG, crisp at 16 on a 2x screen, for any
// surface that refuses SVG. The SVG is the one to serve: it re-rasterizes at the
// display's own resolution, where a resampled PNG keeps no pixel alignment.
export const LOCKUP_RASTER_SIZES = [64];

export const LOCKUP_SCALES = [
  {
    id: "draft",
    s: 15 / 18,
    idea: "The canvas proportion",
    note: "Slot 15 of 32 (0.47), about what the canvas drew. Stroke 1.67 units, 0.83px at 16.",
    rejected: "2026-12-06: stroke 0.83px at 16 and the softest total of the three (1.95 against 1.16).",
  },
  {
    id: "lattice",
    s: 1,
    idea: "Scale 1, on the lattice",
    note: "Slot 18 of 32 (0.56). Odd coordinates land on pixel centres at 16 and on edges at 32.",
  },
  {
    id: "large",
    s: 22 / 18,
    idea: "A larger glyph",
    note: "Slot 22 of 32 (0.69). Most glyph, thinnest ring, and off the lattice at every size.",
    rejected: "2026-12-06: off the lattice at every size (total 1.93) and the thinnest rust ring.",
  },
];
export const LOCKUP_FILLS = [
  {
    id: "cream",
    idea: "Cream glyph on the rust disc",
    note: "One rendering on every ground. The canvas's idea, in the CREAM token rather than white.",
  },
  {
    id: "knockout",
    idea: "Glyph cut out of the rust disc",
    note: "The brandmark's own move (F4k is holes in the disc): the page's ground shows through the glyph.",
    rejected: "2026-12-06: the glyph takes whatever ground is behind it, so it goes dark on Umami's dark theme and the hover and selected tints show through it.",
  },
];

/**
 * A disc lockup document. Explicit hexes only, never currentColor. The
 * knockout (a rejected candidate, kept for the review page) cuts the glyph with
 * a mask, which an <img> SVG and librsvg both honour.
 */
export function lockupSvg(body, { s = 1, fill = "cream", size = LOCKUP_VIEW, disc = RUST, glyph = CREAM, id = "k" } = {}) {
  const V = LOCKUP_VIEW;
  const o = n((V - VIEW * s) / 2);
  const g = (color) =>
    `<g transform="translate(${o} ${o}) scale(${n(s)})" fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${V} ${V}" width="${size}" height="${size}">`;
  if (fill === "knockout") {
    return (
      open +
      `<mask id="${id}"><circle cx="${V / 2}" cy="${V / 2}" r="${V / 2}" fill="#fff"/>${g("#000")}</mask>` +
      `<circle cx="${V / 2}" cy="${V / 2}" r="${V / 2}" fill="${disc}" mask="url(#${id})"/></svg>`
    );
  }
  return open + `<circle cx="${V / 2}" cy="${V / 2}" r="${V / 2}" fill="${disc}"/>${g(glyph)}</svg>`;
}

/** The SHIPPED lockup for an app glyph: this is what resources/web/app-*.svg contains. */
export const appLockupSvg = (glyph, { size = LOCKUP_VIEW } = {}) =>
  lockupSvg(glyph.body, { s: LOCKUP_SCALE, fill: LOCKUP_FILL, size });

/** A shipped lockup's vector filename, under resources/web/. */
export const lockupFileFor = (glyph) => `${glyph.id}.svg`;

/** A shipped lockup raster's filename, under resources/web/. */
export const lockupRasterFileFor = (glyph, size) => `${glyph.id}-${size}.png`;

/** The canvas draft lockup as relay #30 drew it, disc corrected to RUST. Review only. */
export function canvasDraftLockupSvg(app, { size = 22, disc = RUST } = {}) {
  const V = CANVAS_DRAFT.view;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${V} ${V}" width="${size}" height="${size}">` +
    `<circle cx="${V / 2}" cy="${V / 2}" r="${V / 2}" fill="${disc}"/>` +
    `<path d="${CANVAS_DRAFT[app]}" fill="none" stroke="#ffffff" stroke-width="${CANVAS_DRAFT.stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );
}

/** Where a glyph coordinate lands in the lockup's 32 units at scale s. */
export const lockupCoord = (c, s) => n((LOCKUP_VIEW - VIEW * s) / 2 + c * s);

// ---------------------------------------------------------------------------
// The document builders. Two, and the split matters.
// ---------------------------------------------------------------------------

/**
 * The SHIPPED master: currentColor, so every surface tints it with its own
 * foreground token. This is what assets/ui/*.svg contains and what web and
 * desktop consume.
 */
export function glyphSvg(glyph, { size = VIEW } = {}) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}" width="${size}" height="${size}"`,
    ` fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"`,
    ` data-glyph="${glyph.id}" aria-hidden="true">`,
    glyph.body,
    `</svg>`,
  ].join("");
}

/**
 * The RASTER source: identical geometry with an explicit stroke color.
 *
 * Never rasterize the currentColor master. librsvg (the renderer behind sharp)
 * has no cascade to resolve currentColor against, so the result is unspecified
 * and has drifted between versions. gen-activity.mjs already rebuilds every mark
 * with a hex before it reaches sharp, for the same reason.
 */
export function glyphRasterSvg(glyph, { size = VIEW, color = "#ffffff" } = {}) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}" width="${size}" height="${size}"`,
    ` fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">`,
    glyph.body,
    `</svg>`,
  ].join("");
}

/**
 * The shipped manifest. Framework-agnostic data, so a consumer can resolve the
 * set without parsing SVG. It names the mobile tab rasters and the web lockups
 * too, because those live under resources/ and are otherwise undiscoverable
 * from assets/ui/. Every raster and lockup path is relative to resources/.
 */
export function manifest() {
  const glyphs = {};
  for (const g of GLYPHS) {
    const entry = { ...(g.kind ? { kind: g.kind } : {}), file: fileFor(g), role: g.role, minPx: g.minPx };
    if (g.tab) {
      entry.rasters = TAB_SIZES.map((size, i) => ({
        file: `mobile/${rasterFileFor(g, size)}`,
        size,
        scale: `${TAB_SCALES[i]}x`,
        rendering: "template",
      }));
    }
    if (g.kind === "app") {
      entry.lockup = {
        file: `web/${lockupFileFor(g)}`,
        rasters: LOCKUP_RASTER_SIZES.map((size) => ({ file: `web/${lockupRasterFileFor(g, size)}`, size })),
        minPx: APP_MIN_PX,
        disc: RUST,
        glyph: CREAM,
      };
    }
    glyphs[g.id] = entry;
  }
  return {
    $comment: "generated by scripts/gen-ui.mjs - do not hand-edit",
    grid: { viewBox: `0 0 ${VIEW} ${VIEW}`, inkBox: INK_BOX, strokeWidth: STROKE },
    color: "currentColor - the consuming surface supplies the tone",
    rasterNote:
      "iOS tab rasters are TEMPLATE images: color is discarded and the alpha channel is the whole payload. Do not composite them onto a background before handing them to UITabBarItem.",
    lockupNote:
      "An app glyph's lockup is the glyph in cream on the rust disc, with its colors baked in: an <img> asset for surfaces that list apps beside other sites' favicons (Umami's FAVICON_URL), never tinted. Serve the SVG: it re-rasterizes at the display's own resolution. The PNG is for a surface that refuses SVG. Where the surface supplies its own tone, use the bare currentColor glyph instead. Lockup and raster paths are relative to the package's resources/ directory; every other file path is relative to assets/ui/.",
    glyphs,
  };
}
