// R28A / R37A6 / R38Core: 320x320 seamless FRLG overworld ("翠叶林湾") for poke-escape aurora rebuild.
// Contract: exports `surface` and `drops` in pixel coordinates (32px tile, 10240x10240).
// R38 module integration: delegates towns/islands/routes to north38.js, south38.js, routes38.js.
// Assets: strictly unmodified FRLG pixel sheets in ./frlg/*.png (same source as land.js).
// Attribution & non-commercial notice: see ./frlg/CREDITS-frlg.md.

import { blendTerrain } from './terrain37.js';
import { buildNorth } from './north38.js';
import { buildSouth } from './south38.js';
import { buildRoutes } from './routes38.js';
import { facadeURLs, drawFacade } from './facades38.js';

export const TILE = 32;
export const GRID = 320;
export const WORLD_W = GRID * TILE; // 10240
export const WORLD_H = GRID * TILE; // 10240

const CHUNK_TILES = 16; // 512x512 px per offscreen chunk
const CHUNK_PX = CHUNK_TILES * TILE;
const CHUNK_COLS = GRID / CHUNK_TILES; // 20
const MAX_CACHED_CHUNKS = 36;
const BUILDING_DRAW = 128; // 64x64 FRLG buildings at exact 2x integer pixel scale
const TREE_DRAW = 64; // 32x32 FRLG 2x2 pine tree at exact 2x integer scale
const BASE_GRASS_HEX = '#73cda4';

// Zone IDs & Chinese names (matching GAME_DESIGN.md §4.1)
const Z_BREEZE = 0;
const Z_BERRY = 1;
const Z_TOWN = 2;
const Z_MOSS = 3;
const Z_BELL = 4;
const Z_GRAVEL = 5;
const Z_RUIN = 6;
const Z_CAPE = 7;

const ZONE_NAMES = Object.freeze([
  '微风草坪',
  '浆果坡地',
  '清溪渡口',
  '青苔湿地',
  '风铃高地',
  '砾石小径',
  '青苔小遗迹',
  '晴空岬角',
]);

// Subtle translucent biome tint washes baked inside chunks (preserves crisp FRLG pixels)
const ZONE_WASH = Object.freeze([
  null,                       // 微风草坪: pure FRLG mint
  'rgba(248, 224, 130, 0.06)', // 浆果坡地: sunny orchard warmth
  null,                       // 清溪渡口: crisp clean town
  'rgba(24, 86, 62, 0.11)',    // 青苔湿地: lush deep moss shade
  'rgba(180, 212, 240, 0.09)', // 风铃高地: cool alpine mist
  'rgba(176, 146, 112, 0.10)', // 砾石小径: dry mineral earth
  'rgba(62, 92, 114, 0.10)',   // 青苔小遗迹: ancient stone hush
  'rgba(255, 228, 170, 0.05)', // 晴空岬角: bright coastal sun
]);

// Terrain IDs (stored compactly in Uint8Array(320 * 320))
const T_GRASS = 0;
const T_TALL_GRASS = 1;
const T_DIRT = 2;       // warm sand-dirt path
const T_STONE = 3;      // plaza stone floor
const T_STONE_TILE = 4; // herringbone accent stone / doormat
const T_SAND = 5;       // golden beach sand
const T_SHALLOW = 6;    // wadeable shallow water
const T_DEEP = 7;       // deep water (requires alive surf pet)
const T_BRIDGE = 8;     // wooden bridge over water (always walkable)
const T_TREE = 9;       // forest border / solid pine tree
const T_CLIFF = 10;     // steep rocky cliff (requires alive fly pet)
const T_SMASH = 11;     // breakable boulder barrier (requires alive smash pet)
const T_ROCK = 12;      // solid boulder / cliff rock
const T_BUILDING = 13;  // solid building footprint
const T_WATER_SHORE = 14; // decorative shallow shoreline edge (wadeable)
const T_RUIN_FLOOR = 15; // mossy ancient stone floor
const T_BOARDWALK = 16;  // coastal/wetland wooden plank walkway (walkable)
const T_FARMLAND = 17;   // terraced golden-ochre tilled soil / 田埂 (walkable)
const T_GRAVEL = 18;     // dry rocky mineral earth / 砾石岩地 (walkable)
const T_WETLAND = 19;    // dark-teal mossy marsh soil / 湿地泥沼 (walkable)

// Prop decor IDs (stored in Uint8Array(320 * 320))
const P_NONE = 0;
const P_FLOWER0 = 1;
const P_FLOWER1 = 2;
const P_BUSH = 3;
const P_ROCK = 4;
const P_CRATE = 5;
const P_CRATE_BALL = 6;
const P_SIGN = 7;
const P_BENCH_L = 8;
const P_BENCH_R = 9;
const P_FENCE_L = 10;
const P_FENCE_M = 11;
const P_FENCE_R = 12;
const P_FENCE_V = 13;
const P_CAMPFIRE = 14;
const P_TREE_NORM = 15;
const P_TREE_BERRY = 16;
const P_ALTAR_ICE = 17;
const P_ALTAR_THUNDER = 18;
const P_ALTAR_FIRE = 19;
const P_ALTAR_PSYCHIC = 20;
const P_GYM_SIGN = 21;
const P_RUIN_PILLAR = 22;
const P_FLOWER_BED = 23;
const P_CRATE_ALT = 24;

// Real FRLG sprite rects (matching land.js + verified sheets in aurora/frlg/*.png)
const OW = Object.freeze({
  GRASS_0: [0, 0, 16, 16],
  GRASS_1: [0, 144, 16, 16],
  GRASS_2: [16, 144, 16, 16],
  GRASS_3: [0, 160, 16, 16],
  GRASS_4: [16, 160, 16, 16],
  STONE_FLOOR: [224, 192, 16, 16],
  STONE_TILE: [256, 192, 16, 16],
  DIRT_0: [224, 240, 16, 16],
  DIRT_1: [240, 240, 16, 16],
  SAND_0: [192, 272, 16, 16],
  SAND_1: [240, 272, 16, 16],
  FLOWER_0: [0, 128, 16, 16],
  FLOWER_1: [16, 128, 16, 16],
  BUSH: [0, 96, 16, 16],
  FENCE_L: [32, 272, 16, 16],
  FENCE_M: [48, 272, 16, 16],
  FENCE_R: [64, 272, 16, 16],
  FENCE_V: [32, 288, 16, 16],
  CRATE: [480, 0, 16, 16],
  CRATE_ALT: [528, 0, 16, 16],
  SIGN: [544, 32, 16, 16],
  BENCH_L: [448, 64, 16, 16],
  BENCH_R: [464, 64, 16, 16],
  ROCK: [496, 64, 16, 16],
  GYM_SIGN_T: [48, 464, 16, 16],
  GYM_SIGN_B: [48, 480, 16, 16],
  SHALLOW_0: [0, 16, 16, 16],
  WATER_TL: [32, 96, 16, 16],
  WATER_T: [48, 96, 16, 16],
  WATER_TR: [64, 96, 16, 16],
  WATER_L: [32, 112, 16, 16],
  WATER_C: [48, 112, 16, 16],
  WATER_R: [64, 112, 16, 16],
  WATER_BL: [32, 128, 16, 16],
  WATER_B: [48, 128, 16, 16],
  WATER_BR: [64, 128, 16, 16],
  BRIDGE_N0: [96, 96, 16, 16],
  BRIDGE_N1: [112, 96, 16, 16],
  BRIDGE_S0: [96, 112, 16, 16],
  BRIDGE_S1: [112, 112, 16, 16],
  DEEP: Object.freeze([
    [0, 32, 16, 16],
    [16, 32, 16, 16],
    [32, 32, 16, 16],
    [48, 32, 16, 16],
  ]),
});

const EX = Object.freeze({
  TALL_GRASS_0: [0, 0, 16, 16],
  TALL_GRASS_1: [16, 0, 16, 16],
  TALL_GRASS_T0: [32, 0, 16, 16], // transparent bg
  TALL_GRASS_T1: [48, 0, 16, 16],
  CLIFF_0: [64, 0, 16, 16],
  CLIFF_1: [80, 0, 16, 16],
  SUPPLY_CRATE: [112, 0, 16, 16],
  STONE_PLAIN: [176, 0, 16, 16],
  WOOD_PLANK: [192, 0, 16, 16],
  BOULDER: [208, 0, 16, 16],
  FLOWER_BED: [224, 0, 16, 16],
  CAMPFIRE: [240, 0, 16, 16],
  TREE_NORMAL: [0, 16, 32, 32],
  TREE_BERRY: [32, 16, 32, 32],
  EXTR_PAD: [64, 16, 32, 32],
  ALTARS: Object.freeze([
    [0, 48, 32, 32],  // ice
    [32, 48, 32, 32], // thunder
    [64, 48, 32, 32], // fire
    [96, 48, 32, 32], // psychic
  ]),
  BEACONS: Object.freeze([
    [0, 80, 16, 32],  // ice crystal
    [16, 80, 16, 32], // thunder crystal
    [32, 80, 16, 32], // fire crystal
    [48, 80, 16, 32], // psychic crystal
  ]),
});

// Building frame descriptors in hideout_buildings.png (64x64 each).
// doorOffX is at BUILDING_DRAW = 128px (exact 2x native pixel door center).
const BLD = Object.freeze({
  PC:     { rect: [0, 0, 64, 64],   doorOffX: 16 },  // F0 red P.C. (clinic)
  LABBOX: { rect: [64, 0, 64, 64],  doorOffX: 0 },   // F1 decorative lab facade (doorless)
  WORK:   { rect: [128, 0, 64, 64], doorOffX: 0 },   // F2 green workshop (lab/farm/mine)
  GYM:    { rect: [192, 0, 64, 64], doorOffX: -16 }, // F3 gray gym (police/school)
  HOUSE_R:{ rect: [256, 0, 64, 64], doorOffX: 16 },  // F4 Pallet red-orange roof (home)
  TOWER:  { rect: [320, 0, 64, 64], doorOffX: 0 },   // F5 lavender tower landmark (doorless)
  MART:   { rect: [384, 0, 64, 64], doorOffX: -12 }, // F6 blue MART (shop)
  HOUSE_G:{ rect: [448, 0, 64, 64], doorOffX: -16 }, // F7 Viridian green roof (home/ranger)
  HOUSE_B:{ rect: [512, 0, 64, 64], doorOffX: -16 }, // F8 Cerulean blue roof (home/farm)
  HOUSE_N:{ rect: [576, 0, 64, 64], doorOffX: 16 },  // F9 narrow slate-blue 2-story (home/school/police)
});

// Minimap RGB palette (1px per tile on cached 320x320 thumbnail canvas)
const MAP_COLORS = Object.freeze({
  [T_GRASS]: '#73cda4',
  [T_TALL_GRASS]: '#3a8f49',
  [T_DIRT]: '#d6c382',
  [T_STONE]: '#dce3e6',
  [T_STONE_TILE]: '#bcc9d4',
  [T_SAND]: '#efe28a',
  [T_SHALLOW]: '#62a4de',
  [T_WATER_SHORE]: '#5a99d4',
  [T_DEEP]: '#3472b2',
  [T_BRIDGE]: '#b08f4a',
  [T_TREE]: '#2c6c3b',
  [T_CLIFF]: '#77564f',
  [T_SMASH]: '#9e7450',
  [T_ROCK]: '#5e6272',
  [T_BUILDING]: '#c85a53',
  [T_RUIN_FLOOR]: '#8ea2a8',
  [T_BOARDWALK]: '#c49d5a',
  [T_FARMLAND]: '#be9850',
  [T_GRAVEL]: '#878178',
  [T_WETLAND]: '#4a8874',
});

// HM Dex mappings matching GAME_DESIGN.md §4.5 and roster/index.js slots
const ROSTER_DEX_BY_SLOT = Object.freeze([
  4, 7, 1, 16, 3, 10, 12, 13, 15, 18, 19, 20, 25, 26, 43, 45, 47, 54, 55, 57,
  58, 59, 60, 62, 63, 64, 65, 67, 68, 74, 76, 92, 93, 94, 123, 127, 129, 130,
  131, 133, 143, 144, 145, 146, 149, 150,
]);

const HM_DEX = Object.freeze({
  surf: new Set([55, 60, 62, 130, 131, 149]),
  fly: new Set([18, 123, 144, 145, 146, 149]),
  smash: new Set([57, 62, 67, 68, 74, 76, 127, 143]),
});

function hasAbility(team, need) {
  if (!need || !Array.isArray(team)) return false;
  const dexSet = HM_DEX[need];
  for (let i = 0; i < team.length; i++) {
    const mon = team[i];
    if (!mon) continue;
    // Alive check (if hp field is present, must be > 0; if omitted assume alive)
    if (typeof mon.hp === 'number' && mon.hp <= 0) continue;
    if (mon.hm === need || mon.need === need) return true;
    if (Array.isArray(mon.hm) && mon.hm.includes(need)) return true;
    if (Array.isArray(mon.abilities) && mon.abilities.includes(need)) return true;
    if (Array.isArray(mon.skills) && mon.skills.includes(need)) return true;
    if (Array.isArray(mon.tags) && mon.tags.includes(need)) return true;
    if (dexSet) {
      const dex = Number.isInteger(mon.dexId)
        ? mon.dexId
        : (Number.isInteger(mon.id) && mon.id >= 0 && mon.id < ROSTER_DEX_BY_SLOT.length
          ? ROSTER_DEX_BY_SLOT[mon.id]
          : null);
      if (dex !== null && dexSet.has(dex)) return true;
    }
  }
  return false;
}

// Fast deterministic integer hash (no Math.random anywhere)
function hash2(x, y, seed = 0) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

// Smooth value noise for organic coastlines, biomes & groves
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

// Compact terrain buffers (~400 KB total)
const tileGrid = new Uint8Array(GRID * GRID);
const zoneGrid = new Uint8Array(GRID * GRID);
const propGrid = new Uint8Array(GRID * GRID);
const flagGrid = new Uint8Array(GRID * GRID); // bit 0: vertical bridge, bit 1: horizontal bridge, bit 2: road lock

const F_VERT_BRIDGE = 1;
const F_HORIZ_BRIDGE = 2;
const F_PROTECT = 4;

// R38 module ownership bounds (protected from random ecology overwrite)
const MODULE_BOUNDS = Object.freeze([
  Object.freeze({ name: 'north_qingxi', x0: 112, y0: 28, x1: 211, y1: 68 }),
  Object.freeze({ name: 'north_berry',  x0: 27,  y0: 125, x1: 78, y1: 169 }),
  Object.freeze({ name: 'south_mine',   x0: 218, y0: 121, x1: 274, y1: 164 }),
  Object.freeze({ name: 'south_port',   x0: 42,  y0: 224, x1: 111, y1: 269 }),
]);

// Canonical 73 door IDs in exact baseline order (preserved across R38 modular build)
const CANONICAL_DOOR_ORDER = Object.freeze([
  'd_breeze_ranger_1', 'd_town_clinic', 'd_town_police', 'd_town_school', 'd_town_shop', 'd_town_lab',
  'd_town_ranger', 'd_town_home_1', 'd_town_home_2', 'd_town_home_3', 'd_town_farm', 'd_town_mine',
  'd_town_home_4', 'd_town_home_5', 'd_town_home_6', 'd_town_home_7', 'd_town_home_8', 'd_breeze_home_1',
  'd_breeze_home_2', 'd_breeze_farm_1', 'd_breeze_shop_1', 'd_cave_a1', 'd_cave_c1', 'd_cave_b1',
  'd_moss_ranger_1', 'd_moss_ranger_2', 'd_moss_home_1', 'd_moss_lab_1', 'd_cave_d1', 'd_bell_ranger_1',
  'd_bell_school_1', 'd_bell_home_1', 'd_cave_b2', 'd_cave_a2', 'd_ruin_lab_1', 'd_ruin_clinic_1',
  'd_ruin_ranger_1', 'd_cave_d2', 'd_cape_home_1', 'd_cape_police_1', 'd_cave_c2', 'd_berry_clinic_1',
  'd_berry_farm_1', 'd_berry_shop_2', 'd_berry_ranger_1', 'd_berry_school_1', 'd_berry_shop_1', 'd_berry_farm_2',
  'd_berry_home_1', 'd_berry_home_2', 'd_berry_home_3', 'd_gravel_clinic_1', 'd_gravel_mine_1', 'd_gravel_mine_2',
  'd_gravel_mine_3', 'd_gravel_police_1', 'd_gravel_shop_1', 'd_gravel_lab_1', 'd_gravel_home_1', 'd_gravel_home_2',
  'd_port_home_1', 'd_cape_clinic_1', 'd_port_police_1', 'd_port_shop_2', 'd_port_school_1', 'd_port_lab_1',
  'd_cape_shop_1', 'd_port_home_2', 'd_port_home_3', 'd_port_ranger_1', 'd_isle_fish_home', 'd_isle_fish_shop',
  'd_isle_light_ranger',
]);

const idx = (tx, ty) => ty * GRID + tx;
const inBounds = (tx, ty) => tx >= 0 && tx < GRID && ty >= 0 && ty < GRID;
const isRoadTile = (t) => (
  t === T_DIRT || t === T_STONE || t === T_STONE_TILE || t === T_BOARDWALK || t === T_BRIDGE
);
const isWaterTile = (t) => t === T_DEEP || t === T_SHALLOW || t === T_WATER_SHORE;
const canWalkTileNoHM = (t) => (
  t === T_GRASS || t === T_TALL_GRASS || t === T_DIRT || t === T_STONE ||
  t === T_STONE_TILE || t === T_SAND || t === T_SHALLOW || t === T_WATER_SHORE ||
  t === T_BRIDGE || t === T_RUIN_FLOOR || t === T_BOARDWALK || t === T_FARMLAND ||
  t === T_GRAVEL || t === T_WETLAND
);
function inTownModuleBounds(tx, ty) {
  for (let i = 0; i < MODULE_BOUNDS.length; i++) {
    const b = MODULE_BOUNDS[i];
    if (tx >= b.x0 && tx <= b.x1 && ty >= b.y0 && ty <= b.y1) return true;
  }
  return false;
}
const inModuleBounds = (tx, ty) => ty >= 278 || inTownModuleBounds(tx, ty);

function setTile(tx, ty, t, protect = false) {
  if (!inBounds(tx, ty)) return;
  const k = idx(tx, ty);
  tileGrid[k] = t;
  if (protect) flagGrid[k] |= F_PROTECT;
}

function getTile(tx, ty) {
  if (!inBounds(tx, ty)) return T_ROCK;
  return tileGrid[idx(tx, ty)];
}

function setProp(tx, ty, p) {
  if (!inBounds(tx, ty)) return;
  propGrid[idx(tx, ty)] = p;
}

