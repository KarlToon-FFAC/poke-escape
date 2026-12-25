/**
 * R38 player / teammate human trainer sprite renderer (PE-044).
 *
 * Uses binary-faithful Gen-3 FRLG trainer sprites copied from this repository's
 * `main` branch into `aurora/frlg/trainers/` (see `aurora/frlg/CREDITS-frlg.md`).
 *
 * Sheet layout verified visually for all 4 files (48x128 = 3 cols x 4 rows, 16x32 frame):
 *   - row 0: down  (col 0 stand, col 1 step A, col 2 step B)
 *   - row 1: up
 *   - row 2: left
 *   - row 3: right
 *
 * Every frame uses pre-measured opaque tight bounds [sx, sy, sw, sh] so transparent
 * bottom margins (0px on down/up step frames, 1px on stand & left/right frames) are
 * stripped identically across browsers and headless Node tests. The rendered foot
 * bottom sits pixel-flush on world `(x, y)` at exact integer 2x scale (36–40px tall
 * matching the 32px 2x-scaled GBA tile grid) with zero vertical bobbing.
 */

export const trainerURLs = Object.freeze({
  red:           new URL('./frlg/trainers/red.png', import.meta.url).href,
  leaf:          new URL('./frlg/trainers/leaf.png', import.meta.url).href,
  cooltrainer_m: new URL('./frlg/trainers/cooltrainer_m.png', import.meta.url).href,
  cooltrainer_f: new URL('./frlg/trainers/cooltrainer_f.png', import.meta.url).href,
});

const SHEET_W = 48;
const SHEET_H = 128;
const SCALE = 2;
const WALK_FPS = 7.5;
const WALK_SEQ = Object.freeze([0, 1, 0, 2]); // stand -> left step -> stand -> right step

// Pre-measured tight opaque pixel crops [sx, sy, sw, sh] per [row][col].
const TRAINERS = Object.freeze([
  Object.freeze({
    key: 'red',
    url: trainerURLs.red,
    crops: Object.freeze([
      [[1, 12, 14, 19], [16, 13, 15, 19], [33, 13, 15, 19]], // down
      [[1, 44, 14, 19], [17, 45, 14, 19], [33, 45, 14, 19]], // up
      [[0, 76, 14, 19], [16, 77, 14, 18], [32, 77, 14, 18]], // left
      [[2, 108, 14, 19], [18, 109, 14, 18], [34, 109, 14, 18]], // right
    ]),
  }),
  Object.freeze({
    key: 'leaf',
    url: trainerURLs.leaf,
    crops: Object.freeze([
      [[1, 12, 14, 19], [17, 13, 14, 19], [33, 13, 14, 19]],
      [[1, 44, 14, 19], [17, 45, 14, 19], [33, 45, 14, 19]],
      [[1, 76, 15, 19], [17, 77, 15, 18], [33, 77, 15, 18]],
      [[0, 108, 15, 19], [16, 109, 15, 18], [32, 109, 15, 18]],
    ]),
  }),
  Object.freeze({
    key: 'cooltrainer_m',
    url: trainerURLs.cooltrainer_m,
    crops: Object.freeze([
      [[1, 11, 14, 20], [16, 12, 15, 20], [33, 12, 15, 20]],
      [[1, 43, 14, 20], [17, 44, 14, 20], [33, 44, 14, 20]],
      [[1, 75, 14, 20], [17, 76, 14, 19], [33, 76, 14, 19]],
      [[1, 107, 14, 20], [17, 108, 14, 19], [33, 108, 14, 19]],
    ]),
  }),
  Object.freeze({
    key: 'cooltrainer_f',
    url: trainerURLs.cooltrainer_f,
    crops: Object.freeze([
      [[1, 11, 14, 20], [17, 12, 14, 20], [33, 12, 14, 20]],
      [[1, 43, 14, 20], [17, 44, 14, 20], [33, 44, 14, 20]],
      [[2, 75, 14, 20], [18, 76, 14, 19], [34, 76, 14, 19]],
      [[0, 107, 14, 20], [16, 108, 14, 19], [32, 108, 14, 19]],
    ]),
  }),
]);

