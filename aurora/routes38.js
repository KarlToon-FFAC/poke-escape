// R38Routes (PE-037): Wilderness route & transition reconstruction outside the 4 town rects.
// Contract: export function buildRoutes(ctx) — mutates only outside town bounds & southern islands,
// preserves all doors/exits/drops/bridges/HM gates/landmarks, zero art drawing, deterministic via hash2.
//
// Multi-generation reference studies (observation only; zero maps/art copied):
// - Kanto Route 1 (Gen I / FRLG / HGSS / Let's Go): S-curve corridor, flanking pine walls, optional side tall grass.
//   https://bulbapedia.bulbagarden.net/wiki/Kanto_Route_1
//   https://www.serebii.net/pokearth/kanto/route1.shtml
// - Kanto Route 2 & Viridian Forest (Gen I / FRLG / HGSS / Let's Go): wooded divider, S-turn sightline bends, alcove pockets, gate thresholds.
//   https://bulbapedia.bulbagarden.net/wiki/Kanto_Route_2
//   https://bulbapedia.bulbagarden.net/wiki/Viridian_Forest
//   https://www.serebii.net/pokearth/kanto/viridianforest.shtml
// - Sinnoh Route 205 (DP / Platinum / BDSP): pond-vs-bridge fork, post-bridge rest/berry landmark, clifftop switchbacks.
//   https://bulbapedia.bulbagarden.net/wiki/Sinnoh_Route_205
//   https://www.serebii.net/pokearth/sinnoh/route205.shtml
// - Hoenn Route 101 / 102 / 104 / 117 & Petalburg Woods (RSE / ORAS): compact starter glade, coast-to-woods transition, fenced garden loops.
//   https://bulbapedia.bulbagarden.net/wiki/Hoenn_Route_101
//   https://bulbapedia.bulbagarden.net/wiki/Hoenn_Route_104
//   https://bulbapedia.bulbagarden.net/wiki/Hoenn_Route_117
//   https://www.serebii.net/pokearth/hoenn/route117.shtml
// - Archive indices:
//   https://archives.bulbagarden.net/wiki/Category:FireRed_and_LeafGreen_maps
//   https://archives.bulbagarden.net/wiki/Category:Ruby,_Sapphire,_and_Emerald_maps
//   https://archives.bulbagarden.net/wiki/Category:Brilliant_Diamond_and_Shining_Pearl_maps

const TOWN_RECTS = Object.freeze([
  Object.freeze({ name: 'qingxi', x0: 112, x1: 211, y0: 28, y1: 68 }),
  Object.freeze({ name: 'berry',  x0: 27,  x1: 78,  y0: 125, y1: 169 }),
  Object.freeze({ name: 'mine',   x0: 218, x1: 274, y0: 121, y1: 164 }),
  Object.freeze({ name: 'port',   x0: 42,  x1: 111, y0: 224, y1: 269 }),
]);

const ISLAND_Y_START = 274;
const E4_RECT = Object.freeze({ x0: 246, x1: 290, y0: 11, y1: 47 });
const E6_RECT = Object.freeze({ x0: 280, x1: 314, y0: 131, y1: 166 });