function fillRect(x0, y0, x1, y1, t, protect = false) {
  const ax = clamp(Math.floor(x0), 0, GRID - 1);
  const bx = clamp(Math.floor(x1), 0, GRID - 1);
  const ay = clamp(Math.floor(y0), 0, GRID - 1);
  const by = clamp(Math.floor(y1), 0, GRID - 1);
  for (let ty = ay; ty <= by; ty++) {
    for (let tx = ax; tx <= bx; tx++) {
      setTile(tx, ty, t, protect);
      if (t !== T_GRASS) propGrid[idx(tx, ty)] = P_NONE;
    }
  }
}

function fillCircle(cx, cy, r, t, protect = false) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(GRID - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(GRID - 1, Math.ceil(cy + r));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const dx = tx - cx;
      const dy = ty - cy;
      if (dx * dx + dy * dy <= r2) {
        setTile(tx, ty, t, protect);
        propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  }
}

function carveRoadTile(tx, ty, t, bridgeFlag) {
  if (!inBounds(tx, ty)) return;
  const k = idx(tx, ty);
  const cur = tileGrid[k];
  if (cur === T_DEEP || cur === T_SHALLOW || cur === T_WATER_SHORE) {
    tileGrid[k] = T_BRIDGE;
    flagGrid[k] |= F_PROTECT | bridgeFlag;
  } else if (
    cur !== T_BRIDGE && cur !== T_BOARDWALK &&
    cur !== T_BUILDING && cur !== T_STONE && cur !== T_STONE_TILE
  ) {
    tileGrid[k] = t;
    flagGrid[k] |= F_PROTECT;
  }
  propGrid[k] = P_NONE;
}

function carveRoadLine(x0, y0, x1, y1, halfW = 1, t = T_DIRT) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const bridgeFlag = Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? F_HORIZ_BRIDGE : F_VERT_BRIDGE;
  if (steps === 0) {
    for (let dy = -halfW; dy <= halfW; dy++) {
      for (let dx = -halfW; dx <= halfW; dx++) carveRoadTile(x0 + dx, y0 + dy, t, bridgeFlag);
    }
    return;
  }
  let prevX = Math.round(x0);
  let prevY = Math.round(y0);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * u);
    const cy = Math.round(y0 + (y1 - y0) * u);
    // Orthogonal corner fill prevents diagonal grass pinholes on 1-tile winding paths
    if (halfW === 0 && cx !== prevX && cy !== prevY) {
      carveRoadTile(cx, prevY, t, bridgeFlag);
    }
    for (let dy = -halfW; dy <= halfW; dy++) {
      for (let dx = -halfW; dx <= halfW; dx++) {
        carveRoadTile(cx + dx, cy + dy, t, bridgeFlag);
      }
    }
    prevX = cx;
    prevY = cy;
  }
}

function carvePath(pts, halfW = 1, t = T_DIRT) {
  for (let i = 0; i < pts.length - 1; i++) {
    carveRoadLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], halfW, t);
  }
}

// Organic meandering path carver (eliminates rigid chessboard straight lines)
function carveWindingPath(pts, halfW = 1, t = T_DIRT, amp = 5, seed = 101) {
  const expanded = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const segs = Math.max(1, Math.round(len / 9));
    const nx = -dy / len;
    const ny = dx / len;
    const phase = hash2(i, seed, 53) * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      const u = s / segs;
      const env = Math.sin(u * Math.PI);
      const drift = (Math.sin(u * Math.PI * 2 + phase) * 0.65 + (hash2(s + i * 31, seed, 59) - 0.5) * 0.7) * amp * env;
      expanded.push([
        clamp(Math.round(x0 + dx * u + nx * drift), 6, GRID - 7),
        clamp(Math.round(y0 + dy * u + ny * drift), 6, GRID - 7),
      ]);
    }
  }
  if (pts.length > 0) expanded.push(pts[pts.length - 1]);
  carvePath(expanded, halfW, t);
}

// Organic rounded tall-grass meadow (no hard square borders)
function fillOrganicPatch(cx, cy, rx, ry, t, seed = 7, protect = false) {
  const x0 = Math.max(0, Math.floor(cx - rx - 3));
  const x1 = Math.min(GRID - 1, Math.ceil(cx + rx + 3));
  const y0 = Math.max(0, Math.floor(cy - ry - 3));
  const y1 = Math.min(GRID - 1, Math.ceil(cy + ry + 3));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const nx = (tx - cx) / rx;
      const ny = (ty - cy) / ry;
      const wobble = (vnoise(tx, ty, 4, seed) - 0.5) * 0.55;
      if (nx * nx + ny * ny <= 1 + wobble) {
        const k = idx(tx, ty);
        if (flagGrid[k] & F_PROTECT) continue;
        setTile(tx, ty, t, protect);
        propGrid[k] = P_NONE;
      }
    }
  }
}

function placeHorizBridge(x0, x1, yMid, halfH = 1) {
  for (let ty = yMid - halfH; ty <= yMid + halfH; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!inBounds(tx, ty)) continue;
      const k = idx(tx, ty);
      tileGrid[k] = T_BRIDGE;
      flagGrid[k] = (flagGrid[k] | F_PROTECT | F_HORIZ_BRIDGE) & ~F_VERT_BRIDGE;
      propGrid[k] = P_NONE;
    }
  }
}

function placeVertBridge(xMid, y0, y1, halfW = 1) {
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = xMid - halfW; tx <= xMid + halfW; tx++) {
      if (!inBounds(tx, ty)) continue;
      const k = idx(tx, ty);
      tileGrid[k] = T_BRIDGE;
      flagGrid[k] = (flagGrid[k] | F_PROTECT | F_VERT_BRIDGE) & ~F_HORIZ_BRIDGE;
      propGrid[k] = P_NONE;
    }
  }
}

// Qingxi River center X at given tile Y (smoothly meandering north -> south)
function riverCenterX(ty) {
  return (
    158 +
    Math.sin(ty * 0.032) * 10 +
    Math.sin(ty * 0.085 + 1.2) * 4
  );
}

// South coastline Y at given tile X (organic beach cove curving south near cape lighthouse)
function coastLineY(tx) {
  const capeBulge = Math.exp(-Math.pow((tx - 178) / 28, 2)) * 18;
  const coveDip = -Math.exp(-Math.pow((tx - 62) / 30, 2)) * 10;
  return (
    262 +
    capeBulge +
    coveDip +
    Math.sin(tx * 0.045) * 6 +
    Math.sin(tx * 0.11 + 0.7) * 3
  );
}

// Zone classification with organic wavy borders (fixes E2/E9/d_cave_d2 labels)
function computeZone(tx, ty) {
  const warpX = (vnoise(tx, ty, 22, 17) - 0.5) * 18;
  const warpY = (vnoise(tx, ty, 22, 31) - 0.5) * 18;
  const wx = tx + warpX;
  const wy = ty + warpY;

  // Exact anchor regions for key POIs (softened with subtle wave where outside spawn/town core)
  if (tx >= 32 && tx <= 66 && ty >= 34 && ty <= 58) return Z_BREEZE;
  if (tx >= 110 && tx <= 212 && ty >= 22 && ty <= 92 + Math.round(Math.sin(tx * 0.14) * 5)) return Z_TOWN;
  if (tx >= 20 && tx <= 62 && ty >= 198 && ty <= 224) return Z_BERRY;
  if (tx >= 210 && tx <= 296 && ty >= 194 + Math.round(Math.sin(tx * 0.11) * 5) && ty < coastLineY(tx) - 8) return Z_RUIN;
  if (ty >= coastLineY(tx) - 7) return Z_CAPE;
  if (ty >= coastLineY(tx) - 22 && wx < 206) return Z_CAPE;

  if (wy < 104) {
    if (wx < 108) return Z_BREEZE;
    if (wx < 212) return Z_TOWN;
    return Z_BELL;
  }
  if (wy < 200) {
    if (wx < 104) return Z_BERRY;
    if (wx < 204) return Z_MOSS;
    return Z_GRAVEL;
  }
  if (wx < 204) return Z_CAPE;
  return Z_RUIN;
}

// World object registries populated deterministically during generation
const buildings = []; // { id, name, kind, style, tx, ty, bx, by, doorX, doorY, zone }
const landmarks = []; // { kind: 'tower'|'labbox'|'lighthouse'|'cave', tx, ty, bx, by, ... }
const doors = [];
const exits = [];
const balls = [];
const drops = [];
const regions = [];
const doorById = new Map();
const doorTileSet = new Set(); // excludes door tiles from terrain37 blendTerrain
const buildingTileMap = []; // kept sparse, checked per chunk intersection

function pickStyle(kind, variant = 0) {
  switch (kind) {
    case 'clinic': return BLD.PC;
    case 'shop': return BLD.MART;
    case 'police': return variant % 2 === 0 ? BLD.GYM : BLD.HOUSE_N;
    case 'school': return variant % 2 === 0 ? BLD.HOUSE_N : BLD.GYM;
    case 'lab': return variant % 2 === 0 ? BLD.WORK : BLD.HOUSE_N;
    case 'ranger': return variant % 2 === 0 ? BLD.HOUSE_G : BLD.WORK;
    case 'farm': return variant % 2 === 0 ? BLD.HOUSE_B : BLD.HOUSE_G;
    case 'mine': return variant % 2 === 0 ? BLD.WORK : BLD.HOUSE_B;
    default: {
      const hs = [BLD.HOUSE_R, BLD.HOUSE_G, BLD.HOUSE_B, BLD.HOUSE_N];
      return hs[variant % hs.length];
    }
  }
}

function addBuilding(id, name, kind, tx, ty, variant = 0, forcedStyle = null, yardTile = T_GRASS) {
  const style = forcedStyle || pickStyle(kind, variant);
  const bx = tx * TILE;
  const by = ty * TILE;
  // Lush themed courtyard yard on outer skirt without punching grass holes into existing roads/bridges/water
  for (let gy = ty - 4; gy <= ty + 1; gy++) {
    for (let gx = tx - 3; gx <= tx + 2; gx++) {
      if (!inBounds(gx, gy)) continue;
      const inFootprint = gx >= tx - 2 && gx <= tx + 1 && gy >= ty - 3 && gy <= ty - 1;
      const k = idx(gx, gy);
      const cur = tileGrid[k];
      if (!inFootprint && (isRoadTile(cur) || cur === T_BUILDING || isWaterTile(cur))) {
        flagGrid[k] |= F_PROTECT;
        propGrid[k] = P_NONE;
        continue;
      }
      setTile(gx, gy, yardTile, true);
      propGrid[k] = P_NONE;
    }
  }
  fillRect(tx - 2, ty - 3, tx + 1, ty - 1, T_BUILDING, true);
  const doorX = bx + style.doorOffX;
  const doorY = by + 16;
  const dtx = Math.floor(doorX / TILE);
  const dty = Math.floor(doorY / TILE);
  if (getTile(dtx, dty) !== T_BOARDWALK) {
    setTile(dtx, dty, T_STONE_TILE, true);
  } else {
    flagGrid[idx(dtx, dty)] |= F_PROTECT;
  }
  const frontT = getTile(dtx, dty + 1);
  if (frontT === T_DEEP || frontT === T_SHALLOW || frontT === T_WATER_SHORE) {
    setTile(dtx, dty + 1, T_BOARDWALK, true);
  } else if (!isRoadTile(frontT) && frontT !== T_BUILDING) {
    setTile(dtx, dty + 1, zoneGrid[idx(tx, ty)] === Z_TOWN ? T_STONE : T_DIRT, true);
  } else {
    flagGrid[idx(dtx, dty + 1)] |= F_PROTECT;
  }
  doorTileSet.add(idx(dtx, dty));
  propGrid[idx(dtx, dty)] = P_NONE;
  propGrid[idx(dtx, dty + 1)] = P_NONE;
  // Subtle doorstep flowers/crate framing (kept strictly clear of doors and non-grass flower stickers)
  if (kind === 'shop' || kind === 'mine' || kind === 'farm') {
    if (getTile(tx + 2, ty - 1) === T_GRASS && propGrid[idx(tx + 2, ty - 1)] === P_NONE) {
      setProp(tx + 2, ty - 1, kind === 'mine' ? P_CRATE_ALT : P_CRATE_BALL);
    }
  } else if (kind === 'clinic' || kind === 'home' || kind === 'ranger') {
    if (getTile(tx - 3, ty) === T_GRASS && propGrid[idx(tx - 3, ty)] === P_NONE && !(tx - 3 === dtx && ty === dty)) {
      setProp(tx - 3, ty, variant % 2 === 0 ? P_FLOWER0 : P_FLOWER1);
    }
  }
  const rec = {
    id, name, kind, style, tx, ty, bx, by,
    doorX, doorY, zone: ZONE_NAMES[zoneGrid[idx(tx, ty)]],
  };
  buildings.push(rec);
  const door = { id, name, kind, x: doorX, y: doorY, zone: rec.zone };
  doors.push(door);
  doorById.set(id, door);
  return door;
}

function addCaveDoor(id, name, pairId, tx, ty) {
  // Sculpt rock cliff behind mouth & clear walkable landing in front
  fillRect(tx - 2, ty - 2, tx + 2, ty - 1, T_ROCK, true);
  fillRect(tx - 2, ty, tx + 2, ty + 2, T_DIRT, true);
  setTile(tx, ty, T_STONE_TILE, true);
  setTile(tx, ty + 1, T_DIRT, true);
  doorTileSet.add(idx(tx, ty));
  setProp(tx - 2, ty, P_ROCK);
  setProp(tx + 2, ty, P_ROCK);
  const doorX = tx * TILE + 16;
  const doorY = ty * TILE + 16;
  landmarks.push({ kind: 'cave', id, tx, ty, bx: tx * TILE + 16, by: ty * TILE });
  const door = {
    id, name, kind: 'cave', pairId, x: doorX, y: doorY,
    zone: ZONE_NAMES[zoneGrid[idx(tx, ty)]],
  };
  doors.push(door);
  doorById.set(id, door);
  return door;
}

function pickExitBaseTile(tx, ty, need) {
  if (need === 'fly' || need === 'smash') return T_RUIN_FLOOR;
  if (need === 'surf') return T_BOARDWALK;
  const z = zoneGrid[idx(tx, ty)];
  if (z === Z_RUIN || z === Z_GRAVEL || z === Z_BELL) return T_RUIN_FLOOR;
  return T_BOARDWALK;
}

function addExit(id, name, tx, ty, seconds, need = null) {
  const padT = pickExitBaseTile(tx, ty, need);
  // Natural grounded pad (no stark white 3x3 concrete frame!)
  fillRect(tx - 1, ty - 1, tx + 1, ty + 1, padT, true);
  const x = tx * TILE + 16;
  const y = ty * TILE + 16;
  const exit = { id, name, x, y, seconds, zone: ZONE_NAMES[zoneGrid[idx(tx, ty)]] };
  if (need) exit.need = need;
  exits.push(exit);
  return exit;
}

function addExitPx(id, name, x, y, seconds, need = null) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const padT = pickExitBaseTile(tx, ty, need);
  fillRect(tx - 1, ty - 1, tx + 1, ty + 1, padT, true);
  const exit = { id, name, x, y, seconds, zone: ZONE_NAMES[zoneGrid[idx(tx, ty)]] };
  if (need) exit.need = need;
  exits.push(exit);
  return exit;
}

function addBall(id, name, x, y, tier = 1) {
  const tx = clamp(Math.floor(x / TILE), 0, GRID - 1);
  const ty = clamp(Math.floor(y / TILE), 0, GRID - 1);
  balls.push({ id, name, x, y, tier, zone: ZONE_NAMES[zoneGrid[idx(tx, ty)]] });
}

function addBallTile(id, name, tx, ty, tier = 1) {
  if (!inBounds(tx, ty)) return;
  addBall(id, name, tx * TILE + 16, ty * TILE + 16, tier);
}

function generateZonesAndWater() {
  for (let ty = 0; ty < GRID; ty++) {
    for (let tx = 0; tx < GRID; tx++) {
      const k = idx(tx, ty);
      const z = computeZone(tx, ty);
      zoneGrid[k] = z;
      const n1 = vnoise(tx, ty, 11, 71);
      const n2 = vnoise(tx, ty, 5, 79);
      let baseT = T_GRASS;
      if (z === Z_RUIN) {
        baseT = n1 > 0.34 ? T_RUIN_FLOOR : (n2 > 0.55 ? T_GRAVEL : T_WETLAND);
      } else if (z === Z_GRAVEL) {
        baseT = n1 > 0.24 ? T_GRAVEL : (n2 > 0.58 ? T_DIRT : T_GRASS);
      } else if (z === Z_BELL) {
        baseT = n1 > 0.38 ? T_GRAVEL : (n2 > 0.62 ? T_GRASS : T_DIRT);
      } else if (z === Z_BERRY) {
        baseT = n1 > 0.42 ? T_FARMLAND : (n2 > 0.54 ? T_GRASS : T_DIRT);
      } else if (z === Z_MOSS) {
        baseT = n1 > 0.28 ? T_WETLAND : (n2 > 0.66 ? T_GRASS : T_DIRT);
      } else if (z === Z_CAPE) {
        baseT = n1 > 0.38 ? T_SAND : (n2 > 0.50 ? T_DIRT : T_GRASS);
      } else if (z === Z_BREEZE) {
        baseT = n1 > 0.72 ? T_DIRT : T_GRASS;
      }
      tileGrid[k] = baseT;
    }
  }
  // Organic grass meadows & stone accents inside breeze border, keeping starting area crisp FRLG mint
  fillOrganicPatch(51, 46, 13, 10, T_GRASS, 83, false);
  // Wide sweeping golden beach dunes along southern coast
  for (let tx = 0; tx < GRID; tx++) {
    const cy = Math.round(coastLineY(tx));
    const duneDepth = 12 + Math.round(vnoise(tx, cy, 14, 89) * 6);
    for (let ty = cy - duneDepth; ty < GRID; ty++) {
      if (ty < cy - 1) setTile(tx, ty, T_SAND);
      else if (ty === cy - 1) setTile(tx, ty, T_SHALLOW);
      else if (ty === cy) setTile(tx, ty, T_WATER_SHORE);
      else setTile(tx, ty, T_DEEP);
    }
  }
}

