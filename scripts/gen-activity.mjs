// gen-activity.mjs - the activity icon set: the shipped marks, and the review
// harness that chose them.
//
// Writes TWO kinds of output, and the distinction matters:
//   assets/activity/       SHIPPED. Fifteen marks + activity.css + activity.json.
//                          Held to byte determinism by the release gate.
//   exploration/activity/  REVIEW. compare.html and the size strips. Exempt.
//
// Imports all geometry from lib/activity.mjs - NO geometry is re-declared here
// (the mark-geometry-single-source precedent). The shipped set is whichever
// direction has had its `draft` flag deleted; the lib throws if that is not
// exactly one direction.
// Usage: npm run gen:activity

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  DIRECTIONS,
  LIVE,
  shippedSet,
  BASELINE,
  fileFor,
  manifest,
  CONTROLS,
  CONTROL_FLOOR_PX,
  CONTROL_RENDER_PX,
  CONTROL_RING_R,
  RING_R,
  FLAP_DEFAULT,
  INK_BOX,
  flapVariant,
  LEGIBILITY_FLOOR_PX,
  MARCH_MS,
  REST_KEEP,
  REST_STATIC,
  SPIN_MS,
  STROKE,
  VIEW,
  dashInUserUnits,
  markSvg,
  motionCss,
  ENVELOPE_CANDIDATES,
  ENVELOPE_DEFAULT,
  FLAP_VARIANTS,
  candidateFlap,
  envelope,
  envelopeWith,
  envelopeBox,
  envelopeInk,
  chipInk,
  ringInk,
  INDICATOR_SIZES,
  DPRS,
  strokeCoverage,
  softnessAt,
  SLOT_CANDIDATES,
  SLOT_DEFAULT,
  slotBox,
  slotRing,
  SMALL_MASTER,
  smallMasterSvg,
  QUESTION_CANDIDATES,
  question,
  APPROVAL_CANDIDATES,
  approval,
  AGGREGATE_CANDIDATES,
  aggregate,
  STOPPED_CANDIDATES,
  stopped,
  WORKFLOW,
  workflowLinkInk,
  promptInk,
  workflowCornerGap,
  RAIL_NEIGHBOURS,
  railNeighbourSvg,
  BLINK_MS,
  BLINK_REST_OPACITY,
  neighbourSvg,
  solidRing,
  CARD_NEIGHBOURS,
  PAUSED_BARS,
  PAUSED_CANDIDATES,
  PAUSED_16_CANDIDATES,
  paused,
} from "./lib/activity.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "exploration", "activity");
await mkdir(OUT, { recursive: true });

// Mock surface colors: the three consumer grounds this set has to survive, with
// each surface's OWN status tokens. They are deliberately not equal - the set
// ships currentColor precisely so this divergence never reaches the geometry.
const GROUNDS = [
  {
    id: "desktop",
    label: "Desktop app",
    note: "identical across all 10 themes",
    bg: "#211c19",
    panel: "#2a2320",
    fg: "#d6d1c9",
    soft: "#8a8177",
    attention: "#e3b341",
    active: "#34d399",
    rest: "#6f675c",
  },
  // Corrected 2026-10-29, read off kangentic-mobile's darkTerminalTheme
  // (src/components/theme/tokens.ts) rather than recalled. The attention amber
  // here was #d9b83f, which the phone now uses as `warning`; its
  // `statusNeedsYou` is the brand amber #e8a33d. A review ground painting the
  // wrong amber is a sheet that does not render what its caption claims.
  {
    id: "mobile",
    label: "Mobile app",
    note: "one dark terminal theme",
    bg: "#0f0d0a",
    panel: "#16120d",
    fg: "#f0e9dd",
    soft: "#b5a892",
    attention: "#e8a33d",
    active: "#3ddc84",
    rest: "#7b7263",
  },
  {
    id: "web",
    label: "kangentic.com",
    note: "cream ground, status lamps",
    bg: "#fdfbf7",
    panel: "#f6f1e8",
    fg: "#24201b",
    soft: "#6e6659",
    attention: "#d98324",
    active: "#218a4c",
    rest: "#8d8579",
  },
];

const LADDER = [12, 14, 15, 16, 18, 20, 24];
const ROW_SIZE = 14; // CommandTerminalIcon.tsx in the project sidebar
const ADJACENCY_SIZES = [12, 14, 15, 16];

// The isolation ladder. 12 is not optional: absolute flap depth drops from 6.45
// to 5.16 on the shortest candidate box, so that is where the V could merge into
// the top edge. 14, 15 and 16 are the INDICATOR BAND (see INDICATOR_SIZES in the
// lib) and all three are here because the desktop renders all three.
const ISO_SIZES = [12, 14, 15, 16, 20, 24];
const CARD_SIZE = 16; // TaskCard.tsx
const TOOLTIP_SIZE = 12; // ActivityReasonTooltip.tsx

// Where each render size actually comes from, read off the desktop app's call
// sites rather than recalled.
//
// Corrected 2026-07-31, and the correction is the reason this round exists.
// This map used to read `{ 14: "task card", 16: "sidebar today" }` and CARD_SIZE
// used to be 14. Both were stale: TaskCard.tsx renders at 16 and has since the
// sidebar bump, and 15 was missing from this repo ENTIRELY - no ladder, no size
// strip, no isolation row - while three desktop surfaces render indicators at
// it. A band nothing here rendered is a band nothing here could review, which is
// exactly how an off-lattice mark reached three of them unexamined.
const SIZE_SOURCE = {
  12: "tooltip, sidebar group",
  14: "terminal, sidebar",
  15: "monitor card/table",
  16: "task card, sidebar project",
  18: "no consumer",
  20: "controls, title bar",
  24: "natural",
};

// The real TaskCard chrome, read off the running desktop app rather than
// guessed: `border rounded-md p-2.5 bg-surface-raised border-edge`, 272 wide,
// title `text-sm text-fg font-medium` at 14px/500, mono ID badge at 12px. The
// mark is the FIRST child of the title's `flex items-center gap-1.5` row. Mock
// fidelity is load-bearing here - see the acceptance test on the page.
// Geometry is fixed; the colours come from whichever ground is being drawn, so
// the light web ground does not get the desktop's dark card painted onto it.
// GROUNDS[0].panel IS #2a2320, so the desktop sheet reproduces the real card
// exactly and the other two get their own surface.
const CARD = { w: 272, radius: 6, pad: 10 };
const cardSkin = (g) => ({ bg: g.panel, border: g.soft, borderOpacity: 0.4, title: g.fg, desc: g.soft });

/**
 * The envelope candidates as renderable agent-idle marks, plus the real
 * production glyph as the control.
 *
 * Every one of these is `agent-idle`: same id, same role, same tone. Only the
 * box and the flap change, which is the whole question.
 */
const envMark = (c) => ({
  id: "agent-idle",
  role: "needs you",
  silhouette: "envelope",
  state: "idle",
  tone: "attention",
  ...envelope(c.id),
  motion: null,
  rest: REST_STATIC,
});
const ENV_ROWS = ENVELOPE_CANDIDATES.map((c) => {
  const b = envelopeBox(c.id);
  const f = candidateFlap(c.id);
  return {
    id: c.id,
    box: b,
    flap: f,
    ink: envelopeInk(c.id),
    note: c.note,
    shipped: c.id === ENVELOPE_DEFAULT,
    mark: envMark(c),
  };
});
// The control is the REAL production glyph, arc'd vertex and all, not a redraw
// of its box. `stock` is the redraw; this is what actually renders today.
//
// Its y edges are recorded because of what they turn out to be. A 20 x 16 box
// centred on 24 sits at y 4 and y 20 - the one pair that is crisp across the
// whole 14/15/16 band. So the stock glyph this set replaced was ALREADY on the
// pixel lattice, and the redraw to 18 x 14.4 is what took it off, to 4.8 and
// 19.2. The set was built to fix an ink-box disagreement and, without anyone
// looking, traded away a hinting property nobody had named. That is the whole
// of the "softer than the glyphs beside them" report, and it is why this row is
// the control for the lattice section as well as for the box study.
const PROD_ROW = {
  id: "production",
  box: { w: 20, h: 16, aspect: 1.25, x0: 2, y0: 4, x1: 22, y1: 20 },
  flap: { depth: 5.727, angle: 120.4 },
  ink: 91.9,
  note: "what ships in the desktop app today; the glyph the set has to beat, and the only one already on the pixel lattice",
  control: true,
  mark: BASELINE.marks.find((m) => m.id === "agent-idle"),
};
const ISO_ROWS = [PROD_ROW, ...ENV_ROWS];

const ALL = [BASELINE, ...LIVE];
const RETIRED = DIRECTIONS.filter((d) => d.retired);
const SET_MARKS = shippedSet().marks;
const d1 = LIVE.find((d) => d.id === "d1") ?? LIVE[0];

// A direction has a STATIC state channel when its two agent marks still differ
// once motion is removed, i.e. after each mark's declared rest rendering is
// applied. Derived rather than asserted in prose, so retiring or adding a
// direction can never leave the paragraph that reports it lying.
const restForm = (mark) =>
  `${mark.outline}|${mark.interior}|${mark.dash && mark.rest === REST_KEEP ? mark.dash : ""}`;
const hasStaticChannel = (dir) =>
  restForm(dir.marks.find((m) => m.id === "agent-idle")) !==
  restForm(dir.marks.find((m) => m.id === "agent-working"));
const ids = (list) => list.map((d) => d.id.toUpperCase()).join(", ");

const toneOf = (g, mark) =>
  mark.tone === "active" ? g.active : mark.tone === "attention" ? g.attention : mark.tone === "rest" ? g.rest : g.fg;

// The set's FIFTEEN marks and where each one lives, so the section reads as a
// set rather than as three indicators with two buttons bolted on.
//
// Fifteen as of 2026-12-06, when agent-paused joined for the desktop sidebar's
// paused count and the card's Paused footer (Kangentic #1366, which waits on
// this release), so its entry names where it WILL render too.
//
// Fourteen as of 2026-12-05, when workflow-idle and workflow-working joined for
// the app rail's Workflows item (Kangentic #1351). Their entries name where they
// WILL render, as agent-stopped's did: twelve as of 2026-11-04, when it joined,
// with Kangentic #994 adopting it, because a present-tense call site would be a
// status claim. agent-question and agent-approval joined the same way on
// 2026-10-29, and their entries are left as that release wrote them.
//
// Corrected 2026-07-31. The comment said "five marks", the table listed eight
// keys, and the set is nine - `terminal-new` was absent. Five is the count of
// SILHOUETTES (envelope, ring, chip, pause ring, stop ring), which is what the
// prose meant and not what it said. The surfaces are now the desktop call sites
// with the size each renders at, because "where it lives" without a size is
// what let the 14-15-16 band go unreviewed.
const MARK_ROLES = {
  "agent-idle": "task card 16, sidebar 16/12, monitor 15, tooltip 12",
  "agent-working": "task card 16, sidebar 16/12, monitor 15, tooltip 12",
  "agent-question": "pending adoption: desktop card 16, tooltip 12; phone card 16",
  "agent-approval": "pending adoption: desktop card 16, tooltip 12; phone card 16",
  "agent-stopped": "pending adoption: desktop card 16, tooltip 12; phone card 16",
  // Corrected 2026-12-06 (branding #28): this read "sidebar 16/12, card Paused
  // footer 12". The #1366 branch draws both at 16 and has no group-row count.
  "agent-paused": "pending adoption: desktop sidebar 16, card Paused footer 16; floor 12",
  "terminal-idle": "sidebar 14, title bar 20",
  "terminal-working": "sidebar 14, title bar 20",
  "terminal-new": "sidebar 14, title bar 20",
  "workflow-idle": "pending adoption: desktop app rail 20",
  "workflow-working": "pending adoption: desktop app rail 20",
  "control-pause-idle": "task detail header 20",
  "control-pause-working": "task detail header 20",
  "control-stop-idle": "Command Terminal header 20",
  "control-stop-working": "Command Terminal header 20",
};

// Every mark now declares its own tone, so nothing needs re-toning for a
// specimen. The one exception is REST: the terminal and the stop button are
// both shown while nothing is happening, and that is the IDLE geometry in the
// muted tone rather than a mark of its own.
const asRest = (m) => ({ ...m, tone: "rest" });
const pick = (dir, id) => dir.marks.find((m) => m.id === id);
// The baseline predates the split and still carries a single `terminal` mark,
// so fall back to it rather than special-casing the control band.
const pickTerminal = (dir, state) => pick(dir, `terminal-${state}`) ?? pick(dir, "terminal");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Angles are computed to 4dp for determinism upstream; one decimal is what a
// reader can act on, and the differences that matter here are whole degrees.
const deg = (v) => v.toFixed(1);
const angleOf = (flapId, boxId) => deg(flapVariant(flapId, boxId).angle);

/** One mark, coloured for a ground, at a size. */
const spec = (g, mark, size, opts = {}) =>
  `<span class="glyph" style="color:${toneOf(g, mark)}">${markSvg(mark, { size, ...opts })}</span>`;

/**
 * A glyph with its count, exactly as the project sidebar renders it: 11px
 * tabular digits in the mark's own tone, 4px from the glyph. Every comparison
 * on this page uses this rather than a bare glyph, because the count is always
 * there in the real row and it changes how much space the mark actually gets.
 */
const counterHtml = (g, mark, count, size = ROW_SIZE, opts = {}) =>
  `<span class="counter" style="color:${opts.ink ?? toneOf(g, mark)}">${markSvg(mark, { size, ...opts })}${count == null ? "" : `<b>${count}</b>`}</span>`;

/** A surface tile: a real ground with real tokens, not a swatch. */
const tile = (g, body, extraClass = "") =>
  `<div class="tile ${extraClass}" style="--bg:${g.bg};--panel:${g.panel};--fg:${g.fg};--soft:${g.soft}">
     <div class="tile-hd"><span class="tile-name">${g.label}</span><span class="tile-note">${g.note}</span></div>
     ${body}
   </div>`;

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// ONE MARK, ALONE. The view this page did not have, and the reason a broken
// mark shipped.
//
// Every other cell on this page is comparative BY CONSTRUCTION: stacked rows,
// adjacency pairs, counters in fixed cells against a hairline datum. That is the
// right instrument for an ink-box question and the wrong one for a recognition
// question, because a mark that only fails with nothing beside it has no cell
// here that can see it. The board renders ONE mark on a card. That is where the
// square envelope stopped reading as an envelope.
//
// The previous round asserted this view would be uninformative - "a redrawn
// envelope looks almost identical to the stock one on its own, because what
// changed is the ink box, and an ink box is only visible next to another one" -
// and used that assertion to justify not building it. That was the load-bearing
// mistake, and it is what these two functions undo.
// ---------------------------------------------------------------------------

/**
 * The real TaskCard, carrying exactly ONE mark and no sibling glyph.
 *
 * Chrome read off the running desktop app, not guessed: the mark is the first
 * child of the title's `flex items-center gap-1.5` row, ahead of a 14px/500
 * title and a mono ID badge, on `bg-surface-raised` inside a 1px `border-edge`
 * at radius 6. Fidelity is the whole point - if this mock renders the incumbent
 * and the incumbent looks fine, the mock is wrong, not the criterion.
 */
function taskCardMock(mark, size = CARD_SIZE) {
  const g = GROUNDS[0];
  return `<div class="iso-card">
    <div class="iso-hd">
      <span class="glyph" style="color:${g.attention}">${markSvg(mark, { size })}</span>
      <span class="iso-title">Re-review the activity icon set</span>
      <span class="iso-badge">#12</span>
    </div>
    <p class="iso-desc">Adopting the set in the desktop app surfaced a display problem the selection process did not catch.</p>
  </div>`;
}

/** ActivityReasonTooltip, at its real 12px, beside its real copy. */
function tooltipMock(mark) {
  const g = GROUNDS[0];
  return `<div class="iso-tip"><span class="glyph" style="color:${g.attention}">${markSvg(mark, {
    size: TOOLTIP_SIZE,
  })}</span><span>Idle for 4m</span></div>`;
}

function isolationSection() {
  const tag = (r) =>
    r.control ? `<span class="iso-tag iso-tag--prod">production</span>`
    : r.shipped ? `<span class="iso-tag iso-tag--ship">shipped 2.5.0</span>`
    : "";
  const cell = (r) => `<figure class="iso${r.control ? " iso--control" : ""}${r.shipped ? " iso--shipped" : ""}">
      ${taskCardMock(r.mark)}
      ${tooltipMock(r.mark)}
      <figcaption>
        <span class="iso-name"><b>${r.id}</b>${tag(r)}</span>
        <span>${r.box.w} x ${r.box.h}, aspect ${r.box.aspect}</span>
        <span>flap ${deg(r.flap.angle)} deg, ink ${deg(r.ink)}</span>
      </figcaption>
    </figure>`;
  return `<div class="iso-grid">${ISO_ROWS.map(cell).join("")}</div>`;
}

/**
 * The recognition ladder. Adjacency IS wanted here - you cannot judge "does this
 * read as mail" without something to read it against - but there is no alignment
 * datum and no sibling mark from the set in any cell. Each cell is one glyph,
 * alone, at a real render size.
 */
function recognitionLadder() {
  const g = GROUNDS[0];
  const head =
    `<div class="grid-cell grid-cell--rowhead"></div>` +
    ISO_SIZES.map(
      (s) =>
        `<div class="grid-cell${INDICATOR_SIZES.includes(s) ? " grid-cell--band" : ""}"><b>${s}px</b><span>${SIZE_SOURCE[s] ?? ""}</span></div>`,
    ).join("");
  const rows = ISO_ROWS.map(
    (r) => `<div class="grid-row${r.control ? " grid-row--base" : ""}">
      <div class="grid-cell grid-cell--rowhead"><b>${r.id}</b><span>${r.box.w} x ${r.box.h}</span></div>
      ${ISO_SIZES.map(
        (s) =>
          `<div class="grid-cell"><span class="recog" style="color:${g.attention}">${markSvg(r.mark, { size: s })}</span></div>`,
      ).join("")}
    </div>`,
  ).join("");
  return grid(`150px repeat(${ISO_SIZES.length}, minmax(64px, 1fr))`, head, rows);
}

// ---------------------------------------------------------------------------
// THE PIXEL LATTICE. Where a stroke lands on the device grid at 14, 15 and 16.
//
// This is the section the hinting round added, and its instrument is different
// from every other one on this page: the marks are rendered at TRUE SIZE, in the
// DOM, by the browser you are reading this in. That is deliberate and it is the
// only honest way to judge the question.
//
// Not a <canvas> band. Drawing an SVG into a canvas at 14px rasterizes it at its
// intrinsic size and then RESAMPLES the bitmap, where the DOM scales the stroke
// geometry and rasterizes once at 14. Those produce different edge coverage,
// which is precisely the quantity under judgement, so a canvas band captioned
// "the browser's own rendering" would be showing something else - the exact
// review-artifact failure brand-record-fidelity.md is built around.
//
// The magnified view is the sharp/librsvg _isolation-zoom-*.png sheet, captioned
// with its renderer, plus a screenshot of the band below when a pick needs
// confirming in Chromium's own AA.
// ---------------------------------------------------------------------------

/**
 * A candidate's hinting score: the mean edge softness of its top and bottom,
 * across every display scaling and every size in the band.
 *
 * Both edges, averaged, because a box has two and a reader judges the glyph
 * rather than one line of it. Lower is sharper; 0 means both edges land exactly
 * on pixel boundaries.
 */
const softnessOf = (y0, y1, cssPx, dpr) => n2((softnessAt(y0, cssPx, dpr) + softnessAt(y1, cssPx, dpr)) / 2);
const n2 = (v) => Math.round(v * 1000) / 1000;

const scoreBox = (y0, y1) => {
  const cells = DPRS.map((dpr) => ({
    dpr,
    sizes: INDICATOR_SIZES.map((cssPx) => ({ cssPx, softness: softnessOf(y0, y1, cssPx, dpr) })),
  }));
  return { cells, total: n2(cells.reduce((s, r) => s + r.sizes.reduce((a, c) => a + c.softness, 0), 0)) };
};

const LATTICE_ROWS = ISO_ROWS.filter((r) => r.box.y0 !== undefined).map((r) => ({
  ...r,
  ...scoreBox(r.box.y0, r.box.y1),
}));
// Rank so the sheet can mark the sharpest cell in every column rather than
// leaving the reader to scan twelve columns of decimals for the minimum.
const bestAt = (dpr, cssPx) =>
  Math.min(...LATTICE_ROWS.map((r) => r.cells.find((c) => c.dpr === dpr).sizes.find((s) => s.cssPx === cssPx).softness));
const bestTotal = Math.min(...LATTICE_ROWS.map((r) => r.total));

/**
 * The candidates at TRUE 14 / 15 / 16, alone, on all three consumer grounds.
 *
 * Repeated three times per cell rather than once. A single tiny glyph is hard to
 * read a smear off; a short run of the same glyph makes an uneven edge obvious
 * the way a line of type makes an uneven baseline obvious.
 */
function latticeSpecimens() {
  const cell = (g, r, s) =>
    `<div class="grid-cell"><span class="lat" style="color:${g.attention}">${markSvg(r.mark, { size: s, resting: true }).repeat(3)}</span></div>`;
  const one = (g) => {
    const head =
      `<div class="grid-cell grid-cell--rowhead"><b>${g.label}</b><span>${g.note}</span></div>` +
      INDICATOR_SIZES.map(
        (s) => `<div class="grid-cell grid-cell--band"><b>${s}px</b><span>${SIZE_SOURCE[s]}</span></div>`,
      ).join("");
    const rows = LATTICE_ROWS.map(
      (r) => `<div class="grid-row${r.control ? " grid-row--base" : ""}">
        <div class="grid-cell grid-cell--rowhead"><b>${r.id}</b><span>y ${r.box.y0} / ${r.box.y1}</span></div>
        ${INDICATOR_SIZES.map((s) => cell(g, r, s)).join("")}
      </div>`,
    ).join("");
    return grid(`170px repeat(${INDICATOR_SIZES.length}, minmax(120px, 1fr))`, head, rows);
  };
  return GROUNDS.map(one).join("");
}

/**
 * The candidates as numbers, across every display scaling.
 *
 * The scaling axis is not decoration. At dpr 1.5 a 16px render is scale 1.0
 * with a 2.0px stroke, so every integer coordinate is PERFECTLY hard and the
 * shipped box is the only soft one; at dpr 1 the whole band is soft and the
 * spread is widest; at dpr 1.25 and 2 the shipped box wins some cells outright.
 * A single-dpr table would have reported one of those three stories as the
 * whole truth.
 */
function latticeTable() {
  const head =
    `<div class="grid-cell grid-cell--rowhead"></div>` +
    DPRS.flatMap((dpr) =>
      INDICATOR_SIZES.map(
        (s) =>
          `<div class="grid-cell${dpr === 1 ? " grid-cell--band" : ""}"><b>${s}</b><span>${dpr}x</span></div>`,
      ),
    ).join("") +
    `<div class="grid-cell"><b>total</b><span>lower is sharper</span></div>`;
  const rows = LATTICE_ROWS.map(
    (r) => `<div class="grid-row${r.control ? " grid-row--base" : ""}">
      <div class="grid-cell grid-cell--rowhead"><b>${r.id}</b><span>y ${r.box.y0} / ${r.box.y1}</span></div>
      ${r.cells
        .flatMap((c) =>
          c.sizes.map(
            (s) =>
              `<div class="grid-cell"><span class="mono ${s.softness <= bestAt(c.dpr, s.cssPx) + 1e-9 ? "lat-ok" : "lat-soft"}">${s.softness.toFixed(3)}</span></div>`,
          ),
        )
        .join("")}
      <div class="grid-cell"><span class="mono ${r.total <= bestTotal + 1e-9 ? "lat-ok" : "lat-soft"}">${r.total.toFixed(2)}</span></div>
    </div>`,
  ).join("");
  return grid(
    `150px repeat(${DPRS.length * INDICATOR_SIZES.length}, minmax(58px, 1fr)) 90px`,
    head,
    rows,
  );
}

/**
 * The slot axis: the ring at its shipped r=9 against r=8.
 *
 * The ring alone, because the ring IS the slot - its extrema are the keyline, so
 * it is the mark the slot decides. Rendered as INFORMATION, not as a promotable
 * cell: moving the slot moves INK_BOX, which lib/ui-glyphs.mjs imports, so it
 * regenerates the kanban glyph and the iOS tab rasters that the store
 * screenshots were captured against.
 */
function slotBand() {
  const g = GROUNDS[0];
  const head =
    `<div class="grid-cell grid-cell--rowhead"></div>` +
    INDICATOR_SIZES.map((s) => `<div class="grid-cell grid-cell--band"><b>${s}px</b></div>`).join("") +
    `<div class="grid-cell"><b>softness</b><span>all dpr x sizes</span></div>`;
  const rows = SLOT_CANDIDATES.map((c) => {
    const s = slotBox(c.id);
    const mark = { id: "agent-working", tone: "active", ...slotRing(c.id), motion: null, rest: REST_STATIC };
    const total = scoreBox(s.min, s.max).total;
    return `<div class="grid-row${c.shipped ? " grid-row--base" : ""}">
      <div class="grid-cell grid-cell--rowhead"><b>${c.id}</b><span>x ${s.min}..${s.max}, r=${s.ringR}</span></div>
      ${INDICATOR_SIZES.map(
        (px) =>
          `<div class="grid-cell"><span class="lat" style="color:${g.active}">${markSvg(mark, { size: px }).repeat(3)}</span></div>`,
      ).join("")}
      <div class="grid-cell"><span class="mono ${c.shipped ? "lat-soft" : "lat-ok"}">${total.toFixed(2)}</span></div>
    </div>`;
  }).join("");
  return grid(`170px repeat(${INDICATOR_SIZES.length}, minmax(120px, 1fr)) 130px`, head, rows);
}

/** The brief's prescribed second master, rendered so it is judged not argued. */
function smallMasterBand() {
  const g = GROUNDS[0];
  const forms = ["ring", "envelope"];
  const head =
    `<div class="grid-cell grid-cell--rowhead"></div>` +
    INDICATOR_SIZES.map((s) => `<div class="grid-cell grid-cell--band"><b>${s}px</b></div>`).join("") +
    `<div class="grid-cell"><b>stroke</b><span>device px at 16</span></div>`;
  const rows = [
    ...SMALL_MASTER.strokes.map((stroke) =>
      forms
        .map(
          (form) => `<div class="grid-row">
        <div class="grid-cell grid-cell--rowhead"><b>${SMALL_MASTER.id} ${form}</b><span>stroke ${stroke} on a ${SMALL_MASTER.view} grid</span></div>
        ${INDICATOR_SIZES.map(
          (s) =>
            `<div class="grid-cell"><span class="lat" style="color:${form === "ring" ? g.active : g.attention}">${smallMasterSvg(
              form,
              { size: s, stroke },
            ).repeat(3)}</span></div>`,
        ).join("")}
        <div class="grid-cell"><span class="mono">${((stroke * 16) / SMALL_MASTER.view).toFixed(3)}px</span></div>
      </div>`,
        )
        .join(""),
    ),
    // The 24-grid siblings on the same row pitch, so the WEIGHT difference is
    // side by side rather than a paragraph away. This is the whole objection.
    `<div class="grid-row grid-row--base">
      <div class="grid-cell grid-cell--rowhead"><b>24 grid, shipped</b><span>stroke ${STROKE} on a ${VIEW} grid</span></div>
      ${INDICATOR_SIZES.map(
        (s) =>
          `<div class="grid-cell"><span class="lat" style="color:${g.active}">${markSvg(
            { id: "agent-working", tone: "active", ...slotRing(SLOT_DEFAULT), motion: null, rest: REST_STATIC },
            { size: s },
          ).repeat(3)}</span></div>`,
      ).join("")}
      <div class="grid-cell"><span class="mono">${((STROKE * 16) / VIEW).toFixed(3)}px</span></div>
    </div>`,
  ].join("");
  return grid(`190px repeat(${INDICATOR_SIZES.length}, minmax(120px, 1fr)) 130px`, head, rows);
}

// ---------------------------------------------------------------------------
// THE BOX STUDY. The candidates at size, with every number that decides them
// printed rather than asserted, and the alignment cost on the same screen as
// the recognition win.
// ---------------------------------------------------------------------------

function boxSpecimens() {
  const g = GROUNDS[0];
  return `<div class="dir-big">${ISO_ROWS.map(
    (r) => `<figure class="big">
      <span class="glyph" style="color:${g.attention}">${markSvg(r.mark, { size: 96 })}</span>
      <figcaption>${r.id}
        <span>${r.box.w} x ${r.box.h}, aspect ${r.box.aspect}</span>
        <span>flap ${deg(r.flap.angle)} deg, depth ${r.flap.depth}</span>
        <span>ink ${deg(r.ink)}</span>
      </figcaption>
    </figure>`,
  ).join("")}</div>`;
}

/**
 * The alignment cost, in the instrument that measures it: counters in fixed
 * cells against a hairline datum. Only `stock` should move the column, because
 * only `stock` is not 18 wide. This is the cell that answers "is the alignment
 * win worth anything" - without it, that question has no evidence either way.
 */
function boxAlignmentBand() {
  const g = GROUNDS[0];
  const working = d1.marks.find((m) => m.id === "agent-working");
  const term = pickTerminal(d1, "idle");
  const cell = (mark, count) => `<span class="align-cell">${counterHtml(g, mark, count)}</span>`;
  return `<div class="align" style="background:${g.bg}">${ISO_ROWS.map(
    (r) => `<div class="align-group${r.control ? " align-group--base" : ""}">
      <span class="align-id">${r.id}<em>${r.box.w} x ${r.box.h}</em></span>
      <div class="align-lines">
        <div class="align-line">
          <span class="align-name">kangentic</span>
          <span class="align-counts">${cell(r.mark, 2)}${cell(working, 1)}${cell(term, 1)}</span>
        </div>
      </div>
    </div>`,
  ).join("")}</div>`;
}

/**
 * The coupling the last round missed, rendered.
 *
 * Flap ratios are fractions of the box, so transplanting them onto a box of a
 * different aspect does NOT carry the angle across: the half-width changes with
 * the width and the depth changes with the height. Read a row across and the
 * same named flap yields a different V on every box.
 */
function flapCouplingTable() {
  const g = GROUNDS[0];
  // One column per distinct BOX, so the same named flap can be read across.
  const boxes = ENVELOPE_CANDIDATES.filter(
    (c, i, a) => a.findIndex((o) => o.w === c.w && o.h === c.h) === i,
  ).map((c) => envelopeBox(c.id));
  const head =
    `<div class="grid-cell grid-cell--rowhead"><b>flap</b><span>ratios of box height</span></div>` +
    boxes.map((b) => `<div class="grid-cell"><b>${b.w} x ${b.h}</b><span>half-width ${b.w / 2}</span></div>`).join("");
  const rows = FLAP_VARIANTS.map((v) => {
    const cells = boxes
      .map((b) => {
        const f = flapVariant(v.id, b.id);
        const svg = markSvg({ ...envMark(b), ...envelopeWith(b.id, v.id) }, { size: 34 });
        return `<div class="grid-cell grid-cell--flap"><span class="recog" style="color:${g.attention}">${svg}</span><span class="deg">${deg(f.angle)} deg</span></div>`;
      })
      .join("");
    return `<div class="grid-row${v.id === FLAP_DEFAULT ? " grid-row--base" : ""}">
      <div class="grid-cell grid-cell--rowhead"><b>${v.id}</b><span>${v.top} / ${v.vertex}</span></div>
      ${cells}
    </div>`;
  }).join("");
  return grid(`150px repeat(${boxes.length}, minmax(110px, 1fr))`, head, rows);
}

