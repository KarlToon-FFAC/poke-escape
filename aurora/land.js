// GBA FRLG pixel-art world renderer for 960x540 Canvas (camp / field).
// Strictly composites unmodified pixel frames from aurora/frlg/*.png with static offscreen caching.
// Same public interface as world.js: drawWorld(ctx, mode, t = 0, night = false).
// Attribution & non-commercial notice: see ./frlg/CREDITS-frlg.md.

import buildingsUrl from './frlg/hideout_buildings.png';
import overworldUrl from './frlg/overworld.png';
import extrasUrl from './frlg/poke_extras.png';

const W = 960;
const H = 540;
const TILE = 32; // 16x16 FRLG tiles at exact 2x integer pixel scale
const COLS = W / TILE; // 30
const BASE_GRASS_HEX = '#73cda4'; // exact overworld GRASS_3 solid base color (loading fill only)
const BUILDING_DRAW = 108; // ~108px wide per building (64x64 frame scaled crisp)
const TREE_DRAW = 64; // 32x32 FRLG 2x2 pine tree at exact 2x integer scale
const TREE_EDGE = 48; // 32x32 FRLG 2x2 pine tree at 1.5x for outer 48px margins

const OW = Object.freeze({
  GRASS_0: [0, 0, 16, 16],       // (0,0) 3-color blades
  GRASS_1: [0, 144, 16, 16],     // (0,9) 3-color highlight blades
  GRASS_2: [16, 144, 16, 16],    // (1,9) 2-color subtle blades
  GRASS_3: [0, 160, 16, 16],     // (0,10) solid #73cda4
  GRASS_4: [16, 160, 16, 16],    // (1,10) 3-color blades
  STONE_FLOOR: [224, 192, 16, 16], // (14,12) light gray plaza stone
  STONE_TILE: [256, 192, 16, 16],  // (16,12) herringbone accent stone
  SAND_0: [192, 272, 16, 16],    // (12,17) beach sand A
  SAND_1: [240, 272, 16, 16],    // (15,17) beach sand B
  FLOWER_0: [0, 128, 16, 16],    // (0,8) red flower cluster L (baked #73cda4 bg)
  FLOWER_1: [16, 128, 16, 16],   // (1,8) red flower cluster R (baked #73cda4 bg)
  BUSH: [0, 96, 16, 16],         // (0,6) shrub (transparent bg)
  FENCE_L: [32, 272, 16, 16],    // (2,17) wooden bollard posts
  FENCE_M: [48, 272, 16, 16],    // (3,17) wooden bollard posts
  FENCE_R: [64, 272, 16, 16],    // (4,17) wooden bollard post end
  CRATE: [480, 0, 16, 16],       // (30,0) wooden crate
  SIGN: [544, 32, 16, 16],       // (34,2) wooden signpost
  BENCH_L: [448, 64, 16, 16],    // (28,4) park bench left
  BENCH_R: [464, 64, 16, 16],    // (29,4) park bench right
  ROCK: [496, 64, 16, 16],       // (31,4) round boulder
  SHALLOW_0: [0, 16, 16, 16],    // (0,1) shallow ocean #62a4de
  DEEP: Object.freeze([
    [0, 32, 16, 16],             // (0,2) wave frame 0
    [16, 32, 16, 16],            // (1,2) wave frame 1 (+4px roll)
    [32, 32, 16, 16],            // (2,2) wave frame 2 (+8px roll)
    [48, 32, 16, 16],            // (3,2) wave frame 3 (+12px roll)
  ]),
});

const EX = Object.freeze({
  TALL_GRASS_0: [0, 0, 16, 16],   // (0,0) tall grass (baked #73cda4 bg)
  TALL_GRASS_1: [16, 0, 16, 16],  // (1,0) tall grass mirrored
  TREE_NORMAL: [0, 16, 32, 32],   // (0..1,1..2) layered pine tree
  TREE_BERRY: [32, 16, 32, 32],   // (2..3,1..2) berry layered pine tree
  EXTR_PAD: [64, 16, 32, 32],     // (4..5,1..2) 2x2 extraction ring pad
  SUPPLY_CRATE: [112, 0, 16, 16], // (7,0) closed Pokeball supply crate
});