function generateRiverAndFeatures() {
  // Meandering Qingxi River (deep channel + shallow edges) widening smoothly into estuary
  for (let ty = 0; ty < 285; ty++) {
    const cx = riverCenterX(ty);
    const townLake = ty >= 66 && ty <= 98 ? Math.sin(((ty - 66) / 32) * Math.PI) * 14 : 0;
    const estuary = ty > 205 ? clamp((ty - 205) / 52, 0, 1) * 4.5 : 0;
    const riverHalf = 3.2 + townLake + estuary;
    const cyCoast = coastLineY(Math.round(cx));
    for (let tx = Math.floor(cx - riverHalf - 2); tx <= Math.ceil(cx + riverHalf + 2); tx++) {
      if (!inBounds(tx, ty)) continue;
      const d = Math.abs(tx - cx);
      const cur = getTile(tx, ty);
      const inOcean = ty >= cyCoast + 1;
      if (d <= riverHalf - 1.2) setTile(tx, ty, T_DEEP);
      else if (d <= riverHalf && !inOcean) setTile(tx, ty, T_WATER_SHORE);
      else if (d <= riverHalf + 1.1 && !inOcean && ty > 105 && ty < 245 && cur !== T_DEEP) setTile(tx, ty, T_SAND);
    }
  }
  // 碧波湖心小岛 inside widened town lake (truly surrounded by deep water -> surf access)
  const islandX = Math.round(riverCenterX(82));
  fillCircle(islandX, 82, 11.5, T_DEEP, true);
  fillCircle(islandX, 82, 5.5, T_SAND, true);
  fillCircle(islandX, 82, 4.2, T_GRASS, true);
  setTile(islandX, 82, T_STONE_TILE, true);
  setProp(islandX, 80, P_ALTAR_ICE);

  // North spring pool landmark at river source (fills north-center dead zone)
  fillCircle(164, 15, 5.2, T_SHALLOW, true);
  fillCircle(164, 15, 3.0, T_WATER_SHORE, true);
  fillCircle(164, 21, 2.2, T_BOARDWALK, true);
  setProp(161, 21, P_BENCH_L);
  setProp(162, 21, P_BENCH_R);

  // Winding shallow wetland waterways crisscrossing 青苔湿地 (visually distinct from forest/meadow!)
  carveWindingPath([[104, 130], [116, 152], [118, 168], [126, 186], [140, 204]], 1, T_SHALLOW, 4, 301);
  carveWindingPath([[172, 128], [176, 156], [170, 176], [176, 204], [168, 220]], 1, T_SHALLOW, 4, 303);
  fillCircle(140, 162, 3.6, T_SHALLOW);
  fillCircle(178, 176, 3.8, T_SHALLOW);

  // Small scenic wetland pond (west moss) and berry orchard stream pool
  fillCircle(118, 168, 5, T_SHALLOW);
  fillCircle(118, 168, 3.2, T_DEEP);
  fillCircle(72, 164, 4.2, T_WATER_SHORE);
  fillCircle(72, 164, 2.6, T_SHALLOW);
  // Wetland pond wooden observation deck
  fillRect(111, 167, 113, 171, T_BOARDWALK, true);
  setProp(111, 166, P_SIGN);
  // Berry orchard lookout pier
  fillRect(71, 159, 73, 161, T_BOARDWALK, true);
  setProp(74, 159, P_BENCH_L);
  setProp(75, 159, P_BENCH_R);

  // === 南部开阔海域 7 座形态/纬度各异的有机群岛（彻底打破整齐一排棋子感！）===
  const stampIsland = (cx, cy, rx, ry, seed, rimT = T_SAND, coreT = T_GRASS, lagoon = false) => {
    for (let ty = Math.floor(cy - ry - 5); ty <= Math.ceil(cy + ry + 5); ty++) {
      for (let tx = Math.floor(cx - rx - 5); tx <= Math.ceil(cx + rx + 5); tx++) {
        if (!inBounds(tx, ty)) continue;
        const nx = (tx - cx) / rx;
        const ny = (ty - cy) / ry;
        const ang = Math.atan2(ny, nx);
        const lobe = Math.sin(ang * 3 + seed * 0.7) * 0.14 + Math.cos(ang * 2 - seed * 0.4) * 0.10;
        const d = Math.hypot(nx, ny) + (vnoise(tx, ty, 3.6, seed) - 0.5) * 0.36 + lobe;
        if (d <= 0.68) setTile(tx, ty, coreT, true);
        else if (d <= 1.0) setTile(tx, ty, rimT, true);
      }
    }
    if (lagoon) {
      fillCircle(cx, cy, Math.min(rx, ry) * 0.40, T_SHALLOW, true);
      fillCircle(cx, cy, Math.min(rx, ry) * 0.22, T_WATER_SHORE, true);
    }
  };
  // 1. E5 清泉水洞岛 (surf-only, asymmetric teardrop cove, existing E5 untouched!)
  fillCircle(116, 292, 9.5, T_DEEP, true);
  stampIsland(117, 291, 6.2, 5.2, 691, T_SAND, T_GRASS);
  fillCircle(121, 287, 3.2, T_SAND, true);
  fillRect(115, 286, 117, 288, T_BOARDWALK, true);
  setProp(112, 291, getTile(112, 291) === T_GRASS ? P_FLOWER0 : P_BUSH);
  setProp(120, 291, getTile(120, 291) === T_GRASS ? P_FLOWER1 : P_BUSH);
  setProp(113, 288, P_BUSH);
  setProp(122, 288, P_CRATE); setProp(114, 295, P_ROCK);
  // 2. 西帆渔村岛 (staggered SW jagged fishing village island, props grouped by dock!)
  stampIsland(52, 294, 12.2, 8.8, 701, T_SAND, T_SAND);
  stampIsland(43, 298, 6.5, 5.2, 705, T_SAND, T_GRASS);
  setProp(42, 296, P_TREE_BERRY); setProp(44, 300, P_BUSH);
  // 3. 白浪沙洲岛 (shifted south-east into curved crescent sandbar!)
  stampIsland(84, 302, 11.2, 5.5, 709, T_SAND, T_SAND);
  stampIsland(77, 298, 5.0, 3.6, 713, T_SAND, T_SAND);
  fillCircle(88, 297, 3.2, T_SAND, true);
  fillCircle(85, 303, 2.2, T_SHALLOW, true);
  setProp(81, 299, P_CRATE); setProp(88, 300, P_BUSH);
  setProp(81, 301, P_BENCH_L); setProp(82, 301, P_BENCH_R);
  // 4. 落日双子岛 (surf-only far-west staggered NW + SE islets!)
  stampIsland(15, 285, 7.6, 6.2, 719, T_SAND, T_GRAVEL);
  stampIsland(26, 300, 6.4, 5.5, 727, T_SAND, T_GRASS);
  fillCircle(20, 293, 3.2, T_SHALLOW, true);
  setProp(13, 284, P_CRATE); setProp(18, 287, P_CRATE_BALL);
  setProp(25, 298, P_TREE_BERRY);
  if (getTile(28, 301) === T_GRASS) setProp(28, 301, P_FLOWER_BED);
  // 5. 南岬灯塔礁岛 (shifted north-center with asymmetric SE basalt tail & grass garden!)
  stampIsland(210, 290, 11.8, 7.6, 733, T_GRAVEL, T_GRASS);
  stampIsland(218, 298, 6.2, 4.6, 737, T_SAND, T_GRAVEL);
  fillRect(209, 288, 214, 292, T_GRAVEL, true); // cohesive gravel plinth under lighthouse tower
  fillRect(210, 289, 213, 291, T_BUILDING, true);
  landmarks.push({ kind: 'lighthouse', tx: 212, ty: 292, bx: 212 * TILE, by: 292 * TILE });
  setProp(207, 295, P_BENCH_L); setProp(208, 295, P_BENCH_R);
  setProp(214, 290, P_ROCK); setProp(215, 292, P_CRATE_BALL);
  if (getTile(205, 290) === T_GRASS) setProp(205, 290, P_FLOWER_BED);
  setProp(215, 287, P_BUSH); setProp(220, 299, P_ROCK);
  // 6. 翡翠礁环岛 (offset south-east coral horseshoe atoll with lagoon + E14 untouched!)
  stampIsland(250, 301, 15.0, 9.8, 743, T_SAND, T_GRASS, true);
  fillCircle(248, 290, 3.4, T_SAND, true);
  fillCircle(244, 289, 1.5, T_GRASS, true);
  fillCircle(252, 289, 1.5, T_GRASS, true);
  setProp(244, 289, P_BUSH); setProp(252, 289, P_FLOWER0);
  setProp(240, 296, P_ALTAR_ICE);
  if (getTile(242, 302) === T_GRASS) setProp(242, 302, P_FLOWER_BED);
  if (getTile(258, 298) === T_GRASS) setProp(258, 298, P_FLOWER_BED);
  setProp(239, 301, P_TREE_BERRY); setProp(259, 303, P_TREE_BERRY);
  // 7. 玄武石脊岛 (shifted north-east jagged volcanic basalt spur!)
  stampIsland(290, 285, 13.5, 9.6, 751, T_GRAVEL, T_RUIN_FLOOR);
  stampIsland(282, 295, 6.5, 5.2, 757, T_GRAVEL, T_GRAVEL);
  setProp(290, 285, P_ALTAR_FIRE); setProp(280, 295, P_CRATE_ALT);
  for (const [rx, ry] of [[284,282],[295,282],[284,290],[295,290]]) {
    setTile(rx, ry, T_ROCK, true); setProp(rx, ry, P_RUIN_PILLAR);
  }

  // Thin crisp outer forest framing on N, W, E (1..2 tiles only — removes suffocating forest feel!)
  for (let ty = 0; ty < GRID; ty++) {
    for (let tx = 0; tx < GRID; tx++) {
      if (getTile(tx, ty) === T_DEEP || getTile(tx, ty) === T_WATER_SHORE || getTile(tx, ty) === T_SHALLOW) continue;
      const edgeN = ty < 2 + Math.floor(vnoise(tx, ty, 10, 91) * 1.6);
      const edgeW = tx < 2 + Math.floor(vnoise(tx, ty, 10, 93) * 1.6);
      const edgeE = tx >= GRID - 2 - Math.floor(vnoise(tx, ty, 10, 95) * 1.6);
      if (edgeN || edgeW || edgeE) setTile(tx, ty, T_TREE);
    }
  }

  // E4 风铃起降台: tighter crisp 2-tile highland ridge plateau (ring of T_CLIFF, passable with fly)
  for (let ty = 12; ty <= 46; ty++) {
    for (let tx = 247; tx <= 289; tx++) {
      const nx = (tx - 268) / 18;
      const ny = (ty - 29) / 14;
      const d = Math.hypot(nx, ny) + (vnoise(tx, ty, 5, 61) - 0.5) * 0.22;
      if (d <= 0.85) setTile(tx, ty, T_GRASS, true);
      else if (d <= 1.03) setTile(tx, ty, T_CLIFF, true);
    }
  }
  fillCircle(268, 28, 5.0, T_RUIN_FLOOR, true);
  setProp(268, 22, P_ALTAR_THUNDER);
  setProp(263, 25, P_RUIN_PILLAR);
  setProp(273, 25, P_RUIN_PILLAR);
  setProp(264, 33, P_BENCH_L);
  setProp(265, 33, P_BENCH_R);
  setProp(261, 31, P_FLOWER0);
  setProp(275, 31, P_FLOWER1);

  // E6 石缝秘径: organic rocky canyon gorge sealed by natural 2-deep x 3-wide smash choke
  for (let ty = 132; ty <= 165; ty++) {
    for (let tx = 281; tx <= 312; tx++) {
      const nx = (tx - 297) / 13.5;
      const ny = (ty - 148) / 13;
      const d = Math.hypot(nx, ny) + (vnoise(tx, ty, 4, 73) - 0.5) * 0.28;
      if (d <= 0.72) setTile(tx, ty, T_DIRT, true);
      else if (d <= 1.06) setTile(tx, ty, T_ROCK, true);
    }
  }
  // Narrow 2-tile deep smash choke at western mouth (tx=284..285, ty=147..149)
  fillRect(281, 146, 283, 150, T_DIRT, true);
  fillRect(284, 146, 285, 150, T_SMASH, true);
  fillRect(286, 147, 291, 149, T_DIRT, true);
  fillCircle(297, 148, 3.6, T_RUIN_FLOOR, true);
  setTile(293, 143, T_ROCK, true); setProp(293, 143, P_RUIN_PILLAR);
  setTile(301, 143, T_ROCK, true); setProp(301, 143, P_RUIN_PILLAR);
  setProp(294, 153, P_CRATE_ALT);
  setProp(300, 153, P_CRATE_BALL);
}

function generateRoadsAndBridges() {
  // === Cross-river bridges & island-chain piers (town interiors delegated to north38.js / south38.js) ===
  // Qingxi town river crossings (contract keeps horizontal bridge line at y=47 + south crossing y=63)
  placeHorizBridge(158, 173, 47, 1);
  placeHorizBridge(158, 173, 63, 1);
  placeHorizBridge(146, 162, 144, 1); // Wetland Central Fast Bridge (3 tiles wide)
  placeHorizBridge(147, 159, 188, 0); // Wetland narrow footbridge (cozy 1-tile duckboard!)
  // Natural worn landings + bushes + bollard markers at both ends of narrow footbridge
  fillRect(145, 187, 146, 189, T_DIRT, true);
  fillRect(160, 187, 162, 189, T_DIRT, true);
  setTile(146, 188, T_STONE_TILE, true);
  setTile(160, 188, T_STONE_TILE, true);
  setProp(145, 186, P_BUSH); setProp(145, 190, P_BUSH);
  setProp(161, 186, P_BUSH); setProp(161, 190, P_SIGN);
  placeHorizBridge(146, 169, 232, 1); // Cape Coastal Bridge
  // Shallow river ford with dense stepping stones + clear west/east dirt approaches at ty=106!
  const fordCx = Math.round(riverCenterX(106));
  fillRect(fordCx - 7, 105, fordCx - 4, 107, T_DIRT, true);
  fillRect(fordCx + 5, 105, fordCx + 8, 107, T_DIRT, true);
  for (let tx = fordCx - 5; tx <= fordCx + 6; tx++) {
    const cur = getTile(tx, 106);
    if (cur === T_DEEP || cur === T_WATER_SHORE || cur === T_SHALLOW || cur === T_SAND) {
      setTile(tx, 106, (tx & 1) === 0 ? T_STONE_TILE : T_SHALLOW, true);
      setTile(tx, 107, (tx & 1) === 1 ? T_STONE_TILE : T_SHALLOW, true);
    }
  }
  setTile(fordCx - 5, 106, T_STONE_TILE, true);
  setTile(fordCx + 6, 106, T_STONE_TILE, true);
  setProp(fordCx - 6, 104, P_SIGN);
  if (getTile(fordCx - 6, 108) === T_GRASS) setProp(fordCx - 6, 108, P_FLOWER_BED);
  setProp(fordCx + 7, 104, P_BUSH);
  if (getTile(fordCx + 7, 108) === T_GRASS) setProp(fordCx + 7, 108, P_FLOWER_BED);
  // Bridgehead stone abutment mats
  setTile(157, 47, T_STONE_TILE, true); setTile(174, 47, T_STONE_TILE, true);
  setTile(157, 63, T_STONE_TILE, true); setTile(174, 63, T_STONE_TILE, true);
  setTile(145, 144, T_STONE_TILE, true); setTile(163, 144, T_STONE_TILE, true);
  setTile(145, 232, T_STONE_TILE, true); setTile(170, 232, T_STONE_TILE, true);

  // Scenic vertical wooden piers & island-chain crossings (South islands/harbor link onto these piers)
  placeVertBridge(178, 274, 294, 1); // E3 灯塔栈桥
  placeVertBridge(52, 256, 287, 1);  // West Harbor -> 西帆渔村岛 chain pier
  placeHorizBridge(62, 74, 294, 0);  // Island-chain bridge: 西帆渔村岛 <-> 白浪沙洲岛
  placeVertBridge(84, 250, 296, 1);  // Center Harbor Pier -> E11 礁石码头 -> 白浪沙洲岛
  placeVertBridge(208, 263, 289, 1); // East Cape headland -> 南岬灯塔礁岛 bridge

  // === Winding organic arterial trails stopping cleanly at the 4 R38 town module boundary gates ===
  // 微风草坪 -> 清溪西门 (x=112, y=43)
  carveWindingPath([[36, 47], [46, 48], [62, 46], [92, 48], [112, 43]], 1, T_DIRT, 4, 11);
  // Diagonal forest shortcut 微风草坪 -> 浆果北门 (x=52, y=125)
  carveWindingPath([[52, 48], [46, 78], [56, 104], [52, 125]], 1, T_DIRT, 6, 13);
  carveWindingPath([[52, 58], [58, 66], [84, 86], [114, 106], [152, 106]], 0, T_DIRT, 4, 17); // diagonal to river ford
  // 浆果东门 (x=78, y=143) -> Wetland Central Fast Bridge -> 矿镇西门 (x=218, y=144)
  carveWindingPath([[78, 143], [102, 140], [118, 146], [145, 144]], 1, T_DIRT, 5, 19);
  carveWindingPath([[163, 144], [194, 148], [218, 144]], 1, T_DIRT, 5, 23);
  // 矿镇东门 (x=274, y=148) -> E6 gorge mouth
  carveRoadLine(274, 148, 282, 148, 1, T_DIRT);
  // 清溪东门 (x=211, y=43) -> 风铃高地 -> 矿镇北门 (x=250, y=121)
  carveWindingPath([[211, 43], [228, 48], [246, 42], [240, 84], [250, 112], [250, 121]], 1, T_DIRT, 5, 29);
  carveWindingPath([[242, 44], [243, 30], [248, 29]], 0, T_DIRT, 2, 31); // spur to E4 western cliff edge
  carveWindingPath([[246, 48], [268, 56], [296, 56]], 1, T_DIRT, 4, 37); // scenic ridge trail -> E8
  // 清溪南西/南东门 (y=68) -> 青苔湿地 -> 海角桥
  carveWindingPath([[134, 68], [128, 92], [138, 122], [132, 144], [126, 178], [134, 212], [145, 232]], 1, T_DIRT, 5, 41);
  carveWindingPath([[192, 68], [202, 92], [190, 126], [196, 162], [186, 198], [194, 224], [170, 232]], 1, T_DIRT, 5, 43);
  // Wetland riverside winding reed-grass boardwalk (stealth flanking route)
  carveWindingPath([[144, 112], [146, 134], [142, 162], [146, 188], [142, 214]], 0, T_BOARDWALK, 3, 47);
  carveWindingPath([[160, 188], [184, 188]], 0, T_BOARDWALK, 3, 49);
  // 矿镇南门 (x=244, y=164) -> 青苔小遗迹 -> E12 古树东门
  carveWindingPath([[244, 164], [250, 180], [238, 200], [248, 228], [288, 228]], 1, T_DIRT, 5, 53);
  carveWindingPath([[186, 198], [216, 196], [238, 200]], 0, T_DIRT, 4, 59);
  // 浆果南门 (x=52, y=169) -> 晴空港西北口 (x=48, y=224)
  carveWindingPath([[52, 169], [46, 186], [54, 206], [48, 224]], 1, T_DIRT, 5, 61);
  // 晴空港东口 (x=111, y=241) -> 海角桥 & 沙丘木栈道 -> 灯塔/E3/E5
  carveWindingPath([[111, 241], [128, 238], [145, 232]], 1, T_DIRT, 3, 63);
  carveWindingPath([[112, 250], [144, 248], [174, 266], [178, 274]], 0, T_BOARDWALK, 4, 67);
  carveWindingPath([[170, 232], [179, 248], [178, 274]], 1, T_DIRT, 2, 71);
  carveWindingPath([[116, 250], [116, 274]], 0, T_BOARDWALK, 2, 73);
  // North/West/Wetland exit spurs (winding)
  carveWindingPath([[36, 47], [32, 32], [36, 18]], 0, T_DIRT, 4, 79);
  carveWindingPath([[50, 176], [30, 186], [28, 210]], 0, T_DIRT, 4, 83);
  carveWindingPath([[128, 194], [114, 196]], 0, T_BOARDWALK, 2, 89);
  carveWindingPath([[172, 106], [198, 108]], 0, T_DIRT, 3, 97); // east ford -> old ferry ruins

  // === 青苔小遗迹 overgrown sanctuary (broken stone courtyard, pillars, SINGLE campfire!) ===
  // Clear hard flat slab edges across the entire ruins region back into mossy grass
  for (let ty = 192; ty <= 268; ty++) {
    for (let tx = 204; tx <= 308; tx++) {
      if (getTile(tx, ty) === T_RUIN_FLOOR && vnoise(tx, ty, 6, 149) > 0.36 && !(flagGrid[idx(tx, ty)] & F_PROTECT)) {
        setTile(tx, ty, T_GRASS);
      }
    }
  }
  fillOrganicPatch(251, 230, 15, 11, T_RUIN_FLOOR, 151, true);
  // Broken stepping-stone causeways (NOT a bare solid rectangle!)
  carveRoadLine(238, 230, 264, 230, 0, T_STONE_TILE);
  carveRoadLine(251, 219, 251, 241, 0, T_STONE_TILE);
  // Altar dais corners & twin shrines
  setProp(236, 218, P_ALTAR_FIRE);
  setProp(266, 218, P_ALTAR_PSYCHIC);
  // Cover pillar colonnade around central sanctuary campfire & altars
  const pillars = [
    [247, 226], [255, 226], [247, 234], [255, 234],
    [243, 224], [259, 224], [243, 236], [259, 236],
    [232, 223], [270, 223], [234, 238], [268, 238],
  ];
  for (const [px, py] of pillars) {
    if (getTile(px, py) !== T_BUILDING && getTile(px, py) !== T_DIRT && getTile(px, py) !== T_STONE_TILE) {
      setTile(px, py, T_ROCK, true);
      setProp(px, py, P_RUIN_PILLAR);
    }
  }
  // Subtle sanctuary framing bushes on stone causeway flanks (no baked-green flower stickers on stone/dirt!)
  setProp(249, 228, P_BUSH); setProp(253, 228, P_BUSH);
  // Single glowing central campfire
  setProp(251, 230, P_CAMPFIRE);
  setProp(240, 227, P_SIGN);
}

