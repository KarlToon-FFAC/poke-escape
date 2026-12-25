// R28F Field patrol, biome encounters, tall-grass stealth, vision/LOS occlusion,
// sound investigation, and no-hard-timeout danger escalation (GAME_DESIGN §2.6 & §4).
// Pure ES module with zero asset imports and zero circular dependencies.
import { getTier } from './tiers33.js';

export const TILE_PX = 32;
export const MAX_MON_LEVEL = 100;

export const PMD_DIRS = Object.freeze([
  'down',
  'down-right',
  'right',
  'up-right',
  'up',
  'up-left',
  'left',
  'down-left',
]);

// Indexed by round(atan2(vy, vx) / (PI/4)) wrapped into 0..7.
const ANGLE_TO_DIR = Object.freeze([
  'right',
  'down-right',
  'down',
  'down-left',
  'left',
  'up-left',
  'up',
  'up-right',
]);

const DIR_TO_VEC = Object.freeze({
  right: { x: 1, y: 0 },
  'down-right': { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  down: { x: 0, y: 1 },
  'down-left': { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
  left: { x: -1, y: 0 },
  'up-left': { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
  up: { x: 0, y: -1 },
  'up-right': { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
});

const VISION_HALF_ANGLE_DEG = 55; // 110 deg forward vision cone (§4.4)
const VISION_HALF_COS = Math.cos((VISION_HALF_ANGLE_DEG * Math.PI) / 180);
const ALERT_VISION_HALF_COS = Math.cos((75 * Math.PI) / 180);
const GRASS_SIGHT_PENALTY_TILES = 2; // §4.2 tall grass shrinks patrol sight by 2 tiles
const MIN_SIGHT_PX = 48; // 1.5 tiles minimum floor
const RUN_HEAR_TILES = 2; // §4.4 running hearing circle = 2 tiles
const WALK_SPEED_THRESHOLD = 95; // px/s above this counts as running
const SPRINT_SPEED_THRESHOLD = 150; // px/s
const PATROL_TRIGGER_RADIUS = 28;
const ALPHA_TRIGGER_RADIUS = 32;
const GRASS_STEP_PX = 18;
const GRASS_CHANCE_WALK = 0.06;
const GRASS_CHANCE_NORMAL = 0.1;
const GRASS_CHANCE_SPRINT = 0.13;
const TELEPORT_DIST_PX = 64;
const TELEPORT_SPEED_PX = 520;
const RAY_STEP_PX = 8;
const DOOR_CLEAR_RADIUS = 48;
const EXIT_CLEAR_RADIUS = 128; // 4 tiles clear around regular exits
const INITIAL_EXIT_CLEAR_RADIUS = 288; // 9 tiles clear around E1 / starter exits (beyond 160px Phase 0 sight, within 14-tile/448px flare risk)
const POST_ESCAPE_COOLDOWN_SEC = 25; // > 20s E1 extraction channel so fleeing same patrol leaves enough time to extract
const STARTER_MIN_LV = 5;
const STARTER_MAX_LV = 7;
const NOISE_OCCLUSION_MULT = 0.65;
const SUBSTEP_MAX_DT = 0.1;
const FRAME_MAX_DT = 2.0;

// §3.3 Shiny rates (Phase 4 applies phase.shinyMult = 1.5).
export const BASE_SHINY_RATE = 1 / 1024;
export const HIGH_SHINY_RATE = 1 / 512;
const IV_KEYS = Object.freeze(['hp', 'atk', 'def', 'spa', 'spd', 'spe']);

// §2.6 5-phase danger escalation (no hard timeout).
export const DANGER_PHASES = Object.freeze([
  Object.freeze({ index: 0, name: '平静期', startSec: 0, baseLevelBonus: 0, sightTiles: 5, speedMult: 1.0 }),
  Object.freeze({ index: 1, name: '警觉期', startSec: 480, baseLevelBonus: 2, sightTiles: 6, speedMult: 1.1 }),
  Object.freeze({ index: 2, name: '林雾渐浓', startSec: 900, baseLevelBonus: 4, sightTiles: 7, speedMult: 1.15 }),
  Object.freeze({ index: 3, name: '头目苏醒', startSec: 1320, baseLevelBonus: 6, sightTiles: 8, speedMult: 1.2 }),
  Object.freeze({ index: 4, name: '林湾狂潮', startSec: 1800, baseLevelBonus: 9, sightTiles: 10, speedMult: 1.25 }),
]);

// Slot IDs match aurora/roster/index.js ORDERED_SPECIES (0..45), using §4.6 MVP 42 species.
export const BIOME_TABLES = Object.freeze({
  meadow: Object.freeze({
    key: 'meadow',
    name: '微风草坪',
    tier: 1,
    minLv: 5,
    maxLv: 12,
    patrol: Object.freeze([3, 10, 11, 6, 8, 14, 2]), // 波波/小拉达/拉达/巴大蝶/大针蜂/走路草/妙蛙种子
    grass: Object.freeze([
      { id: 5, w: 22 }, { id: 7, w: 20 }, { id: 3, w: 22 }, { id: 10, w: 22 },
      { id: 14, w: 18 }, { id: 6, w: 8 }, { id: 11, w: 8 }, { id: 2, w: 4 },
    ]),
  }),
  berry: Object.freeze({
    key: 'berry',
    name: '浆果坡地',
    tier: 1,
    minLv: 8,
    maxLv: 15,
    patrol: Object.freeze([12, 8, 6, 11, 14, 3]), // 皮卡丘/大针蜂/巴大蝶/拉达/走路草/波波
    grass: Object.freeze([
      { id: 10, w: 18 }, { id: 3, w: 18 }, { id: 5, w: 14 }, { id: 7, w: 14 },
      { id: 14, w: 16 }, { id: 8, w: 10 }, { id: 6, w: 10 }, { id: 12, w: 10 },
    ]),
  }),
  river: Object.freeze({
    key: 'river',
    name: '清溪渡口',
    tier: 2,
    minLv: 15,
    maxLv: 24,
    patrol: Object.freeze([22, 18, 23, 37, 38]), // 蚊香蝌蚪/哥达鸭/蚊香泳士/暴鲤龙/拉普拉斯
    grass: Object.freeze([
      { id: 22, w: 28 }, { id: 36, w: 24 }, { id: 14, w: 12 }, { id: 2, w: 6 },
      { id: 18, w: 12 }, { id: 23, w: 6 }, { id: 37, w: 4 }, { id: 38, w: 2 },
    ]),
  }),
  wetland: Object.freeze({
    key: 'wetland',
    name: '青苔湿地',
    tier: 2,
    minLv: 18,
    maxLv: 27,
    patrol: Object.freeze([15, 16, 31, 32, 35]), // 霸王花/派拉斯特/鬼斯/鬼斯通/凯罗斯
    grass: Object.freeze([
      { id: 14, w: 22 }, { id: 16, w: 20 }, { id: 31, w: 18 }, { id: 15, w: 10 },
      { id: 32, w: 10 }, { id: 35, w: 6 }, { id: 24, w: 4 },
    ]),
  }),
  highland: Object.freeze({
    key: 'highland',
    name: '风铃高地',
    tier: 2,
    minLv: 22,
    maxLv: 32,
    patrol: Object.freeze([9, 13, 34, 26, 21]), // 大比鸟/雷丘/飞天螳螂/胡地/风速狗
    grass: Object.freeze([
      { id: 9, w: 24 }, { id: 12, w: 16 }, { id: 13, w: 12 }, { id: 34, w: 10 },
      { id: 25, w: 8 }, { id: 26, w: 4 }, { id: 3, w: 12 },
    ]),
  }),
  gravel: Object.freeze({
    key: 'gravel',
    name: '砾石小径',
    tier: 2,
    minLv: 20,
    maxLv: 29,
    patrol: Object.freeze([29, 27, 19, 30, 28]), // 小拳石/豪力/火爆猴/隆隆岩/怪力
    grass: Object.freeze([
      { id: 29, w: 28 }, { id: 27, w: 20 }, { id: 19, w: 16 }, { id: 30, w: 10 },
      { id: 28, w: 6 }, { id: 11, w: 10 },
    ]),
  }),
  ruins: Object.freeze({
    key: 'ruins',
    name: '青苔小遗迹',
    tier: 3,
    minLv: 30,
    maxLv: 42,
    patrol: Object.freeze([32, 28, 21, 25, 26, 35]), // 鬼斯通/怪力/风速狗/勇基拉/胡地/凯罗斯
    grass: Object.freeze([
      { id: 31, w: 18 }, { id: 32, w: 18 }, { id: 20, w: 14 }, { id: 24, w: 14 },
      { id: 25, w: 12 }, { id: 27, w: 10 }, { id: 28, w: 6 }, { id: 26, w: 6 }, { id: 21, w: 6 },
    ]),
  }),
  cape: Object.freeze({
    key: 'cape',
    name: '晴空岬角',
    tier: 3,
    minLv: 32,
    maxLv: 44,
    patrol: Object.freeze([37, 38, 9, 13, 21, 30]), // 暴鲤龙/拉普拉斯/大比鸟/雷丘/风速狗/隆隆岩
    grass: Object.freeze([
      { id: 37, w: 16 }, { id: 38, w: 8 }, { id: 18, w: 18 }, { id: 23, w: 14 },
      { id: 9, w: 14 }, { id: 13, w: 12 }, { id: 21, w: 8 },
    ]),
  }),
});

const REGIONAL_ALPHA_POOL = Object.freeze([
  { id: 4, baseLevel: 38, name: 'Alpha妙蛙花' },
  { id: 33, baseLevel: 38, name: 'Alpha耿鬼' },
  { id: 34, baseLevel: 36, name: 'Alpha飞天螳螂' },
]);

const ROCKET_POOL = Object.freeze([11, 19, 32, 8]); // 拉达/火爆猴/鬼斯通/大针蜂
const ELITE_POOL = Object.freeze([37, 21, 28, 26]); // 暴鲤龙/风速狗/怪力/胡地

// PE-032 / R33X: Per-rank enemy level bands preserving lower-risk outer detours
// in advanced tiers while scaling core biomes up to Lv.35 / Lv.70 / Lv.100.
const TIER_LEVEL_CURVES = Object.freeze({
  1: Object.freeze({
    starter: Object.freeze({ minLv: STARTER_MIN_LV, maxLv: STARTER_MAX_LV }),
    escalationOffset: 0,
    biomes: null, // rank 1 keeps BIOME_TABLES minLv..maxLv unchanged
  }),
  2: Object.freeze({
    starter: Object.freeze({ minLv: 24, maxLv: 34 }),
    escalationOffset: 22,
    biomes: Object.freeze({
      meadow: Object.freeze({ minLv: 28, maxLv: 42 }),
      berry: Object.freeze({ minLv: 32, maxLv: 46 }),
      river: Object.freeze({ minLv: 38, maxLv: 52 }),
      wetland: Object.freeze({ minLv: 40, maxLv: 54 }),
      gravel: Object.freeze({ minLv: 42, maxLv: 56 }),
      highland: Object.freeze({ minLv: 44, maxLv: 58 }),
      ruins: Object.freeze({ minLv: 52, maxLv: 66 }),
      cape: Object.freeze({ minLv: 54, maxLv: 68 }),
    }),
  }),
  3: Object.freeze({
    starter: Object.freeze({ minLv: 48, maxLv: 62 }),
    escalationOffset: 46,
    biomes: Object.freeze({
      meadow: Object.freeze({ minLv: 52, maxLv: 68 }),
      berry: Object.freeze({ minLv: 56, maxLv: 72 }),
      river: Object.freeze({ minLv: 66, maxLv: 80 }),
      wetland: Object.freeze({ minLv: 68, maxLv: 82 }),
      gravel: Object.freeze({ minLv: 70, maxLv: 84 }),
      highland: Object.freeze({ minLv: 72, maxLv: 86 }),
      ruins: Object.freeze({ minLv: 80, maxLv: 94 }),
      cape: Object.freeze({ minLv: 82, maxLv: 96 }),
    }),
  }),
});

// PE-032 / R33X: Rare species pools per rank and biome (all slots exist in aurora/roster/index.js).
// Rank 1 ruins rare pool stays a subset of BIOME_TABLES.ruins.grass for §4.6 compatibility.
// Slot 45 (超梦) is intentionally excluded from wild pools (reserved for lab key / special seal).
const TIER_RARE_POOLS = Object.freeze({
  1: Object.freeze({
    meadow: Object.freeze([2, 6, 11, 12, 39]),
    berry: Object.freeze([12, 13, 2, 39, 34]),
    river: Object.freeze([23, 37, 38, 18]),
    wetland: Object.freeze([15, 32, 35, 24]),
    highland: Object.freeze([13, 21, 34, 26]),
    gravel: Object.freeze([28, 30, 19, 35]),
    ruins: Object.freeze([26, 28, 21, 25, 32]),
    cape: Object.freeze([37, 38, 21, 30, 13]),
  }),
  2: Object.freeze({
    meadow: Object.freeze([4, 21, 34, 35, 39, 40]),
    berry: Object.freeze([4, 13, 21, 34, 39, 40]),
    river: Object.freeze([23, 37, 38, 40, 44]),
    wetland: Object.freeze([4, 33, 34, 35, 40]),
    highland: Object.freeze([21, 26, 34, 40, 44]),
    gravel: Object.freeze([28, 30, 35, 40, 44]),
    ruins: Object.freeze([26, 28, 33, 40, 44]),
    cape: Object.freeze([37, 38, 21, 40, 44]),
  }),
  3: Object.freeze({
    meadow: Object.freeze([4, 21, 33, 34, 40, 44]),
    berry: Object.freeze([4, 21, 34, 40, 42, 44]),
    river: Object.freeze([37, 38, 40, 41, 44]),
    wetland: Object.freeze([4, 33, 35, 40, 44]),
    highland: Object.freeze([26, 34, 40, 42, 44]),
    gravel: Object.freeze([28, 30, 40, 43, 44]),
    ruins: Object.freeze([26, 33, 40, 43, 44]),
    cape: Object.freeze([37, 38, 40, 41, 44]),
  }),
});

export function getTierLevelRange(biome, rank = 1, isStarter = false) {
  const tierCfg = getTier(rank);
  const curve = TIER_LEVEL_CURVES[tierCfg.rank] || TIER_LEVEL_CURVES[1];
  const safeBiome = biome || BIOME_TABLES.meadow;
  if (isStarter && (tierCfg.rank >= 2 || safeBiome.tier === 1)) {
    return { minLv: curve.starter.minLv, maxLv: curve.starter.maxLv };
  }
  const scaled = curve.biomes?.[safeBiome.key];
  if (scaled) {
    return { minLv: scaled.minLv, maxLv: scaled.maxLv };
  }
  return { minLv: safeBiome.minLv, maxLv: safeBiome.maxLv };
}

export function getRarePool(biomeKey, rank = 1) {
  const tierCfg = getTier(rank);
  const byBiome = TIER_RARE_POOLS[tierCfg.rank] || TIER_RARE_POOLS[1];
  return byBiome[biomeKey] || byBiome.meadow;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSurfaceSeed(surface, drops) {
  let h = ((Number(surface?.w) || 0) * 73856093) ^ ((Number(surface?.h) || 0) * 19349663);
  if (Array.isArray(drops)) {
    for (let i = 0; i < drops.length; i++) {
      h ^= Math.round(drops[i]?.x || 0) * (i + 3) * 83492791;
      h ^= Math.round(drops[i]?.y || 0) * (i + 7) * 2971215073;
    }
  }
  return h >>> 0;
}

export function getDangerPhase(elapsedSeconds = 0) {
  const sec = Number.isFinite(elapsedSeconds) && elapsedSeconds > 0 ? elapsedSeconds : 0;
  let phase = DANGER_PHASES[0];
  for (let i = 1; i < DANGER_PHASES.length; i++) {
    if (sec >= DANGER_PHASES[i].startSec) phase = DANGER_PHASES[i];
  }
  const extraSteps = sec >= 1800 ? Math.floor((sec - 1800) / 300) : 0;
  return {
    index: phase.index,
    name: phase.name,
    startSec: phase.startSec,
    levelBonus: phase.baseLevelBonus + extraSteps * 2,
    sightTiles: phase.sightTiles,
    sightPx: phase.sightTiles * TILE_PX,
    speedMult: phase.speedMult,
    furious: phase.index >= 4,
    shinyMult: phase.index >= 4 ? 1.5 : 1.0,
  };
}

export function getShinyRate(tier = 1, isAlpha = false, phaseOrElapsed = 0, rank = 1) {
  const tierCfg = getTier(rank);
  const phase = typeof phaseOrElapsed === 'object' && phaseOrElapsed !== null
    ? phaseOrElapsed
    : getDangerPhase(phaseOrElapsed);
  const alphaFloor = isAlpha || tier >= 3 ? HIGH_SHINY_RATE : 0;
  const base = Math.max(tierCfg.shinyRate, alphaFloor);
  const mult = Number.isFinite(phase?.shinyMult) && phase.shinyMult > 0 ? phase.shinyMult : 1.0;
  return Math.min(1, base * mult);
}

function applyShinyIvs(mon, rng) {
  if (!mon || typeof mon !== 'object') return;
  const order = IV_KEYS.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  const existing = mon.ivs && typeof mon.ivs === 'object' ? mon.ivs : {};
  const ivs = { ...existing };
  // §3.3: >=2 stats at 31, 2 more stats >=28, remaining 2 stats >=20.
  for (let i = 0; i < order.length; i++) {
    const k = order[i];
    const cur = Number.isFinite(ivs[k]) ? ivs[k] : 0;
    if (i < 2) {
      ivs[k] = 31;
    } else if (i < 4) {
      ivs[k] = Math.max(cur, 28 + Math.floor(rng() * 4));
    } else {
      ivs[k] = Math.max(cur, 20 + Math.floor(rng() * 12));
    }
  }
  mon.ivs = ivs;
}

function vecToDir(vx, vy, fallback = 'down') {
  if (Math.hypot(vx, vy) < 1e-4) {
    return PMD_DIRS.includes(fallback) ? fallback : 'down';
  }
  const idx = ((Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) % 8) + 8) % 8;
  return ANGLE_TO_DIR[idx];
}

function dirToVec(dir) {
  return DIR_TO_VEC[dir] || DIR_TO_VEC.down;
}

function isWalkable(surface, x, y) {
  if (!surface) return true;
  if (x < 0 || y < 0 || x >= surface.w || y >= surface.h) return false;
  if (typeof surface.canWalk === 'function') {
    return Boolean(surface.canWalk(x, y));
  }
  return true;
}

function isInGrass(surface, x, y) {
  if (!surface || typeof surface.grass !== 'function') return false;
  return Boolean(surface.grass(x, y));
}

function isOpaque(surface, x, y) {
  if (!surface) return false;
  if (x < 0 || y < 0 || x >= surface.w || y >= surface.h) return true;
  if (typeof surface.blocksSight === 'function') {
    return Boolean(surface.blocksSight(x, y));
  }
  if (typeof surface.canWalk === 'function') {
    return !surface.canWalk(x, y);
  }
  return false;
}

export function hasLineOfSight(surface, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist <= RAY_STEP_PX * 1.5) return true;
  const steps = Math.ceil(dist / RAY_STEP_PX);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    if (isOpaque(surface, px, py)) return false;
  }
  return true;
}

function pickWeighted(list, rng) {
  let total = 0;
  for (let i = 0; i < list.length; i++) total += list[i].w;
  let r = rng() * total;
  for (let i = 0; i < list.length; i++) {
    r -= list[i].w;
    if (r <= 0) return list[i].id;
  }
  return list[list.length - 1].id;
}

function pickFrom(arr, rng) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function computeSafeDropRadius(surface) {
  const minDim = Math.max(256, Math.min(surface?.w || 10240, surface?.h || 10240));
  if (minDim < 800) return Math.round(clamp(minDim * 0.2, 88, 160));
  return 176; // ~5.5 tiles sanctuary around each drop point
}

function isNearAnyDrop(drops, x, y, radius) {
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (Math.hypot(x - d.x, y - d.y) < radius) return true;
  }
  return false;
}

function isNearAnyDoor(doors, x, y, radius = DOOR_CLEAR_RADIUS) {
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (Math.hypot(x - d.x, y - d.y) < radius) return true;
  }
  return false;
}