/** The project sidebar row, rebuilt from the live DOM this set has to fit. */
function sidebarRow(g, dir, { terminal = true } = {}) {
  const idle = dir.marks.find((m) => m.id === "agent-idle");
  const working = dir.marks.find((m) => m.id === "agent-working");
  const termIdle = pickTerminal(dir, "idle");
  const counter = (mark, count) => counterHtml(g, mark, count);
  return `<div class="row">
    <span class="row-name">kangentic</span>
    <span class="row-counts">${counter(idle, 2)}${counter(working, 1)}${terminal ? counter(termIdle, 1) : ""}</span>
  </div>
  <div class="row row--quiet">
    <span class="row-name">kangentic-mobile</span>
    <span class="row-counts">${counter(idle, 1)}${counter(working, 3)}</span>
  </div>`;
}

/**
 * The problem itself, in one glance. What this task fixes is the INK BOX, which
 * is a row-alignment property, not a glyph property: a redrawn envelope looks
 * almost identical to the stock one on its own, and only shows its hand when
 * rows are stacked and the counters have to line up. Each counter sits in a
 * fixed cell with a hairline datum, so drift is measurable by eye.
 */
/**
 * Two project rows per direction, because the Command Terminal aggregates to
 * ONE tone per project: a single row can show it needing you or working, never
 * both. The first project has an amber terminal, the second a green one that
 * marches, which is the pair the real sidebar puts on screen.
 */
function alignmentBand() {
  const g = GROUNDS[0];
  const cell = (mark, count) => `<span class="align-cell">${counterHtml(g, mark, count)}</span>`;
  const group = (dir) => {
    const idle = dir.marks.find((m) => m.id === "agent-idle");
    const working = dir.marks.find((m) => m.id === "agent-working");
    const termIdle = pickTerminal(dir, "idle");
    const line = (name, counts, quiet) =>
      `<div class="align-line${quiet ? " align-line--quiet" : ""}">
        <span class="align-name">${name}</span>
        <span class="align-counts">${counts}</span>
      </div>`;
    return `<div class="align-group${dir.id === "now" ? " align-group--base" : ""}">
      <span class="align-id">${dir.id.toUpperCase()}<em>${dir.label}</em></span>
      <div class="align-lines">
        ${line("kangentic", cell(idle, 2) + cell(working, 1) + cell(pickTerminal(dir, "idle"), 1))}
        ${line("kangentic-mobile", cell(idle, 1) + cell(working, 3) + cell(pickTerminal(dir, "working"), 1), true)}
      </div>
    </div>`;
  };
  return `<div class="align" style="background:${g.bg}">${ALL.map(group).join("")}</div>`;
}

// The two adjacencies this set actually has to survive, and the two conditions
// that strip a channel away. Agent idle and agent working render side by side in
// the same row whenever a project has both, so telling THEM apart is the first
// test; telling the pair apart from the terminal chip is the second. Reduced
// motion removes the motion channel and greyscale removes the colour channel,
// which is where a one-silhouette direction has nowhere left to hide.
const PAIR_TESTS = [
  { id: "live", label: "As it renders", note: "idle beside working, real tones, motion running" },
  { id: "still", label: "Motion off", note: "the same pair, reduced motion" },
  { id: "mono", label: "Shape alone", note: "one neutral colour, motion off" },
  { id: "term", label: "Against the terminal", note: "amber idle beside an amber terminal chip" },
  { id: "termwork", label: "Both working", note: "green working agent beside a green working terminal" },
  { id: "controls", label: "Beside the controls", note: "working agent, then the pause and stop buttons" },
];

// Where each mark renders and at what size. The controls really are bigger in
// the app, but that is placement, not geometry: a header button is a target and
// a row indicator is a label. Stated once here rather than demonstrated inside a
// comparison column, where an honest size difference reads as an inconsistency.
const SURFACE_SIZES = [
  ["Project sidebar row", 14],
  ["Sidebar group header", 12],
  ["Task card", 14],
  ["Activity tooltip", 12],
  ["Pause / stop button", CONTROL_RENDER_PX],
  ["Terminal panel", 8],
];

function pairCell(dir, test) {
  const g = GROUNDS[0];
  const idle = dir.marks.find((m) => m.id === "agent-idle");
  const working = dir.marks.find((m) => m.id === "agent-working");
  if (test === "term") {
    const term = pickTerminal(dir, "idle");
    return `<div class="pair">${counterHtml(g, { ...idle, tone: "attention" }, 2, ROW_SIZE, { resting: true })}${counterHtml(g, term, 1, ROW_SIZE, { resting: true })}</div>`;
  }
  // The worst case for any direction that shares a frame between the agent and
  // the terminal: both marks working, so both are green and both are marching,
  // and only the interior is left to say which object is which.
  if (test === "termwork") {
    const term = pickTerminal(dir, "working");
    return `<div class="pair">${counterHtml(g, working, 1)}${counterHtml(g, term, 1)}</div>`;
  }
  // Every cell in this table is one size, including this one. What is being
  // judged is whether the DRAWINGS stay distinct; the real render sizes are
  // listed once in the controls section rather than mixed in here.
  if (test === "controls") {
    return `<div class="pair">${counterHtml(g, working, 1)}${CONTROLS.map(
      (c) => counterHtml(g, c.onGrid[1], null),
    ).join("")}</div>`;
  }
  const resting = test !== "live";
  const ink = (m) => (test === "mono" ? g.fg : undefined);
  return `<div class="pair">${counterHtml(g, idle, 2, ROW_SIZE, { resting, ink: ink(idle) })}${counterHtml(g, working, 1, ROW_SIZE, { resting, ink: ink(working) })}</div>`;
}

// A grid rather than a table: the header and the body have to share column
// widths exactly, and subgrid guarantees that where a table's auto layout was
// letting the wrapped header captions and the narrow icon cells drift apart.
function grid(cols, head, rows) {
  return `<div class="scroll"><div class="grid" style="--cols:${cols}">
    <div class="grid-row grid-row--head">${head}</div>
    ${rows}
  </div></div>`;
}

function adjacencyTable() {
  const head =
    `<div class="grid-cell grid-cell--rowhead"></div>` +
    PAIR_TESTS.map((t) => `<div class="grid-cell"><b>${t.label}</b><span>${t.note}</span></div>`).join("");
  const rows = ALL.map(
    (dir) => `<div class="grid-row${dir.id === "now" ? " grid-row--base" : ""}">
      <div class="grid-cell grid-cell--rowhead"><b>${dir.id.toUpperCase()}</b><span>${dir.label}</span></div>
      ${PAIR_TESTS.map((t) => `<div class="grid-cell">${pairCell(dir, t.id)}</div>`).join("")}
    </div>`,
  ).join("");
  return grid(`150px repeat(${PAIR_TESTS.length}, minmax(112px, 1fr))`, head, rows);
}

/** The agent pair against the terminal chip, down the size ladder. */
function adjacencySizes(dir) {
  const g = GROUNDS[0];
  const idle = { ...dir.marks.find((m) => m.id === "agent-idle"), tone: "attention" };
  const term = pickTerminal(dir, "idle");
  const at = (size) =>
    `<div class="adj-cell">
       <div class="adj-pair" style="color:${g.attention}">${markSvg(idle, { size, resting: true })}${markSvg(term, { size, resting: true })}</div>
       <span class="px">${size}px</span>
     </div>`;
  return `<div class="adj-row">
    <div class="adj-label"><b>${dir.label}</b></div>
    <div class="adj-cells">${ADJACENCY_SIZES.map(at).join("")}</div>
  </div>`;
}

function directionSection(dir) {
  const g0 = GROUNDS[0];
  // No re-toning: every mark declares its own tone now that the states are
  // named rather than composed.
  const seen = dir.marks;

  const big = seen
    .map(
      (m) => `<figure class="big">
        <span class="glyph" style="color:${toneOf(g0, m)}">${markSvg(m, { size: 96 })}</span>
        <figcaption>${m.id}<span>${m.role}</span><span>${MARK_ROLES[m.id] ?? ""}</span></figcaption>
      </figure>`,
    )
    .join("");

  const ladder = seen
    .map(
      (m) => `<tr>
        <th>${m.id}</th>
        ${LADDER.map((s) => `<td>${spec(g0, m, s)}</td>`).join("")}
      </tr>`,
    )
    .join("");

  const grounds = GROUNDS.map((g) =>
    tile(g, `<div class="strip">${seen.map((m) => spec(g, m, ROW_SIZE)).join("")}</div>`),
  ).join("");

  // Each silhouette with its named marks. Rest is the extra column, and only
  // where a mark is on screen while nothing is happening: the terminal
  // indicator and the stop button. It reuses the -idle geometry in the muted
  // tone, which is why there is no -rest mark to ship.
  const toneGroup = (id, label, withRest) => {
    const idleM = pick(dir, `${id}-idle`);
    const workM = pick(dir, `${id}-working`);
    if (!idleM || !workM) return "";
    const states = [
      ...(withRest ? [[asRest(idleM), `${id}-idle, muted`]] : []),
      [idleM, `${id}-idle`],
      [workM, `${id}-working`],
    ];
    return `<div class="tone-group">
      <h5>${label}</h5>
      <div class="tone-row" style="background:${g0.bg}">${states
        .map(
          ([s, name]) => `<figure class="tone">
            ${spec(g0, s, 24)}${spec(g0, s, ROW_SIZE)}
            <figcaption>${name}</figcaption>
          </figure>`,
        )
        .join("")}</div>
    </div>`;
  };
  const tones =
    toneGroup("terminal", "Terminal indicator", true) +
    toneGroup("control-pause", "Pause button", false) +
    toneGroup("control-stop", "Stop button", true);

  const situ = tile(GROUNDS[0], `<div class="sidebar">${sidebarRow(GROUNDS[0], dir)}</div>`, "tile--situ");

  const rot = dir.rotatable
    ? `<span class="ok">rotation available</span>`
    : `<span class="no">rotation not available: rotating this working mark either tilts a frame or shows nothing, so the marching dash comes with this direction</span>`;

  return `<section class="dir" id="${dir.id}">
    <header class="dir-hd">
      <h3><span class="dir-id">${dir.id.toUpperCase()}</span> ${dir.label}</h3>
      <p>${esc(dir.blurb)}</p>
      <p class="dir-motion">${rot}</p>
    </header>
    <div class="dir-big">${big}</div>
    <div class="dir-grid">
      <div class="panel">
        <h4>Size ladder</h4>
        <div class="scroll"><table class="ladder">
          <thead><tr><th></th>${LADDER.map((s) => `<td class="px">${s}</td>`).join("")}</tr></thead>
          <tbody>${ladder}</tbody>
        </table></div>
      </div>
      <div class="panel">
        <h4>In situ, project sidebar at ${ROW_SIZE}px</h4>
        ${situ}
      </div>
    </div>
    <div class="dir-grid">
      <div class="panel">
        <h4>Each silhouette, with its named marks</h4>
        ${tones}
      </div>
      <div class="panel">
        <h4>Every consumer ground at ${ROW_SIZE}px, with that surface's own tokens</h4>
        <div class="tiles">${grounds}</div>
      </div>
    </div>
  </section>`;
}

/**
 * The controls a candidate has to survive beside. Rendered at their real 20px
 * against each direction's agent marks at the real 14px, on the desktop ground.
 */
function controlsSection() {
  const g = GROUNDS[0];
  const states = (list) =>
    `<div class="ctrl-states">${list
      .map(
        (s) =>
          `<span class="ctrl-state"><span class="glyph" style="color:${toneOf(g, s)}">${markSvg(s, { size: CONTROL_RENDER_PX })}</span><span class="px">${s.id}</span></span>`,
      )
      .join("")}</div>`;
  const ctrl = (c) =>
    `<figure class="ctrl">
      ${states(c.states)}
      <figcaption><b>${c.label}</b><span>${c.where}</span><span>as shipped, ring r=${CONTROL_RING_R}</span></figcaption>
    </figure>
    <figure class="ctrl ctrl--grid">
      ${states(c.onGrid)}
      <figcaption><b>${c.label}</b><span>on the set's grid</span><span>ring r=${RING_R}, ${INK_BOX} ink box</span></figcaption>
    </figure>`;
  // Everything at the SAME px here, so what is being compared is the drawing
  // rather than the render size. The controls ship at 20px and the indicators
  // at 14, but that is placement, not geometry.
  const against = (dir) => {
    const idle = dir.marks.find((m) => m.id === "agent-idle");
    const working = dir.marks.find((m) => m.id === "agent-working");
    const shipped = CONTROLS[1].states[1];
    const onGrid = CONTROLS[1].onGrid[1];
    const cell = (m) => `<span style="color:${toneOf(g, m)}">${markSvg(m, { size: CONTROL_RENDER_PX })}</span>`;
    return `<div class="grid-row">
      <div class="grid-cell grid-cell--rowhead"><b>${dir.id.toUpperCase()}</b><span>${dir.label}</span></div>
      <div class="grid-cell"><div class="pair">${cell(idle)}${cell(working)}</div></div>
      <div class="grid-cell"><div class="pair">${cell(shipped)}${cell(onGrid)}</div></div>
    </div>`;
  };
  const head = `<div class="grid-cell grid-cell--rowhead"></div>
    <div class="grid-cell"><b>Agent marks</b><span>idle, working</span></div>
    <div class="grid-cell"><b>Stop control, working</b><span>as shipped r=${CONTROL_RING_R}, then on the set's grid r=${RING_R}</span></div>`;
  // The one place render size is shown as size. Every mark is the SAME drawing
  // at every surface; only the box it is asked to fill changes.
  const chosen = LIVE.find((d) => d.id === "d7") ?? LIVE[0];
  const sample = chosen.marks.find((m) => m.id === "agent-working");
  const sizes = SURFACE_SIZES.map(
    ([where, px]) => `<figure class="size-cell">
      <span class="glyph" style="color:${g.active}">${markSvg(sample, { size: px })}</span>
      <figcaption><b>${px}px</b><span>${where}</span></figcaption>
    </figure>`,
  ).join("");
  return `<div class="ctrl-row">${CONTROLS.map(ctrl).join("")}</div>
    ${grid("150px repeat(2, minmax(150px, 1fr))", head, ALL.map(against).join(""))}
    <h4 class="size-hd">Where each mark renders, and how big</h4>
    <div class="size-row">${sizes}</div>`;
}

function motionSection() {
  const g = GROUNDS[0];
  const working = d1.marks.find((m) => m.id === "agent-working");
  const term = pickTerminal(d1, "working");
  const spinArc = BASELINE.marks.find((m) => m.id === "agent-working");
  const cell = (label, mark, opts, note) =>
    `<figure class="motion-cell">
      <span class="glyph" style="color:${toneOf(g, mark)}">${markSvg(mark, { size: 64, ...opts })}</span>
      <span class="glyph" style="color:${toneOf(g, mark)}">${markSvg(mark, { size: ROW_SIZE, ...opts })}</span>
      <figcaption><b>${label}</b><span>${note}</span></figcaption>
    </figure>`;
  return `<div class="motion-grid">
    ${cell("M1 march, spinner", working, {}, `dash 25/75, ${MARCH_MS}ms linear`)}
    ${cell("M1 march, chip", term, {}, `dash 65/35, ${MARCH_MS}ms linear`)}
    ${cell("M2 rotation", spinArc, { motion: "spin" }, `stock arc, ${SPIN_MS}ms linear`)}
  </div>`;
}