function generateTownAndSpawns() {
  // === First spawn cluster in 微风草坪: narrow curving path, flowers, hedge, trees ===
  const rangerDoor = addBuilding('d_breeze_ranger_1', '翠叶护林屋', 'ranger', 52, 44, 0, BLD.HOUSE_G);
  const d0 = { id: 'drop_breeze', name: '清溪林缘', x: rangerDoor.x, y: rangerDoor.y + 64, risk: '低', tier: 'low', note: '护林屋门前，邻近微风哨站与清溪渡口' };
  drops.push(d0);
  // Narrow curving dirt footpath linking ranger door, S0, E1 & east trail
  carveRoadLine(51, 45, 51, 47, 0, T_DIRT);
  carveWindingPath([[44, 48], [48, 47], [51, 46], [56, 47]], 0, T_DIRT, 1, 5);
  // Cozy ranger yard framing (strictly on grass, clear of dirt footpath & doors)
  const placeIfGrass = (tx, ty, p) => {
    if (getTile(tx, ty) === T_GRASS && propGrid[idx(tx, ty)] === P_NONE) setProp(tx, ty, p);
  };
  placeIfGrass(47, 45, P_BUSH);
  placeIfGrass(48, 45, P_BUSH);
  placeIfGrass(48, 49, P_SIGN);
  placeIfGrass(54, 45, P_FLOWER_BED);
  if (getTile(49, 51) === T_GRASS && getTile(50, 51) === T_GRASS) {
    setProp(49, 51, P_BENCH_L); setProp(50, 51, P_BENCH_R);
  }
  placeIfGrass(55, 44, P_CRATE_BALL);
  placeIfGrass(42, 45, P_BUSH);
  placeIfGrass(45, 51, P_FLOWER0);
  placeIfGrass(46, 51, P_FLOWER1);
  // Staggered foreground/backdrop pine & berry silhouettes (checked clear of roads/buildings)
  for (const [tx, ty, bp] of [[42, 42, P_TREE_NORM], [56, 41, P_TREE_BERRY], [40, 51, P_TREE_BERRY], [59, 52, P_TREE_NORM]]) {
    if (getTile(tx, ty) === T_GRASS && !isRoadTile(getTile(tx, ty - 1)) && getTile(tx, ty - 1) !== T_BUILDING) {
      setTile(tx, ty, T_TREE, true); setProp(tx, ty, bp);
    }
  }
  // E1 exact 250px from d0 on a warm wooden deck
  addExitPx('E1', '微风哨站', d0.x - 240, d0.y + 70, 20);
  // Organic curved tall-grass meadows nearby (clear of S0/ranger/E1 footpath)
  fillOrganicPatch(57, 44, 2.8, 2.2, T_TALL_GRASS, 19);
  fillOrganicPatch(46, 41, 3.0, 2.2, T_TALL_GRASS, 23);
  setTile(Math.floor(d0.x / TILE), Math.floor(d0.y / TILE), T_DIRT, true);
  // Starter pickable balls right in sight
  addBall('ball_spawn_1', '路边精灵球', d0.x + 64, d0.y, 1);
  addBall('ball_spawn_2', '林缘精灵球', d0.x - 92, d0.y - 24, 1);

  // Other 2 drops across the seamless world (keep exact coordinates)
  drops.push({ id: 'drop_berry', name: '浆果南坡', x: 52 * TILE + 16, y: 152 * TILE + 16, risk: '低', tier: 'low', note: '果林环绕，西通浆果营地' });
  drops.push({ id: 'drop_gravel', name: '砾石东道', x: 244 * TILE + 16, y: 144 * TILE + 16, risk: '中', tier: 'mid', note: '近碎岩矿道与青苔小遗迹' });

  // Coastal Lighthouse landmark beside E3 pier (outside South port module bounds)
  fillCircle(182, 276, 3.0, T_SAND, true);
  fillRect(180, 274, 183, 275, T_BUILDING, true);
  landmarks.push({ kind: 'lighthouse', tx: 182, ty: 276, bx: 182 * TILE, by: 276 * TILE });
  setProp(175, 273, P_SIGN);
  setProp(185, 277, P_CRATE);
}

function generateOuterDoorsAndExits() {
  // 微风草坪 (4 more buildings + cave A1 -> 6 total in zone)
  addBuilding('d_breeze_home_1', '微风木屋甲', 'home', 32, 36, 0);
  addBuilding('d_breeze_home_2', '微风木屋乙', 'home', 74, 39, 2);
  addBuilding('d_breeze_farm_1', '林缘花房',   'farm', 86, 56, 0);
  addBuilding('d_breeze_shop_1', '哨站杂货铺', 'shop', 30, 58, 0);
  addCaveDoor('d_cave_a1', '微风岩洞口', 'd_cave_a2', 88, 28);

  // 清溪渡口 north cave mouth (cave C1 -> 17 total doors in zone, 16 buildings)
  addCaveDoor('d_cave_c1', '渡口水洞口', 'd_cave_c2', 124, 24);

  // 浆果坡地 (cave B1 preserved; 10 compact market town buildings built in generateExpandedTownsAndIslands)
  addCaveDoor('d_cave_b1', '坡地苔洞口', 'd_cave_b2', 22, 148);

  // 青苔湿地 (4 buildings + cave D1)
  addBuilding('d_moss_ranger_1', '湿地护林屋', 'ranger', 126, 134, 0);
  addBuilding('d_moss_ranger_2', '废弃木屋',   'ranger', 184, 158, 1);
  addBuilding('d_moss_home_1',   '蘑菇小屋',   'home',   124, 184, 1);
  addBuilding('d_moss_lab_1',    '湿地采样站', 'lab',    184, 208, 0);
  addCaveDoor('d_cave_d1', '湿地暗洞口', 'd_cave_d2', 132, 114);

  // 风铃高地 (3 buildings + cave B2)
  addBuilding('d_bell_ranger_1', '高地瞭望屋',   'ranger', 236, 58, 0);
  addBuilding('d_bell_school_1', '山顶观测学舍', 'school', 274, 68, 0);
  addBuilding('d_bell_home_1',   '崖畔小屋',     'home',   292, 82, 2);
  addCaveDoor('d_cave_b2', '高地岩洞口', 'd_cave_b1', 230, 32);

  // 砾石小径 (cave A2 preserved; 9 compact quarry town buildings built in generateExpandedTownsAndIslands)
  addCaveDoor('d_cave_a2', '砾石矿洞口', 'd_cave_a1', 256, 116);

  // 青苔小遗迹 (3 buildings + cave D2)
  addBuilding('d_ruin_lab_1',    '遗迹考古站', 'lab',    224, 224, 1);
  addBuilding('d_ruin_clinic_1', '遗迹救护所', 'clinic', 278, 220, 0);
  addBuilding('d_ruin_ranger_1', '古树哨所',   'ranger', 252, 256, 0);
  addCaveDoor('d_cave_d2', '遗迹地洞口', 'd_cave_d1', 222, 200);

  // 晴空岬角 (east cape buildings + cave C2 preserved; 10 harbor buildings built in generateExpandedTownsAndIslands)
  addBuilding('d_cape_home_1',   '渔夫之家',   'home',   196, 244, 0);
  addBuilding('d_cape_police_1', '灯塔值班厅', 'police', 186, 254, 0);
  addCaveDoor('d_cave_c2', '清泉海洞口', 'd_cave_c1', 194, 224);

  // Connect all outer doors organically (short curved garden/dirt paths, zero rigid T-stubs!)
  carveWindingPath([[32, 37], [35, 42], [36, 47]], 0, T_DIRT, 2, 101);
  carveWindingPath([[74, 40], [74, 47]], 0, T_DIRT, 2, 102);
  carveWindingPath([[86, 57], [84, 51], [86, 47]], 0, T_DIRT, 2, 103);
  carveWindingPath([[30, 59], [33, 52], [36, 47]], 0, T_DIRT, 2, 104);
  carveWindingPath([[88, 30], [87, 39], [88, 48]], 0, T_DIRT, 2, 105);
  carveWindingPath([[124, 26], [124, 28]], 0, T_DIRT, 1, 106);
  carveWindingPath([[22, 150], [27, 148]], 0, T_DIRT, 1, 111);
  carveWindingPath([[126, 135], [130, 140], [132, 144]], 0, T_DIRT, 2, 112);
  carveWindingPath([[184, 159], [190, 161], [196, 162]], 0, T_DIRT, 2, 113);
  carveWindingPath([[124, 185], [126, 186], [128, 194]], 0, T_BOARDWALK, 1, 114);
  carveWindingPath([[184, 209], [186, 204], [186, 198]], 0, T_BOARDWALK, 2, 115);
  carveWindingPath([[132, 116], [134, 119], [138, 122]], 0, T_DIRT, 2, 116);
  carveWindingPath([[236, 59], [238, 52], [242, 46]], 0, T_DIRT, 2, 117);
  carveWindingPath([[274, 69], [272, 62], [270, 56]], 0, T_DIRT, 2, 118);
  carveWindingPath([[292, 83], [290, 68], [292, 56]], 0, T_DIRT, 2, 119);
  carveWindingPath([[230, 34], [236, 33], [243, 33]], 0, T_DIRT, 2, 120);
  carveWindingPath([[256, 118], [256, 121]], 0, T_DIRT, 1, 125);
  carveWindingPath([[224, 225], [232, 226], [238, 228]], 0, T_DIRT, 2, 126);
  carveWindingPath([[278, 221], [278, 225], [278, 228]], 0, T_DIRT, 1, 127);
  carveWindingPath([[252, 257], [251, 248], [251, 241]], 0, T_STONE_TILE, 1, 128);
  carveWindingPath([[222, 202], [230, 201], [238, 200]], 0, T_DIRT, 2, 129);
  carveWindingPath([[196, 245], [186, 246], [176, 248]], 0, T_DIRT, 2, 132);
  carveWindingPath([[186, 255], [180, 256], [176, 256]], 0, T_DIRT, 1, 133);
  carveWindingPath([[194, 226], [194, 229], [194, 232]], 0, T_DIRT, 1, 134);

  // Remaining 11 exits (E2..E12 -> 12 distinct exits total!)
  addExit('E2',  '浆果营地',   28,  210, 20);
  addExit('E3',  '灯塔栈桥',   178, 292, 15);
  addExit('E4',  '风铃起降台', 268, 28,  10, 'fly');
  addExit('E5',  '清泉水洞',   116, 292, 10, 'surf');
  addExit('E6',  '石缝秘径',   297, 148, 10, 'smash');
  addExit('E7',  '北林小径',   36,  18,  22);
  addExit('E8',  '高地瞭望台', 296, 56,  18);
  addExit('E9',  '溪畔果园',   52,  218, 20);
  addExit('E10', '湿地木栈',   114, 196, 18);
  addExit('E11', '礁石码头',   84,  271, 16);
  addExit('E12', '古树东门',   288, 228, 15);
  addExit('E13', '西帆渔港',   48,  299, 18);
  addExit('E14', '珊瑚远岛',   248, 289, 10, 'surf');
}

function registerRegions() {
  // Original 19 regional labels in pixel coordinates for big-map rendering (surface.regions)
  regions.push(
    { name: '微风草坪', x: 58 * TILE, y: 46 * TILE, kind: 'zone' },
    { name: '清溪渡口', x: 164 * TILE, y: 47 * TILE, kind: 'town' },
    { name: '梯田集市', x: 52 * TILE, y: 147 * TILE, kind: 'town' },
    { name: '阶地矿镇', x: 244 * TILE, y: 143 * TILE, kind: 'town' },
    { name: '晴空港', x: 80 * TILE, y: 246 * TILE, kind: 'town' },
    { name: '浆果坡地', x: 34 * TILE, y: 186 * TILE, kind: 'zone' },
    { name: '青苔湿地', x: 148 * TILE, y: 164 * TILE, kind: 'zone' },
    { name: '风铃高地', x: 266 * TILE, y: 58 * TILE, kind: 'zone' },
    { name: '砾石小径', x: 244 * TILE, y: 178 * TILE, kind: 'zone' },
    { name: '青苔小遗迹', x: 252 * TILE, y: 230 * TILE, kind: 'zone' },
    { name: '晴空岬角', x: 176 * TILE, y: 262 * TILE, kind: 'zone' },
    { name: '碧波湖心岛', x: 167 * TILE, y: 82 * TILE, kind: 'island' },
    { name: '落日双子岛', x: 20 * TILE, y: 294 * TILE, kind: 'island' },
    { name: '西帆渔村岛', x: 52 * TILE, y: 294 * TILE, kind: 'island' },
    { name: '白浪沙洲岛', x: 84 * TILE, y: 300 * TILE, kind: 'island' },
    { name: '清泉水洞岛', x: 116 * TILE, y: 292 * TILE, kind: 'island' },
    { name: '南岬灯塔岛', x: 210 * TILE, y: 291 * TILE, kind: 'island' },
    { name: '翡翠礁环岛', x: 250 * TILE, y: 300 * TILE, kind: 'island' },
    { name: '玄武石脊岛', x: 290 * TILE, y: 286 * TILE, kind: 'island' },
  );
}

function areaClearForTree(tx, ty) {
  // 2x2 canopy spans [tx-1..tx+1, ty-1..ty] — keep strictly clear of roads, bridges, buildings & doors
  for (let dy = -1; dy <= 0; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (!inBounds(nx, ny)) return false;
      const t = tileGrid[idx(nx, ny)];
      if (isRoadTile(t) || t === T_BUILDING || isWaterTile(t)) return false;
      if (doorTileSet.has(idx(nx, ny))) return false;
    }
  }
  return true;
}

function countCardinalRoads(tx, ty) {
  return (
    (isRoadTile(getTile(tx, ty - 1)) ? 1 : 0) +
    (isRoadTile(getTile(tx, ty + 1)) ? 1 : 0) +
    (isRoadTile(getTile(tx - 1, ty)) ? 1 : 0) +
    (isRoadTile(getTile(tx + 1, ty)) ? 1 : 0)
  );
}

