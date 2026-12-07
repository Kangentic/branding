// check-invariants.mjs - the mechanical brand gate. ci.yml runs it on every pull
// request and every push to main, publish.yml runs it again on the version tag,
// and /pull-request, /merge-pull-request, /merge-back and /release run it
// locally before they push. The CI run is the one that blocks. Read-only,
// deterministic, no deps: it verifies the invariants the .claude/rules and the
// design-language skill declare, and that a grep can decide, then prints a
// PASS/FAIL findings report and exits nonzero on any FAIL. The aesthetic call
// ("reads as craft, not AI clip-art") is NOT here - it stays a human decision.
//
// Checks, in run order: PALETTE, SPRITE, TIERING, FROZEN-K, BANNED, MONO,
// ANIMATION, ACTIVITY, UI, POINTER, PRIORITY, STORE, BOARD, RECORD. Respectively:
// palette membership, sprite constraints, mark tiering (no card-K on a downscaled
// master), frozen-K / single-source geometry, banned colors, the theme-safe mono
// pair, the shared animation contract (motion budget, compositing safety,
// packaging), the activity status set, the ui set (navigation and app marks,
// the app lockups and the keyline), the demo pointer
// (its dot, ring and click manifest), the priority meter (its reference meters
// and its rules, pixel snap and worked tables), the store art (exact slot sizes,
// no alpha, the lockup inside its safe areas), the board's outcome lines (every
// line a kangentic.json turn-end row waits for is printed by what that column
// sends), and this gate's own record.
// RECORD is what makes the roster above trustworthy: it fails when an
// enumerating record drifts from the registered set, which is exactly how MONO,
// ACTIVITY and UI each came to be missing from this very comment.
// archive/ is frozen and never scanned. Usage: npm run check
//
// Sources of truth cross-referenced here (change them, not this file):
//   scripts/lib/mark.mjs, scripts/lib/sprite.mjs, scripts/lib/activity.mjs,
//   scripts/lib/ui-glyphs.mjs, scripts/lib/pointer.mjs, scripts/lib/priority.mjs,
//   scripts/lib/feature-graphic.mjs, the
//   .claude/rules/*.md, the design-language skill's palette tokens + banned
//   list.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve, relative, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
// The only executed import: the mark builders, so the mobile-variant geometry
// contract can be asserted behaviorally instead of by grepping for a name.
// lib/mark.mjs is pure declarations and pure functions - importing it has no
// side effects and pulls in no third-party dependency.
import { CREAM, RUST, f4kParts, f4kAlphaParts } from "./lib/mark.mjs";
// Same contract: pure declarations and pure functions, no side effects. The
// promoted-direction guard is a FUNCTION in that lib rather than a module-scope
// throw, precisely so importing it here cannot crash the gate.
import {
  VIEW as A_VIEW,
  STROKE as A_STROKE,
  keylineFor as aKeylineFor,
  fileFor as aFileFor,
  manifest as aManifest,
  markSvg as aMarkSvg,
  motionCss as aMotionCss,
  shippedSet as aShippedSet,
} from "./lib/activity.mjs";
// The ui glyph set (ui-glyph-geometry). Same contract again: pure declarations
// and pure functions. It imports its grid FROM lib/activity.mjs rather than
// restating it, which is why there is no second set of grid constants here.
import {
  GLYPHS as U_GLYPHS,
  LOCKUP_RASTER_SIZES as U_LOCKUP_RASTER_SIZES,
  TAB_SIZES as U_TAB_SIZES,
  appLockupSvg as uAppLockupSvg,
  fileFor as uFileFor,
  glyphSvg as uGlyphSvg,
  lockupFileFor as uLockupFileFor,
  lockupRasterFileFor as uLockupRasterFileFor,
  manifest as uManifest,
  rasterFileFor as uRasterFileFor,
} from "./lib/ui-glyphs.mjs";
// The demo pointer (pointer-geometry). Pure declarations and pure functions; it
// imports only the two palette tokens from lib/mark.mjs.
import {
  DOT_BOX as P_DOT_BOX,
  HALO_D as P_HALO_D,
  POP as P_POP,
  RING_D as P_RING_D,
  RING_FROM as P_RING_FROM,
  RING_STROKE as P_RING_STROKE,
  SHIPPED_FILES as P_SHIPPED_FILES,
  DOT_FILE as P_DOT_FILE,
  RING_FILE as P_RING_FILE,
  MANIFEST_FILE as P_MANIFEST_FILE,
  manifest as pManifest,
  pointerRingSvg as pPointerRingSvg,
  pointerSvg as pPointerSvg,
} from "./lib/pointer.mjs";
// The priority meter (priority-meter-geometry). Pure declarations and pure
// functions with no imports at all. Q_ because P_ is the pointer's.
import {
  DEFAULT_LEVEL_COUNT as Q_DEFAULT_LEVEL_COUNT,
  MANIFEST_FILE as Q_MANIFEST_FILE,
  MAX_LEVELS as Q_MAX_LEVELS,
  SHIPPED_FILES as Q_SHIPPED_FILES,
  manifest as qManifest,
  meterFile as qMeterFile,
  meterSvg as qMeterSvg,
} from "./lib/priority.mjs";
// The store art lockup. Pure declarations and pure functions again (it pulls in
// lib/mark.mjs, lib/sprite.mjs and lib/pixelfont.mjs, all side-effect free);
// its composition guard is a FUNCTION for the same reason activity's is.
import {
  FEATURE_W as S_FEATURE_W,
  FEATURE_H as S_FEATURE_H,
  FEATURE_FILE as S_FEATURE_FILE,
  APP_STORE_SLOTS as S_APP_STORE_SLOTS,
  lockupFindings as sLockupFindings,
} from "./lib/feature-graphic.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => relative(ROOT, p).replace(/\\/g, "/");
const read = (p) => readFileSync(p, "utf8");
const has = (p) => existsSync(join(ROOT, p));
const load = (p) => read(join(ROOT, p));

// The four Warm Craft brand tokens (design-language), normalized lowercase.
const BRAND = ["fdfbf7", "24201b", "c0562f", "e8a33d"];
// Mask / luminance keys - structural, not brand color. Allowed in the marks
// (knockout masks paint #fff/#000) but never in a sprite.
const STRUCT = ["fff", "000", "ffffff", "000000"];

const spriteSvgs = () => {
  const dir = join(ROOT, "assets", "mascot");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => `assets/mascot/${f}`);
};

// Globbed for the same reason the mascot list is: an enumerated list goes stale
// the moment a mark is added, and the new file is then invisible to PALETTE and
// BANNED without anything failing.
const activitySvgs = () => {
  const dir = join(ROOT, "assets", "activity");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => `assets/activity/${f}`);
};

// Globbed for the same reason the two lists above are.
const uiSvgs = () => {
  const dir = join(ROOT, "assets", "ui");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => `assets/ui/${f}`);
};

// The app marks' disc lockups (ui-glyph-geometry), the one ui-set file kind
// that carries explicit color. Globbed on their app- prefix so a stale lockup
// cannot sit beside resources/web/'s other files unseen by PALETTE and BANNED.
const uiLockupFiles = () => {
  const dir = join(ROOT, "resources", "web");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.startsWith("app-")).map((f) => `resources/web/${f}`);
};

// Globbed for the same reason the three lists above are.
const pointerSvgs = () => {
  const dir = join(ROOT, "assets", "pointer");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => `assets/pointer/${f}`);
};

// Globbed for the same reason the four lists above are.
const prioritySvgs = () => {
  const dir = join(ROOT, "assets", "priority");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => `assets/priority/${f}`);
};

// Shipped vector assets consumers embed. resources/web/brandmark*.svg are
// byte copies of the assets/ ones (gen-icons copyFile), scanned for defense.
// The mascot list is globbed, not enumerated: pose frames used to be invisible
// to the PALETTE and BANNED checks because only overseer.svg was listed, so
// every new frame had to remember to register itself. It no longer does.
const SHIPPED_SVG = [
  "assets/brandmark.svg",
  "assets/brandmark-small.svg",
  "assets/brandmark-filled.svg",
  "assets/brandmark-mono.svg",
  "assets/brandmark-mono-amber.svg",
  ...spriteSvgs(),
  ...activitySvgs(),
  ...uiSvgs(),
  ...uiLockupFiles().filter((p) => p.endsWith(".svg")),
  ...pointerSvgs(),
  ...prioritySvgs(),
  "resources/web/brandmark.svg",
  "resources/web/brandmark-small.svg",
].filter(has);

// The brandmark/icon SVGs specifically (no mascot) - these must never carry a
// <text> element (the K is frozen K_PATH -> <path>, font-independent).
const BRANDMARK_SVG = SHIPPED_SVG.filter((p) => /brandmark/.test(p));

// Every generator/source file under scripts/ (archive/ is not under scripts/,
// so it is excluded by construction). Used for single-source declaration scans.
function scriptFiles() {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if ([".mjs", ".js"].includes(extname(p))) out.push(p);
    }
  };
  walk(join(ROOT, "scripts"));
  return out;
}

const hexes = (s) =>
  [...s.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)].map((m) => m[1].toLowerCase());
const fills = (s) =>
  [...s.matchAll(/fill="#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})"/g)].map((m) => m[1].toLowerCase());

