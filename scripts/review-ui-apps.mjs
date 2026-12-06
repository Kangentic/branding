// review-ui-apps.mjs - the Design review page for the app marks (branding #26):
// Desktop, Mobile and Website, bare and on the rust disc. Signed off
// 2026-12-06; the page is kept so it regenerates from the shipped lib, and so a
// later round on these marks starts from it.
//
// Run through `node scripts/gen-ui.mjs --review`. Writes exploration/ui/apps.html
// and the tiles under exploration/ui/apps/ (NOT shipped; exempt from byte
// determinism). Every candidate is drawn by lib/ui-glyphs.mjs, so the code that
// would ship a mark is the code that draws it here. This file declares no geometry.
//
// Pixel truth rasterizes FIRST, in its own sharp pipeline, then nearest-upscales
// in another: one-step resize re-renders the vector and shows no pixels
// (activity-icon-geometry.md). A tile captioned "16 at 2x" is a 32 device-px raster.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { CREAM, INK, INK_SOFT, PANEL, RUST } from "./lib/mark.mjs";
import { DPRS, STROKE, VIEW, strokeCoverage } from "./lib/activity.mjs";
import {
  APP_CANDIDATES,
  APP_PICKS,
  CANVAS_DRAFT,
  LOCKUP_FILL,
  LOCKUP_FILLS,
  LOCKUP_SCALE,
  LOCKUP_SCALES,
  LOCKUP_VIEW,
  PHONE_BODIES,
  PHONE_DETAIL_CANDIDATES,
  appCandidate,
  phoneDetailHintY,
  phoneGlyph,
  canvasDraftLockupSvg,
  lockupCoord,
  lockupSvg,
} from "./lib/ui-glyphs.mjs";

// The page's recommendation on each decision, which since sign-off is what
// ships: it is READ from the lib's shipped picks rather than restated, so the
// page cannot disagree with assets/ui/ and resources/web/. Read by every
// section, so the hero, the in-place mocks and the decision list cannot
// disagree with each other either.
// Round 2 (2026-12-06): the owner read round 1's phone as skinny, then asked
// that desktop and mobile stay clearly apart when small. The phone split into
// body (decision 3) and detail (decision 4); round 1 had recommended the
// 10-wide body with a home bar.
const REC = {
  ...APP_PICKS,
  fill: LOCKUP_FILL,
  scale: LOCKUP_SCALES.find((x) => x.s === LOCKUP_SCALE).id,
};
const APPS = [
  { key: "desktop", name: "Desktop", domain: "desktop.kangentic.com", n: 2 },
  { key: "mobile", name: "Mobile", domain: "mobile.kangentic.com", n: 3 },
  { key: "website", name: "Website", domain: "kangentic.com", n: 5 },
];
// Signed off by the owner on this date, every decision on the page's
// recommendation (the owner named no picks of their own). null while in review.
const SIGNED_OFF = "2026-12-06";
const N_DETAIL = 4;
const N_KEYLINE = 6;
const N_FILL = 7;
const N_SCALE = 8;
const N_FILES = 9;
const letter = (i) => String.fromCharCode(65 + i);
// "2A, 3G, 4B": the recommended glyph labels, derived so no caption can go stale.
const recLabel = (app) => {
  const a = APPS.find((x) => x.key === app);
  return `${a.n}${letter(APP_CANDIDATES[app].findIndex((c) => c.id === REC[app]))}`;
};
const recDetailLabel = () => `${N_DETAIL}${letter(PHONE_DETAIL_CANDIDATES.findIndex((d) => d.id === REC.mobileDetail))}`;
const recFillLabel = () => `${N_FILL}${letter(LOCKUP_FILLS.findIndex((f) => f.id === REC.fill))}`;
const recScaleLabel = () => `${N_SCALE}${letter(LOCKUP_SCALES.findIndex((s) => s.id === REC.scale))}`;

// Umami's two themes, approximated from its UI (not a capture). The badge and
// row tints matter: a knockout lockup shows whatever ground sits behind it.
const UMAMI = {
  light: { id: "light", bg: "#ffffff", panel: "#fafafa", fg: "#1f1f1f", soft: "#6f6f6f", edge: "#e5e5e5", hover: "#f2f2f2", sel: "#e8e8e8" },
  dark: { id: "dark", bg: "#141414", panel: "#1c1c1c", fg: "#ededed", soft: "#9b9b9b", edge: "#2e2e2e", hover: "#242424", sel: "#2f2f2f" },
};
// Stand-ins for the referrer favicons Umami fetches from DuckDuckGo: full-bleed
// rounded squares in ordinary favicon colors. Generic on purpose, no brand.
const REFERRERS = [
  { name: "news.example", bg: "#d14b2f", ch: "n" },
  { name: "search.example", bg: "#2f7d4f", ch: "s" },
  { name: "forum.example", bg: "#e07b1a", ch: "f" },
  { name: "video.example", bg: "#2b2b2b", ch: "v" },
];