function generateEcologyAndProps() {
  // Organic tall grass meadows & stealth pockets (never overwrite protected tiles or R38 town/island modules)
  for (let ty = 6; ty < GRID - 6; ty++) {
    for (let tx = 6; tx < GRID - 6; tx++) {
      if (inModuleBounds(tx, ty)) continue;
      const k = idx(tx, ty);
      if (flagGrid[k] & F_PROTECT) continue;
      if (tileGrid[k] !== T_GRASS || propGrid[k] !== P_NONE) continue;
      const z = zoneGrid[k];
      const n = vnoise(tx, ty, 9, 211);
      const n2 = vnoise(tx, ty, 5, 223);
      const thresh = z === Z_MOSS ? 0.56 : z === Z_BERRY ? 0.68 : z === Z_RUIN ? 0.66 : z === Z_TOWN ? 0.84 : 0.72;
      if (n > thresh && n2 > 0.42 && countCardinalRoads(tx, ty) < 2) {
        tileGrid[k] = T_TALL_GRASS;
        continue;
      }
      // Sparse open-world dotted pine/berry accents (keep canopies clear of roads & buildings)
      const grove = vnoise(tx, ty, 15, 307);
      const gThresh = z === Z_TOWN ? 0.89 : z === Z_GRAVEL ? 0.90 : z === Z_CAPE ? 0.90 : z === Z_BELL ? 0.86 : 0.82;
      if (grove > gThresh && hash2(tx, ty, 311) > 0.62 && areaClearForTree(tx, ty)) {
        const nearTree =
          getTile(tx - 1, ty) === T_TREE || getTile(tx + 1, ty) === T_TREE ||
          getTile(tx, ty - 1) === T_TREE || getTile(tx, ty + 1) === T_TREE ||
          getTile(tx - 2, ty) === T_TREE || getTile(tx + 2, ty) === T_TREE;
        if (!nearTree) {
          const isBerry = z === Z_BERRY ? hash2(tx, ty, 313) > 0.25 : hash2(tx, ty, 313) > 0.75;
          tileGrid[k] = T_TREE;
          propGrid[k] = isBerry ? P_TREE_BERRY : P_TREE_NORM;
          continue;
        }
      }
      // Scenic flowers, bushes, boulders & crates on open grass
      const r = hash2(tx, ty, 401);
      if (z === Z_GRAVEL && r > 0.965) {
        tileGrid[k] = T_ROCK;
        propGrid[k] = P_ROCK;
      } else if (z === Z_RUIN && r > 0.975) {
        tileGrid[k] = T_ROCK;
        propGrid[k] = P_RUIN_PILLAR;
      } else if (r > 0.955) {
        propGrid[k] = r > 0.978 ? P_FLOWER1 : P_FLOWER0;
      } else if (r > 0.946 && z !== Z_GRAVEL) {
        propGrid[k] = P_BUSH;
      }
    }
  }
  // Unique wilderness setpiece landmarks outside the 4 R38 town module bounds
  // 1. 微风草坪: 林缘野餐营地 (72, 92) linked onto diagonal trail (small hearth on grass clearing!)
  carveWindingPath([[72, 92], [82, 85]], 0, T_DIRT, 2, 195);
  fillCircle(72, 92, 3.8, T_GRASS, true);
  fillCircle(72, 92, 1.3, T_DIRT, true);
  setProp(72, 92, P_CAMPFIRE);
  setProp(69, 91, P_BENCH_L); setProp(70, 91, P_BENCH_R);
  setProp(74, 90, P_CRATE_BALL); setProp(75, 93, P_FLOWER_BED);
  // 2. 青苔湿地: 废弃营火驿站 (164, 194) & 东岸旧渡口废墟 (198, 108)
  carveWindingPath([[164, 194], [174, 188]], 0, T_BOARDWALK, 2, 197);
  carveWindingPath([[111, 170], [119, 178], [126, 178]], 0, T_BOARDWALK, 2, 193);
  fillCircle(164, 194, 2.4, T_BOARDWALK, true);
  setTile(164, 194, T_GRAVEL, true); // fire-safe stone/gravel hearth pad
  setProp(164, 194, P_CAMPFIRE); setProp(162, 195, P_CRATE);
  fillCircle(198, 108, 4.0, T_RUIN_FLOOR, true);
  for (const [rx, ry] of [[194,105],[202,105],[194,111],[202,111]]) {
    setTile(rx, ry, T_ROCK, true); setProp(rx, ry, P_RUIN_PILLAR);
  }
  setProp(198, 108, P_CRATE_BALL); setProp(196, 110, P_SIGN);
  // 3. 风铃高地: 风铃石碑阵 (298, 28) in NE corner
  fillCircle(298, 28, 3.6, T_RUIN_FLOOR, true);
  for (const [mx, my] of [[295,25],[301,25],[295,31],[301,31]]) {
    setTile(mx, my, T_ROCK, true); setProp(mx, my, P_RUIN_PILLAR);
  }
  setProp(298, 28, P_ALTAR_ICE);
  // 4. 晴空岬角: 西南礁石渔人营地 (28, 250) with sandy boardwalk spur
  carveWindingPath([[28, 250], [42, 240], [48, 234]], 0, T_BOARDWALK, 3, 191);
  fillCircle(28, 250, 3.2, T_SAND, true);
  setTile(28, 250, T_GRAVEL, true);
  setProp(28, 250, P_CAMPFIRE); setProp(25, 249, P_CRATE); setProp(31, 249, P_CRATE_BALL);
  setProp(26, 253, P_BENCH_L); setProp(27, 253, P_BENCH_R);

  // Outer crossroad signposts (kept off roads & outside R38 town modules)
  const signs = [[142, 141], [247, 45], [175, 236]];
  for (const [sx, sy] of signs) {
    if (!inBounds(sx, sy) || inModuleBounds(sx, sy)) continue;
    const t = tileGrid[idx(sx, sy)];
    if (t === T_BUILDING || isWaterTile(t) || isRoadTile(t)) continue;
    if (propGrid[idx(sx, sy)] === P_NONE) setProp(sx, sy, P_SIGN);
  }
}

function generateBalls() {
  const spots = [
    // 微风草坪 (early low-tier loop)
    ['b_breeze_1', '草坪精灵球', 46, 36, 1], ['b_breeze_2', '林道精灵球', 64, 46, 1],
    ['b_breeze_3', '花田精灵球', 78, 52, 1], ['b_breeze_4', '北林精灵球', 40, 26, 1],
    ['b_breeze_5', '洞口精灵球', 84, 34, 1], ['b_breeze_6', '哨站精灵球', 38, 56, 1],
    ['b_breeze_7', '溪边精灵球', 98, 49, 1],
    // 清溪渡口 (town plazas + river island surf prize!)
    ['b_town_1', '医院侧球', 120, 44, 1], ['b_town_2', '广场补给球', 144, 46, 1],
    ['b_town_3', '东岸精灵球', 186, 46, 1], ['b_town_4', '北桥精灵球', 152, 48, 1],
    ['b_town_5', '花圃精灵球', 194, 44, 1], ['b_town_6', '民居后球', 202, 60, 1],
    ['b_town_7', '南岸精灵球', 128, 74, 2], ['b_town_8', '渡口洞前球', 126, 28, 2],
    ['b_island_1', '湖心秘宝球', 166, 84, 3], ['b_island_2', '湖心水精球', 169, 81, 3],
    // 浆果坡地
    ['b_berry_1', '果园精灵球', 44, 134, 1], ['b_berry_2', '坡地精灵球', 62, 148, 1],
    ['b_berry_3', '南林精灵球', 46, 174, 1], ['b_berry_4', '集市侧球', 72, 192, 1],
    ['b_berry_5', '果池精灵球', 78, 160, 2], ['b_berry_6', '西洞精灵球', 26, 154, 2],
    ['b_berry_7', '营地精灵球', 34, 204, 1],
    // 青苔湿地
    ['b_moss_1', '湿地精灵球', 122, 142, 2], ['b_moss_2', '苔径精灵球', 142, 156, 2],
    ['b_moss_3', '木屋精灵球', 188, 164, 2], ['b_moss_4', '蘑菇林球', 130, 188, 2],
    ['b_moss_5', '采样站球', 180, 212, 2], ['b_moss_6', '暗洞精灵球', 138, 120, 2],
    ['b_moss_7', '沼边精灵球', 128, 168, 2], ['b_moss_8', '木栈精灵球', 118, 196, 2],
    // 风铃高地 (including E4 fly plateau prizes!)
    ['b_bell_1', '高地精灵球', 240, 62, 2], ['b_bell_2', '崖道精灵球', 262, 54, 2],
    ['b_bell_3', '观测站球', 278, 72, 2], ['b_bell_4', '东望精灵球', 292, 60, 3],
    ['b_bell_5', '风洞精灵球', 234, 38, 2],
    ['b_bell_fly1', '风铃鸟巢球', 266, 24, 3], ['b_bell_fly2', '高台雷纹球', 272, 32, 3],
    // 砾石小径 (including E6 smash chamber prizes!)
    ['b_gravel_1', '砾道精灵球', 236, 134, 2], ['b_gravel_2', '矿棚精灵球', 268, 140, 2],
    ['b_gravel_3', '检查站球', 264, 174, 2], ['b_gravel_4', '矿洞精灵球', 252, 122, 2],
    ['b_gravel_5', '东道精灵球', 238, 162, 2],
    ['b_smash_1', '化石密室球', 294, 144, 3], ['b_smash_2', '石缝秘宝球', 300, 152, 3],
    // 青苔小遗迹
    ['b_ruin_1', '遗迹西球', 234, 228, 3], ['b_ruin_2', '祭坛火球', 240, 220, 3],
    ['b_ruin_3', '祭坛紫球', 262, 220, 3], ['b_ruin_4', '古树南球', 256, 250, 3],
    ['b_ruin_5', '考古站球', 228, 232, 3], ['b_ruin_6', '救护所球', 282, 228, 3],
    ['b_ruin_7', '地洞精灵球', 228, 206, 3], ['b_ruin_8', '东门秘球', 284, 232, 3],
    // 晴空岬角 (including E5 surf island prizes!)
    ['b_cape_1', '海角西球', 66, 242, 2], ['b_cape_2', '码头精灵球', 102, 242, 2],
    ['b_cape_3', '金沙精灵球', 132, 256, 2], ['b_cape_4', '灯塔精灵球', 180, 260, 3],
    ['b_cape_5', '渔屋精灵球', 198, 250, 2], ['b_cape_6', '礁石码头球', 84, 264, 2],
    ['b_cape_7', '海洞精灵球', 190, 230, 3],
    ['b_surf_1', '清泉水洞球', 114, 290, 3], ['b_surf_2', '碧浪秘宝球', 120, 294, 3],
    // R28A3 新增 16 处空白带地面精灵球（西南海岸沿路 / 东河岸 / 西中北空白区，保留既有65球id与坐标）
    ['b_sw_1', '礁营西球', 22, 256, 2], ['b_sw_2', '海滩坡球', 38, 244, 2],
    ['b_sw_3', '西湾沙球', 30, 242, 2], ['b_sw_4', '西岬林球', 16, 250, 2],
    ['b_sw_5', '栈桥西球', 44, 252, 2],
    ['b_eriv_1', '旧渡北球', 192, 102, 2], ['b_eriv_2', '东岸石球', 210, 122, 2],
    ['b_eriv_3', '河湾南球', 186, 86, 2], ['b_eriv_4', '东坡草球', 206, 94, 2],
    ['b_eriv_5', '古渡南球', 198, 118, 2],
    ['b_nw_1', '野餐林球', 68, 88, 1], ['b_nw_2', '溪谷草球', 88, 104, 1],
    ['b_nw_3', '西林幽球', 28, 84, 1], ['b_nw_4', '松坡果球', 46, 102, 1],
    ['b_nw_5', '林道东球', 96, 80, 1], ['b_nw_6', '北源泉球', 168, 18, 2],
    // R30A4 新增南海群岛与新城镇精灵球（14颗 -> 共95颗，保留既有81球id与坐标）
    ['b_isle_fish1', '渔村木栈球', 52, 296, 2], ['b_isle_fish2', '西帆礁球', 58, 293, 2],
    ['b_isle_sand1', '白浪沙洲球', 80, 296, 2], ['b_isle_sand2', '沙洲贝壳球', 88, 295, 2],
    ['b_isle_light1', '灯塔礁球', 214, 296, 2], ['b_isle_light2', '南岬碎石球', 206, 298, 2],
    ['b_isle_twin1', '落日西礁球', 16, 290, 3], ['b_isle_twin2', '双子湾秘球', 26, 298, 3],
    ['b_isle_atoll1', '翡翠环岛球', 240, 299, 3], ['b_isle_atoll2', '珊瑚秘宝球', 256, 298, 3],
    ['b_isle_atoll3', '环礁东岸球', 254, 292, 3],
    ['b_isle_basalt1', '玄武石脊球', 284, 293, 3], ['b_isle_basalt2', '熔岩祭坛球', 292, 293, 3],
    ['b_port_dock1', '晴港码头球', 66, 252, 2],
  ];
  for (const [id, name, tx, ty, tier] of spots) addBallTile(id, name, tx, ty, tier);
}

// --- R38 modular context & post-build sanitizers ---
function buildContext() {
  return Object.freeze({
    T_GRASS, T_TALL_GRASS, T_DIRT, T_STONE, T_STONE_TILE, T_SAND, T_SHALLOW, T_DEEP,
    T_BRIDGE, T_TREE, T_CLIFF, T_SMASH, T_ROCK, T_BUILDING, T_WATER_SHORE, T_RUIN_FLOOR,
    T_BOARDWALK, T_FARMLAND, T_GRAVEL, T_WETLAND,
    P_NONE, P_FLOWER0, P_FLOWER1, P_BUSH, P_ROCK, P_CRATE, P_CRATE_BALL, P_SIGN,
    P_BENCH_L, P_BENCH_R, P_FENCE_L, P_FENCE_M, P_FENCE_R, P_FENCE_V, P_CAMPFIRE,
    P_TREE_NORM, P_TREE_BERRY, P_ALTAR_ICE, P_ALTAR_THUNDER, P_ALTAR_FIRE, P_ALTAR_PSYCHIC,
    P_GYM_SIGN, P_RUIN_PILLAR, P_FLOWER_BED, P_CRATE_ALT,
    F_PROTECT, GRID, TILE, BLD,
    idx, inBounds, getTile, setTile, setProp, fillRect, fillCircle,
    carveRoadLine, carvePath, addBuilding, placeHorizBridge, placeVertBridge,
    riverCenterX, coastLineY,
    tileGrid, propGrid, flagGrid, zoneGrid,
    buildings, doors, drops, exits, doorById, hash2,
  });
}

function enforceCanonicalDoorOrder() {
  const rank = new Map();
  for (let i = 0; i < CANONICAL_DOOR_ORDER.length; i++) {
    rank.set(CANONICAL_DOOR_ORDER[i], i);
  }
  const seen = new Set();
  const dedup = [];
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (!d || seen.has(d.id)) continue;
    seen.add(d.id);
    dedup.push({ d, origIdx: i });
  }
  dedup.sort((a, b) => {
    const ra = rank.has(a.d.id) ? rank.get(a.d.id) : CANONICAL_DOOR_ORDER.length + a.origIdx;
    const rb = rank.has(b.d.id) ? rank.get(b.d.id) : CANONICAL_DOOR_ORDER.length + b.origIdx;
    return ra - rb;
  });
  doors.length = 0;
  doorById.clear();
  for (let i = 0; i < dedup.length; i++) {
    const d = dedup[i].d;
    doors.push(d);
    doorById.set(d.id, d);
  }
}

function dominantRoadNeighbor(tx, ty) {
  let dirt = 0, stone = 0, boardwalk = 0;
  const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (let i = 0; i < 4; i++) {
    const t = getTile(tx + dirs[i][0], ty + dirs[i][1]);
    if (t === T_DIRT) dirt++;
    else if (t === T_STONE || t === T_STONE_TILE) stone++;
    else if (t === T_BOARDWALK || t === T_BRIDGE) boardwalk++;
  }
  if (stone >= dirt && stone >= boardwalk && stone > 0) return T_STONE;
  if (boardwalk > dirt && boardwalk > stone) return T_BOARDWALK;
  return T_DIRT;
}

function repairRoadGrassPinches() {
  // Clean stray grass/tall-grass pinches trapped inside wilderness/connector roads (never touches town modules!)
  for (let pass = 0; pass < 6; pass++) {
    const fixes = [];
    for (let ty = 1; ty < GRID - 1; ty++) {
      for (let tx = 1; tx < GRID - 1; tx++) {
        if (inModuleBounds(tx, ty)) continue;
        const k = idx(tx, ty);
        const t = tileGrid[k];
        if (t !== T_GRASS && t !== T_TALL_GRASS) continue;
        const p = propGrid[k];
        // Allow clearing unprotected wildflower/bush accidents trapped in road bends; never touch deliberate landmarks/benches/signs
        const wildDecor = p === P_NONE || (!(flagGrid[k] & F_PROTECT) && (p === P_FLOWER0 || p === P_FLOWER1 || p === P_BUSH));
        if (!wildDecor) continue;
        const n = isRoadTile(tileGrid[idx(tx, ty - 1)]);
        const s = isRoadTile(tileGrid[idx(tx, ty + 1)]);
        const w = isRoadTile(tileGrid[idx(tx - 1, ty)]);
        const e = isRoadTile(tileGrid[idx(tx + 1, ty)]);
        const cnt = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);
        const pinchedTall = t === T_TALL_GRASS && ((n && s) || (w && e) || cnt >= 3);
        const pinchedGrass = t === T_GRASS && cnt >= 3 && (p === P_NONE || cnt === 4 || !(flagGrid[k] & F_PROTECT));
        if (pinchedTall || pinchedGrass) {
          fixes.push([tx, ty, dominantRoadNeighbor(tx, ty)]);
        }
      }
    }
    if (fixes.length === 0) break;
    for (let i = 0; i < fixes.length; i++) {
      const [tx, ty, rt] = fixes[i];
      setTile(tx, ty, rt, true);
      propGrid[idx(tx, ty)] = P_NONE;
    }
  }
}

function clearPropAt(tx, ty) {
  if (!inBounds(tx, ty)) return;
  const k = idx(tx, ty);
  const p = propGrid[k];
  propGrid[k] = P_NONE;
  if (p === P_BENCH_L && inBounds(tx + 1, ty) && propGrid[idx(tx + 1, ty)] === P_BENCH_R) {
    propGrid[idx(tx + 1, ty)] = P_NONE;
  } else if (p === P_BENCH_R && inBounds(tx - 1, ty) && propGrid[idx(tx - 1, ty)] === P_BENCH_L) {
    propGrid[idx(tx - 1, ty)] = P_NONE;
  }
}

function sanitizeProps() {
  // 1. Keep every door and immediate doorstep completely clear of props (preserve paired bench symmetry)
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    const dtx = Math.floor(d.x / TILE);
    const dty = Math.floor(d.y / TILE);
    clearPropAt(dtx, dty);
    clearPropAt(dtx, dty + 1);
  }
  // 2. Remove flowers floating on water/solid tiles and repair or remove orphan half-benches
  for (let ty = 0; ty < GRID; ty++) {
    for (let tx = 0; tx < GRID; tx++) {
      const k = idx(tx, ty);
      const p = propGrid[k];
      if (p === P_NONE) continue;
      const t = tileGrid[k];
      if (t === T_BUILDING || (isWaterTile(t) && p !== P_NONE)) {
        clearPropAt(tx, ty);
        continue;
      }
      if ((p === P_FLOWER0 || p === P_FLOWER1 || p === P_FLOWER_BED) &&
          (t === T_ROCK || t === T_CLIFF || t === T_SMASH || isWaterTile(t))) {
        propGrid[k] = P_NONE;
        continue;
      }
      if (p === P_BENCH_L) {
        if (!inBounds(tx + 1, ty) || propGrid[idx(tx + 1, ty)] !== P_BENCH_R) {
          const rt = getTile(tx + 1, ty);
          if (inBounds(tx + 1, ty) && propGrid[idx(tx + 1, ty)] === P_NONE &&
              canWalkTileNoHM(rt) && !isWaterTile(rt) && !doorTileSet.has(idx(tx + 1, ty))) {
            propGrid[idx(tx + 1, ty)] = P_BENCH_R;
          } else {
            propGrid[k] = P_NONE;
          }
        }
      } else if (p === P_BENCH_R) {
        if (!inBounds(tx - 1, ty) || propGrid[idx(tx - 1, ty)] !== P_BENCH_L) {
          propGrid[k] = P_NONE;
        }
      }
    }
  }
}