function isNearAnyExit(exits, x, y, radiusOrFn = EXIT_CLEAR_RADIUS) {
  for (let i = 0; i < exits.length; i++) {
    const e = exits[i];
    const r = typeof radiusOrFn === 'function' ? radiusOrFn(e) : radiusOrFn;
    if (Math.hypot(x - e.x, y - e.y) < r) return true;
  }
  return false;
}

export function classifyZone(surface, drops, x, y) {
  const w = Math.max(1, surface?.w || 10240);
  const h = Math.max(1, surface?.h || 10240);
  const raw = typeof surface?.zone === 'function' ? String(surface.zone(x, y) || '') : '';
  const origin = Array.isArray(drops) && drops.length > 0 ? drops[0] : { x: 0, y: 0 };
  const distFromStart = Math.hypot(x - origin.x, y - origin.y);
  const starterRadius = Math.max(520, Math.min(w, h) * 0.12);

  if (raw) {
    if (/(遗迹|古树|古殿|祭坛|神殿)/.test(raw)) return BIOME_TABLES.ruins;
    if (/(岬角|悬崖|灯塔|海风|码头|港|海湾)/.test(raw)) return BIOME_TABLES.cape;
    if (/(风铃|高地|断崖|山顶|高坡)/.test(raw)) return BIOME_TABLES.highland;
    if (/(砾石|碎岩|矿|岩|石缝|峡谷|洞)/.test(raw)) return BIOME_TABLES.gravel;
    if (/(青苔|湿地|蘑菇|沼|毒)/.test(raw)) return BIOME_TABLES.wetland;
    if (/(浆果|果树|雷鸣)/.test(raw)) return BIOME_TABLES.berry;
    if (/(清溪|渡口|河|湖|溪|水|桥|镇|城|村)/.test(raw)) {
      return distFromStart < starterRadius ? BIOME_TABLES.meadow : BIOME_TABLES.river;
    }
    if (/(微风|草坪|草地|林缘|林间|森|原野)/.test(raw)) return BIOME_TABLES.meadow;
  }

  const maxDist = Math.hypot(w, h) || 1;
  const norm = distFromStart / maxDist;
  if (norm < 0.22) return norm < 0.12 ? BIOME_TABLES.meadow : BIOME_TABLES.berry;
  if (norm < 0.42) return y < h * 0.45 ? BIOME_TABLES.river : BIOME_TABLES.gravel;
  if (norm < 0.6) return x < w * 0.5 ? BIOME_TABLES.wetland : BIOME_TABLES.highland;
  return y < h * 0.55 ? BIOME_TABLES.ruins : BIOME_TABLES.cape;
}