const b64 = (buf) => buf.toString("base64");
const svgUri = (svg) => `data:image/svg+xml;base64,${b64(Buffer.from(svg))}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const scaleOf = (id) => LOCKUP_SCALES.find((x) => x.id === id).s;
// The recommended phone is the recommended body carrying the recommended
// detail: one pick from each of two decisions, not a candidate of its own.
const recBodyId = () => appCandidate("mobile", REC.mobile).bodyId;
const recBody = (app) => (app === "mobile" ? phoneGlyph(recBodyId(), REC.mobileDetail) : appCandidate(app, REC[app]).body());
const recHint = (app) => {
  const c = appCandidate(app, REC[app]);
  return app === "mobile" ? { x: c.hint.x, y: [...c.hint.y, ...phoneDetailHintY(recBodyId(), REC.mobileDetail)] } : c.hint;
};

// Ink distance: the alpha that differs over the alpha either covers, the same
// formula gen-activity.mjs scores the amber marks with. 0 identical, 1 disjoint.
// It counts pixels, so it cannot see a shared gestalt (two boxes with a bar)
// that sits in different pixels; the aspect columns beside it are for that.
const inkDistance = (a, b) => {
  let diff = 0;
  let union = 0;
  for (let i = 0; i < a.length; i++) {
    diff += Math.abs(a[i] - b[i]);
    union += Math.max(a[i], b[i]);
  }
  return diff / union;
};
async function glyphAlpha(body, px) {
  const svg = lockupSvg(body, { s: scaleOf(REC.scale), size: px, disc: "none", glyph: "#ffffff" });
  const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const a = new Float64Array(px * px);
  for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3] / 255;
  return a;
}
// The ink box's width over height, read off a 96px raster (alpha over half).
async function inkAspect(body) {
  const px = 96;
  const a = await glyphAlpha(body, px);
  let x0 = px, x1 = -1, y0 = px, y1 = -1;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    if (a[y * px + x] <= 0.5) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return (x1 - x0 + 1) / (y1 - y0 + 1);
}
const recLockup = (app, opts = {}) => lockupSvg(recBody(app), { s: scaleOf(REC.scale), fill: REC.fill, ...opts });

// ---------------------------------------------------------------------------
// Pixel truth.
// ---------------------------------------------------------------------------

/** Rasterize at `device` px, flatten on a ground, then nearest-upscale to `display`. */
async function pixelTile(svgAtDevice, device, display, ground) {
  const raw = await sharp(Buffer.from(svgAtDevice)).png().toBuffer();
  const flat = await sharp(raw).flatten({ background: ground }).png().toBuffer();
  const zoom = await sharp(flat).resize(display, display, { kernel: "nearest" }).png().toBuffer();
  return `data:image/png;base64,${b64(zoom)}`;
}

/** The bare glyph with an explicit hex (never rasterize currentColor). */
const bareRasterSvg = (body, px, color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}" width="${px}" height="${px}" fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** The lockup rasterized at `device` px. */
const lockupAt = (body, device, opts) => lockupSvg(body, { ...opts, size: device });

// The 64 PNG as the browser would get it, then downscaled to 16 device px.
// sharp's lanczos3 stands in for the browser's resampler, so this tile is an
// approximation; the live <img> beside it is the real thing in your browser.
async function downscaledTile(svg64, device, display, ground) {
  const raw = await sharp(Buffer.from(svg64)).png().toBuffer();
  const small = await sharp(raw).resize(device, device, { kernel: "lanczos3" }).png().toBuffer();
  const flat = await sharp(small).flatten({ background: ground }).png().toBuffer();
  const zoom = await sharp(flat).resize(display, display, { kernel: "nearest" }).png().toBuffer();
  return `data:image/png;base64,${b64(zoom)}`;
}

// ---------------------------------------------------------------------------
// Inline renderers (true size, the reviewer's own browser and display).
// ---------------------------------------------------------------------------

const bareInline = (body, px) =>
  `<svg viewBox="0 0 ${VIEW} ${VIEW}" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const img = (svg, px, alt = "") => `<img src="${svgUri(svg)}" width="${px}" height="${px}" alt="${esc(alt)}">`;

const SIZES = [16, 24, 32];
function strip(t, body, lockup) {
  const cells = SIZES.map((s) => `<figure class="sw"><span class="glyph">${bareInline(body, s)}</span><figcaption>${s}</figcaption></figure>`).join("");
  const locks = SIZES.map((s) => `<figure class="sw">${img(lockup, s)}<figcaption>${s}</figcaption></figure>`).join("");
  return `<div class="tile t-${t.id}"><div class="row">${cells}<span class="sep"></span>${locks}</div></div>`;
}

// ---------------------------------------------------------------------------
// Umami, approximated: the Apps list, the app picker, a board panel badge, and
// the referrer list the marks sit beside.
// ---------------------------------------------------------------------------

const referrerIcon = (r) =>
  `<span class="ref-ico" style="background:${r.bg}">${r.ch}</span>`;

function umami(t, iconFor, { title } = {}) {
  const rows = APPS.map(
    (a, i) =>
      `<div class="u-row${i === 1 ? " is-hover" : ""}">${iconFor(a.key, t)}<b>${a.name}</b><span>${a.domain}</span></div>`,
  ).join("");
  const picker = APPS.map(
    (a, i) => `<div class="u-opt${i === 0 ? " is-sel" : ""}">${iconFor(a.key, t)}<span>${a.name}</span></div>`,
  ).join("");
  const refs = REFERRERS.map((r, i) => `<div class="u-ref">${referrerIcon(r)}<span>${r.name}</span><i>${[412, 233, 97, 41][i]}</i></div>`).join("");
  return `<div class="umami u-${t.id}">
    ${title ? `<div class="u-cap">${title}</div>` : ""}
    <div class="u-grid">
      <div class="u-panel"><div class="u-h">Apps</div>${rows}</div>
      <div class="u-panel"><div class="u-h">App picker</div>${picker}</div>
      <div class="u-panel"><div class="u-h">Board panel</div>
        <div class="u-badges">${APPS.map((a) => `<span class="u-badge">${iconFor(a.key, t)}${a.name}</span>`).join("")}</div>
        <div class="u-h u-h2">Referrers, on Website</div>${refs}</div>
    </div>
  </div>`;
}

