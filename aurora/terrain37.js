// R37I6: Seamless pixel-hard 47-tile blob / edge-corner terrain blending for world28.js.
// Contract: blendTerrain(ctx, tx, ty, dx, dy, getTile, paint)
//   - Only clips pixel-stepped regions aligned to the 2px FRLG texel grid and invokes paint(t)
//     for existing adjacent clean ground tiles (no gradients, no shadows, no procedural textures).
//   - Excludes buildings, doors/stone-brick accents, bridges, boardwalks, water, cliffs, rocks,
//     smash boulders, and trees from being painted over; preserves straight city stone & road edges.

const TILE = 32;

// Tile IDs matching aurora/world28.js
const T_GRASS = 0;
const T_TALL_GRASS = 1;
const T_DIRT = 2;
const T_STONE = 3;
const T_STONE_TILE = 4;
const T_SAND = 5;
const T_SHALLOW = 6;
const T_DEEP = 7;
const T_BRIDGE = 8;
const T_TREE = 9;
const T_CLIFF = 10;
const T_SMASH = 11;
const T_ROCK = 12;
const T_BUILDING = 13;
const T_WATER_SHORE = 14;
const T_RUIN_FLOOR = 15;
const T_BOARDWALK = 16;
const T_FARMLAND = 17;
const T_GRAVEL = 18;
const T_WETLAND = 19;

const MAX_TILE_ID = 19;

// Layer priority (lower = background receiving overlays, higher = foreground edging over lower).
// -1 means excluded (never drawn over, never sampled as a paint() source).
const PRIORITY = new Int8Array(MAX_TILE_ID + 1);
PRIORITY.fill(-1);
PRIORITY[T_FARMLAND] = 10;
PRIORITY[T_RUIN_FLOOR] = 20;
PRIORITY[T_WETLAND] = 30;
PRIORITY[T_GRAVEL] = 40;
PRIORITY[T_SAND] = 50;
PRIORITY[T_DIRT] = 60;
PRIORITY[T_GRASS] = 70;
PRIORITY[T_STONE] = 80;

// Clean seamless ground tiles safe to pass to paint(t) (excludes tall grass blades, trees, etc.)
const IS_CLEAN_SOURCE = new Uint8Array(MAX_TILE_ID + 1);
IS_CLEAN_SOURCE[T_GRASS] = 1;
IS_CLEAN_SOURCE[T_DIRT] = 1;
IS_CLEAN_SOURCE[T_STONE] = 1;
IS_CLEAN_SOURCE[T_SAND] = 1;
IS_CLEAN_SOURCE[T_RUIN_FLOOR] = 1;
IS_CLEAN_SOURCE[T_FARMLAND] = 1;
IS_CLEAN_SOURCE[T_GRAVEL] = 1;
IS_CLEAN_SOURCE[T_WETLAND] = 1;

// Soft ground tiles eligible for organic/road blending and stone plaza corner fillets
const IS_SOFT_GROUND = new Uint8Array(MAX_TILE_ID + 1);
IS_SOFT_GROUND[T_GRASS] = 1;
IS_SOFT_GROUND[T_DIRT] = 1;
IS_SOFT_GROUND[T_SAND] = 1;
IS_SOFT_GROUND[T_RUIN_FLOOR] = 1;
IS_SOFT_GROUND[T_FARMLAND] = 1;
IS_SOFT_GROUND[T_GRAVEL] = 1;
IS_SOFT_GROUND[T_WETLAND] = 1;

// Materials that blend directly over T_STONE edges (R37I7: stone<->sand, stone<->gravel, stone<->dirt)
const IS_STONE_EDGE_SRC = new Uint8Array(MAX_TILE_ID + 1);
IS_STONE_EDGE_SRC[T_SAND] = 1;
IS_STONE_EDGE_SRC[T_GRAVEL] = 1;
IS_STONE_EDGE_SRC[T_DIRT] = 1;