// ---------------------------------------------------------------------------
// Checks. Each returns an array of finding strings (empty = pass).
// ---------------------------------------------------------------------------
const checks = {};

// 1. Palette membership: every hex in a shipped SVG is a brand token or a
//    structural mask key. No off-palette color reaches a consumer.
checks.PALETTE = () => {
  const allow = new Set([...BRAND, ...STRUCT]);
  const findings = [];
  for (const p of SHIPPED_SVG) {
    for (const hx of new Set(hexes(load(p)))) {
      if (!allow.has(hx)) findings.push(`${p}: off-palette #${hx}`);
    }
  }
  return findings;
};

// 2. Sprite constraints (pixel-art-conventions): <=4 fills, all brand tokens;
//    crispEdges present; integer scale only (no fractional scale()); rect grid
//    only (no freehand <path>); the OVERSEER map declared once in lib/sprite.mjs.
checks.SPRITE = () => {
  const brand = new Set(BRAND);
  const findings = [];
  for (const p of spriteSvgs()) {
    const src = load(p);
    const used = new Set(fills(src));
    if (used.size > 4) findings.push(`${p}: ${used.size} fills (>4)`);
    for (const hx of used) if (!brand.has(hx)) findings.push(`${p}: non-palette sprite fill #${hx}`);
    if (!/shape-rendering="crispEdges"/.test(src)) findings.push(`${p}: missing shape-rendering="crispEdges"`);
    if (/scale\(\s*[0-9]*\.[0-9]+/.test(src)) findings.push(`${p}: fractional scale() (integer scale only)`);
    if (/<path\b/.test(src)) findings.push(`${p}: freehand <path> (sprites are rect grids)`);
  }
  const owners = scriptFiles().filter((f) => rel(f) !== "scripts/lib/sprite.mjs" && rel(f) !== "scripts/check-invariants.mjs");
  for (const f of owners) {
    if (/\bOVERSEER\s*=/.test(read(f))) findings.push(`${rel(f)}: re-declares OVERSEER (declare only in lib/sprite.mjs)`);
  }
  return findings;
};

// 3. Mark tiering (mark-geometry-single-source): no OS-downscaled single-image
//    master may be fed card-K. squarePng is the chokepoint for the store/PWA/
//    apple-touch surfaces, so it must resolve to F4K; the adaptive foreground
//    builds its mark inline and must reference F4K too. Feeding markFor/
//    cardKParts/discPng/a >=128 ladder entry into any of them is the wrong-icon
//    bug this rule exists for. web/logo.png (card-K, shown large) is exempt.
checks.TIERING = () => {
  const findings = [];
  const file = "scripts/gen-icons.mjs";
  if (!has(file)) return [`${file}: missing`];
  const src = load(file);
  const stmt = (needle) => {
    const i = src.indexOf(needle);
    if (i < 0) return null;
    const end = src.indexOf(";", i);
    return src.slice(i, end < 0 ? undefined : end);
  };
  const cardK = /markFor\s*\(|cardKParts\s*\(|discPng\s*\(|pngs\[\s*(?:128|256|512|1024)\s*\]/;
  // Every builder that resolves to the F4k board glyph. Case matters: the
  // lowercase f4k* builders would not match a bare /F4K/.
  const f4k = /F4K|squarePng|f4kParts\s*\(|f4kAlphaParts\s*\(|f4kMonoSvg\s*\(/;

  // The squarePng definition must pass F4K (not card-K) as its mark.
  const def = stmt("const squarePng");
  if (!def) findings.push(`${file}: squarePng definition not found`);
  else if (cardK.test(def)) findings.push(`${file}: squarePng is fed card-K - a downscaled master must be F4k`);

  // Each downscaled single-image master write must resolve to an F4k builder.
  // Deliberately NOT here: splash-1024.png (displays large, so it is correctly
  // card-K and would fail the F4k assertion) and the store art -
  // android-feature-graphic-1024x500.png, ios-appstore-header-3840x1646.png and
  // ios-appstore-search-3840x2560.png (marketing rasters, not icon masters -
  // they carry no mark to tier). Their own contract is the STORE check.
  // Also NOT here: resources/mobile/*-tab-*.png, the ui glyph rasters. They
  // carry no brandmark at all, so there is no tier to pick, and they are written
  // by gen-ui.mjs rather than this file - the grep below only reads gen-icons.
  // Their own contract (alpha-only, byte-equal to lib/ui-glyphs.mjs) is enforced
  // by the UI check and by gen-ui.mjs's assertion, not here. The same goes for
  // resources/web/app-*, the app marks' disc lockups: a rust disc, but no K and
  // no F4k, so not a brandmark and nothing to tier.
  const masters = [
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "ios-appstore-1024.png",
    "ios-appstore-1024-dark.png",
    "ios-appstore-1024-tinted.png",
    "android-playstore-512.png",
    "android-adaptive-foreground.png",
    "android-adaptive-monochrome.png",
    "notification-icon.png",
  ];
  for (const name of masters) {
    const s = stmt(`"${name}"`);
    if (!s) { findings.push(`${file}: write for ${name} not found`); continue; }
    if (cardK.test(s)) findings.push(`${file}: ${name} sourced from card-K - downscaled masters stay F4k`);
    if (!f4k.test(s)) findings.push(`${file}: ${name} does not resolve to F4k (${f4k.source})`);
  }

  // The tint-driven renditions (iOS tinted, the Android 13+ themed layer)
  // claim CANONICAL geometry with the card knocked out as a FOURTH hole. The
  // grep above only proves the builder is referenced, so assert the builder's
  // actual contract here - otherwise the claim decays into a comment.
  const colorParts = f4kParts();
  const alphaParts = f4kAlphaParts();
  const holeCount = (p) => (p.holes.match(/<rect/g) ?? []).length;
  if (holeCount(alphaParts) !== holeCount(colorParts) + 1) {
    findings.push(`lib/mark.mjs: f4kAlphaParts must knock the card out as exactly one extra hole (colored ${holeCount(colorParts)}, alpha ${holeCount(alphaParts)})`);
  }
  if (alphaParts.filled !== "") {
    findings.push(`lib/mark.mjs: f4kAlphaParts must paint nothing on top - a filled overlay defeats a single-color tinted layer`);
  }
  return findings;
};

// 4. Frozen K + single-source geometry (mark-geometry-single-source): no <text>
//    in a shipped brandmark/icon SVG (the K is path data), and no geometry
//    constant declared outside lib/mark.mjs.
checks["FROZEN-K"] = () => {
  const findings = [];
  for (const p of BRANDMARK_SVG) {
    if (/<text\b/.test(load(p))) findings.push(`${p}: contains <text> (render the K as frozen K_PATH, never <text>)`);
  }
  const GEO = [
    "K_PATH", "K_B", "K_SIZE", "K_BASE", "K_BASELINE_IN_EM",
    "ARM_A", "ARM_D", "CUT_CANON", "CUT_SMALL",
    "CARD_MARGIN", "CARD_RING", "CARD_RX", "K_DISC_CLEAR",
  ];
  const owners = scriptFiles().filter((f) => rel(f) !== "scripts/lib/mark.mjs" && rel(f) !== "scripts/check-invariants.mjs");
  for (const f of owners) {
    const src = read(f);
    for (const name of GEO) {
      if (new RegExp(`(?:^|\\s)(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=`).test(src)) {
        findings.push(`${rel(f)}: re-declares geometry constant ${name} (declare only in lib/mark.mjs)`);
      }
    }
  }
  return findings;
};

// 5. Banned colors - the grep-able slice of the anti-template checklist
//    (design-language): no navy/indigo/purple families, no gradient fills.
//    The full 10-item checklist is a human/LLM pass in the skill.
checks.BANNED = () => {
  const findings = [];
  const banned = [
    [/#13151f\b/i, "navy #13151f-family"],
    [/#5b7bf2\b/i, "indigo #5b7bf2-family"],
    [/<(?:linear|radial)Gradient\b/i, "gradient fill"],
    [/url\(#[^)]*gradient/i, "gradient reference"],
  ];
  for (const p of SHIPPED_SVG) {
    const src = load(p);
    for (const [re, label] of banned) if (re.test(src)) findings.push(`${p}: ${label}`);
  }
  return findings;
};

// 6. Mono variants (theme-safe): the in-app marks consumers tint per theme.
//    brandmark-mono.svg must be pure currentColor (it doubles as the tray
//    template source); brandmark-mono-amber.svg may carry ONLY the amber
//    token on top of currentColor. Neither may carry defs/masks/ids - they
//    are inlined repeatedly and used as CSS masks.
checks.MONO = () => {
  const SPEC = [
    { p: "assets/brandmark-mono.svg", allow: [] },
    { p: "assets/brandmark-mono-amber.svg", allow: ["e8a33d"] },
  ];
  const findings = [];
  for (const { p, allow } of SPEC) {
    if (!has(p)) { findings.push(`${p}: missing (theme-safe in-app mark)`); continue; }
    const src = load(p);
    if (!/currentColor/.test(src)) findings.push(`${p}: no currentColor fill`);
    const literal = [...new Set(hexes(src))].filter((h) => !allow.includes(h)).map((h) => `#${h}`);
    if (literal.length) {
      const beyond = allow.length ? "beyond the amber accent" : "(mono must be currentColor only)";
      findings.push(`${p}: literal color ${literal.join(", ")} ${beyond}`);
    }
    if (/<(?:mask|defs)\b|\bid="/.test(src)) findings.push(`${p}: carries defs/mask/id (must stay inline-safe)`);
  }
  return findings;
};

// 7. The shared animation contract (assets/mascot/animations.{json,css}).
//    The motion budget used to be prose in design-language; now that sequences
//    ship as data it is enforceable. This also guards the two failure modes
//    that stay invisible until a consumer breaks: a pose that VACATES a pixel
//    with no inverse track (the rest frame bleeds through underneath), and an
//    `exports` map that silently kills every consumer's deep asset import.
checks.ANIMATION = () => {
  const jsonPath = "assets/mascot/animations.json";
  const cssPath = "assets/mascot/animations.css";
  if (!has(jsonPath) || !has(cssPath)) return [`${jsonPath} / ${cssPath} missing (run npm run gen:sprites)`];

  let manifest;
  try {
    manifest = JSON.parse(load(jsonPath));
  } catch (e) {
    return [`${jsonPath}: not valid JSON (${e.message})`];
  }

  const findings = [];
  const css = load(cssPath);
  const frames = manifest.frames ?? {};
  const rest = manifest.restFrame;

  for (const [key, f] of Object.entries(frames)) {
    if (!has(`assets/mascot/${f.file}`)) findings.push(`${jsonPath}: frame "${key}" names a missing file ${f.file}`);
  }

  for (const [name, seq] of Object.entries(manifest.sequences ?? {})) {
    if (seq.reducedMotion !== rest) {
      findings.push(`${name}: reducedMotion must be "${rest}" (reduced motion is a rendering, not a mute button)`);
    }
    const used = [...new Set([...(seq.idle ? [seq.idle.frame] : []), ...(seq.clip ?? []).map((s) => s.frame)])];
    // The MOUNT set is the played set plus the rest frame, and a sequence that
    // never plays `rest` still falls back to it. A consumer that mounts only
    // the played frames renders nothing at all under reduced motion, so the
    // manifest has to state the mount set rather than imply it.
    //
    // Deliberately ABOVE the `!used.length` continue below: a sequence that
    // plays nothing (`none`) still has to declare `["rest"]`, because that is
    // precisely the frame a consumer would otherwise fail to mount. The CSS
    // track assertions after the continue stay skipped for it, since the base
    // stylesheet rule already rests it.
    const mustMount = [...new Set([...used, rest])];
    const declared = seq.mountFrames;
    if (!Array.isArray(declared)) {
      findings.push(`${name}: no mountFrames array (a consumer cannot tell which frames to mount)`);
    } else if ([...declared].sort().join() !== [...mustMount].sort().join()) {
      findings.push(`${name}: mountFrames is [${declared}], must be [${mustMount}] (played frames plus "${rest}")`);
    }
    if (!used.length) continue; // e.g. `none`: the base composition IS the rendering
    // Motion budget (design-language): a stepped swap between 2-4 poses.
    if (used.length > 4) findings.push(`${name}: ${used.length} distinct frames (motion budget is 4)`);
    for (const f of used) if (!frames[f]) findings.push(`${name}: references frame "${f}" the manifest does not declare`);
    // Exactly one frame visible at a time is what makes an `exclusive` pose
    // safe. Every frame the sequence touches, PLUS the rest frame it covers,
    // needs its own track or the rest frame shows through the vacated pixels.
    for (const f of new Set([...used, rest])) {
      if (!css.includes(`.overseer--${name} .overseer-frame--${f} {`)) {
        findings.push(`${name}: no CSS track for frame "${f}" (an exclusive pose would let ${rest} bleed through)`);
      }
    }
  }

  // A fill mode breaks the desktop app's animations-off setting, which zeroes
  // animation-duration: a FILLED 0s animation snaps to its 100% keyframe
  // instead of falling back to the canonical frame.
  if (/fill-mode|animation:[^;]*\b(?:forwards|backwards|both)\b/.test(css)) {
    findings.push(`${cssPath}: uses an animation fill mode (breaks a zeroed animation-duration)`);
  }
  if (!/prefers-reduced-motion/.test(css)) findings.push(`${cssPath}: no prefers-reduced-motion block`);

  // Deep asset imports are how the consumers read this package: kangentic.com
  // and the desktop app both do `@kangentic/branding/assets/...svg?raw`. There
  // is no `exports` map today, so those resolve through Node's legacy subpath
  // fallback. Adding one without re-exposing ./assets/* breaks every consumer,
  // and none of their test suites would catch it.
  const pkg = JSON.parse(load("package.json"));
  if (pkg.exports && !pkg.exports["./assets/*"]) {
    findings.push('package.json: "exports" map without "./assets/*" (breaks consumer deep imports of assets/)');
  }
  // resources/ is deep-imported too - electron-builder.yml and the website's
  // sync script both reach into it - and it was not covered here.
  if (pkg.exports && !pkg.exports["./resources/*"]) {
    findings.push('package.json: "exports" map without "./resources/*" (breaks consumer deep imports of resources/)');
  }

  return findings;
};

/**
 * The extra extrema a circular arc adds beyond its endpoints: any of the four
 * compass points of its circle that the sweep passes through. This is the
 * SVG endpoint-to-centre conversion, specialised to rx = ry (where the x-axis
 * rotation cannot matter), so a bulging arc is measured where it bulges.
 */
const arcExtrema = (x1, y1, r, large, sweep, x2, y2) => {
  const mx = (x1 - x2) / 2;
  const my = (y1 - y2) / 2;
  const d2 = mx * mx + my * my;
  if (d2 === 0) return [];
  // SVG scales a radius too small to span the chord up until it just does.
  const rr = Math.max(r, Math.sqrt(d2));
  const k = Math.sqrt(Math.max(0, (rr * rr - d2) / d2)) * (large === sweep ? -1 : 1);
  const cx = k * my + (x1 + x2) / 2;
  const cy = -k * mx + (y1 + y2) / 2;
  const a1 = Math.atan2(y1 - cy, x1 - cx);
  const TAU = 2 * Math.PI;
  // Sweep 1 runs toward increasing angle in SVG's y-down frame.
  let span = Math.atan2(y2 - cy, x2 - cx) - a1;
  if (sweep === 1 && span <= 0) span += TAU;
  if (sweep === 0 && span >= 0) span -= TAU;
  const out = [];
  for (const q of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    // How far along the sweep this compass point sits, in the sweep's sense.
    let t = ((q - a1) * Math.sign(span)) % TAU;
    if (t < 0) t += TAU;
    // Rounded as the lib rounds its own numbers, so float noise in cos and sin
    // cannot fail the integer-lattice check on a point that is truly on it.
    if (t > 1e-9 && t < Math.abs(span) - 1e-9) out.push([+(cx + rr * Math.cos(q)).toFixed(4), +(cy + rr * Math.sin(q)).toFixed(4)]);
  }
  return out;
};

/**
 * The extrema of a <path> outline, or null if this cannot bound it EXACTLY.
 *
 * Added 2026-10-29 for agent-question, the first outline in the set that is a
 * path (a speech bubble: a rounded body with a tail, which no rect, circle or
 * polygon can draw). It accepts absolute M, L, H, V and Z, whose bounds are
 * their endpoints, and CIRCULAR arcs (rx = ry), which arcExtrema bounds from
 * their centre. Anything else returns null, so the caller reports the outline
 * as unverifiable rather than measuring it wrong: a cubic or an ellipse can
 * bulge past its endpoints, and endpoint-only bounds would wave it through.
 *
 * Widened the same day for agent-approval's shield, whose sides are arcs wider
 * than a corner. The first version accepted QUARTER-circle corners only.
 */
const pathBounds = (el) => {
  const m = el.match(/<path[^>]*\sd="([^"]+)"/);
  if (!m) return null;
  const toks = m[1].match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const xs = [];
  const ys = [];
  let x = 0;
  let y = 0;
  let i = 0;
  const num = () => Number(toks[i++]);
  while (i < toks.length) {
    const cmd = toks[i++];
    if (cmd === "M" || cmd === "L") {
      x = num();
      y = num();
    } else if (cmd === "H") x = num();
    else if (cmd === "V") y = num();
    else if (cmd === "Z") continue;
    else if (cmd === "A") {
      const rx = num();
      const ry = num();
      num(); // x-axis rotation: irrelevant to a circle
      const large = num();
      const sweep = num();
      const nx = num();
      const ny = num();
      if (rx !== ry || !Number.isFinite(rx)) return null; // an ellipse: not bounded here
      for (const [ex, ey] of arcExtrema(x, y, rx, large, sweep, nx, ny)) {
        xs.push(ex);
        ys.push(ey);
      }
      x = nx;
      y = ny;
    } else return null; // relative commands, curves, or implicit repeats
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    xs.push(x);
    ys.push(y);
  }
  return xs.length ? { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] } : null;
};

// The horizontal extent of a mark's outline element, in grid units. Every
// outline in the set is one rect, one circle, one polygon or one path that
// pathBounds can bound exactly, so this is exact rather than an approximation
// of a rendered bbox.
const outlineXSpan = (el) => {
  let m = el.match(/<rect[^>]*\sx="([-\d.]+)"[^>]*\swidth="([-\d.]+)"/);
  if (m) return [Number(m[1]), Number(m[1]) + Number(m[2])];
  m = el.match(/<circle[^>]*\scx="([-\d.]+)"[^>]*\sr="([-\d.]+)"/);
  if (m) return [Number(m[1]) - Number(m[2]), Number(m[1]) + Number(m[2])];
  m = el.match(/<polygon[^>]*\spoints="([^"]+)"/);
  if (m) {
    const xs = m[1].trim().split(/\s+/).map((p) => Number(p.split(",")[0]));
    return [Math.min(...xs), Math.max(...xs)];
  }
  return pathBounds(el)?.x ?? null;
};

/**
 * The four extrema of a mark's outline, in grid units, or null if unparseable.
 *
 * The vertical siblings of outlineXSpan, which this reuses for x so the two
 * cannot disagree about what a shape's edges are.
 */
const outlineBounds = (el) => {
  const x = outlineXSpan(el);
  if (!x) return null;
  let m = el.match(/<rect[^>]*\sy="([-\d.]+)"[^>]*\sheight="([-\d.]+)"/);
  if (m) return { x, y: [Number(m[1]), Number(m[1]) + Number(m[2])] };
  m = el.match(/<circle[^>]*\scy="([-\d.]+)"[^>]*\sr="([-\d.]+)"/);
  if (m) return { x, y: [Number(m[1]) - Number(m[2]), Number(m[1]) + Number(m[2])] };
  m = el.match(/<polygon[^>]*\spoints="([^"]+)"/);
  if (m) {
    const ys = m[1].trim().split(/\s+/).map((p) => Number(p.split(",")[1]));
    return { x, y: [Math.min(...ys), Math.max(...ys)] };
  }
  const p = pathBounds(el);
  return p ? { x, y: p.y } : null;
};

// 8. The activity icon set (activity-icon-geometry). Five things a grep can
//    decide, and one it cannot: the strongest assertion here is BEHAVIOURAL,
//    following how TIERING imports the mark builders - the shipped SVG bytes
//    must equal what lib/activity.mjs produces, so a hand-edit or a stale
//    commit fails here rather than at the next regeneration.
checks.ACTIVITY = () => {
  const jsonPath = "assets/activity/activity.json";
  const cssPath = "assets/activity/activity.css";
  const svgs = activitySvgs();
  if (!svgs.length) return []; // set not promoted yet: nothing to enforce
  if (!has(jsonPath) || !has(cssPath)) return [`${jsonPath} / ${cssPath} missing (run npm run gen:activity)`];

  const findings = [];
  let set;
  try {
    set = aShippedSet();
  } catch (e) {
    return [`lib/activity.mjs: ${e.message}`];
  }

  // Grid contract: one viewBox, one stroke weight, currentColor only. A hex in
  // an activity SVG would defeat the whole point - these tint per surface, and
  // the three consumers do NOT share status token values.
  for (const p of svgs) {
    const src = load(p);
    if (!src.includes(`viewBox="0 0 ${A_VIEW} ${A_VIEW}"`)) findings.push(`${p}: not on the ${A_VIEW} grid`);
    if (!src.includes(`stroke-width="${A_STROKE}"`)) findings.push(`${p}: stroke-width is not ${A_STROKE}`);
    if (hexes(src).length) findings.push(`${p}: carries a hex color (activity marks are currentColor only)`);
    if (!/stroke="currentColor"/.test(src)) findings.push(`${p}: no currentColor stroke`);
  }

  // Behavioural: bytes must equal the builder output, mark for mark.
  const expected = new Set();
  for (const m of set.marks) {
    const p = `assets/activity/${aFileFor(m)}`;
    expected.add(aFileFor(m));
    if (!has(p)) {
      findings.push(`${p}: missing (declared by lib/activity.mjs)`);
      continue;
    }
    if (load(p) !== aMarkSvg(m, { size: A_VIEW }) + "\n") {
      findings.push(`${p}: drifts from lib/activity.mjs output (regenerate, never hand-edit)`);
    }
  }
  for (const f of svgs.map((p) => basename(p))) {
    if (!expected.has(f)) findings.push(`assets/activity/${f}: not declared by lib/activity.mjs (stale file)`);
  }

  // Keyline parity, asserted PER ROLE. This replaces the older "every mark fills
  // the 18x18 ink box" expectation, which conflated properties that turned out
  // to be separable and, held to one span, forced two different roles onto one
  // extent - which is what shrank the controls by 10 percent in 2.5.0.
  //
  // Marks within a role share an x extent so they read as one family; height is
  // left to the form, because an envelope's aspect is its identity. Roles differ
  // because an indicator is a 14px label and a control is a 20px target.
  for (const m of set.marks) {
    const k = aKeylineFor(m);
    const span = outlineXSpan(m.outline);
    if (!span) {
      findings.push(`${m.id}: outline shape not recognised, keyline unverifiable`);
    } else if (span[0] !== k.span[0] || span[1] !== k.span[1]) {
      findings.push(
        `${m.id}: outline spans x ${span[0]}..${span[1]}, off its keyline ${k.span[0]}..${k.span[1]} (${k.note})`,
      );
    }
  }

  // PAINT CONTRACT. A shipped mark paints a solid only on a <rect>.
  //
  // Added 2026-11-05 with the quartered shield. kangentic-mobile's syncBranding.mjs
  // THROWS on a path, circle or polygon carrying its own fill or stroke, because its
  // renderer draws fill on a rect only, so one such attribute stops the phone's next
  // package sync. Nothing else in this repo can see that. A solid region that is not
  // a rect is built from overlapping strokes in one path: see SHIELD_SOLID.
  for (const m of set.marks) {
    if (/<(?:path|circle|polygon)\b[^>]*\s(?:fill|stroke)=/.test(`${m.outline}${m.interior}${m.blink ?? ""}`)) {
      findings.push(`${m.id}: a non-rect shape carries its own fill or stroke, which breaks the phone's branding sync (only a <rect> may paint solid)`);
    }
  }

  // PIXEL HINTING. Every outline extremum sits on the integer lattice.
  //
  // Added 2026-07-31. Stroke 2 on a 24 grid renders a fractional number of
  // device pixels at every size in the 14-16 indicator band, so no coordinate
  // can put both stroke edges on a pixel boundary. What a coordinate DOES
  // control is how far off it lands, and an integer is the best available.
  //
  // The defect this exists to stop already shipped once: the envelope's box was
  // a uniform 0.9 scale of the glyph it replaced, which is the only transform
  // that carries the flap angle across and is why it was chosen - and it landed
  // the box on y 4.8 / 19.2, off the lattice at every display scaling but one,
  // while every other outline in the set sat on integers. Nothing caught it,
  // because a 0.9 scale is exactly the kind of change that looks principled.
  //
  // Scope it honestly. This reads `mark.outline` ONLY, inheriting the same
  // blindness outlineXSpan already has: the envelope flap, the terminal prompt
  // and the control interiors are unchecked. That is not laziness in the flap's
  // case - it is two diagonals, and a diagonal anti-aliases wherever its
  // endpoints sit - but the control interiors are genuinely fractional (they
  // are hinted for their own 20px render, via CTRL = VIEW / CONTROL_RENDER_PX)
  // and would fail this if it reached them.
  for (const m of set.marks) {
    const b = outlineBounds(m.outline);
    if (!b) {
      findings.push(`${m.id}: outline shape not recognised, pixel lattice unverifiable`);
      continue;
    }
    const off = [...b.x, ...b.y].filter((v) => !Number.isInteger(v));
    if (off.length) {
      findings.push(
        `${m.id}: outline extrema x ${b.x.join("..")} y ${b.y.join("..")} are off the integer pixel lattice (${off.join(", ")})`,
      );
    }
  }

  // The manifest and the CSS are one contract; check them against each other.
  let manifest;
  try {
    manifest = JSON.parse(load(jsonPath));
  } catch (e) {
    return [...findings, `${jsonPath}: not valid JSON (${e.message})`];
  }
  if (load(jsonPath) !== JSON.stringify(aManifest(), null, 2) + "\n") {
    findings.push(`${jsonPath}: drifts from lib/activity.mjs output`);
  }
  if (load(cssPath) !== aMotionCss() + "\n") findings.push(`${cssPath}: drifts from lib/activity.mjs output`);

  const css = load(cssPath);
  for (const [id, m] of Object.entries(manifest.marks ?? {})) {
    if (!has(`assets/activity/${m.file}`)) findings.push(`${jsonPath}: mark "${id}" names a missing file ${m.file}`);
    // A mark that declares motion needs a keyframe track, or it ships still.
    if (m.motion && !css.includes(`@keyframes ${manifest.motion?.[m.motion]?.keyframes}`)) {
      findings.push(`${id}: motion "${m.motion}" has no keyframes in ${cssPath}`);
    }
    // A dash in ratio units is useless to a runtime without pathLength, which
    // is the majority of what this package ships to. Both must be present.
    if (m.dash && !m.dashUserUnits) findings.push(`${id}: dash without dashUserUnits (breaks react-native-svg and librsvg)`);
    // The declared rest rendering has to actually exist in the CSS, not just be
    // asserted in the manifest.
    if (m.reducedMotion === "drop-dash" && !/prefers-reduced-motion[\s\S]*drop-dash[\s\S]*stroke-dasharray:\s*none/.test(css)) {
      findings.push(`${id}: declares drop-dash but ${cssPath} never clears the dash under reduced motion`);
    }
  }

  // Same two compositing rules the mascot motion carries, for the same reasons.
  if (/fill-mode|animation:[^;]*\b(?:forwards|backwards|both)\b/.test(css)) {
    findings.push(`${cssPath}: uses an animation fill mode (breaks a zeroed animation-duration)`);
  }
  if (!/prefers-reduced-motion/.test(css)) findings.push(`${cssPath}: no prefers-reduced-motion block`);

  // Single-source geometry, the FROZEN-K rule applied to this set.
  const GEO = ["INK_BOX", "R_ENVELOPE", "R_CHIP", "RING_R", "FLAP_VARIANTS", "PROMPT_D", "CONTROL_RING_R", "DASH_SPINNER", "DASH_CHIP", "ENVELOPE_CANDIDATES", "ENVELOPE_DEFAULT", "QUESTION_CANDIDATES", "QUESTION_DEFAULT", "BUBBLE_BODY_OPEN", "BUBBLE_TAIL_OPEN", "APPROVAL_CANDIDATES", "APPROVAL_DEFAULT", "SHIELD", "R_SHIELD", "SHIELD_CREST_TALL", "SHIELD_LINES", "SHIELD_SOLID", "STOPPED_CANDIDATES", "STOPPED_DEFAULT", "TURN_FLAG_D", "CARD_NEIGHBOURS", "WORKFLOW", "RAIL_NEIGHBOURS", "PAUSED_BARS", "PAUSED_CANDIDATES", "PAUSED_16_CANDIDATES", "PAUSED_DEFAULT"];
  const owners = scriptFiles().filter(
    (f) => rel(f) !== "scripts/lib/activity.mjs" && rel(f) !== "scripts/check-invariants.mjs",
  );
  for (const f of owners) {
    const src = read(f);
    for (const name of GEO) {
      if (new RegExp(`(?:^|\\s)(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=`).test(src)) {
        findings.push(`${rel(f)}: re-declares activity constant ${name} (declare only in lib/activity.mjs)`);
      }
    }
  }

  return findings;
};

// 9. The ui glyph set (ui-glyph-geometry). The same behavioural shape as
//    ACTIVITY, plus what that set does not need: the iOS tab rasters (tab glyphs
//    only) and the app marks' lockups under resources/web/ must EXIST, the
//    lockups byte-equal to the lib and in RUST and CREAM only. The rasters are
//    the only thing this repo ships that a consumer cannot regenerate from the
//    vector, and their paint (alpha-only white for a tab, RUST and CREAM for a
//    lockup) is asserted at generation time in gen-ui.mjs (it needs sharp; this
//    file stays sync and dependency-free).
//    And the keyline (decision 6A, branding #26): every glyph's longer side
//    spans the indicator keyline and its shorter side is centred on it, with
//    every outline extremum on the integer lattice. Byte equality cannot see a
//    geometry change that was REGENERATED; this can.
checks.UI = () => {
  const jsonPath = "assets/ui/ui.json";
  const svgs = uiSvgs();
  if (!svgs.length) return []; // set not generated yet: nothing to enforce
  if (!has(jsonPath)) return [`${jsonPath} missing (run npm run gen:ui)`];

  const findings = [];

  // Same grid contract as the activity set, because it is literally the same
  // grid: lib/ui-glyphs.mjs imports VIEW/INK_BOX/STROKE rather than restating.
  for (const p of svgs) {
    const src = load(p);
    if (!src.includes(`viewBox="0 0 ${A_VIEW} ${A_VIEW}"`)) findings.push(`${p}: not on the ${A_VIEW} grid`);
    if (!src.includes(`stroke-width="${A_STROKE}"`)) findings.push(`${p}: stroke-width is not ${A_STROKE}`);
    if (hexes(src).length) findings.push(`${p}: carries a hex color (ui glyphs are currentColor only)`);
    if (!/stroke="currentColor"/.test(src)) findings.push(`${p}: no currentColor stroke`);
  }

  // Behavioural: bytes must equal the builder output, glyph for glyph.
  const expected = new Set();
  const expectedTabs = new Set();
  const expectedLockups = new Set();
  for (const g of U_GLYPHS) {
    const p = `assets/ui/${uFileFor(g)}`;
    expected.add(uFileFor(g));
    if (!has(p)) {
      findings.push(`${p}: missing (declared by lib/ui-glyphs.mjs)`);
      continue;
    }
    if (load(p) !== uGlyphSvg(g) + "\n") {
      findings.push(`${p}: drifts from lib/ui-glyphs.mjs output (regenerate, never hand-edit)`);
    }
    // The rasters iOS needs. A missing one is a broken tab bar in a shipped
    // build, and nothing else in this repo would notice.
    if (g.tab) {
      for (const size of U_TAB_SIZES) {
        const r = `resources/mobile/${uRasterFileFor(g, size)}`;
        expectedTabs.add(r);
        if (!has(r)) findings.push(`${r}: missing (declared by lib/ui-glyphs.mjs, run npm run gen:ui)`);
      }
    }
    // The app marks' lockups: what Umami's FAVICON_URL is served. Byte equality
    // for the SVG; the PNGs' paint is gen-ui.mjs's assertLockupRaster.
    if (g.kind === "app") {
      const l = `resources/web/${uLockupFileFor(g)}`;
      expectedLockups.add(l);
      if (!has(l)) findings.push(`${l}: missing (declared by lib/ui-glyphs.mjs, run npm run gen:ui)`);
      else {
        const src = load(l);
        if (src !== uAppLockupSvg(g) + "\n") findings.push(`${l}: drifts from lib/ui-glyphs.mjs output (regenerate, never hand-edit)`);
        if (/currentColor/.test(src)) findings.push(`${l}: carries currentColor (a lockup is an <img>, and an <img> resolves no cascade)`);
        const used = [...new Set(hexes(src))].sort().join(",");
        const want = [RUST, CREAM].map((h) => h.slice(1).toLowerCase()).sort().join(",");
        if (used !== want) findings.push(`${l}: paints #${used.split(",").join(" #")}, a lockup paints exactly RUST ${RUST} and CREAM ${CREAM}`);
      }
      for (const size of U_LOCKUP_RASTER_SIZES) {
        const r = `resources/web/${uLockupRasterFileFor(g, size)}`;
        expectedLockups.add(r);
        if (!has(r)) findings.push(`${r}: missing (declared by lib/ui-glyphs.mjs, run npm run gen:ui)`);
      }
    }

    // The keyline (6A): the LONGER side of the union of every element's outline
    // spans the indicator keyline, the shorter side is centred on it, and every
    // extremum is an integer. Read from the SHIPPED file, so it measures what a
    // consumer renders. The span is activity's written-out one, never derived
    // from a ui-glyphs constant (activity-icon-geometry: a derived keyline
    // compares a value to itself).
    // EVERY element inside the root is taken, not a list of known shapes: a
    // <line> or an <ellipse> that a shape list skipped would leave the glyph
    // measured on its other elements and passed. outlineBounds returns null for
    // any tag it cannot bound, which is reported below.
    const [k0, k1] = aKeylineFor({ id: g.id }).span;
    const els = load(p).match(/<(?!\/|svg\b)[a-zA-Z]+\b[^>]*>/g) ?? [];
    const bounds = els.map(outlineBounds);
    if (!els.length || bounds.some((b) => !b)) {
      findings.push(`${p}: an element's outline is not recognised, keyline unverifiable`);
      continue;
    }
    const span = (axis) => [Math.min(...bounds.map((b) => b[axis][0])), Math.max(...bounds.map((b) => b[axis][1]))];
    const [x, y] = [span("x"), span("y")];
    const len = (s) => s[1] - s[0];
    const [longer, shorter] = len(x) >= len(y) ? [x, y] : [y, x];
    const box = `x ${x[0]}..${x[1]} y ${y[0]}..${y[1]}`;
    if (longer[0] !== k0 || longer[1] !== k1) findings.push(`${p}: outline ${box}, its longer side is off the keyline ${k0}..${k1}`);
    if (shorter[0] + shorter[1] !== k0 + k1) findings.push(`${p}: outline ${box}, its shorter side is not centred on ${(k0 + k1) / 2}`);
    const off = bounds.flatMap((b) => [...b.x, ...b.y]).filter((v) => Math.abs(v - Math.round(v)) > 1e-6);
    if (off.length) findings.push(`${p}: outline extrema off the integer pixel lattice (${[...new Set(off)].join(", ")})`);
  }
  for (const f of svgs.map((p) => basename(p))) {
    if (!expected.has(f)) findings.push(`assets/ui/${f}: not declared by lib/ui-glyphs.mjs (stale file)`);
  }
  // Nothing undeclared beside them: a tab raster for a glyph that is not a tab
  // glyph, or a lockup for a retired app, would ship unclaimed.
  const mob = join(ROOT, "resources", "mobile");
  const tabFiles = existsSync(mob) ? readdirSync(mob).filter((f) => /-tab-\d+\.png$/.test(f)).map((f) => `resources/mobile/${f}`) : [];
  for (const r of tabFiles) if (!expectedTabs.has(r)) findings.push(`${r}: not declared by lib/ui-glyphs.mjs (stale file)`);
  for (const l of uiLockupFiles()) if (!expectedLockups.has(l)) findings.push(`${l}: not declared by lib/ui-glyphs.mjs (stale file)`);

  if (load(jsonPath) !== JSON.stringify(uManifest(), null, 2) + "\n") {
    findings.push(`${jsonPath}: drifts from lib/ui-glyphs.mjs output (regenerate, never hand-edit)`);
  }

  // Single-source geometry, the FROZEN-K rule applied to this set.
  // Distinctive names only. TAB_PT / TAB_SIZES were deliberately left out: they
  // are packaging, not geometry a silent drift could corrupt (byte equality
  // already covers any change to them), and they are generic enough that an
  // unrelated future tab strip declaring `const TAB_SIZES` would fail here
  // naming a lib it never touched.
  const GEO = [
    "FRAME_R", "LANE_TOP", "LANE_X", "LANE_END", "FRAME_R_ALTERNATES",
    "MONITOR", "PHONE_BODY_12", "PHONE_HOME_BAR", "PHONE_DETAIL_INSET", "GLOBE", "GLOBE_BULGE_WIDE", "APP_PICKS",
    "LOCKUP_VIEW", "LOCKUP_SCALE", "LOCKUP_FILL",
  ];
  const owners = scriptFiles().filter(
    (f) => rel(f) !== "scripts/lib/ui-glyphs.mjs" && rel(f) !== "scripts/check-invariants.mjs",
  );
  for (const f of owners) {
    const src = read(f);
    for (const name of GEO) {
      if (new RegExp(`(?:^|\\s)(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=`).test(src)) {
        findings.push(`${rel(f)}: re-declares ui glyph constant ${name} (declare only in lib/ui-glyphs.mjs)`);
      }
    }
  }

  return findings;
};

// 10. The demo pointer (pointer-geometry). The same behavioural core as ACTIVITY
//     and UI (shipped bytes equal the lib's output), plus the assertions that
//     make the manifest serve its DOCUMENTED consumption (brand-record-fidelity):
//     a consumer who inlines the svg and passes the tracks to element.animate()
//     must get the signed-off click, so the gate checks what that literally needs
//     (a box that holds the popped halo, a transform origin on every animated
//     part, the ring stroke named among the lengths a scaled frame divides,
//     every event resolving to a state or a track). The geometry claims are read
//     from the lib, the contract claims from the SHIPPED json, so the second set
//     tests what a consumer actually receives.
const POINTER_DIR = "assets/pointer";
checks.POINTER = () => {
  const findings = [];
  const expected = new Map([
    [P_DOT_FILE, pPointerSvg() + "\n"],
    [P_RING_FILE, pPointerRingSvg() + "\n"],
    [P_MANIFEST_FILE, JSON.stringify(pManifest(), null, 2) + "\n"],
  ]);
  for (const f of P_SHIPPED_FILES) {
    const p = `${POINTER_DIR}/${f}`;
    if (!has(p)) findings.push(`${p}: missing (declared by lib/pointer.mjs, run npm run gen:pointer)`);
    else if (load(p) !== expected.get(f)) findings.push(`${p}: drifts from lib/pointer.mjs output (regenerate, never hand-edit)`);
  }
  if (findings.length) return findings;

  // Nothing ships here that the lib does not declare, and never a stylesheet:
  // neither consumer can use an absolute-time keyframe file (see the lib).
  for (const f of readdirSync(join(ROOT, POINTER_DIR))) {
    if (f.endsWith(".css")) findings.push(`${POINTER_DIR}/${f}: a CSS file ships, but neither consumer can use one (lib/pointer.mjs, "NO CSS FILE")`);
    else if (!expected.has(f)) findings.push(`${POINTER_DIR}/${f}: not declared by lib/pointer.mjs (stale file)`);
  }

  // currentColor only: the consumer tints it cream or ink.
  for (const f of [P_DOT_FILE, P_RING_FILE]) {
    const src = load(`${POINTER_DIR}/${f}`);
    if (hexes(src).length) findings.push(`${POINTER_DIR}/${f}: carries a hex color (the pointer is currentColor only)`);
    if (!/currentColor/.test(src)) findings.push(`${POINTER_DIR}/${f}: no currentColor`);
  }
  const ring = load(`${POINTER_DIR}/${P_RING_FILE}`);
  if (!/vector-effect="non-scaling-stroke"/.test(ring)) findings.push(`${POINTER_DIR}/${P_RING_FILE}: the ring is not non-scaling-stroke, so it thickens as it grows`);
  if (!ring.includes(`stroke-width="${P_RING_STROKE}"`)) findings.push(`${POINTER_DIR}/${P_RING_FILE}: stroke-width is not ${P_RING_STROKE}`);

  // Geometry the sign-off depends on.
  if (P_RING_FROM * P_RING_D < P_HALO_D) {
    findings.push(`lib/pointer.mjs: the ring starts at ${P_RING_FROM * P_RING_D}px, inside the ${P_HALO_D}px halo (it must leave the halo's edge)`);
  }
  if (P_DOT_BOX < P_POP.peak * P_HALO_D) {
    findings.push(`lib/pointer.mjs: DOT_BOX ${P_DOT_BOX} is smaller than the popped halo (${P_POP.peak * P_HALO_D}px), so an inline svg clips the pop`);
  }

  // The manifest's documented consumption, read from the shipped file.
  const m = JSON.parse(load(`${POINTER_DIR}/${P_MANIFEST_FILE}`));
  const svgOf = { [P_DOT_FILE]: load(`${POINTER_DIR}/${P_DOT_FILE}`), [P_RING_FILE]: ring };
  const parts = m.parts ?? {};
  const animated = new Set(Object.values(m.motion ?? {}).map((t) => t.part));
  for (const p of Object.keys(m.states?.rest ?? {})) animated.add(p);
  for (const [id, part] of Object.entries(parts)) {
    const src = svgOf[part.in];
    if (!src) findings.push(`${P_MANIFEST_FILE}: part "${id}" names ${part.in}, which does not ship`);
    else if (!src.includes(`data-part="${id}"`)) findings.push(`${part.in}: no data-part="${id}", which ${P_MANIFEST_FILE} declares`);
  }
  for (const id of animated) {
    const part = parts[id];
    if (!part) {
      findings.push(`${P_MANIFEST_FILE}: "${id}" is animated but not declared in parts`);
      continue;
    }
    if (!part.transformBox || !part.transformOrigin) {
      findings.push(`${P_MANIFEST_FILE}: animated part "${id}" declares no transformBox/transformOrigin, so a scale runs about the browser's default origin`);
    }
    const el = new RegExp(`data-part="${id}"[^>]*style="[^"]*transform-box:${part.transformBox};transform-origin:${part.transformOrigin}`);
    if (svgOf[part.in] && !el.test(svgOf[part.in])) {
      findings.push(`${part.in}: data-part="${id}" does not carry the transform origin ${P_MANIFEST_FILE} declares`);
    }
  }
  for (const need of ["dot.box", "ring.box", "ring.strokeWidth"]) {
    if (!(m.units?.divideByHostScale ?? []).includes(need)) {
      findings.push(`${P_MANIFEST_FILE}: units.divideByHostScale omits ${need}, so a scaled frame following it draws the wrong size`);
    }
  }
  for (const [name, t] of Object.entries(m.motion ?? {})) {
    if (!(t.durationMs > 0)) findings.push(`${P_MANIFEST_FILE}: motion.${name} has no positive durationMs`);
    if ("fill" in t) findings.push(`${P_MANIFEST_FILE}: motion.${name} sets a fill mode (every part must return to rest on its own)`);
    const offs = (t.keyframes ?? []).map((k) => k.offset);
    const ascending = offs.every((o, i) => i === 0 || o > offs[i - 1]);
    if (offs[0] !== 0 || offs[offs.length - 1] !== 1 || !ascending) {
      findings.push(`${P_MANIFEST_FILE}: motion.${name} keyframe offsets [${offs.join(",")}] must ascend from 0 to 1`);
    }
  }
  for (const [name, e] of Object.entries(m.events ?? {})) {
    for (const ref of e.does ?? []) {
      const [kind, key] = ref.split(".");
      if (!(kind === "states" || kind === "motion") || !m[kind]?.[key]) {
        findings.push(`${P_MANIFEST_FILE}: events.${name} names ${ref}, which the manifest does not declare`);
      }
    }
  }
  if (!m.reducedMotion) findings.push(`${P_MANIFEST_FILE}: no reducedMotion rendering declared`);
  for (const [id, t] of Object.entries(m.tones ?? {})) {
    if (typeof t !== "object" || !t.color) continue;
    if (!BRAND.includes(t.color.replace("#", "").toLowerCase())) findings.push(`${P_MANIFEST_FILE}: tone ${id} is off-palette ${t.color}`);
  }
  // The svg's own weights are the default tone's, so a consumer that sets
  // nothing draws that tone correctly.
  const def = m.tones?.[m.tones?.default];
  const dot = svgOf[P_DOT_FILE];
  if (def && !new RegExp(`data-part="halo-fill"[^>]*fill-opacity="${def["halo-fill"]}"`).test(dot)) {
    findings.push(`${P_DOT_FILE}: halo-fill's weight is not the default tone's ${def["halo-fill"]}`);
  }
  if (def && !new RegExp(`data-part="halo-edge"[^>]*stroke-opacity="${def["halo-edge"]}"`).test(dot)) {
    findings.push(`${P_DOT_FILE}: halo-edge's weight is not the default tone's ${def["halo-edge"]}`);
  }

  // Single-source geometry. Distinctive names only, as UI does: POP, TONES and
  // AURA are generic enough that an unrelated file could fairly declare them.
  const GEO = ["CORE_D", "HALO_D", "HALO_EDGE", "RING_D", "RING_STROKE", "RING_FROM", "PRESS_SCALE", "RING_GROW", "RING_FADE", "TONE_RULE"];
  const owners = scriptFiles().filter(
    (f) => rel(f) !== "scripts/lib/pointer.mjs" && rel(f) !== "scripts/check-invariants.mjs",
  );
  for (const f of owners) {
    const src = read(f);
    for (const name of GEO) {
      if (new RegExp(`(?:^|\\s)(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=`).test(src)) {
        findings.push(`${rel(f)}: re-declares pointer constant ${name} (declare only in lib/pointer.mjs)`);
      }
    }
  }

  return findings;
};

// 10b. The priority meter (priority-meter-geometry). The same behavioural core
//     as POINTER (shipped bytes equal the lib's output), then the consumption
//     contract read from the SHIPPED json, because byte equality cannot see a
//     regression that was regenerated. A consumer draws ANY scale length from
//     meter.json, so the gate re-derives both worked tables from the json's own
//     numbers and its stated rules: a table that disagrees with its rules would
//     pass a consumer's unit tests and still draw the wrong meter. The reference
//     SVGs are held to being meter.json drawn literally: one rect per bar, no
//     fill or stroke of their own, each bar where the rules put it.
const PRIORITY_DIR = "assets/priority";
const svgAttrs = (s) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
checks.PRIORITY = () => {
  const findings = [];
  const expected = new Map();
  for (let level = 0; level < Q_DEFAULT_LEVEL_COUNT; level++) expected.set(qMeterFile(level), qMeterSvg(level) + "\n");
  expected.set(Q_MANIFEST_FILE, JSON.stringify(qManifest(), null, 2) + "\n");
  for (const f of Q_SHIPPED_FILES) {
    const p = `${PRIORITY_DIR}/${f}`;
    if (!expected.has(f)) findings.push(`lib/priority.mjs: SHIPPED_FILES names ${f}, which no builder produces`);
    else if (!has(p)) findings.push(`${p}: missing (declared by lib/priority.mjs, run npm run gen:priority)`);
    else if (load(p) !== expected.get(f)) findings.push(`${p}: drifts from lib/priority.mjs output (regenerate, never hand-edit)`);
  }
  if (findings.length) return findings;
  for (const f of readdirSync(join(ROOT, PRIORITY_DIR))) {
    if (!expected.has(f)) findings.push(`${PRIORITY_DIR}/${f}: not declared by lib/priority.mjs (stale file)`);
  }

  const m = JSON.parse(load(`${PRIORITY_DIR}/${Q_MANIFEST_FILE}`));
  const bar = m.bar ?? {};
  const op = m.opacity ?? {};
  // The rules as meter.json states them, applied to meter.json's own numbers.
  const countOf = (levelCount) => Math.max(1, levelCount - 1);
  const litOf = (level, levelCount) => Math.max(0, Math.min(level, countOf(levelCount)));
  const opacityOf = (i, level, levelCount) => (i < litOf(level, levelCount) ? op.lit : level > 0 ? op.unlit : op.none);

  // The reference meters: currentColor, rects only, each bar where the rules put it.
  const ref = m.reference ?? {};
  for (let level = 0; level < (ref.levelCount ?? 0); level++) {
    const f = ref.files?.[level];
    if (!f || !expected.has(f)) {
      findings.push(`${Q_MANIFEST_FILE}: reference.files[${level}] names ${f}, which does not ship`);
      continue;
    }
    const src = load(`${PRIORITY_DIR}/${f}`);
    if (hexes(src).length) findings.push(`${f}: carries a hex color (the meter is currentColor only; the level's color is the consumer's)`);
    if (!/^<svg[^>]*fill="currentColor"/.test(src)) findings.push(`${f}: the root does not fill currentColor`);
    const shapes = [...src.replace(/^<svg[^>]*>/, "").matchAll(/<(\w+)\b([^>]*?)\/?>/g)];
    const other = shapes.find((s) => s[1] !== "rect");
    if (other) findings.push(`${f}: draws a <${other[1]}>, but a bar is a <rect> (the reference meters are meter.json's bars drawn literally)`);
    const rects = shapes.filter((s) => s[1] === "rect").map((s) => svgAttrs(s[2]));
    const count = countOf(ref.levelCount);
    if (rects.length !== count) findings.push(`${f}: draws ${rects.length} bars, the rules give ${count} for ${ref.levelCount} levels`);
    rects.forEach((a, i) => {
      for (const k of ["x", "y", "width", "height"]) {
        if (a[k] !== undefined && !Number.isInteger(+a[k])) findings.push(`${f}: bar ${i} ${k}="${a[k]}" is off the integer pixel lattice`);
      }
      if (+a.x !== i * (bar.width + bar.gap) || +a.width !== bar.width || +a.height !== bar.height || +a.rx !== bar.radius) {
        findings.push(`${f}: bar ${i} is x ${a.x} ${a.width}x${a.height} rx ${a.rx}, meter.json's bar puts it at x ${i * (bar.width + bar.gap)} ${bar.width}x${bar.height} rx ${bar.radius}`);
      }
      if (a.fill !== undefined || a.stroke !== undefined) findings.push(`${f}: bar ${i} paints its own fill or stroke (it must take the root's currentColor)`);
      const got = a["fill-opacity"] === undefined ? 1 : +a["fill-opacity"];
      const want = opacityOf(i, level, ref.levelCount);
      if (got !== want) findings.push(`${f}: bar ${i} has opacity ${got}, the rules give ${want} at level ${level}`);
    });
  }

  // The worked table a consumer's tests assert against must be what the rules give.
  if (!(m.examples ?? []).length) findings.push(`${Q_MANIFEST_FILE}: no worked examples, so a consumer cannot prove it implemented these rules`);
  for (const e of m.examples ?? []) {
    const count = countOf(e.levelCount);
    const width = count * bar.width + (count - 1) * bar.gap;
    const opac = Array.from({ length: count }, (_, i) => opacityOf(i, e.level, e.levelCount));
    if (e.width !== width || e.lit !== litOf(e.level, e.levelCount) || JSON.stringify(e.opacities) !== JSON.stringify(opac)) {
      findings.push(`${Q_MANIFEST_FILE}: examples row ${e.levelCount} levels at level ${e.level} disagrees with its own rules (width ${width}, lit ${litOf(e.level, e.levelCount)}, opacities [${opac.join(",")}])`);
    }
  }

  // Device pixels (1B): stated half up, every tabulated value a whole device
  // pixel and equal to round-half-up, and the table must exercise a tie, or a
  // half-down implementation would pass every row.
  const ps = m.pixelSnap ?? {};
  if (ps.roundHalf !== "up") findings.push(`${Q_MANIFEST_FILE}: pixelSnap.roundHalf must be "up" (1.5x bar width and 1.25x gap are exact ties)`);
  const up = (v, d) => Math.floor(v * d + 0.5);
  const snapKeys = [["width", bar.width], ["gap", bar.gap], ["height", bar.height]];
  let tie = false;
  for (const ex of ps.examples ?? []) {
    for (const [k, v] of snapKeys) {
      const dev = ex.device?.[k];
      if ((v * ex.dpr) % 1 === 0.5) tie = true;
      if (!Number.isInteger(dev)) findings.push(`${Q_MANIFEST_FILE}: pixelSnap at ${ex.dpr}x: device.${k} ${dev} is not a whole device pixel`);
      else if (dev !== up(v, ex.dpr)) findings.push(`${Q_MANIFEST_FILE}: pixelSnap at ${ex.dpr}x: device.${k} is ${dev}, but ${v} x ${ex.dpr} rounded half up is ${up(v, ex.dpr)}`);
      else if (Math.abs((ex.layout?.[k] ?? NaN) - dev / ex.dpr) > 1e-4) findings.push(`${Q_MANIFEST_FILE}: pixelSnap at ${ex.dpr}x: layout.${k} is not device / dpr`);
    }
  }
  if (!(ps.examples ?? []).length) findings.push(`${Q_MANIFEST_FILE}: pixelSnap has no worked examples`);
  else if (!tie) findings.push(`${Q_MANIFEST_FILE}: no pixelSnap example lands on an exact .5 tie, so round-half-up is never exercised`);

  // The cap (5B), and the guidance a consumer needs beyond the numbers.
  if (!Number.isInteger(m.maxLevels) || m.maxLevels < (ref.levelCount ?? 0)) {
    findings.push(`${Q_MANIFEST_FILE}: maxLevels ${m.maxLevels} must be a whole number no smaller than the reference scale's ${ref.levelCount}`);
  } else if (!(m.examples ?? []).some((e) => e.levelCount === m.maxLevels)) {
    findings.push(`${Q_MANIFEST_FILE}: the examples never draw the longest scale (${m.maxLevels} levels)`);
  }
  if (m.maxLevels !== Q_MAX_LEVELS) findings.push(`${Q_MANIFEST_FILE}: maxLevels ${m.maxLevels} is not lib/priority.mjs's MAX_LEVELS ${Q_MAX_LEVELS}`);
  for (const k of ["placement", "levelZero", "accessibility", "color"]) {
    if (!m[k]) findings.push(`${Q_MANIFEST_FILE}: no ${k} guidance`);
  }

  // Single-source geometry: no file outside the lib re-declares a meter constant.
  const GEO = ["BAR_W", "BAR_H", "BAR_GAP", "BAR_R", "UNLIT_OPACITY", "NONE_OPACITY", "MAX_LEVELS", "SNAP_EXAMPLE_DPRS"];
  const owners = scriptFiles().filter(
    (f) => rel(f) !== "scripts/lib/priority.mjs" && rel(f) !== "scripts/check-invariants.mjs",
  );
  for (const f of owners) {
    const src = read(f);
    for (const name of GEO) {
      if (new RegExp(`(?:^|\\s)(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=`).test(src)) {
        findings.push(`${rel(f)}: re-declares priority meter constant ${name} (declare only in lib/priority.mjs)`);
      }
    }
  }

  return findings;
};

// 11. The store art (lib/feature-graphic.mjs). Both stores reject a file of the
//     wrong size outright (App Store Connect: "File dimensions are invalid",
//     which is how the header slot first rejected a phone screenshot) and both
//     reject an alpha channel. sharp is not available here, so the PNG header is
//     read directly: width and height from IHDR, the colour type byte (2 = RGB,
//     no alpha), and a walk of the chunk list for tRNS, which can carry
//     transparency even in an RGB file. The expected sizes come from the lib,
//     so a slot change and its gate move together. lockupFindings() adds the
//     composition's own invariants: every stack line fits under the wordmark,
//     and every App Store lockup sits inside its slot's safe box.
const pngHeader = (buf) => {
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47 || buf.toString("ascii", 12, 16) !== "IHDR") return null;
  const chunks = [];
  for (let off = 8; off + 8 <= buf.length; ) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    chunks.push(type);
    if (type === "IEND") break;
    off += 12 + len;
  }
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colourType: buf[25], chunks };
};
checks.STORE = () => {
  const findings = [];
  const rasters = [
    { file: S_FEATURE_FILE, w: S_FEATURE_W, h: S_FEATURE_H },
    ...Object.values(S_APP_STORE_SLOTS),
  ];
  for (const r of rasters) {
    const p = `resources/mobile/${r.file}`;
    if (!has(p)) {
      findings.push(`${p}: missing (declared by lib/feature-graphic.mjs, run npm run gen:icons)`);
      continue;
    }
    const png = pngHeader(readFileSync(join(ROOT, p)));
    if (!png) {
      findings.push(`${p}: not a PNG with a leading IHDR chunk`);
      continue;
    }
    if (png.w !== r.w || png.h !== r.h) findings.push(`${p}: ${png.w}x${png.h}, but its store slot takes exactly ${r.w}x${r.h}`);
    if (png.colourType !== 2) findings.push(`${p}: PNG colour type ${png.colourType}, must be 2 (RGB, no alpha) - both stores reject transparency`);
    if (png.chunks.includes("tRNS")) findings.push(`${p}: carries a tRNS chunk (transparency) - both stores reject it`);
  }
  findings.push(...sLockupFindings());
  return findings;
};

// 12. The board's outcome-line contract (brand-record-fidelity). Every move after
//     Design is a turn-end Text match in kangentic.json on the last line an agent
//     prints, and that line is written in a different file: the skill the column
//     sends (`/pull-request` prints `PR: ready to merge`), or the column's own
//     message (Design's contract prints `Design: shelved`). Nothing else connects
//     the two, so renaming a line on one side leaves the row waiting forever and
//     the card parked with no error anywhere. The kangentic repo guards the same
//     pairing with a unit test; here it is a check, so it runs in CI.
//
//     Each column's PRINTERS are every message it sends (on enter, on turn end,
//     on exit) plus, for a message that is a slash command, that skill's SKILL.md.
//     Every plain pattern an agent-sourced Text match waits for must appear in a
//     printer. Patterns with `*` or a leading `!`, and `from: "user"` matches
//     (Design's "signed off"), are what a PERSON types, so no file prints them.
//     One direction only: a skill may print a line no row reads (`PR: blocked`
//     is a stop by design), but a row may not wait for a line nothing prints.
const BOARD_FILE = "kangentic.json";
const rowPatterns = (condition) => {
  if (!condition || typeof condition !== "object" || !("text" in condition)) return [];
  const t = condition.text;
  if (typeof t === "string") return [t];
  if (Array.isArray(t)) return t;
  if (t && typeof t === "object" && t.from !== "user") return t.patterns ?? [];
  return [];
};
checks.BOARD = () => {
  const findings = [];
  if (!has(BOARD_FILE)) return [`${BOARD_FILE}: missing (the committed board configuration)`];
  let board;
  try {
    board = JSON.parse(load(BOARD_FILE));
  } catch (e) {
    return [`${BOARD_FILE}: not valid JSON (${e.message})`];
  }
  for (const col of board.columns ?? []) {
    const a = col.automations ?? {};
    const rows = [...(a.onEnter ?? []), ...(a.onTurnEnd ?? []), ...(a.onExit ?? [])];
    const printers = [];
    for (const row of rows) {
      if (typeof row.message !== "string") continue;
      printers.push(row.message);
      const slash = /^\/([a-z0-9-]+)/.exec(row.message.trim());
      if (!slash) continue;
      const skill = `.claude/skills/${slash[1]}/SKILL.md`;
      if (has(skill)) printers.push(load(skill));
      else findings.push(`${col.name}: sends /${slash[1]}, but ${skill} does not exist`);
    }
    for (const row of a.onTurnEnd ?? []) {
      for (const p of rowPatterns(row.condition)) {
        if (p.startsWith("!") || p.includes("*")) continue;
        if (!printers.some((text) => text.includes(p))) {
          findings.push(`${col.name}: "${row.name}" waits for the line "${p}", but nothing this column sends prints it`);
        }
      }
    }
  }
  return findings;
};

// 13. This gate's own record (brand-record-fidelity). Three records ENUMERATE
//     the checks that run, and all three had drifted: the header above named six
//     of nine, CLAUDE.md named five in one place and three in another, ci.yml
//     named a different five. MONO, ACTIVITY and UI were each added without any
//     of them. Restating a roster in four places is what drifted; deriving the
//     assertion from `order` is what cannot.
//
//     This is the byte-equality idiom ACTIVITY and UI already use, pointed at
//     prose instead of SVG. Comment leaders are stripped BEFORE whitespace is
//     collapsed, so a roster may wrap across `//` or `#` lines and no site has
//     to hold it on one long line to satisfy the check.
const RECORD_SITES = [
  ["scripts/check-invariants.mjs", "the header comment"],
  ["CLAUDE.md", "the Project Structure map"],
  [".github/workflows/ci.yml", "the Brand invariants step comment"],
];
const flat = (s) => s.replace(/^[ \t]*(?:\/\/|#)[ \t]?/gm, "").replace(/\s+/g, " ");
checks.RECORD = () => {
  const findings = [];
  // Derived, never written out: adding a check changes this string, and every
  // site fails until its record catches up. A pinned literal here would just be
  // one more record to forget.
  const roster = order.join(", ");
  for (const [site, where] of RECORD_SITES) {
    if (!has(site)) {
      findings.push(`${site}: missing (declared as a record site)`);
      continue;
    }
    if (!flat(load(site)).includes(roster)) {
      findings.push(`${site}: ${where} does not enumerate the ${order.length} registered checks (expected "${roster}")`);
    }
  }
  return findings;
};

// ---------------------------------------------------------------------------
// `order` is the single source for the roster every record above must quote.
const order = ["PALETTE", "SPRITE", "TIERING", "FROZEN-K", "BANNED", "MONO", "ANIMATION", "ACTIVITY", "UI", "POINTER", "PRIORITY", "STORE", "BOARD", "RECORD"];
let failed = 0;
console.log("Kangentic brand invariants (mechanical gate)\n");
for (const name of order) {
  let findings;
  try {
    findings = checks[name]();
  } catch (e) {
    findings = [`check error: ${e.message}`];
  }
  const pad = name.padEnd(9);
  if (findings.length === 0) {
    console.log(`  ${pad} PASS`);
  } else {
    failed += findings.length;
    console.log(`  ${pad} FAIL`);
    for (const f of findings) console.log(`      - ${f}`);
  }
}
console.log("");
if (failed) {
  console.log(`${failed} blocking finding${failed === 1 ? "" : "s"}. Mechanical invariants must pass before human sign-off.`);
  process.exit(1);
}
console.log("All mechanical invariants pass. Aesthetic sign-off is still a human decision.");