function sanitizeAndValidateBalls() {
  const blocked = new Set();
  for (let i = 0; i < doors.length; i++) {
    const dtx = Math.floor(doors[i].x / TILE);
    const dty = Math.floor(doors[i].y / TILE);
    blocked.add(idx(dtx, dty));
    blocked.add(idx(dtx, dty + 1));
  }
  for (let i = 0; i < drops.length; i++) {
    blocked.add(idx(Math.floor(drops[i].x / TILE), Math.floor(drops[i].y / TILE)));
  }
  for (let i = 0; i < exits.length; i++) {
    blocked.add(idx(Math.floor(exits[i].x / TILE), Math.floor(exits[i].y / TILE)));
  }
  const used = new Set();
  const isSafeTile = (tx, ty) => {
    if (!inBounds(tx, ty)) return false;
    const k = idx(tx, ty);
    if (!canWalkTileNoHM(tileGrid[k])) return false;
    if (propGrid[k] !== P_NONE) return false;
    if (blocked.has(k) || used.has(k)) return false;
    return true;
  };
  const findNearestSafeInCompartment = (sx, sy) => {
    if (isSafeTile(sx, sy)) return [sx, sy];
    // Allow escaping an initially blocked solid (building/tree/rock), but NEVER cross HM barriers
    // (deep/cliff/smash) so HM-gated island/plateau/gorge balls stay inside their compartment.
    const isHmBarrier = (t) => t === T_DEEP || t === T_CLIFF || t === T_SMASH;
    const startKey = idx(sx, sy);
    const seen = new Set([startKey]);
    const queue = [[sx, sy, 0, canWalkTileNoHM(tileGrid[startKey])]];
    let head = 0;
    const maxR = 14;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < queue.length) {
      const [cx, cy, dist, escaped] = queue[head++];
      if (dist >= maxR) continue;
      for (let i = 0; i < 4; i++) {
        const nx = cx + dirs[i][0];
        const ny = cy + dirs[i][1];
        if (!inBounds(nx, ny)) continue;
        const nk = idx(nx, ny);
        if (seen.has(nk)) continue;
        const nt = tileGrid[nk];
        if (isHmBarrier(nt)) continue;
        const walkable = canWalkTileNoHM(nt);
        if (escaped && !walkable) continue;
        if (isSafeTile(nx, ny)) return [nx, ny];
        seen.add(nk);
        queue.push([nx, ny, dist + 1, escaped || walkable]);
      }
    }
    return null;
  };
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    const sx = clamp(Math.floor(b.x / TILE), 0, GRID - 1);
    const sy = clamp(Math.floor(b.y / TILE), 0, GRID - 1);
    const safe = findNearestSafeInCompartment(sx, sy);
    if (safe) {
      const [nx, ny] = safe;
      if (nx !== sx || ny !== sy) {
        b.x = nx * TILE + 16;
        b.y = ny * TILE + 16;
      }
      b.zone = ZONE_NAMES[zoneGrid[idx(nx, ny)]];
      used.add(idx(nx, ny));
    } else {
      used.add(idx(sx, sy));
    }
  }
}

// === R38 Exact Modular Build Pipeline ===
generateZonesAndWater();
generateRiverAndFeatures();
generateRoadsAndBridges();
generateTownAndSpawns();
generateOuterDoorsAndExits();
const r38Ctx = buildContext();
buildNorth(r38Ctx);
buildSouth(r38Ctx);
enforceCanonicalDoorOrder();
registerRegions();
generateEcologyAndProps();
buildRoutes(r38Ctx);
repairRoadGrassPinches();
sanitizeProps();
generateBalls();
sanitizeAndValidateBalls();

// --- Core spatial query functions (single source of truth for collision & foreground rendering) ---
function isParityTreeTile(tx, ty) {
  return (
    inBounds(tx, ty) &&
    tileGrid[idx(tx, ty)] === T_TREE &&
    (((tx + ((ty & 2) ? 1 : 0)) & 1) === 0 && (ty & 1) === 0)
  );
}

function getEffectiveProp(tx, ty) {
  if (!inBounds(tx, ty)) return P_NONE;
  const k = idx(tx, ty);
  const p = propGrid[k];
  // Multi-tile bench guard: orphan half-bench is neither drawn nor solid
  if (p === P_BENCH_L) {
    return (inBounds(tx + 1, ty) && propGrid[idx(tx + 1, ty)] === P_BENCH_R) ? P_BENCH_L : P_NONE;
  }
  if (p === P_BENCH_R) {
    return (inBounds(tx - 1, ty) && propGrid[idx(tx - 1, ty)] === P_BENCH_L) ? P_BENCH_R : P_NONE;
  }
  if (p === P_NONE && tileGrid[k] === T_TREE) {
    // Staggered canopy parity eliminates duplicate pine stripes while preventing invisible isolated walls
    if (isParityTreeTile(tx, ty)) {
      return hash2(tx, ty, 503) > 0.86 ? P_TREE_BERRY : P_TREE_NORM;
    }
    const coveredByNeighbor = (
      isParityTreeTile(tx, ty + 1) ||
      isParityTreeTile(tx - 1, ty) ||
      isParityTreeTile(tx + 1, ty)
    );
    if (!coveredByNeighbor) {
      return hash2(tx, ty, 503) > 0.86 ? P_TREE_BERRY : P_TREE_NORM;
    }
    if (hash2(tx, ty, 509) > 0.72) return P_BUSH;
  }
  return p;
}

function isBlockedByProp(tx, ty, lx, ly) {
  const k = idx(tx, ty);
  const rawP = propGrid[k];
  const t = tileGrid[k];
  // Outer map border forest stays fully solid so actors cannot slip out of bounds
  if (t === T_TREE && (tx < 2 || tx >= GRID - 2 || ty < 2)) return true;
  const p = getEffectiveProp(tx, ty);
  // Dense forest interior covered by neighbor canopy stays solid to prevent squeezing through forest walls
  if (t === T_TREE && rawP === P_NONE && p !== P_TREE_NORM && p !== P_TREE_BERRY) return true;
  switch (p) {
    case P_TREE_NORM:
    case P_TREE_BERRY:
      // Real pixel-anchored trunk only (canopy flanks & rear stay walkable and redraw in drawForeground)
      return lx >= 6 && lx < 26 && ly >= 12 && ly < 31;
    case P_BENCH_L:
      return lx >= 4 && lx <= 32 && ly >= 10 && ly < 30;
    case P_BENCH_R:
      return lx >= 0 && lx < 28 && ly >= 10 && ly < 30;
    case P_SIGN:
      return lx >= 6 && lx < 26 && ly >= 14 && ly < 31;
    case P_GYM_SIGN:
      return lx >= 4 && lx < 28 && ly >= 10 && ly < 30;
    case P_CRATE:
    case P_CRATE_ALT:
      return lx >= 4 && lx < 28 && ly >= 8 && ly < 30;
    case P_CRATE_BALL:
      return lx >= 4 && lx < 28 && ly >= 10 && ly < 31;
    case P_FENCE_L:
      return lx >= 2 && lx <= 32 && ly >= 6 && ly < 31;
    case P_FENCE_M:
      return lx >= 0 && lx <= 32 && ly >= 6 && ly < 31;
    case P_FENCE_R:
      return lx >= 14 && lx <= 32 && ly >= 6 && ly < 31;
    case P_FENCE_V:
      return lx >= 2 && lx < 18 && ly >= 0 && ly <= 32;
    case P_ROCK:
      return lx >= 2 && lx < 30 && ly >= 6 && ly < 31;
    case P_RUIN_PILLAR:
      return lx >= 4 && lx < 28 && ly >= 6 && ly < 31;
    case P_CAMPFIRE:
      return lx >= 6 && lx < 26 && ly >= 10 && ly < 30;
    case P_ALTAR_ICE:
    case P_ALTAR_THUNDER:
    case P_ALTAR_FIRE:
    case P_ALTAR_PSYCHIC:
      return true;
    default:
      // P_NONE, P_FLOWER0, P_FLOWER1, P_FLOWER_BED, P_BUSH stay walkable decor
      return false;
  }
}

function canWalk(x, y, team) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return false;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (!inBounds(tx, ty)) return false;
  const lx = x - tx * TILE;
  const ly = y - ty * TILE;
  const t = tileGrid[idx(tx, ty)];
  switch (t) {
    case T_GRASS:
    case T_TALL_GRASS:
    case T_DIRT:
    case T_STONE:
    case T_STONE_TILE:
    case T_SAND:
    case T_SHALLOW:
    case T_WATER_SHORE:
    case T_BRIDGE:
    case T_RUIN_FLOOR:
    case T_BOARDWALK:
    case T_FARMLAND:
    case T_GRAVEL:
    case T_WETLAND:
    case T_TREE:
      return !isBlockedByProp(tx, ty, lx, ly);
    case T_DEEP:
      return hasAbility(team, 'surf') && !isBlockedByProp(tx, ty, lx, ly);
    case T_CLIFF:
      return hasAbility(team, 'fly') && !isBlockedByProp(tx, ty, lx, ly);
    case T_SMASH:
      return hasAbility(team, 'smash') && !isBlockedByProp(tx, ty, lx, ly);
    default:
      return false;
  }
}

function isGrass(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (!inBounds(tx, ty)) return false;
  return tileGrid[idx(tx, ty)] === T_TALL_GRASS;
}

function getZone(x, y) {
  const tx = clamp(Math.floor((Number.isFinite(x) ? x : 0) / TILE), 0, GRID - 1);
  const ty = clamp(Math.floor((Number.isFinite(y) ? y : 0) / TILE), 0, GRID - 1);
  return ZONE_NAMES[zoneGrid[idx(tx, ty)]];
}

// --- FRLG sprite sheets & LRU chunk cache ---
const SHEET_URLS = Object.freeze({
  buildings: new URL('./frlg/hideout_buildings.png', import.meta.url).href,
  overworld: new URL('./frlg/overworld.png', import.meta.url).href,
  extras: new URL('./frlg/poke_extras.png', import.meta.url).href,
  ...facadeURLs,
});

const sheets = {};
const chunkCache = new Map();
let mapThumbCanvas = null;
let loadStarted = false;