// Matches PMD_DIRECTIONS in aurora/roster/index.js & drawWalk in aurora/mon.js:
//   0: down, 1: down-right, 2: right, 3: up-right, 4: up, 5: up-left, 6: left, 7: down-left
const PMD_INDEX_TO_ROW = Object.freeze([0, 3, 3, 3, 1, 2, 2, 2]);
const DIR_STRING_TO_ROW = Object.freeze({
  down: 0,
  front: 0,
  'down-right': 3,
  right: 3,
  'up-right': 3,
  up: 1,
  back: 1,
  'up-left': 2,
  left: 2,
  'down-left': 2,
});

const imgCache = new Map();

function getEntry(spec) {
  if (typeof Image === 'undefined') return null;
  let entry = imgCache.get(spec.key);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false };
    const finalize = () => {
      if (entry.loaded || entry.failed) return;
      if (img.naturalWidth === SHEET_W && img.naturalHeight === SHEET_H) {
        entry.loaded = true;
      } else {
        entry.failed = true;
      }
    };
    img.onload = finalize;
    img.onerror = () => { entry.failed = true; };
    img.src = spec.url;
    if (img.complete) finalize();
    imgCache.set(spec.key, entry);
  } else if (!entry.loaded && !entry.failed && entry.img.complete) {
    if (entry.img.naturalWidth === SHEET_W && entry.img.naturalHeight === SHEET_H) {
      entry.loaded = true;
    } else {
      entry.failed = true;
    }
  }
  return entry;
}

if (typeof Image !== 'undefined') {
  getEntry(TRAINERS[0]);
  getEntry(TRAINERS[1]);
}

function resolveRow(dir) {
  if (typeof dir === 'number' && Number.isFinite(dir)) {
    const n = Math.floor(dir);
    return PMD_INDEX_TO_ROW[((n % 8) + 8) % 8];
  }
  if (typeof dir === 'string' && Object.prototype.hasOwnProperty.call(DIR_STRING_TO_ROW, dir)) {
    return DIR_STRING_TO_ROW[dir];
  }
  return 0;
}

function resolveCol(walkTime) {
  if (!Number.isFinite(walkTime) || walkTime <= 0) return 0;
  const phase = Math.floor(walkTime * WALK_FPS) % WALK_SEQ.length;
  return WALK_SEQ[phase];
}

function resolveVariant(variant) {
  const n = Math.trunc(Number(variant) || 0);
  return ((n % TRAINERS.length) + TRAINERS.length) % TRAINERS.length;
}

/**
 * Draw a grounded FRLG human trainer sprite at world foot center `(x, y)`.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x World foot center X
 * @param {number} y World foot bottom Y
 * @param {string|number} [dir='down'] Matches `drawWalk` direction strings or 0..7 index
 * @param {number} [walkTime=0] Walk elapsed time in seconds; `<= 0` draws standing frame
 * @param {number} [variant=0] 0=red, 1=leaf, 2=cooltrainer_m, 3=cooltrainer_f (wraps mod 4)
 * @returns {boolean} `true` if drawn, `false` when loading/failed/invalid inputs
 */
export function drawTrainer(ctx, x, y, dir = 'down', walkTime = 0, variant = 0) {
  if (!ctx || typeof ctx.drawImage !== 'function') return false;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;

  const spec = TRAINERS[resolveVariant(variant)];
  const entry = getEntry(spec);
  if (!entry || entry.failed || !entry.loaded) return false;

  const row = resolveRow(dir);
  const col = resolveCol(walkTime);
  const [sx, sy, sw, sh] = spec.crops[row][col];

  const dw = sw * SCALE;
  const dh = sh * SCALE;
  const fx = Math.round(x);
  const fy = Math.round(y);
  const dx = Math.round(fx - dw / 2);
  const dy = fy - dh;

  if (typeof ctx.save === 'function') ctx.save();
  if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function' && typeof ctx.fill === 'function') {
    ctx.fillStyle = 'rgba(18, 28, 36, 0.14)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(18, 28, 36, 0.22)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1, 9.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
  ctx.drawImage(entry.img, sx, sy, sw, sh, dx, dy, dw, dh);
  if (typeof ctx.restore === 'function') ctx.restore();
  return true;
}