function isSegmentClear(surface, x0, y0, x1, y1, extraCheck) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 16));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    if (!isWalkable(surface, px, py)) return false;
    if (extraCheck && !extraCheck(px, py)) return false;
  }
  return true;
}

function findWalkableNear(surface, cx, cy, maxRadius, validator) {
  const startX = clamp(Math.round(cx), 8, Math.max(8, surface.w - 8));
  const startY = clamp(Math.round(cy), 8, Math.max(8, surface.h - 8));
  if (isWalkable(surface, startX, startY) && (!validator || validator(startX, startY))) {
    return { x: startX, y: startY };
  }
  const radii = [24, 48, 80, 120, 168, 224];
  for (let ri = 0; ri < radii.length; ri++) {
    const r = radii[ri];
    if (r > maxRadius) break;
    const count = 8 + ri * 4;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const px = clamp(Math.round(startX + Math.cos(a) * r), 8, Math.max(8, surface.w - 8));
      const py = clamp(Math.round(startY + Math.sin(a) * r), 8, Math.max(8, surface.h - 8));
      if (isWalkable(surface, px, py) && (!validator || validator(px, py))) {
        return { x: px, y: py };
      }
    }
  }
  return null;
}

function countBypassSides(surface, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return 0;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5;
  let sides = 0;
  if (isWalkable(surface, mx + nx * 56, my + ny * 56)) sides++;
  if (isWalkable(surface, mx - nx * 56, my - ny * 56)) sides++;
  return sides;
}