function ensureSheets() {
  if (loadStarted || typeof Image === 'undefined') return;
  loadStarted = true;
  for (const [key, url] of Object.entries(SHEET_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { chunkCache.clear(); };
    img.onerror = () => { sheets[key] = null; };
    sheets[key] = img;
    img.src = url;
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
  ) return null;
  return { buildings: b, overworld: o, extras: e };
}

function blit(ctx, img, rect, dx, dy, dw, dh) {
  ctx.drawImage(img, rect[0], rect[1], rect[2], rect[3], dx | 0, dy | 0, dw | 0, dh | 0);
}

function drawGrassTile(ctx, ow, tx, ty, dx, dy) {
  const r = hash2(tx, ty, 11);
  let rect = OW.GRASS_3;
  if (r > 0.90) rect = OW.GRASS_1;
  else if (r > 0.80) rect = OW.GRASS_0;
  else if (r > 0.72) rect = OW.GRASS_4;
  else if (r > 0.65) rect = OW.GRASS_2;
  blit(ctx, ow, rect, dx, dy, TILE, TILE);
}

function drawWaterEdge(ctx, ow, tx, ty, dx, dy) {
  const n = isWaterTile(getTile(tx, ty - 1));
  const s = isWaterTile(getTile(tx, ty + 1));
  const w = isWaterTile(getTile(tx - 1, ty));
  const e = isWaterTile(getTile(tx + 1, ty));
  let rect = OW.SHALLOW_0;
  if (!n && !w) rect = OW.WATER_TL;
  else if (!n && !e) rect = OW.WATER_TR;
  else if (!s && !w) rect = OW.WATER_BL;
  else if (!s && !e) rect = OW.WATER_BR;
  else if (!n) rect = OW.WATER_T;
  else if (!s) rect = OW.WATER_B;
  else if (!w) rect = OW.WATER_L;
  else if (!e) rect = OW.WATER_R;
  else rect = OW.WATER_C;
  blit(ctx, ow, rect, dx, dy, TILE, TILE);
}

function drawBridgeTile(ctx, ow, ex, tx, ty, dx, dy) {
  const flags = flagGrid[idx(tx, ty)];
  if (flags & F_VERT_BRIDGE) {
    blit(ctx, ex, EX.WOOD_PLANK, dx, dy, TILE, TILE);
    if (getTile(tx - 1, ty) !== T_BRIDGE) blit(ctx, ow, OW.FENCE_V, dx - 6, dy, TILE, TILE);
    if (getTile(tx + 1, ty) !== T_BRIDGE) blit(ctx, ow, OW.FENCE_V, dx + 20, dy, TILE, TILE);
    return;
  }
  const nIsB = getTile(tx, ty - 1) === T_BRIDGE;
  const sIsB = getTile(tx, ty + 1) === T_BRIDGE;
  const alt = (tx & 1) === 1;
  if (!nIsB) blit(ctx, ow, alt ? OW.BRIDGE_N1 : OW.BRIDGE_N0, dx, dy, TILE, TILE);
  else if (!sIsB) blit(ctx, ow, alt ? OW.BRIDGE_S1 : OW.BRIDGE_S0, dx, dy, TILE, TILE);
  else blit(ctx, ex, EX.WOOD_PLANK, dx, dy, TILE, TILE);
}

// Pure non-recursive 32x32 base tile painter (used by drawBaseTile AND terrain37 blendTerrain!)
function paintCleanTile(ctx, img, t, tx, ty, dx, dy) {
  const { overworld: ow, extras: ex } = img;
  switch (t) {
    case T_GRASS:
    case T_TREE:
    case T_BUILDING:
      drawGrassTile(ctx, ow, tx, ty, dx, dy);
      break;
    case T_TALL_GRASS:
      blit(ctx, ex, ((tx + ty) & 1) ? EX.TALL_GRASS_1 : EX.TALL_GRASS_0, dx, dy, TILE, TILE);
      break;
    case T_DIRT:
      blit(ctx, ow, ((tx + ty) & 1) ? OW.DIRT_1 : OW.DIRT_0, dx, dy, TILE, TILE);
      break;
    case T_STONE:
      blit(ctx, ow, OW.STONE_FLOOR, dx, dy, TILE, TILE);
      break;
    case T_STONE_TILE:
      blit(ctx, ow, OW.STONE_TILE, dx, dy, TILE, TILE);
      break;
    case T_RUIN_FLOOR:
      blit(ctx, ex, EX.STONE_PLAIN, dx, dy, TILE, TILE);
      break;
    case T_FARMLAND:
      blit(ctx, ow, ((tx + ty) & 1) ? OW.DIRT_1 : OW.DIRT_0, dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(138, 102, 46, 0.34)';
      ctx.fillRect(dx, dy + 4, TILE, 3);
      ctx.fillRect(dx, dy + 14, TILE, 3);
      ctx.fillRect(dx, dy + 24, TILE, 3);
      ctx.fillStyle = 'rgba(232, 200, 118, 0.25)';
      ctx.fillRect(dx, dy + 7, TILE, 2);
      ctx.fillRect(dx, dy + 17, TILE, 2);
      if (((tx + ty) % 3) === 0 && hash2(tx, ty, 811) > 0.32) {
        ctx.fillStyle = '#4e9b4a';
        ctx.fillRect(dx + 6, dy + 9, 4, 4);
        ctx.fillRect(dx + 19, dy + 19, 4, 4);
        ctx.fillStyle = '#84d060';
        ctx.fillRect(dx + 7, dy + 8, 2, 2);
        ctx.fillRect(dx + 20, dy + 18, 2, 2);
      }
      break;
    case T_GRAVEL:
      blit(ctx, ex, EX.STONE_PLAIN, dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(128, 116, 102, 0.32)';
      ctx.fillRect(dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(92, 82, 72, 0.34)';
      if (hash2(tx, ty, 821) > 0.42) ctx.fillRect(dx + ((tx * 9) & 15) + 2, dy + ((ty * 7) & 15) + 2, 4, 3);
      if (hash2(tx, ty, 823) > 0.56) ctx.fillRect(dx + ((tx * 5 + 11) & 15) + 6, dy + ((ty * 11) & 15) + 6, 3, 2);
      ctx.fillStyle = 'rgba(218, 206, 186, 0.28)';
      if (hash2(tx, ty, 827) > 0.5) ctx.fillRect(dx + ((tx * 13) & 15) + 3, dy + ((ty * 5) & 15) + 3, 3, 2);
      break;
    case T_WETLAND:
      drawGrassTile(ctx, ow, tx, ty, dx, dy);
      ctx.fillStyle = 'rgba(22, 82, 68, 0.34)';
      ctx.fillRect(dx, dy, TILE, TILE);
      if (hash2(tx, ty, 839) > 0.64) {
        ctx.fillStyle = 'rgba(92, 168, 198, 0.35)';
        ctx.fillRect(dx + ((tx * 7) & 15) + 3, dy + ((ty * 9) & 15) + 5, 8, 4);
      }
      break;
    case T_BOARDWALK:
      blit(ctx, ex, EX.WOOD_PLANK, dx, dy, TILE, TILE);
      if (getTile(tx, ty - 1) !== T_BOARDWALK && getTile(tx, ty - 1) !== T_BRIDGE) {
        ctx.fillStyle = 'rgba(72,48,26,0.38)';
        ctx.fillRect(dx, dy, TILE, 2);
      }
      if (getTile(tx, ty + 1) !== T_BOARDWALK && getTile(tx, ty + 1) !== T_BRIDGE) {
        ctx.fillStyle = 'rgba(72,48,26,0.45)';
        ctx.fillRect(dx, dy + TILE - 3, TILE, 3);
      }
      break;
    case T_SAND:
      blit(ctx, ow, ((tx + ty) & 1) ? OW.SAND_1 : OW.SAND_0, dx, dy, TILE, TILE);
      break;
    case T_SHALLOW:
      blit(ctx, ow, OW.SHALLOW_0, dx, dy, TILE, TILE);
      break;
    case T_WATER_SHORE:
      if (tx === 141 && ty === 46) {
        blit(ctx, ow, OW.STONE_TILE, dx, dy, TILE, TILE);
        ctx.fillStyle = '#5a6e82';
        ctx.fillRect(dx + 2, dy + 2, 28, 28);
        ctx.fillStyle = '#dce6ec';
        ctx.fillRect(dx + 4, dy + 4, 24, 24);
        ctx.fillStyle = '#4f9bd8';
        ctx.fillRect(dx + 6, dy + 6, 20, 20);
        ctx.fillStyle = '#8ad4ff';
        ctx.fillRect(dx + 8, dy + 8, 16, 10);
        ctx.fillStyle = '#c8f0ff';
        ctx.fillRect(dx + 12, dy + 11, 8, 4);
        ctx.fillStyle = '#73889c';
        ctx.fillRect(dx + 13, dy + 12, 6, 8);
        ctx.fillStyle = '#eef8ff';
        ctx.fillRect(dx + 14, dy + 9, 4, 4);
      } else {
        drawWaterEdge(ctx, ow, tx, ty, dx, dy);
      }
      break;
    case T_DEEP:
      blit(ctx, ow, OW.SHALLOW_0, dx, dy, TILE, TILE);
      break;
    case T_BRIDGE:
      blit(ctx, ow, OW.SHALLOW_0, dx, dy, TILE, TILE);
      drawBridgeTile(ctx, ow, ex, tx, ty, dx, dy);
      break;
    default:
      drawGrassTile(ctx, ow, tx, ty, dx, dy);
  }
}

function drawBaseTile(ctx, img, tx, ty, dx, dy) {
  const { overworld: ow, extras: ex } = img;
  const k = idx(tx, ty);
  const t = tileGrid[k];
  if (t !== T_CLIFF && t !== T_SMASH && t !== T_ROCK) {
    paintCleanTile(ctx, img, t, tx, ty, dx, dy);
    return;
  }
  switch (t) {
    case T_CLIFF: {
      // Stepped natural highland bluff (eliminates repetitive round boulder wall look!)
      const nOpen = getTile(tx, ty - 1) !== T_CLIFF;
      const sOpen = getTile(tx, ty + 1) !== T_CLIFF;
      const wOpen = getTile(tx - 1, ty) !== T_CLIFF;
      const eOpen = getTile(tx + 1, ty) !== T_CLIFF;
      blit(ctx, ex, EX.STONE_PLAIN, dx, dy, TILE, TILE);
      ctx.fillStyle = '#6f5546';
      ctx.fillRect(dx, dy, TILE, TILE);
      // Natural stratified rock terrace bands
      ctx.fillStyle = '#5c4337';
      ctx.fillRect(dx, dy + 10, TILE, 5);
      ctx.fillRect(dx, dy + 22, TILE, 6);
      ctx.fillStyle = '#886a56';
      ctx.fillRect(dx, dy + 4, TILE, 3);
      ctx.fillRect(dx + ((tx * 7) & 7), dy + 16, 14, 3);
      // Grassy lip along upper/inner rim, crisp drop-shadow along lower outer face
      if (nOpen) {
        ctx.fillStyle = '#5ca87a';
        ctx.fillRect(dx, dy, TILE, 5);
        ctx.fillStyle = '#92d8a8';
        ctx.fillRect(dx, dy, TILE, 2);
      }
      if (sOpen) {
        ctx.fillStyle = '#38251e';
        ctx.fillRect(dx, dy + TILE - 6, TILE, 6);
        ctx.fillStyle = 'rgba(20, 14, 12, 0.35)';
        ctx.fillRect(dx, dy + TILE - 2, TILE, 2);
      }
      if (wOpen) {
        ctx.fillStyle = 'rgba(220, 198, 168, 0.28)';
        ctx.fillRect(dx, dy, 3, TILE);
      }
      if (eOpen) {
        ctx.fillStyle = 'rgba(40, 26, 20, 0.42)';
        ctx.fillRect(dx + TILE - 4, dy, 4, TILE);
      }
      if (hash2(tx, ty, 613) > 0.78) {
        blit(ctx, ex, EX.BOULDER, dx + 6, dy + 6, 20, 20);
      }
      break;
    }
    case T_SMASH:
      // High-contrast unmistakable breakable boulder (warm sandy pad + jagged dark/amber fissures!)
      blit(ctx, ow, OW.DIRT_1, dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(245, 196, 98, 0.36)';
      ctx.fillRect(dx + 2, dy + 2, 28, 28);
      blit(ctx, ow, OW.ROCK, dx + 2, dy + 2, 28, 28);
      ctx.fillStyle = 'rgba(255, 186, 66, 0.26)';
      ctx.fillRect(dx + 4, dy + 4, 24, 22);
      // Bold jagged rock-smash fissure + bright amber glint
      ctx.fillStyle = '#24140e';
      ctx.fillRect(dx + 15, dy + 5, 3, 7);
      ctx.fillRect(dx + 12, dy + 11, 5, 3);
      ctx.fillRect(dx + 14, dy + 14, 3, 7);
      ctx.fillRect(dx + 18, dy + 15, 4, 2);
      ctx.fillStyle = '#ffd260';
      ctx.fillRect(dx + 14, dy + 6, 1, 5);
      ctx.fillRect(dx + 17, dy + 12, 2, 2);
      ctx.fillRect(dx + 13, dy + 15, 1, 6);
      // Scattered pebbles at base
      ctx.fillStyle = '#8b684d';
      ctx.fillRect(dx + 4, dy + 26, 4, 3);
      ctx.fillRect(dx + 23, dy + 25, 5, 3);
      ctx.fillStyle = '#c89b62';
      ctx.fillRect(dx + 5, dy + 26, 2, 1);
      break;
    case T_ROCK:
      blit(ctx, ex, EX.STONE_PLAIN, dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(34, 40, 56, 0.32)';
      ctx.fillRect(dx, dy, TILE, TILE);
      blit(ctx, ow, OW.ROCK, dx, dy, TILE, TILE);
      ctx.fillStyle = 'rgba(28, 34, 52, 0.24)';
      ctx.fillRect(dx, dy, TILE, TILE);
      break;
    default:
      drawGrassTile(ctx, ow, tx, ty, dx, dy);
  }
}

function drawCaveArch(ctx, ow, ex, ox, oy) {
  // Rock cliff backing around a dark arched cavern portal (pure FRLG rocks + shaded opening)
  blit(ctx, ow, OW.ROCK, ox - 36, oy - 36, 40, 40);
  blit(ctx, ow, OW.ROCK, ox + 28, oy - 36, 40, 40);
  blit(ctx, ex, EX.STONE_PLAIN, ox - 16, oy - 48, 64, 48);
  ctx.fillStyle = '#1b2030';
  ctx.fillRect(ox - 10, oy - 28, 52, 34);
  ctx.fillRect(ox - 4, oy - 36, 40, 10);
  ctx.fillStyle = '#0d1018';
  ctx.fillRect(ox - 4, oy - 22, 40, 28);
  // Subtle warm threshold step & cavern lintel highlight
  blit(ctx, ow, OW.STONE_TILE, ox, oy + 4, 32, 24);
  ctx.fillStyle = 'rgba(255,214,130,0.22)';
  ctx.fillRect(ox - 4, oy - 24, 40, 3);
}

function drawPlanterFlower(ctx, ow, img, rect, ox, oy, tile) {
  if (tile !== T_GRASS && tile !== T_TALL_GRASS && tile !== T_TREE) {
    // Transparent FRLG shrub replaces baked-#73cda4 flower stickers on stone/sand/gravel/dirt
    blit(ctx, ow, OW.BUSH, ox, oy, TILE, TILE);
    return;
  }
  blit(ctx, img, rect, ox, oy, TILE, TILE);
}

function drawPropSprite(ctx, img, p, ox, oy, baseTile = T_GRASS) {
  const { overworld: ow, extras: ex } = img;
  switch (p) {
    case P_FLOWER0: drawPlanterFlower(ctx, ow, ow, OW.FLOWER_0, ox, oy, baseTile); break;
    case P_FLOWER1: drawPlanterFlower(ctx, ow, ow, OW.FLOWER_1, ox, oy, baseTile); break;
    case P_BUSH: blit(ctx, ow, OW.BUSH, ox, oy, TILE, TILE); break;
    case P_ROCK: blit(ctx, ow, OW.ROCK, ox, oy, TILE, TILE); break;
    case P_CRATE: blit(ctx, ow, OW.CRATE, ox, oy, TILE, TILE); break;
    case P_CRATE_BALL: blit(ctx, ex, EX.SUPPLY_CRATE, ox, oy, TILE, TILE); break;
    case P_SIGN: blit(ctx, ow, OW.SIGN, ox, oy, TILE, TILE); break;
    case P_BENCH_L: blit(ctx, ow, OW.BENCH_L, ox, oy, TILE, TILE); break;
    case P_BENCH_R: blit(ctx, ow, OW.BENCH_R, ox, oy, TILE, TILE); break;
    case P_FENCE_L: blit(ctx, ow, OW.FENCE_L, ox, oy, TILE, TILE); break;
    case P_FENCE_M: blit(ctx, ow, OW.FENCE_M, ox, oy, TILE, TILE); break;
    case P_FENCE_R: blit(ctx, ow, OW.FENCE_R, ox, oy, TILE, TILE); break;
    case P_FENCE_V: blit(ctx, ow, OW.FENCE_V, ox, oy, TILE, TILE); break;
    case P_FLOWER_BED: drawPlanterFlower(ctx, ow, ex, EX.FLOWER_BED, ox, oy, baseTile); break;
    case P_CRATE_ALT: blit(ctx, ow, OW.CRATE_ALT, ox, oy, TILE, TILE); break;
    case P_CAMPFIRE: blit(ctx, ex, EX.CAMPFIRE, ox, oy, TILE, TILE); break;
    case P_GYM_SIGN:
      blit(ctx, ow, OW.GYM_SIGN_T, ox, oy - 32, TILE, TILE);
      blit(ctx, ow, OW.GYM_SIGN_B, ox, oy, TILE, TILE);
      break;
    case P_RUIN_PILLAR:
      blit(ctx, ex, EX.STONE_PLAIN, ox + 4, oy - 16, 24, 48);
      blit(ctx, ow, OW.ROCK, ox + 2, oy + 4, 28, 28);
      break;
    case P_TREE_NORM:
      blit(ctx, ex, EX.TREE_NORMAL, ox - 16, oy - 32, TREE_DRAW, TREE_DRAW);
      break;
    case P_TREE_BERRY:
      blit(ctx, ex, EX.TREE_BERRY, ox - 16, oy - 32, TREE_DRAW, TREE_DRAW);
      break;
    case P_ALTAR_ICE:
    case P_ALTAR_THUNDER:
    case P_ALTAR_FIRE:
    case P_ALTAR_PSYCHIC: {
      const i = p - P_ALTAR_ICE;
      blit(ctx, ex, EX.ALTARS[i], ox - 16, oy - 16, 64, 64);
      blit(ctx, ex, EX.BEACONS[i], ox, oy - 48, 32, 64);
      break;
    }
    default: break;
  }
}

function buildChunk(cx, cy, img) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = CHUNK_PX;
  c.height = CHUNK_PX;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  const tx0 = cx * CHUNK_TILES;
  const ty0 = cy * CHUNK_TILES;
  const wx0 = tx0 * TILE;
  const wy0 = ty0 * TILE;
  const wx1 = wx0 + CHUNK_PX;
  const wy1 = wy0 + CHUNK_PX;

  // 1. Base terrain tiles + PE-037 terrain37 8-neighbor blending (excludes buildings & doors) + gentle zone wash
  for (let ly = 0; ly < CHUNK_TILES; ly++) {
    const ty = ty0 + ly;
    if (ty >= GRID) break;
    for (let lx = 0; lx < CHUNK_TILES; lx++) {
      const tx = tx0 + lx;
      if (tx >= GRID) break;
      const dx = lx * TILE;
      const dy = ly * TILE;
      const k = idx(tx, ty);
      const t = tileGrid[k];
      drawBaseTile(ctx, img, tx, ty, dx, dy);
      if (t !== T_BUILDING && !doorTileSet.has(k) && typeof blendTerrain === 'function') {
        blendTerrain(ctx, tx, ty, dx, dy, getTile, (srcT) => {
          if (srcT === T_BUILDING) return;
          paintCleanTile(ctx, img, srcT, tx, ty, dx, dy);
        });
      }
      const wash = ZONE_WASH[zoneGrid[k]];
      if (wash && t !== T_DEEP && t !== T_SHALLOW && t !== T_WATER_SHORE && t !== T_BRIDGE) {
        ctx.fillStyle = wash;
        ctx.fillRect(dx, dy, TILE, TILE);
      }
    }
  }
  // 2. Ground flowers / flat props & circular-clipped extraction pads (NO pale-white square corners!)
  for (let i = 0; i < exits.length; i++) {
    const exObj = exits[i];
    if (exObj.x + 48 < wx0 || exObj.x - 48 > wx1 || exObj.y + 48 < wy0 || exObj.y - 48 > wy1) continue;
    const cxp = exObj.x - wx0;
    const cyp = exObj.y - wy0;
    ctx.save();
    if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.clip === 'function') {
      ctx.beginPath();
      ctx.arc(cxp, cyp, 25, 0, Math.PI * 2);
      ctx.clip();
    }
    blit(ctx, img.extras, EX.EXTR_PAD, cxp - 32, cyp - 32, 64, 64);
    ctx.restore();
    if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
      ctx.strokeStyle = exObj.need === 'fly' ? '#d9a432' : exObj.need === 'surf' ? '#2c7ec8' : exObj.need === 'smash' ? '#c96f32' : '#3a5c88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cxp, cyp, 25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // 3. Y-sorted tall actors (trees, border pines, props, buildings, landmarks) touching chunk
  const actors = [];
  for (let ty = Math.max(0, ty0 - 2); ty < Math.min(GRID, ty0 + CHUNK_TILES + 2); ty++) {
    for (let tx = Math.max(0, tx0 - 2); tx < Math.min(GRID, tx0 + CHUNK_TILES + 2); tx++) {
      const k = idx(tx, ty);
      const p = getEffectiveProp(tx, ty);
      if (p === P_NONE) continue;
      const baseT = tileGrid[k];
      if (p === P_FLOWER0 || p === P_FLOWER1 || p === P_FLOWER_BED) {
        if (tx >= tx0 && tx < tx0 + CHUNK_TILES && ty >= ty0 && ty < ty0 + CHUNK_TILES) {
          drawPropSprite(ctx, img, p, tx * TILE - wx0, ty * TILE - wy0, baseT);
        }
        continue;
      }
      const ox = tx * TILE - wx0;
      const oy = ty * TILE - wy0;
      actors.push({ bottomY: ty * TILE + TILE, draw: () => drawPropSprite(ctx, img, p, ox, oy, baseT) });
    }
  }
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const half = BUILDING_DRAW / 2;
    if (
      b.bx + half + 32 < wx0 || b.bx - half - 32 > wx1 ||
      b.by + 32 < wy0 || b.by - BUILDING_DRAW - 32 > wy1
    ) continue;
    actors.push({
      bottomY: b.by,
      draw: () => {
        if (drawFacade(ctx, b, sheets, wx0, wy0)) return;
        blit(ctx, img.buildings, b.style.rect, b.bx - half - wx0, b.by - BUILDING_DRAW - wy0, BUILDING_DRAW, BUILDING_DRAW);
      },
    });
  }
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    if (lm.bx + 80 < wx0 || lm.bx - 80 > wx1 || lm.by + 32 < wy0 || lm.by - 140 > wy1) continue;
    if (lm.kind === 'cave') {
      actors.push({
        bottomY: lm.by + 12,
        draw: () => drawCaveArch(ctx, img.overworld, img.extras, lm.tx * TILE - wx0, lm.ty * TILE - wy0),
      });
    } else {
      actors.push({
        bottomY: lm.by,
        draw: () => blit(ctx, img.buildings, BLD.TOWER.rect, lm.bx - 64 - wx0, lm.by - 128 - wy0, 128, 128),
      });
    }
  }
  actors.sort((a, b) => a.bottomY - b.bottomY);
  for (let i = 0; i < actors.length; i++) actors[i].draw();
  return c;
}

function getChunk(cx, cy, img) {
  const key = cy * CHUNK_COLS + cx;
  const hit = chunkCache.get(key);
  if (hit) {
    chunkCache.delete(key);
    chunkCache.set(key, hit);
    return hit;
  }
  const built = buildChunk(cx, cy, img);
  if (built) {
    chunkCache.set(key, built);
    if (chunkCache.size > MAX_CACHED_CHUNKS) {
      const oldest = chunkCache.keys().next().value;
      chunkCache.delete(oldest);
    }
  }
  return built;
}

function drawGlow(ctx, x, y, r, inner, outer) {
  if (typeof ctx.createRadialGradient !== 'function') return;
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function isShoreLand(t) {
  return t !== T_DEEP && t !== T_SHALLOW && t !== T_WATER_SHORE && t !== T_BRIDGE && t !== T_BOARDWALK;
}

function drawDynamicLayer(ctx, ow, vx, vy, vw, vh, time, nightAmt) {
  const tx0 = clamp(Math.floor(vx / TILE), 0, GRID - 1);
  const tx1 = clamp(Math.floor((vx + vw) / TILE), 0, GRID - 1);
  const ty0 = clamp(Math.floor(vy / TILE), 0, GRID - 1);
  const ty1 = clamp(Math.floor((vy + vh) / TILE), 0, GRID - 1);

  // Animated FRLG ocean/river waves locked to 32px grid & unified phase (zero seams or checkerboard!)
  const frame = ((Math.floor(time * 2.5) % 4) + 4) % 4;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileGrid[idx(tx, ty)] !== T_DEEP) continue;
      blit(ctx, ow, OW.DEEP[frame], tx * TILE, ty * TILE, TILE, TILE);
    }
  }

  // Crisp FRLG bank-lip + gentle surf-foam coastlines around islands & coasts (tileGrid stays T_DEEP for strict surf gating!)
  const waveOff = (frame === 1 || frame === 2) ? 1 : 0;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileGrid[idx(tx, ty)] !== T_DEEP) continue;
      const nt = ty > 0 ? tileGrid[idx(tx, ty - 1)] : T_DEEP;
      const st = ty < GRID - 1 ? tileGrid[idx(tx, ty + 1)] : T_DEEP;
      const wt = tx > 0 ? tileGrid[idx(tx - 1, ty)] : T_DEEP;
      const et = tx < GRID - 1 ? tileGrid[idx(tx + 1, ty)] : T_DEEP;
      const ln = isShoreLand(nt);
      const ls = isShoreLand(st);
      const lw = isShoreLand(wt);
      const le = isShoreLand(et);
      const dx = tx * TILE;
      const dy = ty * TILE;
      if (ln || ls || lw || le) {
        // Shallow aqua shelf
        ctx.fillStyle = '#56a2de';
        if (ln) ctx.fillRect(dx, dy, TILE, 6);
        if (ls) ctx.fillRect(dx, dy + TILE - 6, TILE, 6);
        if (lw) ctx.fillRect(dx, dy, 6, TILE);
        if (le) ctx.fillRect(dx + TILE - 6, dy, 6, TILE);
        // Gentle surf-foam crests synchronized with wave phase
        ctx.fillStyle = '#9fdcff';
        if (ln) ctx.fillRect(dx, dy + 6 + waveOff, TILE, 2);
        if (ls) ctx.fillRect(dx, dy + TILE - 8 - waveOff, TILE, 2);
        if (lw) ctx.fillRect(dx + 6 + waveOff, dy, 2, TILE);
        if (le) ctx.fillRect(dx + TILE - 8 - waveOff, dy, 2, TILE);
        ctx.fillStyle = '#eaf7ff';
        if (ln) ctx.fillRect(dx, dy + 4 + waveOff, TILE, 2);
        if (ls) ctx.fillRect(dx, dy + TILE - 6 - waveOff, TILE, 2);
        if (lw) ctx.fillRect(dx + 4 + waveOff, dy, 2, TILE);
        if (le) ctx.fillRect(dx + TILE - 6 - waveOff, dy, 2, TILE);
        // Crisp FRLG bank contact edge (warm tan for sand beaches, slate-earth for rock/grass banks)
        if (ln) {
          ctx.fillStyle = (nt === T_SAND || nt === T_GRAVEL) ? '#9e8048' : '#5a3941';
          ctx.fillRect(dx, dy, TILE, 3);
        }
        if (ls) {
          ctx.fillStyle = (st === T_SAND || st === T_GRAVEL) ? '#9e8048' : '#5a3941';
          ctx.fillRect(dx, dy + TILE - 3, TILE, 3);
        }
        if (lw) {
          ctx.fillStyle = (wt === T_SAND || wt === T_GRAVEL) ? '#9e8048' : '#5a3941';
          ctx.fillRect(dx, dy, 3, TILE);
        }
        if (le) {
          ctx.fillStyle = (et === T_SAND || et === T_GRAVEL) ? '#9e8048' : '#5a3941';
          ctx.fillRect(dx + TILE - 3, dy, 3, TILE);
        }
        // Soften outer corner joins where two land edges meet inside a concave cove
        if (ln && lw) { ctx.fillStyle = ((nt === T_SAND || nt === T_GRAVEL) && (wt === T_SAND || wt === T_GRAVEL)) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx, dy, 4, 4); }
        if (ln && le) { ctx.fillStyle = ((nt === T_SAND || nt === T_GRAVEL) && (et === T_SAND || et === T_GRAVEL)) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx + TILE - 4, dy, 4, 4); }
        if (ls && lw) { ctx.fillStyle = ((st === T_SAND || st === T_GRAVEL) && (wt === T_SAND || wt === T_GRAVEL)) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx, dy + TILE - 4, 4, 4); }
        if (ls && le) { ctx.fillStyle = ((st === T_SAND || st === T_GRAVEL) && (et === T_SAND || et === T_GRAVEL)) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx + TILE - 4, dy + TILE - 4, 4, 4); }
      }
      // Subtle pixel-hard diagonal fillets rounding island corners
      const nwt = (tx > 0 && ty > 0) ? tileGrid[idx(tx - 1, ty - 1)] : T_DEEP;
      const net = (tx < GRID - 1 && ty > 0) ? tileGrid[idx(tx + 1, ty - 1)] : T_DEEP;
      const swt = (tx > 0 && ty < GRID - 1) ? tileGrid[idx(tx - 1, ty + 1)] : T_DEEP;
      const set = (tx < GRID - 1 && ty < GRID - 1) ? tileGrid[idx(tx + 1, ty + 1)] : T_DEEP;
      if (!ln && !lw && isShoreLand(nwt)) {
        ctx.fillStyle = '#eaf7ff'; ctx.fillRect(dx, dy, 6, 4); ctx.fillRect(dx, dy + 4, 4, 2);
        ctx.fillStyle = (nwt === T_SAND || nwt === T_GRAVEL) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx, dy, 3, 3);
      }
      if (!ln && !le && isShoreLand(net)) {
        ctx.fillStyle = '#eaf7ff'; ctx.fillRect(dx + TILE - 6, dy, 6, 4); ctx.fillRect(dx + TILE - 4, dy + 4, 4, 2);
        ctx.fillStyle = (net === T_SAND || net === T_GRAVEL) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx + TILE - 3, dy, 3, 3);
      }
      if (!ls && !lw && isShoreLand(swt)) {
        ctx.fillStyle = '#eaf7ff'; ctx.fillRect(dx, dy + TILE - 4, 6, 4); ctx.fillRect(dx, dy + TILE - 6, 4, 2);
        ctx.fillStyle = (swt === T_SAND || swt === T_GRAVEL) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx, dy + TILE - 3, 3, 3);
      }
      if (!ls && !le && isShoreLand(set)) {
        ctx.fillStyle = '#eaf7ff'; ctx.fillRect(dx + TILE - 6, dy + TILE - 4, 6, 4); ctx.fillRect(dx + TILE - 4, dy + TILE - 6, 4, 2);
        ctx.fillStyle = (set === T_SAND || set === T_GRAVEL) ? '#9e8048' : '#5a3941'; ctx.fillRect(dx + TILE - 3, dy + TILE - 3, 3, 3);
      }
    }
  }

  if (nightAmt > 0.01) {
    ctx.fillStyle = `rgba(12,22,54,${(0.44 * nightAmt).toFixed(3)})`;
    ctx.fillRect(vx, vy, vw, vh);
  }

  ctx.save();
  if ('globalCompositeOperation' in ctx) ctx.globalCompositeOperation = 'lighter';
  // Pulsing exit pad beacons (always visible inside viewport)
  const pulse = 0.14 + 0.08 * Math.sin(time * 3.0) + nightAmt * 0.22;
  for (let i = 0; i < exits.length; i++) {
    const exObj = exits[i];
    if (exObj.x + 96 < vx || exObj.x - 96 > vx + vw || exObj.y + 96 < vy || exObj.y - 96 > vy + vh) continue;
    const rgb = exObj.need === 'fly' ? '255,224,110' : exObj.need === 'surf' ? '96,210,255' : exObj.need === 'smash' ? '255,156,92' : '130,235,255';
    drawGlow(ctx, exObj.x, exObj.y, 72, `rgba(${rgb},${pulse.toFixed(3)})`, `rgba(${rgb},0)`);
  }
  // Night warm doorway lamps for visible buildings & cave entrances
  if (nightAmt > 0.01) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.x + 70 < vx || d.x - 70 > vx + vw || d.y + 70 < vy || d.y - 70 > vy + vh) continue;
      const glowRgb = d.kind === 'cave' ? '180,210,255' : '255,220,135';
      drawGlow(ctx, d.x, d.y - 24, 58, `rgba(${glowRgb},${(0.36 * nightAmt).toFixed(3)})`, 'rgba(255,180,80,0)');
    }
  }
  ctx.restore();
}