// 8 distinct FRLG buildings with front doors (excluding doorless F1 lab & F5 tower).
// Mapped 1:1 to main.js FACILITIES anchors: x=180,380,580,780 y=195,385.
const CAMP_BUILDINGS = Object.freeze([
  { id: 'heal',   rect: [0, 0, 64, 64],   x: 180, y: 195, doorOffX: 13 },  // F0 pokemon_center (红顶 P.C)
  { id: 'shop',   rect: [384, 0, 64, 64], x: 380, y: 195, doorOffX: -7 },  // F6 merchant_akai (蓝顶 MART)
  { id: 'stash',  rect: [448, 0, 64, 64], x: 580, y: 195, doorOffX: 12 },  // F7 merchant_mei (常磐绿顶花窗屋)
  { id: 'team',   rect: [192, 0, 64, 64], x: 780, y: 195, doorOffX: -14 }, // F3 training_ground (灰平顶 GYM 道馆)
  { id: 'sell',   rect: [256, 0, 64, 64], x: 180, y: 385, doorOffX: 14 },  // F4 locker (真新镇红橙斜顶屋)
  { id: 'craft',  rect: [128, 0, 64, 64], x: 380, y: 385, doorOffX: -1 },  // F2 workshop (华蓝绿斜顶工坊)
  { id: 'time',   rect: [576, 0, 64, 64], x: 580, y: 385, doorOffX: 13 },  // F9 merchant_lin (石板蓝窄高屋)
  { id: 'deploy', rect: [512, 0, 64, 64], x: 780, y: 385, doorOffX: -11 }, // F8 merchant_tieshan (蓝斜顶小屋)
]);

const EXTRACT_CENTER = Object.freeze({ x: 845, y: 120 });
const CAMP_SPAWN = Object.freeze({ x: 480, y: 295 });
const FIELD_CENTER = Object.freeze({ x: 480, y: 270 });

// Clusters of real FRLG tall grass (leaving upper-right extraction approach wide open).
// Shared single source of truth between buildField rendering and encounter hit detection.
const FIELD_TALL_GRASS_TILES = Object.freeze([
  // Upper-left grove
  [64, 32], [96, 32], [128, 32], [160, 32],
  [64, 64], [96, 64], [128, 64], [160, 64],
  [96, 96], [128, 96],
  // Upper-mid meadow patch
  [352, 32], [384, 32], [416, 32], [448, 32],
  [352, 64], [384, 64], [416, 64], [448, 64],
  [384, 96], [416, 96],
  // Upper-center-right patch (ends at x=704, >100px clear left of extraction circle)
  [576, 64], [608, 64], [640, 64],
  [576, 96], [608, 96], [640, 96], [672, 96],
  [608, 128], [640, 128],
  // Mid-left grove
  [64, 224], [96, 224], [128, 224],
  [64, 256], [96, 256], [128, 256], [160, 256],
  [64, 288], [96, 288], [128, 288],
  // Lower-left edge patch
  [224, 320], [256, 320], [288, 320],
  [256, 352], [288, 352],
  // Center-right meadow patch
  [544, 256], [576, 256], [608, 256],
  [544, 288], [576, 288],
  // Far-right patch (well below extraction clear zone y<=208)
  [800, 224], [832, 224], [864, 224],
  [800, 256], [832, 256], [864, 256], [896, 256],
  [832, 288], [864, 288],
]);

export const FIELD_TALL_GRASS_RECTS = Object.freeze(
  FIELD_TALL_GRASS_TILES.map(([x, y]) => Object.freeze({ x, y, w: TILE, h: TILE })),
);

const SHEET_URLS = Object.freeze({
  buildings: buildingsUrl,
  overworld: overworldUrl,
  extras: extrasUrl,
});

const sheets = {};
const staticCache = { camp: null, field: null };
let loadStarted = false;

function ensureSheets() {
  if (loadStarted || typeof Image === 'undefined') return;
  loadStarted = true;
  for (const [key, url] of Object.entries(SHEET_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      staticCache.camp = null;
      staticCache.field = null;
    };
    img.onerror = () => {
      sheets[key] = null;
    };
    img.src = url;
    sheets[key] = img;
  }
}

function getReadySheets() {
  ensureSheets();
  const b = sheets.buildings;
  const o = sheets.overworld;
  const e = sheets.extras;
  if (
    !b || !b.complete || b.naturalWidth === 0 ||
    !o || !o.complete || o.naturalWidth === 0 ||
    !e || !e.complete || e.naturalWidth === 0
  ) {
    return null;
  }
  return { buildings: b, overworld: o, extras: e };
}