// Reusable scratch buffers to keep chunk rendering allocation-free
const RECT_BUF = new Int16Array(128); // [x, y, w, h] * 32 max rects per source pass
const SRC_LIST = new Int8Array(8);
let rectLen = 0;

function resetRects() {
  rectLen = 0;
}

function pushRect(x, y, w, h) {
  if (w <= 0 || h <= 0 || rectLen + 4 > RECT_BUF.length) return;
  RECT_BUF[rectLen++] = x;
  RECT_BUF[rectLen++] = y;
  RECT_BUF[rectLen++] = w;
  RECT_BUF[rectLen++] = h;
}

// Fast deterministic integer hash (matches tile-coordinate stability, zero Math.random)
function hashInt(tx, ty, seed) {
  let n = Math.imul(tx | 0, 374761393) ^ Math.imul(ty | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

// Normalize raw tile ID for neighbor lookup: trees sit on grass, excluded/invalid return -1
function normNeighbor(t) {
  if (t === T_TREE) return T_GRASS;
  if (typeof t !== 'number' || (t | 0) !== t || t < 0 || t > MAX_TILE_ID) return -1;
  return IS_CLEAN_SOURCE[t] ? t : -1;
}

// Exact 2px-texel stepped chamfer inside one corner of a 32x32 tile.
// corner: 0=TL, 1=TR, 2=BL, 3=BR; size: 4 or 6.
function pushCornerChamfer(corner, size) {
  if (size === 4) {
    if (corner === 0) {
      pushRect(0, 0, 4, 2);
      pushRect(0, 2, 2, 2);
    } else if (corner === 1) {
      pushRect(28, 0, 4, 2);
      pushRect(30, 2, 2, 2);
    } else if (corner === 2) {
      pushRect(0, 30, 4, 2);
      pushRect(0, 28, 2, 2);
    } else {
      pushRect(28, 30, 4, 2);
      pushRect(30, 28, 2, 2);
    }
    return;
  }
  // size === 6 (default 3-step 45° FRLG chamfer)
  if (corner === 0) {
    pushRect(0, 0, 6, 2);
    pushRect(0, 2, 4, 2);
    pushRect(0, 4, 2, 2);
  } else if (corner === 1) {
    pushRect(26, 0, 6, 2);
    pushRect(28, 2, 4, 2);
    pushRect(30, 4, 2, 2);
  } else if (corner === 2) {
    pushRect(0, 30, 6, 2);
    pushRect(0, 28, 4, 2);
    pushRect(0, 26, 2, 2);
  } else {
    pushRect(26, 30, 6, 2);
    pushRect(28, 28, 4, 2);
    pushRect(30, 26, 2, 2);
  }
}

// Rounded convex inner elbow fillet anchored inside (edge, edge) to smooth orthogonal junctions
function pushInnerBend(corner, edge) {
  if (edge === 2) {
    if (corner === 0) {
      pushRect(2, 2, 6, 2);
      pushRect(2, 4, 4, 2);
      pushRect(2, 6, 2, 2);
    } else if (corner === 1) {
      pushRect(24, 2, 6, 2);
      pushRect(26, 4, 4, 2);
      pushRect(28, 6, 2, 2);
    } else if (corner === 2) {
      pushRect(2, 28, 6, 2);
      pushRect(2, 26, 4, 2);
      pushRect(2, 24, 2, 2);
    } else {
      pushRect(24, 28, 6, 2);
      pushRect(26, 26, 4, 2);
      pushRect(28, 24, 2, 2);
    }
    return;
  }
  // edge === 4
  if (corner === 0) {
    pushRect(4, 4, 6, 2);
    pushRect(4, 6, 4, 2);
    pushRect(4, 8, 2, 2);
  } else if (corner === 1) {
    pushRect(22, 4, 6, 2);
    pushRect(24, 6, 4, 2);
    pushRect(26, 8, 2, 2);
  } else if (corner === 2) {
    pushRect(4, 26, 6, 2);
    pushRect(4, 24, 4, 2);
    pushRect(4, 22, 2, 2);
  } else {
    pushRect(22, 26, 6, 2);
    pushRect(24, 24, 4, 2);
    pushRect(26, 22, 2, 2);
  }
}

// Clip buffered pixel rects at (ox, oy) and invoke paint(src) exactly once (no alpha stacking)
function flushClip(ctx, ox, oy, src, paint) {
  if (rectLen === 0) return;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < rectLen; i += 4) {
    ctx.rect(ox + RECT_BUF[i], oy + RECT_BUF[i + 1], RECT_BUF[i + 2], RECT_BUF[i + 3]);
  }
  ctx.clip();
  paint(src);
  ctx.restore();
}

// Corner-only rounding for T_STONE plazas and T_TALL_GRASS outer corners (keeps straight edges intact)
function applyCornerOnly(ctx, ox, oy, n, s, w, e, nw, ne, sw, se, paint) {
  let count = 0;
  // Collect distinct sources matching any of the 4 outer corners
  const cornerSrc = [-1, -1, -1, -1];
  if (n >= 0 && n === w && n === nw) cornerSrc[0] = n;
  if (n >= 0 && n === e && n === ne) cornerSrc[1] = n;
  if (s >= 0 && s === w && s === sw) cornerSrc[2] = s;
  if (s >= 0 && s === e && s === se) cornerSrc[3] = s;

  for (let c = 0; c < 4; c++) {
    const src = cornerSrc[c];
    if (src < 0) continue;
    let seen = false;
    for (let i = 0; i < count; i++) {
      if (SRC_LIST[i] === src) { seen = true; break; }
    }
    if (!seen) SRC_LIST[count++] = src;
  }
  for (let i = 0; i < count; i++) {
    const src = SRC_LIST[i];
    resetRects();
    for (let c = 0; c < 4; c++) {
      if (cornerSrc[c] === src) pushCornerChamfer(c, 6);
    }
    flushClip(ctx, ox, oy, src, paint);
  }
}

// Shared 47-tile blob emitter for both soft-ground transitions and T_STONE<->(sand|gravel|dirt) edges
function emitBlobTransition(ctx, tx, ty, ox, oy, cur, src, n, s, w, e, nw, ne, sw, se, paint) {
  const mN = n === src;
  const mS = s === src;
  const mW = w === src;
  const mE = e === src;
  const mNW = nw === src;
  const mNE = ne === src;
  const mSW = sw === src;
  const mSE = se === src;

  const sN = n === cur;
  const sS = s === cur;
  const sW = w === cur;
  const sE = e === cur;
  const sNW = nw === cur;
  const sNE = ne === cur;
  const sSW = sw === cur;
  const sSE = se === cur;

  const isStoneEdge = cur === T_STONE;
  const isDirtPair = cur === T_DIRT || src === T_DIRT;
  // Soft dirt trails stay razor-narrow (2px); stone<->(sand|gravel|dirt) and organic pairs use 4px
  const edge = !isStoneEdge && isDirtPair ? 2 : 4;
  const cap = edge + 2; // 4 for soft dirt trails, 6 for stone/organic pairs
  const alignGrassHem = isStoneEdge && src === T_DIRT;

  resetRects();

  // Orthogonal edge strips (exact constant width at tile borders for seamless stitching)
  if (alignGrassHem) {
    // Taper T_DIRT road ends flush with the 2px grass hem of 1-tile dirt paths meeting T_STONE
    if (mN) {
      const tl = sW && !mW && !mNW && nw === T_GRASS ? 2 : 0;
      const tr = sE && !mE && !mNE && ne === T_GRASS ? 2 : 0;
      pushRect(tl, 0, TILE - tl - tr, 2);
      pushRect(tl + (tl ? 2 : 0), 2, TILE - tl - tr - (tl ? 2 : 0) - (tr ? 2 : 0), 2);
    }
    if (mS) {
      const bl = sW && !mW && !mSW && sw === T_GRASS ? 2 : 0;
      const br = sE && !mE && !mSE && se === T_GRASS ? 2 : 0;
      pushRect(bl, TILE - 2, TILE - bl - br, 2);
      pushRect(bl + (bl ? 2 : 0), TILE - 4, TILE - bl - br - (bl ? 2 : 0) - (br ? 2 : 0), 2);
    }
    if (mW) {
      const wt = sN && !mN && !mNW && nw === T_GRASS ? 2 : 0;
      const wb = sS && !mS && !mSW && sw === T_GRASS ? 2 : 0;
      pushRect(0, wt, 2, TILE - wt - wb);
      pushRect(2, wt + (wt ? 2 : 0), 2, TILE - wt - wb - (wt ? 2 : 0) - (wb ? 2 : 0));
    }
    if (mE) {
      const et = sN && !mN && !mNE && ne === T_GRASS ? 2 : 0;
      const eb = sS && !mS && !mSE && se === T_GRASS ? 2 : 0;
      pushRect(TILE - 2, et, 2, TILE - et - eb);
      pushRect(TILE - 4, et + (et ? 2 : 0), 2, TILE - et - eb - (et ? 2 : 0) - (eb ? 2 : 0));
    }
  } else {
    if (mN) pushRect(0, 0, TILE, edge);
    if (mS) pushRect(0, TILE - edge, TILE, edge);
    if (mW) pushRect(0, 0, edge, TILE);
    if (mE) pushRect(TILE - edge, 0, edge, TILE);
  }

  // Subtle deterministic interior pixel tufts on organic boundaries (strictly inside [10..22))
  if (!isDirtPair) {
    if (mN && !mS) {
      const h = hashInt(tx, ty, src * 17 + 1);
      if ((h & 3) !== 0) pushRect(10 + ((h >>> 2) & 3) * 2, edge, ((h >>> 4) & 1) ? 6 : 4, 2);
    }
    if (mS && !mN) {
      const h = hashInt(tx, ty, src * 17 + 2);
      if ((h & 3) !== 0) pushRect(10 + ((h >>> 2) & 3) * 2, TILE - edge - 2, ((h >>> 4) & 1) ? 6 : 4, 2);
    }
    if (mW && !mE) {
      const h = hashInt(tx, ty, src * 17 + 3);
      if ((h & 3) !== 0) pushRect(edge, 10 + ((h >>> 2) & 3) * 2, 2, ((h >>> 4) & 1) ? 6 : 4);
    }
    if (mE && !mW) {
      const h = hashInt(tx, ty, src * 17 + 4);
      if ((h & 3) !== 0) pushRect(TILE - edge - 2, 10 + ((h >>> 2) & 3) * 2, 2, ((h >>> 4) & 1) ? 6 : 4);
    }
  }

  // Rounded inner bends where two perpendicular edges meet the same source
  if (mN && mW) pushInnerBend(0, edge);
  if (mN && mE) pushInnerBend(1, edge);
  if (mS && mW) pushInnerBend(2, edge);
  if (mS && mE) pushInnerBend(3, edge);

  // Outer diagonal corner chamfers (only inside genuine 3-tile cur elbows, avoiding structural edges)
  if (mNW && sN && sW) pushCornerChamfer(0, cap);
  if (mNE && sN && sE) pushCornerChamfer(1, cap);
  if (mSW && sS && sW) pushCornerChamfer(2, cap);
  if (mSE && sS && sE) pushCornerChamfer(3, cap);

  // Exact seam-matching shoulders adjacent to those diagonal inner-corner chamfers
  if (mN && sE && sNE) pushRect(30, edge, 2, 2);
  if (mW && sS && sSW) pushRect(edge, 30, 2, 2);
  if (mN && sW && sNW) pushRect(0, edge, 2, 2);
  if (mE && sS && sSE) pushRect(30 - edge, 30, 2, 2);
  if (mS && sE && sSE) pushRect(30, 30 - edge, 2, 2);
  if (mW && sN && sNW) pushRect(edge, 0, 2, 2);
  if (mS && sW && sSW) pushRect(0, 30 - edge, 2, 2);
  if (mE && sN && sNE) pushRect(30 - edge, 0, 2, 2);

  flushClip(ctx, ox, oy, src, paint);
}

// Collect unique edge-overlay sources for T_STONE (sand, gravel, dirt), sorted ascending by priority
function collectStoneEdgeSources(n, s, w, e, nw, ne, sw, se) {
  let count = 0;
  const cand = [n, s, w, e, nw, ne, sw, se];
  for (let i = 0; i < 8; i++) {
    const t = cand[i];
    if (t < 0 || !IS_STONE_EDGE_SRC[t]) continue;
    let seen = false;
    for (let j = 0; j < count; j++) {
      if (SRC_LIST[j] === t) { seen = true; break; }
    }
    if (!seen) SRC_LIST[count++] = t;
  }
  for (let i = 1; i < count; i++) {
    const val = SRC_LIST[i];
    const p = PRIORITY[val];
    let j = i - 1;
    while (j >= 0 && PRIORITY[SRC_LIST[j]] > p) {
      SRC_LIST[j + 1] = SRC_LIST[j];
      j--;
    }
    SRC_LIST[j + 1] = val;
  }
  return count;
}

// Apply stone curb bevels onto soft ground at genuine inner stone elbows only (straight edges untouched)
function applyStoneCornersOnSoft(ctx, ox, oy, n, s, w, e, nw, ne, sw, se, paint) {
  resetRects();
  if (n === T_STONE && w === T_STONE && nw === T_STONE) pushCornerChamfer(0, 6);
  if (n === T_STONE && e === T_STONE && ne === T_STONE) pushCornerChamfer(1, 6);
  if (s === T_STONE && w === T_STONE && sw === T_STONE) pushCornerChamfer(2, 6);
  if (s === T_STONE && e === T_STONE && se === T_STONE) pushCornerChamfer(3, 6);
  flushClip(ctx, ox, oy, T_STONE, paint);
}

// Collect unique higher-priority clean sources (excluding T_STONE, handled corner-only)
function collectOverlaySources(curPri, n, s, w, e, nw, ne, sw, se) {
  let count = 0;
  const cand = [n, s, w, e, nw, ne, sw, se];
  for (let i = 0; i < 8; i++) {
    const t = cand[i];
    if (t < 0 || t === T_STONE) continue;
    if (PRIORITY[t] <= curPri) continue;
    let seen = false;
    for (let j = 0; j < count; j++) {
      if (SRC_LIST[j] === t) { seen = true; break; }
    }
    if (!seen) SRC_LIST[count++] = t;
  }
  // Insertion sort ascending by priority (0 allocations; count <= 6)
  for (let i = 1; i < count; i++) {
    const val = SRC_LIST[i];
    const p = PRIORITY[val];
    let j = i - 1;
    while (j >= 0 && PRIORITY[SRC_LIST[j]] > p) {
      SRC_LIST[j + 1] = SRC_LIST[j];
      j--;
    }
    SRC_LIST[j + 1] = val;
  }
  return count;
}

/**
 * Blend terrain boundaries onto an already-drawn 32x32 base tile using 8-neighbor
 * Tiled edge/corner (47-tile blob) masking and pixel-stepped clips.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} tx - tile X coordinate in world grid
 * @param {number} ty - tile Y coordinate in world grid
 * @param {number} dx - pixel X destination of this 32x32 tile
 * @param {number} dy - pixel Y destination of this 32x32 tile
 * @param {(tx: number, ty: number) => number} getTile - returns world28.js tile ID
 * @param {(tileId: number) => void} paint - draws a clean 32x32 tile of tileId at (dx, dy)
 */
export function blendTerrain(ctx, tx, ty, dx, dy, getTile, paint) {
  if (!ctx || typeof getTile !== 'function' || typeof paint !== 'function') return;
  if (typeof ctx.save !== 'function' || typeof ctx.beginPath !== 'function' ||
      typeof ctx.rect !== 'function' || typeof ctx.clip !== 'function' ||
      typeof ctx.restore !== 'function') {
    return;
  }

  const cur = getTile(tx, ty);
  if (typeof cur !== 'number' || (cur | 0) !== cur || cur < 0 || cur > MAX_TILE_ID) return;

  // Explicitly exclude buildings, stone-brick/doormats, bridges, boardwalks, water, cliffs, rocks, smash, trees
  if (cur !== T_TALL_GRASS && !IS_SOFT_GROUND[cur] && cur !== T_STONE) return;

  const n = normNeighbor(getTile(tx, ty - 1));
  const s = normNeighbor(getTile(tx, ty + 1));
  const w = normNeighbor(getTile(tx - 1, ty));
  const e = normNeighbor(getTile(tx + 1, ty));
  const nw = normNeighbor(getTile(tx - 1, ty - 1));
  const ne = normNeighbor(getTile(tx + 1, ty - 1));
  const sw = normNeighbor(getTile(tx - 1, ty + 1));
  const se = normNeighbor(getTile(tx + 1, ty + 1));

  // Fast interior skip: all 8 neighbors match cur (zero clip/paint overhead)
  if (n === cur && s === cur && w === cur && e === cur &&
      nw === cur && ne === cur && sw === cur && se === cur) {
    return;
  }

  const ox = dx | 0;
  const oy = dy | 0;

  // 1. Tall grass patches: corner-only rounding from uniform clean ground (keeps encounter bounds honest)
  if (cur === T_TALL_GRASS) {
    applyCornerOnly(ctx, ox, oy, n, s, w, e, nw, ne, sw, se, paint);
    return;
  }

  // 2. City paved stone:
  //    - grass/farmland/wetland/ruin stay straight with crisp 6px outer corner chamfers
  //    - sand/gravel/dirt blend smoothly across stone road edges & corners (R37I7)
  if (cur === T_STONE) {
    const keepCorner = (t) => (t >= 0 && IS_SOFT_GROUND[t] && !IS_STONE_EDGE_SRC[t] ? t : -1);
    applyCornerOnly(
      ctx, ox, oy,
      keepCorner(n), keepCorner(s), keepCorner(w), keepCorner(e),
      keepCorner(nw), keepCorner(ne), keepCorner(sw), keepCorner(se),
      paint
    );
    const stoneSrcCount = collectStoneEdgeSources(n, s, w, e, nw, ne, sw, se);
    for (let i = 0; i < stoneSrcCount; i++) {
      emitBlobTransition(ctx, tx, ty, ox, oy, cur, SRC_LIST[i], n, s, w, e, nw, ne, sw, se, paint);
    }
    return;
  }

  // 3. Soft ground terrains: layered 47-tile blob transitions from higher-priority adjacent clean sources
  const curPri = PRIORITY[cur];
  const srcCount = collectOverlaySources(curPri, n, s, w, e, nw, ne, sw, se);
  for (let i = 0; i < srcCount; i++) {
    emitBlobTransition(ctx, tx, ty, ox, oy, cur, SRC_LIST[i], n, s, w, e, nw, ne, sw, se, paint);
  }

  // 4. City stone curb bevels at genuine inner stone elbows onto non-edge-blended soft ground
  //    (sand/gravel/dirt already receive matching chamfers on the T_STONE side)
  if (!IS_STONE_EDGE_SRC[cur] && (n === T_STONE || s === T_STONE || w === T_STONE || e === T_STONE)) {
    applyStoneCornersOnSoft(ctx, ox, oy, n, s, w, e, nw, ne, sw, se, paint);
  }
}