function drawFallbackView(ctx, vx, vy, vw, vh) {
  const tx0 = clamp(Math.floor(vx / TILE), 0, GRID - 1);
  const tx1 = clamp(Math.floor((vx + vw) / TILE), 0, GRID - 1);
  const ty0 = clamp(Math.floor(vy / TILE), 0, GRID - 1);
  const ty1 = clamp(Math.floor((vy + vh) / TILE), 0, GRID - 1);
  ctx.fillStyle = BASE_GRASS_HEX;
  ctx.fillRect(vx, vy, vw, vh);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const t = tileGrid[idx(tx, ty)];
      if (t === T_GRASS) continue;
      ctx.fillStyle = MAP_COLORS[t] || BASE_GRASS_HEX;
      ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    }
  }
}

function drawSurface(ctx, view, t = 0, night = false) {
  if (!ctx) return;
  const vx = Number.isFinite(view?.x) ? view.x : 0;
  const vy = Number.isFinite(view?.y) ? view.y : 0;
  const vw = Number.isFinite(view?.w) && view.w > 0 ? view.w : 960;
  const vh = Number.isFinite(view?.h) && view.h > 0 ? view.h : 540;
  const time = Number.isFinite(t) ? t : 0;
  const nightAmt = typeof night === 'number' ? clamp(night, 0, 1) : (night ? 1 : 0);

  ctx.save();
  if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
  const img = getReadySheets();
  if (!img) {
    drawFallbackView(ctx, vx, vy, vw, vh);
    if (nightAmt > 0.01) {
      ctx.fillStyle = `rgba(12,22,54,${(0.42 * nightAmt).toFixed(3)})`;
      ctx.fillRect(vx, vy, vw, vh);
    }
    ctx.restore();
    return;
  }

  const cx0 = clamp(Math.floor(vx / CHUNK_PX), 0, CHUNK_COLS - 1);
  const cx1 = clamp(Math.floor((vx + vw) / CHUNK_PX), 0, CHUNK_COLS - 1);
  const cy0 = clamp(Math.floor(vy / CHUNK_PX), 0, CHUNK_COLS - 1);
  const cy1 = clamp(Math.floor((vy + vh) / CHUNK_PX), 0, CHUNK_COLS - 1);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const ch = getChunk(cx, cy, img);
      if (ch) ctx.drawImage(ch, cx * CHUNK_PX, cy * CHUNK_PX);
    }
  }
  drawDynamicLayer(ctx, img.overworld, vx, vy, vw, vh, time, nightAmt);
  ctx.restore();
}

function drawClippedActorPass(ctx, sx, sy, sw, sh, drawFn) {
  if (sw <= 0 || sh <= 0) return;
  ctx.save();
  if (typeof ctx.beginPath === 'function' && typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();
  }
  drawFn();
  ctx.restore();
}

/**
 * PE-042 / PE-044 localized foreground occlusion layer.
 * Expects an untransformed screen ctx, the same integer camera (vx, vy, vw, vh),
 * and actors=[{x,y}] world-pixel foot positions. Clips tightly below nameplates/HUD.
 */
function drawForeground(ctx, vx, vy, vw, vh, actors) {
  if (!ctx || !Array.isArray(actors) || actors.length === 0) return;
  const img = getReadySheets();
  if (!img) return;
  const camX = Number.isFinite(vx) ? Math.round(vx) : 0;
  const camY = Number.isFinite(vy) ? Math.round(vy) : 0;
  const viewW = Number.isFinite(vw) && vw > 0 ? vw : 960;
  const viewH = Number.isFinite(vh) && vh > 0 ? vh : 540;
  const half = BUILDING_DRAW / 2;

  ctx.save();
  if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
    const ax = Math.round(a.x);
    const ay = Math.round(a.y);
    if (ax + 48 < camX || ax - 48 > camX + viewW || ay + 24 < camY || ay - 64 > camY + viewH) continue;

    const atx = Math.floor(ax / TILE);
    const aty = Math.floor(ay / TILE);

    // 1. Tall grass lower-body blade masking (transparent grass overlay, strictly ankles/shins!)
    const gMinX = Math.max(0, Math.floor((ax - 14) / TILE));
    const gMaxX = Math.min(GRID - 1, Math.floor((ax + 14) / TILE));
    if (inBounds(atx, aty)) {
      const gy0 = Math.max(ay - 10, aty * TILE);
      const gy1 = Math.min(ay + 2, (aty + 1) * TILE);
      for (let gtx = gMinX; gtx <= gMaxX; gtx++) {
        if (tileGrid[idx(gtx, aty)] !== T_TALL_GRASS) continue;
        const gx0 = Math.max(ax - 14, gtx * TILE);
        const gx1 = Math.min(ax + 14, (gtx + 1) * TILE);
        const grassRect = ((gtx + aty) & 1) ? EX.TALL_GRASS_T1 : EX.TALL_GRASS_T0;
        drawClippedActorPass(ctx, gx0 - camX, gy0 - camY, gx1 - gx0, gy1 - gy0, () => {
          blit(ctx, img.extras, grassRect, gtx * TILE - camX, aty * TILE - camY, TILE, TILE);
        });
      }
    }

    // 2. Foreground tree canopies & tall props occluding actors standing behind their footline
    const bodyX0 = Math.max(0, ax - 20 - camX);
    const bodyX1 = Math.min(viewW, ax + 20 - camX);
    const bodyY0 = Math.max(0, ay - 34 - camY);
    const bodyY1 = Math.min(viewH, ay + 2 - camY);
    const bodyW = bodyX1 - bodyX0;
    const bodyH = bodyY1 - bodyY0;
    if (bodyW <= 0 || bodyH <= 0) continue;

    for (let tty = Math.max(0, aty); tty <= Math.min(GRID - 1, aty + 2); tty++) {
      for (let ttx = Math.max(0, atx - 1); ttx <= Math.min(GRID - 1, atx + 1); ttx++) {
        const p = getEffectiveProp(ttx, tty);
        if (p === P_NONE) continue;
        if (p === P_TREE_NORM || p === P_TREE_BERRY) {
          const left = ttx * TILE - 16;
          const top = tty * TILE - 32;
          const trunkFootY = tty * TILE + 14;
          if (ay >= trunkFootY || ay < top - 4) continue;
          if (ax + 18 < left || ax - 18 > left + TREE_DRAW) continue;
          const cx0 = Math.max(bodyX0, left - camX);
          const cx1 = Math.min(bodyX1, left + TREE_DRAW - camX);
          const cy0 = Math.max(bodyY0, top - camY);
          const cy1 = Math.min(bodyY1, tty * TILE + 18 - camY);
          drawClippedActorPass(ctx, cx0, cy0, cx1 - cx0, cy1 - cy0, () => {
            blit(
              ctx,
              img.extras,
              p === P_TREE_BERRY ? EX.TREE_BERRY : EX.TREE_NORMAL,
              left - camX,
              top - camY,
              TREE_DRAW,
              TREE_DRAW
            );
          });
        } else if (
          p === P_RUIN_PILLAR || p === P_GYM_SIGN ||
          p === P_ALTAR_ICE || p === P_ALTAR_THUNDER || p === P_ALTAR_FIRE || p === P_ALTAR_PSYCHIC
        ) {
          const propFootY = tty * TILE + 12;
          if (ay >= propFootY || ay < tty * TILE - 48) continue;
          if (Math.abs(ax - (ttx * TILE + 16)) > 32) continue;
          const baseT = tileGrid[idx(ttx, tty)];
          drawClippedActorPass(ctx, bodyX0, bodyY0, bodyW, bodyH, () => {
            drawPropSprite(ctx, img, p, ttx * TILE - camX, tty * TILE - camY, baseT);
          });
        }
      }
    }

    // 3. Building & landmark roof eaves occluding actors walking on the strip behind them
    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      if (ay >= b.by || ay < b.by - 156) continue;
      if (ax < b.bx - 88 || ax > b.bx + 88) continue;
      drawClippedActorPass(ctx, bodyX0, bodyY0, bodyW, bodyH, () => {
        if (drawFacade(ctx, b, sheets, camX, camY)) return;
        blit(ctx, img.buildings, b.style.rect, b.bx - half - camX, b.by - BUILDING_DRAW - camY, BUILDING_DRAW, BUILDING_DRAW);
      });
    }
    for (let li = 0; li < landmarks.length; li++) {
      const lm = landmarks[li];
      if (lm.kind === 'cave') continue;
      if (ay >= lm.by || ay < lm.by - 148) continue;
      if (Math.abs(ax - lm.bx) > 84) continue;
      drawClippedActorPass(ctx, bodyX0, bodyY0, bodyW, bodyH, () => {
        blit(ctx, img.buildings, BLD.TOWER.rect, lm.bx - 64 - camX, lm.by - 128 - camY, 128, 128);
      });
    }
  }
  ctx.restore();
}

function buildMapThumb() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = GRID;
  c.height = GRID;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  for (let ty = 0; ty < GRID; ty++) {
    let runStart = 0;
    let runTile = tileGrid[idx(0, ty)];
    for (let tx = 1; tx <= GRID; tx++) {
      const cur = tx < GRID ? tileGrid[idx(tx, ty)] : -1;
      if (cur !== runTile) {
        ctx.fillStyle = MAP_COLORS[runTile] || BASE_GRASS_HEX;
        ctx.fillRect(runStart, ty, tx - runStart, 1);
        runStart = tx;
        runTile = cur;
      }
    }
  }
  // Distinct crisp roof dots for buildings, landmarks, exits & cave mouths on real thumbnail
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    ctx.fillStyle = b.kind === 'clinic' ? '#e2534d' : b.kind === 'shop' ? '#4a8fe0' : b.kind === 'police' ? '#7084a0' : b.kind === 'lab' ? '#3da68e' : '#d67848';
    ctx.fillRect(b.tx - 2, b.ty - 3, 4, 3);
  }
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    if (lm.kind === 'cave') continue;
    ctx.fillStyle = '#d8b448';
    ctx.fillRect(lm.tx - 2, lm.ty - 2, 4, 3);
  }
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.kind !== 'cave') continue;
    ctx.fillStyle = '#1f2636';
    ctx.fillRect(Math.floor(d.x / TILE) - 1, Math.floor(d.y / TILE) - 1, 3, 3);
  }
  for (let i = 0; i < exits.length; i++) {
    const e = exits[i];
    ctx.fillStyle = e.need === 'fly' ? '#ffd94a' : e.need === 'surf' ? '#4fd2ff' : e.need === 'smash' ? '#ff914d' : '#7ef2d4';
    ctx.fillRect(Math.floor(e.x / TILE) - 1, Math.floor(e.y / TILE) - 1, 3, 3);
  }
  return c;
}

function drawMap(ctx, w, h) {
  if (!ctx || !(w > 0) || !(h > 0)) return;
  ctx.save();
  if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
  if (!mapThumbCanvas && typeof document !== 'undefined') {
    mapThumbCanvas = buildMapThumb();
  }
  if (mapThumbCanvas) {
    ctx.drawImage(mapThumbCanvas, 0, 0, w, h);
    ctx.restore();
    return;
  }
  // Headless / no-DOM fallback: draw real tile runs directly
  const sx = w / GRID;
  const sy = h / GRID;
  for (let ty = 0; ty < GRID; ty++) {
    let runStart = 0;
    let runTile = tileGrid[idx(0, ty)];
    for (let tx = 1; tx <= GRID; tx++) {
      const cur = tx < GRID ? tileGrid[idx(tx, ty)] : -1;
      if (cur !== runTile) {
        ctx.fillStyle = MAP_COLORS[runTile] || BASE_GRASS_HEX;
        ctx.fillRect(runStart * sx, ty * sy, (tx - runStart) * sx, Math.ceil(sy));
        runStart = tx;
        runTile = cur;
      }
    }
  }
  ctx.restore();
}

export const surface = {
  w: WORLD_W,
  h: WORLD_H,
  doors,
  exits,
  balls,
  regions,
  draw: drawSurface,
  drawForeground,
  canWalk,
  grass: isGrass,
  zone: getZone,
  map: drawMap,
};

export { drops };