function buildPatrolRoute(surface, hx, hy, halfLen, waypointOk, rng) {
  const axes = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: Math.SQRT1_2, dy: Math.SQRT1_2 },
    { dx: Math.SQRT1_2, dy: -Math.SQRT1_2 },
  ];
  let best = null;
  let bestScore = -1;

  for (let i = 0; i < axes.length; i++) {
    const ax = axes[i];
    let posLen = 0;
    let negLen = 0;
    for (let step = 24; step <= halfLen; step += 24) {
      const px = hx + ax.dx * step;
      const py = hy + ax.dy * step;
      if (isSegmentClear(surface, hx, hy, px, py, waypointOk)) posLen = step;
      else break;
    }
    for (let step = 24; step <= halfLen; step += 24) {
      const px = hx - ax.dx * step;
      const py = hy - ax.dy * step;
      if (isSegmentClear(surface, hx, hy, px, py, waypointOk)) negLen = step;
      else break;
    }
    const span = posLen + negLen;
    if (span < 48) continue;
    const pA = { x: Math.round(hx - ax.dx * negLen), y: Math.round(hy - ax.dy * negLen) };
    const pB = { x: Math.round(hx + ax.dx * posLen), y: Math.round(hy + ax.dy * posLen) };
    const bypass = countBypassSides(surface, pA.x, pA.y, pB.x, pB.y);
    const score = span + bypass * 40 + rng() * 12;
    if (score > bestScore) {
      bestScore = score;
      best = [pA, pB];
    }
  }

  return best || [{ x: Math.round(hx), y: Math.round(hy) }];
}

function measureRoute(route) {
  const segLens = [];
  let totalLen = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const len = Math.hypot(route[i + 1].x - route[i].x, route[i + 1].y - route[i].y);
    segLens.push(len);
    totalLen += len;
  }
  return { segLens, totalLen };
}

function pointOnPingPong(route, segLens, totalLen, distAlong) {
  if (route.length <= 1 || totalLen <= 0) {
    return { x: route[0].x, y: route[0].y };
  }
  const period = totalLen * 2;
  const wrapped = ((distAlong % period) + period) % period;
  const d = wrapped <= totalLen ? wrapped : period - wrapped;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (d <= acc + len || i === segLens.length - 1) {
      const t = len > 0 ? clamp((d - acc) / len, 0, 1) : 0;
      const a = route[i];
      const b = route[i + 1];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    acc += len;
  }
  const last = route[route.length - 1];
  return { x: last.x, y: last.y };
}

function moveWithSlide(surface, x, y, dx, dy) {
  const nx = x + dx;
  const ny = y + dy;
  if (isWalkable(surface, nx, ny)) return { x: nx, y: ny, moved: true };
  if (Math.abs(dx) > 0.01 && isWalkable(surface, nx, y)) return { x: nx, y, moved: true };
  if (Math.abs(dy) > 0.01 && isWalkable(surface, x, ny)) return { x, y: ny, moved: true };
  return { x, y, moved: false };
}