const iconRec = (app) => img(recLockup(app, { id: `m-${app}` }), 16, "");
const iconDraft = (app) => img(canvasDraftLockupSvg(app), 16, "");
// Umami today: a grey placeholder for the two subdomains DuckDuckGo knows
// nothing about, and the real favicon (F4k) for kangentic.com.
const GREY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="16" height="16"><circle cx="11" cy="11" r="11" fill="#9e9e9e"/><path d="M9 7l4 4l-4 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;

// ---------------------------------------------------------------------------
// The softness matrix: how hard the straight strokes land at 16 CSS px, per
// display scaling, for a lockup scale. Mean of the candidates' declared hints.
// SVG re-rasterizes at device resolution, so this is what an SVG lockup gets.
// ---------------------------------------------------------------------------

function softness(s, cssPx, dpr, hints) {
  const coords = hints.flatMap((h) => [...h.x, ...h.y]);
  const vals = coords.map((c) => strokeCoverage(lockupCoord(c, s), cssPx * dpr, { view: LOCKUP_VIEW, stroke: STROKE * s }).softness);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// ---------------------------------------------------------------------------

export async function writeAppsReview(OUT) {
  await mkdir(OUT, { recursive: true });
  const L = UMAMI.light;
  const D = UMAMI.dark;
  const recCands = APPS.map((a) => recHint(a.key));

  // --- Hero: before and recommended, large and at 16 ---------------------------
  const heroBig = (svgFor) => APPS.map((a) => `<figure class="big">${img(svgFor(a.key), 64, `${a.name} mark`)}<figcaption>${a.name}</figcaption></figure>`).join("");

  // --- Glyph decisions (2, 3, 4) ----------------------------------------------
  async function candidateCard(app, c, i, n) {
    const body = c.body();
    const opts = { s: scaleOf(REC.scale), fill: REC.fill, id: `c-${app}-${c.id}` };
    const lock = lockupSvg(body, opts);
    const t16 = await pixelTile(lockupAt(body, 16, opts), 16, 128, L.bg);
    const t32 = await pixelTile(lockupAt(body, 32, opts), 32, 128, L.bg);
    const tb = await pixelTile(bareRasterSvg(body, 16, INK), 16, 128, CREAM);
    const tbd = await pixelTile(bareRasterSvg(body, 16, "#f3ede3"), 16, 128, "#1d1915");
    const tags = [];
    if (c.before) tags.push(`<span class="rej">before, ported</span>`);
    if (REC[app] === c.id) tags.push(`<span class="rec">recommended</span>`);
    if (c.round) tags.push(`<span class="rej">round ${c.round}</span>`);
    const tag = tags.join(" ");
    return `<div class="dir">
      ${tag}
      <div class="dir-idea">${n}${letter(i)} ${esc(c.idea)}</div>
      <p>${esc(c.note)}</p>
      ${strip({ id: "cream" }, body, lock)}
      ${strip({ id: "night" }, body, lock)}
      <div class="pix">
        <figure><img src="${t16}" width="128" height="128" alt=""><figcaption>disc, 16 at 1x</figcaption></figure>
        <figure><img src="${t32}" width="128" height="128" alt=""><figcaption>disc, 16 at 2x</figcaption></figure>
        <figure><img src="${tb}" width="128" height="128" alt=""><figcaption>bare, 16 at 1x</figcaption></figure>
        <figure><img src="${tbd}" width="128" height="128" alt=""><figcaption>bare, dark</figcaption></figure>
      </div>
    </div>`;
  }
  async function canvasCard(app) {
    const d16 = await pixelTile(canvasDraftLockupSvg(app, { size: 16 }), 16, 128, L.bg);
    const d32 = await pixelTile(canvasDraftLockupSvg(app, { size: 32 }), 32, 128, L.bg);
    const sizes = SIZES.map((s) => `<figure class="sw">${img(canvasDraftLockupSvg(app), s)}<figcaption>${s}</figcaption></figure>`).join("");
    return `<div class="dir">
      <span class="rej">before, as the canvas drew it</span>
      <div class="dir-idea">Relay #30 canvas</div>
      <p>22-unit disc, white stroke 1.8. Disc redrawn in RUST, correcting the canvas's #c0562e.</p>
      <div class="tile t-cream"><div class="row">${sizes}</div></div>
      <div class="tile t-night"><div class="row">${sizes}</div></div>
      <div class="pix">
        <figure><img src="${d16}" width="128" height="128" alt=""><figcaption>disc, 16 at 1x</figcaption></figure>
        <figure><img src="${d32}" width="128" height="128" alt=""><figcaption>disc, 16 at 2x</figcaption></figure>
      </div>
    </div>`;
  }
  const glyphSections = [];
  const glyphCopy = {
    desktop: "The canvas drew a monitor. A laptop is the other honest picture of where the desktop app runs.",
    mobile: "The owner's notes: on the canvas, <b>mobile needs some work</b>; on round 1's 10-wide phone, <b>kind of skinny</b>; and <b>desktop and mobile should look different enough from each other when small</b>. Those pull against each other: a wider phone is less skinny but closer to the monitor's proportion. So the phone is now two decisions, <b>its body here</b>, drawn bare so only the silhouette changes, and <b>its detail in 4</b>. Section 4 also measures every body and detail against the monitor.",
    website: "Outline, equator and one meridian lens, as the canvas drew it. The only question is how far the lens swings: at 16 a narrow lens sits within a pixel of the centre line.",
  };
  for (const a of APPS) {
    const cards = [await canvasCard(a.key)];
    for (const [i, c] of APP_CANDIDATES[a.key].entries()) cards.push(await candidateCard(a.key, c, i, a.n));
    glyphSections.push(`<section id="d${a.n}">
      <h2>${a.n}. ${a.name}${a.key === "mobile" ? ", the body" : ""}</h2>
      <p>${glyphCopy[a.key]} Each card: the bare glyph at 16, 24, 32 then the disc lockup (${REC.fill}, ${REC.scale}) at the same sizes, on cream and warm black; below, real pixels at x8.</p>
      <div class="dirs">${cards.join("")}</div>
    </section>`);
    if (a.key === "mobile") glyphSections.push(await detailSection());
  }

  // --- 4. The phone's detail, and how each phone stands apart from desktop ---------
  async function detailSection() {
    const bodyId = recBodyId();
    const cards = [];
    for (const [i, d] of PHONE_DETAIL_CANDIDATES.entries()) {
      const body = phoneGlyph(bodyId, d.id);
      const opts = { s: scaleOf(REC.scale), fill: REC.fill, id: `d-${d.id}` };
      const lock = lockupSvg(body, opts);
      const mon = recBody("desktop");
      const pair = async (px) => {
        const a = await pixelTile(lockupAt(mon, px, opts), px, 96, L.bg);
        const b = await pixelTile(lockupAt(body, px, opts), px, 96, L.bg);
        return `<figure><span class="pairpx"><img src="${a}" width="96" height="96" alt=""><img src="${b}" width="96" height="96" alt=""></span><figcaption>beside the monitor, 16 at ${px / 16}x</figcaption></figure>`;
      };
      cards.push(`<div class="dir">
        ${REC.mobileDetail === d.id ? `<span class="rec">recommended</span>` : ""}
        <div class="dir-idea">${N_DETAIL}${letter(i)} ${esc(d.idea)}</div>
        <p>${esc(d.note)}</p>
        ${strip({ id: "cream" }, body, lock)}
        ${strip({ id: "night" }, body, lock)}
        <div class="pix">${await pair(16)}${await pair(32)}</div>
      </div>`);
    }

    // Every body with every detail, against the desktop marks. The rows are a
    // measurement, not candidates: the picks are made in 3 and 4.
    const mon = recBody("desktop");
    const lap = appCandidate("desktop", "laptop").body();
    const monA = await glyphAlpha(mon, 16);
    const lapA = await glyphAlpha(lap, 16);
    const monAspect = await inkAspect(mon);
    const monGlobe = inkDistance(monA, await glyphAlpha(recBody("website"), 16));
    let minPhone = 1;
    const rows = [];
    for (const b of PHONE_BODIES) {
      const bodyCand = APP_CANDIDATES.mobile.find((c) => c.bodyId === b.id);
      const bodyLabel = `${APPS[1].n}${letter(APP_CANDIDATES.mobile.indexOf(bodyCand))}`;
      for (const [i, d] of PHONE_DETAIL_CANDIDATES.entries()) {
        const body = phoneGlyph(b.id, d.id);
        const pa = await glyphAlpha(body, 16);
        const asp = await inkAspect(body);
        const opts = { s: scaleOf(REC.scale), fill: REC.fill, id: "m" };
        const t = await pixelTile(lockupAt(body, 16, opts), 16, 64, L.bg);
        const isRec = b.id === recBodyId() && d.id === REC.mobileDetail;
        minPhone = Math.min(minPhone, inkDistance(pa, monA));
        rows.push(`<tr${isRec ? ' class="is-rec"' : ""}>
          <th>${bodyLabel} ${esc(b.note)}<span>${N_DETAIL}${letter(i)} ${esc(d.idea.toLowerCase())}${isRec ? ", recommended" : ""}</span></th>
          <td><span class="live">${img(lockupSvg(mon, opts), 16)}${img(lockupSvg(body, opts), 16)}</span></td>
          <td><img class="px" src="${t}" width="64" height="64" alt=""></td>
          <td>${asp.toFixed(2)}</td>
          <td>${(monAspect / asp).toFixed(2)}</td>
          <td>${inkDistance(pa, monA).toFixed(2)}</td>
          <td>${inkDistance(pa, lapA).toFixed(2)}</td>
        </tr>`);
      }
    }
    return `<section id="d${N_DETAIL}">
      <h2>${N_DETAIL}. Mobile, the detail inside</h2>
      <p>Drawn on the recommended body (${recLabel("mobile")}). The monitor carries its mark at the BOTTOM, its stand; a home bar puts the phone's mark there too, so at 16 the two read as a box with a bar under it. <b>A speaker slot puts the phone's mark at the top</b>, the opposite end, and that difference survives at 16 even where the proportions converge.</p>
      <div class="dirs">${cards.join("")}</div>
      <h3 class="sub">Desktop beside Mobile, measured at 16</h3>
      <p>Every body with every detail, next to the monitor. <b>Proportion</b> is the ink box's width over height (the monitor is ${monAspect.toFixed(2)}), and <b>monitor / phone</b> is how far apart the two proportions are: higher is more different, and it falls as the phone widens. <b>Ink distance</b> is the share of pixels that differ, as gen-activity scores the amber marks: the closest phone sits ${minPhone.toFixed(2)} from the monitor, against ${monGlobe.toFixed(2)} between the monitor and the globe, so no pairing here confuses pixel for pixel. It counts pixels, though, so it cannot see two boxes that share a gestalt in different pixels; that is why proportion and the detail's position carry the call.</p>
      <div class="scroll"><table class="dist">
        <thead><tr><th>body, detail</th><th>live at 16</th><th>16 at 1x, x4</th><th>proportion</th><th>monitor / phone</th><th>ink distance, monitor</th><th>ink distance, laptop</th></tr></thead>
        <tbody>${rows.join("")}</tbody>
      </table></div>
    </section>`;
  }

  // --- 5. The keyline ----------------------------------------------------------
  const keylineFig = APPS.map((a) => {
    const c = appCandidate(a.key, REC[a.key]);
    return `<figure class="kl"><svg viewBox="0 0 24 24" width="144" height="144" aria-hidden="true">
      <rect x="0" y="0" width="24" height="24" fill="var(--surface)"/>
      <rect x="3" y="3" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="0.12" stroke-dasharray="0.6 0.4"/>
      <g fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${c.body()}</g>
    </svg><figcaption>${a.name}: x ${Math.min(...c.hint.x)}..${Math.max(...c.hint.x)}</figcaption></figure>`;
  }).join("");

  // --- 6. Fill: cream vs knockout, on every Umami ground ------------------------
  const fillCards = [];
  for (const [i, f] of LOCKUP_FILLS.entries()) {
    const iconFor = (app) => img(lockupSvg(recBody(app), { s: scaleOf(REC.scale), fill: f.id, id: `f-${f.id}-${app}` }), 16, "");
    const tiles = [];
    for (const g of [L.bg, L.sel, D.bg, D.sel]) {
      tiles.push(await pixelTile(lockupAt(recBody("mobile"), 16, { s: scaleOf(REC.scale), fill: f.id, id: "t" }), 16, 96, g));
    }
    fillCards.push(`<div class="dir">
      ${REC.fill === f.id ? `<span class="rec">recommended</span>` : ""}
      <div class="dir-idea">${N_FILL}${letter(i)} ${esc(f.idea)}</div>
      <p>${esc(f.note)}</p>
      ${umami(L, iconFor)}
      ${umami(D, iconFor)}
      <div class="pix">${tiles.map((t, k) => `<figure><img src="${t}" width="96" height="96" alt=""><figcaption>${["light", "light, selected", "dark", "dark, selected"][k]}</figcaption></figure>`).join("")}</div>
    </div>`);
  }

  // --- 7. Proportion: three scales + the measured matrix --------------------------
  const scaleCards = [];
  for (const [i, sc] of LOCKUP_SCALES.entries()) {
    const lockFor = (app, size) => lockupSvg(recBody(app), { s: sc.s, fill: REC.fill, size, id: `s-${sc.id}-${app}` });
    const sizes = SIZES.map((s) => `<figure class="sw"><span class="trio">${APPS.map((a) => img(lockFor(a.key), s)).join("")}</span><figcaption>${s}</figcaption></figure>`).join("");
    const t1 = await pixelTile(lockFor("desktop", 16), 16, 128, L.bg);
    const t2 = await pixelTile(lockFor("desktop", 32), 32, 128, L.bg);
    const t3 = await pixelTile(lockFor("mobile", 16), 16, 128, L.bg);
    const t4 = await pixelTile(lockFor("website", 16), 16, 128, L.bg);
    scaleCards.push(`<div class="dir">
      ${REC.scale === sc.id ? `<span class="rec">recommended</span>` : ""}
      <div class="dir-idea">${N_SCALE}${letter(i)} ${esc(sc.idea)}</div>
      <p>${esc(sc.note)}</p>
      <div class="tile t-cream"><div class="row">${sizes}</div></div>
      <div class="tile t-night"><div class="row">${sizes}</div></div>
      <div class="pix">
        <figure><img src="${t1}" width="128" height="128" alt=""><figcaption>desktop, 16 at 1x</figcaption></figure>
        <figure><img src="${t2}" width="128" height="128" alt=""><figcaption>desktop, 16 at 2x</figcaption></figure>
        <figure><img src="${t3}" width="128" height="128" alt=""><figcaption>mobile, 16 at 1x</figcaption></figure>
        <figure><img src="${t4}" width="128" height="128" alt=""><figcaption>website, 16 at 1x</figcaption></figure>
      </div>
    </div>`);
  }
  const matrixRows = LOCKUP_SCALES.map((sc) => {
    const cells = DPRS.map((dpr) => {
      const v = softness(sc.s, 16, dpr, recCands);
      return `<td>${v.toFixed(2)}</td>`;
    }).join("");
    const total = DPRS.reduce((acc, dpr) => acc + softness(sc.s, 16, dpr, recCands), 0);
    return `<tr><th>${N_SCALE}${letter(LOCKUP_SCALES.indexOf(sc))} ${esc(sc.idea)}</th>${cells}<td><b>${total.toFixed(2)}</b></td></tr>`;
  }).join("");

  // --- 8. Files: SVG vs the 64 PNG, at 16 --------------------------------------
  const fileRows = [];
  for (const a of APPS) {
    const svg = recLockup(a.key, { id: `p-${a.key}` });
    const png64 = await sharp(Buffer.from(recLockup(a.key, { size: 64, id: "x" }))).png().toBuffer();
    const pngUri = `data:image/png;base64,${b64(png64)}`;
    const direct = await pixelTile(recLockup(a.key, { size: 16, id: "x" }), 16, 128, L.bg);
    const down = await downscaledTile(recLockup(a.key, { size: 64, id: "x" }), 16, 128, L.bg);
    fileRows.push(`<tr><th>${a.name}</th>
      <td><span class="live">${img(svg, 16)}<img src="${pngUri}" width="16" height="16" alt=""></span></td>
      <td><img class="px" src="${direct}" width="128" height="128" alt=""></td>
      <td><img class="px" src="${down}" width="128" height="128" alt=""></td></tr>`);
  }

  // --- The page -------------------------------------------------------------------
  // Content only, no document skeleton: the Artifact publish wraps the page
  // (the exploration/priority/meter.html precedent).
  const page = `<meta name="claude:viewport-fit-sides" content="cover">
<title>App marks review</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE work: a design review the owner signs off from pixels
   IDEA the brand's own review sheet: candidates as cards, real pixels under each
   PICTURE the three marks in Umami's Apps list, before and recommended
   COLOUR Warm Craft cream and ink, rust as the one accent, Umami greys inside the mocks
   TYPE Bricolage Grotesque headings, IBM Plex Sans body, Plex Mono captions
   LAYOUT header, hero mocks across, then one section per numbered decision */
:root { --display: "Bricolage Grotesque", Georgia, serif; --body: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; --mono: "IBM Plex Mono", ui-monospace, Consolas, monospace;
  --bg: ${CREAM}; --surface: ${PANEL}; --fg: ${INK}; --soft: ${INK_SOFT}; --rule: rgba(36,32,27,0.16); --accent: ${RUST}; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243,237,227,0.14); --accent: #e07a52; color-scheme: dark; } }
:root[data-theme="dark"] { --bg: #1d1915; --surface: #262019; --fg: #f3ede3; --soft: #b5a892; --rule: rgba(243,237,227,0.14); --accent: #e07a52; color-scheme: dark; }
* { box-sizing: border-box; min-width: 0; }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--body); font-size: 15px; line-height: 1.55; overflow-x: clip; }
.wrap { max-width: 1180px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(5vw, 16px, env(safe-area-inset-left, 0px)); padding-right: max(5vw, 16px, env(safe-area-inset-right, 0px)); display: grid; gap: 56px; }
header { display: grid; gap: 12px; max-width: 76ch; }
.eyebrow { font-family: var(--mono); font-size: 12px; color: var(--accent); }
h1 { font-family: var(--display); font-size: clamp(30px, 5vw, 44px); line-height: 1.05; letter-spacing: -0.02em; margin: 0; text-wrap: balance; }
h2 { font-family: var(--display); font-size: 26px; line-height: 1.1; margin: 0; }
p { margin: 0; }
.lede, section > p { color: var(--soft); max-width: 76ch; }
.lede b, section > p b { color: var(--fg); font-weight: 600; }
section { display: grid; gap: 18px; }
.hero { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr)); gap: 20px; }
.hero-col { display: grid; gap: 10px; align-content: start; }
.hero-col h3 { font-family: var(--mono); font-size: 13px; font-weight: 500; margin: 0; }
.bigs { display: flex; gap: 28px; flex-wrap: wrap; padding: 8px 0; }
.big { margin: 0; display: grid; justify-items: center; gap: 6px; font-family: var(--mono); font-size: 12px; color: var(--soft); }
.dirs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 28px 24px; }
.dir { display: grid; gap: 10px; align-content: start; }
.dir-idea { font-family: var(--display); font-size: 19px; line-height: 1.2; }
.dir p { font-size: 14px; color: var(--soft); }
.rec, .rej { font-family: var(--mono); font-size: 12px; }
.rec { color: var(--accent); font-weight: 500; }
.rej { color: var(--soft); }
.tile { border-radius: 8px; padding: 12px 14px; overflow-x: auto; }
.t-cream { background: ${CREAM}; color: ${INK}; box-shadow: inset 0 0 0 1px rgba(36,32,27,0.12); }
.t-night { background: #1d1915; color: #f3ede3; }
.row { display: flex; align-items: flex-end; gap: 14px; }
.sep { width: 1px; align-self: stretch; background: currentColor; opacity: 0.18; }
.sw { margin: 0; display: grid; justify-items: center; gap: 4px; }
.sw figcaption { font-family: var(--mono); font-size: 10px; opacity: 0.7; }
.sw img, .sw svg, .big img { display: block; }
.trio { display: flex; gap: 6px; }
.pix { display: flex; flex-wrap: wrap; gap: 10px; }
.pix figure { margin: 0; display: grid; gap: 4px; }
.pix img, img.px { display: block; image-rendering: pixelated; border-radius: 4px; max-width: none; }
.pix figcaption { font-family: var(--mono); font-size: 11px; color: var(--soft); }
.pairpx { display: flex; gap: 4px; }
.signed { margin: 0; padding: 10px 14px; border-radius: 8px; background: var(--surface); color: var(--fg); font-weight: 500; }
.signed a { color: var(--accent); }
h3.sub { font-family: var(--display); font-size: 19px; margin: 12px 0 0; }
table.dist th span { display: block; font-size: 11px; color: var(--soft); }
table.dist td { white-space: nowrap; }
table.dist tr.is-rec th, table.dist tr.is-rec td { color: var(--accent); }
.kls { display: flex; gap: 20px; flex-wrap: wrap; }
.kl { margin: 0; display: grid; gap: 6px; font-family: var(--mono); font-size: 12px; color: var(--soft); }
.kl svg { display: block; color: var(--fg); border-radius: 6px; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; }
th, td { padding: 8px 14px 8px 0; text-align: left; vertical-align: middle; font-weight: 400; border-top: 1px solid var(--rule); }
thead th { border-top: 0; color: var(--soft); }
tbody th { color: var(--fg); white-space: nowrap; }
.live { display: inline-flex; gap: 10px; padding: 8px 10px; background: #fff; border-radius: 6px; }
.open { display: grid; gap: 10px; padding: 0; margin: 0; list-style: none; counter-reset: q; }
.open li { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 8px; color: var(--soft); }
.open li b { color: var(--fg); font-weight: 600; }
.open li::before { counter-increment: q; content: counter(q); font-family: var(--mono); font-size: 13px; color: var(--accent); padding-top: 2px; }
pre { margin: 0; padding: 14px 16px; background: var(--surface); border-radius: 8px; overflow-x: auto; font-family: var(--mono); font-size: 12px; line-height: 1.55; }
footer { font-family: var(--mono); font-size: 12px; color: var(--soft); }

/* Umami, approximated */
.umami { border-radius: 8px; padding: 12px; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 13px; }
.u-light { background: ${L.bg}; color: ${L.fg}; box-shadow: inset 0 0 0 1px ${L.edge}; }
.u-dark { background: ${D.bg}; color: ${D.fg}; }
.u-cap { font-family: var(--mono); font-size: 11px; margin-bottom: 8px; opacity: 0.7; }
.u-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.u-panel { border-radius: 6px; padding: 8px; display: grid; gap: 2px; align-content: start; }
.u-light .u-panel { background: ${L.panel}; box-shadow: inset 0 0 0 1px ${L.edge}; }
.u-dark .u-panel { background: ${D.panel}; box-shadow: inset 0 0 0 1px ${D.edge}; }
.u-h { font-size: 11px; font-weight: 600; opacity: 0.6; padding: 2px 6px 4px; }
.u-h2 { margin-top: 8px; }
.u-row, .u-opt, .u-ref { display: flex; align-items: center; gap: 8px; padding: 5px 6px; border-radius: 4px; white-space: nowrap; overflow: hidden; }
.u-row b { font-weight: 600; }
.u-row span { opacity: 0.6; font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.u-ref i { margin-left: auto; font-style: normal; opacity: 0.6; font-variant-numeric: tabular-nums; }
.u-light .is-hover { background: ${L.hover}; } .u-light .is-sel { background: ${L.sel}; }
.u-dark .is-hover { background: ${D.hover}; } .u-dark .is-sel { background: ${D.sel}; }
.u-badges { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 6px; }
.u-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px 3px 4px; border-radius: 4px; font-size: 12px; }
.u-light .u-badge { background: ${L.sel}; } .u-dark .u-badge { background: ${D.sel}; }
.umami img, .ref-ico { flex: none; display: block; }
.ref-ico { width: 16px; height: 16px; border-radius: 3px; color: #fff; font: 600 11px/16px system-ui, sans-serif; text-align: center; }
.umamis { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr)); gap: 12px; }
</style>
<div class="wrap">
  <header>
    <span class="eyebrow">app marks / branding #26 / for relay #30 and kangentic.com #181</span>
    <h1>Desktop, Mobile and Website marks</h1>
    ${SIGNED_OFF ? `<p class="signed">Signed off ${SIGNED_OFF}: 1A, 2A, 3C, 4B, 5B, 6A, 7A, 8B, 9A, every decision as recommended. <a href="#open">The record</a>.</p>` : ""}
    <p class="lede">Three marks that name one of Kangentic's apps wherever a surface lists them, first in Umami's analytics boards, where each app shows as a <b>16px &lt;img&gt;</b> beside other sites' favicons. Relay #30's canvas drew a first pass; the owner's note was <b>mobile needs some work</b>. Every candidate below is drawn by <code>lib/ui-glyphs.mjs</code> on the 24 grid at stroke 2, the code that would ship it. Umami's surfaces are approximated, not captured; the referrer icons are generic stand-ins for DuckDuckGo favicons.</p>
  </header>

  <section>
    <h2>Before and recommended, in Umami</h2>
    <div class="hero">
      <div class="hero-col"><h3>Today: grey placeholders, the site's own favicon</h3>${umami(L, (app) => (app === "website" ? img(canvasDraftLockupSvg("website"), 16) : GREY))}</div>
      <div class="hero-col"><h3>Relay #30 canvas drafts</h3>${umami(L, iconDraft)}</div>
      <div class="hero-col"><h3>Recommended: ${recLabel("desktop")}, ${recLabel("mobile")} with ${recDetailLabel()}, ${recLabel("website")} on ${recFillLabel()}, ${recScaleLabel()}</h3>${umami(L, iconRec)}${umami(D, iconRec)}</div>
      <div class="hero-col"><h3>Recommended, large</h3><div class="bigs">${heroBig((k) => recLockup(k, { size: 64, id: `h-${k}` }))}</div><h3>Canvas drafts, large</h3><div class="bigs">${heroBig((k) => canvasDraftLockupSvg(k, { size: 64 }))}</div></div>
    </div>
    <p>Today's Website row shows the canvas globe as a stand-in for kangentic.com's real favicon, which Umami fetches through DuckDuckGo.</p>
  </section>

  <section id="d1">
    <h2>1. Where the set lives, and its names</h2>
    <p><b>1A, recommended: three new glyphs in <code>assets/ui/</code></b>, drawn in <code>lib/ui-glyphs.mjs</code>, whose header already calls it the set of "navigation and surface marks". Same grid, stroke and <code>currentColor</code>; no state, no motion. The cost: today every <code>ui.json</code> glyph carries iOS tab rasters, and these carry a disc lockup instead, so the manifest gains a per-glyph <code>lockup</code> key and <code>rasters</code> becomes optional. <b>1B: a seventh vocabulary</b>, <code>lib/app-icons.mjs</code> to <code>assets/apps/</code>, importing the same grid. Cleaner manifest, one more lib, rule and gate for three marks that differ from the kanban glyph only in having a disc.</p>
    <p>Names take an <code>app-</code> prefix: bare <code>mobile</code> would sit beside <code>resources/mobile/</code>, and <code>board</code> already means F4k. Checked against <code>assets/ui/</code> and <code>resources/web/</code>: no collision.</p>
    <div class="scroll"><pre>1A  assets/ui/app-desktop.svg        bare glyph, currentColor
    assets/ui/app-mobile.svg
    assets/ui/app-website.svg
    resources/web/app-desktop.svg     disc lockup, RUST + CREAM, for an &lt;img&gt;
    resources/web/app-desktop-64.png  the same at 64 (crisp at 16 on 2x)
    ... likewise app-mobile, app-website; ui.json names all of them
1B  the same files under assets/apps/ + apps.json, resources/web/ unchanged</pre></div>
  </section>

  ${glyphSections.join("\n")}

  <section id="d${N_KEYLINE}">
    <h2>${N_KEYLINE}. The keyline, for a portrait form</h2>
    <p><code>ui-glyph-geometry.md</code> says every ui outline spans x 3 to 21. No honest phone fills 18 units of width: at 18 x 18 it is a square. <b>${N_KEYLINE}A, recommended: amend the rule</b> so the 18-unit slot fixes the form's LONGER side and a portrait form fills y 3 to 21, centred on x (the recommended phone spans x ${Math.min(...appCandidate("mobile", REC.mobile).hint.x)} to ${Math.max(...appCandidate("mobile", REC.mobile).hint.x)}). That is the activity set's optical-sizing principle, and it only touches the bare glyph: in the lockup the disc is the box. <b>${N_KEYLINE}B: keep the rule and ship no bare phone</b>, so Mobile exists only as a lockup. The dashed box is the 18 slot.</p>
    <div class="kls">${keylineFig}</div>
  </section>

  <section id="d${N_FILL}">
    <h2>${N_FILL}. The disc lockup's fill</h2>
    <p>Both on the recommended glyphs and scale, in Umami's light and dark themes, with the Mobile row hovered and Desktop selected in the picker. The knockout takes whatever ground sits behind it, so its tiles are drawn on four grounds.</p>
    <div class="dirs">${fillCards.join("")}</div>
  </section>

  <section id="d${N_SCALE}">
    <h2>${N_SCALE}. How big the glyph sits in the disc</h2>
    <p>Three scales of the 24 grid inside a 32-unit disc, all three marks at each size. The matrix measures how hard the straight strokes land at <b>16 CSS px</b> for an SVG lockup, which re-rasterizes at the display's own resolution: mean edge softness with <code>strokeCoverage()</code> over the recommended glyphs' straight strokes, 0 hard, 1 softest, per display scaling.</p>
    <div class="dirs">${scaleCards.join("")}</div>
    <div class="scroll"><table>
      <thead><tr><th>scale</th>${DPRS.map((d) => `<th>16px at ${d}x</th>`).join("")}<th>total</th></tr></thead>
      <tbody>${matrixRows}</tbody>
    </table></div>
  </section>

  <section id="d${N_FILES}">
    <h2>${N_FILES}. Which files kangentic.com serves</h2>
    <p>The canvas's redirects point Umami at PNGs. A 64 PNG is crisp at 16 on a 2x screen, but at 1.25x or 1.5x the browser resamples it and keeps none of its pixel alignment; an SVG re-rasterizes at the display's resolution every time. <b>${N_FILES}A, recommended: ship both</b>, the lockup SVG and a 64 PNG, and let kangentic.com's redirects serve the SVG, keeping the PNG for any surface that refuses SVG. <b>${N_FILES}B: the 64 PNG only</b>, as the task first framed it. <b>${N_FILES}C: add 16 and 32 PNGs</b>, hinted at their own size, for surfaces that pick an exact raster.</p>
    <div class="scroll"><table>
      <thead><tr><th>app</th><th>live in your browser: SVG, then 64 PNG, at 16</th><th>SVG rasterized at 16, x8</th><th>64 PNG downscaled to 16 (lanczos3), x8</th></tr></thead>
      <tbody>${fileRows.join("")}</tbody>
    </table></div>
  </section>

  <section id="place">
    <h2>In place: the canvas drafts beside the recommendation</h2>
    <div class="umamis">${umami(L, iconDraft, { title: "canvas drafts, light" })}${umami(L, iconRec, { title: "recommended, light" })}${umami(D, iconDraft, { title: "canvas drafts, dark" })}${umami(D, iconRec, { title: "recommended, dark" })}</div>
  </section>

  <section id="open">
    <h2>${SIGNED_OFF ? `Signed off ${SIGNED_OFF}: every decision as recommended` : "Open decisions"}</h2>
    ${SIGNED_OFF ? `<p class="lede">The owner signed off with no picks of their own, so each decision below took its recommendation: <b>1A, 2A, 3C, 4B, 5B, 6A, 7A, 8B, 9A</b>.</p>` : ""}
    <ol class="open">
      <li><span><b>Where the set lives:</b> 1A <code>assets/ui/</code> with <code>app-</code> names (recommended), or 1B a new <code>assets/apps/</code> set.</span></li>
      <li><span><b>Desktop:</b> 2A monitor (recommended) or 2B laptop.</span></li>
      <li><span><b>Mobile body:</b> 3B 10 wide, 3C 12 wide (recommended), 3D 14 wide, or 3E shorter. 3A is the ported draft.</span></li>
      <li><span><b>Mobile detail:</b> 4A home bar, 4B speaker slot (recommended), or 4C nothing inside.</span></li>
      <li><span><b>Website:</b> 5A the canvas's narrow lens, or 5B the wide lens (recommended).</span></li>
      <li><span><b>Portrait keyline:</b> 6A amend the rule to the longer side (recommended), or 6B no bare phone.</span></li>
      <li><span><b>Lockup fill:</b> 7A cream glyph (recommended) or 7B knockout.</span></li>
      <li><span><b>Glyph size in the disc:</b> 8A canvas proportion, 8B scale 1 on the lattice (recommended), or 8C larger.</span></li>
      <li><span><b>Files:</b> 9A SVG plus 64 PNG (recommended), 9B 64 PNG only, or 9C add 16 and 32 PNGs.</span></li>
    </ol>
  </section>

  <footer>Generated by node scripts/gen-ui.mjs --review from lib/ui-glyphs.mjs. Nothing on this page has shipped.</footer>
</div>
`;
  await writeFile(join(OUT, "apps.html"), page);
  console.log("Wrote the review page -> exploration/ui/apps.html (assets/ and resources/ untouched)");
}