function hash(x, y, seed = 0) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function blit(ctx, img, rect, dx, dy, dw, dh) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    img,
    rect[0],
    rect[1],
    rect[2],
    rect[3],
    Math.round(dx),
    Math.round(dy),
    Math.round(dw),
    Math.round(dh),
  );
}

function fillGrassTile(ctx, ow, tx, ty, seed) {
  const r = hash(tx, ty, seed);
  let rect = OW.GRASS_3;
  if (r > 0.90) rect = OW.GRASS_1;
  else if (r > 0.80) rect = OW.GRASS_0;
  else if (r > 0.72) rect = OW.GRASS_4;
  else if (r > 0.65) rect = OW.GRASS_2;
  blit(ctx, ow, rect, tx * TILE, ty * TILE, TILE, TILE);
}

function fillStoneRect(ctx, ow, x, y, w, h, rect = OW.STONE_FLOOR) {
  for (let py = y; py < y + h; py += TILE) {
    for (let px = x; px < x + w; px += TILE) {
      blit(ctx, ow, rect, px, py, TILE, TILE);
    }
  }
}

function drawTree(ctx, ex, cx, bottomY, berry = false, size = TREE_DRAW) {
  const rect = berry ? EX.TREE_BERRY : EX.TREE_NORMAL;
  blit(ctx, ex, rect, cx - size / 2, bottomY - size, size, size);
}

function drawFlower(ctx, ow, x, y, flip = false) {
  blit(ctx, ow, flip ? OW.FLOWER_1 : OW.FLOWER_0, x, y, TILE, TILE);
}

function makeCanvas() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