export function createPatrol(surface, drops = [], makeMon, options = {}) {
  if (typeof makeMon !== 'function') {
    throw new TypeError('createPatrol requires makeMon function');
  }

  const mapW = Math.max(128, Number(surface?.w) || 10240);
  const mapH = Math.max(128, Number(surface?.h) || 10240);
  const safeSurface = surface && typeof surface === 'object' ? surface : { w: mapW, h: mapH };
  const dropList = Array.isArray(drops) ? drops.filter((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y)) : [];
  const doors = Array.isArray(safeSurface.doors) ? safeSurface.doors : [];
  const exits = Array.isArray(safeSurface.exits) ? safeSurface.exits : [];
  const balls = Array.isArray(safeSurface.balls) ? safeSurface.balls : [];

  const tierCfg = getTier(options?.rank);
  const tierCurve = TIER_LEVEL_CURVES[tierCfg.rank] || TIER_LEVEL_CURVES[1];
  const layoutRng = createRng(options.seed ?? hashSurfaceSeed(safeSurface, dropList));
  const rollRng = typeof options.rng === 'function' ? options.rng : Math.random;

  const minDim = Math.min(mapW, mapH);
  const maxDim = Math.max(mapW, mapH);
  const safeDropRadius = computeSafeDropRadius(safeSurface);
  const starterZoneRadius = Math.max(520, minDim * 0.14);
  const minSpacing = minDim < 800 ? 150 : minDim < 2400 ? 240 : 420;
  const maxInitialPatrols = minDim < 800 ? 8 : minDim < 2400 ? 20 : 52;
  const routeHalfLen = minDim < 800 ? 96 : minDim < 2400 ? 144 : 192;
  const starterOrigin = dropList[0] || { x: Math.round(mapW * 0.15), y: Math.round(mapH * 0.15) };

  const mons = [];
  const metaList = [];
  const spawnedEventKeys = new Set();
  let starterPatrolCount = 0;

  let protectLeft = 0;
  let lastTriggeredMonIndex = -1;
  let internalElapsed = 0;
  let highestPhaseReached = 0;
  let lastPlayerX = null;
  let lastPlayerY = null;
  let lastInGrass = false;
  let grassDist = 0;

  function getExitClearRadius(ex) {
    const isInitialExit =
      ex?.id === 'E1' ||
      (Number.isFinite(ex?.x) && Number.isFinite(ex?.y) && Math.hypot(ex.x - starterOrigin.x, ex.y - starterOrigin.y) < starterZoneRadius);
    if (minDim < 800) {
      return isInitialExit ? Math.min(180, Math.round(minDim * 0.28)) : 72;
    }
    return isInitialExit ? INITIAL_EXIT_CLEAR_RADIUS : EXIT_CLEAR_RADIUS;
  }

  function isNearStarterArea(x, y) {
    if (Math.hypot(x - starterOrigin.x, y - starterOrigin.y) < starterZoneRadius) return true;
    const lowDropRadius = Math.min(starterZoneRadius, 640);
    for (let i = 0; i < dropList.length; i++) {
      const d = dropList[i];
      if ((d.risk === '低' || d.tier === 'low') && Math.hypot(x - d.x, y - d.y) < lowDropRadius) {
        return true;
      }
    }
    return false;
  }

  function rollBiomeLevel(biome, x, y, rng) {
    const { minLv, maxLv } = getTierLevelRange(biome, tierCfg.rank, isNearStarterArea(x, y));
    return Math.round(minLv + rng() * Math.max(0, maxLv - minLv));
  }

  function canPlacePoint(x, y, playerPos = null, antiFaceRadius = 0) {
    if (!isWalkable(safeSurface, x, y)) return false;
    if (isNearAnyDrop(dropList, x, y, safeDropRadius)) return false;
    if (isNearAnyDoor(doors, x, y, DOOR_CLEAR_RADIUS)) return false;
    if (isNearAnyExit(exits, x, y, getExitClearRadius)) return false;
    if (playerPos && antiFaceRadius > 0 && Math.hypot(x - playerPos.x, y - playerPos.y) < antiFaceRadius) {
      return false;
    }
    return true;
  }

  function isFarFromExisting(x, y, spacing) {
    for (let i = 0; i < metaList.length; i++) {
      const m = metaList[i];
      if (Math.hypot(x - m.homeX, y - m.homeY) < spacing) return false;
    }
    return true;
  }

  function spawnPatrolEntity({
    speciesId,
    baseLevel,
    x,
    y,
    role = 'patrol',
    speed,
    biome,
    route,
    phaseIndex = 0,
    phaseObj,
    eventKey = null,
    isAlpha = false,
    isRare = false,
    ignoreStarterCap = false,
    playerPos = null,
    antiFaceRadius = 0,
  }) {
    if (eventKey && spawnedEventKeys.has(eventKey)) return null;
    const isStarterCapIgnored = Boolean(ignoreStarterCap);
    const phase = phaseObj || getDangerPhase(0);
    let finalRoute = route;
    let { segLens, totalLen } = measureRoute(finalRoute);
    const safeFromPlayer = (px, py) =>
      !playerPos || antiFaceRadius <= 0 || Math.hypot(px - playerPos.x, py - playerPos.y) >= antiFaceRadius;

    let startDist = totalLen > 0 ? layoutRng() * totalLen : 0;
    let pos = pointOnPingPong(finalRoute, segLens, totalLen, startDist);
    let initX = Math.round(pos.x);
    let initY = Math.round(pos.y);

    // Re-validate actual spawn position against antiFaceRadius (not just route center).
    if (!safeFromPlayer(initX, initY)) {
      const candidates = totalLen > 0 ? [0, 0.25, 0.5, 0.75, 1.0].map((t) => t * totalLen) : [0];
      let found = null;
      for (let i = 0; i < candidates.length; i++) {
        const cd = candidates[i];
        const cp = pointOnPingPong(finalRoute, segLens, totalLen, cd);
        const rx = Math.round(cp.x);
        const ry = Math.round(cp.y);
        if (isWalkable(safeSurface, rx, ry) && safeFromPlayer(rx, ry)) {
          found = { dist: cd, x: rx, y: ry };
          break;
        }
      }
      if (!found) {
        const cx = Math.round(x);
        const cy = Math.round(y);
        if (isWalkable(safeSurface, cx, cy) && safeFromPlayer(cx, cy)) {
          found = { dist: 0, x: cx, y: cy };
          finalRoute = [{ x: cx, y: cy }];
          segLens = [];
          totalLen = 0;
        } else {
          return null;
        }
      }
      startDist = found.dist;
      initX = found.x;
      initY = found.y;
    }

    if (!isStarterCapIgnored && Math.hypot(initX - starterOrigin.x, initY - starterOrigin.y) < starterZoneRadius && starterPatrolCount >= 2) {
      return null;
    }

    const level = clamp(Math.round(baseLevel + phase.levelBonus), 1, MAX_MON_LEVEL);
    const mon = makeMon(speciesId, level);
    if (!mon || typeof mon !== 'object') return null;

    let initDir = 'down';
    if (finalRoute.length > 1) {
      initDir = vecToDir(finalRoute[1].x - finalRoute[0].x, finalRoute[1].y - finalRoute[0].y, 'down');
    }

    const shinyRate = getShinyRate(biome.tier, isAlpha, phase, tierCfg.rank);
    const isShiny = rollRng() < shinyRate;

    mon.x = initX;
    mon.y = initY;
    mon.alive = true;
    mon.dir = initDir;
    mon.zone = biome.name;
    mon.tier = biome.tier;
    mon.tierRank = tierCfg.rank;
    mon.tierName = tierCfg.name;
    mon.rare = Boolean(isRare);
    mon.role = role;
    mon.baseLevel = Math.round(baseLevel);
    mon.furious = Boolean(phase.furious);
    mon.shiny = isShiny;
    mon.shinyRate = shinyRate;
    if (isShiny) applyShinyIvs(mon, rollRng);
    mon.alertState = 'patrol';
    mon.cooldownLeft = 0;
    mon.homeX = initX;
    mon.homeY = initY;
    mon.spawnedPhase = phaseIndex;
    mon.route = finalRoute;

    const meta = {
      route: finalRoute,
      segLens,
      totalLen,
      distAlong: startDist,
      speed,
      isAlpha,
      homeX: initX,
      homeY: initY,
      state: 'patrol', // 'patrol' | 'alert' | 'chase' | 'return'
      targetX: initX,
      targetY: initY,
      investigateTimer: 0,
      chaseMemoryLeft: 0,
      reaggroCooldown: 0,
      stuckTimer: 0,
      gazeTimer: 0,
      gazeIdx: 0,
      lastKnownPhaseBonus: phase.levelBonus,
    };

    mons.push(mon);
    metaList.push(meta);
    if (eventKey) spawnedEventKeys.add(eventKey);
    if (Math.hypot(initX - starterOrigin.x, initY - starterOrigin.y) < starterZoneRadius) {
      starterPatrolCount++;
    }
    return mon;
  }

  function trySpawnAt(cx, cy, opts = {}) {
    const checkSpacing = opts.spacing ?? minSpacing;
    const isStarter = Math.hypot(cx - starterOrigin.x, cy - starterOrigin.y) < starterZoneRadius;
    if (isStarter && !opts.ignoreStarterCap && starterPatrolCount >= 2) return null;

    const antiFace = opts.antiFaceRadius ?? 0;
    const playerPos = opts.playerPos || null;
    const spot = findWalkableNear(
      safeSurface,
      cx,
      cy,
      opts.searchRadius ?? 180,
      (x, y) => canPlacePoint(x, y, playerPos, antiFace) && isFarFromExisting(x, y, checkSpacing),
    );
    if (!spot) return null;
    if (!opts.ignoreStarterCap && starterPatrolCount >= 2 && Math.hypot(spot.x - starterOrigin.x, spot.y - starterOrigin.y) < starterZoneRadius) {
      return null;
    }

    const biome = opts.biome || classifyZone(safeSurface, dropList, spot.x, spot.y);
    const waypointOk = (px, py) =>
      !isNearAnyDrop(dropList, px, py, safeDropRadius * 0.92) &&
      !isNearAnyDoor(doors, px, py, DOOR_CLEAR_RADIUS * 0.85) &&
      !isNearAnyExit(exits, px, py, getExitClearRadius) &&
      !(playerPos && antiFace > 0 && Math.hypot(px - playerPos.x, py - playerPos.y) < antiFace);
    const route = buildPatrolRoute(safeSurface, spot.x, spot.y, opts.halfLen ?? routeHalfLen, waypointOk, layoutRng);
    let speciesId = opts.speciesId;
    let isRare = Boolean(opts.isRare);
    if (speciesId === undefined || speciesId === null) {
      isRare = layoutRng() < tierCfg.rareRate;
      speciesId = isRare
        ? pickFrom(getRarePool(biome.key, tierCfg.rank), layoutRng)
        : pickFrom(biome.patrol, layoutRng);
    }
    const baseLevel = opts.baseLevel ?? rollBiomeLevel(biome, spot.x, spot.y, layoutRng);
    const speed = opts.speed ?? Math.round(38 + layoutRng() * 14 + biome.tier * 2);

    return spawnPatrolEntity({
      speciesId,
      baseLevel,
      x: spot.x,
      y: spot.y,
      role: opts.role || 'patrol',
      speed,
      biome,
      route,
      phaseIndex: opts.phaseIndex ?? 0,
      phaseObj: opts.phaseObj,
      eventKey: opts.eventKey || null,
      isAlpha: Boolean(opts.isAlpha),
      isRare,
      ignoreStarterCap: Boolean(opts.ignoreStarterCap),
      playerPos,
      antiFaceRadius: antiFace,
    });
  }

  // --- Initial Phase 0 placement ---
  // 1. Extraction corridor guards (offset laterally from exits so players can bypass or sneak).
  for (let i = 0; i < exits.length && mons.length < maxInitialPatrols; i++) {
    const ex = exits[i];
    if (!ex || !Number.isFinite(ex.x) || !Number.isFinite(ex.y)) continue;
    const dx = starterOrigin.x - ex.x;
    const dy = starterOrigin.y - ex.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const exClear = getExitClearRadius(ex);
    const isInitialExit = exClear > EXIT_CLEAR_RADIUS;
    // Offset outside the exit sanctuary (and outward from spawn for E1) while staying within 14-tile/448px flare risk.
    const guardDist = exClear + 40;
    const dirSign = isInitialExit ? -1 : 1;
    const latSign = i % 2 === 0 ? 1 : -1;
    const tx = ex.x + ux * dirSign * (guardDist * 0.58) + -uy * latSign * (guardDist * 0.82);
    const ty = ex.y + uy * dirSign * (guardDist * 0.58) + ux * latSign * (guardDist * 0.82);
    trySpawnAt(tx, ty, { spacing: Math.max(140, minSpacing * 0.7), searchRadius: 168 });
  }

  // 2. Landmark / cave / crossroads guards (from doors, respecting starter sanctuary & cap).
  const doorPriority = { cave: 0, mine: 1, lab: 2, police: 3, clinic: 4, shop: 4, school: 4, farm: 3, ranger: 5, home: 6 };
  const sortedDoors = doors
    .filter((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y))
    .slice()
    .sort((a, b) => (doorPriority[a.kind] ?? 5) - (doorPriority[b.kind] ?? 5));

  for (let i = 0; i < sortedDoors.length && mons.length < maxInitialPatrols; i++) {
    const door = sortedDoors[i];
    const isStarterDoor = Math.hypot(door.x - starterOrigin.x, door.y - starterOrigin.y) < safeDropRadius + 90;
    if (isStarterDoor) continue;
    const angle = layoutRng() * Math.PI * 2;
    const dist = door.kind === 'cave' ? 128 : 156;
    trySpawnAt(door.x + Math.cos(angle) * dist, door.y + Math.sin(angle) * dist, {
      spacing: Math.max(160, minSpacing * 0.85),
      searchRadius: 168,
    });
  }

  // 3. Loot cluster guards (sampled pickup balls outside starter safe zone).
  if (balls.length > 0) {
    const step = Math.max(1, Math.floor(balls.length / Math.max(4, Math.floor(maxInitialPatrols * 0.25))));
    for (let i = 0; i < balls.length && mons.length < maxInitialPatrols; i += step) {
      const b = balls[i];
      if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
      if (isNearAnyDrop(dropList, b.x, b.y, safeDropRadius + 80)) continue;
      trySpawnAt(b.x + 88, b.y + 44, { searchRadius: 144 });
    }
  }

  // 4. World sector grid ecological patrols across all zones.
  const gridCols = clamp(Math.floor(mapW / 1280), 2, 7);
  const gridRows = clamp(Math.floor(mapH / 1280), 2, 7);
  for (let gy = 0; gy < gridRows && mons.length < maxInitialPatrols; gy++) {
    for (let gx = 0; gx < gridCols && mons.length < maxInitialPatrols; gx++) {
      const cx = ((gx + 0.35 + layoutRng() * 0.3) / gridCols) * mapW;
      const cy = ((gy + 0.35 + layoutRng() * 0.3) / gridRows) * mapH;
      trySpawnAt(cx, cy, { searchRadius: 224 });
    }
  }

  // 5. Regional Alpha of mossy plaza (1 per run from Venusaur / Gengar / Scyther, §4.4).
  {
    const alphaSpec = pickFrom(REGIONAL_ALPHA_POOL, layoutRng);
    let bestSpot = null;
    let bestScore = -1;
    const probes = minDim < 800 ? 6 : 16;
    for (let i = 0; i < probes; i++) {
      const px = mapW * (0.25 + layoutRng() * 0.7);
      const py = mapH * (0.2 + layoutRng() * 0.7);
      const candidate = findWalkableNear(safeSurface, px, py, 168, (x, y) => canPlacePoint(x, y));
      if (!candidate) continue;
      const b = classifyZone(safeSurface, dropList, candidate.x, candidate.y);
      const d = Math.hypot(candidate.x - starterOrigin.x, candidate.y - starterOrigin.y);
      const score = b.tier * 2000 + d + (b.key === 'ruins' ? 2500 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestSpot = { x: candidate.x, y: candidate.y, biome: b };
      }
    }
    if (bestSpot) {
      trySpawnAt(bestSpot.x, bestSpot.y, {
        speciesId: alphaSpec.id,
        baseLevel: Math.min(MAX_MON_LEVEL, alphaSpec.baseLevel + tierCurve.escalationOffset),
        role: 'alpha',
        isAlpha: true,
        speed: 44,
        biome: bestSpot.biome,
        spacing: Math.max(80, minSpacing * 0.4),
        ignoreStarterCap: true,
        eventKey: 'alpha_plaza',
      });
    }
  }

  // --- Phase escalation (§2.6) ---
  function findEscalationAnchor(playerPos, minTier, antiFaceRadius) {
    let fallback = null;
    for (let attempt = 0; attempt < 32; attempt++) {
      // After initial random probes, sweep an even grid across the world so degenerate RNGs still spread out.
      const u = attempt < 16 ? layoutRng() : ((attempt - 16) % 4 + 0.5) / 4;
      const v = attempt < 16 ? layoutRng() : (Math.floor((attempt - 16) / 4) + 0.5) / 4;
      const px = mapW * (0.1 + u * 0.8);
      const py = mapH * (0.1 + v * 0.8);
      const spot = findWalkableNear(
        safeSurface,
        px,
        py,
        200,
        (x, y) => canPlacePoint(x, y, playerPos, antiFaceRadius) && isFarFromExisting(x, y, Math.max(110, minSpacing * 0.5)),
      );
      if (!spot) continue;
      const biome = classifyZone(safeSurface, dropList, spot.x, spot.y);
      if (biome.tier >= minTier) return { x: spot.x, y: spot.y, biome };
      if (!fallback) fallback = { x: spot.x, y: spot.y, biome };
    }
    return fallback;
  }

  function applyPhaseToLivingMons(phase) {
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      if (!m.alive) continue;
      const meta = metaList[i];
      const targetLevel = clamp(Math.round(m.baseLevel + phase.levelBonus), 1, MAX_MON_LEVEL);
      if (targetLevel > m.level) {
        const delta = targetLevel - m.level;
        m.level = targetLevel;
        if (Number.isFinite(m.maxHp) && Number.isFinite(m.hp) && m.hp === m.maxHp) {
          m.maxHp += delta * 4;
          m.hp = m.maxHp;
        }
      }
      meta.lastKnownPhaseBonus = phase.levelBonus;
      m.furious = phase.furious;
    }
  }

  function syncDangerPhase(elapsed, playerPos) {
    const phase = getDangerPhase(elapsed);
    applyPhaseToLivingMons(phase);

    if (phase.index <= highestPhaseReached) return phase;
    const antiFace = Math.max(220, Math.round(phase.sightPx * 0.9));

    for (let p = highestPhaseReached + 1; p <= phase.index; p++) {
      if (p === 1) {
        // Phase 1: Rocket raider squad in mid-tier zone.
        const anchor = findEscalationAnchor(playerPos, 2, antiFace);
        if (anchor) {
          const range = getTierLevelRange(anchor.biome, tierCfg.rank, false);
          trySpawnAt(anchor.x, anchor.y, {
            speciesId: pickFrom(ROCKET_POOL, rollRng),
            baseLevel: Math.min(MAX_MON_LEVEL, Math.max(18 + tierCurve.escalationOffset, range.minLv + 2)),
            role: 'rocket',
            speed: 50,
            biome: anchor.biome,
            phaseIndex: 1,
            phaseObj: phase,
            playerPos,
            antiFaceRadius: antiFace,
            spacing: Math.max(96, minSpacing * 0.4),
            ignoreStarterCap: true,
            eventKey: 'phase1_rocket',
          });
        }
      } else if (p === 2) {
        // Phase 2: Rampaging elite.
        const anchor = findEscalationAnchor(playerPos, 2, antiFace);
        if (anchor) {
          const range = getTierLevelRange(anchor.biome, tierCfg.rank, false);
          trySpawnAt(anchor.x, anchor.y, {
            speciesId: pickFrom(ELITE_POOL, rollRng),
            baseLevel: Math.min(MAX_MON_LEVEL, Math.max(26 + tierCurve.escalationOffset, range.maxLv)),
            role: 'elite',
            speed: 54,
            biome: anchor.biome,
            phaseIndex: 2,
            phaseObj: phase,
            playerPos,
            antiFaceRadius: antiFace,
            spacing: Math.max(96, minSpacing * 0.4),
            ignoreStarterCap: true,
            eventKey: 'phase2_elite',
          });
        }
      } else if (p === 3) {
        // Phase 3: Wandering Alpha Snorlax (slot 40).
        const anchor = findEscalationAnchor(playerPos, 2, antiFace);
        if (anchor) {
          trySpawnAt(anchor.x, anchor.y, {
            speciesId: 40,
            baseLevel: Math.min(MAX_MON_LEVEL, 38 + tierCurve.escalationOffset),
            role: 'alpha',
            isAlpha: true,
            speed: 48,
            biome: anchor.biome,
            phaseIndex: 3,
            phaseObj: phase,
            playerPos,
            antiFaceRadius: antiFace,
            spacing: Math.max(96, minSpacing * 0.4),
            ignoreStarterCap: true,
            eventKey: 'phase3_snorlax',
          });
        }
      } else if (p === 4) {
        // Phase 4: Wandering Alpha Dragonite (slot 44) + 2 Rocket sweepers.
        const dAnchor = findEscalationAnchor(playerPos, 2, antiFace);
        if (dAnchor) {
          trySpawnAt(dAnchor.x, dAnchor.y, {
            speciesId: 44,
            baseLevel: Math.min(MAX_MON_LEVEL, 42 + tierCurve.escalationOffset),
            role: 'alpha',
            isAlpha: true,
            speed: 56,
            biome: dAnchor.biome,
            phaseIndex: 4,
            phaseObj: phase,
            playerPos,
            antiFaceRadius: antiFace,
            spacing: Math.max(96, minSpacing * 0.4),
            ignoreStarterCap: true,
            eventKey: 'phase4_dragonite',
          });
        }
        for (let s = 1; s <= 2; s++) {
          const rAnchor = findEscalationAnchor(playerPos, 1, antiFace);
          if (rAnchor) {
            const range = getTierLevelRange(rAnchor.biome, tierCfg.rank, false);
            trySpawnAt(rAnchor.x, rAnchor.y, {
              speciesId: pickFrom(ROCKET_POOL, rollRng),
              baseLevel: Math.min(MAX_MON_LEVEL, Math.max(24 + tierCurve.escalationOffset, range.maxLv)),
              role: 'rocket',
              speed: 56,
              biome: rAnchor.biome,
              phaseIndex: 4,
              phaseObj: phase,
              playerPos,
              antiFaceRadius: antiFace,
              spacing: Math.max(96, minSpacing * 0.4),
              ignoreStarterCap: true,
              eventKey: `phase4_sweeper_${s}`,
            });
          }
        }
      }
    }

    highestPhaseReached = phase.index;
    return phase;
  }

  function alertMonstersBySound(originX, originY, baseRadiusPx, durationBase, requireProtectClear = true) {
    if (baseRadiusPx <= 0) return 0;
    if (requireProtectClear && protectLeft > 0) return 0;
    let alerted = 0;
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      if (!m.alive) continue;
      const meta = metaList[i];
      if (meta.reaggroCooldown > 0) continue;
      const dx = originX - m.x;
      const dy = originY - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist > baseRadiusPx) continue;
      const clear = hasLineOfSight(safeSurface, m.x, m.y, originX, originY);
      const effectiveRadius = clear ? baseRadiusPx : baseRadiusPx * NOISE_OCCLUSION_MULT;
      if (dist > effectiveRadius) continue;

      m.dir = vecToDir(dx, dy, m.dir);
      meta.targetX = originX;
      meta.targetY = originY;
      meta.investigateTimer = Math.max(meta.investigateTimer, durationBase);
      if (meta.state !== 'chase') {
        meta.state = 'alert';
        m.alertState = 'alert';
      }
      alerted++;
    }
    return alerted;
  }

  function noise(player, n = 0.5) {
    if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return 0;
    const intensity = Number.isFinite(n) ? clamp(n, 0, 2) : 0;
    if (intensity <= 0) return 0;
    const radiusPx = (2 + intensity * 8) * TILE_PX; // 0.5 -> 6 tiles (192px), 1.0 -> 10 tiles (320px)
    return alertMonstersBySound(player.x, player.y, radiusPx, 3.5 + intensity * 3.0, true);
  }

  function protect(seconds = 3) {
    const dur = Number.isFinite(seconds) ? Math.max(0, seconds) : 3;
    protectLeft = Math.max(protectLeft, dur);
    grassDist = 0;
    if (dur >= 0.5) {
      const applyCooldown = dur >= 1;
      for (let i = 0; i < mons.length; i++) {
        if (!mons[i].alive) continue;
        const meta = metaList[i];
        const wasTriggered = applyCooldown && i === lastTriggeredMonIndex;
        const wasPursuing = meta.state === 'chase' || meta.state === 'alert';
        if (wasTriggered || wasPursuing) {
          meta.state = 'return';
          mons[i].alertState = 'patrol';
          meta.chaseMemoryLeft = 0;
          meta.investigateTimer = 0;
          if (applyCooldown) {
            meta.reaggroCooldown = Math.max(meta.reaggroCooldown, POST_ESCAPE_COOLDOWN_SEC);
            mons[i].cooldownLeft = meta.reaggroCooldown;
          }
        }
      }
      if (applyCooldown) lastTriggeredMonIndex = -1;
    }
  }

  function canSeePlayer(mon, meta, playerPos, playerInGrass, phase) {
    const dx = playerPos.x - mon.x;
    const dy = playerPos.y - mon.y;
    const dist = Math.hypot(dx, dy);
    const grassPenalty = playerInGrass ? GRASS_SIGHT_PENALTY_TILES * TILE_PX : 0;
    const baseSight = Math.max(MIN_SIGHT_PX, phase.sightPx - grassPenalty);
    const effectiveSight = meta.state === 'chase' ? baseSight * 1.18 : baseSight;
    if (dist > effectiveSight) return false;

    if (meta.state !== 'chase' && dist > 16) {
      const f = dirToVec(mon.dir);
      const dot = (dx / dist) * f.x + (dy / dist) * f.y;
      const minCos = meta.state === 'alert' ? ALERT_VISION_HALF_COS : VISION_HALF_COS;
      if (dot < minCos) return false;
    }

    return hasLineOfSight(safeSurface, mon.x, mon.y, playerPos.x, playerPos.y);
  }

  function stepMonster(index, subDt, playerPos, playerInGrass, phase) {
    const m = mons[index];
    const meta = metaList[index];
    if (!m.alive) return;

    if (meta.reaggroCooldown > 0) {
      meta.reaggroCooldown = Math.max(0, meta.reaggroCooldown - subDt);
      m.cooldownLeft = meta.reaggroCooldown;
    }

    const sightActive = Boolean(playerPos) && protectLeft <= 0 && meta.reaggroCooldown <= 0;
    const seesPlayer = sightActive && canSeePlayer(m, meta, playerPos, playerInGrass, phase);

    if (seesPlayer) {
      meta.state = 'chase';
      m.alertState = 'chase';
      meta.targetX = playerPos.x;
      meta.targetY = playerPos.y;
      meta.chaseMemoryLeft = 2.5;
    } else if (meta.state === 'chase') {
      meta.chaseMemoryLeft = Math.max(0, meta.chaseMemoryLeft - subDt);
      if (meta.chaseMemoryLeft <= 0) {
        meta.state = 'return';
        m.alertState = 'patrol';
      }
    }

    const leashDist = Math.max(420, phase.sightPx * (meta.isAlpha ? 2.8 : 2.2));
    const distFromHome = Math.hypot(m.x - meta.homeX, m.y - meta.homeY);
    if ((meta.state === 'chase' || meta.state === 'alert') && distFromHome > leashDist && !seesPlayer) {
      meta.state = 'return';
      m.alertState = 'patrol';
      meta.chaseMemoryLeft = 0;
      meta.investigateTimer = 0;
    }

    const rageMult = phase.furious ? 1.15 : 1.0;

    if (meta.state === 'chase' || meta.state === 'alert') {
      const tx = meta.targetX;
      const ty = meta.targetY;
      const dx = tx - m.x;
      const dy = ty - m.y;
      const dist = Math.hypot(dx, dy);

      if (meta.state === 'alert') {
        meta.investigateTimer = Math.max(0, meta.investigateTimer - subDt);
        if (meta.investigateTimer <= 0 || dist <= 10) {
          meta.state = 'return';
          m.alertState = 'patrol';
          return;
        }
      }

      if (dist > 4) {
        const moveMult = meta.state === 'chase' ? 1.42 : 0.95;
        const stepLen = meta.speed * moveMult * phase.speedMult * rageMult * subDt;
        const vx = (dx / dist) * Math.min(dist, stepLen);
        const vy = (dy / dist) * Math.min(dist, stepLen);
        const res = moveWithSlide(safeSurface, m.x, m.y, vx, vy);
        if (res.moved) {
          m.dir = vecToDir(res.x - m.x, res.y - m.y, m.dir);
          m.x = res.x;
          m.y = res.y;
          meta.stuckTimer = 0;
        } else {
          m.dir = vecToDir(dx, dy, m.dir);
          meta.stuckTimer += subDt;
          if (meta.stuckTimer >= 1.2) {
            meta.stuckTimer = 0;
            meta.state = 'return';
            m.alertState = 'patrol';
            meta.chaseMemoryLeft = 0;
          }
        }
      } else if (meta.state === 'chase' && !seesPlayer) {
        meta.chaseMemoryLeft = Math.min(meta.chaseMemoryLeft, 0.3);
      }
      return;
    }

    if (meta.state === 'return') {
      const anchor = pointOnPingPong(meta.route, meta.segLens, meta.totalLen, meta.distAlong);
      const dx = anchor.x - m.x;
      const dy = anchor.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 6) {
        m.x = anchor.x;
        m.y = anchor.y;
        meta.state = 'patrol';
        m.alertState = 'patrol';
        meta.stuckTimer = 0;
        return;
      }
      const inExitZone = isNearAnyExit(exits, m.x, m.y, getExitClearRadius);
      const returnMult = inExitZone ? 1.25 : 1.0;
      const stepLen = meta.speed * returnMult * phase.speedMult * rageMult * subDt;
      const res = moveWithSlide(safeSurface, m.x, m.y, (dx / dist) * Math.min(dist, stepLen), (dy / dist) * Math.min(dist, stepLen));
      if (res.moved) {
        m.dir = vecToDir(res.x - m.x, res.y - m.y, m.dir);
        m.x = res.x;
        m.y = res.y;
        meta.stuckTimer = 0;
      } else {
        meta.stuckTimer += subDt;
        if (meta.stuckTimer >= 4.0) {
          m.x = anchor.x;
          m.y = anchor.y;
          meta.state = 'patrol';
          m.alertState = 'patrol';
          meta.stuckTimer = 0;
        }
      }
      return;
    }

    // Default 'patrol' along route (or gentle sentinel turn if 1-point route).
    if (meta.totalLen <= 0) {
      meta.gazeTimer += subDt;
      if (meta.gazeTimer >= 2.2) {
        meta.gazeTimer = 0;
        meta.gazeIdx = (meta.gazeIdx + 1) % 4;
        m.dir = PMD_DIRS[meta.gazeIdx * 2];
      }
      return;
    }

    const prevX = m.x;
    const prevY = m.y;
    meta.distAlong += meta.speed * phase.speedMult * rageMult * subDt;
    const next = pointOnPingPong(meta.route, meta.segLens, meta.totalLen, meta.distAlong);
    if (isWalkable(safeSurface, next.x, next.y)) {
      m.x = next.x;
      m.y = next.y;
      m.dir = vecToDir(m.x - prevX, m.y - prevY, m.dir);
    }
  }

  function step(player, dtSeconds = 0, elapsedSeconds) {
    const rawDt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
    const dt = Math.min(rawDt, FRAME_MAX_DT);

    if (Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0) {
      internalElapsed = elapsedSeconds;
    } else {
      internalElapsed += dt;
    }

    const validPlayer = player && Number.isFinite(player.x) && Number.isFinite(player.y);
    const playerPos = validPlayer ? { x: player.x, y: player.y } : null;
    const phase = syncDangerPhase(internalElapsed, playerPos);

    let moved = 0;
    let isTeleport = false;
    let playerSpeed = 0;
    const prevInGrass = lastInGrass;
    const inGrass = validPlayer ? isInGrass(safeSurface, player.x, player.y) : false;

    if (validPlayer) {
      if (lastPlayerX === null || lastPlayerY === null) {
        lastPlayerX = player.x;
        lastPlayerY = player.y;
      } else {
        moved = Math.hypot(player.x - lastPlayerX, player.y - lastPlayerY);
        lastPlayerX = player.x;
        lastPlayerY = player.y;
        if (moved > 0) {
          if (rawDt <= 0 || moved > TELEPORT_DIST_PX || moved / rawDt > TELEPORT_SPEED_PX) {
            isTeleport = true;
          } else {
            playerSpeed = moved / rawDt;
          }
        }
      }
      lastInGrass = inGrass;
    } else {
      lastInGrass = false;
    }

    if (!inGrass || !prevInGrass || isTeleport) {
      grassDist = 0;
    }

    if (protectLeft > 0) {
      protectLeft = Math.max(0, protectLeft - dt);
    }

    // Footstep hearing circle (§4.4 running = 2 tiles; §4.2 grass stealth halves noise).
    if (validPlayer && !isTeleport && moved > 0 && protectLeft <= 0) {
      const running = playerSpeed > WALK_SPEED_THRESHOLD;
      const footTiles = running ? RUN_HEAR_TILES : RUN_HEAR_TILES * 0.5;
      const grassMult = inGrass ? 0.5 : 1.0;
      alertMonstersBySound(player.x, player.y, footTiles * TILE_PX * grassMult, 2.2, true);
    }

    // Advance patrol AI in bounded substeps to prevent wall tunneling on large dt.
    if (dt > 0) {
      let rem = dt;
      while (rem > 1e-6) {
        const sub = Math.min(rem, SUBSTEP_MAX_DT);
        for (let i = 0; i < mons.length; i++) {
          stepMonster(i, sub, playerPos, inGrass, phase);
        }
        rem -= sub;
      }
    }

    if (!validPlayer || protectLeft > 0) {
      grassDist = 0;
      return null;
    }

    // 1. Visible patrol collision trigger.
    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      if (!m.alive) continue;
      if (metaList[i].reaggroCooldown > 0) continue;
      const radius = metaList[i].isAlpha ? ALPHA_TRIGGER_RADIUS : PATROL_TRIGGER_RADIUS;
      if (Math.hypot(player.x - m.x, player.y - m.y) < radius) {
        grassDist = 0;
        lastTriggeredMonIndex = i;
        return { mon: m, kind: 'patrol' };
      }
    }

    // 2. Tall-grass ambush trigger (ONLY when moving inside tall grass; standing never triggers).
    if (inGrass && prevInGrass && !isTeleport && moved > 0) {
      const chance =
        playerSpeed > SPRINT_SPEED_THRESHOLD
          ? GRASS_CHANCE_SPRINT
          : playerSpeed > WALK_SPEED_THRESHOLD
            ? GRASS_CHANCE_NORMAL
            : GRASS_CHANCE_WALK;
      grassDist += moved;
      while (grassDist >= GRASS_STEP_PX) {
        grassDist -= GRASS_STEP_PX;
        if (rollRng() < chance) {
          grassDist = 0;
          const biome = classifyZone(safeSurface, dropList, player.x, player.y);
          let id = pickWeighted(biome.grass, rollRng);
          const lv = clamp(rollBiomeLevel(biome, player.x, player.y, rollRng) + phase.levelBonus, 1, MAX_MON_LEVEL);
          const shinyRate = getShinyRate(biome.tier, false, phase, tierCfg.rank);
          const isShiny = rollRng() < shinyRate;
          // Consume rare roll after shiny roll so existing rank-1 4-roll RNG tests stay intact.
          const isRare = rollRng() < tierCfg.rareRate;
          if (isRare) {
            id = pickFrom(getRarePool(biome.key, tierCfg.rank), rollRng);
          }
          const mon = makeMon(id, lv);
          if (mon && typeof mon === 'object') {
            mon.x = Math.round(player.x);
            mon.y = Math.round(player.y);
            mon.alive = true;
            mon.dir = 'down';
            mon.zone = biome.name;
            mon.tier = biome.tier;
            mon.tierRank = tierCfg.rank;
            mon.tierName = tierCfg.name;
            mon.rare = isRare;
            mon.role = 'wild';
            mon.furious = phase.furious;
            mon.shiny = isShiny;
            mon.shinyRate = shinyRate;
            if (isShiny) applyShinyIvs(mon, rollRng);
          }
          return { mon, kind: 'grass' };
        }
      }
    }

    return null;
  }

  return { mons, step, protect, noise };
}