function restSection() {
  const g = GROUNDS[0];
  const working = d1.marks.find((m) => m.id === "agent-working");
  const term = pickTerminal(d1, "working");
  const cell = (mark, note) =>
    `<figure class="motion-cell">
      <span class="glyph" style="color:${toneOf(g, mark)}">${markSvg(mark, { size: 64, resting: true })}</span>
      <span class="glyph" style="color:${toneOf(g, mark)}">${markSvg(mark, { size: ROW_SIZE, resting: true })}</span>
      <figcaption><b>${mark.rest}</b><span>${note}</span></figcaption>
    </figure>`;
  return `<div class="motion-grid">
    ${cell(working, "the spinner holds its dash: a stopped short arc still reads as a spinner")}
    ${cell(term, "the chip drops its dash: freezing 65/35 would leave a hole punched in the ring")}
  </div>`;
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

const CSS = `
:root {
  --cream:#fdfbf7; --panel-warm:#f6f1e8; --ink:#24201b; --ink-soft:#6e6659;
  --rust:#c0562f; --hairline:rgba(36,32,27,0.16);
  --page:var(--cream); --text:var(--ink); --muted:var(--ink-soft);
  --rule:var(--hairline); --accent:var(--rust); --card:#ffffff;
  --serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif;
  --mono:ui-monospace,"Cascadia Mono","SF Mono",Menlo,Consolas,"Liberation Mono",monospace;
}
@media (prefers-color-scheme: dark) {
  :root { --page:#1d1915; --text:#f3ede3; --muted:#9a9086; --rule:rgba(243,237,227,0.16); --accent:#d97a4e; --card:#241f1a; }
}
:root[data-theme="dark"] { --page:#1d1915; --text:#f3ede3; --muted:#9a9086; --rule:rgba(243,237,227,0.16); --accent:#d97a4e; --card:#241f1a; }
:root[data-theme="light"] { --page:var(--cream); --text:var(--ink); --muted:var(--ink-soft); --rule:var(--hairline); --accent:var(--rust); --card:#ffffff; }

body { background:var(--page); color:var(--text); font-family:var(--serif); line-height:1.55; }
.wrap { max-width:1080px; margin:0 auto; padding:56px 24px 96px; display:flex; flex-direction:column; gap:56px; }

h1 { font-size:2.1rem; line-height:1.15; text-wrap:balance; font-weight:600; letter-spacing:-0.01em; }
h2 { font-family:var(--mono); font-size:0.72rem; text-transform:uppercase; letter-spacing:0.14em; color:var(--muted); font-weight:600; }
h3 { font-size:1.3rem; font-weight:600; display:flex; align-items:baseline; gap:12px; }
h4 { font-family:var(--mono); font-size:0.68rem; text-transform:uppercase; letter-spacing:0.12em; color:var(--muted); font-weight:600; margin-bottom:14px; }
p { max-width:64ch; }
.lede { font-size:1.05rem; color:var(--muted); }
.mono { font-family:var(--mono); }

.head { display:flex; flex-direction:column; gap:16px; border-bottom:1px solid var(--rule); padding-bottom:32px; }
.eyebrow { font-family:var(--mono); font-size:0.68rem; letter-spacing:0.16em; text-transform:uppercase; color:var(--accent); }

section { display:flex; flex-direction:column; gap:20px; }
.sec-hd { display:flex; flex-direction:column; gap:8px; border-top:1px solid var(--rule); padding-top:24px; }

table { border-collapse:collapse; font-family:var(--mono); font-size:0.8rem; font-variant-numeric:tabular-nums; }
.facts td, .facts th { padding:7px 18px 7px 0; text-align:left; border-bottom:1px solid var(--rule); }
.facts th { font-weight:600; }
.facts .out { color:var(--accent); }
.scroll { overflow-x:auto; }

.ladder { width:100%; }
.ladder th { font-family:var(--mono); font-size:0.72rem; font-weight:500; color:var(--muted); text-align:left; padding-right:16px; white-space:nowrap; }
.ladder td { padding:10px 12px; text-align:center; }
.ladder thead td { color:var(--muted); font-size:0.68rem; }
.px { font-family:var(--mono); font-size:0.66rem; color:var(--muted); }
.glyph { display:inline-flex; }

.panel { background:var(--card); border:1px solid var(--rule); border-radius:2px; padding:20px; }
.dir { display:flex; flex-direction:column; gap:18px; border-top:1px solid var(--rule); padding-top:28px; }
.dir-hd { display:flex; flex-direction:column; gap:6px; }
.dir-id { font-family:var(--mono); font-size:0.7rem; letter-spacing:0.1em; color:var(--accent); border:1px solid var(--rule); padding:3px 7px; border-radius:2px; }
.dir-motion { font-family:var(--mono); font-size:0.7rem; }
.dir-motion .ok { color:var(--muted); }
.dir-motion .no { color:var(--accent); }
.dir-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:18px; }

.dir-big { display:flex; gap:12px; flex-wrap:wrap; }
.big { flex:1 1 180px; background:#211c19; border-radius:2px; padding:22px; display:flex; flex-direction:column; align-items:center; gap:14px; }
.big figcaption { font-family:var(--mono); font-size:0.68rem; color:#d6d1c9; display:flex; flex-direction:column; align-items:center; gap:2px; }
.big figcaption span { color:#8a8177; font-size:0.62rem; }

.tiles { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:12px; }
.tile { background:var(--bg); border:1px solid var(--rule); border-radius:2px; padding:14px; display:flex; flex-direction:column; gap:12px; }
.tile-hd { display:flex; flex-direction:column; gap:1px; font-family:var(--mono); }
.tile-name { font-size:0.7rem; color:var(--fg); }
.tile-note { font-size:0.62rem; color:var(--soft); }
.strip { display:flex; align-items:center; gap:22px; padding:10px 2px; }
.tile--situ { padding:0; gap:0; }
.tile--situ .tile-hd { padding:14px 14px 8px; }

.sidebar { display:flex; flex-direction:column; }
.row { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:10px 14px; font-family:var(--mono); font-size:0.78rem; color:var(--fg); background:var(--panel); }
.row--quiet { background:transparent; }
.row-name { white-space:nowrap; }
.row-counts { display:flex; align-items:center; gap:10px; }
.counter { display:inline-flex; align-items:center; gap:4px; font-size:0.69rem; font-weight:700; font-variant-numeric:tabular-nums; }

.align { border:1px solid var(--rule); border-radius:2px; overflow:hidden; }
.align-group { display:grid; grid-template-columns:132px 1fr; align-items:center; gap:14px; padding:10px 16px; font-family:var(--mono); border-bottom:1px solid rgba(243,237,227,0.09); }
.align-group:last-child { border-bottom:0; }
.align-group--base { background:rgba(227,179,65,0.07); }
.align-lines { display:flex; flex-direction:column; gap:2px; }
.align-line { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:4px 8px; border-radius:2px; background:rgba(243,237,227,0.045); }
.align-line--quiet { background:transparent; }
.align-id { font-size:0.62rem; letter-spacing:0.08em; color:#e3b341; display:flex; flex-direction:column; gap:1px; }
.align-id em { font-style:normal; color:#8a8177; letter-spacing:0; }
.align-name { font-size:0.76rem; color:#d6d1c9; }
.align-counts { display:flex; }
.align-cell { width:46px; display:flex; align-items:center; justify-content:center; border-left:1px solid rgba(243,237,227,0.13); }
.align-counts .align-cell:last-child { border-right:1px solid rgba(243,237,227,0.13); }

.grid { display:grid; grid-template-columns:var(--cols); background:#211c19; border:1px solid var(--rule); border-radius:2px; min-width:min-content; }
.grid-row { display:grid; grid-column:1 / -1; grid-template-columns:subgrid; align-items:center; border-bottom:1px solid rgba(243,237,227,0.09); }
.grid-row:last-child { border-bottom:0; }
.grid-row--head { align-items:end; }
.grid-row--base { background:rgba(227,179,65,0.06); }
.grid-cell { padding:12px 14px; font-family:var(--mono); font-size:0.66rem; color:#d6d1c9; display:flex; flex-direction:column; gap:2px; justify-content:center; }
.grid-cell b { font-weight:600; }
.grid-cell span { color:#8a8177; font-size:0.6rem; }
.grid-cell--rowhead b { color:#e3b341; font-size:0.68rem; }
.pair { display:flex; align-items:center; gap:11px; }

.adj { display:flex; flex-direction:column; gap:0; background:#211c19; border:1px solid var(--rule); border-radius:2px; overflow:hidden; }
.adj-row { display:flex; align-items:center; gap:20px; padding:14px 18px; border-bottom:1px solid rgba(243,237,227,0.09); flex-wrap:wrap; }
.adj-row:last-child { border-bottom:0; }
.adj-label { font-family:var(--mono); font-size:0.72rem; color:#d6d1c9; min-width:150px; }
.adj-cells { display:flex; gap:26px; align-items:flex-end; }
.adj-cell { display:flex; flex-direction:column; align-items:center; gap:6px; }
.adj-pair { display:inline-flex; align-items:center; gap:9px; }
.adj-cell .px { color:#8a8177; }

.retired { display:flex; flex-direction:column; gap:6px; font-family:var(--mono); font-size:0.7rem; list-style:none; border-left:2px solid var(--rule); padding-left:16px; }
.retired li { color:var(--muted); }
.retired b { color:var(--accent); font-weight:600; }
.retired span { display:block; font-size:0.66rem; }

.size-hd { margin-top:22px; }
.size-row { display:flex; flex-wrap:wrap; gap:10px; background:#211c19; border:1px solid var(--rule); border-radius:2px; padding:20px 16px; }
.size-cell { flex:1 1 110px; display:flex; flex-direction:column; align-items:center; gap:10px; justify-content:flex-end; }
.size-cell figcaption { font-family:var(--mono); font-size:0.66rem; color:#d6d1c9; text-align:center; display:flex; flex-direction:column; gap:2px; }
.size-cell figcaption span { color:#8a8177; font-size:0.6rem; }

.ctrl-row { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px; margin-bottom:14px; }
.ctrl { background:#211c19; border:1px solid transparent; border-radius:2px; padding:20px 16px; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ctrl--grid { border-color:#34d399; }
.ctrl-states { display:flex; gap:26px; }
.ctrl-state { display:flex; flex-direction:column; align-items:center; gap:7px; }
.ctrl-state .px { color:#8a8177; }
.ctrl figcaption { font-family:var(--mono); font-size:0.68rem; color:#d6d1c9; text-align:center; display:flex; flex-direction:column; gap:2px; }
.ctrl figcaption span { color:#8a8177; font-size:0.62rem; }

.tone-group { display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.tone-group:last-child { margin-bottom:0; }
.tone-group h5 { font-family:var(--mono); font-size:0.64rem; letter-spacing:0.08em; text-transform:uppercase; color:var(--muted); font-weight:600; }
.tone-row { display:flex; gap:8px; border-radius:2px; padding:16px 12px; }
.tone { flex:1; display:flex; flex-direction:column; align-items:center; gap:9px; }
.tone figcaption { font-family:var(--mono); font-size:0.62rem; color:#8a8177; }

/* One mark, alone. The card mock is the real TaskCard chrome, read off the
   running desktop app: bg-surface-raised #2a2320, border-edge #463e38, radius 6,
   p-2.5, a 14px/500 title and a 12px mono ID badge. */
.iso-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(300px,1fr)); gap:18px; }
.iso { display:flex; flex-direction:column; gap:14px; background:#211c19; border:1px solid var(--rule); border-radius:2px; padding:20px 18px; }
.iso--control { border-color:#8a8177; }
.iso--shipped { border-color:#e3b341; }
.iso-card { width:100%; max-width:272px; background:#2a2320; border:1px solid #463e38; border-radius:6px; padding:10px; display:flex; flex-direction:column; gap:4px; }
.iso-hd { display:flex; align-items:center; gap:6px; }
.iso-title { font-family:ui-sans-serif,system-ui,sans-serif; font-size:14px; font-weight:500; color:#e6e2de; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0; }
.iso-badge { flex-shrink:0; font-family:var(--mono); font-size:12px; color:#8a8177; }
.iso-desc { font-family:ui-sans-serif,system-ui,sans-serif; font-size:12px; color:#7d746a; line-height:1.45; margin:0; max-width:none; }
.iso-tip { display:inline-flex; align-items:center; gap:6px; font-family:ui-sans-serif,system-ui,sans-serif; font-size:12px; color:#7d746a; }
.iso figcaption { font-family:var(--mono); font-size:0.68rem; color:#d6d1c9; display:flex; flex-direction:column; gap:3px; margin-top:auto; }
.iso figcaption span { color:#8a8177; font-size:0.62rem; }
.iso-name { display:flex; align-items:center; gap:8px; }
.iso-name b { color:#d6d1c9; font-size:0.68rem; font-weight:600; }
.iso-tag { padding:1px 6px; border-radius:2px; font-size:0.56rem; letter-spacing:0.06em; text-transform:uppercase; }
.iso-tag--prod { background:rgba(138,129,119,0.22); color:#c9c2b8; }
.iso-tag--ship { background:rgba(227,179,65,0.18); color:#e3b341; }
.recog { display:inline-flex; }

/* The lattice band. Glyphs at TRUE size, three in a row: a single 14px mark is
   hard to read a smeared edge off, a short run of them is not. No transform, no
   zoom, no canvas - whatever scaling were applied here would re-rasterize the
   vector and show something other than what the consumer paints. */
.lat { display:inline-flex; align-items:center; gap:6px; }
.lat-ok { color:#34d399; }
.lat-soft { color:#e3b341; }
.grid-cell--band { background:rgba(52,211,153,0.07); }

.grid-cell--flap { align-items:center; gap:7px; }
.deg { font-family:var(--mono); font-size:0.6rem; color:#8a8177; }

.motion-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:12px; }
.motion-cell { background:#211c19; border-radius:2px; padding:22px; display:flex; flex-direction:column; align-items:center; gap:14px; }
.motion-cell figcaption { font-family:var(--mono); font-size:0.68rem; color:#d6d1c9; text-align:center; display:flex; flex-direction:column; gap:3px; }
.motion-cell figcaption span { color:#8a8177; font-size:0.62rem; max-width:24ch; }

.bar { display:flex; gap:10px; flex-wrap:wrap; align-items:center; font-family:var(--mono); font-size:0.72rem; }
button { font:inherit; color:var(--text); background:var(--card); border:1px solid var(--rule); border-radius:2px; padding:6px 12px; cursor:pointer; }
button[aria-pressed="true"] { background:var(--accent); border-color:var(--accent); color:#fdfbf7; }
button:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }

.note { font-family:var(--mono); font-size:0.72rem; color:var(--muted); max-width:70ch; }
.note b { color:var(--accent); font-weight:600; }
body.frozen .kng-march, body.frozen .kng-spin { animation-play-state:paused; }
body.rest-preview .kng-march, body.rest-preview .kng-spin { animation:none; }
body.rest-preview svg[data-rest="drop-dash"] > * { stroke-dasharray:none; }
@media (prefers-reduced-motion: reduce) { .kng-march, .kng-spin { animation:none; } }
`;

const html = `<title>Activity icon set: candidate directions</title>
<style>
${motionCss()}
${CSS}
</style>
<div class="wrap">

  <header class="head">
    <span class="eyebrow">kangentic-branding / review</span>
    <h1>${LIVE.length === 1 ? `The activity icon set: ${LIVE[0].label}` : `The activity icon set, ${LIVE.length} directions`}</h1>
    <p class="lede">Agent and terminal status marks are stock library defaults on every surface today. Their ink boxes disagree, so a project sidebar row sits unevenly.${
      LIVE.length === 1
        ? ` Nine directions were drawn and eight retired; this is the one that survived, shown against what ships today.`
        : ` Pick a direction from this page and the rest of the work follows it.`
    }</p>
    ${
      LIVE.length === 1
        ? `<p class="note">Selected on the criterion that eliminated every other candidate: the needs-you mark has to be construable, at a glance, as <b>that agent finished and there is something here for you</b>. Grid parity, adjacency and colourblind redundancy can only rule directions out. Meaning is what picks one, and the envelope is the only mark in the field that carries it.</p>`
        : ""
    }
    <div class="scroll"><table class="facts">
      <thead><tr><th>Mark today</th><th>stock ink</th><th>at ${ROW_SIZE}px</th></tr></thead>
      <tbody>
        <tr><td>Mail, needs you</td><td class="out">20 x 16</td><td class="out">11.67 x 9.33</td></tr>
        <tr><td>LoaderCircle, working</td><td>18 x 18</td><td>10.50 x 10.50</td></tr>
        <tr><td>Command Terminal chip</td><td>18 x 18</td><td>10.50 x 10.50</td></tr>
      </tbody>
    </table></div>
    <p class="note">The aspect ratios do not match, so scaling cannot reconcile them. Every mark in the set is redrawn on a ${VIEW} viewBox at stroke ${STROKE}, currentColor only, filling an ${INK_BOX} x ${INK_BOX} ink box. <b>The envelope is the one mark where that last clause is under review</b>, and the section below is why.</p>
    <p class="note">On area, corrected. This page used to argue from enclosed area, which for a <b>stroked</b> glyph is the wrong measure: optical weight is ink length times stroke width. Measured rather than asserted, in grid units: the shipped square envelope carries <b>${deg(envelopeInk("square"))}</b> of ink, the 1.25-aspect candidate <b>${deg(envelopeInk("mail"))}</b>, the terminal chip <b>${deg(chipInk())}</b>, the ring <b>${deg(ringInk())}</b>. By area the shorter envelope looks 20 percent light; by ink it lands within 5 percent of the chip, and the <b>square one is the outlier</b>, ${Math.round(((envelopeInk("square") - chipInk()) / chipInk()) * 100)} percent heavier than its own neighbour.</p>
    <div class="bar">
      <button id="freeze" aria-pressed="false">Freeze motion</button>
      <button id="rest" aria-pressed="false">Preview reduced motion</button>
      <span class="note">Theme follows your system; the host toggle overrides it.</span>
    </div>
  </header>

  <section>
    <div class="sec-hd">
      <h2>One mark, alone</h2>
      <p>Read this section first, and read it before anything else on this page. Every other cell here is comparative <b>by construction</b>: stacked rows, adjacency pairs, counters in fixed cells against a hairline datum. That is the right instrument for an ink-box question and the wrong one for a recognition question, because a mark that only fails with nothing beside it has no cell that can see it.</p>
      <p>The board renders <b>one</b> mark on a card. Below is that card, with the real chrome read off the running desktop app, carrying one envelope and no sibling glyph, at the ${CARD_SIZE}px the task card actually uses. Beneath each is the activity tooltip at ${TOOLTIP_SIZE}px.</p>
      <p class="note">The previous round asserted this view would be uninformative, and used that assertion to justify not building it: <b>"a redrawn envelope looks almost identical to the stock one on its own, because what changed is the ink box, and an ink box is only visible next to another one."</b> That claim is what shipped a mark nobody had looked at alone.</p>
      <p class="note"><b>Acceptance test for this section.</b> It has to make the <b>shipped</b> envelope look wrong. If <span class="mono">square</span> renders here and reads fine, then the mock is not faithful and the fix is the mock, not the criterion. The failure is real and there is a live screenshot of it, so a clean <span class="mono">square</span> cell is evidence of a bad mock, never evidence that the re-review was unnecessary.</p>
    </div>
    ${isolationSection()}
    <p class="note">The same six glyphs, each alone, down the sizes each one actually renders at. Adjacency is wanted here, because you cannot judge whether something reads as mail without something to read it against, but there is <b>no alignment datum and no sibling mark from the set</b> in any cell. ${LEGIBILITY_FLOOR_PX}px is not optional: absolute flap depth drops from ${flapVariant("standard", "square").depth} to ${flapVariant("standard", "mail").depth} on the shortest box, so that is where the V could merge into the top edge.</p>
    ${recognitionLadder()}
    <p class="note">Note on the failing size, corrected 2026-07-31. This used to read that the sidebar had been bumped ${ROW_SIZE} to 16 "while the task card stayed at 14". The task card is at <b>16</b>, and was already, so the sentence described a split that had closed. What the record actually missed is <b>15</b>: three desktop surfaces render indicators at it and this repo had no ladder rung, no size strip and no isolation row for it until now. The ladder covers every case; no single cell above should be read as <em>the</em> reproduction.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>The pixel lattice, at ${INDICATOR_SIZES.join(" / ")}</h2>
      <p>Everything above judges <b>shape</b>. This section judges where that shape's edges land on the <b>device pixel grid</b>, which is a different question and the one behind the report that these marks read softer than the library glyphs beside them.</p>
      <p>Stroke ${STROKE} on a ${VIEW} grid renders <span class="mono">${STROKE} * px / ${VIEW}</span> device pixels: <b>${INDICATOR_SIZES.map((s) => (STROKE * s / VIEW).toFixed(3)).join("</b>, <b>")}</b> at ${INDICATOR_SIZES.join(", ")}. None is an integer, so at no size in this band can a coordinate put <b>both</b> stroke edges on pixel boundaries. That is arithmetic, not a defect, and it is equally true of every other ${VIEW}-grid icon set in the row.</p>
      <p>What a coordinate does control is where its two stroke EDGES land. An edge sitting exactly on a pixel boundary leaves no partial pixel at all, which is what "hard" looks like; one sitting dead centre between boundaries leaves the greyest possible. So the hint is a lattice, not a stroke weight.</p>
      <p class="note"><b>Display scaling is part of the question, and leaving it out was this round's first wrong turn.</b> Everything above reasons in DEVICE pixels, but a consumer sizes an icon in CSS pixels, and the two are equal only at a <span class="mono">devicePixelRatio</span> of 1. Windows ships 125% and 150% as common defaults; every Mac panel is 2x. It changes the answer: at <b>1.5x</b> a 16px render is scale 1.0 with a stroke of exactly 2.0 device px, so every integer coordinate is <b>perfectly</b> hard and the shipped box is the only soft one - while at <b>1.25x</b> and <b>2x</b> the shipped box is the sharpest candidate in several cells. The table below is a matrix for that reason. <b>Check your own display before reading it</b>; a maintainer judging the specimens on a 1.5x panel is looking at a case where several candidates are provably identical.</p>
      <p class="note"><b>How to read this section.</b> The glyphs below are real inline SVG at <b>true</b> 14, 15 and 16 in this page, rendered by the browser you are reading this in - the same engine Electron and the website paint with. Nothing here is scaled, zoomed or drawn through a canvas, because any of those would re-rasterize the vector and show you something other than what a consumer sees. Three copies per cell, because a smeared edge is easier to catch in a short run than in one lone glyph. For the magnified view, use <span class="mono">_isolation-zoom-*.png</span> and mind its caption: that sheet is librsvg at 1x, not Chromium.</p>
    </div>
    ${latticeSpecimens()}
    <p class="note">The same candidates as numbers, across every display scaling. <span class="mono">softness</span> is the mean greyness of a box's two stroke edges: <b>0.000</b> means both land exactly on pixel boundaries, higher is softer. Measured by <span class="mono">strokeCoverage()</span> in the lib, never asserted here. Green marks the sharpest candidate in each column.</p>
    <p class="note"><b>On the metric, because two earlier ones were wrong and the corrections are the useful part.</b> This first ranked by <span class="mono">core</span>, the largest single covered pixel row - which SATURATES: past about a 2px device stroke every candidate scores 1.000, so it reported "no difference" on exactly the high-scaling displays where there still was one. The replacement measured the fraction of ink in fully covered rows, which is worse: a step function whose output swings from 0 to 0.8 on a 0.083 change in coverage, so it ranked candidates by how often they landed on an exact integer. Both would have picked a different winner. <span class="mono">softness</span> is continuous, has no threshold, and means the same thing at every scaling.</p>
    ${latticeTable()}
    <p class="note">Read the <span class="mono">production</span> row first, because it is the one that reframes this. A 20 x 16 box centred on ${VIEW} sits at <b>y 4 and y 20</b>. <b>The stock glyph this set replaced was already on the lattice, and the redraw took it off.</b> The 0.9 scale that fixed the aspect and restored the ${angleOf(FLAP_DEFAULT, "mail")} degree flap landed the box on 4.8 and 19.2 - off the lattice at every scaling but one, since 4.8 x 1.25 = 6.0 is the sole exception. The set was built to fix an ink-box disagreement and traded away a hinting property nobody had named.</p>
    <p class="note">Two honest caveats on the totals. First, a total is a summary: <span class="mono">between</span> wins it while still losing individual cells to the shipped box at 1.25x and 2x, so a maintainer on one of those displays should read the cells rather than the total. Second, every candidate here is an <b>indicator box</b>; the flap is two diagonals and the ring is a curve, and both anti-alias wherever their coordinates sit, so no amount of hinting touches them.</p>

    <div class="sec-hd">
      <h3>The slot, and why it is a separate decision</h3>
      <p>Every indicator in this set spans <b>x ${slotBox(SLOT_DEFAULT).min} to ${slotBox(SLOT_DEFAULT).max}</b>, and its landmarks are 3, 9, 12 and 21 - all divisible by 3. Measured across every scaling and size, <b>the slot is the softest coordinate in the whole field</b>, behind even the envelope box this round opened on. So if the report is about the set rather than about the envelope alone, this is the bigger cause - and much the more expensive thing to move.</p>
      <p class="note">This band is <b>information, not a promotable cell</b>. The slot is <span class="mono">INK_BOX</span>, which <span class="mono">lib/ui-glyphs.mjs</span> imports rather than restating, so moving it regenerates <span class="mono">assets/ui/kanban.svg</span> and the <span class="mono">resources/mobile/kanban-tab-*</span> rasters - and <span class="mono">ui-glyph-geometry.md</span> records that those are keyed to the iOS tab bar and that changing them invalidates the store screenshots captured against them. It also shrinks every indicator by 11%, which is a legibility judgement rather than a hinting one. A win on the envelope must not silently commit this.</p>
    </div>
    ${slotBand()}

    <div class="sec-hd">
      <h3>The ${SMALL_MASTER.view}-unit master the brief prescribed</h3>
      <p>A second master authored on a ${SMALL_MASTER.view} grid, so a 16px render is scale 1 and lands exactly. Built as a lattice-snapped 2/3 scale of the shipped drawing, so this compares <b>masters</b> and not two different designs.</p>
      <p>At stroke 2 it renders <b>2.000</b> device px at size 16: genuinely exact, and <b>50% heavier</b> than the ${(STROKE * 16 / VIEW).toFixed(3)}px library glyphs beside it, which stay on their own ${VIEW} grid. At stroke 1.5 the weight is close but 1.5 is an <b>odd half-width</b>, so its edges cannot both be integers at any centreline and exactness is off the table anyway. Neither helps 14 or 15.</p>
      <p class="note">The last row is the shipped ${VIEW}-grid ring at the same three sizes, on the same pitch, so the weight difference is side by side rather than a paragraph away. That comparison is the whole objection to this direction, and it should be settled by looking rather than by the arithmetic above.</p>
    </div>
    ${smallMasterBand()}
  </section>

  <section>
    <div class="sec-hd">
      <h2>The envelope's box, and the flap angle that rides with it</h2>
      <p>The set exists because the stock marks disagreed: the loader and the terminal filled ${INK_BOX} x ${INK_BOX}, the mail filled 20 x 16. The fix was to redraw on one box. What that round did not separate is that the mail was two things at once, <b>wider and shorter</b>, and only the width was ever costing anything. Ink <b>width</b> is what aligns the tabular counter column, because the ring's diameter is ${INK_BOX} and the chip is ${INK_BOX} wide. Height contributes nothing to that column.</p>
      <p>So the candidates below hold width at ${INK_BOX} and vary height, except <span class="mono">stock</span>, which is the reference box drawn on this set's construction and the <b>only</b> candidate that moves the column at all. Without it there is no evidence either way about whether the alignment win is worth its cost.</p>
    </div>
    ${boxSpecimens()}
    <p class="note">Every number that decides this is printed rather than asserted. Aspect, flap angle, flap depth, and ink length in grid units.</p>
    ${boxAlignmentBand()}
    <p class="note">The alignment instrument, applied to the candidates: counters in fixed cells with a hairline datum. Only <span class="mono">stock</span> should move the column, because only <span class="mono">stock</span> is not ${INK_BOX} wide. Every ${INK_BOX}-wide candidate keeps the column the set was built to fix, whatever its height.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>Why the box and the flap are one decision</h2>
      <p>Flap ratios are fractions of the box, so transplanting them onto a box of a different aspect does <b>not</b> carry the angle across: the half-width moves with the width and the depth moves with the height. The angle is <span class="mono">2*atan((w/2)/depth)</span>, and it is what the eye actually reads.</p>
      <p class="note">This is the coupling the last round missed. It recorded that the selected flap "takes the reference glyph's flap ratios and puts them on this set's ${INK_BOX} x ${INK_BOX} box, so the angle is the reference's and the ink box is ours." The ratios carried; the angle did not. The reference glyph's V is <b>${angleOf(FLAP_DEFAULT, "stock")} degrees</b>; the same ratios on the square box give <b>${angleOf(FLAP_DEFAULT, "square")} degrees</b>, which is ${(flapVariant(FLAP_DEFAULT, "stock").angle - flapVariant(FLAP_DEFAULT, "square").angle).toFixed(1)} degrees pointier and sits only ${(flapVariant(FLAP_DEFAULT, "square").angle - flapVariant("deep", "square").angle).toFixed(1)} degrees off <span class="mono">deep</span>, the draft that same round rejected as too pointy. Read a row across the table below and watch one named flap become three different Vs.</p>
    </div>
    ${flapCouplingTable()}
    <p class="note">Two things fall out. A uniform scale preserves angles, so the ${INK_BOX} x ${envelopeBox("mail").h} candidate is the reference glyph at 0.9 and lands back on <b>${angleOf(FLAP_DEFAULT, "mail")} degrees</b> for free. And the 2026-07-28 target of "depth 6 to 6.5" was set on an ${INK_BOX}-tall box and does not transfer: on a shorter box the same angle wants a shallower depth, so holding depth constant across boxes is holding the wrong number.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>Every direction as the project panel would render it</h2>
      <p>Two project rows per direction, at ${ROW_SIZE}px, with the counts that are always beside these marks in the real sidebar. Two rows because the Command Terminal aggregates to <b>one tone per project</b>: the first project's terminal is amber and still, the second's is green and marching, so both terminal states are on screen at once the way the real sidebar shows them. The top pair is what ships today. Each counter sits in a fixed cell with a hairline datum, so a glyph that is wider or shorter than its neighbours has nowhere to hide.</p>
    </div>
    ${alignmentBand()}
    <p class="note">This band measures one thing well: whether the counters line up. It cannot see a recognition failure, because every glyph in it has a neighbour and a datum. That is not a flaw in the band, it is its scope. <b>The claim that used to sit here</b> - that an ink box is only visible next to another one, so a mark alone is uninformative - generalised this band's scope into a reason not to look at a mark alone. It is wrong, and the section at the top of this page is what replaces it.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>The tests that can kill a direction</h2>
      <p>There are two adjacencies, not one. <b>Idle renders beside working</b> in every row where a project has both, so those two have to be told apart first. Then the pair has to stay clear of the <b>Command Terminal chip</b>, which lands in the same row roughly 22px away. Every cell below is at ${ROW_SIZE}px, the size the sidebar actually renders.</p>
      <p>The second adjacency is a meaning test, not a legibility one. A board agent is persistent and bound to a task; a Command Terminal is ephemeral and bound to a project. Those are different objects with different lifetimes, so a direction that lets one wear the other's silhouette leaves the row unreadable no matter how the colours land. The last column is that test at its hardest: both marks working, so both are green and both are marching, and only the interior is left to tell them apart.</p>
      <p>The last two conditions are the ones that decide it. <b>Motion off</b> removes the marching dash; <b>shape alone</b> removes the colour too. A direction that goes blank in either column is carrying its state on one channel. Every cell is the same size, including the controls column, so what is being judged is the drawing rather than the placement.</p>
    </div>
    ${adjacencyTable()}
    <p class="note">A pair that is still two marks in the <b>shape alone</b> column works for every viewer, in every motion setting, on every theme. A pair that collapses there is relying on colour, and #e3b341 against #34d399 is exactly the pair that converges under deuteranopia.</p>
    <div class="adj">${ALL.map(adjacencySizes).join("")}</div>
    <p class="note">The agent against the terminal, down the ladder, both in <b>needs-you amber</b>. Read the ${ROW_SIZE}px column first.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>The controls this set has to live with</h2>
      <p>The task-detail <b>pause</b> button and the Command Terminal <b>stop</b> button are already a ring with a solid centred glyph, tinted by these same two tokens: amber and still for needs-you, green and spinning for working. They are not candidates. They are the constraint, and a round agent mark has to be judged sitting next to them.</p>
    </div>
    ${controlsSection()}
    <p class="note">Three things this settles. The controls spin a ring dashed <span class="mono">47 16</span>, which on a circumference of 62.83 is <b>74.8 / 25.2</b>: the app already picked the 3/4 chasing arc by hand, in two files, as a magic pair that breaks silently if the ring size changes. That is the drift this package exists to stop. A rotating dashed circle and a marching dashed circle are <b>visually identical</b>, so unifying on the march primitive costs these controls nothing on screen. And they use r=10, not this set's ${INK_BOX} ink box, deliberately, because lucide's Loader2 at r=9 "rendered ~10% smaller" beside them.</p>
    <p class="note">The risk this creates is specific: <b>D4b's idle mark is a ring with a filled centre, and the stop control is a ring with a filled centre.</b> One is an indicator with a count, the other is a button in a header, but they are the same drawing. D4c's double ring and D1's envelope have no such collision. D7 collides with the pause control <b>deliberately</b>, which is a different thing from colliding with it by accident.</p>
    <p class="note">On the size strip: the controls render at ${CONTROL_RENDER_PX}px and the row indicators at ${ROW_SIZE}px because a header button is a target and a row indicator is a label. That is placement, not geometry. The drawing is identical at every size on that strip, which is the whole reason one ink box is worth having.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>Motion</h2>
      <p>The Command Terminal already carries state without changing shape: colour plus a dash marching around its own border, normalized by <span class="mono">pathLength="100"</span> so the dash math is geometry independent. The question is whether the working state joins it or keeps the rotating arc it uses today.</p>
    </div>
    ${motionSection()}
    <p class="note">Rotation is only coherent on a radially symmetric mark. <b>D2a, D2b and D3 cannot use it</b>: rotating an envelope or a chip is a tilt, not motion. Picking one of those picks the marching dash with it. Marching also removes the rotation transform on mobile entirely, which is what the frozen tilted-envelope guard in <span class="mono">AgentStatusIcon</span> exists to work around.</p>
    <p class="note">Portability, found while building this page: browsers honour <span class="mono">pathLength</span> on every shape, but <b>librsvg and react-native-svg do not reliably</b>, and a dash there silently falls back to user units, which on a 56 unit circle means a "75" dash covers the whole ring and the motion disappears. The geometry lives in one place, so it hands every runtime the number it can use. Resolved dashes: spinner ring <span class="mono">${dashInUserUnits(d1.marks[1])}</span>, terminal chip <span class="mono">${dashInUserUnits(d1.marks[2])}</span>.</p>
  </section>

  <section>
    <div class="sec-hd">
      <h2>At rest</h2>
      <p>Reduced motion is a rendering, not a mute button, and stopping a marching dash does not land the same way on every silhouette.</p>
    </div>
    ${restSection()}
  </section>

  <section>
    <div class="sec-hd">
      <h2>${LIVE.length === 1 ? "The set" : "The directions"}</h2>
      <p>The first band is what ships today, unchanged, as the control.</p>
      ${RETIRED.length ? `<p class="note">Retired at review, all still declared in <span class="mono">lib/activity.mjs</span> with their reasons so the decisions are recorded rather than rediscovered:</p><ul class="retired">${RETIRED.map(
        (d) => `<li><b>${d.id.toUpperCase()}</b> ${d.label} <span>${esc(d.retired.replace(/^[\d-]+: ruled out at review - /, ""))}</span></li>`,
      ).join("")}</ul>` : ""}
    </div>
  </section>

  ${ALL.map(directionSection).join("")}

  <section>
    <div class="sec-hd">
      <h2>Notes</h2>
    </div>
    <p class="note">Marks ship as <b>currentColor</b> only, so each surface applies its own tokens. Desktop is #e3b341 and #34d399, mobile is #d9b83f and #3ddc84, the website is #d98324 and #218a4c. The geometry never sees a hex.</p>
    <p class="note">Envelope flap: <b>${FLAP_DEFAULT}</b>, on the shipped box depth ${flapVariant(FLAP_DEFAULT, "square").depth}, vertex <b>${angleOf(FLAP_DEFAULT, "square")} degrees</b>, settled 2026-07-28 from a six-variant study. <b>Corrected 2026-07-29:</b> that round recorded this as taking the reference glyph's flap ratios onto this set's ${INK_BOX} x ${INK_BOX} box "so the angle is the reference's and the ink box is ours". The ratios carried; the angle did not, because the box changed in both dimensions. The reference V is ${angleOf(FLAP_DEFAULT, "stock")} degrees and the shipped one is ${angleOf(FLAP_DEFAULT, "square")}, which is only ${(flapVariant(FLAP_DEFAULT, "square").angle - flapVariant("deep", "square").angle).toFixed(1)} degrees off <span class="mono">deep</span> - the draft that same round rejected as a downward arrow rather than a flap. The rejected variants stay declared in <span class="mono">lib/activity.mjs</span>.</p>
    <p class="note">The set is <b>five marks</b>: two agent indicators, the terminal indicator, and the two controls. The controls were never candidates. They are the rest of the family, and they come in for the same reason the indicators do: the <span class="mono">47 16</span> dash they carry today is hand-computed and duplicated across two desktop files, so it breaks silently the moment the radius changes. On this set's grid that becomes the same pathLength 75/25 every other mark uses.</p>
    <p class="note">Two floors, not one. Indicators bottom out at <b>${LEGIBILITY_FLOOR_PX}px</b>; the <b>controls bottom out at ${CONTROL_FLOOR_PX}px</b>, because their centred glyph gets a fraction of an already small box and the pause bars merge into a single dot below that. Both render comfortably above their floor today, at ${ROW_SIZE} and ${CONTROL_RENDER_PX}.</p>
    <p class="note">The legibility floor for indicators is <b>${LEGIBILITY_FLOOR_PX}px</b>. Below it the ${STROKE}px stroke falls under one device pixel and the glyph smears, so a consumer rendering smaller uses a dot. The desktop terminal panel already renders at 8px and stays a dot.</p>
    <p class="note">On state channels, more precisely than I put it first time round. #e3b341 and #34d399 converge under deuteranopia, so colour alone is not enough. <b>Motion is a real second channel</b> and every one-silhouette direction has it, but it costs time to observe and it disappears entirely under reduced motion. Only a <b>static</b> difference is always present, and which directions have one falls straight out of their rest rendering, so this list is computed from the geometry rather than written down. Has one: <b>${ids(LIVE.filter(hasStaticChannel))}</b>. Has none: <b>${ids(LIVE.filter((d) => !hasStaticChannel(d)))}</b>. For the second group the working mark has to drop its dash at rest, because a frozen 65/35 outline reads as torn, and dropping it lands on exactly the idle shape. With motion off they are one silhouette in two hues, and that is structural rather than a tuning problem. The <b>shape alone</b> column above is this same fact, rendered.</p>
  </section>

</div>
<script>
  const freeze = document.getElementById("freeze");
  const rest = document.getElementById("rest");
  const toggle = (btn, cls) => btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(on));
    document.body.classList.toggle(cls, on);
  });
  toggle(freeze, "frozen");
  toggle(rest, "rest-preview");
</script>
`;

const file = join(OUT, "compare.html");
await writeFile(file, html);
console.log(`Wrote ${LIVE.length} live directions + baseline -> exploration/activity/compare.html`);

// ---------------------------------------------------------------------------
// The shipped set. Everything above is a review artifact under exploration/;
// everything below lands in assets/ and is held to byte determinism by the
// release gate. One mark, one file, named exactly as its id.
// ---------------------------------------------------------------------------

const SHIP = join(ROOT, "assets", "activity");
await mkdir(SHIP, { recursive: true });

for (const m of SET_MARKS) {
  // Emitted at the natural 24 with the dash and the motion class already on it,
  // so a consumer that loads activity.css gets the correct animated mark with no
  // assembly. width/height are presentation attributes, so CSS or an SvgXml prop
  // overrides them for any surface that needs a different size.
  await writeFile(join(SHIP, fileFor(m)), markSvg(m, { size: VIEW }) + "\n");
}
await writeFile(join(SHIP, "activity.css"), motionCss() + "\n");
await writeFile(join(SHIP, "activity.json"), JSON.stringify(manifest(), null, 2) + "\n");

console.log(`Wrote ${SET_MARKS.length} marks + activity.css + activity.json -> assets/activity/`);

// ---------------------------------------------------------------------------
// Size strips for the aesthetic review. Review artifacts, so exploration/, and they
// resolve each dash into user units first because librsvg ignores pathLength.
// ---------------------------------------------------------------------------

const STRIP_SIZES = [12, ...INDICATOR_SIZES, 20, 24];
const faithful = (m, size) => {
  const svg = markSvg(m, { size, resting: true });
  const abs = dashInUserUnits(m);
  return abs ? svg.replace(/stroke-dasharray="[^"]*"/, `stroke-dasharray="${abs}"`) : svg;
};
const stripInner = (s) => s.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");

for (const g of GROUNDS) {
  const PAD = 20;
  const LABEL = 170;
  const COL = 60;
  const ROW = 46;
  const parts = STRIP_SIZES.map(
    (s, i) => `<text x="${LABEL + i * COL + COL / 2}" y="${PAD + 12}" text-anchor="middle" font-family="monospace" font-size="10" fill="${g.soft}">${s}</text>`,
  );
  SET_MARKS.forEach((m, r) => {
    const y = PAD + 24 + r * ROW;
    parts.push(
      `<text x="${PAD}" y="${y + ROW / 2}" font-family="monospace" font-size="11" fill="${g.fg}">${m.id}</text>`,
    );
    STRIP_SIZES.forEach((s, i) => {
      const x = LABEL + i * COL + (COL - s) / 2;
      parts.push(
        `<g transform="translate(${x},${y + (ROW - s) / 2}) scale(${s / VIEW})" style="color:${toneOf(g, m)}" fill="none" stroke="${toneOf(g, m)}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${stripInner(faithful(m, s))}</g>`,
      );
    });
  });
  const W = LABEL + STRIP_SIZES.length * COL + PAD;
  const H = PAD + 24 + SET_MARKS.length * ROW + PAD;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${g.bg}"/>${parts.join("")}</svg>`;
  await sharp(Buffer.from(doc)).png().toFile(join(OUT, `_sheet-${g.id}.png`));
}
console.log(`Wrote ${GROUNDS.length} size strips -> exploration/activity/_sheet-*.png`);

// ---------------------------------------------------------------------------
// The isolation sheet. The same instrument as the section at the top of
// compare.html, rendered to PNG so the review reads a real artifact rather
// than a re-derivation - the discipline the mobile review sheet already follows.
//
// One mark, on the real task card, with no sibling glyph and no alignment datum,
// then the same mark alone down the sizes it renders at. This is the view whose
// absence let a square envelope ship.
// ---------------------------------------------------------------------------

const isoSheet = async (g) => {
  const PAD = 22;
  const LABEL = 132;
  const CARD_W = CARD.w;
  const CARD_H = 58;
  const CELL = 48;
  const ROW = CARD_H + 20;
  const ladderX = PAD + LABEL + CARD_W + 26;
  const W = ladderX + ISO_SIZES.length * CELL + PAD;
  const H = PAD + 20 + ISO_ROWS.length * ROW + PAD;

  const glyph = (m, size, x, y, color) =>
    `<g transform="translate(${x},${y}) scale(${size / VIEW})" fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${stripInner(
      markSvg(m, { size, resting: true }),
    )}</g>`;

  const parts = [
    `<text x="${PAD}" y="${PAD + 8}" font-family="monospace" font-size="10" fill="${g.soft}">one mark, alone</text>`,
    ...ISO_SIZES.map(
      (s, i) =>
        `<text x="${ladderX + i * CELL + CELL / 2}" y="${PAD + 8}" text-anchor="middle" font-family="monospace" font-size="10" fill="${g.soft}">${s}</text>`,
    ),
  ];

  ISO_ROWS.forEach((r, i) => {
    const y = PAD + 20 + i * ROW;
    const tone = g.attention;
    // The label column.
    parts.push(
      `<text x="${PAD}" y="${y + 20}" font-family="monospace" font-size="11" fill="${g.fg}">${r.id}</text>`,
      `<text x="${PAD}" y="${y + 34}" font-family="monospace" font-size="9" fill="${g.soft}">${r.box.w} x ${r.box.h}  a${r.box.aspect}</text>`,
      `<text x="${PAD}" y="${y + 46}" font-family="monospace" font-size="9" fill="${g.soft}">${r.flap.angle.toFixed(1)} deg</text>`,
    );
    // The task card, carrying exactly one mark.
    const cx = PAD + LABEL;
    const sk = cardSkin(g);
    parts.push(
      `<rect x="${cx}" y="${y}" width="${CARD_W}" height="${CARD_H}" rx="${CARD.radius}" fill="${sk.bg}" stroke="${sk.border}" stroke-opacity="${sk.borderOpacity}"/>`,
      glyph(r.mark, CARD_SIZE, cx + 10, y + 11, tone),
      `<text x="${cx + 10 + CARD_SIZE + 6}" y="${y + 22}" font-family="sans-serif" font-size="14" font-weight="500" fill="${sk.title}">Re-review the envelope</text>`,
      `<text x="${cx + CARD_W - 10}" y="${y + 22}" text-anchor="end" font-family="monospace" font-size="12" fill="${sk.desc}">#12</text>`,
      `<text x="${cx + 10}" y="${y + 43}" font-family="sans-serif" font-size="12" fill="${sk.desc}">Adopting the set surfaced a display problem.</text>`,
    );
    // The same mark alone, down the ladder.
    ISO_SIZES.forEach((s, j) => {
      parts.push(glyph(r.mark, s, ladderX + j * CELL + (CELL - s) / 2, y + (CARD_H - s) / 2, tone));
    });
  });

  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${g.bg}"/>${parts.join("")}</svg>`;
  await sharp(Buffer.from(doc)).png().toFile(join(OUT, `_isolation-${g.id}.png`));
};

for (const g of GROUNDS) await isoSheet(g);
console.log(`Wrote ${GROUNDS.length} isolation sheets -> exploration/activity/_isolation-*.png`);

// Pixel truth, per the icon-drafting review discipline: render at the target
// size and nearest-upscale, so what is being judged is the pixels the surface
// actually paints rather than a smooth vector at review size.
//
// Rebuilt 2026-07-31 to cover the WHOLE indicator band rather than one size. It
// used to render only the task card's size, and a single-size zoom cannot show
// a hinting difference at all: hinting is a statement about how a coordinate
// behaves ACROSS scales, and every candidate looks defensible at whichever one
// size you pick. The band is the instrument; one column of it is not.
//
// READ THE CAPTION ON THIS SHEET. It is rasterized by librsvg (via sharp), and
// librsvg's anti-aliasing is NOT Chromium's. The desktop app is Electron and
// the website is a browser, so the authoritative surface for these three sizes
// is the true-size band in compare.html; this sheet is the forensic view of the
// same geometry, and the two can disagree at the edges by a shade. Saying so
// here rather than letting the sheet imply otherwise is the review-artifact
// half of brand-record-fidelity.md.
const ZOOM = 8;

/**
 * One glyph rendered at its true size, then nearest-upscaled.
 *
 * TWO sharp pipelines on purpose. Corrected 2026-11-04: both zoom sheets called
 * `sharp(svg).png().resize(...)` in one step, and sharp answers that by
 * re-rendering the VECTOR at the larger size, so the sheets captioned "nearest
 * x8" and "pixel truth" showed a smooth drawing and no pixels at all. Measured on
 * a 12px ring along one row, the one-step run lengths are 8 1 7 1 62, a fresh
 * render, and the two-step ones are 8 8 8 48, the 12px raster. Rounds 1 to 6 were
 * signed off with the true-size bands beside these sheets, so what those bands
 * showed stands, but the sheets themselves never did what they claimed.
 * gen-brandmark, gen-ui and gen-review already rasterize first.
 */
const pixelTile = async (svg, s) =>
  sharp(await sharp(Buffer.from(svg)).png().toBuffer()).resize(s * ZOOM, s * ZOOM, { kernel: "nearest" }).toBuffer();

const zoomSheet = async (g) => {
  const CELL = Math.max(...INDICATOR_SIZES) * ZOOM;
  const GAP = 18;
  const PAD = 22;
  const LABEL = 150;
  const TOP = 66;
  const ROW = CELL + 34;
  const W = PAD * 2 + LABEL + INDICATOR_SIZES.length * CELL + (INDICATOR_SIZES.length - 1) * GAP;
  const H = TOP + ISO_ROWS.length * ROW + PAD;
  const colX = (j) => PAD + LABEL + j * (CELL + GAP);

  // The top and bottom of a row's ink box, which are the two edges the lattice
  // decides. Printed per cell so the picture and the number sit together.
  const edgesFor = (r) => (r.box.y0 === undefined ? null : [r.box.y0, r.box.y1]);

  const head =
    `<text x="${PAD}" y="18" font-family="monospace" font-size="11" fill="${g.fg}">pixel truth, the indicator band: ${INDICATOR_SIZES.join(" / ")}px, nearest-upscaled x${ZOOM}</text>` +
    `<text x="${PAD}" y="34" font-family="monospace" font-size="9" fill="${g.soft}">rasterized by librsvg, which is NOT the Chromium AA the desktop and web actually paint.</text>` +
    `<text x="${PAD}" y="46" font-family="monospace" font-size="9" fill="${g.soft}">judge from compare.html at true size; this is the forensic view of the same geometry.</text>` +
    INDICATOR_SIZES.map(
      (s, j) =>
        `<text x="${colX(j) + CELL / 2}" y="${TOP - 10}" text-anchor="middle" font-family="monospace" font-size="11" fill="${g.fg}">${s}px</text>`,
    ).join("");

  const labels = ISO_ROWS.map((r, i) => {
    const y = TOP + i * ROW;
    const e = edgesFor(r);
    // Softness at dpr 1, which is the scaling this sheet is rasterized at and
    // the only one it can honestly report. The full dpr matrix is in
    // compare.html; quoting a cross-dpr total beside a 1x raster would be a
    // number the picture beside it does not show.
    const cov = e
      ? INDICATOR_SIZES.map((s) => strokeCoverage(e[0], s).softness.toFixed(2)).join(" / ")
      : "not on the 24 grid";
    return (
      `<text x="${PAD}" y="${y + 16}" font-family="monospace" font-size="12" fill="${g.fg}">${r.id}</text>` +
      `<text x="${PAD}" y="${y + 32}" font-family="monospace" font-size="9" fill="${g.soft}">${r.box.w} x ${r.box.h}, a${r.box.aspect}</text>` +
      `<text x="${PAD}" y="${y + 45}" font-family="monospace" font-size="9" fill="${g.soft}">flap ${r.flap.angle.toFixed(1)} deg</text>` +
      (e ? `<text x="${PAD}" y="${y + 61}" font-family="monospace" font-size="9" fill="${g.soft}">y ${e[0]} / ${e[1]}</text>` : "") +
      `<text x="${PAD}" y="${y + 74}" font-family="monospace" font-size="9" fill="${g.soft}">soft@1x ${cov}</text>`
    );
  }).join("");

  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${g.bg}"/>${head}${labels}</svg>`;

  const composites = [];
  for (const [i, r] of ISO_ROWS.entries()) {
    for (const [j, s] of INDICATOR_SIZES.entries()) {
      const one = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${VIEW} ${VIEW}"><rect width="${VIEW}" height="${VIEW}" fill="${cardSkin(g).bg}"/><g fill="none" stroke="${g.attention}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${stripInner(
        markSvg(r.mark, { size: s, resting: true }),
      )}</g></svg>`;
      const tile = await pixelTile(one, s);
      composites.push({
        input: tile,
        left: colX(j) + Math.round((CELL - s * ZOOM) / 2),
        top: TOP + i * ROW + Math.round((CELL - s * ZOOM) / 2),
      });
    }
  }

  await sharp(Buffer.from(base)).composite(composites).png().toFile(join(OUT, `_isolation-zoom-${g.id}.png`));
};

for (const g of GROUNDS) await zoomSheet(g);
console.log(`Wrote ${GROUNDS.length} pixel-truth zooms (${INDICATOR_SIZES.join("/")}px) -> exploration/activity/_isolation-zoom-*.png`);

// ---------------------------------------------------------------------------
// THE QUESTION MARK ROUND, 2026-10-29 (GitHub #452). Review artifacts only.
//
// An idle agent now has THREE amber marks: the bubble (has a question), the
// approval mark (needs your approval, round 4) and the envelope (turn finished).
// Rounds 1 to 3 settled the bubble and the envelope (their record is
// QUESTION_CANDIDATES and TURN_CANDIDATES in the lib); round 4 drafts the
// approval mark (APPROVAL_CANDIDATES). The page shows the three beside the
// working ring where they meet: the task card, a counter row, and a card
// swapping its mark in place, plus the project sidebar, where the consumers
// keep one waiting count drawn with the bubble. The bubble's fit variant keeps
// its own section until it is decided.
//
// question.html is self-contained, with the PNGs as data URIs, because it is
// published as the review page exactly as written.
// ---------------------------------------------------------------------------

const DESK = GROUNDS[0];
const PHONE = GROUNDS[1];
const shipped = (id) => SET_MARKS.find((m) => m.id === id);
const qMark = (c) => ({
  id: "agent-question",
  role: "has a question",
  silhouette: "bubble",
  state: "waiting",
  tone: "attention",
  ...question(c.id),
  motion: null,
  rest: REST_STATIC,
});
const aMark = (c) => ({
  id: "agent-approval",
  role: "needs your approval",
  silhouette: c.id,
  state: "waiting",
  tone: "attention",
  ...approval(c.id),
  motion: null,
  rest: REST_STATIC,
});
const WORKING = shipped("agent-working");
const IDLE = shipped("agent-idle");
const ASKS = shipped("agent-question");
// The selected candidate renders as the SHIPPED mark rather than a rebuild of
// it, so the page shows exactly what assets/ holds.
// This page records rounds 1 to 6, so it is pinned to the shield those rounds chose.
// Round 8 put a band through the shipped mark on 2026-11-04, and reading
// shipped("agent-approval") here would have rewritten this history with a shield
// none of them saw.
const ROUND5_SHIELD = aMark(APPROVAL_CANDIDATES.find((c) => c.id === "shield-crest-tall"));
const APPROVALS = APPROVAL_CANDIDATES.filter((c) => c.id === "shield-crest-tall").map((c) => ({ ...c, selected: "2026-10-29", mark: ROUND5_SHIELD }));
// Round 5 narrowed the question to the shield's definition, so the in-context
// sections show the shields (the round-4 plain one as the baseline); the 64px
// strip and the zoom keep every live candidate.
const FOCUS = APPROVALS.filter((a) => ["shield", "shield-crest", "shield-crest-tall", "shield-crest-narrow"].includes(a.id));
const Q_ZOOM_SIZES = [12, ...INDICATOR_SIZES];
// Round 6: the agnostic idle mark for the counting surfaces.
const AGGREGATES = AGGREGATE_CANDIDATES.filter((c) => !c.retired).map((c) => ({
  ...c,
  mark: { id: "agent-waiting", role: "needs you", silhouette: c.id, state: "waiting", tone: "attention", ...aggregate(c.id), motion: null, rest: REST_STATIC },
}));
// The three idle marks, then the agnostic candidates.
const ZOOM_ROWS = [
  { id: "agent-question", mark: ASKS },
  { id: "agent-approval", mark: ROUND5_SHIELD },
  { id: "agent-idle", mark: IDLE },
  ...AGGREGATES.map((a) => ({ id: a.id, mark: a.mark })),
];

// The x8 nearest-upscale sheet, one per surface. `color` is set as well as
// `stroke` so a currentColor fill would resolve; `faithful` resolves the dash
// into user units, because librsvg ignores pathLength and would otherwise paint
// agent-working as a closed ring.
const qZoom = async (g, rows = ZOOM_ROWS, name = "question") => {
  const CELL = Math.max(...Q_ZOOM_SIZES) * ZOOM;
  const GAP = 16;
  const PAD = 20;
  const LABEL = 128;
  const TOP = 56;
  const ROW = CELL + 18;
  const W = PAD * 2 + LABEL + Q_ZOOM_SIZES.length * CELL + (Q_ZOOM_SIZES.length - 1) * GAP;
  const H = TOP + rows.length * ROW + PAD;
  const colX = (j) => PAD + LABEL + j * (CELL + GAP);
  const head =
    `<text x="${PAD}" y="20" font-family="monospace" font-size="12" fill="${g.fg}">${g.label}: ${Q_ZOOM_SIZES.join("/")}px, nearest x${ZOOM}, amber ${g.attention}, working ${g.active}</text>` +
    `<text x="${PAD}" y="36" font-family="monospace" font-size="10" fill="${g.soft}">rasterized by librsvg, not Chromium; the true-size bands on the page are the authority.</text>` +
    Q_ZOOM_SIZES.map(
      (s, j) => `<text x="${colX(j) + CELL / 2}" y="${TOP - 6}" text-anchor="middle" font-family="monospace" font-size="11" fill="${g.fg}">${s}px</text>`,
    ).join("");
  const labels = rows
    .map((r, i) => `<text x="${PAD}" y="${TOP + i * ROW + CELL / 2 + 4}" font-family="monospace" font-size="12" fill="${g.fg}">${r.id}</text>`)
    .join("");
  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${g.bg}"/>${head}${labels}</svg>`;
  const composites = [];
  for (const [i, r] of rows.entries()) {
    for (const [j, s] of Q_ZOOM_SIZES.entries()) {
      const tone = toneOf(g, r.mark);
      const one = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${VIEW} ${VIEW}"><rect width="${VIEW}" height="${VIEW}" fill="${g.panel}"/><g fill="none" color="${tone}" stroke="${tone}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${stripInner(
        faithful(r.mark, s),
      )}</g></svg>`;
      const tile = await pixelTile(one, s);
      composites.push({ input: tile, left: colX(j) + Math.round((CELL - s * ZOOM) / 2), top: TOP + i * ROW + Math.round((CELL - s * ZOOM) / 2) });
    }
  }
  const png = await sharp(Buffer.from(base)).composite(composites).png().toBuffer();
  await writeFile(join(OUT, `_${name}-zoom-${g.id}.png`), png);
  return png;
};

const qZooms = [];
for (const g of [DESK, PHONE]) qZooms.push({ g, png: await qZoom(g) });

/** One mark, painted in a tone, at a true CSS pixel size. */
const qInk = (color, mark, size, opts = {}) =>
  `<span class="ink" style="color:${color}">${markSvg(mark, { size, ...opts })}</span>`;
/** A ground's tokens as custom properties, so one stylesheet serves both surfaces. */
const groundVars = (g) =>
  `--t-bg:${g.bg};--t-panel:${g.panel};--t-fg:${g.fg};--t-soft:${g.soft};--t-attn:${g.attention}`;
const qTile = (g, body, cls = "") =>
  `<div class="tile ${cls}" style="${groundVars(g)}"><div class="tile-hd"><b>${g.label}</b><span>${g.id === "desktop" ? "--kng-attention" : "statusNeedsYou"} ${g.attention}</span></div>${body}</div>`;
const still = (m) => (m.motion === "spin" ? {} : { resting: true });

// The task card, one mark and no sibling. Desktop chrome as recorded at
// taskCardMock above; the phone's from its TaskCard (a Row of the status icon at
// 16, a bodyStrong title and a mono caption id).
const qCard = (g, mark, title, id) =>
  `<div class="card card--${g.id}"><div class="card-hd">${qInk(toneOf(g, mark), mark, CARD_SIZE, still(mark))}<span class="card-title">${esc(title)}</span><span class="card-id">#${id}</span></div></div>`;

// Four cards a board might show at once: one per idle state, and one working.
// `approval` is filled per candidate; today every idle state is the envelope.
const CARD_SET = [
  { title: "Add the store screenshots", id: 452, today: IDLE, mark: () => ASKS, state: "has a question" },
  { title: "Run the database migration", id: 455, today: IDLE, mark: (a) => a, state: "needs your approval" },
  { title: "Split the waiting state", id: 453, today: IDLE, mark: () => IDLE, state: "turn finished" },
  { title: "Sync the branding package", id: 454, today: WORKING, mark: () => WORKING, state: "working" },
];
function qCardsSection() {
  const half = (g, label, pickMark) =>
    `<div class="half"><span class="lbl">${label}</span><div class="cards">${CARD_SET.map((c) => qCard(g, pickMark(c), c.title, c.id)).join("")}</div></div>`;
  const legend = `<p class="legend">${CARD_SET.map((c) => `#${c.id} ${c.state}`).join(" / ")}</p>`;
  return `<div class="pair">${[DESK, PHONE]
    .map((g) =>
      qTile(
        g,
        `<div class="halves">${half(g, "before", (c) => c.today)}${FOCUS.map((a) => half(g, a.selected ? "after" : `with ${a.id}`, (c) => c.mark(a.mark))).join("")}</div>${legend}`,
      ),
    )
    .join("")}</div>`;
}

// The approval candidates at 64, each in the trio it would join: the bubble,
// the candidate, the envelope.
function qApprovalSection() {
  const fig = (m, cap) => `<figure>${qInk(DESK.attention, m, 64)}<figcaption>${cap}</figcaption></figure>`;
  return `<div class="dirs">${APPROVALS.map(
    (a) => `<article class="dir">
      <div class="dir-specimen" style="${groundVars(DESK)}">${fig(ASKS, "question")}${fig(a.mark, "approval")}${fig(IDLE, "turn ended")}</div>
      <h3>${a.id}</h3>
      <p>${esc(a.note)}.</p>
      <p class="cost">To ship: ${esc(a.cost)}.</p>
    </article>`,
  ).join("")}</div>`;
}

// The desktop project sidebar, as the maintainer's own screenshot of it shows
// (2026-10-29), rebuilt from the desktop's code rather than from the image:
// ProjectListItem rows are py-2.5 px-3 (pl-7 inside a group), a 14px/500 name
// that truncates, then a right-aligned cluster of SidebarActivityCounts (mark
// 16, 4px, 11px semibold tabular digits, counts 8px apart) and the Command
// Terminal indicator; the active row is bg-surface-hover with a 2px accent left
// border and the full fg. GroupHeaders carry an uppercase name and a project
// count badge, and NO activity counts. Colours are the desktop's `ember` theme
// tokens (kangentic src/renderer/index.css), the theme in the screenshot.
//
// The screenshot is what corrected the earlier mock, which drew counts on the
// group header and set the marks on a generic ground. What it shows that the
// mock did not: the idle mark and the spinner rarely share a row; they share a
// COLUMN, stacked one above the other down the right edge. So the replica keeps
// the screenshot's rows, and adds one row (marked) where both appear at once.
const EMBER = {
  raised: "#2a2320",
  hover: "#38302a",
  edge: "#463e38",
  fg: "#e6e2de",
  muted: "#8e8c88",
  faint: "#6e6c68",
  accent: "#d49850",
  attention: DESK.attention,
  active: DESK.active,
  rest: DESK.rest,
};
const SB_GROUPS = [
  {
    name: "Kangentic",
    projects: [
      { name: "kangentic", idle: 1 },
      { name: "kangentic.com" },
      { name: "kangentic-mobile" },
      { name: "kangentic-relay" },
      { name: "kangentic-branding", active: true, working: 1 },
      { name: "Agent Testing" },
    ],
  },
  {
    name: "Troy Web",
    count: 11,
    projects: [
      { name: "Troy-Web" },
      { name: "AKWISE" },
      { name: "troy-web-operations-dashboard", idle: 1, working: 2, added: true },
      { name: "RBDMSWolf-Core" },
    ],
  },
];
const SB_CHEVRON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9 L12 15 L18 9"/></svg>`;
const sbCount = (color, mark, n, px) =>
  `<span class="sb-count" style="color:${color}">${markSvg(mark, { size: px, ...still(mark) })}<b style="height:${px}px">${n}</b></span>`;

/** One replica sidebar, its idle counts drawn with `idleMark`. */
function sidebarReplica(idleMark) {
  const e = EMBER;
  const row = (p) => {
    const counts =
      (p.idle ? sbCount(e.attention, idleMark, p.idle, 16) : "") + (p.working ? sbCount(e.active, WORKING, p.working, 16) : "");
    return `<div class="rp-row${p.active ? " rp-row--active" : ""}"><span class="rp-name">${p.name}</span>${
      counts ? `<span class="sb-cluster">${counts}</span>` : ""
    }${p.active ? `<span class="rp-more" aria-hidden="true">&middot;&middot;&middot;</span>` : ""}${p.added ? `<span class="rp-added" title="added to show both on one row">+</span>` : ""}</div>`;
  };
  const group = (gr) =>
    `<div class="rp-group">${SB_CHEVRON}<span class="rp-gname">${gr.name}</span><span class="rp-badge">${gr.count ?? gr.projects.length}</span></div>${gr.projects.map(row).join("")}`;
  return `<div class="rp" style="--rp-raised:${e.raised};--rp-hover:${e.hover};--rp-edge:${e.edge};--rp-fg:${e.fg};--rp-muted:${e.muted};--rp-faint:${e.faint};--rp-accent:${e.accent}">
    <div class="rp-head"><span>Projects</span><span class="rp-badge">17</span></div>
    ${SB_GROUPS.map(group).join("")}
  </div>`;
}

// One replica per candidate, today's envelope first, each with the same pair
// magnified underneath, still spinning.
function qSpinnerSection() {
  const rows = [{ id: "today: envelope", mark: IDLE }, ...AGGREGATES.map((a) => ({ id: a.id, mark: a.mark }))];
  return `<div class="rp-grid">${rows
    .map(
      (r) => `<figure class="rp-fig"><figcaption>${r.id}</figcaption>${sidebarReplica(r.mark)}
        <span class="spin-big">${sbCount(EMBER.attention, r.mark, 2, 40)}${sbCount(EMBER.active, WORKING, 1, 40)}</span></figure>`,
    )
    .join("")}</div>`;
}


// All four agent marks side by side at every indicator size, once per approval
// candidate, on both surfaces. No consumer puts all four in one row (the
// sidebar folds approvals into the bubble's count), so this is the strictest
// adjacency there is: three ambers, told apart by outline alone.
function qCountersSection() {
  const sizes = [16, 15, 14, 12];
  const row = (g, s, a) =>
    `<span class="ctrs">${[
      [ASKS, 1],
      [a, 1],
      [IDLE, 2],
      [WORKING, 3],
    ]
      .map(([m, n]) => `<span class="ctr" style="color:${toneOf(g, m)}">${markSvg(m, { size: s, ...still(m) })}<b>${n}</b></span>`)
      .join("")}</span>`;
  return `<div class="pair">${[DESK, PHONE]
    .map((g) =>
      qTile(
        g,
        `<div class="scroll"><table class="adj"><thead><tr><th></th>${sizes.map((s) => `<th>${s}px</th>`).join("")}</tr></thead><tbody>${FOCUS.map(
          (a) => `<tr><th>${a.id}</th>${sizes.map((s) => `<td>${row(g, s, a.mark)}</td>`).join("")}</tr>`,
        ).join("")}</tbody></table></div>`,
      ),
    )
    .join("")}</div>`;
}

// One slot flipping its mark in place, the way a task card does: an agent
// works, stops for you, and finishes. One row for the question, one per
// approval candidate.
function qSwapSection() {
  const rows = [{ id: "question", mark: ASKS }, ...FOCUS.map((a) => ({ id: a.id, mark: a.mark }))];
  const cell = (g, r) => {
    const seq = [WORKING, r.mark, IDLE];
    return `<div class="swap-cell">
      <span class="lbl">${r.id}</span>
      <span class="frames">${seq.map((m) => qInk(toneOf(g, m), m, 16, still(m))).join("")}</span>
      <span class="swap" aria-label="animated swap">${seq.map((m) => `<span>${qInk(toneOf(g, m), m, 16, still(m))}</span>`).join("")}</span>
      <span class="swap swap--big">${seq.map((m) => `<span>${qInk(toneOf(g, m), m, 40, still(m))}</span>`).join("")}</span>
    </div>`;
  };
  return `<div class="pair">${[DESK, PHONE].map((g) => qTile(g, `<div class="stack">${rows.map((r) => cell(g, r)).join("")}</div>`)).join("")}</div>`;
}

function qLadderSection() {
  const g = DESK;
  const sizes = [12, 14, 15, 16, 20, 24];
  return qTile(
    g,
    `<div class="scroll"><table class="ladder"><thead><tr><th></th>${sizes
      .map((s) => `<th>${s}px<span>${SIZE_SOURCE[s] ?? ""}</span></th>`)
      .join("")}</tr></thead><tbody>${ZOOM_ROWS.filter((r) => r.id !== "agent-working")
      .map((r) => `<tr><th>${r.id}</th>${sizes.map((s) => `<td>${qInk(g.attention, r.mark, s, { resting: true })}</td>`).join("")}</tr>`)
      .join("")}</tbody></table></div>`,
  );
}

const qPage = `<title>Agent question mark</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* Layout: one reading column of sections; each specimen is a tile painted in a
   consumer surface's real tokens, so tiles stay dark in either page theme. */
:root {
  --bg: #fdfbf7;
  --surface: #f6f1e8;
  --fg: #24201b;
  --soft: #6e6659;
  --rule: rgba(36, 32, 27, 0.16);
  --accent: #c0562f;
  --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif;
  --body: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
}
:root[data-theme="dark"] { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
body { background: var(--bg); color: var(--fg); font-family: var(--body); font-size: 15px; line-height: 1.55; }
.wrap { max-width: 1120px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 48px; }
header { display: grid; gap: 12px; max-width: 70ch; }
.eyebrow { font-family: var(--mono); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
h1 { font-family: var(--display); font-size: clamp(30px, 5vw, 44px); line-height: 1.05; margin: 0; text-wrap: balance; }
h2 { font-family: var(--display); font-size: 24px; margin: 0; text-wrap: balance; }
p { margin: 0; }
.lede { color: var(--soft); }
.lede b { color: var(--fg); }
section { display: grid; gap: 16px; }
section > p { max-width: 70ch; color: var(--soft); }
.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 16px; }
.pair--sb { grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.pair--sb3 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.rp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 20px; }
.rp-fig { margin: 0; display: grid; gap: 10px; align-content: start; min-width: 0; }
.rp-fig > figcaption { font-family: var(--mono); font-size: 12px; color: var(--soft); }
.rp { background: var(--rp-raised); color: var(--rp-muted); border-radius: 8px; overflow: hidden; font-size: 14px; max-width: 400px; }
.rp-head { display: flex; align-items: center; gap: 8px; padding: 12px 12px 8px; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--rp-faint); }
.rp-group { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-top: 1px solid var(--rp-edge); border-left: 2px solid transparent; background: color-mix(in srgb, var(--rp-hover) 20%, transparent); color: var(--rp-muted); }
.rp-gname { font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.rp-badge { font-size: 11px; padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, var(--rp-muted) 18%, transparent); color: var(--rp-muted); }
.rp-row { display: flex; align-items: center; gap: 8px; padding: 10px 12px 10px 28px; border-left: 2px solid transparent; }
.rp-row--active { background: var(--rp-hover); border-left-color: var(--rp-accent); color: var(--rp-fg); }
.rp-name { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rp-more { color: var(--rp-faint); letter-spacing: 1px; }
.rp-added { font-family: var(--mono); font-size: 10px; color: var(--rp-faint); }
.spin-row { display: grid; grid-template-columns: 120px minmax(0, 320px) auto; align-items: center; gap: 20px; }
@media (max-width: 760px) { .spin-row { grid-template-columns: minmax(0, 1fr); gap: 8px; } }
.sb--snip { padding-block: 0; overflow: hidden; }
.sb--snip .sb-group { border-top: 0; }
.spin-big { display: inline-flex; align-items: center; gap: 28px; justify-self: start; background: var(--t-panel); padding: 12px 18px; border-radius: 8px; }
.spin-big .sb-count { font-size: 30px; gap: 10px; }
.tile { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 16px; display: grid; gap: 14px; min-width: 0; }
.tile-hd { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.tile-hd b { color: var(--t-fg); font-weight: 500; }
.ink { display: inline-flex; flex: none; }
.ink svg { display: block; }
.halves { display: grid; gap: 14px; }
.half { display: grid; gap: 8px; }
.half + .half { padding-top: 14px; border-top: 1px solid color-mix(in srgb, var(--t-soft) 25%, transparent); }
.cards { display: grid; gap: 8px; }
.card { background: var(--t-panel); border: 1px solid color-mix(in srgb, var(--t-soft) 40%, transparent); border-radius: 6px; padding: 10px; min-width: 0; }
.card--mobile { border-radius: 10px; padding: 12px; border-color: #332b21; }
.card-hd { display: flex; align-items: center; gap: 6px; min-width: 0; }
.card--mobile .card-hd { gap: 8px; }
.card-title { font-size: 14px; font-weight: 500; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card--mobile .card-title { font-size: 15px; font-weight: 600; }
.card-id { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.lbl { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.legend { font-family: var(--mono); font-size: 11px; color: var(--t-soft); }
.sb-fig { margin: 0; display: grid; gap: 8px; align-content: start; min-width: 0; }
.sb-fig > figcaption { font-family: var(--mono); font-size: 12px; color: var(--soft); }
.sb-fig > .legend { color: var(--soft); }
.sb { background: var(--t-bg); color: var(--t-soft); border-radius: 8px; padding-block: 8px; width: 100%; max-width: 320px; font-size: 14px; }
.sb-head { padding: 4px 12px 8px; font-family: var(--mono); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
.sb-group { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-top: 1px solid color-mix(in srgb, var(--t-soft) 20%, transparent); background: color-mix(in srgb, var(--t-panel) 50%, transparent); color: var(--t-fg); }
.sb-gname { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sb-badge { font-size: 11px; padding: 0 6px; border-radius: 6px; background: color-mix(in srgb, var(--t-soft) 20%, transparent); }
.sb-row { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-left: 2px solid transparent; }
.sb-row--grouped { padding-left: 28px; }
.sb-row--active { background: var(--t-panel); border-left-color: var(--t-soft); color: var(--t-fg); }
.sb-name { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sb-cluster { display: flex; align-items: center; gap: 8px; flex: none; }
.sb-count { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; flex: none; }
.sb-count svg { display: block; flex: none; }
.sb-count b { display: inline-flex; align-items: center; justify-content: center; min-width: 1ch; font-weight: 600; }
.ctrs { display: inline-flex; align-items: center; gap: 8px; }
.ctr { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }
.ctr svg { display: block; }
.ctr b { font-weight: 600; }
.adj { border-collapse: collapse; }
.adj th, .adj td { padding: 8px 16px 8px 0; text-align: left; font-family: var(--mono); font-size: 12px; font-weight: 400; color: var(--t-soft); vertical-align: middle; }
.adj td { color: inherit; }
.scroll { overflow-x: auto; }
.ladder { border-collapse: collapse; }
.ladder th, .ladder td { padding: 8px 12px 8px 0; text-align: left; font-family: var(--mono); font-size: 12px; font-weight: 400; color: var(--t-soft); vertical-align: middle; }
.ladder td { min-width: 44px; }
.ladder th span { display: block; font-size: 10px; opacity: 0.8; }
.swap-cell { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; }
.frames { display: inline-flex; gap: 10px; }
.swap { position: relative; display: inline-flex; }
.swap > span { position: absolute; inset: 0; opacity: 0; animation: q-swap 4.2s steps(1, end) infinite; }
.swap > span:first-child { position: relative; }
.swap > span:nth-child(2) { animation-delay: -2.8s; }
.swap > span:nth-child(3) { animation-delay: -1.4s; }
@keyframes q-swap { 0% { opacity: 1; } 33.333% { opacity: 0; } 100% { opacity: 0; } }
.dirs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; }
.dir { display: grid; gap: 8px; align-content: start; }
.dir h3 { font-family: var(--mono); font-size: 14px; font-weight: 500; margin: 0; }
.dir p { font-size: 14px; color: var(--soft); }
.dir .cost { font-family: var(--mono); font-size: 12px; color: var(--fg); }
.dir-specimen { background: var(--t-panel); border-radius: 8px; padding: 18px 12px; display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
.dir-specimen figure { margin: 0; display: grid; justify-items: center; gap: 6px; }
.dir-specimen figcaption { font-family: var(--mono); font-size: 11px; color: var(--t-soft); }
.stack { display: grid; gap: 14px; }
.swap-cell .lbl { min-width: 72px; }
.fit-spec { background: var(--t-panel); border-radius: 8px; padding: 16px; display: flex; justify-content: center; }
.fit-big { display: inline-flex; gap: 24px; }
.zoom { display: grid; gap: 16px; }
.zoom img { display: block; max-width: 100%; height: auto; border-radius: 8px; }
.zoom figure { margin: 0; overflow-x: auto; }
footer { font-family: var(--mono); font-size: 12px; color: var(--soft); }
@media (prefers-reduced-motion: reduce) {
  .swap > span { animation: none; }
  .swap > span:first-child { opacity: 1; }
}
${motionCss()}
</style>
<div class="wrap">
  <header>
    <span class="eyebrow">activity marks / GitHub #452</span>
    <h1>Agent question mark</h1>
    <p class="lede">An idle agent is in one of three states, and today all three show the same amber envelope: it <b>has a question</b>, it <b>needs your approval</b> (a tool approval or a plan), or its <b>turn ended</b>. After five rounds each has its own mark. The <b>speech bubble</b> takes the question, a <b>crested shield</b> takes the approval, and the <b>envelope</b> keeps the finished turn it already shows.</p>
    <p class="lede">All three are amber and static, and the outline alone tells them apart at 12px. The shield follows lucide's shield proportions (crested top, straight sides, pointed base), redrawn in this set's own arcs. It is 18 wide like every indicator and 20 tall, overshooting the slot by a unit at the peak and the point, as a typeface does for a pointed letter.</p>
    <p class="lede">Those three are for surfaces that show one agent. The surfaces that <b>count</b> agents, the desktop sidebar and the Agent Monitor, have room for one idle count, and they keep drawing it with the <b>envelope</b>, covering all three kinds, as they do today. Mail means "there is something for you", which is what that count says. A bell, an inbox tray, the closed ring and an amber dot were drawn for that job and set aside.</p>
  </header>

  <section>
    <h2>The trio</h2>
    <p>The three idle marks at 64px in the desktop amber: question, approval, turn ended. Every candidate that lost is recorded in the lib with its reason.</p>
    ${qApprovalSection()}
  </section>

  <section>
    <h2>Task cards, before and after</h2>
    <p>Four cards a board might show at once, at the card's real 16px. Before, #452, #455 and #453 all show the same envelope, though only #453 has nothing pending.</p>
    ${qCardsSection()}
  </section>

  <section>
    <h2>All four side by side</h2>
    <p>Question, approval, turn ended and working at every size the indicators render, on both surfaces. No consumer puts all four in one row, so this is the strictest test: three ambers, told apart by outline alone.</p>
    ${qCountersSection()}
  </section>

  <section>
    <h2>Swapping in place</h2>
    <p>A card flips its mark in the same spot: working, then stopped for you, then finished. One row for a question and one for an approval. The frames are static; the next two cells cycle at 16 and 40.</p>
    ${qSwapSection()}
  </section>

  <section>
    <h2>The sidebar count, beside the spinner</h2>
    <p>The desktop sidebar from the maintainer's screenshot, rebuilt from the desktop's code in its ember theme. The idle count keeps the envelope, so this is the sidebar as it is today, and it is unchanged by this release. The envelope and the spinner mostly share a <b>column</b> down the right edge. One added row, troy-web-operations-dashboard (marked +), puts both on one row. Under the sidebar is the pair at 40px, spinning as in the app.</p>
    ${qSpinnerSection()}
  </section>

  <section>
    <h2>Size ladder</h2>
    <p>Each drawing alone at every size the desktop renders, from the 12px tooltip to the natural 24.</p>
    ${qLadderSection()}
  </section>

  <section>
    <h2>Pixel truth</h2>
    <p>Rendered at 12 to 16px and upscaled eight times, nearest neighbour. These come from librsvg, so the true-size bands above are the authority on how Chromium paints them.</p>
    <div class="zoom">${qZooms
      .map(({ g, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${g.label} pixel-truth zoom of the idle marks and approval candidates"></figure>`)
      .join("")}</div>
  </section>

  <footer>Generated by scripts/gen-activity.mjs from scripts/lib/activity.mjs. Every candidate from rounds 1 to 4 is recorded there with its reason (QUESTION_CANDIDATES, TURN_CANDIDATES, APPROVAL_CANDIDATES). This page keeps the shield as those rounds chose it. Round 8 later added a band through it; see stopped.html.</footer>
</div>
`;
await writeFile(join(OUT, "question.html"), qPage);
console.log(`Wrote the question round (${APPROVALS.length} approval candidates) -> exploration/activity/question.html + _question-zoom-*.png`);

// ---------------------------------------------------------------------------
// THE STOPPED ROUND, 2026-11-04 (Kangentic #994). Review artifacts only.
//
// The maintainer asked for this as one lineup: every glyph a card can show, with
// the candidates standing in it, so the pick is made against a card's real
// neighbours and not against the three ambers alone. The inventory was read off
// the consumers rather than recalled:
//   kangentic  src/renderer/components/board/task-card-view.tsx,
//              AutomationsDisabledStrip.tsx, ActivityReasonTooltip.tsx
//   mobile     src/components/board/TaskCard.tsx, CardStatusFooter.tsx, CardStrip.tsx
//
// stopped.html is self-contained for the same reason question.html is: it is
// published exactly as written. It is the first page in this file with a light
// desktop ground, which the round's brief requires and question.html never drew.
// ---------------------------------------------------------------------------

const APPROVES = shipped("agent-approval");
const STOP_BUTTON = shipped("control-stop-idle");
const PAUSE_BUTTON = shipped("control-pause-idle");
const sMark = (c) => ({
  id: "agent-stopped",
  role: "stopped, needs you",
  silhouette: c.id,
  state: "waiting",
  tone: "attention",
  ...stopped(c.id),
  motion: null,
  rest: REST_STATIC,
});
const FLAG = shipped("agent-stopped");
// The selected candidate renders as the SHIPPED mark rather than a rebuild of it,
// so the page shows exactly what assets/ holds.
const S_OFFERED = STOPPED_CANDIDATES.filter((c) => !c.retired).map((c) => ({ ...c, mark: c.selected ? FLAG : sMark(c) }));
const S_DROPPED = STOPPED_CANDIDATES.filter((c) => c.retired).map((c) => ({ ...c, mark: sMark(c) }));
// Round 8, the shield, as a before and an after.
const SH_AFTER = APPROVAL_CANDIDATES.find((c) => c.round === 8 && c.selected);
const SH_ROWS = [
  { id: "before", idea: "empty", note: "the crested shield as 2.12.0 ships it", mark: ROUND5_SHIELD, group: "shipped" },
  { id: "after", idea: SH_AFTER.idea, note: SH_AFTER.note, mark: APPROVES, group: "offered" },
];
const SH_DROPPED = APPROVAL_CANDIDATES.filter((c) => c.round === 8 && c.retired).map((c) => ({ ...c, mark: aMark(c) }));

// In the GROUNDS shape, so toneOf and qZoom take them as they are, plus the two
// tokens a card adds. Read off kangentic's src/renderer/index.css: --kng-attention
// and --kng-active are declared once and no theme overrides them, so the light
// card really does paint #e3b341 on #fafaf9. That is the weakest amber any surface
// draws, and it is why a light ground has to be looked at rather than assumed.
const S_DARK = { ...DESK, label: "Desktop, dark", note: "ember theme", bg: "#1f1a17", panel: EMBER.raised, fg: EMBER.fg, soft: EMBER.muted, faint: EMBER.faint, edge: EMBER.edge };
const S_LIGHT = {
  id: "desktop-light",
  label: "Desktop, light",
  note: "light theme, the same amber",
  bg: "#f5f5f4",
  panel: "#fafaf9",
  fg: "#1c1917",
  soft: "#57534e",
  faint: "#78716c",
  edge: "#d6d3d1",
  attention: DESK.attention,
  active: DESK.active,
  rest: "#78716c",
};
const S_PHONE = { ...PHONE, label: "Phone", note: "dark only", faint: PHONE.soft, edge: "#332b21" };
const S_WEB = { ...GROUNDS[2], label: "kangentic.com", note: "cream, its own amber", faint: GROUNDS[2].soft, edge: "#d9d2c5" };

const sTokens = (s) =>
  `--t-bg:${s.bg};--t-panel:${s.panel};--t-fg:${s.fg};--t-soft:${s.soft};--t-faint:${s.faint};--t-edge:${s.edge}`;
const sTile = (s, body) =>
  `<div class="tile" style="${sTokens(s)}"><div class="tile-hd"><b>${s.label}</b><span>${s.note}</span></div>${body}</div>`;
const sInk = (s, m, size, opts = {}) => qInk(opts.color ?? toneOf(s, m), m, size, still(m));

// Each glyph with the tone and size the consumer gives it. Only the ones the
// phone also draws carry `phone`.
const CARD_GLYPHS = {
  ban: { glyph: "ban", tone: "soft", name: "Ban", says: "Automations paused", phone: true },
  paused: { glyph: "circle-pause", tone: "faint", name: "CirclePause", says: "Paused", phone: true },
  queued: { glyph: "clock", tone: "faint", name: "Clock", says: "Queued" },
  blocked: { glyph: "loader-circle", tone: "faint", name: "Loader2, held still", says: "Blocked by #413, in a workflow", phone: true },
  starting: { glyph: "loader-circle", tone: "faint", spin: true, name: "Loader2, spinning", says: "Starting or resuming the agent", phone: true },
  browser: { glyph: "globe", tone: "active", name: "Globe", says: "Browser running" },
  attachments: { glyph: "paperclip", tone: "faint", name: "Paperclip", says: "Attachment count" },
  tool: { glyph: "wrench", color: "#60a5fa", name: "Wrench", says: "Running a tool" },
  subagent: { glyph: "users", color: "#c084fc", name: "Users", says: "Running a subagent" },
  shell: { glyph: "terminal", tone: "active", name: "Terminal", says: "A background shell" },
};
const gInk = (s, g, size = 12) =>
  `<span class="ink${g.spin ? " s-spin" : ""}" style="color:${g.color ?? s[g.tone]}">${neighbourSvg(g.glyph, { size })}</span>`;

// ---- Every glyph a card can show ------------------------------------------

const INVENTORY = [
  {
    slot: "The status slot",
    detail: "Title row, 16px, desktop and phone. One mark at a time. This is the slot agent-stopped joins, and on a stopped card it takes over from the envelope.",
    rows: [
      { mark: WORKING, name: "agent-working", says: "Working" },
      { mark: IDLE, name: "agent-idle", says: "Turn finished" },
      { mark: ASKS, name: "agent-question", says: "Has a question" },
      { mark: APPROVES, name: "agent-approval", says: "Needs your approval" },
      { offered: true, name: "agent-stopped", says: "Stopped, needs you" },
    ],
  },
  {
    slot: "The tooltip on that mark",
    detail: "12px, desktop. It leads with the status mark again at 12, or with one of these while the agent works. #994 puts the stop reason here.",
    rows: [CARD_GLYPHS.tool, CARD_GLYPHS.subagent, CARD_GLYPHS.shell],
  },
  {
    slot: "The top strip",
    detail: "12px, muted, desktop and phone. Says that something outside the column holds this card.",
    rows: [CARD_GLYPHS.ban],
  },
  { slot: "After the title", detail: "12px, desktop.", rows: [CARD_GLYPHS.browser] },
  {
    slot: "The footer",
    detail: "12px, in a quiet tone. Paused and the held-still spinner are the closest things on a card to stopped, and they stay grey where the new mark is amber.",
    rows: [CARD_GLYPHS.paused, CARD_GLYPHS.queued, CARD_GLYPHS.blocked, CARD_GLYPHS.starting, CARD_GLYPHS.attachments],
  },
  {
    slot: "Never on a card",
    detail: "The controls a person presses, at 20px. They are here because the brief names them as the collision to avoid.",
    rows: [
      { mark: STOP_BUTTON, size: CONTROL_RENDER_PX, name: "control-stop-idle", says: "Stop button, Command Terminal header" },
      { mark: PAUSE_BUTTON, size: CONTROL_RENDER_PX, name: "control-pause-idle", says: "Pause button, task detail header" },
    ],
  },
];

function sInventory() {
  const paint = (s, r) => {
    if (r.offered) return `<span class="trio">${S_OFFERED.map((c) => sInk(s, c.mark, 16)).join("")}</span>`;
    return r.mark ? sInk(s, r.mark, r.size ?? 16) : gInk(s, r);
  };
  const row = (r) => `<tr class="${r.offered ? "inv-new" : ""}">
      <td class="inv-g" style="background:${S_DARK.panel}">${paint(S_DARK, r)}</td>
      <td class="inv-g" style="background:${S_LIGHT.panel}">${paint(S_LIGHT, r)}</td>
      <td class="inv-n">${r.name}</td>
      <td>${esc(r.says)}</td>
    </tr>`;
  return `<div class="scroll"><table class="inv"><tbody>${INVENTORY.map(
    (g) => `<tr class="inv-slot"><th colspan="4"><b>${g.slot}</b><span>${esc(g.detail)}</span></th></tr>${g.rows.map(row).join("")}`,
  ).join("")}</tbody></table></div>`;
}

// ---- The lineup: one row per candidate, every neighbour in order -----------

const LINEUP = [
  { head: "working", mark: WORKING },
  { head: "turn finished", mark: IDLE },
  { head: "question", mark: ASKS },
  { head: "approval", mark: APPROVES },
  { head: "stopped", slot: true },
  { head: "automations paused", g: CARD_GLYPHS.ban, rule: true },
  { head: "paused", g: CARD_GLYPHS.paused },
  { head: "queued", g: CARD_GLYPHS.queued },
  { head: "blocked", g: CARD_GLYPHS.blocked },
  { head: "starting", g: CARD_GLYPHS.starting },
  { head: "browser", g: CARD_GLYPHS.browser },
  { head: "stop button", mark: STOP_BUTTON, size: CONTROL_RENDER_PX, rule: true, phone: true },
];

function sLineup(s) {
  const phone = s.id === "mobile";
  const cols = LINEUP.filter((c) => !phone || c.mark || c.slot || c.g?.phone);
  const head = cols.map((c) => `<th class="${c.rule ? "ln-rule" : ""}${c.slot ? " ln-slot" : ""}">${c.head}</th>`).join("");
  const rows = [{ id: "before", mark: null }, ...S_OFFERED]
    .map((r) => {
      const cells = cols
        .map((c) => {
          const body = c.slot ? (r.mark ? sInk(s, r.mark, 16) : `<span class="ln-empty">envelope</span>`) : c.mark ? sInk(s, c.mark, c.size ?? 16) : gInk(s, c.g);
          return `<td class="${c.rule ? "ln-rule" : ""}${c.slot ? " ln-slot" : ""}">${body}</td>`;
        })
        .join("");
      return `<tr><th>${r.id}</th>${cells}</tr>`;
    })
    .join("");
  return sTile(s, `<div class="scroll"><table class="ln"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`);
}

// ---- The three candidates ---------------------------------------------------

// The four ambers at 64 on one ground, in the order a card meets them.
const ambersAt64 = (s, shield, stop) => {
  const fig = (m, cap) => `<figure>${qInk(s.attention, m, 64)}<figcaption>${cap}</figcaption></figure>`;
  return `<div class="dir-specimen" style="${sTokens(s)}">${fig(IDLE, "turn finished")}${fig(ASKS, "question")}${fig(shield, "approval")}${fig(stop, "stopped")}</div>`;
};

function sDirections() {
  return `<div class="dirs">${S_OFFERED.map(
    (c) => `<article class="dir">
      <h3>${c.id}</h3>
      <p class="dir-idea">${esc(c.idea)}</p>
      ${ambersAt64(S_DARK, APPROVES, c.mark)}
      ${ambersAt64(S_LIGHT, APPROVES, c.mark)}
      <p>${esc(c.note)}.</p>
      <p><b>Accepted cost:</b> ${esc(c.risk)}.</p>
    </article>`,
  ).join("")}</div>`;
}

function shDirections() {
  return `<div class="dirs">${SH_ROWS.map(
    (r) => `<article class="dir">
      <h3>${r.id}</h3>
      <p class="dir-idea">${esc(r.idea)}</p>
      ${ambersAt64(S_DARK, r.mark, FLAG)}
      ${ambersAt64(S_LIGHT, r.mark, FLAG)}
      <p>${esc(r.note)}.</p>
      ${r.cost ? `<p class="cost">To ship: ${esc(r.cost)}.</p>` : ""}
    </article>`,
  ).join("")}</div>`;
}

// ---- 12 and 16 beside the ambers -----------------------------------------------

const S_SIZE_ROWS = S_OFFERED.map((c) => ({ id: c.id, set: [IDLE, ASKS, APPROVES, c.mark] }));
const SH_SIZE_ROWS = SH_ROWS.map((r) => ({ id: r.id, set: [IDLE, ASKS, r.mark, FLAG] }));

function sSizes(s, list) {
  const set = (r, size, color) =>
    `<span class="four">${r.set.map((m) => qInk(color, m, size, { resting: true })).join("")}</span>`;
  const rows = list.map(
    (c) => `<tr><th>${c.id}</th><td>${set(c, 16, s.attention)}</td><td>${set(c, 12, s.attention)}</td><td>${set(c, 16, s.fg)}</td><td>${set(c, 12, s.fg)}</td></tr>`,
  ).join("");
  return sTile(
    s,
    `<div class="scroll"><table class="sz"><thead><tr><th></th><th>16px</th><th>12px</th><th>16px, one neutral colour</th><th>12px, one neutral colour</th></tr></thead><tbody>${rows}</tbody></table></div>`,
  );
}

// ---- On a real card ------------------------------------------------------------

// The chrome is read off TaskCard and its footers: `flex items-center gap-1.5`
// title row, a 29px strip bled to the card edge, and a 12px footer. Titles carry
// the real #993, #984 and #985 story from Kangentic #994. The strip on the third
// card is added: those cards did not have automations paused, and it is there to
// put Ban and the new mark together, because a stopped card can carry both.
const stopCards = (stopMark) => [
  { title: "Add the Goose adapter", id: 993, desc: "Turn finished. A column automation moves this card next.", mark: IDLE, foot: "model" },
  { title: "Add the Aider adapter", id: 984, desc: "The review row spent its run limit, so nothing moves this card.", mark: stopMark, foot: "model", tip: true },
  { title: "Add the Cursor adapter", id: 985, desc: "Stopped, and its automations are paused as well.", mark: stopMark, foot: "model", strip: true },
  { title: "Sync the branding package", id: 454, desc: "Regenerating the activity set.", mark: WORKING, foot: "model" },
  { title: "Run the database migration", id: 455, desc: "Suspended with the rest of the queue.", mark: null, foot: "paused" },
];

function stopCard(s, c) {
  const strip = c.strip ? `<div class="c-strip">${gInk(s, CARD_GLYPHS.ban)}<span>Automations paused</span></div>` : "";
  const mark = c.mark ? sInk(s, c.mark, CARD_SIZE) : "";
  const foot =
    c.foot === "paused"
      ? `<div class="c-foot">${gInk(s, CARD_GLYPHS.paused)}<span>Paused</span></div>`
      : `<div class="c-foot c-foot--usage"><span>Opus 5.5</span><span>42%</span><i></i></div>`;
  const tip = c.tip
    ? `<div class="c-tip">${sInk(s, c.mark, TOOLTIP_SIZE)}<span>Stopped. Back for revisions already ran 3 times, its limit.</span></div>`
    : "";
  return `<div class="c-wrap"><div class="c${s.id === "mobile" ? " c--phone" : ""}">${strip}<div class="c-hd">${mark}<span class="c-title">${esc(c.title)}</span><span class="c-id">#${c.id}</span></div><p class="c-desc">${esc(c.desc)}</p>${foot}</div>${tip}</div>`;
}

const cardColumns = (s, cols, cards) =>
  sTile(
    s,
    `<div class="scroll"><div class="cols" style="--cols:${cols.length}">${cols
      .map((col) => `<div class="col"><span class="lbl">${col.id}</span>${cards(col.mark).map((c) => stopCard(s, c)).join("")}</div>`)
      .join("")}</div></div>`,
  );

function sCards(s) {
  return cardColumns(s, [{ id: "before", mark: IDLE }, ...S_OFFERED.map((c) => ({ id: `after: ${c.id}`, mark: c.mark }))], stopCards);
}

// The four kinds of amber card on one board, so the shield is judged against the
// three it has to differ from. The bubble is the card the maintainer named.
const shieldCards = (shield) => [
  { title: "Add the store screenshots", id: 452, desc: "Asks which device frames to use.", mark: ASKS, foot: "model" },
  { title: "Run the database migration", id: 455, desc: "Waiting for you to approve the migration.", mark: shield, foot: "model" },
  { title: "Add the Aider adapter", id: 984, desc: "The review row spent its run limit.", mark: FLAG, foot: "model" },
  { title: "Add the Goose adapter", id: 993, desc: "Turn finished.", mark: IDLE, foot: "model" },
];
const shCards = (s) => cardColumns(s, SH_ROWS.map((r) => ({ id: r.id, mark: r.mark })), shieldCards);

// ---- Beside the stop button ----------------------------------------------------

function sButtons(s) {
  const trio = (c, size) => `<span class="four">${[c.mark, STOP_BUTTON, PAUSE_BUTTON].map((m) => sInk(s, m, size)).join("")}</span>`;
  const rows = S_OFFERED.map((c) => `<tr><th>${c.id}</th>${[16, CONTROL_RENDER_PX, 40].map((p) => `<td>${trio(c, p)}</td>`).join("")}</tr>`).join("");
  return sTile(s, `<div class="scroll"><table class="sz"><thead><tr><th></th><th>16px</th><th>20px, the buttons' real size</th><th>40px</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

// ---- Swapping in place -----------------------------------------------------------

function sSwap(s) {
  const cell = (c) => {
    const seq = [WORKING, IDLE, c.mark];
    return `<div class="swap-cell">
      <span class="lbl">${c.id}</span>
      <span class="frames">${seq.map((m) => sInk(s, m, 16)).join("")}</span>
      <span class="swap" aria-label="animated swap">${seq.map((m) => `<span>${sInk(s, m, 16)}</span>`).join("")}</span>
      <span class="swap swap--big">${seq.map((m) => `<span>${sInk(s, m, 40)}</span>`).join("")}</span>
    </div>`;
  };
  return sTile(s, `<div class="stack">${S_OFFERED.map(cell).join("")}</div>`);
}

// ---- How far apart ----------------------------------------------------------------

// How far apart two glyphs render at true size: the sum of |a - b| over the sum of
// max(a, b) on the alpha channel. 0 is the same drawing and 1 shares no ink. It
// lives here rather than in the lib because it needs sharp, and the lib is
// imported by the deliberately dependency-free gate.
//
// It measures SHAPE and nothing else. Tone and motion separate the ring from an
// amber mark on a real card, so a small number there is a real risk with motion
// off or a neutral tone, not a defect in every view.
const alphaOf = async (svg) => {
  const { data } = await sharp(Buffer.from(svg.replace(/currentColor/g, "#000"))).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return data;
};
const inkDistance = (a, b) => {
  let diff = 0;
  let union = 0;
  for (let i = 0; i < a.length; i++) {
    diff += Math.abs(a[i] - b[i]);
    union += Math.max(a[i], b[i]);
  }
  return n2(diff / union);
};
const RING_SHAPE = { id: "ring", rest: REST_STATIC, ...solidRing() };
const distanceTable = async (size) => {
  const plain = (m) => markSvg(m, { size, resting: true });
  const against = [
    { id: "envelope", svg: plain(IDLE) },
    { id: "bubble", svg: plain(ASKS) },
    { id: "shield", svg: plain(APPROVES) },
    { id: "ring", svg: plain(RING_SHAPE) },
    { id: "Ban", svg: neighbourSvg("ban", { size }) },
    { id: "CirclePause", svg: neighbourSvg("circle-pause", { size }) },
    { id: "stop button", svg: plain(STOP_BUTTON) },
  ];
  const nb = await Promise.all(against.map(async (a) => ({ ...a, px: await alphaOf(a.svg) })));
  const subjects = [
    ...["envelope", "bubble", "shield"].map((id) => ({ id, group: "shipped", self: id, px: nb.find((x) => x.id === id).px })),
    ...S_OFFERED.map((c) => ({ id: c.id, group: "offered", mark: c.mark })),
    ...S_DROPPED.map((c) => ({ id: c.id, group: "dropped", mark: c.mark })),
  ];
  const rows = [];
  for (const r of subjects) {
    const px = r.px ?? (await alphaOf(plain(r.mark)));
    const cells = nb.map((x) => (x.id === r.self ? null : inkDistance(px, x.px)));
    const nearest = Math.min(...cells.filter((v) => v !== null));
    rows.push({ ...r, cells, nearest });
  }
  return { size, against, rows };
};
const S_DIST = [await distanceTable(12), await distanceTable(16)];
// Round 8: each shield against the three ambers it sits among, and the ring.
const shieldDistance = async (size) => {
  const plain = (m) => markSvg(m, { size, resting: true });
  const against = [
    { id: "bubble", svg: plain(ASKS) },
    { id: "envelope", svg: plain(IDLE) },
    { id: "flag", svg: plain(FLAG) },
    { id: "ring", svg: plain(RING_SHAPE) },
  ];
  const nb = await Promise.all(against.map((a) => alphaOf(a.svg)));
  const rows = [];
  for (const r of SH_ROWS) {
    const px = await alphaOf(plain(r.mark));
    const cells = nb.map((x) => inkDistance(px, x));
    rows.push({ id: r.id, group: r.group, cells, nearest: Math.min(...cells) });
  }
  return { size, against, rows };
};
const SH_DIST = [await shieldDistance(12), await shieldDistance(16)];
const shippedFloor = (t) => Math.min(...t.rows.filter((r) => r.group === "shipped").flatMap((r) => r.cells.slice(0, 3).filter((v) => v !== null)));

function sDistance(t) {
  const floor = shippedFloor(t);
  const head = t.against.map((a) => `<th>${a.id}</th>`).join("");
  const rows = t.rows
    .map((r) => {
      const cells = r.cells
        .map((v) => (v === null ? `<td class="d-self"></td>` : `<td class="${v === r.nearest ? "d-near" : ""}${v < floor ? " d-low" : ""}">${v.toFixed(2)}</td>`))
        .join("");
      return `<tr class="d-${r.group}"><th>${r.id}<span>${r.group === "offered" ? "selected" : r.group}</span></th>${cells}<td class="d-min">${r.nearest.toFixed(2)}</td></tr>`;
    })
    .join("");
  return `<figure class="d-fig"><figcaption>${t.size}px. The closest pair of shipped ambers is ${floor.toFixed(2)}.</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th>${head}<th>nearest</th></tr></thead><tbody>${rows}</tbody></table></div></figure>`;
}

// ---- Pixel truth ---------------------------------------------------------------------

const S_ZOOM_ROWS = [
  { id: "agent-idle", mark: IDLE },
  { id: "agent-question", mark: ASKS },
  { id: "agent-approval", mark: APPROVES },
  ...S_OFFERED.map((c) => ({ id: c.id, mark: c.mark })),
  { id: "dropped: octagon", mark: S_DROPPED.find((c) => c.id === "octagon").mark },
  { id: "agent-working", mark: WORKING },
];
const sZooms = [];
for (const g of [S_DARK, S_LIGHT, S_PHONE]) sZooms.push({ g, png: await qZoom(g, S_ZOOM_ROWS, "stopped") });
const SH_ZOOM_ROWS = [
  { id: "agent-question", mark: ASKS },
  ...SH_ROWS.map((r) => ({ id: r.id, mark: r.mark })),
  { id: "agent-idle", mark: IDLE },
  { id: "agent-stopped", mark: FLAG },
];
const shZooms = [];
for (const g of [S_DARK, S_LIGHT]) shZooms.push({ g, png: await qZoom(g, SH_ZOOM_ROWS, "shield") });

// ---- Drawn and dropped ----------------------------------------------------------------

// The dated record reads well in the lib and repeats itself on a page that already
// says when, so the date and the shared opening come off here.
const dropReason = (c) => {
  const text = c.retired.replace(/^2026-11-04: (dropped before review\. )?/, "");
  return `${text[0].toUpperCase()}${text.slice(1)}`;
};

function sDropped(list) {
  const s = S_DARK;
  return `<div class="dropped">${list.map(
    (c) => `<article class="drop" style="${sTokens(s)}">
      <div class="drop-spec">${qInk(s.attention, c.mark, 48, { resting: true })}${qInk(s.attention, c.mark, 16, { resting: true })}${qInk(s.attention, c.mark, 12, { resting: true })}</div>
      <div class="drop-txt"><h3>${c.id}</h3><p>${esc(dropReason(c))}.</p></div>
    </article>`,
  ).join("")}</div>`;
}

const sPage = `<title>Agent stopped mark</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* Layout: one reading column of sections; each specimen is a tile painted in a
   consumer surface's real tokens, so tiles keep their ground in either page theme. */
:root {
  --bg: #fdfbf7;
  --surface: #f6f1e8;
  --fg: #24201b;
  --soft: #6e6659;
  --rule: rgba(36, 32, 27, 0.16);
  --accent: #c0562f;
  --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif;
  --body: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
}
:root[data-theme="dark"] { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
body { background: var(--bg); color: var(--fg); font-family: var(--body); font-size: 15px; line-height: 1.55; }
.wrap { max-width: 1120px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 48px; }
.wrap > * { min-width: 0; }
header { display: grid; gap: 12px; max-width: 70ch; }
.eyebrow { font-family: var(--mono); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
h1 { font-family: var(--display); font-size: clamp(30px, 5vw, 44px); line-height: 1.05; margin: 0; text-wrap: balance; }
h2 { font-family: var(--display); font-size: 24px; margin: 0; text-wrap: balance; }
h3 { font-family: var(--mono); font-size: 14px; font-weight: 500; margin: 0; }
p { margin: 0; }
.lede { color: var(--soft); }
.lede b { color: var(--fg); }
section { display: grid; gap: 16px; min-width: 0; }
section > p { max-width: 70ch; color: var(--soft); }
section > p b { color: var(--fg); }
.scroll { overflow-x: auto; }
.ink { display: inline-flex; flex: none; }
.ink svg { display: block; }
.s-spin svg { animation: s-spin 1s linear infinite; }
@keyframes s-spin { to { transform: rotate(360deg); } }
.tile { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 16px; display: grid; gap: 14px; min-width: 0; }
.tile-hd { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.tile-hd b { color: var(--t-fg); font-weight: 500; }
.lbl { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.stackt { display: grid; gap: 16px; }

/* the inventory */
.inv { border-collapse: collapse; width: 100%; font-size: 14px; }
.inv td { padding: 8px 12px; border-top: 1px solid var(--rule); vertical-align: middle; }
.inv-g { width: 112px; text-align: center; }
.inv-g .ink { vertical-align: middle; }
.inv-n { font-family: var(--mono); font-size: 12px; color: var(--soft); white-space: nowrap; }
.inv-slot th { text-align: left; font-weight: 400; padding: 20px 0 8px; }
.inv-slot b { display: block; font-family: var(--display); font-size: 17px; }
.inv-slot span { color: var(--soft); font-size: 14px; }
.inv-new td:not(.inv-g) { background: color-mix(in srgb, var(--accent) 12%, transparent); }
.trio { display: inline-flex; gap: 10px; align-items: center; }

/* the lineup */
.ln { border-collapse: collapse; font-family: var(--mono); font-size: 11px; color: var(--t-soft); }
.ln th, .ln td { padding: 8px 10px; text-align: center; vertical-align: middle; font-weight: 400; }
.ln thead th { vertical-align: bottom; line-height: 1.25; min-width: 58px; }
.ln tbody th { text-align: left; color: var(--t-fg); white-space: nowrap; padding-left: 0; }
.ln-rule { border-left: 1px solid var(--t-edge); }
.ln-slot { background: color-mix(in srgb, var(--t-soft) 16%, transparent); color: var(--t-fg); }
.ln-empty { font-size: 10px; opacity: 0.75; }

/* the candidates */
.dirs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 24px; }
.dir { display: grid; gap: 8px; align-content: start; min-width: 0; }
.dir h3 { font-size: 16px; }
.dir p { font-size: 14px; color: var(--soft); }
.dir p b { color: var(--fg); font-weight: 600; }
.dir-idea { font-family: var(--display); font-size: 18px !important; color: var(--fg) !important; }
.dir .cost { font-family: var(--mono); font-size: 12px; color: var(--fg); }
.dir-specimen { background: var(--t-panel); border-radius: 8px; padding: 12px 8px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.dir-specimen figure { margin: 0; display: grid; justify-items: center; gap: 4px; min-width: 0; }
.dir-specimen svg { width: 100%; max-width: 64px; height: auto; }
.dir-specimen .ink { width: 100%; max-width: 64px; }
.dir-specimen figcaption { font-family: var(--mono); font-size: 10px; color: var(--t-soft); text-align: center; }

/* sizes */
.sz { border-collapse: collapse; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.sz th, .sz td { padding: 8px 20px 8px 0; text-align: left; font-weight: 400; vertical-align: middle; white-space: nowrap; }
.sz tbody th { color: var(--t-fg); }
.four { display: inline-flex; align-items: center; gap: 10px; }

/* the card */
.cols { display: grid; grid-template-columns: repeat(var(--cols), minmax(232px, 1fr)); gap: 14px; }
.col { display: grid; gap: 8px; align-content: start; min-width: 0; }
.c-wrap { display: grid; gap: 4px; min-width: 0; }
.c { background: var(--t-panel); border: 1px solid var(--t-edge); border-radius: 6px; padding: 10px; min-width: 0; overflow: hidden; }
.c--phone { border-radius: 10px; padding: 12px; }
.c-strip { display: flex; align-items: center; gap: 5px; height: 29px; margin: -10px -10px 8px; padding: 0 10px; border-bottom: 1px solid var(--t-edge); background: color-mix(in srgb, var(--t-bg) 30%, transparent); font-size: 12px; color: var(--t-soft); }
.c--phone .c-strip { margin: -12px -12px 8px; padding: 0 12px; }
.c-hd { display: flex; align-items: center; gap: 6px; min-width: 0; }
.c--phone .c-hd { gap: 8px; }
.c-title { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c--phone .c-title { font-size: 15px; font-weight: 600; }
.c-id { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.c-desc { font-size: 12px; color: var(--t-faint); margin-top: 4px; line-height: 1.35; }
.c-foot { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--t-edge); display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--t-faint); }
.c-foot--usage { display: grid; grid-template-columns: 1fr auto; gap: 4px; }
.c-foot--usage i { grid-column: 1 / -1; height: 4px; border-radius: 2px; background: linear-gradient(to right, var(--t-soft) 42%, var(--t-edge) 42%); opacity: 0.8; }
.c-tip { display: inline-flex; align-items: center; gap: 6px; justify-self: start; max-width: 100%; padding: 6px 8px; border: 1px solid var(--t-edge); border-radius: 6px; background: var(--t-bg); font-size: 12px; color: var(--t-soft); }

/* swap */
.stack { display: grid; gap: 14px; }
.swap-cell { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; }
.swap-cell .lbl { min-width: 72px; }
.frames { display: inline-flex; gap: 10px; }
.swap { position: relative; display: inline-flex; }
.swap > span { position: absolute; inset: 0; opacity: 0; animation: q-swap 4.2s steps(1, end) infinite; }
.swap > span:first-child { position: relative; }
.swap > span:nth-child(2) { animation-delay: -2.8s; }
.swap > span:nth-child(3) { animation-delay: -1.4s; }
@keyframes q-swap { 0% { opacity: 1; } 33.333% { opacity: 0; } 100% { opacity: 0; } }

/* distance */
.d-fig { margin: 0; display: grid; gap: 8px; min-width: 0; }
.d-fig figcaption { font-family: var(--mono); font-size: 12px; color: var(--soft); }
.dist { border-collapse: collapse; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; }
.dist th, .dist td { padding: 6px 12px; text-align: right; font-weight: 400; border-top: 1px solid var(--rule); color: var(--soft); }
.dist thead th { border-top: 0; vertical-align: bottom; }
.dist tbody th { text-align: left; color: var(--fg); white-space: nowrap; padding-left: 0; }
.dist tbody th span { display: block; font-size: 10px; color: var(--soft); }
.dist .d-near { color: var(--fg); font-weight: 500; }
.dist .d-low { color: var(--accent); font-weight: 500; }
.dist .d-min { color: var(--fg); border-left: 1px solid var(--rule); }
.d-offered th, .d-offered td { background: color-mix(in srgb, var(--accent) 8%, transparent); }

/* dropped */
.dropped { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 12px; }
.drop { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: start; background: var(--surface); border-radius: 8px; padding: 12px; }
.drop-spec { display: inline-flex; align-items: center; gap: 8px; background: var(--t-panel); border-radius: 6px; padding: 8px; }
.drop-txt { display: grid; gap: 4px; min-width: 0; }
.drop-txt p { font-size: 13px; color: var(--soft); }

.zoom { display: grid; gap: 16px; }
.zoom img { display: block; max-width: 100%; height: auto; border-radius: 8px; image-rendering: pixelated; }
.zoom figure { margin: 0; overflow-x: auto; }
footer { font-family: var(--mono); font-size: 12px; color: var(--soft); }
@media (prefers-reduced-motion: reduce) {
  .swap > span { animation: none; }
  .swap > span:first-child { opacity: 1; }
  .s-spin svg { animation: none; }
}
${motionCss()}
</style>
<div class="wrap">
  <header>
    <span class="eyebrow">activity marks / Kangentic #994</span>
    <h1>Agent stopped mark</h1>
    <p class="lede">A fourth amber mark for a card the board has stopped: <b>the agent finished, and nothing will move this card until a person acts</b>. Nothing went wrong, so it must not read as a failure. It also must not read as the stop button.</p>
    <p class="lede"><b>The flag is selected.</b> It joins the set as <b>agent-stopped</b>, the twelfth mark. It is an outline with no ring, no fill and no centred glyph, which keeps it away from the stop button.</p>
    <p class="lede"><b>The shield is quartered.</b> The envelope and the bubble read apart because of the line inside the box. The bubble and the shield did not, because both were an empty outline with a small point at the bottom. So <b>agent-approval</b> now has two opposite quarters solid. Its outline has not changed.</p>
    <p class="lede">The counting surfaces do not change. The desktop sidebar and the Agent Monitor keep one idle count drawn with the envelope, as round 6 decided, so a stopped agent counts there like any other idle one.</p>
  </header>

  <section>
    <h2>The shield, before and after</h2>
    <p>Solid against empty is the strongest interior a mark can have, and the bubble is empty. The quartering is a heraldic division, drawn on this shield with its outline unchanged.</p>
    ${shDirections()}
    <p><b>The cost is weight.</b> The quartered shield carries about 40% more ink than the envelope, so it goes from the lightest amber mark to the heaviest. Round 2 called a fully solid bubble too loud, and this is half of that.</p>
    <div class="stackt">${[S_DARK, S_LIGHT, S_PHONE, S_WEB].map((s) => sSizes(s, SH_SIZE_ROWS)).join("")}</div>
  </section>

  <section>
    <h2>The shield on a real card</h2>
    <p>All four amber states on one board, before and after, with #452 the bubble the shield has to differ from.</p>
    <div class="stackt">${shCards(S_DARK)}${shCards(S_LIGHT)}${shCards(S_PHONE)}</div>
  </section>

  <section>
    <h2>The shield in true pixels</h2>
    <p>Before and after, rasterized at true size and enlarged eight times, between the bubble and the two other ambers.</p>
    <div class="zoom">${shZooms
      .map(({ g, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${g.label} pixel-truth enlargement of the shield options beside the other ambers"></figure>`)
      .join("")}</div>
  </section>

  <section>
    <h2>How far the shield moved</h2>
    <p>This uses the same measure as the flag table further down, with 0 the same drawing and 1 sharing no ink. It can rule a drawing out and it cannot choose one: the band moved the shield further from both the bubble and the envelope, and it still looked like an acorn.</p>
    <div class="stackt">${SH_DIST.map(sDistance).join("")}</div>
  </section>

  <section>
    <h2>The shield needs no code change</h2>
    <p>The desktop picks it up with the package, and the phone with its next branding sync. The solid parts are drawn as overlapping strokes in one path, not as a fill. The phone's branding sync refuses a path with its own fill, so a real fill would have stopped its next package update. Compared with a true fill, the strokes leave no seams at any size and differ by about 1% at indicator sizes. The one visible difference is a slightly rounded inner corner where the quarters meet, at 48px and up.</p>
  </section>

  <section>
    <h2>The shields not chosen</h2>
    <p>Every line, including the band, every outline-only idea, and half solid. Each keeps its reason in the record.</p>
    ${sDropped(SH_DROPPED)}
  </section>

  <section>
    <h2>Every glyph a card can show</h2>
    <p>Read off the desktop and phone card code, on the two desktop grounds, at the size each one really renders. Five of these are circles, and the working ring makes six, so a round mark would have no room on a card however it was drawn. <b>Ban is the closest neighbour in meaning.</b> It already says the board will not move this card, for a hold a person chose. The new mark says the same for a hold the board reached by itself.</p>
    ${sInventory()}
  </section>

  <section>
    <h2>The full lineup</h2>
    <p>Every neighbour in one row, before and after, with the flag standing in the stopped slot. Status marks are at 16, the quiet glyphs at their real 12, and the stop button at its real 20. The phone draws fewer glyphs, so its row is shorter.</p>
    <div class="stackt">${sLineup(S_DARK)}${sLineup(S_LIGHT)}${sLineup(S_PHONE)}</div>
  </section>

  <section>
    <h2>The flag</h2>
    <p>At 64px with the three ambers it joins, on the dark and the light card ground.</p>
    ${sDirections()}
  </section>

  <section>
    <h2>12px and 16px beside the three ambers</h2>
    <p>Envelope, bubble, shield, flag, at the sizes the brief names, on all four surfaces. The two right columns drop the colour, because all four marks share one amber and shape has to do the work alone. The light desktop card is the hardest case: it paints the same amber on near-white.</p>
    <div class="stackt">${[S_DARK, S_LIGHT, S_PHONE, S_WEB].map((s) => sSizes(s, S_SIZE_ROWS)).join("")}</div>
  </section>

  <section>
    <h2>On a real card</h2>
    <p>The Code Review column from #984, before and after, with real card chrome and tokens. #993 is a finished turn that an automation will move. #984 is stopped, and its tip is shown open; the tip's words are a placeholder until #994 settles them. #985 adds the Automations paused strip so Ban and the new mark are judged as a pair. Before, #984 and #985 wear the same envelope as #993.</p>
    <div class="stackt">${sCards(S_DARK)}${sCards(S_LIGHT)}${sCards(S_PHONE)}</div>
  </section>

  <section>
    <h2>Beside the stop button</h2>
    <p>The flag next to the stop and pause controls, which are amber too. The 16px column is stricter than any real screen, because the controls render at 20 and never share a row with a status mark.</p>
    <div class="stackt">${sButtons(S_DARK)}${sButtons(S_LIGHT)}</div>
  </section>

  <section>
    <h2>Swapping in place</h2>
    <p>The status slot flips its mark where it sits: working, then a finished turn, then stopped once the board has nothing left to run. The frames are still; the next two cells cycle at 16 and 40.</p>
    ${sSwap(S_DARK)}
  </section>

  <section>
    <h2>How far apart they render</h2>
    <p>This measures shape alone, with colour and motion removed. 0 is the same drawing and 1 shares no ink. <b>A new mark should sit at least as far from its nearest neighbour as the shipped ambers sit from each other.</b> Figures in the accent colour fall short of that. The shield's one low figure is against the ring, and on a real card tone and motion separate those two. The octagons are low against both the ring and the shield, and the shield is the same amber and just as still, so nothing else would separate them.</p>
    <div class="stackt">${S_DIST.map(sDistance).join("")}</div>
  </section>

  <section>
    <h2>Pixel truth</h2>
    <p>Each mark rasterized at true size and enlarged eight times, so these are the real pixels. They come from librsvg, so a true-size band above is the authority on how Chromium paints a mark.</p>
    <div class="zoom">${sZooms
      .map(({ g, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${g.label} pixel-truth enlargement of the ambers and candidates at 12 to 16 pixels"></figure>`)
      .join("")}</div>
  </section>

  <section>
    <h2>The stopped marks not chosen</h2>
    <p>Hand and person reached review with the flag. The other five came out on the true-pixel sheet first. The ring-based and control-shaped ideas were never drawn, because five of a card's glyphs are already circles and the stop button is a ring around a square.</p>
    ${sDropped(S_DROPPED)}
  </section>

  <footer>Generated by scripts/gen-activity.mjs from scripts/lib/activity.mjs, where every candidate is recorded with its reason (STOPPED_CANDIDATES, APPROVAL_CANDIDATES). The lucide glyphs are lucide-react 1.61.0, as the desktop installs it.</footer>
</div>
`;
await writeFile(join(OUT, "stopped.html"), sPage);
console.log(`Wrote the stopped round (${S_OFFERED.length} selected, ${S_DROPPED.length} not chosen) and the shield's line (${SH_ROWS.length} options) -> exploration/activity/stopped.html + _stopped-zoom-*.png + _shield-zoom-*.png`);

// ---------------------------------------------------------------------------
// THE WORKFLOW ROUND, 2026-12-05 (Kangentic #1351). Review artifacts only.
//
// The rail's Workflows item, idle and working. The silhouette and the motion
// were picked upstream (option 2A on the #1351 canvas: the connector blinks), so
// this page puts ONE drawing beside the current state, on the surface that will
// draw it: the desktop app's rail, read off AppRail.tsx (a 64px rail of 56px
// tiles, a 20px icon over an 11px/500 word) in the dark and light themes'
// tokens from src/renderer/index.css. Signed off 2026-12-05 and promoted into
// d1 the same day, so the pair now renders as the SHIPPED marks, the stopped
// round's pattern, and the page shows exactly what assets/ holds.
//
// workflow.html is self-contained, with the PNGs as data URIs, for the same
// reason stopped.html is: it is published exactly as written.
// ---------------------------------------------------------------------------

// The rail's two grounds. `rest` is the rail's own muted foreground, which is
// what a rail item is drawn in when nothing is happening; the two status tokens
// are --kng-active and --kng-attention, which no theme overrides.
const RAIL_DARK = {
  id: "rail-dark",
  label: "Desktop, dark",
  note: "the default zinc theme",
  bg: "#0f0f11",
  panel: "#18181b",
  hover: "#3f3f46",
  fg: "#f4f4f5",
  soft: "#a1a1aa",
  edge: "#3f3f46",
  attention: DESK.attention,
  active: DESK.active,
  rest: "#a1a1aa",
};
const RAIL_LIGHT = {
  id: "rail-light",
  label: "Desktop, light",
  note: "stone, the same two status tokens",
  bg: "#e7e5e4",
  panel: "#f5f5f4",
  hover: "#e7e5e4",
  fg: "#1c1917",
  soft: "#57534e",
  edge: "#d6d3d1",
  attention: DESK.attention,
  active: DESK.active,
  rest: "#57534e",
};
const RAILS = [RAIL_DARK, RAIL_LIGHT];

const WF_IDLE = shipped("workflow-idle");
const WF_WORKING = shipped("workflow-working");
const T_IDLE = shipped("terminal-idle");
const T_WORKING = shipped("terminal-working");

// WCAG relative-luminance contrast, for the one number this page states about a
// consumer token rather than about geometry.
const lumOf = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [lumOf(a), lumOf(b)].sort((x, y) => y - x);
  return ((hi + 0.05) / (lo + 0.05)).toFixed(2);
};

// One mark as inline SVG at a size, in a colour. `phase` freezes a blinking
// part: "lit" draws it at full strength, "trough" at the shipped trough opacity,
// and anything else leaves the shipped animation class on it.
const wfInk = (color, mark, size, phase = "live") => {
  let svg = markSvg(mark, { size, resting: phase === "lit" });
  if (phase === "trough") svg = svg.replace(`<g class="kng-blink">`, `<g opacity="${BLINK_REST_OPACITY}">`);
  if (phase === "fade") svg = svg.replace(`<g class="kng-blink">`, `<g class="wf-fade">`);
  return `<span class="ink" style="color:${color}">${svg}</span>`;
};
const stockInk = (color, size) => `<span class="ink" style="color:${color}">${railNeighbourSvg("workflow", { size })}</span>`;

// ---- The rail -----------------------------------------------------------------

// Each state as the rail draws it. `lit` is the page-open tile; `tone` names the
// ground token the icon takes. The word under it stays the rail's own colour in
// every state, as the #1351 canvas drew it.
const RAIL_STATES = [
  { id: "nothing running", idle: true, tone: "rest", lit: false },
  { id: "working", idle: false, tone: "active", lit: false },
  { id: "needs you", idle: true, tone: "attention", lit: false },
  { id: "page open, working", idle: false, tone: "active", lit: true },
];

const railItem = (r, icon, name, lit = false) =>
  `<span class="ri${lit ? " ri--lit" : ""}" style="color:${lit ? r.fg : r.soft}${lit ? `;background:${r.hover}` : ""}">${icon}<span class="ri-name">${name}</span></span>`;

function railMock(r, st, after) {
  const tone = r[st.tone];
  const wf = after ? wfInk(tone, st.idle ? WF_IDLE : WF_WORKING, 20) : stockInk(tone, 20);
  const n = (name) => `<span class="ink">${railNeighbourSvg(name, { size: 20 })}</span>`;
  return `<figure class="rail-fig"><div class="rail" style="background:${r.panel};border-right-color:${r.edge}">
      ${railItem(r, n("folder"), "Projects", !st.lit)}
      ${railItem(r, n("command"), "Find")}
      <span class="rail-rule" style="background:${r.edge}"></span>
      ${railItem(r, n("square-activity"), "Monitor")}
      ${railItem(r, n("brain"), "Graph")}
      ${railItem(r, n("chart-column"), "Usage")}
      ${railItem(r, wf, "Workflows", st.lit)}
    </div><figcaption>${st.id}</figcaption></figure>`;
}

const wTile = (r, body) =>
  `<div class="tile" style="--t-bg:${r.bg};--t-panel:${r.panel};--t-fg:${r.fg};--t-soft:${r.soft};--t-edge:${r.edge}"><div class="tile-hd"><b>${r.label}</b><span>${r.note}</span></div>${body}</div>`;

function wRails(r) {
  const row = (after) =>
    `<div class="rail-row"><span class="lbl rail-lbl">${after ? "after: the shipped pair" :"before: lucide Workflow, as the canvas drew it"}</span><div class="rails">${RAIL_STATES.map((st) => railMock(r, st, after)).join("")}</div></div>`;
  return wTile(r, `<div class="scroll"><div class="rail-pair">${row(false)}${row(true)}</div></div>`);
}

// ---- Beside the terminal pair ---------------------------------------------------

const W_SIZES = [12, 14, 15, 16, 20, 24, 40];

function wLadder(r) {
  const rows = [
    { id: "before", note: "stock, whole glyph", cell: (s) => stockInk(r.active, s) },
    { id: "workflow-idle", note: "rest tone", cell: (s) => wfInk(r.rest, WF_IDLE, s) },
    { id: "workflow-idle", note: "attention: needs you", cell: (s) => wfInk(r.attention, WF_IDLE, s) },
    { id: "workflow-working", note: "live", cell: (s) => wfInk(r.active, WF_WORKING, s) },
    { id: "workflow-working", note: "lit frame", cell: (s) => wfInk(r.active, WF_WORKING, s, "lit") },
    { id: "workflow-working", note: `trough frame, ${BLINK_REST_OPACITY}`, cell: (s) => wfInk(r.active, WF_WORKING, s, "trough") },
    { id: "terminal-working", note: "live, the model", cell: (s) => wfInk(r.active, T_WORKING, s), rule: true },
    { id: "terminal-working", note: "trough frame", cell: (s) => wfInk(r.active, T_WORKING, s, "trough") },
    { id: "terminal-idle", note: "attention", cell: (s) => wfInk(r.attention, T_IDLE, s) },
  ];
  const head = W_SIZES.map((s) => `<th>${s}px${s === 20 ? "<span>rail</span>" : s === 12 ? "<span>floor</span>" : ""}</th>`).join("");
  const body = rows
    .map((row) => `<tr class="${row.rule ? "w-rule" : ""}"><th>${row.id}<span>${row.note}</span></th>${W_SIZES.map((s) => `<td>${row.cell(s)}</td>`).join("")}</tr>`)
    .join("");
  return wTile(r, `<div class="scroll"><table class="wl"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
}

// ---- Motion: the shipped blink against the canvas's fade -------------------------

function wMotion(r) {
  const cell = (phase, cap) =>
    `<figure class="mo">${wfInk(r.active, WF_WORKING, 64, phase)}<span class="mo-row">${wfInk(r.active, WF_WORKING, 20, phase)}${wfInk(r.active, WF_WORKING, 16, phase)}${wfInk(r.active, T_WORKING, 20, phase)}</span><figcaption>${cap}</figcaption></figure>`;
  return wTile(
    r,
    `<div class="mos">${cell("live", `shipped kng-activity-blink: on 0 to 44%, off 50 to 94%, ${BLINK_MS}ms`)}${cell("fade", `the canvas's fade: ease-in-out, ${BLINK_MS}ms, drawn here only`)}</div>`,
  );
}

// ---- Pixel truth -------------------------------------------------------------------

const W_ZOOM_SIZES = [12, 16, 20];
const W_ZOOM_ROWS = [
  { id: "before: stock", inner: () => RAIL_NEIGHBOURS.workflow, tone: "active" },
  { id: "workflow-idle", inner: (s) => stripInner(markSvg(WF_IDLE, { size: s })), tone: "rest" },
  { id: "working, lit", inner: (s) => stripInner(markSvg(WF_WORKING, { size: s, resting: true })), tone: "active" },
  { id: "working, trough", inner: (s) => stripInner(markSvg(WF_WORKING, { size: s }).replace(`<g class="kng-blink">`, `<g opacity="${BLINK_REST_OPACITY}">`)), tone: "active" },
  { id: "terminal, lit", inner: (s) => stripInner(markSvg(T_WORKING, { size: s, resting: true })), tone: "active" },
  { id: "terminal, trough", inner: (s) => stripInner(markSvg(T_WORKING, { size: s }).replace(`<g class="kng-blink">`, `<g opacity="${BLINK_REST_OPACITY}">`)), tone: "active" },
];

const wZoom = async (r) => {
  const CELL = Math.max(...W_ZOOM_SIZES) * ZOOM;
  const GAP = 16;
  const PAD = 20;
  const LABEL = 136;
  const TOP = 56;
  const ROW = CELL + 14;
  const W = PAD * 2 + LABEL + W_ZOOM_SIZES.length * CELL + (W_ZOOM_SIZES.length - 1) * GAP;
  const H = TOP + W_ZOOM_ROWS.length * ROW + PAD;
  const colX = (j) => PAD + LABEL + j * (CELL + GAP);
  const head =
    `<text x="${PAD}" y="20" font-family="monospace" font-size="12" fill="${r.fg}">${r.label}: ${W_ZOOM_SIZES.join("/")}px, nearest x${ZOOM}, on the rail ground ${r.panel}</text>` +
    `<text x="${PAD}" y="36" font-family="monospace" font-size="10" fill="${r.soft}">rasterized by librsvg, not Chromium; the true-size table is the authority.</text>` +
    W_ZOOM_SIZES.map((s, j) => `<text x="${colX(j) + CELL / 2}" y="${TOP - 6}" text-anchor="middle" font-family="monospace" font-size="11" fill="${r.fg}">${s}px</text>`).join("");
  const labels = W_ZOOM_ROWS.map((row, i) => `<text x="${PAD}" y="${TOP + i * ROW + CELL / 2 + 4}" font-family="monospace" font-size="12" fill="${r.fg}">${row.id}</text>`).join("");
  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${r.bg}"/>${head}${labels}</svg>`;
  const composites = [];
  for (const [i, row] of W_ZOOM_ROWS.entries()) {
    for (const [j, s] of W_ZOOM_SIZES.entries()) {
      const tone = r[row.tone];
      const one = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${VIEW} ${VIEW}"><rect width="${VIEW}" height="${VIEW}" fill="${r.panel}"/><g fill="none" color="${tone}" stroke="${tone}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${row.inner(s)}</g></svg>`;
      composites.push({ input: await pixelTile(one, s), left: colX(j) + Math.round((CELL - s * ZOOM) / 2), top: TOP + i * ROW + Math.round((CELL - s * ZOOM) / 2) });
    }
  }
  const png = await sharp(Buffer.from(base)).composite(composites).png().toBuffer();
  await writeFile(join(OUT, `_workflow-zoom-${r.id}.png`), png);
  return png;
};
const wZooms = [];
for (const r of RAILS) wZooms.push({ r, png: await wZoom(r) });

// ---- Measured --------------------------------------------------------------------

const W_PX = [12, 14, 16, 20];
const linkInk = workflowLinkInk();
const pInk = promptInk();
const gap = workflowCornerGap();
const px = (units, s) => ((units * s) / VIEW).toFixed(1);

function wMeasured() {
  const inkRows = [
    { id: "workflow-working", what: "the connector, past each box's stroke", u: linkInk.visible },
    { id: "terminal-working", what: "the whole prompt", u: pInk },
  ]
    .map((row) => `<tr><th>${row.id}<span>${row.what}</span></th><td>${row.u.toFixed(2)}</td>${W_PX.map((s) => `<td>${px(row.u, s)}</td>`).join("")}</tr>`)
    .join("");
  const gapRow = `<tr><th>the corner gap<span>clear ink between the boxes' inner corners</span></th><td>${gap.toFixed(2)}</td>${W_PX.map((s) => `<td>${px(gap, s)}</td>`).join("")}</tr>`;
  // The axis-aligned strokes that carry the mark, at dpr 1, the scaling where the
  // band is softest (the full matrix logic is the lib's softnessAt).
  const coords = [
    { id: "box edges", c: [WORKFLOW.a, WORKFLOW.a + WORKFLOW.box, WORKFLOW.b, WORKFLOW.b + WORKFLOW.box] },
    { id: "connector, vertical", c: [WORKFLOW.a + WORKFLOW.box / 2] },
    { id: "connector, horizontal", c: [WORKFLOW.b + WORKFLOW.box / 2] },
    { id: "terminal prompt bar", c: [14.5] },
  ];
  const softRows = coords
    .map((row) => `<tr><th>${row.id}<span>at ${row.c.join(", ")}</span></th>${W_PX.map((s) => `<td>${(row.c.reduce((sum, c) => sum + softnessAt(c, s, 1), 0) / row.c.length).toFixed(2)}</td>`).join("")}</tr>`)
    .join("");
  return `<div class="m-grid">
    <figure class="m-fig"><figcaption>Moving ink, grid units, then device px at dpr 1</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th><th>units</th>${W_PX.map((s) => `<th>${s}px</th>`).join("")}</tr></thead><tbody>${inkRows}${gapRow}</tbody></table></div></figure>
    <figure class="m-fig"><figcaption>Edge softness at dpr 1: 0 is both edges on a pixel boundary, 1 is the softest</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th>${W_PX.map((s) => `<th>${s}px</th>`).join("")}</tr></thead><tbody>${softRows}</tbody></table></div></figure>
  </div>`;
}

// The pair's two entries, read from manifest() itself, which is what
// activity.json is written from, so the page cannot quote a different contract.
const wManifestAll = manifest().marks;
const wManifest = { "workflow-idle": wManifestAll["workflow-idle"], "workflow-working": wManifestAll["workflow-working"] };

const wPage = `<title>Workflow rail marks</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* VOICE work: a design review in the repo's Warm Craft page shell (stopped.html's)
   IDEA the app rail itself, drawn from AppRail.tsx, carrying the pair in place
   PICTURE eight rails per theme: before and after, across the four states
   COLOUR cream page; each specimen tile painted in the desktop theme's real tokens
   TYPE Bricolage Grotesque display + IBM Plex Sans, Plex Mono for data
   LAYOUT rails first and full width, then the ladder, motion, pixels, numbers, decisions; one column on a phone */
:root { --bg: #fdfbf7; --surface: #f6f1e8; --fg: #24201b; --soft: #6e6659; --rule: rgba(36, 32, 27, 0.16); --accent: #c0562f; --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif; --body: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; --mono: "IBM Plex Mono", ui-monospace, Consolas, monospace; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
}
:root[data-theme="dark"] { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
body { background: var(--bg); color: var(--fg); font-family: var(--body); font-size: 15px; line-height: 1.55; overflow-x: clip; }
.wrap { max-width: 1120px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 48px; }
.wrap > * { min-width: 0; }
header { display: grid; gap: 12px; max-width: 72ch; }
.eyebrow { font-family: var(--mono); font-size: 12px; color: var(--accent); }
h1 { font-family: var(--display); font-size: clamp(30px, 5vw, 44px); line-height: 1.05; margin: 0; text-wrap: balance; }
h2 { font-family: var(--display); font-size: 24px; margin: 0; text-wrap: balance; }
p { margin: 0; }
.lede { color: var(--soft); }
.lede b, section > p b { color: var(--fg); }
section { display: grid; gap: 16px; min-width: 0; }
section > p { max-width: 72ch; color: var(--soft); }
.scroll { overflow-x: auto; }
.ink { display: inline-flex; flex: none; }
.ink svg { display: block; }
.tile { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 16px; display: grid; gap: 14px; min-width: 0; }
.tile-hd { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.tile-hd b { color: var(--t-fg); font-weight: 500; }
.lbl { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.stackt { display: grid; gap: 16px; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; }
.tools button { font: 500 13px var(--body); color: var(--fg); background: var(--surface); border: 1px solid var(--rule); border-radius: 8px; padding: 8px 12px; min-height: 40px; cursor: pointer; }
.tools button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }

/* the rail, from AppRail.tsx: w-16 rail, w-14 tiles, gap-1.5, pt-1.5 pb-1, 20px icon, 11px/16px word */
.rail-pair { display: flex; flex-wrap: wrap; gap: 24px 40px; }
.rail-row { display: grid; gap: 8px; align-content: start; }
.rail-row + .rail-row { border-left: 1px solid var(--t-edge); padding-left: 39px; }
.rails { display: flex; gap: 4px; }
.rail-fig { margin: 0; width: 84px; display: grid; gap: 6px; justify-items: center; align-content: start; }
.rail-fig figcaption { font-family: var(--mono); font-size: 11px; color: var(--t-soft); text-align: center; max-width: 96px; line-height: 1.3; }
.rail { width: 64px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 0; border-right: 1px solid; font-family: "Segoe UI", system-ui, sans-serif; }
.ri { width: 56px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 0 4px; border-radius: 6px; }
.ri-name { font-size: 11px; font-weight: 500; line-height: 16px; white-space: nowrap; }
.rail-rule { width: 36px; height: 1px; margin: 2px 0; }

/* the ladder */
.wl { border-collapse: collapse; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.wl th, .wl td { padding: 8px 14px 8px 0; text-align: left; font-weight: 400; vertical-align: middle; }
.wl thead th { vertical-align: bottom; white-space: nowrap; }
.wl thead th span, .wl tbody th span { display: block; font-size: 10px; color: var(--t-soft); }
.wl tbody th { color: var(--t-fg); white-space: nowrap; }
.w-rule th, .w-rule td { border-top: 1px solid var(--t-edge); }

/* motion */
.mos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 16px; }
.mo { margin: 0; display: grid; gap: 10px; justify-items: start; }
.mo-row { display: inline-flex; gap: 14px; align-items: center; }
.mo figcaption { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
@keyframes wf-canvas-fade { 0%, 100% { opacity: 1; } 50% { opacity: ${BLINK_REST_OPACITY}; } }
.wf-fade { animation: wf-canvas-fade ${BLINK_MS}ms ease-in-out infinite; }

/* numbers */
.m-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 24px; }
.m-fig { margin: 0; display: grid; gap: 8px; min-width: 0; }
.m-fig figcaption { font-family: var(--mono); font-size: 12px; color: var(--soft); }
.dist { border-collapse: collapse; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; }
.dist th, .dist td { padding: 6px 12px; text-align: right; font-weight: 400; border-top: 1px solid var(--rule); color: var(--soft); white-space: nowrap; }
.dist thead th { border-top: 0; vertical-align: bottom; }
.dist tbody th { text-align: left; color: var(--fg); padding-left: 0; }
.dist tbody th span { display: block; font-size: 10px; color: var(--soft); }
pre { margin: 0; overflow-x: auto; background: var(--surface); border-radius: 8px; padding: 14px; font: 12px/1.5 var(--mono); }

.zoom { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 16px; }
.zoom img { display: block; max-width: 100%; height: auto; border-radius: 8px; image-rendering: pixelated; }
.zoom figure { margin: 0; overflow-x: auto; }

/* decisions */
.dec { display: grid; gap: 12px; padding: 0; margin: 0; list-style: none; counter-reset: d; }
.dec li { counter-increment: d; display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 4px 12px; background: var(--surface); border-radius: 8px; padding: 14px; }
.dec li::before { content: counter(d); grid-row: span 3; font: 700 22px/1 var(--display); color: var(--accent); }
.dec b { font-family: var(--display); font-size: 17px; }
.dec p { color: var(--soft); font-size: 14px; }
.dec .rec { color: var(--fg); }
footer { font-family: var(--mono); font-size: 12px; color: var(--soft); }
body.frozen .kng-blink, body.frozen .wf-fade { animation: none; }
@media (prefers-reduced-motion: reduce) { .wf-fade { animation: none; } }
${motionCss()}
</style>
<div class="wrap">
  <header>
    <span class="eyebrow">Activity marks, Kangentic #1351</span>
    <h1>Workflow rail marks</h1>
    <p class="lede">Workflows moves to the app rail, and its item shows when a workflow runs. The design owner picked <b>2A on the #1351 canvas: the boxes hold and the line joining them blinks</b>, the way terminal-working holds its frame and blinks its prompt. This page draws that as two new activity marks, <b>workflow-idle</b> and <b>workflow-working</b>, on the rail that will show them.</p>
    <p class="lede">There is one drawing, not a field of candidates, because the silhouette and the motion were already chosen. Lucide's Workflow layout already sits on this set's grid: both boxes run 3 to 21 on each axis, every edge and the connector's centre lines are whole units, and the stroke is 2. So fitting it moved nothing. The path is redrawn from named constants in the set's own arcs and lines, the way the shield was.</p>
  </header>

  <section>
    <h2>On the rail</h2>
    <p>The rail as AppRail.tsx draws it, at true size, before and after, in four states. Before is lucide's glyph toned whole, as the canvas drew it. After is the shipped pair: grey when nothing runs, green with the connector blinking while one runs, amber and still when one needs you, and on the lit tile while the page is open.</p>
    <div class="tools"><button type="button" id="freeze" aria-pressed="false">Freeze motion (the reduced-motion rendering)</button></div>
    <div class="stackt">${RAILS.map(wRails).join("")}</div>
  </section>

  <section>
    <h2>Down the sizes, beside the terminal pair</h2>
    <p>One mark alone from the 12px indicator floor to 40, with each blink frame held still. The connector is the only part that changes, so the trough frame is the hard case: it has to read as two boxes, not as one shape and not as a broken one. Terminal-working sits below as the pattern this pair follows.</p>
    <div class="stackt">${RAILS.map(wLadder).join("")}</div>
  </section>

  <section>
    <h2>The blink</h2>
    <p>The pair uses the set's shipped <b>blink</b> motion, as the task asks: one CSS class, opacity only, ${BLINK_MS}ms, the same period as every other working mark, with a trough of ${BLINK_REST_OPACITY} rather than 0. That curve is close to on and off. The canvas showed 2A as a soft ease-in-out fade, which reads gentler. Both run here at 64, 20 and 16, with terminal-working last in each row. The fade is drawn on this page only. Shipping it would add a second blink to the set.</p>
    <div class="stackt">${RAILS.map(wMotion).join("")}</div>
  </section>

  <section>
    <h2>Pixel truth</h2>
    <p>Each frame rasterized at 12, 16 and 20 and enlarged eight times, on the rail's own ground. At 12 the gap between the boxes' inner corners is about one pixel wide. That is enough to keep them apart in the trough frame, where the connector drops to ${BLINK_REST_OPACITY}.</p>
    <div class="zoom">${wZooms.map(({ r, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${r.label}: pixel-truth enlargement of the workflow marks and terminal-working, lit and in the blink trough, at 12, 16 and 20 pixels"></figure>`).join("")}</div>
  </section>

  <section>
    <h2>Measured</h2>
    <p>The connector moves <b>${linkInk.visible.toFixed(1)} units</b> that a reader can see, against the terminal prompt's ${pInk.toFixed(1)}, so <b>${Math.round((linkInk.visible / pInk) * 100)}% of the terminal's moving ink</b>. At the rail's 20px that is ${px(linkInk.visible, 20)}px, more than terminal-working moves at its own 14px sidebar size (${px(pInk, 14)}px). The connector's two straight runs sit on whole units, so at 12 and 20 one edge of each lands on a pixel boundary. The terminal's prompt bar sits on a half unit and never does.</p>
    ${wMeasured()}
    <p>Contrast is not this package's to set, because the marks ship currentColor, but it decides how the light rail looks. The working green <b>${DESK.active} measures ${contrast(DESK.active, RAIL_LIGHT.panel)}:1 on the light rail</b>, and ${contrast(DESK.active, RAIL_DARK.panel)}:1 on the dark one. Terminal-working already draws in that green in the title bar, so the pair adds no new weakness, but a blinking stroke on the light rail is the faintest thing on this page.</p>
  </section>

  <section>
    <h2>Needs you is the idle mark in amber</h2>
    <p>The canvas's third state needs no third file. The terminal marks already work this way: a muted terminal is terminal-idle in the rest tone, and the set has no terminal-rest mark. Here the app draws workflow-idle in its attention token, still. The one difference from the terminal pair is the default tone. The rail item is grey most of the time, so workflow-idle declares <b>rest</b>, and its role says that the attention tone is how needs-you is drawn, so nobody reading the manifest goes looking for a third mark. activity.json carries these two entries:</p>
    <pre>${esc(JSON.stringify(wManifest, null, 2))}</pre>
  </section>

  <section>
    <h2>Signed off, 2026-12-05</h2>
    <p>The owner signed off with no picks of their own, so every decision took this page's recommendation.</p>
    <ol class="dec">
      <li><b>The drawing: as drawn</b><p>Lucide's proportions as they already sit on the grid: two 8 by 8 boxes at radius 2, joined by a radius-2 elbow (WORKFLOW = { box: ${WORKFLOW.box}, r: ${WORKFLOW.r}, a: ${WORKFLOW.a}, b: ${WORKFLOW.b}, elbowR: ${WORKFLOW.elbowR} }).</p><p class="rec">Every measurement passed: the keyline, the lattice, the corner gap at 12px, and moving ink close to the terminal's.</p></li>
      <li><b>The blink curve: the shipped blink</b><p>Not the canvas's soft fade, which would have been a second blink in the set.</p><p class="rec">The task names the shipped blink, it keeps one blink for the whole set, and it matches terminal-working.</p></li>
      <li><b>Needs you: no third mark</b><p>workflow-idle declares tone rest, and the app draws it in the attention tone, still, when a workflow needs you.</p><p class="rec">The role names the attention case, so a reader of the manifest does not look for a third file.</p></li>
      <li><b>The floor: 12px</b><p>The indicator floor, from the id. The rail draws the pair at 20, and 12 still reads as two boxes.</p><p class="rec">The control floor of 16 was not needed.</p></li>
    </ol>
  </section>

  <footer>Generated by scripts/gen-activity.mjs from scripts/lib/activity.mjs (WORKFLOW, and d1, where the pair ships). The rail neighbours and the before glyph are lucide-react 1.84.0, as the desktop installs it; the rail chrome and tokens are read off AppRail.tsx and src/renderer/index.css.</footer>
</div>
<script>
{
  const btn = document.getElementById("freeze");
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(on));
    document.body.classList.toggle("frozen", on);
  });
}
</script>
`;
await writeFile(join(OUT, "workflow.html"), wPage);
console.log(`Wrote the workflow round (1 drawing, ${RAILS.length} rail grounds) -> exploration/activity/workflow.html + _workflow-zoom-*.png`);

// ---------------------------------------------------------------------------
// THE PAUSED ROUND, 2026-12-06 (Kangentic #1366, branding #27). Review only.
//
// agent-paused: agent-working's ring, closed and still, with two bars. The ring
// was settled on the #1366 canvas; the four bar settings in PAUSED_CANDIDATES
// are the open question, and this page puts them where the mark will draw. The
// surfaces are read off the desktop's code rather than the canvas: the project
// row's SidebarActivityCounts (marks at 16, 4px to an 11px semibold tabular
// count, pairs 8px apart, the idle and working marks in --kng-attention and
// --kng-active) and the card's Paused footer, CardStatusBar in task-card-view.tsx
// (lucide CirclePause at 12 in fg-faint). The paused count takes fg-muted, as the
// brief says. Signed off 2026-12-06: C, on-12, was promoted into d1 the same
// day and shipped in 2.18.0. Superseded the same day by round 2 (paused-16.html,
// below), which shipped on-16; this page stays as round 1's record. This section
// writes nothing to assets/ itself. Its guard below now holds round 1's pick to
// round 2's "before" row, and round 2's guard holds the shipped mark.
//
// paused.html is self-contained for the same reason stopped.html is: it is
// published exactly as written.
// ---------------------------------------------------------------------------

const pMark = (c) => ({
  id: "agent-paused",
  role: "paused; the paused count",
  silhouette: "ring",
  state: "paused",
  tone: "rest",
  ...paused(c.id),
  motion: null,
  rest: REST_STATIC,
});
const P_ROWS = PAUSED_CANDIDATES.map((c, i) => ({ ...c, letter: String.fromCharCode(65 + i), bars: PAUSED_BARS[c.id], mark: pMark(c) }));
// lucide's CirclePause, what the Paused footer draws today, as a mark object so
// qInk and qZoom take it the way they take a shipped mark.
const CIRCLE_PAUSE = { id: "circle-pause", tone: "rest", outline: CARD_NEIGHBOURS["circle-pause"], interior: "", motion: null, rest: REST_STATIC };
const TERMINAL_IDLE = shipped("terminal-idle");

// The grounds, each with the two greys the desktop gives a paused glyph: `muted`
// (fg-muted, the sidebar count) and `faint` (fg-faint, the card footer). The
// phone and the web have no paused glyph of their own yet, so both take their
// own rest tone there.
const P_DARK = { ...S_DARK, muted: S_DARK.soft, rest: S_DARK.soft };
const P_LIGHT = { ...S_LIGHT, muted: S_LIGHT.soft, rest: S_LIGHT.soft };
const P_PHONE = { ...S_PHONE, muted: PHONE.rest, faint: PHONE.rest, rest: PHONE.rest };
const P_WEB = { ...S_WEB, muted: GROUNDS[2].rest, faint: GROUNDS[2].rest, rest: GROUNDS[2].rest };
const P_DESK = [P_DARK, P_LIGHT];
const P_ALL = [P_DARK, P_LIGHT, P_PHONE, P_WEB];

const paInk = (color, m, size, opts = {}) => qInk(color, m, size, opts);

// ---- The sidebar ---------------------------------------------------------------

// Four project rows. Counts follow SidebarActivityCounts' order, idle then
// working, with paused after them, where #1366 puts it. The Command Terminal
// indicator sits last in the cluster on one row, as ProjectListItem draws it, in
// its `idle` tone (amber, waiting on you). Terminals cannot be paused. Their
// `rest` tone (CommandTerminalTone in transient-session-slice.ts) is grey, but it
// is reached only while a terminal's activity is still undefined: isActive and
// requiresUserInteraction in shared/activity-state.ts put every defined state in
// active or idle. So the paused count is the cluster's only steady grey mark, and
// the mock draws the terminal in a tone it actually holds.
const P_PROJECTS = [
  // The full cluster: all four indicators at once, the widest a row gets.
  { name: "kangentic", idle: 1, working: 3, paused: 2, terminal: 1, full: true },
  { name: "kangentic-branding", working: 1, paused: 1, active: true, terminal: 1 },
  { name: "kangentic-mobile", paused: 4 },
  { name: "kangentic.com", idle: 2 },
];

const pCount = (color, mark, count, px, live = false) =>
  `<span class="pc" style="color:${color}">${markSvg(mark, { size: px, ...(live ? {} : { resting: true }) })}<b style="height:${px}px">${count}</b></span>`;

function pSidebar(s, pausedMark) {
  const cluster = (p) =>
    [
      p.idle ? pCount(s.attention, IDLE, p.idle, 16) : "",
      p.working ? pCount(s.active, WORKING, p.working, 16, true) : "",
      p.paused && pausedMark ? pCount(s.muted, pausedMark, p.paused, 16) : "",
      p.terminal ? pCount(s.attention, TERMINAL_IDLE, p.terminal, 16) : "",
    ].join("");
  const row = (p) => {
    const c = cluster(p);
    return `<div class="pr${p.active ? " pr--on" : ""}"><span class="pr-name">${p.name}</span>${c ? `<span class="pr-cl">${c}</span>` : ""}</div>`;
  };
  // The four-indicator row's cluster again at 2x (CSS zoom, so a vector rescale,
  // not a pixel enlargement: Pixel truth below is the pixel view).
  const full = P_PROJECTS.find((p) => p.full);
  return `<div class="ps" style="${sTokens(s)}">${P_PROJECTS.map(row).join("")}</div><div class="ps-big" style="${sTokens(s)}"><span class="pr-cl">${cluster(full)}</span><span class="ps-big-cap">${full.name}'s four, at 2x</span></div>`;
}

function pSidebars(s, rows = P_ROWS) {
  const cols = [
    { id: "today", note: "no paused count", mark: null },
    { id: "the canvas's 7B", note: "lucide CirclePause", mark: CIRCLE_PAUSE },
    ...rows.map((r) => ({ id: `${r.letter}. ${r.id}`, note: r.idea, mark: r.mark })),
  ].slice(rows.noLead ? 2 : 0);
  return sTile(
    s,
    `<div class="ps-grid">${cols.map((c) => `<figure class="ps-fig"><figcaption><b>${c.id}</b><span>${esc(c.note)}</span></figcaption>${pSidebar(s, c.mark)}</figure>`).join("")}</div>`,
  );
}

// ---- The card footer -------------------------------------------------------------

function pFooterCard(s, mark, label, size = TOOLTIP_SIZE) {
  return `<div class="pcard"><div class="pcard-hd"><span class="pcard-title">Run the database migration</span><span class="pcard-id">#455</span></div><p class="pcard-desc">Suspended with the rest of the queue.</p><div class="pcard-ft" style="color:${s.faint}">${paInk(s.faint, mark, size, { resting: true })}<span>${label}</span></div></div>`;
}

function pFooters(s, rows = P_ROWS, size = TOOLTIP_SIZE) {
  const cols = [...(rows.noLead ? [] : [{ id: "today", mark: CIRCLE_PAUSE }]), ...rows.map((r) => ({ id: `${r.letter}. ${r.id}`, mark: r.mark }))];
  return sTile(s, `<div class="pf-grid">${cols.map((c) => `<figure class="pf-fig"><figcaption>${c.id}</figcaption>${pFooterCard(s, c.mark, "Paused", size)}</figure>`).join("")}</div>`);
}

// ---- The four settings at 64 --------------------------------------------------------

function pDirections(rows = P_ROWS) {
  const spec = (s, r) =>
    `<div class="p-spec" style="${sTokens(s)}"><figure>${paInk(s.active, WORKING, 64, { resting: true })}<figcaption>working, held</figcaption></figure><figure>${paInk(s.muted, r.mark, 64)}<figcaption>paused</figcaption></figure><span class="p-trio">${[
      [s.attention, IDLE],
      [s.active, WORKING],
      [s.muted, r.mark],
    ]
      .map(([c, m]) => paInk(c, m, 16, { resting: true }))
      .join("")}</span><span class="p-trio">${[
      [s.attention, IDLE],
      [s.active, WORKING],
      [s.muted, r.mark],
    ]
      .map(([c, m]) => paInk(c, m, 12, { resting: true }))
      .join("")}</span></div>`;
  return `<div class="dirs">${rows.map(
    (r) => `<article class="dir">
      <h3><span class="p-letter">${r.letter}</span>${r.id}</h3>
      <p class="dir-idea">${esc(r.idea)}</p>
      ${spec(P_DARK, r)}
      ${spec(P_LIGHT, r)}
      <p class="p-nums">bars ${r.bars.w} wide, ${r.bars.h} tall, ${r.bars.gap} apart</p>
      <p>${esc(r.note)}.</p>
      <p><b>Cost:</b> ${esc(r.risk)}.</p>
    </article>`,
  ).join("")}</div>`;
}

// ---- Down the sizes ---------------------------------------------------------------------

const P_SIZES = [12, 14, 15, 16, 20, 24, 40];

function pLadder(s, list = P_ROWS, sizeNotes = { 16: "sidebar", 12: "footer, floor", 20: "button" }) {
  const rows = [
    { id: "agent-working", note: "held still, the ring it is drawn from", cell: (px) => paInk(s.active, WORKING, px, { resting: true }) },
    ...(list.noLead ? [] : [{ id: "CirclePause", note: "lucide, the footer today", cell: (px) => paInk(s.muted, CIRCLE_PAUSE, px) }]),
    ...list.map((r, i) => ({ id: `${r.letter}. ${r.id}`, note: `${r.bars.w} / ${r.bars.h} / gap ${r.bars.gap}${r.bars.rx === 0 ? " / square" : ""}`, cell: (px) => paInk(s.muted, r.mark, px), rule: i === 0 })),
    { id: "control-pause-idle", note: "the pause button, r=10", cell: (px) => paInk(s.muted, PAUSE_BUTTON, px), rule: true },
  ];
  const head = P_SIZES.map((px) => `<th>${px}px${sizeNotes[px] ? `<span>${sizeNotes[px]}</span>` : ""}</th>`).join("");
  const body = rows.map((row) => `<tr class="${row.rule ? "w-rule" : ""}"><th>${row.id}<span>${row.note}</span></th>${P_SIZES.map((px) => `<td>${row.cell(px)}</td>`).join("")}</tr>`).join("");
  return sTile(s, `<div class="scroll"><table class="wl"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
}

// ---- Beside the pause button -------------------------------------------------------------

function pButtons(s, list = P_ROWS) {
  const rows = list.map(
    (r) =>
      `<tr><th>${r.letter}. ${r.id}</th><td><span class="four">${paInk(s.muted, r.mark, 16)}${paInk(s.muted, PAUSE_BUTTON, CONTROL_RENDER_PX)}</span></td><td><span class="four">${paInk(s.muted, r.mark, 20)}${paInk(s.muted, PAUSE_BUTTON, 20)}</span></td><td><span class="four">${paInk(s.muted, r.mark, 40)}${paInk(s.muted, PAUSE_BUTTON, 40)}</span></td></tr>`,
  ).join("");
  return sTile(
    s,
    `<div class="scroll"><table class="sz"><thead><tr><th></th><th>each at its real size: 16, then the button at 20</th><th>both at 20</th><th>both at 40</th></tr></thead><tbody>${rows}</tbody></table></div>`,
  );
}

// ---- Pixel truth -------------------------------------------------------------------------

const P_ZOOM_ROWS = [
  { id: "agent-working", mark: WORKING },
  { id: "CirclePause", mark: CIRCLE_PAUSE },
  ...P_ROWS.map((r) => ({ id: `${r.letter}. ${r.id}`, mark: r.mark })),
  // In the paused grey like every row below the ring, so the sheet compares shape
  // and not tone. The button's own tone is amber.
  { id: "pause button", mark: { ...PAUSE_BUTTON, tone: "rest" } },
];
const pZooms = [];
for (const g of P_DESK) pZooms.push({ g, png: await qZoom(g, P_ZOOM_ROWS, "paused") });

// ---- Measured -------------------------------------------------------------------------------

// How hard the bars' edges land, at dpr 1 through 2: the mean of the six edges
// (two sides of each bar, then the top and bottom), by strokeCoverage, which
// scores a filled bar of width w centred on c exactly as a stroke of width w.
const barSoftness = (b, cssPx, dpr) => {
  const px = cssPx * dpr;
  const left = strokeCoverage(VIEW / 2 - b.gap / 2 - b.w / 2, px, { stroke: b.w }).softness;
  const right = strokeCoverage(VIEW / 2 + b.gap / 2 + b.w / 2, px, { stroke: b.w }).softness;
  const tops = strokeCoverage(VIEW / 2, px, { stroke: b.h }).softness;
  return (left + right + tops) / 3;
};
const P_SOFT_SIZES = [12, 16];

function pSoftness(list = P_ROWS) {
  const head = P_SOFT_SIZES.map((px) => DPRS.map((d) => `<th>${px}px<span>${d}x</span></th>`).join("")).join("");
  const ringRow = `<tr><th>the ring<span>its side extrema, x 3 and 21</span></th>${P_SOFT_SIZES.map((px) => DPRS.map((d) => `<td>${((softnessAt(VIEW / 2 - RING_R, px, d) + softnessAt(VIEW / 2 + RING_R, px, d)) / 2).toFixed(2)}</td>`).join("")).join("")}</tr>`;
  const rows = list.map(
    (r) => `<tr><th>${r.letter}. ${r.id}<span>the bars' six edges</span></th>${P_SOFT_SIZES.map((px) => DPRS.map((d) => `<td>${barSoftness(r.bars, px, d).toFixed(2)}</td>`).join("")).join("")}</tr>`,
  ).join("");
  return `<figure class="m-fig"><figcaption>Edge softness: 0 is every edge on a device pixel boundary, 1 is the softest</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th>${head}</tr></thead><tbody>${ringRow}${rows}</tbody></table></div></figure>`;
}

function pSpans(list = P_ROWS) {
  const u = (v, px) => ((v * px) / VIEW).toFixed(2);
  const rows = list.map(
    (r) => `<tr><th>${r.letter}. ${r.id}</th><td>${r.bars.w}</td><td>${u(r.bars.w, 12)}</td><td>${u(r.bars.w, 16)}</td><td>${r.bars.gap}</td><td>${u(r.bars.gap, 12)}</td><td>${u(r.bars.gap, 16)}</td><td>${r.bars.h}</td><td>${u(r.bars.h, 12)}</td><td>${u(r.bars.h, 16)}</td></tr>`,
  ).join("");
  const ring = `<tr><th>the ring's stroke</th><td>${STROKE}</td><td>${u(STROKE, 12)}</td><td>${u(STROKE, 16)}</td><td colspan="3"></td><td>${2 * RING_R + STROKE}</td><td>${u(2 * RING_R + STROKE, 12)}</td><td>${u(2 * RING_R + STROKE, 16)}</td></tr>`;
  return `<figure class="m-fig"><figcaption>Bar width, gap and height, in units, then px at 12 and 16, dpr 1 (the ring row's height is its whole ink)</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th><th>w</th><th>12</th><th>16</th><th>gap</th><th>12</th><th>16</th><th>h</th><th>12</th><th>16</th></tr></thead><tbody>${ring}${rows}</tbody></table></div></figure>`;
}

// Shape distance at true size (inkDistance: 0 is the same drawing, 1 shares no
// ink), and ink weight against the envelope beside it in the row. Shape only:
// tone and context are what separate the mark from the button on a real screen.
const pDistance = async (size, list = P_ROWS) => {
  const plain = (m) => markSvg(m, { size, resting: true });
  const against = [
    { id: "working ring", svg: plain(WORKING) },
    { id: "envelope", svg: plain(IDLE) },
    { id: "CirclePause", svg: plain(CIRCLE_PAUSE) },
    { id: "pause button", svg: plain(PAUSE_BUTTON) },
  ];
  const nb = await Promise.all(against.map((a) => alphaOf(a.svg)));
  const envInk = nb[1].reduce((a, v) => a + v, 0);
  const rows = [];
  for (const r of list) {
    const px = await alphaOf(plain(r.mark));
    const ink = px.reduce((a, v) => a + v, 0) / envInk;
    rows.push({ id: `${r.letter}. ${r.id}`, cells: nb.map((x) => inkDistance(px, x)), ink });
  }
  const cpPx = nb[2];
  rows.unshift({ id: "CirclePause, today", cells: nb.map((x, i) => (i === 2 ? null : inkDistance(cpPx, x))), ink: cpPx.reduce((a, v) => a + v, 0) / envInk });
  return { size, against, rows };
};
const P_DIST = [await pDistance(12), await pDistance(16)];

function pDistanceTable(t) {
  const head = t.against.map((a) => `<th>${a.id}</th>`).join("");
  const rows = t.rows
    .map((r) => `<tr><th>${r.id}</th>${r.cells.map((v) => (v === null ? `<td class="d-self"></td>` : `<td>${v.toFixed(2)}</td>`)).join("")}<td>${r.ink.toFixed(2)}</td></tr>`)
    .join("");
  return `<figure class="m-fig"><figcaption>${t.size}px: shape distance from each neighbour, then ink against the envelope</figcaption><div class="scroll"><table class="dist"><thead><tr><th></th>${head}<th>ink</th></tr></thead><tbody>${rows}</tbody></table></div></figure>`;
}

// The guard. Until 2026-12-06 it held this page's selected row to the shipped
// mark, field for field. Round 2 shipped a different setting, so it now holds the
// history instead: round 1's pick must be the setting round 2 drew as "before"
// (what 2.18.0 shipped). Round 2's own guard holds the shipped mark.
{
  const picked = P_ROWS.find((r) => r.selected);
  const before = PAUSED_16_CANDIDATES.find((c) => c.before);
  if (!picked || !before) throw new Error("paused round: no selected setting, or round 2 draws no before row");
  if (picked.id !== before.id) throw new Error(`paused round: round 1 picked ${picked.id}, but round 2's before row is ${before.id}`);
}

// The entry activity.json carries, read from the lib's own manifest(), so the
// page cannot quote a different contract from the one the build writes.
const P_ENTRY = { "agent-paused": manifest().marks["agent-paused"] };

const pPage = `<title>Agent paused mark</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* VOICE work: a design review in the repo's Warm Craft page shell (workflow.html's)
   IDEA the sidebar row and the card footer, drawn from the desktop's own components, carrying each setting in place
   PICTURE six sidebars per theme, then five footers, then the specimens
   COLOUR cream page; each specimen tile painted in the desktop theme's real tokens
   TYPE Bricolage Grotesque display + IBM Plex Sans, Plex Mono for data
   LAYOUT in place first, then the settings, sizes, the button, pixels, numbers, decisions; one column on a phone */
:root { --bg: #fdfbf7; --surface: #f6f1e8; --fg: #24201b; --soft: #6e6659; --rule: rgba(36, 32, 27, 0.16); --accent: #c0562f; --display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif; --body: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; --mono: "IBM Plex Mono", ui-monospace, Consolas, monospace; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
}
:root[data-theme="dark"] { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243, 237, 227, 0.14); --accent: #e07a52; color-scheme: dark; }
body { background: var(--bg); color: var(--fg); font-family: var(--body); font-size: 15px; line-height: 1.55; overflow-x: clip; margin: 0; }
.wrap { max-width: 1180px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 48px; }
.wrap > * { min-width: 0; }
header { display: grid; gap: 12px; max-width: 74ch; }
.eyebrow { font-family: var(--mono); font-size: 12px; color: var(--accent); }
h1 { font-family: var(--display); font-size: clamp(30px, 5vw, 44px); line-height: 1.05; margin: 0; text-wrap: balance; }
h2 { font-family: var(--display); font-size: 24px; margin: 0; text-wrap: balance; }
h3 { font-family: var(--display); font-size: 19px; margin: 0; display: flex; gap: 10px; align-items: baseline; }
p { margin: 0; }
.lede { color: var(--soft); }
.lede b, section > p b { color: var(--fg); }
section { display: grid; gap: 16px; min-width: 0; }
section > p { max-width: 74ch; color: var(--soft); }
.scroll { overflow-x: auto; }
.ink { display: inline-flex; flex: none; }
.ink svg { display: block; }
.tile { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 16px; display: grid; gap: 14px; min-width: 0; }
.tile-hd { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.tile-hd b { color: var(--t-fg); font-weight: 500; }
.stackt { display: grid; gap: 16px; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; }
.tools button { font: 500 13px var(--body); color: var(--fg); background: var(--surface); border: 1px solid var(--rule); border-radius: 8px; padding: 8px 12px; min-height: 40px; cursor: pointer; }
.tools button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }

/* the sidebar rows, from ProjectListItem + SidebarActivityCounts: py-2.5 px-3, 14px/500 name, counts gap-2, pairs gap-1, 11px semibold tabular */
.ps-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 16px 20px; }
.ps-fig { margin: 0; display: grid; gap: 8px; align-content: start; }
.ps-fig figcaption { font-family: var(--mono); font-size: 12px; color: var(--t-soft); display: grid; }
.ps-fig figcaption b { color: var(--t-fg); font-weight: 500; }
.ps { background: var(--t-panel); border: 1px solid var(--t-edge); border-radius: 6px; padding: 4px 0; font-family: "Segoe UI", system-ui, sans-serif; }
.pr { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-left: 2px solid transparent; }
.pr--on { background: color-mix(in srgb, var(--t-fg) 8%, transparent); border-left-color: #d49850; }
.pr-name { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; color: var(--t-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pr--on .pr-name { color: var(--t-fg); }
.pr-cl { flex: none; display: flex; align-items: center; gap: 8px; font-size: 11px; font-variant-numeric: tabular-nums; }
.pc { display: flex; align-items: center; gap: 4px; }
.pc svg { display: block; flex: none; }
.pc b { display: flex; align-items: center; justify-content: center; min-width: 1ch; font-weight: 600; }
.ps-big { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; padding: 10px 12px; background: var(--t-panel); border: 1px solid var(--t-edge); border-radius: 6px; font-family: "Segoe UI", system-ui, sans-serif; }
.ps-big .pr-cl { zoom: 2; }
.ps-big-cap { font-family: var(--mono); font-size: 11px; color: var(--t-soft); }

/* the card footer, from CardStatusBar: mt-2 pt-2 border-t, 12px glyph, 12px label in fg-faint */
.pf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 16px; }
.pf-fig { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: start; min-width: 0; }
.pf-fig figcaption { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.pcard { background: var(--t-panel); border: 1px solid color-mix(in srgb, var(--t-soft) 40%, transparent); border-radius: 6px; padding: 10px; font-family: "Segoe UI", system-ui, sans-serif; }
.pcard-hd { display: flex; align-items: center; gap: 6px; }
.pcard-title { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pcard-id { font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.pcard-desc { font-size: 12px; color: var(--t-soft); margin-top: 4px; }
.pcard-ft { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--t-edge); display: flex; align-items: center; gap: 6px; font-size: 12px; }

/* the settings */
.dirs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 500px), 1fr)); gap: 20px; }
.dir { background: var(--surface); border-radius: 8px; padding: 16px; display: grid; gap: 10px; align-content: start; }
.dir p { color: var(--soft); font-size: 14px; }
.dir p b { color: var(--fg); }
.dir-idea { color: var(--fg) !important; font-weight: 500; }
.p-letter { font: 700 22px/1 var(--display); color: var(--accent); }
.p-nums { font-family: var(--mono); font-size: 12px !important; }
.p-spec { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 12px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; }
.p-spec figure { margin: 0; display: grid; justify-items: center; gap: 4px; }
.p-spec figcaption { font-family: var(--mono); font-size: 11px; color: var(--t-soft); }
.p-trio { display: inline-flex; gap: 8px; align-items: center; }

/* tables */
.wl { border-collapse: collapse; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.wl th, .wl td { padding: 8px 14px 8px 0; text-align: left; font-weight: 400; vertical-align: middle; }
.wl thead th { vertical-align: bottom; white-space: nowrap; }
.wl thead th span, .wl tbody th span { display: block; font-size: 10px; color: var(--t-soft); }
.wl tbody th { color: var(--t-fg); white-space: nowrap; }
.w-rule th, .w-rule td { border-top: 1px solid var(--t-edge); }
.sz { border-collapse: collapse; font-family: var(--mono); font-size: 12px; color: var(--t-soft); }
.sz th, .sz td { padding: 8px 18px 8px 0; text-align: left; font-weight: 400; vertical-align: middle; }
.sz tbody th { color: var(--t-fg); white-space: nowrap; }
.four { display: inline-flex; gap: 10px; align-items: center; }
.m-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr)); gap: 24px; }
.m-fig { margin: 0; display: grid; gap: 8px; min-width: 0; }
.m-fig figcaption { font-family: var(--mono); font-size: 12px; color: var(--soft); }
.dist { border-collapse: collapse; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; }
.dist th, .dist td { padding: 6px 10px; text-align: right; font-weight: 400; border-top: 1px solid var(--rule); color: var(--soft); white-space: nowrap; }
.dist thead th { border-top: 0; vertical-align: bottom; }
.dist thead th span { display: block; font-size: 10px; }
.dist tbody th { text-align: left; color: var(--fg); padding-left: 0; }
.dist tbody th span { display: block; font-size: 10px; color: var(--soft); }
pre { margin: 0; overflow-x: auto; background: var(--surface); border-radius: 8px; padding: 14px; font: 12px/1.5 var(--mono); }
.zoom { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 16px; }
.zoom img { display: block; max-width: 100%; height: auto; border-radius: 8px; image-rendering: pixelated; }
.zoom figure { margin: 0; overflow-x: auto; }

/* decisions */
.dec { display: grid; gap: 12px; padding: 0; margin: 0; list-style: none; counter-reset: d; }
.dec li { counter-increment: d; display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 4px 12px; background: var(--surface); border-radius: 8px; padding: 14px; }
.dec li::before { content: counter(d); grid-row: span 3; font: 700 22px/1 var(--display); color: var(--accent); }
.dec b { font-family: var(--display); font-size: 17px; }
.dec p { color: var(--soft); font-size: 14px; }
.dec .rec { color: var(--fg); }
footer { font-family: var(--mono); font-size: 12px; color: var(--soft); }
body.frozen .kng-spin { animation: none; }
${motionCss()}
</style>
<div class="wrap">
  <header>
    <span class="eyebrow">Activity marks, Kangentic #1366</span>
    <h1>Agent paused mark</h1>
    <p class="lede">The desktop sidebar is adding a paused count to each project row, beside the idle envelope and the working ring. This page draws the mark for that count, <b>agent-paused</b>, as the sixth agent mark in the set.</p>
    <p class="lede">The #1366 canvas settled the drawing: <b>agent-working's ring, closed and still, with two filled bars inside it</b>, drawn in the muted grey. The ring is the working ring exactly (r 9, stroke 2), so it draws the same 13px of ink at 16 and sits on the indicator keyline. Only the bars are open. The four settings below each change one thing about them and nothing else.</p>
    <p class="lede">The mark draws at two sizes, read off the desktop's code. The sidebar row draws its counts at <b>16</b>. The card's Paused footer draws its glyph at <b>12</b>, and #1366 moves that footer to this mark too. So 12 is a size it draws at every day, not just the floor.</p>
  </header>

  <section>
    <h2>In the sidebar</h2>
    <p>Project rows as ProjectListItem and SidebarActivityCounts draw them, at true size: the envelope and its count in amber, the working ring in green (it spins here, as it does in the app), then the paused count in fg-muted. The first panel is today, with no paused count. The second is the canvas's 7B, lucide's CirclePause, for scale: its circle is r 10, so it draws 2 units taller than the ring beside it, 1.3px at 16.</p>
    <p>The kangentic row carries <b>all four indicators at once</b>: idle, working, paused and the Command Terminal, the widest the cluster gets. Under each panel that cluster is drawn again at 2x.</p>
    <p>The Command Terminal is drawn in amber: a terminal is green while its agent works and amber once it waits on you, and it cannot be paused. SidebarCommandTerminalIndicator does have a grey <b>rest</b> tone, but only for a terminal whose agent has reported no state yet, a moment after it starts. Every reported state is green or amber. So <b>the paused count is the only steady grey mark in the sidebar</b>, and the grey itself says paused: nothing beside it competes for that tone.</p>
    <div class="tools"><button type="button" id="freeze" aria-pressed="false">Stop the working ring</button></div>
    <div class="stackt">${P_DESK.map((s) => pSidebars(s)).join("")}</div>
  </section>

  <section>
    <h2>On the card footer</h2>
    <p>The Paused footer as CardStatusBar draws it: a 12px glyph and a 12px label, both in fg-faint, under a divider. Today it is CirclePause. This is where the bars are smallest, and where they have to stay two bars rather than one smudge.</p>
    <div class="stackt">${P_DESK.map((s) => pFooters(s)).join("")}</div>
  </section>

  <section>
    <h2>The four settings</h2>
    <p>Each one at 64 beside the working ring it is drawn from, then the three agent counts in a row at 16 and at 12: envelope, ring, paused.</p>
    ${pDirections()}
  </section>

  <section>
    <h2>Down the sizes</h2>
    <p>One mark alone, from the 12px floor to 40, on all four grounds. The phone and the website have no paused glyph yet, so they draw it in their own rest grey. The working ring is held still for comparison. The pause button sits at the bottom of each table, because it is the drawing this one must not be taken for.</p>
    <div class="stackt">${P_ALL.map((s) => pLadder(s)).join("")}</div>
  </section>

  <section>
    <h2>Beside the pause button</h2>
    <p>The drawing is very close to the pause button, <b>control-pause-idle</b>, brought onto the indicator ring. The set has rejected that drawing twice. In July, d7 tried it as the idle mark and was rejected because "a pause ring reads as a control, never as an idle agent with something waiting". The pause button was also briefly set at r 9 and moved back because it rendered small. Neither ruling applies here. d7 needed the mark to mean "finished, something here for you", and a pause sign cannot say that. This mark means paused, so the pause sign is the point. The button keeps its r 10.</p>
    <p>At true size the pixel measure puts every setting 0.51 to 0.62 from the button (under Measured), about as far as from the envelope. Almost all of that is the button's larger ring, r 10 against r 9, which moves every outline pixel. Drawn at one scale they are the same sign, so the number confirms the size difference, not a difference in shape. What separates them is <b>where they sit and how they are drawn</b>. The button is a 20px target at r 10, in a header, beside a spinner. This mark is 16 or 12, on the 18 keyline, in grey, still, with a number beside it, in a sidebar row or a card footer. The two never share a surface.</p>
    <div class="stackt">${P_DESK.map((s) => pButtons(s)).join("")}</div>
  </section>

  <section>
    <h2>Pixel truth</h2>
    <p>Each mark rasterized at 12, 14, 15 and 16 and enlarged eight times, in the desktop's paused grey. The 12 column is the footer. Look at the gap between the two bars there: at 1.2px (A) and 1px (B) it is the thinnest thing in the mark.</p>
    <div class="zoom">${pZooms.map(({ g, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${g.label}: pixel-truth enlargement of the working ring, CirclePause, the four paused settings and the pause button, at 12, 14, 15 and 16 pixels"></figure>`).join("")}</div>
  </section>

  <section>
    <h2>Measured</h2>
    <p>The bars are inside the outline, so the gate's pixel-lattice check never reads them. These are review numbers. Display scaling changes them a lot: the desktop runs at 1x, 1.25x, 1.5x and 2x, and no one setting is sharp at all four.</p>
    <div class="m-grid">${pSpans()}${pSoftness()}</div>
    <div class="m-grid">${P_DIST.map(pDistanceTable).join("")}</div>
  </section>

  <section>
    <h2>The manifest entry</h2>
    <p>What activity.json carries for agent-paused, read from the lib's own manifest(). <b>state</b> is a new value, paused, as terminal-new has action. <b>tone</b> is rest, the consumer's muted grey, which is what the desktop draws it in. <b>silhouette</b> is ring, the working ring's family. The floor is 12, from the agent- prefix, and it is static.</p>
    <pre>${esc(JSON.stringify(P_ENTRY, null, 2))}</pre>
  </section>

  <section>
    <h2>Signed off, 2026-12-06</h2>
    <p>The owner signed off with no picks of their own, so both decisions took this page's recommendation: <b>C, on-12</b>, and <b>the manifest entry as written</b>.</p>
    <p><b>Shipped in 2.18.0.</b> C was promoted into the set the same day and shipped as <code>assets/activity/agent-paused.svg</code>, with the entry above in activity.json.</p>
    <p><b>Superseded 2026-12-06</b> by round 2, <code>exploration/activity/paused-16.html</code>. The #1366 branch draws this mark at 16 on the card footer as well as in the sidebar, and C's bars blur at 16 on a 1x display. Round 2 reopened D (on-16) on that new information and shipped it. This page stays as round 1's record, as signed off.</p>
    <ol class="dec">
      <li><b>The bars: C, on-12</b><p>A is the canvas as drawn. B gives the bars the ring's own weight, spaced like lucide's pause sign. C is B with the gap widened to 4, so every edge is a whole pixel at 12. D gives heavier bars, with every edge a whole pixel at 16.</p><p class="rec">Recommended: C. A and B blur into one block at 12 on a 1x display, so they fail the footer. C is the only setting that stays two clean bars there, with a 2px gap, and it is also sharp at 12 on 2x and at 16 on 1.5x, the common Windows setting. Its bars weigh what the ring weighs, so it reads as the ring's own hand. The cost: at 16 on 1x and 2x its bar edges are soft and the sign sits a little loose. D is the other real choice. It is sharp at 16 on 1x and 2x and draws almost the envelope's ink (0.98), but its bars soften at 12. Pick D if the sidebar at 16 matters more than the footer at 12.</p></li>
      <li><b>The manifest entry: as written above, picked</b><p>state paused, tone rest, silhouette ring, floor 12, static.</p><p class="rec">Recommended: as written. A consumer reads file, reducedMotion and minPx, and the rest names it plainly.</p></li>
    </ol>
  </section>

  <footer>Generated by scripts/gen-activity.mjs from scripts/lib/activity.mjs (PAUSED_BARS, PAUSED_CANDIDATES). The sidebar and footer chrome are read off kangentic's SidebarActivityCounts.tsx, ProjectListItem.tsx and task-card-view.tsx. CirclePause is lucide-react's, as the desktop installs it.</footer>
</div>
<script>
{
  const btn = document.getElementById("freeze");
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(on));
    document.body.classList.toggle("frozen", on);
  });
}
</script>
`;
await writeFile(join(OUT, "paused.html"), pPage);
console.log(`Wrote the paused round (${P_ROWS.length} settings) -> exploration/activity/paused.html + _paused-zoom-*.png`);

// ---------------------------------------------------------------------------
// THE PAUSED ROUND 2, 2026-12-06 (branding #28). Signed off and shipped: row A,
// on-16, is PAUSED_DEFAULT. This section writes nothing to assets/ itself.
//
// Round 1 picked on-12 because the card footer drew the mark at 12. The #1366
// worktree now draws it at 16 on the footer as well as in the sidebar, and the
// owner saw on-12's bars blur there in use. PAUSED_16_CANDIDATES records why.
// This page leaves paused.html as round 1's signed-off record and borrows its
// chrome: the sidebar and footer mocks, the ladder, the tables. The "before"
// row is what 2.18.0 shipped; the selected row is held to the shipped mark,
// field for field, below.
//
// Two pixel views, because they rasterize differently. The x8 sheets are librsvg
// (sharp), as every activity sheet is. The live sheet draws each mark into a
// canvas at its device size IN THE VIEWER'S BROWSER and enlarges that canvas
// without smoothing, so it shows Chromium's own rasterizer, the one the desktop
// draws with, at 1x, 1.25x, 1.5x and 2x whatever the viewer's display is.
// ---------------------------------------------------------------------------

const P2_LETTERS = ["Now", "A", "B", "C", "D"];
const P2_ROWS = PAUSED_16_CANDIDATES.map((c, i) => ({ ...c, letter: P2_LETTERS[i], bars: PAUSED_BARS[c.id], mark: pMark(c) }));
P2_ROWS.noLead = true;
// The guard: the selected row must BE the shipped mark, field for field, so the
// page cannot show an A that differs from assets/activity/agent-paused.svg.
{
  const picked = P2_ROWS.find((r) => r.selected);
  const live = shipped("agent-paused");
  if (!picked || !live) throw new Error("paused round 2: no selected setting, or agent-paused is not in d1");
  for (const k of Object.keys(picked.mark)) {
    if (picked.mark[k] !== live[k]) throw new Error(`paused round 2: ${picked.id}'s ${k} differs from the shipped agent-paused`);
  }
}
const P2_SIZE_NOTES = { 16: "sidebar, footer", 12: "floor", 20: "button" };

const P2_ZOOM_ROWS = [
  { id: "agent-idle", mark: IDLE },
  { id: "agent-working", mark: WORKING },
  { id: "terminal-idle", mark: TERMINAL_IDLE },
  ...P2_ROWS.map((r) => ({ id: `${r.letter}. ${r.id}`, mark: r.mark })),
];
const p2Zooms = [];
for (const g of P_DESK) p2Zooms.push({ g, png: await qZoom(g, P2_ZOOM_ROWS, "paused16") });

// The live sheet's data: each mark as a standalone svg in a hex tone (a canvas
// resolves no currentColor), per desktop ground. Everything held still.
const P2_LIVE_SCALES = [
  { css: 16, dpr: 1, zoom: 8, note: "the owner's display" },
  { css: 16, dpr: 1.25, zoom: 6, note: "" },
  { css: 16, dpr: 1.5, zoom: 5, note: "" },
  { css: 16, dpr: 2, zoom: 4, note: "" },
  { css: 12, dpr: 1, zoom: 8, note: "the floor" },
];
const p2Live = P_DESK.map((g) => ({
  label: g.label,
  bg: g.panel,
  fg: g.fg,
  soft: g.soft,
  rows: P2_ZOOM_ROWS.map((r) => {
    const tone = r.mark.id === "agent-paused" ? g.muted : toneOf(g, r.mark);
    return { id: r.id, svg: markSvg(r.mark, { size: 24, resting: true }).replace(/currentColor/g, tone) };
  }),
}));

const P2_DIST = [await pDistance(12, P2_ROWS), await pDistance(16, P2_ROWS)];
const p2Head = pPage.slice(0, pPage.indexOf('<div class="wrap">')).replace("<title>Agent paused mark</title>", "<title>Agent paused mark at 16px</title>");

const p2Page = `${p2Head.replace(
  "</style>",
  `.live { display: grid; gap: 16px; }
.live-tile { background: var(--t-bg); color: var(--t-fg); border-radius: 8px; padding: 16px; overflow-x: auto; }
.live table { border-collapse: collapse; font-family: var(--mono); font-size: 12px; }
.live th, .live td { padding: 6px 14px 6px 0; text-align: left; font-weight: 400; vertical-align: middle; color: var(--t-soft); white-space: nowrap; }
.live tbody th { color: var(--t-fg); }
.live thead th span { display: block; font-size: 10px; }
.live canvas { display: block; image-rendering: pixelated; }
</style>`,
)}
<div class="wrap">
  <header>
    <span class="eyebrow">Activity marks, branding #28, follow-up to #27</span>
    <h1>Agent paused mark at 16px</h1>
    <p class="lede">agent-paused shipped in 2.18.0 with its bars set for 12px. Kangentic now draws it at <b>16px in both places it appears</b>, the sidebar's paused count and the card's Paused footer, and at 16 its bars blur. This page redraws the bars for 16. The ring stays the same: agent-working's ring, r 9, stroke 2.</p>
    <p class="lede"><b>Why round 1's pick changes.</b> Round 1 picked the 12px setting because the card footer drew the mark at 12. The #1366 branch has since moved the footer to 16 (task-card-view.tsx:488, which says the bars "were hard to make out at the 12 of the footer's other icons"). The sidebar count was already 16 (SidebarPausedCount.tsx:65). Nothing on that branch draws agent-paused at 12, so 12 is now only the manifest floor: the mark has to survive it, but nobody sees it there. The owner saw the blur on a 1x display. This is the cost round 1 accepted, and it no longer pays for anything.</p>
    <p class="lede"><b>The lattice.</b> At 16px on a 1x display, one pixel is 1.5 units. A pair of bars centred on x 12 lands every edge on a whole pixel only when the gap is 3 or 6, the width is 1.5 or 3, and the height is 6, 9 or 12. A to D are the usable points on that lattice. Each changes one thing from the shipped mark (<b>Now</b>).</p>
    <p class="lede"><b>Shipped: A.</b> This page was written while on-12 was the shipped mark, so "Now" and "the shipped bars" below mean on-12, as 2.18.0 shipped it. A, on-16, was signed off and now ships as <code>assets/activity/agent-paused.svg</code>. The generator holds row A to that file, field for field.</p>
  </header>

  <section>
    <h2>Beside its neighbours, pixel by pixel</h2>
    <p>The owner's capture, rebuilt: the envelope, the working ring and the terminal, then each paused setting, rasterized at its true size and enlarged eight times without smoothing. Everything is held still. Look at the 16 column. Every 2-unit stroke is 1.33px wide at 16, so no outline in the row is fully sharp: the ring's sides score the same softness as the shipped bars (Measured). The difference is coverage. The shipped bars are 1.33px wide, so each one spreads over two columns at about two thirds strength, in the grey that is already the quietest tone in the row. A's bars are 2px, two fully covered columns each, so they draw at full strength.</p>
    <div class="zoom">${p2Zooms.map(({ g, png }) => `<figure><img src="data:image/png;base64,${png.toString("base64")}" alt="${g.label}: pixel enlargement of the envelope, the working ring, the terminal and the five paused settings at 12, 14, 15 and 16 pixels"></figure>`).join("")}</div>
    <p>Those sheets are rasterized by librsvg. The sheet below is drawn by <b>your browser</b>: each mark is painted into a canvas at its device-pixel size, then enlarged. That is Chromium's own rasterizer, the one the desktop app uses, at 16px on 1x, 1.25x, 1.5x and 2x displays, and at the 12px floor.</p>
    <div class="live" id="live"></div>
  </section>

  <section>
    <h2>In the sidebar</h2>
    <p>Project rows as ProjectListItem draws them, at true size, with the paused count after the idle and working counts in fg-muted (SidebarPausedCount). The kangentic row shows all four indicators at once. Below each panel, that row is repeated at 2x.</p>
    <div class="tools"><button type="button" id="freeze" aria-pressed="false">Stop the working ring</button></div>
    <div class="stackt">${P_DESK.map((s) => pSidebars(s, P2_ROWS)).join("")}</div>
  </section>

  <section>
    <h2>On the card footer, at 16</h2>
    <p>The Paused footer as the #1366 branch draws it: the mark at 16 and a 12px label, both in fg-faint, under a divider.</p>
    <div class="stackt">${P_DESK.map((s) => pFooters(s, P2_ROWS, 16)).join("")}</div>
  </section>

  <section>
    <h2>The five settings</h2>
    <p>Each one at 64 beside the working ring it comes from, then the three agent counts in a row at 16 and at 12: envelope, ring, paused.</p>
    ${pDirections(P2_ROWS)}
  </section>

  <section>
    <h2>Down the sizes</h2>
    <p>Each mark on its own, from the 12px floor up to 40, on all four grounds. The pause button sits at the bottom of each table. It is the drawing this mark must not be mistaken for.</p>
    <div class="stackt">${P_ALL.map((s) => pLadder(s, P2_ROWS, P2_SIZE_NOTES)).join("")}</div>
  </section>

  <section>
    <h2>Beside the pause button</h2>
    <p><b>control-pause-idle</b> appears in the owner's capture for reference. Its bars also look soft at 16, but 16 is not its size. The pause button is a 20px target, and its interior is hinted for 20: every bar edge is placed with <span class="mono">CTRL = VIEW / CONTROL_RENDER_PX</span> so it lands on a device pixel at that size. Redrawing it for 16 would soften it where it actually draws. It stays as it is (decision 3).</p>
    <div class="stackt">${P_DESK.map((s) => pButtons(s, P2_ROWS)).join("")}</div>
  </section>

  <section>
    <h2>Measured</h2>
    <p>The bars sit inside the outline, so the gate's pixel-lattice check never reads them. These numbers are for review only. Softness scores straight edges and cannot see corners. A 1-unit corner radius greys the corner pixels of a 2px bar at 16, which is why C exists and why it has to be judged on the pixel sheets. Ink is measured against the envelope beside the mark in the row.</p>
    <div class="m-grid">${pSpans(P2_ROWS)}${pSoftness(P2_ROWS)}</div>
    <div class="m-grid">${P2_DIST.map(pDistanceTable).join("")}</div>
  </section>

  <section>
    <h2>Signed off, 2026-12-06</h2>
    <p>The owner signed off with no picks of their own, so every decision took this page's recommendation: <b>1A, 2 round, 3 leave the button, 4 the manifest entry unchanged, 5 the ring stays r 9</b>. Decision 5 came up in review: the paused ring felt smaller than the green working ring beside it. The two rings are the same geometry, r 9 and 13.3px of ink at 16. The paused ring feels smaller because it is grey, not bright green, and because its bars fill the centre. r 10 is the pause button and fails the indicator keyline, and r 9.5 is off the pixel lattice, so the ring stays. A's 2px bars and the app's choice of grey carry the weight. The build promoted on-16 to <span class="mono">PAUSED_DEFAULT</span> the same day.</p>
    <p>Checked against the running #1366 preview on 2026-12-06, at dpr 1: it consumes the shipped bytes through ActivityMark at 16 in zinc-400, and its pixels match the Now row on the sheets above. The blur was the geometry, not the integration. The "at 2x" strips under each sidebar panel use CSS zoom, so they draw at 32px.</p>
    <ol class="dec">
      <li><b>The bars at 16</b><p>Now: the shipped bars, edges on whole pixels at 12. A: 3 wide, 3 apart, 9 tall, the owner's measured candidate and round 1's D. B: the same lattice with 1.5-wide bars, so they weigh what the ring weighs. D: edges on multiples of 3, sharp at 16 on 1x, 1.5x and 2x.</p><p class="rec">Recommended: A. It is the only setting where both bars are solid 2px columns with a 2px gap at 16 on 1x and 2x, so the bars draw at full strength instead of as two-thirds-grey smears. Its ink is 0.98 of the envelope's at 16, against the shipped mark's 0.85, so the paused count weighs what the idle count beside it weighs. It is also sharp at 16 on 2x. It is soft at 1.25x (0.50), and at 1.5x it ties with C as the softest of the five (1.00), with every bar edge half a pixel off. Both are common Windows laptop settings. The owner's display is 1x, and the shipped bars are the ones that are sharp at 1.5x. Round 1 rejected it for two reasons. The first was that the footer drew at 12, and the #1366 branch has dropped that. The second still holds: the bars are 2px against the ring's 1.33px stroke, so the inside is heavier than the outline. That is the accepted cost. B answers that cost and is crisp at 16: two 1px bars, a little lighter than the ring. But at the 12px floor its 0.75px bars and 1.5px gap merge into one grey block, which is the failure round 1 rejected A and B for. D is the only setting sharp at 16 on 1x, 1.5x and 2x, but at 16 its bars sit 0.67px inside the ring and run into it, so the sign reads as a barred circle.</p></li>
      <li><b>The bar corners</b><p>Round, as every bar in the set is (the pause button's too), or square, as C draws them. This only applies if A is picked.</p><p class="rec">Recommended: round. Look at the 16 column of both pixel sheets: the round corner only lightens the corner pixels of each 2 by 6 bar, and A and C both read as two solid columns. You have to look for the difference at true size. Square corners would be the first in a set drawn with round caps and joins.</p></li>
      <li><b>The pause button</b><p>Leave control-pause-idle and control-pause-working as they are.</p><p class="rec">Recommended: leave them. The button is drawn at 20, and its bars are hinted for 20. If it ever draws at 16, that is a change for the button's own round.</p></li>
      <li><b>The manifest entry</b><p>Unchanged apart from the bars: state paused, tone rest, silhouette ring, floor 12, static.</p><p class="rec">Recommended: keep the floor at 12. A stays two bars there, softer: at 12 on 1x its bars are each one full column with a quarter-strength column on each side, so the 1.5px gap reads as a dimmer band rather than an empty one (the 12 column of the live sheet). Of the five, only B fails the floor. Agent marks already draw at 12 in the activity reason tip, so a paused reason there would draw at 12 too.</p></li>
      <li><b>The ring's size: stays r 9</b><p>Raised in review: the paused ring feels smaller than the working ring. It is the same circle, so the difference is tone and fill, not size.</p><p class="rec">Picked: keep r 9. r 10 is control-pause-idle's ring and fails the indicator keyline (3..21); r 9.5 puts the outline off the integer lattice. Both are gate failures, and neither was drawn.</p></li>
    </ol>
  </section>

  <footer>Generated by scripts/gen-activity.mjs from scripts/lib/activity.mjs (PAUSED_BARS, PAUSED_16_CANDIDATES). The sidebar and footer sizes are read from the kangentic #1366 branch, SidebarPausedCount.tsx and task-card-view.tsx. Round 1's signed-off page is exploration/activity/paused.html, unchanged.</footer>
</div>
<script>
{
  const btn = document.getElementById("freeze");
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(on));
    document.body.classList.toggle("frozen", on);
  });
}
{
  const GROUNDS = ${JSON.stringify(p2Live)};
  const SCALES = ${JSON.stringify(P2_LIVE_SCALES)};
  const root = document.getElementById("live");
  const load = (svg) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  (async () => {
    for (const g of GROUNDS) {
      const tile = document.createElement("div");
      tile.className = "live-tile";
      tile.style.cssText = "--t-bg:" + g.bg + ";--t-fg:" + g.fg + ";--t-soft:" + g.soft;
      const head = SCALES.map((s) => "<th>" + s.css + "px at " + s.dpr + "x<span>" + (s.css * s.dpr) + " device px, x" + s.zoom + (s.note ? ", " + s.note : "") + "</span></th>").join("");
      tile.innerHTML = '<table><thead><tr><th>' + g.label + ', drawn by this browser</th>' + head + '</tr></thead><tbody></tbody></table>';
      const body = tile.querySelector("tbody");
      for (const r of g.rows) {
        const tr = document.createElement("tr");
        tr.innerHTML = "<th>" + r.id + "</th>";
        for (const s of SCALES) {
          const d = Math.round(s.css * s.dpr);
          // The svg's own size is the device size, so the browser rasterizes the
          // vector there rather than resampling a 24px bitmap.
          const img = await load(r.svg.replace('width="24" height="24"', 'width="' + d + '" height="' + d + '"'));
          const c = document.createElement("canvas");
          c.width = d; c.height = d;
          c.style.width = d * s.zoom + "px"; c.style.height = d * s.zoom + "px";
          const ctx = c.getContext("2d");
          ctx.fillStyle = g.bg; ctx.fillRect(0, 0, d, d);
          ctx.drawImage(img, 0, 0, d, d);
          const td = document.createElement("td");
          td.appendChild(c);
          tr.appendChild(td);
        }
        body.appendChild(tr);
      }
      root.appendChild(tile);
    }
  })();
}
</script>
`;
await writeFile(join(OUT, "paused-16.html"), p2Page);
console.log(`Wrote the paused round 2 (${P2_ROWS.length} settings) -> exploration/activity/paused-16.html + _paused16-zoom-*.png`);