function buildCamp(img) {
  const c = makeCanvas();
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  const { buildings, overworld, extras } = img;

  // 1. Calm mint-green FRLG meadow base covering full 960x540
  for (let ty = 0; ty < 17; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      fillGrassTile(ctx, overworld, tx, ty, 11);
    }
  }

  // 2. Light-gray STONE_FLOOR ring road connecting top/bottom rows & center walkway
  // Exact 32px multiples; symmetrical around x=480 with clean 14px grass curbs beside buildings.
  fillStoneRect(ctx, overworld, 48, 192, 864, 64);  // upper plaza road (y=192..256)
  fillStoneRect(ctx, overworld, 48, 384, 864, 64);  // lower plaza road (y=384..448)
  fillStoneRect(ctx, overworld, 48, 256, 64, 128);  // left ring connector (x=48..112)
  fillStoneRect(ctx, overworld, 848, 256, 64, 128); // right ring connector (x=848..912)
  fillStoneRect(ctx, overworld, 448, 256, 64, 128); // center walkway (player spawn 480,295)

  // Subtle STONE_TILE accent mats at center spawn plaza and directly beneath each doorway
  fillStoneRect(ctx, overworld, 448, 288, 64, 32, OW.STONE_TILE);
  for (const b of CAMP_BUILDINGS) {
    const matX = b.x + b.doorOffX - TILE / 2;
    const matY = b.y === 195 ? 192 : 384;
    blit(ctx, overworld, OW.STONE_TILE, matX, matY, TILE, TILE);
  }

  // 3. Ground-layer red flower clusters nestled in open grass lawns (zero road/door/tree obstruction)
  const flowers = [
    [156, 36, 0], [188, 36, 1],
    [452, 44, 0], [484, 44, 1],
    [756, 36, 0], [788, 36, 1],
    [244, 268, 0], [282, 268, 1],
    [644, 268, 1], [682, 268, 0],
    [160, 480, 0], [192, 480, 1],
    [352, 496, 1], [544, 480, 0],
    [576, 496, 1], [768, 480, 0],
  ];
  for (const [fx, fy, flip] of flowers) {
    drawFlower(ctx, overworld, fx, fy, Boolean(flip));
  }

  // 4. Scattered FRLG props on open lawns (transparent backgrounds)
  // Short wooden bollard fences flanking bottom edge, leaving center walkway open
  blit(ctx, overworld, OW.FENCE_L, 128, 452, TILE, TILE);
  blit(ctx, overworld, OW.FENCE_M, 160, 452, TILE, TILE);
  blit(ctx, overworld, OW.FENCE_R, 192, 452, TILE, TILE);
  blit(ctx, overworld, OW.FENCE_L, 736, 452, TILE, TILE);
  blit(ctx, overworld, OW.FENCE_M, 768, 452, TILE, TILE);
  blit(ctx, overworld, OW.FENCE_R, 800, 452, TILE, TILE);

  // Two park benches facing the lower plaza road
  blit(ctx, overworld, OW.BENCH_L, 308, 456, TILE, TILE);
  blit(ctx, overworld, OW.BENCH_R, 340, 456, TILE, TILE);
  blit(ctx, overworld, OW.BENCH_L, 588, 456, TILE, TILE);
  blit(ctx, overworld, OW.BENCH_R, 620, 456, TILE, TILE);

  // Signpost beside center opening & supply crates on bottom lawn
  blit(ctx, overworld, OW.SIGN, 412, 452, TILE, TILE);
  blit(ctx, overworld, OW.CRATE, 232, 462, TILE, TILE);
  blit(ctx, extras, EX.SUPPLY_CRATE, 700, 462, TILE, TILE);

  // Bushes & boulders in outer margins
  const bushes = [
    [8, 304], [920, 304], [8, 468], [920, 468],
  ];
  for (const [bx, by] of bushes) {
    blit(ctx, overworld, OW.BUSH, bx, by, TILE, TILE);
  }
  blit(ctx, overworld, OW.ROCK, 8, 148, TILE, TILE);
  blit(ctx, overworld, OW.ROCK, 920, 148, TILE, TILE);

  // 5. Y-sorted 8 distinct buildings (~108px wide) & staggered pine/berry trees
  const actors = [];
  for (const b of CAMP_BUILDINGS) {
    actors.push({
      bottomY: b.y,
      draw: () => blit(
        ctx,
        buildings,
        b.rect,
        b.x - BUILDING_DRAW / 2,
        b.y - BUILDING_DRAW,
        BUILDING_DRAW,
        BUILDING_DRAW,
      ),
    });
  }

  const trees = [
    // Subtle top-rim framing (airy mint openings, no solid wall)
    [24, 68, false, TREE_EDGE],
    [280, 56, true, TREE_EDGE],
    [680, 56, false, TREE_EDGE],
    [936, 68, true, TREE_EDGE],
    // Upper-row gap pines (92px gaps between 108px buildings -> 14px grass clearance each side)
    [76, 178, false, TREE_DRAW],
    [280, 176, false, TREE_DRAW],
    [480, 174, true, TREE_DRAW],
    [680, 176, false, TREE_DRAW],
    [884, 178, true, TREE_DRAW],
    // Outer left/right flanks cleanly outside the ring road (48..912)
    [24, 240, false, TREE_EDGE],
    [936, 240, false, TREE_EDGE],
    [24, 412, true, TREE_EDGE],
    [936, 412, false, TREE_EDGE],
    // Lower-row gap pines (center x=480 kept completely open for central walkway)
    [280, 372, true, TREE_DRAW],
    [680, 372, false, TREE_DRAW],
    // Bottom lawn framing pines
    [86, 526, false, TREE_DRAW],
    [280, 530, false, TREE_DRAW],
    [680, 530, true, TREE_DRAW],
    [874, 526, false, TREE_DRAW],
  ];
  for (const [cx, by, berry, sz] of trees) {
    actors.push({
      bottomY: by,
      draw: () => drawTree(ctx, extras, cx, by, berry, sz),
    });
  }

  actors.sort((a, b) => a.bottomY - b.bottomY);
  for (const a of actors) a.draw();

  return c;
}