export function buildRoutes(ctx) {
  const {
    T_GRASS, T_TALL_GRASS, T_DIRT, T_STONE, T_STONE_TILE, T_SAND,
    T_SHALLOW, T_DEEP, T_BRIDGE, T_TREE, T_CLIFF, T_SMASH, T_ROCK,
    T_BUILDING, T_WATER_SHORE, T_RUIN_FLOOR, T_BOARDWALK, T_FARMLAND,
    T_GRAVEL, T_WETLAND,
    P_NONE, P_FLOWER0, P_FLOWER1, P_BUSH, P_ROCK, P_CRATE, P_CRATE_BALL,
    P_SIGN, P_BENCH_L, P_BENCH_R, P_FENCE_L, P_FENCE_M, P_FENCE_R, P_FENCE_V,
    P_CAMPFIRE, P_TREE_NORM, P_TREE_BERRY, P_ALTAR_ICE, P_ALTAR_THUNDER,
    P_ALTAR_FIRE, P_ALTAR_PSYCHIC, P_GYM_SIGN, P_RUIN_PILLAR, P_FLOWER_BED,
    P_CRATE_ALT,
    F_PROTECT, GRID, TILE,
    idx, inBounds, getTile, setTile, setProp,
    riverCenterX, coastLineY,
    tileGrid, propGrid, flagGrid, buildings, doors, drops, exits, hash2,
  } = ctx;

  const LAKE_CX = Math.round(riverCenterX(82));
  const LAKE_CY = 82;
  const LAKE_R = 13;

  // --- Spatial guards ---
  const inRect = (tx, ty, r) => tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1;
  const inTown = (tx, ty) => TOWN_RECTS.some((r) => inRect(tx, ty, r));
  const inLakeIsland = (tx, ty) => Math.hypot(tx - LAKE_CX, ty - LAKE_CY) <= LAKE_R;
  const inSpecialGate = (tx, ty) =>
    inRect(tx, ty, E4_RECT) || inRect(tx, ty, E6_RECT) || inLakeIsland(tx, ty);
  const canEdit = (tx, ty) =>
    inBounds(tx, ty) &&
    ty < ISLAND_Y_START &&
    tx >= 3 && tx < GRID - 3 &&
    ty >= 3 &&
    !inTown(tx, ty) &&
    !inSpecialGate(tx, ty);

  const isWater = (t) => t === T_DEEP || t === T_SHALLOW || t === T_WATER_SHORE;
  const isPaved = (t) => t === T_STONE || t === T_STONE_TILE || t === T_BRIDGE || t === T_BOARDWALK;
  const isRoad = (t) => t === T_DIRT || isPaved(t);
  const isHard = (t) =>
    t === T_BUILDING || t === T_ROCK || t === T_CLIFF || t === T_SMASH || isWater(t) || t === T_BRIDGE;

  const clampI = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function vnoise(x, y, scale, seed) {
    const sx = x / scale;
    const sy = y / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = sx - ix;
    const fy = sy - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  // Dynamic keep-clear & anchor masks built from actual ctx registries
  const keepClear = new Uint8Array(GRID * GRID); // no trees/rocks/cliffs/tall grass
  const keepProp = new Uint8Array(GRID * GRID);  // preserve landmark props during cleanup

  function markClear(cx, cy, rx, ry) {
    for (let ty = cy - ry; ty <= cy + ry; ty++) {
      for (let tx = cx - rx; tx <= cx + rx; tx++) {
        if (inBounds(tx, ty)) keepClear[idx(tx, ty)] = 1;
      }
    }
  }

  function markAnchorProp(cx, cy, r) {
    for (let ty = cy - r; ty <= cy + r; ty++) {
      for (let tx = cx - r; tx <= cx + r; tx++) {
        if (inBounds(tx, ty)) keepProp[idx(tx, ty)] = 1;
      }
    }
  }

  for (const b of buildings || []) {
    if (inTown(b.tx, b.ty)) continue;
    markClear(b.tx, b.ty - 1, 3, 3);
    markAnchorProp(b.tx, b.ty, 4);
  }
  for (const d of doors || []) {
    const tx = Math.floor(d.x / TILE);
    const ty = Math.floor(d.y / TILE);
    if (inTown(tx, ty)) continue;
    markClear(tx, ty, 2, 2);
    markClear(tx, ty + 1, 2, 1);
    markAnchorProp(tx, ty, 3);
  }
  for (const e of exits || []) {
    const tx = Math.floor(e.x / TILE);
    const ty = Math.floor(e.y / TILE);
    if (ty >= ISLAND_Y_START) continue;
    markClear(tx, ty, 3, 3);
    markAnchorProp(tx, ty, 4);
  }
  for (const dr of drops || []) {
    const tx = Math.floor(dr.x / TILE);
    const ty = Math.floor(dr.y / TILE);
    markClear(tx, ty, 3, 3);
    markAnchorProp(tx, ty, 4);
  }

  // Known wilderness setpiece centers preserved intact
  const SETPIECES = [
    [164, 18, 5],   // North spring pool & bench
    [72, 92, 4],    // Breeze picnic camp
    [72, 162, 5],   // Orchard lookout pier & bench
    [112, 169, 4],  // Wetland pond observation deck
    [164, 194, 4],  // Wetland campfire post
    [198, 108, 5],  // East bank old ferry ruins
    [298, 28, 5],   // Bell stone circle altar
    [28, 250, 5],   // SW fisherman campfire camp
    [182, 274, 4],  // Cape lighthouse approach
    [251, 230, 8],  // Ruins central sanctuary campfire & pillars
    [236, 218, 2],  // Fire altar
    [266, 218, 2],  // Psychic altar
    [146, 188, 3], [160, 188, 3], // Wetland narrow footbridge heads
    [152, 106, 8],  // River ford approaches & markers
    [145, 144, 3], [163, 144, 3], // Wetland central bridgeheads
    [145, 232, 3], [170, 232, 3], // Cape bridgeheads
  ];
  for (const [sx, sy, sr] of SETPIECES) markAnchorProp(sx, sy, sr);

  const isImportantProp = (p) =>
    p === P_CAMPFIRE || p === P_ALTAR_ICE || p === P_ALTAR_THUNDER ||
    p === P_ALTAR_FIRE || p === P_ALTAR_PSYCHIC || p === P_GYM_SIGN ||
    p === P_BENCH_L || p === P_BENCH_R || p === P_SIGN ||
    p === P_CRATE || p === P_CRATE_BALL || p === P_CRATE_ALT;

  // Guarded terrain mutators (never overwrite town rects, water, bridges, buildings, special gates)
  const isKeepRoadAnchor = new Uint8Array(GRID * GRID);
  function markKeepRoad(cx, cy, rx, ry) {
    for (let ty = cy - ry; ty <= cy + ry; ty++) {
      for (let tx = cx - rx; tx <= cx + rx; tx++) {
        if (inBounds(tx, ty)) isKeepRoadAnchor[idx(tx, ty)] = 1;
      }
    }
  }
  for (const r of TOWN_RECTS) {
    for (let y = r.y0 - 2; y <= r.y1 + 2; y++) {
      markKeepRoad(r.x0 - 1, y, 1, 0);
      markKeepRoad(r.x1 + 1, y, 1, 0);
    }
    for (let x = r.x0 - 2; x <= r.x1 + 2; x++) {
      markKeepRoad(x, r.y0 - 1, 0, 1);
      markKeepRoad(x, r.y1 + 1, 0, 1);
    }
  }
  for (const d of doors || []) {
    const tx = Math.floor(d.x / TILE);
    const ty = Math.floor(d.y / TILE);
    if (!inTown(tx, ty)) markKeepRoad(tx, ty + 1, 2, 1);
  }
  for (const e of exits || []) {
    const tx = Math.floor(e.x / TILE);
    const ty = Math.floor(e.y / TILE);
    if (ty < ISLAND_Y_START) markKeepRoad(tx, ty, 2, 2);
  }
  for (const dr of drops || []) {
    const tx = Math.floor(dr.x / TILE);
    const ty = Math.floor(dr.y / TILE);
    if (!inTown(tx, ty)) markKeepRoad(tx, ty, 2, 2);
  }
  // Keep bridge abutments and river ford approaches (y=105..107) anchored
  for (let ty = 3; ty < ISLAND_Y_START; ty++) {
    for (let tx = 3; tx < GRID - 3; tx++) {
      const t = tileGrid[idx(tx, ty)];
      if (t === T_BRIDGE || t === T_STONE_TILE) markKeepRoad(tx, ty, 2, 2);
    }
  }
  markKeepRoad(Math.round(riverCenterX(106)), 106, 9, 2);
  markKeepRoad(251, 230, 6, 4); // preserve ruins central stepping stones
  // Preserve coastal lookout clearing around SW cape ball spot (16,250)
  markClear(16, 250, 2, 2);

  function putGround(tx, ty, t, protect = false) {
    if (!canEdit(tx, ty)) return false;
    const k = idx(tx, ty);
    const cur = tileGrid[k];
    if (isHard(cur)) return false;
    if (t === T_DIRT || t === T_BOARDWALK) {
      if (cur === T_STONE || cur === T_STONE_TILE) return false;
    }
    tileGrid[k] = t;
    if (protect) flagGrid[k] |= F_PROTECT;
    if (t !== T_GRASS) propGrid[k] = P_NONE;
    return true;
  }

  function putRoadTile(tx, ty, t = T_DIRT) {
    if (!canEdit(tx, ty)) return false;
    const k = idx(tx, ty);
    const cur = tileGrid[k];
    if (isWater(cur) || cur === T_BUILDING || cur === T_BRIDGE || cur === T_CLIFF || cur === T_SMASH) {
      return false;
    }
    // Keep existing stone/stone_tile/boardwalk paving intact
    if (cur === T_STONE || cur === T_STONE_TILE) {
      flagGrid[k] |= F_PROTECT;
      if (!isImportantProp(propGrid[k])) propGrid[k] = P_NONE;
      return true;
    }
    if (cur === T_BOARDWALK && t === T_DIRT) {
      flagGrid[k] |= F_PROTECT;
      if (!isImportantProp(propGrid[k])) propGrid[k] = P_NONE;
      return true;
    }
    tileGrid[k] = t;
    flagGrid[k] |= F_PROTECT;
    if (!isImportantProp(propGrid[k])) {
      propGrid[k] = P_NONE;
    }
    return true;
  }

  function routeLine(x0, y0, x1, y1, halfW = 1, t = T_DIRT) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + 1;
    let prevX = null;
    let prevY = null;
    for (let i = 0; i <= steps; i++) {
      const u = steps === 1 ? 0 : i / (steps - 1);
      const cx = Math.round(x0 + (x1 - x0) * u);
      const cy = Math.round(y0 + (y1 - y0) * u);
      if (halfW === 0 && prevX !== null && cx !== prevX && cy !== prevY) {
        // Keep 1-tile footpaths & boardwalks strictly 4-connected (no diagonal corner gaps)
        putRoadTile(cx, prevY, t);
      }
      for (let dy = -halfW; dy <= halfW; dy++) {
        for (let dx = -halfW; dx <= halfW; dx++) {
          putRoadTile(cx + dx, cy + dy, t);
        }
      }
      prevX = cx;
      prevY = cy;
    }
  }

  function windingRoute(pts, halfW = 1, t = T_DIRT, amp = 3, seed = 101) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const segs = Math.max(1, Math.round(len / 8));
      const nx = -dy / len;
      const ny = dx / len;
      const phase = hash2(i, seed, 53) * Math.PI * 2;
      for (let s = 0; s < segs; s++) {
        const u = s / segs;
        const env = Math.sin(u * Math.PI);
        const drift = (Math.sin(u * Math.PI * 2 + phase) * 0.72 + (hash2(s + i * 29, seed, 59) - 0.5) * 0.48) * amp * env;
        out.push([clampI(Math.round(x0 + dx * u + nx * drift), 4, GRID - 5), clampI(Math.round(y0 + dy * u + ny * drift), 4, ISLAND_Y_START - 2)]);
      }
    }
    if (pts.length) out.push(pts[pts.length - 1]);
    for (let i = 0; i < out.length - 1; i++) {
      routeLine(out[i][0], out[i][1], out[i + 1][0], out[i + 1][1], halfW, t);
    }
  }

  // Safe blocker check: never bury roads, protected corridors, doors, exits, drops, or anchor props
  function canBlock(tx, ty, allowOverProtectRoad = false) {
    if (!canEdit(tx, ty)) return false;
    const k = idx(tx, ty);
    if (keepClear[k]) return false;
    const cur = tileGrid[k];
    if (isHard(cur)) return false;
    if (!allowOverProtectRoad && ((flagGrid[k] & F_PROTECT) || isRoad(cur))) return false;
    if (isImportantProp(propGrid[k]) || propGrid[k] === P_RUIN_PILLAR) return false;
    return true;
  }

  function hasAdjacentRoad(tx, ty, rad = 1) {
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (!dx && !dy) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (inBounds(nx, ny) && isRoad(tileGrid[idx(nx, ny)])) return true;
      }
    }
    return false;
  }

  // Intentional organic forest block (2+ tiles thick renders seamless staggered FRLG canopy!)
  function forestBlob(cx, cy, rx, ry, seed, berryChance = 0.14) {
    for (let ty = Math.floor(cy - ry - 2); ty <= Math.ceil(cy + ry + 2); ty++) {
      for (let tx = Math.floor(cx - rx - 2); tx <= Math.ceil(cx + rx + 2); tx++) {
        if (!canBlock(tx, ty)) continue;
        const nx = (tx - cx) / rx;
        const ny = (ty - cy) / ry;
        const w = (vnoise(tx, ty, 3.8, seed) - 0.5) * 0.42;
        if (nx * nx + ny * ny <= 1 + w) {
          // Leave clean 1-tile breathing grass margin from paved roads for sightlines
          const k = idx(tx, ty);
          if (tileGrid[k] === T_TALL_GRASS) continue;
          tileGrid[k] = T_TREE;
          propGrid[k] = P_NONE;
          // Subtle curated berry accent on interior parity trees
          if (((tx + ((ty & 2) ? 1 : 0)) & 1) === 0 && (ty & 1) === 0 && hash2(tx, ty, seed + 17) < berryChance) {
            propGrid[k] = P_TREE_BERRY;
          }
        }
      }
    }
  }

  function forestWallRect(x0, y0, x1, y1, seed = 17, berryChance = 0.10, ragged = true) {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!canBlock(tx, ty)) continue;
        if (ragged) {
          const edge = tx === x0 || tx === x1 || ty === y0 || ty === y1;
          if (edge && hash2(tx, ty, seed) < 0.28) continue;
        }
        const k = idx(tx, ty);
        tileGrid[k] = T_TREE;
        propGrid[k] = P_NONE;
        if (((tx + ((ty & 2) ? 1 : 0)) & 1) === 0 && (ty & 1) === 0 && hash2(tx, ty, seed + 23) < berryChance) {
          propGrid[k] = P_TREE_BERRY;
        }
      }
    }
  }

  // Optional orchard tree row (exact 2-tile spacing so 64x64 canopies sit cleanly in neat lines)
  function orchardRow(x0, y0, x1, y1, stepX = 3, stepY = 3, berry = true) {
    for (let ty = y0; ty <= y1; ty += stepY) {
      for (let tx = x0; tx <= x1; tx += stepX) {
        if (!canBlock(tx, ty) || hasAdjacentRoad(tx, ty, 1)) continue;
        const k = idx(tx, ty);
        tileGrid[k] = T_TREE;
        propGrid[k] = berry ? P_TREE_BERRY : P_TREE_NORM;
      }
    }
  }

  // Optional tall grass bay — strictly >=1 tile away from ANY road tile (never on bare roads!)
  function tallGrassBay(cx, cy, rx, ry, seed = 41, minRoadGap = 1) {
    for (let ty = Math.floor(cy - ry - 2); ty <= Math.ceil(cy + ry + 2); ty++) {
      for (let tx = Math.floor(cx - rx - 2); tx <= Math.ceil(cx + rx + 2); tx++) {
        if (!canEdit(tx, ty)) continue;
        const k = idx(tx, ty);
        if (keepClear[k] || (flagGrid[k] & F_PROTECT)) continue;
        const cur = tileGrid[k];
        if (cur === T_TREE || isHard(cur) || isRoad(cur)) continue;
        if (isImportantProp(propGrid[k]) || (propGrid[k] >= P_FENCE_L && propGrid[k] <= P_FENCE_V)) continue;
        if (hasAdjacentRoad(tx, ty, minRoadGap)) continue;
        const nx = (tx - cx) / rx;
        const ny = (ty - cy) / ry;
        const w = (vnoise(tx, ty, 3.2, seed) - 0.5) * 0.44;
        if (nx * nx + ny * ny <= 1 + w) {
          tileGrid[k] = T_TALL_GRASS;
          propGrid[k] = P_NONE;
        }
      }
    }
  }

  // Organic stepped rocky terrace ledge (T_CLIFF — scenic elevation frame, never ruler-straight!)
  function cliffRidge(x0, y0, x1, y1, rockCap = false, seed = 73) {
    const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    if (horiz) {
      const yMid = Math.round((y0 + y1) / 2);
      const thick = Math.max(1, Math.min(2, y1 - y0 + 1));
      for (let tx = x0; tx <= x1; tx++) {
        const wobble = Math.round(Math.sin((tx - x0) * 0.42 + hash2(x0, y0, seed) * 6.28) * 0.9);
        for (let d = 0; d < thick; d++) {
          const ty = yMid + wobble + d;
          if (!canBlock(tx, ty) || hasAdjacentRoad(tx, ty, 1)) continue;
          const k = idx(tx, ty);
          tileGrid[k] = rockCap && d === 0 && hash2(tx, ty, seed + 5) > 0.35 ? T_ROCK : T_CLIFF;
          propGrid[k] = P_NONE;
        }
      }
    } else {
      const xMid = Math.round((x0 + x1) / 2);
      const thick = Math.max(1, Math.min(2, x1 - x0 + 1));
      for (let ty = y0; ty <= y1; ty++) {
        const wobble = Math.round(Math.sin((ty - y0) * 0.36 + hash2(x0, y0, seed) * 6.28) * 0.9);
        for (let d = 0; d < thick; d++) {
          const tx = xMid + wobble + d;
          if (!canBlock(tx, ty) || hasAdjacentRoad(tx, ty, 1)) continue;
          const k = idx(tx, ty);
          tileGrid[k] = rockCap && d === 0 && hash2(tx, ty, seed + 5) > 0.35 ? T_ROCK : T_CLIFF;
          propGrid[k] = P_NONE;
        }
      }
    }
  }

  // Complete connected fence run (never leaves orphan fence stubs)
  function fenceH(x0, x1, y, baseTile = null) {
    if (x1 - x0 < 2) return;
    const ok = [];
    for (let tx = x0; tx <= x1; tx++) {
      if (!canEdit(tx, y)) return;
      const k = idx(tx, y);
      const cur = tileGrid[k];
      if (isHard(cur) || isRoad(cur) || cur === T_TREE || keepClear[k] || isImportantProp(propGrid[k])) return;
      ok.push(tx);
    }
    for (let i = 0; i < ok.length; i++) {
      const tx = ok[i];
      if (baseTile !== null) putGround(tx, y, baseTile, false);
      setProp(tx, y, i === 0 ? P_FENCE_L : i === ok.length - 1 ? P_FENCE_R : P_FENCE_M);
    }
  }

  function safeProp(tx, ty, p, requireGrass = false) {
    if (!canEdit(tx, ty)) return false;
    const k = idx(tx, ty);
    const cur = tileGrid[k];
    if (isHard(cur) || isRoad(cur) || cur === T_TREE || cur === T_TALL_GRASS) return false;
    if (keepClear[k] && (p === P_ROCK || p === P_BUSH || p === P_TREE_NORM || p === P_TREE_BERRY)) return false;
    if (isImportantProp(propGrid[k])) return false;
    if (requireGrass && cur !== T_GRASS) return false;
    propGrid[k] = p;
    return true;
  }

  function restNook(x, y, dir = 'n') {
    // Signpost + paired bench + flower/bush shoulder strictly beside road (never on road!)
    const bx = dir === 'e' ? x + 1 : x;
    const by = y;
    if (canEdit(bx, by) && canEdit(bx + 1, by) && !isRoad(getTile(bx, by)) && !isRoad(getTile(bx + 1, by)) &&
        !isHard(getTile(bx, by)) && !isHard(getTile(bx + 1, by)) && getTile(bx, by) !== T_TREE && getTile(bx + 1, by) !== T_TREE) {
      setProp(bx, by, P_BENCH_L);
      setProp(bx + 1, by, P_BENCH_R);
    }
    safeProp(x - 1, y, P_SIGN, false);
    if (getTile(x + 2, y) === T_GRASS) safeProp(x + 2, y, P_FLOWER_BED, true);
    else safeProp(x + 2, y, P_BUSH, false);
  }

  function gardenCluster(cx, cy, seed = 91) {
    // Intentional small flower/shrub cluster strictly on grass (not random confetti!)
    const offsets = [[0, 0, P_FLOWER_BED], [1, 0, P_FLOWER0], [-1, 0, P_BUSH], [0, 1, P_FLOWER1]];
    for (const [dx, dy, p] of offsets) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (hash2(tx, ty, seed) < 0.22 && dx !== 0) continue;
      if (p === P_BUSH) safeProp(tx, ty, P_BUSH, false);
      else safeProp(tx, ty, p, true);
    }
  }

  function farmPlot(x0, y0, x1, y1, fenced = true) {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!canEdit(tx, ty)) continue;
        const k = idx(tx, ty);
        if ((flagGrid[k] & F_PROTECT) || isRoad(tileGrid[k]) || isHard(tileGrid[k]) || keepClear[k]) continue;
        tileGrid[k] = T_FARMLAND;
        propGrid[k] = P_NONE;
      }
    }
    if (fenced && y0 > 3) fenceH(x0, x1, y0 - 1);
  }

  function ruinPillar(tx, ty) {
    if (!canBlock(tx, ty) || hasAdjacentRoad(tx, ty, 1)) return;
    const k = idx(tx, ty);
    tileGrid[k] = T_ROCK;
    propGrid[k] = P_RUIN_PILLAR;
  }

  // --- Dynamic town-boundary road port scanner ---
  function clusterRuns(coords) {
    if (!coords.length) return [];
    const groups = [[coords[0]]];
    for (let i = 1; i < coords.length; i++) {
      const g = groups[groups.length - 1];
      if (coords[i] <= g[g.length - 1] + 2) g.push(coords[i]);
      else groups.push([coords[i]]);
    }
    return groups.map((g) => Math.round((g[0] + g[g.length - 1]) / 2));
  }

  function scanTownPorts(rect, side) {
    const hits = [];
    const isProtRoad = (tx, ty) => {
      if (!inBounds(tx, ty)) return false;
      const k = idx(tx, ty);
      const t = tileGrid[k];
      return isPaved(t) || (t === T_DIRT && (flagGrid[k] & F_PROTECT));
    };
    if (side === 'W' || side === 'E') {
      const x = side === 'W' ? rect.x0 : rect.x1;
      for (let y = rect.y0; y <= rect.y1; y++) if (isProtRoad(x, y)) hits.push(y);
    } else {
      const y = side === 'N' ? rect.y0 : rect.y1;
      for (let x = rect.x0; x <= rect.x1; x++) if (isProtRoad(x, y)) hits.push(x);
    }
    return clusterRuns(hits);
  }

  // Expected biome ground when cleaning chaotic outer noise
  function cleanBiomeTile(tx, ty, cur) {
    const coast = coastLineY(tx);
    const sandDepth = tx >= 208 ? 8 : 12;
    if (ty >= coast - sandDepth) return T_SAND;
    if (tx >= 204 && ty >= 194) return cur === T_RUIN_FLOOR ? T_RUIN_FLOOR : T_GRASS;
    if (tx >= 212 && ty < 194) return T_GRAVEL;
    if (tx >= 104 && tx < 208 && ty >= 104 && ty < 224) return T_WETLAND;
    if (tx < 104 && ty >= 106 && ty < 202) return T_GRASS; // clean lawn between tilled orchard plots!
    return T_GRASS;
  }

  // Detect live town ports BEFORE clearing old outer T_DIRT (adapts if North/South shift streets!)
  const qW = scanTownPorts(TOWN_RECTS[0], 'W')[0] ?? 45;
  const qE = scanTownPorts(TOWN_RECTS[0], 'E')[0] ?? 43;
  const qN = scanTownPorts(TOWN_RECTS[0], 'N')[0] ?? 125;
  const qSList = scanTownPorts(TOWN_RECTS[0], 'S');
  const qSW = qSList[0] ?? 136;
  const qSE = qSList[qSList.length - 1] ?? 194;

  const bW = scanTownPorts(TOWN_RECTS[1], 'W')[0] ?? 148;
  const bE = scanTownPorts(TOWN_RECTS[1], 'E')[0] ?? 142;
  const bN = scanTownPorts(TOWN_RECTS[1], 'N')[0] ?? 55;
  const bS = scanTownPorts(TOWN_RECTS[1], 'S')[0] ?? 52;

  const mW = scanTownPorts(TOWN_RECTS[2], 'W')[0] ?? 144;
  const mE = scanTownPorts(TOWN_RECTS[2], 'E')[0] ?? 147;
  const mN = scanTownPorts(TOWN_RECTS[2], 'N')[0] ?? 249;
  const mS = scanTownPorts(TOWN_RECTS[2], 'S')[0] ?? 244;

  const pW = scanTownPorts(TOWN_RECTS[3], 'W')[0] ?? 240;
  const pEList = scanTownPorts(TOWN_RECTS[3], 'E');
  const pEN = pEList[0] ?? 242;
  const pES = pEList.length > 1 ? pEList[pEList.length - 1] : 251;
  const pN = scanTownPorts(TOWN_RECTS[3], 'N')[0] ?? 49;

  // =========================================================================
  // PHASE 0: Clean random scatter & old double-track dirt roads outside 4 towns
  // =========================================================================
  for (let ty = 3; ty < ISLAND_Y_START; ty++) {
    for (let tx = 3; tx < GRID - 3; tx++) {
      if (!canEdit(tx, ty)) continue;
      const k = idx(tx, ty);
      const cur = tileGrid[k];
      const prot = (flagGrid[k] & F_PROTECT) !== 0;
      const p = propGrid[k];

      // Replace old winding T_DIRT outside anchors so routes stay razor-clean single spines!
      if (cur === T_DIRT && !isKeepRoadAnchor[k] && !isImportantProp(p)) {
        tileGrid[k] = cleanBiomeTile(tx, ty, cur);
        flagGrid[k] &= ~F_PROTECT;
        propGrid[k] = P_NONE;
        continue;
      }
      // Wipe unprotected random tall grass everywhere (rebuilt cleanly in bays)
      if (cur === T_TALL_GRASS && !prot) {
        tileGrid[k] = cleanBiomeTile(tx, ty, cur);
        propGrid[k] = P_NONE;
        continue;
      }
      // Wipe unprotected background noise farmland / muddy blotches
      if (!prot && cur === T_FARMLAND) {
        tileGrid[k] = cleanBiomeTile(tx, ty, cur);
        propGrid[k] = P_NONE;
      }
      // Wipe unprotected random noise ruin floor blobs outside central sanctuary & ferry
      if (!prot && cur === T_RUIN_FLOOR && Math.hypot(tx - 251, ty - 230) > 16 &&
          Math.hypot(tx - 198, ty - 108) > 5 && Math.hypot(tx - 298, ty - 28) > 5) {
        tileGrid[k] = T_GRASS;
        propGrid[k] = P_NONE;
      }
      // Clear scattered isolated dot trees (keep landmark-adjacent trees & map rim)
      if (!prot && cur === T_TREE && !keepProp[k]) {
        tileGrid[k] = cleanBiomeTile(tx, ty, cur);
        propGrid[k] = P_NONE;
      }
      // Clear scattered random pillars & rocks (keep anchor setpieces)
      if (!prot && cur === T_ROCK && !keepProp[k] && (p === P_RUIN_PILLAR || p === P_ROCK)) {
        tileGrid[k] = cleanBiomeTile(tx, ty, cur);
        propGrid[k] = P_NONE;
      }
      // Clear random confetti flowers/bushes far from anchors
      if (!keepProp[k] && (p === P_FLOWER0 || p === P_FLOWER1 || p === P_BUSH)) {
        propGrid[k] = P_NONE;
      }
    }
  }

  // =========================================================================
  // BLOCK 1: Breeze Starter Glade & Outpost Loop (Route 101 / Route 1)
  // =========================================================================
  // Ensure clean winding links between ranger (51,44), drop_breeze (51,46), E1 (44,48), shop (29,58), home (32,36), E7 (36,18)
  windingRoute([[36, 18], [32, 28], [32, 36], [36, 46], [44, 48]], 1, T_DIRT, 2, 101);
  windingRoute([[36, 46], [31, 52], [29, 58], [36, 62], [47, 66]], 0, T_DIRT, 2, 102);
  windingRoute([[44, 48], [48, 47], [51, 46], [56, 47], [62, 47]], 1, T_DIRT, 1, 103);
  windingRoute([[51, 46], [48, 56], [47, 66]], 1, T_DIRT, 2, 104);

  // Cohesive Route 101/117 wooden fences framing starter clearing (with clean openings!)
  fenceH(39, 43, 52, T_GRASS);
  fenceH(55, 59, 51, T_GRASS);
  fenceH(44, 47, 39, T_GRASS);
  restNook(48, 52, 'e');
  gardenCluster(55, 42, 105);
  gardenCluster(39, 43, 106);

  // Pine walls framing Breeze Meadow as a sunlit room (NW, W, S-flank, E-shoulders)
  forestBlob(16, 20, 9, 8, 111, 0.16);
  forestBlob(14, 38, 7, 10, 112, 0.14);
  forestBlob(16, 56, 8, 8, 113, 0.18);
  forestBlob(24, 14, 7, 6, 114, 0.12);
  forestBlob(49, 20, 8, 7, 115, 0.18);
  forestBlob(54, 33, 6, 4, 116, 0.20);
  forestBlob(36, 71, 6, 5, 117, 0.14);
  forestBlob(24, 74, 8, 6, 118, 0.16);

  // Optional Route 1 tall-grass bays tucked beside starter meadow (1+ tile off bare road!)
  tallGrassBay(41, 33, 3.8, 3.0, 121, 1);
  tallGrassBay(59, 40, 3.2, 2.4, 122, 1);
  tallGrassBay(26, 44, 3.5, 3.8, 123, 1);
  tallGrassBay(42, 60, 3.2, 2.8, 124, 1);

  // =========================================================================
  // BLOCK 2: First Tree-Lined Avenue & Outpost -> Qingxi (Route 2 / Viridian Forest)
  // =========================================================================
  // Main tree-lined avenue from Breeze (62,47) to live Qingxi West port (111, qW)
  windingRoute([[62, 47], [74, 48], [86, 46], [99, 47], [106, qW], [111, qW]], 1, T_DIRT, 3, 201);
  // North Viridian-style forest loop: d_breeze_home_2 (73,39) -> d_cave_a1 (88,28) -> rejoin (102, qW)
  windingRoute([[66, 46], [70, 41], [73, 39], [80, 32], [88, 28], [98, 34], [102, qW]], 0, T_DIRT, 2, 202);
  // South Flower-Garden bypass: (72,48) -> d_breeze_farm_1 (85,56) -> rejoin (102, qW)
  windingRoute([[72, 48], [78, 55], [85, 56], [96, 56], [102, qW]], 0, T_DIRT, 2, 203);
  // North-West woodland spur: E7 (36,18) -> meadow overlook -> cave A1 (88,28)
  windingRoute([[36, 18], [58, 14], [74, 16], [88, 28]], 0, T_DIRT, 3, 204);

  // Dense Viridian Forest pine dividers shaping S-turns & sightline reveals
  forestBlob(66, 10, 7, 5, 211, 0.14);
  forestBlob(83, 10, 8, 6, 212, 0.16);
  forestBlob(100, 14, 7, 7, 213, 0.14);
  forestBlob(64, 29, 5, 6, 214, 0.18);
  forestBlob(70, 62, 7, 6, 215, 0.16);
  forestBlob(86, 67, 8, 5, 216, 0.14);
  forestBlob(101, 63, 6, 6, 217, 0.12);
  forestBlob(79, 41, 4, 3, 218, 0.22); // interior Viridian island splitting main road & cave loop!
  forestBlob(94, 40, 4, 3, 219, 0.18);
  forestBlob(88, 51, 5, 2, 220, 0.16); // south divider splitting flower bypass from avenue!
  // Crisp town threshold gate shoulders flanking Qingxi W entrance (105..111)
  forestWallRect(105, qW - 9, 110, qW - 4, 221, 0.10, true);
  forestWallRect(105, qW + 4, 110, qW + 9, 222, 0.10, true);
  restNook(100, qW - 3, 'n');
  fenceH(80, 84, 58, T_GRASS);
  gardenCluster(83, 53, 223);
  gardenCluster(75, 43, 224);

  // Optional bug-catcher tall-grass bays tucked inside forest alcoves (strictly off main road!)
  tallGrassBay(69, 22, 4.2, 3.0, 231, 1);
  tallGrassBay(96, 25, 3.8, 2.8, 232, 1);
  tallGrassBay(84, 36, 3.4, 2.4, 233, 1);
  tallGrassBay(95, 63, 3.4, 2.4, 234, 1);

  // =========================================================================
  // BLOCK 3: North Spring Park & Qingxi Rim (x: 112..211, y: 4..27)
  // =========================================================================
  windingRoute([[qN, 28], [qN, 22], [146, 19], [164, 21]], 0, T_DIRT, 2, 301);
  windingRoute([[164, 21], [186, 18], [208, 19], [220, 24]], 0, T_DIRT, 2, 302);
  forestBlob(138, 10, 8, 4, 311, 0.14);
  forestBlob(120, 11, 7, 4, 310, 0.12);
  forestBlob(154, 10, 6, 4, 312, 0.18);
  forestBlob(176, 9, 7, 4, 313, 0.16);
  forestBlob(196, 10, 8, 4, 314, 0.12);
  forestBlob(206, 25, 4, 3, 319, 0.14);
  forestBlob(142, 24, 5, 2, 315, 0.14);
  forestBlob(190, 24, 6, 2, 316, 0.12);
  gardenCluster(160, 22, 317);
  tallGrassBay(184, 12, 3.6, 2.2, 318, 1);
  tallGrassBay(134, 16, 3.2, 2.2, 319, 1);

  // =========================================================================
  // BLOCK 4: West Meadow -> Berry Orchard & River Ford (y: 68..124)
  // =========================================================================
  // Main south orchard spine linking Breeze (47,66) -> picnic camp (72,92) -> Berry N (bN, 124)
  windingRoute([[47, 66], [48, 84], [55, 106], [bN, 124]], 1, T_DIRT, 3, 401);
  windingRoute([[48, 84], [60, 92], [68, 93], [72, 93], [96, 102], [116, 106]], 0, T_DIRT, 1, 402);
  windingRoute([[116, 106], [148, 106]], 1, T_DIRT, 1, 403);
  // West scenic rim loop descending to Berry W cave mouth (22, 148)
  windingRoute([[24, 64], [18, 92], [22, 122], [22, 148]], 0, T_DIRT, 3, 404);
  // Qingxi SW bank -> Wetland dark cave (132,114) -> Wetland west spine
  windingRoute([[qSW, 68], [131, 90], [136, 114], [132, 134]], 1, T_DIRT, 3, 405);
  windingRoute([[118, 106], [126, 112], [132, 114]], 0, T_DIRT, 1, 406);

  // Structured forest corridors framing the meadow-to-orchard transition
  forestBlob(14, 78, 6, 8, 411, 0.22);
  forestBlob(12, 106, 6, 9, 412, 0.25);
  forestBlob(36, 90, 6, 7, 413, 0.22);
  forestBlob(62, 74, 6, 5, 414, 0.16);
  forestBlob(86, 80, 9, 7, 415, 0.14);
  forestBlob(106, 78, 8, 8, 416, 0.12);
  forestBlob(112, 94, 6, 5, 417, 0.14);
  forestBlob(96, 118, 8, 5, 418, 0.22);
  forestBlob(140, 84, 5, 7, 419, 0.12);
  // Neat berry-orchard rows & tilled plots immediately outside Berry North gate
  orchardRow(30, 114, 46, 122, 4, 4, true);
  orchardRow(66, 114, 78, 122, 4, 4, true);
  orchardRow(60, 96, 74, 104, 4, 4, true);
  orchardRow(80, 104, 92, 112, 4, 4, true);
  farmPlot(30, 106, 42, 111, true);
  farmPlot(68, 108, 79, 112, true);
  restNook(76, 95, 'n');
  gardenCluster(68, 95, 421);
  forestBlob(12, 124, 5, 6, 423, 0.22);
  forestBlob(106, 108, 5, 4, 424, 0.16);
  forestBlob(170, 106, 4, 4, 425, 0.12);
  // Optional tall-grass pockets (well clear of dirt roads)
  tallGrassBay(30, 82, 3.8, 3.0, 431, 1);
  tallGrassBay(78, 70, 4.0, 3.2, 432, 1);
  tallGrassBay(102, 88, 4.2, 3.4, 433, 1);
  tallGrassBay(120, 74, 3.6, 3.2, 434, 1);
  tallGrassBay(146, 94, 3.4, 2.8, 435, 1);

  // =========================================================================
  // BLOCK 5: Berry Orchard -> Wetland Fork (Sinnoh Route 205 + Hoenn Route 117)
  // =========================================================================
  // Strictly avoids Berry rect (27..78, 125..169)
  windingRoute([[22, 148], [26, 148]], 1, T_DIRT, 1, 501);
  windingRoute([[22, 148], [16, 174], [22, 198], [28, 210]], 0, T_DIRT, 2, 502);
  // Berry East -> Route 205 Fork at (96, 144): North road vs South wetland boardwalk loop
  windingRoute([[79, bE], [96, 144], [118, 138], [145, 144]], 1, T_DIRT, 2, 503);
  windingRoute([[96, 144], [98, 160], [104, 172], [111, 170]], 0, T_BOARDWALK, 2, 504);
  windingRoute([[111, 170], [122, 184], [126, 194], [114, 196]], 0, T_BOARDWALK, 2, 505);
  // Berry South -> E9 orchard exit (52,218) -> E2 camp (28,210) -> Port N (pN, 224)
  windingRoute([[bS, 170], [52, 194], [52, 218], [pN, 223]], 1, T_DIRT, 2, 506);
  windingRoute([[52, 200], [38, 204], [28, 210]], 0, T_DIRT, 2, 507);
  windingRoute([[52, 202], [78, 206], [102, 198], [114, 196]], 0, T_DIRT, 2, 508);

  // Organized orchard plots & Route 117 fences framing Berry outskirts (W / E / S)
  farmPlot(8, 132, 18, 140, true);
  farmPlot(8, 156, 18, 166, true);
  farmPlot(82, 129, 92, 136, true);
  farmPlot(34, 174, 46, 183, true);
  farmPlot(60, 174, 72, 183, true);
  orchardRow(10, 144, 18, 152, 4, 4, true);
  orchardRow(10, 170, 22, 176, 4, 4, true);
  orchardRow(82, 150, 92, 166, 4, 4, true);
  orchardRow(62, 188, 76, 198, 4, 4, true);
  orchardRow(26, 178, 34, 186, 4, 4, true);
  forestBlob(11, 184, 5, 8, 511, 0.24);
  forestBlob(12, 210, 6, 7, 512, 0.20);
  forestBlob(106, 128, 7, 6, 513, 0.16);
  forestBlob(88, 180, 6, 6, 514, 0.14);
  forestBlob(100, 149, 4, 4, 515, 0.14); // Route 205 divider island separating bridge road & marsh loop!
  forestBlob(66, 213, 6, 5, 516, 0.22);
  forestBlob(88, 215, 8, 5, 517, 0.14);
  forestBlob(102, 206, 5, 5, 519, 0.16);
  forestBlob(112, 214, 5, 5, 520, 0.14);
  forestBlob(36, 192, 4, 4, 518, 0.20);
  forestBlob(96, 190, 4, 4, 522, 0.12);
  restNook(92, 140, 'n');
  gardenCluster(82, 146, 521);
  // Optional risk grass bays in Orchard -> Wetland (strictly clear of bare roads)
  tallGrassBay(14, 148, 3.2, 3.0, 531, 1);
  tallGrassBay(89, 162, 3.4, 3.0, 532, 1);
  tallGrassBay(106, 155, 3.6, 2.8, 533, 1);
  tallGrassBay(70, 194, 3.8, 2.8, 534, 1);
  tallGrassBay(38, 214, 3.2, 2.4, 535, 1);
  tallGrassBay(104, 182, 3.2, 2.4, 536, 1);

  // =========================================================================
  // BLOCK 6: Central Moss Wetland & East Bank Transition (x: 104..217)
  // =========================================================================
  // Qingxi SE bank -> Old Ferry Ruins (198,108) -> East Central Bridge (163,144) & Mine W approach (217, mW)
  windingRoute([[qSE, 68], [198, 92], [198, 108], [194, 134], [196, 160], [186, 198], [194, 224]], 1, T_DIRT, 3, 601);
  windingRoute([[163, 144], [194, 144], [217, mW]], 1, T_DIRT, 2, 602);
  windingRoute([[132, 144], [126, 178], [134, 212], [145, 232]], 1, T_DIRT, 2, 603);
  windingRoute([[160, 188], [184, 188], [192, 188]], 0, T_BOARDWALK, 2, 604);
  windingRoute([[164, 194], [174, 188]], 0, T_BOARDWALK, 1, 605);
  windingRoute([[186, 198], [212, 196], [222, 200]], 0, T_DIRT, 2, 606);
  // Wetland pine/willow ridges dividing waterways from dry highland/mine transition
  forestBlob(182, 74, 5, 4, 611, 0.10);
  forestBlob(206, 78, 5, 6, 612, 0.10);
  forestBlob(208, 102, 5, 7, 613, 0.12);
  forestBlob(208, 126, 5, 6, 614, 0.08);
  forestBlob(208, 162, 5, 7, 615, 0.08);
  forestBlob(208, 182, 5, 6, 616, 0.10);
  forestBlob(130, 158, 5, 5, 617, 0.12);
  forestBlob(184, 174, 5, 5, 618, 0.10);
  forestBlob(126, 204, 5, 6, 619, 0.14);
  forestBlob(166, 122, 5, 6, 620, 0.10);
  forestBlob(184, 118, 5, 5, 621, 0.12);
  // Stepped mineral cliff ridge marking east wetland -> gravel climb (keeps passes open!)
  cliffRidge(214, 108, 215, 134, false, 641);
  cliffRidge(214, 154, 215, 178, false, 642);
  forestBlob(182, 132, 4, 4, 622, 0.10);
  restNook(170, 148, 'n');
  tallGrassBay(136, 170, 3.6, 3.2, 631, 1);
  tallGrassBay(178, 140, 3.4, 2.8, 632, 1);
  tallGrassBay(188, 178, 3.6, 3.0, 633, 1);
  tallGrassBay(138, 198, 3.6, 3.0, 634, 1);
  tallGrassBay(174, 212, 3.4, 2.8, 635, 1);
  tallGrassBay(192, 84, 3.8, 3.2, 636, 1);

  // =========================================================================
  // BLOCK 7: North-East Bell Highland & Ridges (x: 212..314, y: 4..120)
  // =========================================================================
  // Avoids E4 fly plateau (246..290, 11..47)
  windingRoute([[212, qE], [228, 48], [236, 58], [252, 56], [274, 68], [296, 56]], 1, T_DIRT, 2, 701);
  windingRoute([[220, 24], [230, 32], [238, 44], [236, 58]], 0, T_DIRT, 2, 702);
  windingRoute([[296, 56], [298, 40], [298, 28]], 0, T_DIRT, 2, 703);
  windingRoute([[236, 58], [240, 86], [248, 106], [mN, 120]], 1, T_DIRT, 3, 704);
  windingRoute([[274, 68], [292, 82], [282, 104], [256, 116]], 0, T_DIRT, 3, 705);
  windingRoute([[256, 116], [249, 120]], 0, T_DIRT, 1, 706);

  // Stepped rocky ridges & alpine pines sculpting highland switchbacks (no giant blank gravel sheet!)
  cliffRidge(218, 64, 232, 65, false, 741);
  cliffRidge(218, 86, 230, 87, true, 742);
  cliffRidge(254, 78, 268, 79, false, 743);
  cliffRidge(254, 98, 272, 99, true, 744);
  cliffRidge(298, 68, 308, 69, false, 745);
  cliffRidge(290, 96, 306, 97, true, 746);
  cliffRidge(222, 106, 234, 107, false, 747);
  cliffRidge(264, 108, 276, 109, false, 748);
  cliffRidge(230, 11, 243, 12, true, 749);
  cliffRidge(294, 12, 308, 13, false, 750);
  forestBlob(220, 12, 6, 5, 711, 0.08);
  forestBlob(238, 18, 5, 4, 718, 0.08);
  forestBlob(294, 18, 4, 4, 719, 0.08);
  forestBlob(222, 74, 6, 5, 712, 0.08);
  forestBlob(224, 96, 6, 5, 713, 0.06);
  forestBlob(262, 88, 6, 4, 714, 0.06);
  forestBlob(298, 108, 6, 6, 715, 0.08);
  forestBlob(298, 84, 5, 4, 720, 0.08);
  forestBlob(282, 120, 5, 4, 721, 0.06);
  forestBlob(306, 44, 5, 6, 716, 0.08);
  forestBlob(304, 62, 5, 4, 722, 0.08);
  forestBlob(286, 72, 4, 3, 717, 0.10);
  forestBlob(268, 115, 4, 4, 723, 0.06);
  forestBlob(226, 24, 4, 3, 724, 0.08);
  restNook(242, 62, 'n');
  tallGrassBay(224, 58, 3.2, 2.6, 731, 1);
  tallGrassBay(254, 66, 3.4, 2.6, 732, 1);
  tallGrassBay(270, 88, 3.6, 2.8, 733, 1);
  tallGrassBay(294, 74, 3.2, 2.4, 734, 1);
  tallGrassBay(232, 114, 3.2, 2.6, 735, 1);
  tallGrassBay(276, 108, 3.4, 2.6, 736, 1);

  // =========================================================================
  // BLOCK 8: Gravel Quarry Approaches & E6 Gorge Link (y: 121..193)
  // =========================================================================
  // Strictly avoids Mine rect (218..274, 121..164) & E6 gorge (280..314, 131..166)
  windingRoute([[275, mE], [281, 148]], 1, T_DIRT, 1, 801);
  windingRoute([[mS, 165], [244, 180], [238, 200]], 1, T_DIRT, 2, 802);
  windingRoute([[244, 180], [274, 178], [292, 198], [288, 228]], 0, T_DIRT, 3, 803);
  cliffRidge(220, 172, 234, 173, true, 841);
  cliffRidge(254, 170, 268, 171, false, 842);
  cliffRidge(278, 172, 294, 173, true, 843);
  cliffRidge(296, 180, 308, 181, false, 844);
  forestBlob(224, 184, 5, 4, 811, 0.05);
  forestBlob(268, 186, 5, 4, 812, 0.05);
  forestBlob(302, 122, 5, 5, 813, 0.05);
  forestBlob(304, 188, 6, 4, 814, 0.08);
  forestBlob(276, 130, 3, 4, 815, 0.04);
  forestBlob(276, 158, 3, 4, 816, 0.04);
  forestBlob(254, 192, 5, 4, 817, 0.08);
  restNook(276, 142, 'n');
  tallGrassBay(232, 180, 3.2, 2.4, 831, 1);
  tallGrassBay(262, 182, 3.4, 2.4, 832, 1);
  tallGrassBay(292, 186, 3.2, 2.4, 833, 1);

  // =========================================================================
  // BLOCK 9: Port -> Ruins Coastal Avenue & Ancient Sanctuary (y: 194..273)
  // =========================================================================
  // Far-west coastal fisherman camp spur (keeps coastal lookout clearing at 16,250!)
  windingRoute([[41, pW], [34, 238], [28, 250]], 0, T_BOARDWALK, 2, 901);
  windingRoute([[28, 210], [26, 232], [28, 250]], 0, T_DIRT, 2, 902);
  windingRoute([[28, 250], [22, 250], [16, 250]], 0, T_BOARDWALK, 1, 908);
  forestBlob(14, 232, 6, 7, 911, 0.16);
  forestBlob(8, 253, 4, 5, 912, 0.14);
  forestBlob(34, 224, 4, 4, 913, 0.18);
  tallGrassBay(22, 220, 3.0, 2.4, 914, 1);

  // Port East -> Cape Bridge -> Lighthouse & Ruins dual scenic lanes (Hoenn Route 104 feel!)
  windingRoute([[112, pEN], [128, 238], [145, 232]], 1, T_DIRT, 2, 903);
  windingRoute([[112, pES], [134, 250], [160, 254], [178, 268]], 0, T_BOARDWALK, 2, 904);
  windingRoute([[170, 232], [186, 238], [196, 244]], 1, T_DIRT, 2, 905);
  windingRoute([[196, 244], [210, 234], [224, 224]], 1, T_DIRT, 2, 906);
  windingRoute([[170, 232], [178, 252], [178, 273]], 1, T_DIRT, 1, 907);

  // Coastal windbreak pine pockets breaking up wide empty beach strip (112..145, 224..258)
  forestBlob(124, 226, 5, 3, 921, 0.16);
  forestBlob(132, 244, 5, 3, 922, 0.14);
  forestBlob(154, 243, 5, 3, 923, 0.12);
  forestBlob(188, 262, 4, 3, 924, 0.12);
  forestBlob(208, 252, 5, 4, 925, 0.12);
  fenceH(116, 122, 245, null);
  restNook(136, 234, 'n');
  gardenCluster(128, 232, 926);

  // Ancient Ruins sanctuary framing (structured forest outer corners + deliberate pillar colonnade!)
  windingRoute([[222, 200], [238, 200], [248, 212], [251, 219]], 0, T_DIRT, 2, 931);
  windingRoute([[224, 224], [238, 230]], 1, T_DIRT, 1, 932);
  windingRoute([[238, 230], [248, 218], [266, 218], [278, 220], [288, 228]], 0, T_DIRT, 1, 933);
  windingRoute([[238, 230], [244, 246], [251, 256], [272, 244], [288, 228]], 0, T_DIRT, 2, 934);
  windingRoute([[208, 252], [224, 252], [238, 256], [251, 256]], 0, T_DIRT, 2, 935);

  forestBlob(212, 214, 5, 5, 941, 0.14);
  forestBlob(212, 240, 5, 5, 942, 0.10);
  forestBlob(268, 202, 7, 5, 943, 0.12);
  forestBlob(298, 206, 6, 5, 944, 0.10);
  forestBlob(302, 238, 6, 6, 945, 0.12);
  forestBlob(276, 254, 7, 4, 946, 0.12);
  forestBlob(228, 260, 6, 4, 947, 0.12);
  forestBlob(300, 254, 4, 4, 948, 0.12);
  forestBlob(206, 206, 4, 4, 949, 0.10);
  forestBlob(204, 228, 4, 4, 950, 0.10);
  gardenCluster(244, 238, 957);
  gardenCluster(258, 238, 958);

  // Deliberate symmetric outer approach arch pillars (not random confetti!)
  for (const [px, py] of [
    [226, 216], [226, 236], [240, 206], [262, 206],
    [274, 212], [284, 219], [284, 236], [260, 248],
    [240, 248], [218, 246], [294, 222], [294, 234],
  ]) ruinPillar(px, py);

  // Optional ruin tall-grass courtyards (1+ tile away from all paths!)
  tallGrassBay(216, 228, 3.0, 2.8, 951, 1);
  tallGrassBay(260, 238, 3.2, 2.4, 952, 1);
  tallGrassBay(288, 208, 3.6, 2.8, 953, 1);
  tallGrassBay(288, 246, 3.4, 2.6, 954, 1);
  tallGrassBay(228, 244, 3.2, 2.4, 955, 1);
  tallGrassBay(146, 256, 3.2, 2.2, 956, 1);

  // =========================================================================
  // FINAL SAFETY PASS: Edge collars, zero grass-on-roads, clear door/exit pads
  // =========================================================================
  // 1. Stitch immediate 2-tile collar outside every live protected town port
  for (const r of TOWN_RECTS) {
    for (const y of scanTownPorts(r, 'W')) {
      putRoadTile(r.x0 - 1, y, T_DIRT);
      putRoadTile(r.x0 - 2, y, T_DIRT);
    }
    for (const y of scanTownPorts(r, 'E')) {
      putRoadTile(r.x1 + 1, y, T_DIRT);
      putRoadTile(r.x1 + 2, y, T_DIRT);
    }
    for (const x of scanTownPorts(r, 'N')) {
      putRoadTile(x, r.y0 - 1, T_DIRT);
      putRoadTile(x, r.y0 - 2, T_DIRT);
    }
    for (const x of scanTownPorts(r, 'S')) {
      putRoadTile(x, r.y1 + 1, T_DIRT);
      putRoadTile(x, r.y1 + 2, T_DIRT);
    }
  }

  // 2. Guarantee zero tall grass on or touching any road tile outside towns
  for (let ty = 3; ty < ISLAND_Y_START; ty++) {
    for (let tx = 3; tx < GRID - 3; tx++) {
      if (!canEdit(tx, ty)) continue;
      const k = idx(tx, ty);
      if (tileGrid[k] === T_TALL_GRASS && hasAdjacentRoad(tx, ty, 1)) {
        tileGrid[k] = cleanBiomeTile(tx, ty, T_TALL_GRASS);
        propGrid[k] = P_NONE;
      }
      // Guarantee keepClear tiles (doors/exits/drops) never hold blockers or tall grass
      if (keepClear[k]) {
        const cur = tileGrid[k];
        if (cur === T_TREE || cur === T_TALL_GRASS || cur === T_ROCK || cur === T_CLIFF) {
          tileGrid[k] = cur === T_TALL_GRASS ? cleanBiomeTile(tx, ty, cur) : T_GRASS;
        }
        if (propGrid[k] === P_TREE_NORM || propGrid[k] === P_TREE_BERRY || propGrid[k] === P_ROCK ||
            propGrid[k] === P_BUSH || propGrid[k] === P_RUIN_PILLAR ||
            propGrid[k] === P_FENCE_L || propGrid[k] === P_FENCE_M || propGrid[k] === P_FENCE_R || propGrid[k] === P_FENCE_V) {
          propGrid[k] = P_NONE;
        }
      }
      // Remove orphan props sitting on top of hard blockers (except intentional rock/ruin/altar/campfire)
      const cur = tileGrid[k];
      if (isRoad(cur)) {
        const p = propGrid[k];
        if (p === P_BUSH || p === P_ROCK || p === P_FLOWER0 || p === P_FLOWER1 || p === P_FLOWER_BED ||
            p === P_TREE_NORM || p === P_TREE_BERRY || p === P_FENCE_L || p === P_FENCE_M || p === P_FENCE_R || p === P_FENCE_V) {
          propGrid[k] = P_NONE;
        }
      }
    }
  }
}