function buildField(img) {
  const c = makeCanvas();
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  const { overworld, extras } = img;

  // 1. Wide open mint-green grass (y=0..448) + bottom beach sand + shallow ocean base
  for (let ty = 0; ty < 17; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const y = ty * TILE;
      if (ty < 13) {
        fillGrassTile(ctx, overworld, tx, ty, 23);
      } else if (ty === 13) {
        // Gentle stepped cove: grass flanks (cols 0..3 & 26..29), golden beach sand center
        if (tx >= 4 && tx <= 25) {
          blit(ctx, overworld, (tx + ty) % 2 === 0 ? OW.SAND_0 : OW.SAND_1, tx * TILE, y, TILE, TILE);
        } else {
          fillGrassTile(ctx, overworld, tx, ty, 29);
        }
      } else if (ty === 14) {
        blit(ctx, overworld, (tx + ty) % 2 === 0 ? OW.SAND_0 : OW.SAND_1, tx * TILE, y, TILE, TILE);
      } else {
        // Static shallow ocean backdrop behind animated DEEP wave frames (prevents gaps)
        blit(ctx, overworld, OW.SHALLOW_0, tx * TILE, y, TILE, TILE);
      }
    }
  }

  // 2. Clusters of real FRLG tall grass (shared with FIELD_TALL_GRASS_RECTS hit data)
  for (let i = 0; i < FIELD_TALL_GRASS_RECTS.length; i++) {
    const { x: gx, y: gy, w, h } = FIELD_TALL_GRASS_RECTS[i];
    const flip = ((gx / TILE + gy / TILE) | 0) % 2 === 1;
    blit(ctx, extras, flip ? EX.TALL_GRASS_1 : EX.TALL_GRASS_0, gx, gy, w, h);
  }

  // 3. Red flower clusters framing tall grass & open meadow (57254.jpg style)
  const flowers = [
    [256, 64, 0], [288, 64, 1],
    [512, 96, 0], [544, 96, 1], [512, 128, 1],
    [208, 224, 0], [240, 224, 1],
    [384, 224, 0], [416, 224, 1], [448, 224, 0],
    [480, 352, 0], [512, 352, 1], [544, 352, 0],
    [704, 192, 0], [736, 192, 1], [768, 192, 0],
    [256, 384, 1], [288, 384, 0],
    [608, 384, 0], [640, 384, 1], [672, 384, 0],
  ];
  for (const [fx, fy, flip] of flowers) {
    drawFlower(ctx, overworld, fx, fy, Boolean(flip));
  }

  // 4. Upper-right extraction pad at (845, 120) — clean 96x96 STONE_FLOOR + 64x64 real EXTR_PAD
  fillStoneRect(ctx, overworld, EXTRACT_CENTER.x - 48, EXTRACT_CENTER.y - 48, 96, 96);
  blit(ctx, extras, EX.EXTR_PAD, EXTRACT_CENTER.x - 32, EXTRACT_CENTER.y - 32, 64, 64);
  blit(ctx, overworld, OW.SIGN, 756, 174, TILE, TILE);

  // 5. Minimal scattered bushes & coastal boulders
  blit(ctx, overworld, OW.BUSH, 328, 134, TILE, TILE);
  blit(ctx, overworld, OW.BUSH, 568, 212, TILE, TILE);
  blit(ctx, overworld, OW.BUSH, 736, 320, TILE, TILE);
  blit(ctx, overworld, OW.ROCK, 88, 424, TILE, TILE);
  blit(ctx, overworld, OW.ROCK, 856, 424, TILE, TILE);

  // 6. Sparse dotted FRLG pine/berry trees (clear of extraction zone, drops & pickup spots)
  const trees = [
    [42, 96, false, TREE_DRAW],
    [284, 112, true, TREE_DRAW],
    [668, 86, false, TREE_DRAW],
    [44, 290, true, TREE_DRAW],
    [416, 318, false, TREE_DRAW],
    [916, 316, false, TREE_DRAW],
    [848, 404, true, TREE_DRAW],
    [212, 408, false, TREE_DRAW],
    [52, 412, false, TREE_DRAW],
  ].sort((a, b) => a[1] - b[1]);
  for (const [cx, by, berry, sz] of trees) {
    drawTree(ctx, extras, cx, by, berry, sz);
  }

  return c;
}

function getStaticLayer(mode, img) {
  const key = mode === 'field' ? 'field' : 'camp';
  if (!staticCache[key]) {
    staticCache[key] = key === 'field' ? buildField(img) : buildCamp(img);
  }
  return staticCache[key];
}

function drawFieldWaves(ctx, ow, time, nightAmt) {
  // Real FRLG scrolling ocean frames DEEP_0..3 at 2.5 Hz (400ms per frame)
  const frame = ((Math.floor(time * 2.5) % 4) + 4) % 4;
  const altFrame = (frame + 2) & 3;
  // Cover y=480..540 cleanly with two overlapping animated wave rows over cached SHALLOW_0
  for (let col = 0; col < COLS; col++) {
    const x = col * TILE;
    const sway = Math.round(Math.sin(time * 2.2 + col * 0.5) * 1.5);
    blit(ctx, ow, OW.DEEP[frame], x, 486 + sway, TILE, TILE);
    blit(ctx, ow, OW.DEEP[altFrame], x, 516, TILE, TILE);
  }

  // Gentle surf waterline sunlight sheen (pure translucent lighting gradient, zero drawn shapes)
  const shimmer = (0.14 + 0.08 * Math.sin(time * 2.6)) * (1 - 0.45 * nightAmt);
  const surfY = 479 + Math.round(Math.sin(time * 2.2) * 1.5);
  const sheen = ctx.createLinearGradient(0, surfY, 0, surfY + 10);
  sheen.addColorStop(0, `rgba(255,255,255,${shimmer.toFixed(3)})`);
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, surfY, W, 10);
}

function drawGlow(ctx, x, y, r, colorInner, colorOuter) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, colorInner);
  g.addColorStop(1, colorOuter);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawLighting(ctx, isField, time, nightAmt) {
  // Subtle ambient field visibility vignette matching 57254.jpg
  if (isField) {
    const vigAlpha = 0.22 + 0.16 * nightAmt;
    const vig = ctx.createRadialGradient(
      FIELD_CENTER.x,
      FIELD_CENTER.y,
      210,
      FIELD_CENTER.x,
      FIELD_CENTER.y,
      580,
    );
    vig.addColorStop(0, 'rgba(18,46,42,0)');
    vig.addColorStop(1, `rgba(18,46,42,${vigAlpha.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  if (nightAmt <= 0.01) {
    if (isField) {
      // Soft cyan pulse over extraction pad in daytime for readability
      const pulse = 0.14 + 0.08 * Math.sin(time * 3.0);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(
        ctx,
        EXTRACT_CENTER.x,
        EXTRACT_CENTER.y,
        64,
        `rgba(130,235,255,${pulse.toFixed(3)})`,
        'rgba(130,235,255,0)',
      );
      ctx.restore();
    }
    return;
  }

  // Night cool twilight wash + soft warm/vision glow lighting
  ctx.fillStyle = `rgba(12,22,54,${(0.46 * nightAmt).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (isField) {
    // Broad soft visibility spotlight around center playfield
    drawGlow(
      ctx,
      FIELD_CENTER.x,
      FIELD_CENTER.y,
      290,
      `rgba(195,235,220,${(0.26 * nightAmt).toFixed(3)})`,
      'rgba(195,235,220,0)',
    );
    // Soft extraction beacon glow in upper-right
    const ep = (0.34 + 0.12 * Math.sin(time * 3.2)) * nightAmt;
    drawGlow(
      ctx,
      EXTRACT_CENTER.x,
      EXTRACT_CENTER.y,
      96,
      `rgba(135,235,255,${ep.toFixed(3)})`,
      'rgba(90,190,255,0)',
    );
    // Soft moonlight sheen across bottom ocean surf
    const mg = ctx.createLinearGradient(0, 476, 0, H);
    mg.addColorStop(0, `rgba(140,210,255,${(0.18 * nightAmt).toFixed(3)})`);
    mg.addColorStop(1, 'rgba(60,120,210,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 476, W, H - 476);
  } else {
    // Warm doorway/window glows aligned to each of the 8 real building doors
    for (const b of CAMP_BUILDINGS) {
      drawGlow(
        ctx,
        b.x + b.doorOffX,
        b.y - 16,
        56,
        `rgba(255,220,135,${(0.36 * nightAmt).toFixed(3)})`,
        'rgba(255,180,80,0)',
      );
    }
    // Soft central plaza vision glow & subtle ring-road ambient warmth
    drawGlow(
      ctx,
      CAMP_SPAWN.x,
      CAMP_SPAWN.y,
      190,
      `rgba(220,235,215,${(0.18 * nightAmt).toFixed(3)})`,
      'rgba(220,235,215,0)',
    );
    for (const [lx, ly] of [[280, 224], [680, 224], [280, 416], [480, 416], [680, 416]]) {
      drawGlow(
        ctx,
        lx,
        ly,
        68,
        `rgba(255,222,145,${(0.18 * nightAmt).toFixed(3)})`,
        'rgba(255,185,90,0)',
      );
    }
  }
  ctx.restore();
}

export function drawWorld(ctx, mode, t = 0, night = false) {
  if (!ctx) return;
  const time = Number.isFinite(t) ? t : 0;
  const nightAmt = typeof night === 'number' ? Math.max(0, Math.min(1, night)) : (night ? 1 : 0);
  const isField = mode === 'field';
  const img = getReadySheets();

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (!img) {
    ctx.fillStyle = BASE_GRASS_HEX;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return;
  }

  const staticLayer = getStaticLayer(mode, img);
  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0);
  }
  if (isField) {
    drawFieldWaves(ctx, img.overworld, time, nightAmt);
  }
  drawLighting(ctx, isField, time, nightAmt);
  ctx.restore();
}
