import './raid28.css';
import { surface, drops } from './world28.js';
import { makeInterior } from './interiors28.js';
import { createLoot } from './loot28.js';
import { createPatrol } from './patrol28.js';
import { startBattle } from './battle.js';
import * as monApi from './mon.js';
import { itemUrl, playCue, playScene } from './media.js';
import { online } from './online29.js';
import { getTier } from './tiers33.js';

const drawMon = (...args) => monApi.drawMon?.(...args) ?? false;
const drawWalk = (...args) => monApi.drawWalk?.(...args) ?? false;
const getMonMeta = (id) => monApi.getMonMeta?.(id) ?? null;
const names = Array.isArray(monApi.names) ? monApi.names : [];
const getFieldMonSize = (id, opts) => (
  typeof monApi.getFieldMonSize === 'function'
    ? monApi.getFieldMonSize(id, opts)
    : { height: opts?.alpha ? 26 : 19, tier: 'medium', shadowRx: opts?.alpha ? 12 : 9, shadowRy: opts?.alpha ? 4.4 : 3.4, flying: false, alpha: Boolean(opts?.alpha) }
);
const drawMonShadow = (ctx, x, y, id, opts) => {
  if (typeof monApi.drawMonShadow === 'function') return monApi.drawMonShadow(ctx, x, y, id, opts);
  const fx = Math.round(x);
  const fy = Math.round(y);
  const rx = opts?.alpha ? 12 : 9;
  const ry = opts?.alpha ? 4.4 : 3.4;
  ctx.fillStyle = 'rgba(18, 28, 36, 0.24)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  return { fx, fy, rx, ry };
};

// Safe eager discovery for optional sibling modules (works in Vite whether absent/present, and in Node tests)
let PARTY_MOD = null;
try {
  const partyMods = import.meta.glob('./party29.js', { eager: true });
  PARTY_MOD = partyMods['./party29.js'] || Object.values(partyMods)[0] || null;
} catch {
  PARTY_MOD = null;
}

let ENCOUNTERS_MOD = null;
try {
  const encounterMods = import.meta.glob('./encounters35.js', { eager: true });
  ENCOUNTERS_MOD = encounterMods['./encounters35.js'] || Object.values(encounterMods)[0] || null;
} catch {
  ENCOUNTERS_MOD = null;
}

let TRAINER_MOD = null;
try {
  const trainerMods = import.meta.glob('./trainer38.js', { eager: true });
  TRAINER_MOD = trainerMods['./trainer38.js'] || Object.values(trainerMods)[0] || null;
} catch {
  TRAINER_MOD = null;
}

let DEBUG_MOD = null;
try {
  const debugMods = import.meta.glob('./debug38.js', { eager: true });
  DEBUG_MOD = debugMods['./debug38.js'] || Object.values(debugMods)[0] || null;
} catch {
  DEBUG_MOD = null;
}

const isDebugActive = () => Boolean(DEBUG_MOD?.debug38?.active);
const isSessionDebug = (session = rt) => Boolean(isDebugActive() || session?.isDebug);

const FOLLOWER_LAG_PX = 25.6; // 0.8 格 * 32px
const TRAIL_MIN_STEP_PX = 2;
const TRAIL_MAX_LEN_PX = 160;
const monMotionMap = new WeakMap();

function appendTrail(trail, x, y) {
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) >= TRAIL_MIN_STEP_PX) {
    trail.push({ x, y });
  }
  let total = 0;
  for (let i = trail.length - 1; i > 0; i--) {
    total += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
    if (total > TRAIL_MAX_LEN_PX && i > 1) {
      trail.splice(0, i - 1);
      break;
    }
  }
}

function sampleTrailLag(trail, lagPx, canWalk, team) {
  if (!trail || !trail.length) return null;
  if (trail.length === 1 || !(lagPx > 0)) return { x: trail[0].x, y: trail[0].y };
  let rem = lagPx;
  let pt = trail[0];
  let hitIdx = 0;
  for (let i = trail.length - 1; i > 0; i--) {
    const a = trail[i];
    const b = trail[i - 1];
    const seg = Math.hypot(a.x - b.x, a.y - b.y);
    if (seg >= rem && seg > 1e-4) {
      const k = rem / seg;
      pt = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      hitIdx = i;
      break;
    }
    rem -= seg;
  }
  if (typeof canWalk === 'function' && !canWalk(pt.x, pt.y, team)) {
    for (let j = hitIdx; j < trail.length; j++) {
      if (canWalk(trail[j].x, trail[j].y, team)) return { x: trail[j].x, y: trail[j].y };
    }
    return null;
  }
  return pt;
}

function resetFollowerTo(session, x, y, dir = 'down') {
  if (!session) return;
  session.playerTrail = [{ x, y }];
  session.follower = { x, y, dir: normalizeDir(dir), walkDist: 0, moving: false, idleT: 0 };
}

function updateMonMotion(mon, dt) {
  if (!mon || typeof mon !== 'object') return { dist: 0, moving: false };
  let rec = monMotionMap.get(mon);
  if (!rec) {
    rec = { x: Number(mon.x) || 0, y: Number(mon.y) || 0, dist: 0, moving: false, idleT: 0 };
    monMotionMap.set(mon, rec);
    return rec;
  }
  const mx = Number(mon.x) || 0;
  const my = Number(mon.y) || 0;
  const stepDist = Math.hypot(mx - rec.x, my - rec.y);
  rec.x = mx;
  rec.y = my;
  if (stepDist > 120) {
    rec.dist = 0;
    rec.moving = false;
    rec.idleT = 0;
  } else if (stepDist > 0.05) {
    rec.dist += stepDist;
    rec.moving = true;
    rec.idleT = 0;
  } else {
    rec.idleT += dt;
    if (rec.idleT > 0.12) rec.moving = false;
  }
  return rec;
}

function getMonMotion(mon) {
  if (!mon || typeof mon !== 'object') return { dist: 0, moving: false };
  return monMotionMap.get(mon) || { dist: 0, moving: false };
}

function drawFallbackFootRing(ctx, fx, fy) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 229, 138, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(fx, fy + 1, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const FORCE_FLEE_ITEM_IDS = new Set(['smoke', 'smoke_bomb', 'eject', 'eject_button']);

function createLockedBattleBag(realBag, itemsCatalog) {
  const src = realBag && typeof realBag === 'object' ? realBag : {};
  const isBlockedKey = (prop) => {
    if (typeof prop !== 'string') return false;
    if (FORCE_FLEE_ITEM_IDS.has(prop)) return true;
    return Boolean(itemsCatalog?.[prop]?.forceFlee);
  };
  return new Proxy(src, {
    get(target, prop, receiver) {
      if (isBlockedKey(prop)) return 0;
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (isBlockedKey(prop)) return false;
      return Reflect.has(target, prop);
    },
    ownKeys(target) {
      return Reflect.ownKeys(target).filter((k) => !isBlockedKey(k));
    },
    getOwnPropertyDescriptor(target, prop) {
      if (isBlockedKey(prop)) return undefined;
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
    set(target, prop, value, receiver) {
      if (isBlockedKey(prop)) return true;
      return Reflect.set(target, prop, value, receiver);
    },
    deleteProperty(target, prop) {
      if (isBlockedKey(prop)) return true;
      return Reflect.deleteProperty(target, prop);
    },
  });
}

const UNDERWORLD_KEY = 'cave:underworld';
const UW_GUARD_RADIUS = 28;
const UW_GUARD_SPEED = 38;
const UW_GUARD_ROAM = 48;
const UW_GUARD_POOLS = {
  mine_patrol: [19, 20, 27, 29],
  mine_sentry: [20, 27, 29, 30],
  river_patrol: [16, 17, 18, 22],
  river_guard: [17, 18, 22, 37],
  hub_sentinel: [25, 28, 32, 33],
  lab_patrol: [23, 24, 25, 31],
  shaft_sentry: [27, 28, 30, 32],
  ruin_warden: [25, 26, 28, 32],
  vault_guard: [26, 28, 30, 33],
  vault_boss: [26, 33, 35, 37],
  exit_guard: [21, 28, 30, 33],
};
const UW_ROLE_LABELS = {
  vault_boss: '金库首领',
  vault_guard: '秘库守卫',
  ruin_warden: '遗迹守卫',
  hub_sentinel: '岔心哨兵',
  exit_guard: '撤离守卫',
};

let lastRoomStart = null;
let roomSubUnsub = null;

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || 'r28');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h & 0x7fffffff) || 1;
}

function normalizeRank(rank) {
  return getTier(rank).rank;
}

// PE-027: Deterministic surface & underworld ground ball filtering (never mutates shared `surface`)
export const SURFACE_TOWN_BOUNDS = Object.freeze([
  Object.freeze({ name: 'north_qingxi', x0: 112 * 32, y0: 28 * 32, x1: 212 * 32, y1: 69 * 32 }),
  Object.freeze({ name: 'north_berry',  x0: 27 * 32,  y0: 125 * 32, x1: 79 * 32, y1: 170 * 32 }),
  Object.freeze({ name: 'south_mine',   x0: 218 * 32, y0: 121 * 32, x1: 275 * 32, y1: 165 * 32 }),
  Object.freeze({ name: 'south_port',   x0: 42 * 32,  y0: 224 * 32, x1: 112 * 32, y1: 270 * 32 }),
]);

const BALL_MIN_SPACING_PX = 10 * 32;
const BALL_MIN_COUNT = 26;
const BALL_MAX_COUNT = 36;
const UW_BALL_MAX_COUNT = 8;
const BALL_DOOR_CLEAR_HOME = 176;   // 5.5 tiles
const BALL_DOOR_CLEAR_BLDG = 160;   // 5.0 tiles
const BALL_DOOR_CLEAR_CAVE = 128;   // 4.0 tiles
const BALL_DROP_CLEAR_PX = 192;     // 6.0 tiles
const BALL_EXIT_CLEAR_PX = 192;     // 6.0 tiles
const BALL_EXIT_CLEAR_AB_PX = 128;  // 4.0 tiles for ability-gated rewards near ability exits

const FULL_HM_TEAM = Object.freeze([
  Object.freeze({ id: 44, dexId: 149, hp: 100, hm: 'surf', abilities: ['surf', 'fly', 'smash'] }),
  Object.freeze({ id: 28, dexId: 68, hp: 100, hm: 'smash', abilities: ['smash'] }),
]);

const ABILITY_BALL_RE = /^(b_island_|b_bell_fly|b_smash_|b_surf_|b_isle_twin|b_isle_atoll|b_isle_basalt)/;
const ROAD_MAP_RGB = Object.freeze([
  [214, 195, 130], // T_DIRT #d6c382
  [220, 227, 230], // T_STONE #dce3e6
  [188, 201, 212], // T_STONE_TILE #bcc9d4
  [196, 157, 90],  // T_BOARDWALK #c49d5a
  [176, 143, 74],  // T_BRIDGE #b08f4a
]);
const EDGE_MAP_RGB = Object.freeze([
  [44, 108, 59],   // T_TREE #2c6c3b
  [58, 143, 73],   // T_TALL_GRASS #3a8f49
]);

function makeSeededRng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbNearAny(r, g, b, palette, tol = 12) {
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    if (Math.abs(r - p[0]) + Math.abs(g - p[1]) + Math.abs(b - p[2]) <= tol) return true;
  }
  return false;
}

export function isAbilityRewardBall(ball) {
  if (!ball) return false;
  if (ball.need || ball.hm || ball.abilityReward) return true;
  return ABILITY_BALL_RE.test(String(ball.id || ''));
}

function abilityRewardGroup(ball) {
  const id = String(ball?.id || '');
  const need = String(ball?.need || ball?.hm || '');
  if (need === 'fly' || /^b_bell_fly/.test(id)) return 'fly';
  if (need === 'smash' || /^b_smash_/.test(id)) return 'smash';
  if (/^b_(island_|surf_)/.test(id)) return 'surf_core';
  return 'surf_outer';
}

function sampleTerrainGridFromSurface(surf) {
  if (!surf || typeof surf.map !== 'function' || typeof document === 'undefined') return null;
  const gridW = Math.round((surf.w || 10240) / 32);
  const gridH = Math.round((surf.h || 10240) / 32);
  if (gridW <= 0 || gridH <= 0 || gridW > 512 || gridH > 512) return null;
  try {
    const cvs = document.createElement('canvas');
    cvs.width = gridW;
    cvs.height = gridH;
    const ctx = cvs.getContext('2d', { willReadFrequently: true });
    if (!ctx || typeof ctx.getImageData !== 'function') return null;
    ctx.imageSmoothingEnabled = false;
    surf.map(ctx, gridW, gridH);
    const data = ctx.getImageData(0, 0, gridW, gridH).data;
    const roadMask = new Uint8Array(gridW * gridH);
    const edgeMask = new Uint8Array(gridW * gridH);
    for (let i = 0; i < gridW * gridH; i++) {
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (rgbNearAny(r, g, b, ROAD_MAP_RGB, 12)) roadMask[i] = 1;
      else if (rgbNearAny(r, g, b, EDGE_MAP_RGB, 12)) edgeMask[i] = 1;
    }
    return { w: gridW, h: gridH, roadMask, edgeMask };
  } catch {
    return null;
  }
}

function classifyBallTerrain(ball, surf, terrainInfo) {
  let isRoad = false;
  let isRoadCenter = false;
  let isWildPreferred = false;
  if (terrainInfo && ball) {
    const tx = clamp(Math.floor(ball.x / 32), 0, terrainInfo.w - 1);
    const ty = clamp(Math.floor(ball.y / 32), 0, terrainInfo.h - 1);
    const at = (x, y) => (x >= 0 && y >= 0 && x < terrainInfo.w && y < terrainInfo.h ? terrainInfo.roadMask[y * terrainInfo.w + x] : 0);
    const edgeAt = (x, y) => (x >= 0 && y >= 0 && x < terrainInfo.w && y < terrainInfo.h ? terrainInfo.edgeMask[y * terrainInfo.w + x] : 0);
    isRoad = at(tx, ty) === 1;
    if (isRoad) {
      let nRoad = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (at(tx + dx, ty + dy)) nRoad += 1;
      }
      isRoadCenter = nRoad >= 2;
    }
    let nearEdge = false;
    let nearRoad = false;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (edgeAt(tx + dx, ty + dy)) nearEdge = true;
        if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2 && at(tx + dx, ty + dy)) nearRoad = true;
      }
    }
    if (!isRoad && (nearEdge || nearRoad)) isWildPreferred = true;
  }
  if (!isWildPreferred && !isRoad && typeof surf?.grass === 'function' && ball) {
    for (const [dx, dy] of [[0, 0], [32, 0], [-32, 0], [0, 32], [0, -32]]) {
      if (surf.grass(ball.x + dx, ball.y + dy)) { isWildPreferred = true; break; }
    }
  }
  return { isRoad, isRoadCenter, isWildPreferred };
}

function shuffleWithRng(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function selectSurfaceBalls(candidateBalls, opts = {}) {
  if (!Array.isArray(candidateBalls) || !candidateBalls.length) return [];
  const surf = opts.surface || null;
  const seed = Number.isFinite(Number(opts.seed)) && Number(opts.seed) > 0
    ? Math.floor(Number(opts.seed))
    : hashSeed(String(opts.seed || 'r38'));
  const dropList = Array.isArray(opts.drops) ? opts.drops : [];
  const doorList = Array.isArray(opts.doors) ? opts.doors : (Array.isArray(surf?.doors) ? surf.doors : []);
  const exitList = Array.isArray(opts.exits) ? opts.exits : (Array.isArray(surf?.exits) ? surf.exits : []);
  const useTownBounds = opts.townBounds !== undefined
    ? opts.townBounds
    : ((surf?.w || 0) >= 10240 && (surf?.h || 0) >= 10240 ? SURFACE_TOWN_BOUNDS : []);
  const townBounds = Array.isArray(useTownBounds) ? useTownBounds : [];
  const minSpacing = Number.isFinite(opts.minSpacingPx) ? opts.minSpacingPx : BALL_MIN_SPACING_PX;
  const minCount = Number.isFinite(opts.minCount) ? opts.minCount : BALL_MIN_COUNT;
  const maxCount = Number.isFinite(opts.maxCount) ? opts.maxCount : BALL_MAX_COUNT;
  const span = Math.max(1, maxCount - minCount + 1);
  const targetCount = Number.isFinite(opts.targetCount)
    ? clamp(Math.floor(opts.targetCount), 0, maxCount)
    : (minCount + (hashSeed(`${seed}:ball_target`) % span));
  const terrainInfo = opts.terrainInfo !== undefined ? opts.terrainInfo : sampleTerrainGridFromSurface(surf);
  const rng = makeSeededRng(hashSeed(`${seed}:surface_balls`));

  // Canonical order guarantees identical results across multiplayer clients for the same seed
  const sorted = [...candidateBalls]
    .filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y))
    .sort((a, b) => {
      const ia = String(a.id || '');
      const ib = String(b.id || '');
      if (ia !== ib) return ia < ib ? -1 : 1;
      if (a.x !== b.x) return a.x - b.x;
      return a.y - b.y;
    });

  const abilityPool = [];
  const wildPreferred = [];
  const wildOther = [];
  const wildRoadEdge = [];

  for (const b of sorted) {
    const ab = isAbilityRewardBall(b);
    if (townBounds.some((tb) => b.x >= tb.x0 && b.x < tb.x1 && b.y >= tb.y0 && b.y < tb.y1)) continue;
    if (doorList.some((d) => {
      if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return false;
      const r = d.kind === 'cave' ? BALL_DOOR_CLEAR_CAVE : (d.kind === 'home' ? BALL_DOOR_CLEAR_HOME : BALL_DOOR_CLEAR_BLDG);
      return Math.hypot(b.x - d.x, b.y - d.y) < r;
    })) continue;
    if (dropList.some((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y) && Math.hypot(b.x - d.x, b.y - d.y) < BALL_DROP_CLEAR_PX)) continue;
    if (exitList.some((ex) => {
      if (!ex || !Number.isFinite(ex.x) || !Number.isFinite(ex.y)) return false;
      const r = ab && ex.need ? BALL_EXIT_CLEAR_AB_PX : BALL_EXIT_CLEAR_PX;
      return Math.hypot(b.x - ex.x, b.y - ex.y) < r;
    })) continue;
    if (typeof surf?.canWalk === 'function') {
      if (ab) {
        if (!surf.canWalk(b.x, b.y, FULL_HM_TEAM)) continue;
      } else if (!surf.canWalk(b.x, b.y, [])) {
        continue;
      }
    }
    const info = classifyBallTerrain(b, surf, terrainInfo);
    if (info.isRoadCenter) continue;
    if (ab) {
      abilityPool.push(b);
    } else if (info.isRoad) {
      wildRoadEdge.push(b);
    } else if (info.isWildPreferred) {
      wildPreferred.push(b);
    } else {
      wildOther.push(b);
    }
  }

  const chosen = [];
  const farEnough = (cand) => chosen.every((p) => Math.hypot(p.x - cand.x, p.y - cand.y) >= minSpacing);

  // Reserve a minority (up to 4: max 1 fly, 1 smash, 1 core surf/island, 1 outer surf island)
  const maxAbility = Math.min(4, Math.max(0, targetCount));
  const groups = { fly: [], smash: [], surf_core: [], surf_outer: [] };
  for (const b of abilityPool) groups[abilityRewardGroup(b)].push(b);
  for (const key of ['fly', 'smash', 'surf_core', 'surf_outer']) {
    if (chosen.length >= maxAbility) break;
    for (const b of shuffleWithRng(groups[key], rng)) {
      if (farEnough(b)) { chosen.push(b); break; }
    }
  }

  // Fill remaining slots preferring forest edges & side-trail verges over bare plains / road edges
  for (const bucket of [wildPreferred, wildOther, wildRoadEdge]) {
    for (const b of shuffleWithRng(bucket, rng)) {
      if (chosen.length >= targetCount) break;
      if (farEnough(b)) chosen.push(b);
    }
    if (chosen.length >= targetCount) break;
  }

  return chosen;
}

export function selectUnderworldBalls(candidateBalls, seed, opts = {}) {
  if (!Array.isArray(candidateBalls) || !candidateBalls.length) return [];
  const s = Number.isFinite(Number(seed)) && Number(seed) > 0
    ? Math.floor(Number(seed))
    : hashSeed(String(seed || 'r38'));
  const maxCount = Number.isFinite(opts.maxCount) ? opts.maxCount : UW_BALL_MAX_COUNT;
  const minSpacing = Number.isFinite(opts.minSpacingPx) ? opts.minSpacingPx : BALL_MIN_SPACING_PX;
  const sorted = [...candidateBalls]
    .filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y))
    .sort((a, b) => {
      const ia = String(a.id || '');
      const ib = String(b.id || '');
      if (ia !== ib) return ia < ib ? -1 : 1;
      if (a.x !== b.x) return a.x - b.x;
      return a.y - b.y;
    });
  const rng = makeSeededRng(hashSeed(`${s}:uw_balls`));
  const chosen = [];
  for (const b of shuffleWithRng(sorted, rng)) {
    if (chosen.length >= maxCount) break;
    if (chosen.every((p) => Math.hypot(p.x - b.x, p.y - b.y) >= minSpacing)) {
      chosen.push(b);
    }
  }
  return chosen;
}

function activeBalls(layer = rt?.layer) {
  if (!rt || !layer) return [];
  if (layer === surface) return Array.isArray(rt.surfaceBalls) ? rt.surfaceBalls : [];
  if (layer.scopeKey === UNDERWORLD_KEY || rt.activeDoorKind === 'cave') {
    return Array.isArray(rt.underworldBalls) ? rt.underworldBalls : [];
  }
  // Indoor non-cave rooms (home, shop, clinic, etc.) use container search only — zero ground pokeballs
  return [];
}

// PE-039: High-DPI drop map layout math (DPR capped at 3, single-pass crisp terrain & target-res labels)
export function clampDropDpr(rawDpr) {
  const n = Number(rawDpr);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return clamp(n, 1, 3);
}

export function computeDropMapLayout(vpW, vpH, worldW, worldH, zoom = 1, panX = 0, panY = 0, rawDpr = 1) {
  const cssW = Math.max(1, Math.round(Number(vpW) || 390));
  const cssH = Math.max(1, Math.round(Number(vpH) || cssW));
  const ww = Math.max(1, Number(worldW) || 10240);
  const wh = Math.max(1, Number(worldH) || 10240);
  const dpr = clampDropDpr(rawDpr);
  const backingW = Math.max(1, Math.round(cssW * dpr));
  const backingH = Math.max(1, Math.round(cssH * dpr));
  const effDprX = backingW / cssW;
  const effDprY = backingH / cssH;
  const fit = Math.min(cssW / ww, cssH / wh);
  const z = clamp(Number(zoom) || 1, 1, 5);
  const scale = fit * z;
  const mw = Math.max(1, Math.round(ww * scale));
  const mh = Math.max(1, Math.round(wh * scale));
  const rawPx = Number(panX) || 0;
  const rawPy = Number(panY) || 0;
  const ox = mw <= cssW ? Math.round((cssW - mw) / 2) : clamp(Math.round((cssW - mw) / 2 + rawPx), cssW - mw, 0);
  const oy = mh <= cssH ? Math.round((cssH - mh) / 2) : clamp(Math.round((cssH - mh) / 2 + rawPy), cssH - mh, 0);
  const clampedPanX = mw > cssW ? ox - Math.round((cssW - mw) / 2) : 0;
  const clampedPanY = mh > cssH ? oy - Math.round((cssH - mh) / 2) : 0;
  const physOx = Math.round(ox * effDprX);
  const physOy = Math.round(oy * effDprY);
  const physMw = Math.max(1, Math.round(mw * effDprX));
  const physMh = Math.max(1, Math.round(mh * effDprY));
  return {
    dpr,
    cssW,
    cssH,
    backingW,
    backingH,
    effDprX,
    effDprY,
    mw,
    mh,
    ox,
    oy,
    clampedPanX,
    clampedPanY,
    physOx,
    physOy,
    physMw,
    physMh,
  };
}

function ensureRoomStartSub() {
  if (roomSubUnsub || typeof online?.subscribe !== 'function') return;
  roomSubUnsub = online.subscribe(({ events, code }) => {
    if (!code || !Array.isArray(events)) return;
    for (const ev of events) {
      if (!ev || ev.type !== 'start' || !ev.data) continue;
      const dropId = typeof ev.data.dropId === 'string' ? ev.data.dropId : '';
      const startMs = Number.isFinite(Number(ev.data.startMs)) ? Number(ev.data.startMs) : 0;
      const rawSeed = Number(ev.data.seed);
      const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) & 0x7fffffff : 0;
      const rank = ev.data.rank != null ? normalizeRank(ev.data.rank) : null;
      lastRoomStart = { code: String(code), dropId, startMs, seed, rank, seq: ev.seq ?? null, pid: ev.pid ?? null };
    }
  });
}

ensureRoomStartSub();

function activeLayerExits(layer) {
  if (!layer) return [];
  if (layer === surface) return Array.isArray(surface.exits) ? surface.exits : [];
  return Array.isArray(layer.exits) ? layer.exits : [];
}

function currentLayerKey() {
  if (!rt) return 'surface';
  if (rt.layer === surface) return 'surface';
  return rt.layer?.scopeKey || interiorCacheKey(rt.activeDoor, surface.doors || []);
}

function materializeLayerGuards(layer, layerKey, seed, rank) {
  const specs = Array.isArray(layer?.guards) ? layer.guards : [];
  if (!specs.length || !host?.makeMon) return [];
  const tierCfg = getTier(rank);
  const out = [];
  for (let i = 0; i < specs.length; i++) {
    const g = specs[i];
    if (!g || !Number.isFinite(g.x) || !Number.isFinite(g.y)) continue;
    const role = String(g.role || 'mine_patrol');
    const pool = UW_GUARD_POOLS[role] || [20, 25, 27, 32];
    const h = hashSeed(`${seed}:${layerKey}:${g.id || i}`);
    const speciesId = pool[h % pool.length];
    const baseLv = Math.max(1, Math.round(Number(g.level) || 8));
    const bonus = tierCfg.rank === 3 ? 66 : tierCfg.rank === 2 ? 36 : 0;
    const lv = Math.min(tierCfg.maxLevel || 100, baseLv + bonus);
    const mon = host.makeMon(speciesId, lv);
    if (!mon) continue;
    const isBoss = role === 'vault_boss';
    const isVault = role === 'vault_guard' || role === 'ruin_warden' || role === 'exit_guard';
    const dirIdx = h % PMD_DIRS.length;
    out.push({
      ...mon,
      id: mon.id ?? speciesId,
      guardId: String(g.id || `${layerKey}:g:${i}`),
      role,
      boss: isBoss,
      isAlpha: isBoss,
      elite: isVault,
      label: UW_ROLE_LABELS[role] || '地下守卫',
      x: g.x,
      y: g.y,
      homeX: g.x,
      homeY: g.y,
      patrolAngle: ((h % 360) * Math.PI) / 180,
      patrolTimer: 1.5 + (h % 5) * 0.4,
      dir: PMD_DIRS[dirIdx],
      alive: true,
    });
  }
  return out;
}

function getLayerGuards(layer = rt?.layer) {
  if (!rt || !layer || layer === surface) return [];
  const key = layer.scopeKey || interiorCacheKey(rt.activeDoor, surface.doors || []);
  return rt.layerGuards?.get(key) || [];
}

function tryPlaceLabel(ctx, text, anchorX, anchorY, vw, vh, placed, {
  font = 'bold 9.5px sans-serif',
  padX = 6,
  boxH = 13,
  gap = 3,
  offsets = null,
} = {}) {
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width) + padX;
  const th = boxH;
  const cands = offsets || [
    [0, -(th / 2 + 8)],
    [0, th / 2 + 9],
    [tw / 2 + 8, 0],
    [-(tw / 2 + 8), 0],
    [tw / 2 + 6, -(th / 2 + 7)],
    [-(tw / 2 + 6), -(th / 2 + 7)],
    [tw / 2 + 6, th / 2 + 8],
    [-(tw / 2 + 6), th / 2 + 8],
    [0, -(th * 1.5 + 10)],
    [0, th * 1.5 + 11],
  ];
  for (const [ox, oy] of cands) {
    const cx = clamp(anchorX + ox, tw / 2 + 3, Math.max(tw / 2 + 3, vw - tw / 2 - 3));
    const cy = clamp(anchorY + oy, th / 2 + 3, Math.max(th / 2 + 3, vh - th / 2 - 3));
    const bx = cx - tw / 2;
    const by = cy - th / 2;
    let collide = false;
    for (const p of placed) {
      if (bx < p.x + p.w + gap && bx + tw + gap > p.x && by < p.y + p.h + gap && by + th + gap > p.y) {
        collide = true;
        break;
      }
    }
    if (!collide) {
      const box = { x: bx, y: by, w: tw, h: th, cx, cy };
      placed.push(box);
      return box;
    }
  }
  return null;
}

function drawRegionLabels(ctx, sx, sy, vw, vh, { minGapX = 48, minGapY = 14, onlyImportant = false, onlyTowns = false, placed: extPlaced = null, snap = (v) => v } = {}) {
  const list = Array.isArray(surface.regions) ? surface.regions : [];
  if (!list.length) return;
  const order = { town: 0, island: 1, zone: 2 };
  const sorted = [...list].sort((a, b) => (order[a.kind] ?? 3) - (order[b.kind] ?? 3));
  const placed = extPlaced || [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const r of sorted) {
    if (!r || !r.name || !Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
    if (onlyTowns && r.kind !== 'town') continue;
    if (onlyImportant && r.kind === 'zone') continue;
    const px = r.x * sx;
    const py = r.y * sy;
    if (px < 10 || px > vw - 10 || py < 8 || py > vh - 8) continue;
    const isTown = r.kind === 'town';
    const isIsland = r.kind === 'island';
    const font = isTown ? 'bold 10px "PingFang SC","Microsoft YaHei",sans-serif' : (isIsland ? 'bold 8.5px "PingFang SC","Microsoft YaHei",sans-serif' : '8px "PingFang SC","Microsoft YaHei",sans-serif');
    const padX = isTown ? 8 : 5;
    const boxH = isTown ? 14 : 11;
    const box = tryPlaceLabel(ctx, r.name, px, py, vw, vh, placed, {
      font,
      padX,
      boxH,
      gap: isTown ? 4 : 3,
      offsets: isTown
        ? [
          [0, boxH / 2 + 12],
          [0, -(boxH / 2 + 12)],
          [32, boxH / 2 + 10],
          [-32, boxH / 2 + 10],
          [32, -(boxH / 2 + 10)],
          [-32, -(boxH / 2 + 10)],
          [0, boxH * 1.5 + 16],
          [0, -(boxH * 1.5 + 16)],
          [44, 0],
          [-44, 0],
          [0, boxH * 2.5 + 18],
          [0, -(boxH * 2.5 + 18)],
        ]
        : isIsland
          ? [
            [0, boxH / 2 + 8],
            [0, -(boxH / 2 + 8)],
            [26, 0],
            [-26, 0],
            [24, -(boxH + 4)],
            [-24, -(boxH + 4)],
            [24, boxH + 4],
            [-24, boxH + 4],
          ]
          : [
            [0, 0],
            [0, -(boxH + 4)],
            [0, boxH + 4],
            [28, 0],
            [-28, 0],
            [22, -(boxH + 5)],
            [-22, -(boxH + 5)],
          ],
    });
    if (!box) continue;
    const bx = snap(box.x);
    const by = snap(box.y);
    const bw = snap(box.w);
    const bh = snap(box.h);
    if (isTown) {
      ctx.fillStyle = 'rgba(253,250,242,0.96)';
      ctx.strokeStyle = 'rgba(29,49,82,0.9)';
      ctx.lineWidth = 1.1;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#1d3152';
    } else if (isIsland) {
      ctx.fillStyle = 'rgba(220,244,255,0.92)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#134a66';
    } else {
      ctx.fillStyle = 'rgba(253,250,242,0.8)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#2b3e55';
    }
    ctx.font = font;
    ctx.fillText(r.name, snap(bx + bw / 2), snap(by + bh / 2 + 0.5));
  }
  ctx.restore();
}

const DOOR_RADIUS = 55;
const CONTAINER_RADIUS = 55; // ~1.7 tiles (32px * 1.7 = 54.4)
const BALL_RADIUS = 55;
const EXIT_RADIUS = 58;
const WALK_SPEED = 156;
const PROTECT_AFTER_BATTLE = 3;
const RAID_GUARD_KEY = 'poke-escape-aurora-r28-guard-v1';
const RESCUE_COOLDOWN_MS = 30 * 60 * 1000;
const PMD_DIRS = ['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left'];

const DANGER_PHASES = [
  { min: 0, idx: 0, name: '平静期', extraExitSec: 0 },
  { min: 480, idx: 1, name: '警觉期', extraExitSec: 0 },
  { min: 900, idx: 2, name: '林雾渐浓', extraExitSec: 0 },
  { min: 1320, idx: 3, name: '头目苏醒', extraExitSec: 5 },
  { min: 1800, idx: 4, name: '林湾狂潮', extraExitSec: 5 },
];

const NEED_LABELS = { surf: '冲浪', fly: '飞翔', smash: '碎岩' };
const NEED_DEX = {
  surf: new Set([7, 8, 9, 54, 55, 60, 61, 62, 72, 73, 79, 80, 86, 87, 90, 91, 98, 99, 116, 117, 118, 119, 120, 121, 129, 130, 131, 134, 138, 139, 140, 141, 149]),
  fly: new Set([6, 12, 16, 17, 18, 21, 22, 41, 42, 83, 142, 144, 145, 146, 149]),
  smash: new Set([28, 31, 34, 51, 56, 57, 62, 66, 67, 68, 74, 75, 76, 95, 111, 112, 127, 143]),
};

const SAFE_EL = (id) => (typeof document !== 'undefined' ? document.createElement(id) : null);

let host = null; // { state, items, makeMon, saveState, hideCamp, showCamp, onReturnCamp, toggleNight, toggleMusic, getMusicOn, getCreditsHtml }
let dropOv = null;
let raidRoot = null;
let dropMapOpen = false;
let raidActive = false;
let selectedDrop = null;

// Active raid runtime state
let rt = null;
let rafId = 0;
let lastFrameMs = 0;
let toastTimer = null;
let hudTick = 0;
let minimapTick = 0;
let keyBound = false;
let resizeBound = false;
let dmResizeObs = null;
let terrainCacheCanvas = null;
let terrainCacheLayer = null;
let terrainCacheNight = null;

const ui = {};
const dmUi = {};
const keys = new Set();
const joyVec = { x: 0, y: 0 };
let joyPointerId = null;
const miniState = { expanded: false, tapMode: 'mark', zoom: 1, panX: 0, panY: 0, pointerId: null, sx: 0, sy: 0, spx: 0, spy: 0, moved: false };
const dmState = { zoom: 1, panX: 0, panY: 0, ox: 0, oy: 0, mw: 0, mh: 0, pointerId: null, sx: 0, sy: 0, spx: 0, spy: 0, moved: false };
const COMPASS_8 = [
  { label: '东', arrow: '→' },
  { label: '东南', arrow: '↘' },
  { label: '南', arrow: '↓' },
  { label: '西南', arrow: '↙' },
  { label: '西', arrow: '←' },
  { label: '西北', arrow: '↖' },
  { label: '北', arrow: '↑' },
  { label: '东北', arrow: '↗' },
];

function getCompassDir(dx, dy) {
  const oct = Math.round((Math.atan2(dy, dx) * 4) / Math.PI);
  return COMPASS_8[((oct % 8) + 8) % 8];
}

function exitShortName(ex) {
  const nm = String(ex?.name || ex?.id || '撤离点');
  return nm.length > 8 ? nm.slice(0, 8) : nm;
}

function pickNearestExitTarget(px, py, team, { preferAvailable = true, layer = null } = {}) {
  const exits = activeLayerExits(layer || rt?.layer || surface);
  if (!exits.length) return null;
  let best = null;
  let bestD = Infinity;
  for (const ex of exits) {
    if (preferAvailable && ex.need && !hasFieldNeed(team, ex.need)) continue;
    const d = Math.hypot((ex.x || 0) - px, (ex.y || 0) - py);
    if (d < bestD) { bestD = d; best = ex; }
  }
  if (!best && preferAvailable) {
    return pickNearestExitTarget(px, py, team, { preferAvailable: false, layer: layer || rt?.layer || surface });
  }
  if (!best) return null;
  return {
    id: best.id || `exit_${best.x}_${best.y}`,
    x: best.x,
    y: best.y,
    name: best.name || best.id || '撤离点',
    kind: 'exit',
    need: best.need || '',
  };
}

function cycleExitTarget() {
  if (!rt) return;
  const exits = activeLayerExits(rt.layer);
  if (!exits.length) return;
  const curIdx = exits.findIndex((ex) => rt.target?.kind === 'exit' && String(rt.target.id) === String(ex.id));
  const next = exits[(curIdx + 1) % exits.length];
  rt.target = {
    id: next.id || `exit_${next.x}_${next.y}`,
    x: next.x,
    y: next.y,
    name: next.name || next.id || '撤离点',
    kind: 'exit',
    need: next.need || '',
  };
  syncNavGuide();
  renderExpandedBar();
  drawMinimap();
  const tiles = Math.round(Math.hypot(next.x - rt.player.x, next.y - rt.player.y) / 32);
  const c = getCompassDir(next.x - rt.player.x, next.y - rt.player.y);
  toast(`已标记目标：${rt.target.name}（${c.arrow}${c.label} ${tiles}格）`);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function getDangerPhase(elapsed) {
  let cur = DANGER_PHASES[0];
  for (const p of DANGER_PHASES) {
    if (elapsed >= p.min) cur = p;
  }
  return cur;
}

function scoreTier(score) {
  if (score >= 1000) return { key: 'master', label: '终局大师', cls: 'is-master' };
  if (score >= 600) return { key: 'adv', label: '进阶高危', cls: 'is-adv' };
  if (score >= 300) return { key: 'valid', label: '基础有效', cls: 'is-valid' };
  return { key: 'run', label: '匆匆撤离', cls: '' };
}

function vecToDir(vx, vy) {
  const oct = Math.round((Math.atan2(vx, vy) * 4) / Math.PI);
  return PMD_DIRS[((oct % 8) + 8) % 8];
}

function normalizeDir(dir) {
  if (typeof dir !== 'string' || !dir) return 'down';
  const clean = dir.replace('_', '-').toLowerCase();
  if (PMD_DIRS.includes(clean)) return clean;
  if (clean === 'e') return 'right';
  if (clean === 'w') return 'left';
  if (clean === 'n') return 'up';
  if (clean === 's') return 'down';
  if (clean === 'ne') return 'up-right';
  if (clean === 'nw') return 'up-left';
  if (clean === 'se') return 'down-right';
  if (clean === 'sw') return 'down-left';
  return 'down';
}

function heroMon() {
  if (!host?.state?.team?.length) return null;
  const idx = clamp(host.state.activeIdx || 0, 0, host.state.team.length - 1);
  return host.state.team[idx] || host.state.team[0];
}

function cloneDeep(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(cloneDeep);
  const out = {};
  for (const [k, val] of Object.entries(v)) out[k] = cloneDeep(val);
  return out;
}

function writeRaidGuard(payload) {
  if (isSessionDebug()) return;
  try {
    localStorage.setItem(RAID_GUARD_KEY, JSON.stringify(payload));
  } catch { /* ignore storage errors */ }
}

function clearRaidGuard() {
  if (isSessionDebug()) return;
  try {
    localStorage.removeItem(RAID_GUARD_KEY);
  } catch { /* ignore */ }
}

function snapshotCampState(s, runsDelta = 0) {
  const snap = {
    gold: Number.isFinite(s.gold) ? Math.max(0, Math.floor(s.gold)) : 0,
    night: Boolean(s.night),
    stash: cloneDeep(s.stash || {}),
    bag: cloneDeep(s.bag || {}),
    team: cloneDeep(s.team || []),
    box: cloneDeep(s.box || []),
    activeIdx: Number.isInteger(s.activeIdx) ? Math.max(0, s.activeIdx) : 0,
    lastRescueAt: Number.isFinite(s.lastRescueAt) ? s.lastRescueAt : 0,
    stats: {
      ...cloneDeep(s.stats || {}),
      runs: ((s.stats && s.stats.runs) || 0) + runsDelta,
    },
  };
  if (s.home32 !== undefined && s.home32 !== null && typeof s.home32 === 'object') {
    snap.home32 = cloneDeep(s.home32);
  }
  if (Array.isArray(s.badges)) {
    snap.badges = cloneDeep(s.badges);
  }
  if (Array.isArray(s.badgeRecords)) {
    snap.badgeRecords = cloneDeep(s.badgeRecords);
  }
  return snap;
}

function syncRaidGuardMeta() {
  if (!rt || !rt.preCamp || isSessionDebug(rt)) return;
  writeRaidGuard({
    active: true,
    startedAt: rt.startedAt,
    dropId: rt.dropId,
    rank: rt.rank,
    seed: rt.seed,
    elapsed: Math.floor(rt.elapsed),
    score: rt.score,
    openedNodes: [...rt.openedNodeIds],
    preCamp: rt.preCamp,
  });
}

function monBattleScore(mon) {
  const role = String(mon?.role || '').toLowerCase();
  if (role === 'alpha' || role === 'boss' || mon?.boss || mon?.isAlpha) return { pts: 180, normal: false };
  if (role === 'elite' || role === 'rocket' || mon?.elite) return { pts: 70, normal: false };
  return { pts: 25, normal: true };
}

function buildCaughtMon(enemy, origMon) {
  const id = enemy?.id ?? origMon?.id ?? 0;
  const level = Math.max(1, Math.round(Number(enemy?.level ?? origMon?.level ?? 5) || 5));
  const fallback = host.makeMon(id, level);
  const src = { ...fallback, ...(origMon || {}), ...(enemy || {}) };
  const maxHp = Math.max(1, Math.round(Number(enemy?.maxHp ?? origMon?.maxHp ?? fallback.maxHp) || fallback.maxHp));
  const hpRaw = Number.isFinite(enemy?.hp) ? enemy.hp : (Number.isFinite(origMon?.hp) ? origMon.hp : maxHp);
  const caught = {
    ...src,
    id,
    name: enemy?.name || origMon?.name || fallback.name,
    level,
    maxHp,
    hp: clamp(Math.round(hpRaw), 1, maxHp),
    caughtInCurrentRun: true,
  };
  if (enemy?.status !== undefined) caught.status = enemy.status;
  else if (origMon?.status !== undefined) caught.status = origMon.status;
  if (Array.isArray(enemy?.moves)) caught.moves = cloneDeep(enemy.moves);
  else if (Array.isArray(origMon?.moves)) caught.moves = cloneDeep(origMon.moves);
  if (Array.isArray(enemy?.types)) caught.types = [...enemy.types];
  else if (Array.isArray(origMon?.types)) caught.types = [...origMon.types];
  if (enemy?.ivs && typeof enemy.ivs === 'object') caught.ivs = { ...enemy.ivs };
  else if (origMon?.ivs && typeof origMon.ivs === 'object') caught.ivs = { ...origMon.ivs };
  if (caught.shiny || caught.isShiny) {
    caught.shiny = true;
    caught.isShiny = true;
  }
  return caught;
}

function interiorCacheKey(door, allDoors = []) {
  const kind = String(door?.kind || 'home');
  if (kind === 'cave') return UNDERWORLD_KEY;
  const doorId = String(door?.id || kind || 'room_default');
  return `${kind}:${doorId}`;
}

function findInteriorSpawn(interior, door, team) {
  const returns = Array.isArray(interior?.returns) ? interior.returns : [];
  const ret = returns.find((r) => String(r?.doorId) === String(door?.id));
  if (ret && Number.isFinite(ret.x) && Number.isFinite(ret.y)) {
    const isTop = ret.y < (interior.h || 480) / 2;
    const offsets = isTop
      ? [[0, 32], [0, -32], [-32, 0], [32, 0], [0, 0]]
      : [[0, -32], [0, 32], [-32, 0], [32, 0], [0, 0]];
    for (const [dx, dy] of offsets) {
      const tx = ret.x + dx;
      const ty = ret.y + dy;
      if (tx < 12 || ty < 12 || tx > (interior.w || 640) - 12 || ty > (interior.h || 480) - 12) continue;
      if (typeof interior.canWalk !== 'function' || interior.canWalk(tx, ty, team)) {
        return { x: tx, y: ty };
      }
    }
    return { x: ret.x, y: ret.y };
  }
  if (Number.isFinite(interior?.spawn?.x) && Number.isFinite(interior?.spawn?.y)) {
    return { x: interior.spawn.x, y: interior.spawn.y };
  }
  return { x: (interior?.w || 512) / 2, y: (interior?.h || 384) - 64 };
}

function resolvePendingCaptureStatus() {
  if (!rt || !rt.pendingCapture) return false;
  const mon = rt.pendingCapture;
  const joined = host.state.team.includes(mon);
  const packed = Array.isArray(rt.loot?.captured) && rt.loot.captured.includes(mon);
  if (joined || packed || rt.releaseConfirmed) {
    rt.pendingCapture = null;
    rt.releaseConfirmed = false;
    return false;
  }
  return true;
}

function cloneDict(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
  }
  return out;
}

function diffDict(after, before) {
  const out = {};
  const keysSet = new Set([...Object.keys(after || {}), ...Object.keys(before || {})]);
  for (const k of keysSet) {
    const d = (after?.[k] || 0) - (before?.[k] || 0);
    if (d > 0) out[k] = d;
  }
  return out;
}

function hasFieldNeed(team, need) {
  if (!need) return true;
  const dexSet = NEED_DEX[need];
  for (const m of team || []) {
    if (!m || m.hp <= 0) continue;
    if (m.need === need || m.fieldMove === need || m.transport === need) return true;
    if (Array.isArray(m.abilities) && m.abilities.includes(need)) return true;
    if (Array.isArray(m.skills) && m.skills.includes(need)) return true;
    const meta = getMonMeta(m.id);
    if (meta && dexSet?.has(meta.dexId)) return true;
  }
  return false;
}

function safeCapture(el, pointerId) {
  try { el?.setPointerCapture?.(pointerId); } catch { /* ignore */ }
}

function toast(msg, ms = 1900) {
  if (!ui.toast) return;
  ui.toast.textContent = String(msg || '');
  ui.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (ui.toast) ui.toast.hidden = true; }, ms);
}

function addScore(n, bucket = 'loot') {
  if (!rt) return;
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return;
  rt.score += Math.round(v);
  rt.scoreParts[bucket] = (rt.scoreParts[bucket] || 0) + Math.round(v);
  syncScoreBar();
}

function emitNoise(n) {
  if (!rt || rt.layer !== surface) return;
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return;
  rt.patrol?.noise?.(rt.player, v);
}

function ensureWindowResizeBound() {
  if (resizeBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  resizeBound = true;
  const handleViewportChange = () => {
    if (dropMapOpen) renderDropMap();
    if (raidActive && rt) {
      updateCanvasSize();
      syncMiniTransform();
      renderRaid();
      drawMinimap();
    }
  };
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', () => setTimeout(handleViewportChange, 60));
}

function ensureDropDom() {
  if (dropOv) return;
  dropOv = SAFE_EL('section');
  dropOv.className = 'r28-drop-ov';
  dropOv.hidden = true;
  dropOv.innerHTML = `
    <div class="r28-dm-head">
      <span class="r28-dm-title">选择探险落点 · 翠叶林湾</span>
      <div class="r28-dm-actions">
        <span class="r28-pill r28-tier-pill" id="r28-dm-tier">新芽级</span>
        <button type="button" class="r28-btn" id="r28-dm-time">白天</button>
        <button type="button" class="r28-panel-close" id="r28-dm-close" aria-label="关闭">×</button>
      </div>
    </div>
    <div class="r28-dm-legend">
      <span><i class="r28-dot drop"></i>出生点</span>
      <span><i class="r28-dot ext"></i>撤离点</span>
      <span><i class="r28-dot door"></i>建筑入口</span>
      <span><i class="r28-dot cave"></i>洞穴口</span>
    </div>
    <div class="r28-dm-body">
      <div class="r28-dm-vp" id="r28-dm-vp">
        <canvas class="r28-dm-cvs" id="r28-dm-cvs" width="420" height="420"></canvas>
        <div class="r28-dm-tools">
          <button type="button" class="r28-mini-tool" id="r28-dm-zin" aria-label="放大">+</button>
          <button type="button" class="r28-mini-tool" id="r28-dm-zout" aria-label="缩小">−</button>
          <button type="button" class="r28-mini-tool" id="r28-dm-zrst">1:1</button>
        </div>
      </div>
      <div class="r28-dm-side">
        <div class="r28-dm-intel" id="r28-dm-intel"></div>
        <div class="r28-dm-quick" id="r28-dm-quick"></div>
        <div class="r28-dm-foot">
          <div class="r28-dm-sel">
            <strong id="r28-dm-name">出生点</strong>
            <small id="r28-dm-meta">撤离需到达黄色撤离点读条</small>
          </div>
          <button type="button" class="r28-dm-go" id="r28-dm-go">确认出发</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(dropOv);
  dmUi.tier = dropOv.querySelector('#r28-dm-tier');
  dmUi.time = dropOv.querySelector('#r28-dm-time');
  dmUi.close = dropOv.querySelector('#r28-dm-close');
  dmUi.vp = dropOv.querySelector('#r28-dm-vp');
  dmUi.cvs = dropOv.querySelector('#r28-dm-cvs');
  dmUi.ctx = dmUi.cvs.getContext('2d');
  dmUi.zin = dropOv.querySelector('#r28-dm-zin');
  dmUi.zout = dropOv.querySelector('#r28-dm-zout');
  dmUi.zrst = dropOv.querySelector('#r28-dm-zrst');
  dmUi.intel = dropOv.querySelector('#r28-dm-intel');
  dmUi.quick = dropOv.querySelector('#r28-dm-quick');
  dmUi.name = dropOv.querySelector('#r28-dm-name');
  dmUi.meta = dropOv.querySelector('#r28-dm-meta');
  dmUi.go = dropOv.querySelector('#r28-dm-go');

  dmUi.close.addEventListener('click', closeRaid28Map);
  dmUi.time.addEventListener('click', () => {
    host?.toggleNight?.();
    syncDropQuick();
    renderDropMap();
  });
  dmUi.zin?.addEventListener('click', (e) => {
    e.stopPropagation();
    dmState.zoom = clamp(dmState.zoom * 1.35, 1, 5);
    renderDropMap();
  });
  dmUi.zout?.addEventListener('click', (e) => {
    e.stopPropagation();
    dmState.zoom = clamp(dmState.zoom / 1.35, 1, 5);
    if (dmState.zoom <= 1.01) { dmState.zoom = 1; dmState.panX = 0; dmState.panY = 0; }
    renderDropMap();
  });
  dmUi.zrst?.addEventListener('click', (e) => {
    e.stopPropagation();
    dmState.zoom = 1;
    dmState.panX = 0;
    dmState.panY = 0;
    renderDropMap();
  });
  dmUi.go.addEventListener('click', () => {
    const d = selectedDrop || drops[0];
    if (d) confirmDropStart(d);
  });

  // Add zoom controls via wheel on drop map
  dmUi.vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    dmState.zoom = clamp(dmState.zoom * (e.deltaY < 0 ? 1.2 : 0.84), 1, 5);
    renderDropMap();
  }, { passive: false });
  dmUi.vp.addEventListener('pointerdown', (e) => {
    if (e.target?.closest?.('.r28-dm-tools')) return;
    dmState.pointerId = e.pointerId;
    dmState.sx = e.clientX;
    dmState.sy = e.clientY;
    dmState.spx = dmState.panX;
    dmState.spy = dmState.panY;
    dmState.moved = false;
    safeCapture(dmUi.vp, e.pointerId);
  });
  dmUi.vp.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dmState.pointerId) return;
    const dx = e.clientX - dmState.sx;
    const dy = e.clientY - dmState.sy;
    if (Math.hypot(dx, dy) > 6) dmState.moved = true;
    dmState.panX = dmState.spx + dx;
    dmState.panY = dmState.spy + dy;
    renderDropMap();
  });
  dmUi.vp.addEventListener('pointerup', (e) => {
    if (e.pointerId !== dmState.pointerId) return;
    dmState.pointerId = null;
    if (dmState.moved) return;
    const rect = dmUi.cvs.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mw = dmState.mw || rect.width;
    const mh = dmState.mh || rect.height;
    const ox = dmState.mw ? dmState.ox : 0;
    const oy = dmState.mh ? dmState.oy : 0;
    const wx = (((e.clientX - rect.left) - ox) / mw) * surface.w;
    const wy = (((e.clientY - rect.top) - oy) / mh) * surface.h;
    let best = drops[0];
    let bestD = Infinity;
    for (const d of drops) {
      const dist = Math.hypot(wx - d.x, wy - d.y);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    if (best) {
      selectedDrop = best;
      syncDropQuick();
      renderDropMap();
    }
  });
  dmUi.vp.addEventListener('pointercancel', () => { dmState.pointerId = null; });
  if (!dmResizeObs && typeof ResizeObserver !== 'undefined') {
    dmResizeObs = new ResizeObserver(() => {
      if (dropMapOpen) renderDropMap();
    });
    dmResizeObs.observe(dmUi.vp);
  }
  ensureWindowResizeBound();
}

function getDropRiskMeta(drop) {
  const r = String(drop?.risk || '').trim();
  const t = String(drop?.tier || '').toLowerCase();
  if (r === '高' || t === 'high') return { label: '高危', cls: 'is-high' };
  if (r === '中' || t === 'mid' || t === 'medium') return { label: '中危', cls: 'is-mid' };
  return { label: '低危', cls: 'is-low' };
}

function pickDropIntel(drop) {
  const team = host?.state?.team || [];
  const exits = Array.isArray(surface.exits) ? surface.exits : [];
  const doors = Array.isArray(surface.doors) ? surface.doors : [];
  const regions = Array.isArray(surface.regions) ? surface.regions : [];
  const distOf = (p) => Math.hypot((p.x || 0) - drop.x, (p.y || 0) - drop.y);

  const normalExits = exits
    .filter((ex) => !ex.need)
    .map((ex) => ({ ...ex, dist: distOf(ex) }))
    .sort((a, b) => a.dist - b.dist);
  const specialExits = exits
    .filter((ex) => Boolean(ex.need))
    .map((ex) => ({ ...ex, dist: distOf(ex), ok: hasFieldNeed(team, ex.need) }))
    .sort((a, b) => a.dist - b.dist);

  const nearTown = regions
    .filter((r) => r && r.kind === 'town')
    .map((r) => ({ ...r, dist: distOf(r) }))
    .sort((a, b) => a.dist - b.dist)[0] || null;
  const nearCave = doors
    .filter((d) => d && d.kind === 'cave')
    .map((d) => ({ ...d, dist: distOf(d) }))
    .sort((a, b) => a.dist - b.dist)[0] || null;
  const nearBldg = doors
    .filter((d) => d && d.kind !== 'cave')
    .map((d) => ({ ...d, dist: distOf(d) }))
    .sort((a, b) => a.dist - b.dist)[0] || null;

  return {
    normalExits: normalExits.slice(0, 2),
    specialExit: specialExits[0] || null,
    nearTown,
    nearCave,
    nearBldg,
  };
}

function fmtRel(drop, target) {
  if (!drop || !target) return '--';
  const tiles = Math.round(Math.hypot((target.x || 0) - drop.x, (target.y || 0) - drop.y) / 32);
  const c = getCompassDir((target.x || 0) - drop.x, (target.y || 0) - drop.y);
  return `${c.arrow}${c.label} ${tiles}格`;
}

function renderDropIntel(drop) {
  if (!dmUi.intel || !drop) return;
  const tierCfg = getTier(host?.rank ?? host?.state?.rank ?? 1);
  const risk = getDropRiskMeta(drop);
  const zoneName = surface.zone?.(drop.x, drop.y) || '翠叶林湾';
  const intel = pickDropIntel(drop);
  const rarePct = `${Math.round((tierCfg.rareRate || 0) * 100)}%`;
  const lootPct = `${Math.round((tierCfg.lootRate || 0) * 100)}%`;
  const shinyDenom = tierCfg.shinyRate > 0 ? Math.round(1 / tierCfg.shinyRate) : 1024;
  const nightTxt = host?.state?.night ? '夜间（警戒更高）' : '白天（视野清晰）';
  const roomTxt = online?.code ? `房间 ${online.code}` : '单人远征';

  const bldgTxt = intel.nearBldg ? `${intel.nearBldg.name || intel.nearBldg.kind}（${fmtRel(drop, intel.nearBldg)}）` : '暂无';
  const caveTxt = intel.nearCave ? `${intel.nearCave.name || '洞穴口'}（${fmtRel(drop, intel.nearCave)}）` : '暂无';
  const townTxt = intel.nearTown ? `${intel.nearTown.name}（${fmtRel(drop, intel.nearTown)}）` : zoneName;

  const exitRows = [];
  if (intel.normalExits[0]) {
    const e0 = intel.normalExits[0];
    exitRows.push(`<div class="r28-dm-row"><span class="r28-dm-tag ok">主撤</span><strong>${e0.name || e0.id}</strong><span class="r28-dm-dist">${fmtRel(drop, e0)} · ${Number(e0.seconds) || 12}s</span></div>`);
  }
  if (intel.normalExits[1]) {
    const e1 = intel.normalExits[1];
    exitRows.push(`<div class="r28-dm-row"><span class="r28-dm-tag">备选</span><strong>${e1.name || e1.id}</strong><span class="r28-dm-dist">${fmtRel(drop, e1)} · ${Number(e1.seconds) || 12}s</span></div>`);
  }
  if (intel.specialExit) {
    const es = intel.specialExit;
    const nd = NEED_LABELS[es.need] || es.need;
    exitRows.push(`<div class="r28-dm-row"><span class="r28-dm-tag ${es.ok ? 'sp' : 'miss'}">${nd}</span><strong>${es.name || es.id}</strong><span class="r28-dm-dist">${fmtRel(drop, es)} · ${es.ok ? '可用' : '缺宠'}</span></div>`);
  }

  dmUi.intel.innerHTML = `
    <div class="r28-dm-card">
      <div class="r28-dm-card-head">
        <span>地形与难度 · ${zoneName}</span>
        <span class="r28-dm-risk ${risk.cls}">${risk.label}</span>
      </div>
      <div class="r28-dm-stats">
        <span>档位 <b>${tierCfg.name}</b>(≤Lv.${tierCfg.maxLevel})</span>
        <span>${nightTxt}</span>
        <span>稀有 <b>${rarePct}</b></span>
        <span>掉落 <b>+${lootPct}</b></span>
        <span>闪光 <b>1/${shinyDenom}</b></span>
        <span>${roomTxt}</span>
      </div>
      ${drop.note ? `<div class="r28-dm-note">${drop.note}</div>` : ''}
    </div>
    <div class="r28-dm-card">
      <div class="r28-dm-card-head"><span>邻近地标</span><small>双指/滚轮或右上角缩放看全图</small></div>
      <div class="r28-dm-row"><span class="r28-dm-tag town">城镇</span><strong>${townTxt}</strong></div>
      <div class="r28-dm-row"><span class="r28-dm-tag">建筑</span><strong>${bldgTxt}</strong></div>
      <div class="r28-dm-row"><span class="r28-dm-tag cave">地下</span><strong>${caveTxt}</strong></div>
    </div>
    <div class="r28-dm-card">
      <div class="r28-dm-card-head"><span>撤离方案</span><small>需入圈读条</small></div>
      ${exitRows.join('')}
    </div>
  `;
}

function syncDropQuick() {
  if (!dmUi.quick) return;
  dmUi.quick.innerHTML = '';
  for (const d of drops) {
    const b = SAFE_EL('button');
    b.type = 'button';
    b.className = `r28-btn${selectedDrop?.id === d.id ? ' is-selected' : ''}`;
    b.textContent = d.name || d.id;
    b.addEventListener('click', () => {
      selectedDrop = d;
      syncDropQuick();
      renderDropMap();
    });
    dmUi.quick.appendChild(b);
  }
  const cur = selectedDrop || drops[0];
  const tierCfg = getTier(host?.rank ?? host?.state?.rank ?? 1);
  if (dmUi.tier) {
    dmUi.tier.textContent = tierCfg.name;
    dmUi.tier.className = `r28-pill r28-tier-pill tier-${tierCfg.rank}`;
  }
  dmUi.name.textContent = cur?.name || '出生点';
  const zoneName = cur ? (surface.zone?.(cur.x, cur.y) || '') : '';
  const nearExit = cur ? pickNearestExitTarget(cur.x, cur.y, host?.state?.team || [], { layer: surface }) : null;
  let exitHint = '';
  if (nearExit) {
    exitHint = ` · 主撤 ${nearExit.name}(${fmtRel(cur, nearExit)})`;
  }
  const roomHint = online?.code ? ` · 房${online.code}` : '';
  dmUi.meta.textContent = `${zoneName ? zoneName : '翠叶林湾'} · ${tierCfg.name}${roomHint}${exitHint}`;
  dmUi.time.textContent = host?.state?.night ? '夜晚' : '白天';
  dmUi.time.classList.toggle('is-selected', Boolean(host?.state?.night));
  if (cur) renderDropIntel(cur);
}

function renderDropMap() {
  if (!dmUi.cvs || !dmUi.ctx) return;
  const vpW = dmUi.vp.clientWidth || window.innerWidth || 390;
  const vpH = dmUi.vp.clientHeight || Math.min(vpW, Math.max(240, (window.innerHeight || 720) * 0.46));
  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  const layout = computeDropMapLayout(vpW, vpH, surface.w, surface.h, dmState.zoom, dmState.panX, dmState.panY, rawDpr);
  if (dmUi.cvs.width !== layout.backingW || dmUi.cvs.height !== layout.backingH) {
    dmUi.cvs.width = layout.backingW;
    dmUi.cvs.height = layout.backingH;
  }
  dmState.panX = layout.clampedPanX;
  dmState.panY = layout.clampedPanY;
  dmState.ox = layout.ox;
  dmState.oy = layout.oy;
  dmState.mw = layout.mw;
  dmState.mh = layout.mh;

  const ctx = dmUi.ctx;
  const snap = (v) => Math.round(v * layout.dpr) / layout.dpr;

  // Pass 1: Background & pixel terrain in exact physical pixels (single nearest-neighbor pass, zero double scaling)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#1b5c7e';
  ctx.fillRect(0, 0, layout.backingW, layout.backingH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(layout.physOx, layout.physOy, layout.physMw, layout.physMh);
  ctx.clip();
  ctx.translate(layout.physOx, layout.physOy);
  ctx.imageSmoothingEnabled = false;
  surface.map?.(ctx, layout.physMw, layout.physMh);
  ctx.restore();

  // Pass 2: Icons, route line & text rendered natively at target DPR resolution
  const mw = layout.mw;
  const mh = layout.mh;
  ctx.save();
  ctx.setTransform(layout.effDprX, 0, 0, layout.effDprY, 0, 0);
  ctx.beginPath();
  ctx.rect(layout.ox, layout.oy, mw, mh);
  ctx.clip();
  ctx.translate(layout.ox, layout.oy);
  ctx.imageSmoothingEnabled = false;
  const sx = mw / surface.w;
  const sy = mh / surface.h;
  const curSel = selectedDrop || drops[0];
  const selIntel = curSel ? pickDropIntel(curSel) : null;

  // Draw subtle route guide line from selected drop to its nearest normal exit
  if (curSel && selIntel?.normalExits?.[0]) {
    const e0 = selIntel.normalExits[0];
    ctx.save();
    ctx.strokeStyle = 'rgba(255,224,82,0.94)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(curSel.x * sx, curSel.y * sy);
    ctx.lineTo(e0.x * sx, e0.y * sy);
    ctx.stroke();
    ctx.restore();
  }

  for (const door of surface.doors || []) {
    ctx.fillStyle = door.kind === 'cave' ? '#9c6ade' : '#42b855';
    ctx.strokeStyle = '#1d3152';
    ctx.lineWidth = 0.8;
    const sz = door.kind === 'cave' ? 5 : 4;
    const dx = snap(door.x * sx - sz / 2);
    const dy = snap(door.y * sy - sz / 2);
    ctx.fillRect(dx, dy, sz, sz);
    ctx.strokeRect(dx, dy, sz, sz);
  }
  for (const ex of surface.exits || []) {
    const isMainExit = selIntel?.normalExits?.[0]?.id === ex.id;
    ctx.fillStyle = ex.need ? '#76d6ff' : '#ffe052';
    ctx.strokeStyle = isMainExit ? '#de3a31' : '#1d3152';
    ctx.lineWidth = isMainExit ? 2 : 1.3;
    ctx.beginPath();
    ctx.arc(ex.x * sx, ex.y * sy, isMainExit ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Reserve marker dot footprints so labels never cover drop/exit dots
  const placed = [];
  for (const d of drops) {
    const x = d.x * sx;
    const y = d.y * sy;
    const sel = selectedDrop?.id === d.id;
    const r = sel ? 8.5 : 6;
    placed.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, cx: x, cy: y });
  }
  if (dmState.zoom >= 1.35) {
    for (const ex of surface.exits || []) {
      const x = ex.x * sx;
      const y = ex.y * sy;
      const isMainExit = selIntel?.normalExits?.[0]?.id === ex.id;
      const r = isMainExit ? 7 : 5.5;
      placed.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, cx: x, cy: y });
    }
  }

  // Draw drop dots
  for (const d of drops) {
    const sel = selectedDrop?.id === d.id;
    ctx.fillStyle = sel ? '#ffe58a' : '#de3a31';
    ctx.strokeStyle = '#1d3152';
    ctx.lineWidth = sel ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.arc(d.x * sx, d.y * sy, sel ? 7.5 : 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Priority 1: Always show drop labels cleanly above dots (collision-free)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const d of drops) {
    const sel = selectedDrop?.id === d.id;
    const name = d.name || d.id;
    const font = sel
      ? 'bold 11px "PingFang SC","Microsoft YaHei",sans-serif'
      : 'bold 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
    const box = tryPlaceLabel(ctx, name, d.x * sx, d.y * sy, mw, mh, placed, {
      font,
      padX: 8,
      boxH: 15,
      gap: 4,
      offsets: [
        [0, -18],
        [0, -30],
        [28, -18],
        [-28, -18],
        [0, 18],
        [28, 18],
        [-28, 18],
      ],
    });
    if (!box) continue;
    const bx = snap(box.x);
    const by = snap(box.y);
    const bw = snap(box.w);
    const bh = snap(box.h);
    ctx.fillStyle = sel ? '#ffe58a' : 'rgba(255,244,242,0.97)';
    ctx.strokeStyle = sel ? '#9e5a00' : '#8c1e1a';
    ctx.lineWidth = sel ? 1.6 : 1.2;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.font = font;
    ctx.fillStyle = sel ? '#5a3200' : '#6e1411';
    ctx.fillText(name, snap(bx + bw / 2), snap(by + bh / 2 + 0.5));
  }
  ctx.restore();

  // Priority 2: Overview shows ONLY the 4 major towns (collision-free with drops!); zoomed-in shows islands/zones
  drawRegionLabels(ctx, sx, sy, mw, mh, {
    onlyTowns: dmState.zoom < 1.35,
    onlyImportant: dmState.zoom >= 1.35 && dmState.zoom < 2.0,
    placed,
    snap,
  });

  // Exit short labels only when zoomed in (>= 1.35x) to keep overview clean
  if (dmState.zoom >= 1.35) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ex of surface.exits || []) {
      const tag = `${exitShortName(ex)}${ex.need ? '[' + (NEED_LABELS[ex.need]?.[0] || ex.need) + ']' : ''}`;
      const font = 'bold 9px "PingFang SC","Microsoft YaHei",sans-serif';
      const box = tryPlaceLabel(ctx, tag, ex.x * sx, ex.y * sy, mw, mh, placed, {
        font,
        padX: 6,
        boxH: 12,
        gap: 3,
        offsets: [
          [0, 13],
          [0, -13],
          [26, 0],
          [-26, 0],
          [22, 13],
          [-22, 13],
          [22, -13],
          [-22, -13],
        ],
      });
      if (!box) continue;
      const bx = snap(box.x);
      const by = snap(box.y);
      const bw = snap(box.w);
      const bh = snap(box.h);
      ctx.fillStyle = 'rgba(253,250,242,0.95)';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.font = font;
      ctx.fillStyle = '#1d3152';
      ctx.fillText(tag, snap(bx + bw / 2), snap(by + bh / 2 + 0.5));
    }
    ctx.restore();
  }

  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function ensureRaidDom() {
  if (raidRoot) return;
  raidRoot = SAFE_EL('div');
  raidRoot.className = 'r28-root';
  raidRoot.hidden = true;
  raidRoot.innerHTML = `
    <section class="r28-top" id="r28-top">
      <canvas class="r28-cvs" id="r28-cvs"></canvas>
      <div class="r28-hud-tl">
        <div class="r28-avatar-box"><img class="r28-avatar" id="r28-avatar" alt="队长" /></div>
        <div class="r28-hero-info">
          <div class="r28-hero-row"><strong id="r28-hero-name">-</strong><span class="r28-lv" id="r28-hero-lv">Lv.1</span></div>
          <div class="r28-hp-track"><i class="r28-hp-fill" id="r28-hp-fill"></i></div>
          <div class="r28-hero-stats"><span id="r28-hp-txt">0/0</span><span id="r28-team-cnt">队1</span><span id="r28-elapsed">00:00</span></div>
        </div>
      </div>
      <div class="r28-hud-tr">
        <span class="r28-pill r28-tier-pill" id="r28-tier-pill">新芽级</span>
        <span class="r28-pill" id="r28-phase-pill">平静期</span>
        <span class="r28-pill is-protect" id="r28-protect-pill" hidden>保护 3s</span>
      </div>
      <div class="r28-channel" id="r28-channel" hidden>
        <div class="r28-channel-title" id="r28-channel-title">撤离读条中</div>
        <div class="r28-channel-bar"><i class="r28-channel-fill" id="r28-channel-fill"></i></div>
        <div class="r28-channel-sub" id="r28-channel-sub">保持在圈内</div>
      </div>
      <button type="button" class="r28-edge-dir" id="r28-edge-dir" hidden></button>
      <button type="button" class="r28-prompt" id="r28-prompt" hidden></button>
      <div class="r28-toast" id="r28-toast" hidden></div>
    </section>
    <section class="r28-lower" id="r28-lower">
      <div class="r28-map-row" id="r28-map-row">
        <div class="r28-mini-stage" id="r28-mini-stage">
          <canvas class="r28-mini-cvs" id="r28-mini-cvs" width="320" height="180"></canvas>
          <div class="r28-mini-tools">
            <button type="button" class="r28-mini-tool" id="r28-mini-zin" hidden>+</button>
            <button type="button" class="r28-mini-tool" id="r28-mini-zout" hidden>−</button>
            <button type="button" class="r28-mini-tool" id="r28-mini-exp">放大</button>
          </div>
        </div>
        <div class="r28-util-col">
          <button type="button" class="r28-btn" id="r28-btn-bag">背包</button>
          <button type="button" class="r28-btn" id="r28-btn-opts">选项</button>
          <button type="button" class="r28-btn" id="r28-btn-time">昼</button>
          <button type="button" class="r28-btn" id="r28-btn-music">音关</button>
          <button type="button" class="r28-btn" id="r28-btn-exit" style="grid-column:span 2">放弃撤离</button>
        </div>
        <div class="r28-exp-bar" id="r28-exp-bar"></div>
      </div>
      <div class="r28-legend-row" id="r28-legend-row"></div>
      <div class="r28-score-bar">
        <span>积分 <strong id="r28-score-num">0</strong></span>
        <span class="r28-score-tier" id="r28-score-tier">匆匆撤离</span>
        <button type="button" class="r28-team-pill" id="r28-team-pill" title="查看队伍">队1/1</button>
        <span id="r28-layer-tag">地表</span>
      </div>
      <div class="r28-nav-bar" id="r28-nav-bar">
        <button type="button" class="r28-nav-btn" id="r28-nav-btn" title="点击切换撤离点目标">
          <span class="r28-nav-main" id="r28-nav-main">未选撤离点</span>
          <span class="r28-nav-dist" id="r28-nav-dist">--</span>
        </button>
        <button type="button" class="r28-btn" id="r28-nav-map" title="打开大地图选点">选点</button>
      </div>
      <div class="r28-pad" id="r28-pad">
        <div class="r28-joy" id="r28-joy" role="application" aria-label="移动虚拟摇杆">
          <div class="r28-joy-ring">
            <span class="r28-joy-arrow up"></span>
            <span class="r28-joy-arrow down"></span>
            <span class="r28-joy-arrow left"></span>
            <span class="r28-joy-arrow right"></span>
            <div class="r28-joy-knob" id="r28-joy-knob"></div>
          </div>
        </div>
        <div class="r28-mid-status">
          <div class="r28-zone-pill" id="r28-zone-pill">翠叶林湾</div>
          <div class="r28-hint-sub" id="r28-hint-sub">摇杆/WASD移动 · 靠近互动</div>
        </div>
        <button type="button" class="r28-act" id="r28-act">互动</button>
      </div>
      <div class="r28-panel-wrap" id="r28-panel-wrap" hidden>
        <div class="r28-panel-head">
          <span id="r28-panel-title">背包与物资</span>
          <button type="button" class="r28-panel-close" id="r28-panel-close" aria-label="关闭">×</button>
        </div>
        <div class="r28-panel-body" id="r28-panel-body"></div>
      </div>
    </section>
  `;
  document.body.appendChild(raidRoot);
  const q = (s) => raidRoot.querySelector(s);
  Object.assign(ui, {
    top: q('#r28-top'), cvs: q('#r28-cvs'), ctx: q('#r28-cvs').getContext('2d'),
    avatar: q('#r28-avatar'), heroName: q('#r28-hero-name'), heroLv: q('#r28-hero-lv'),
    hpFill: q('#r28-hp-fill'), hpTxt: q('#r28-hp-txt'), teamCnt: q('#r28-team-cnt'),
    elapsed: q('#r28-elapsed'), tierPill: q('#r28-tier-pill'), phasePill: q('#r28-phase-pill'), protectPill: q('#r28-protect-pill'),
    channel: q('#r28-channel'), channelTitle: q('#r28-channel-title'),
    channelFill: q('#r28-channel-fill'), channelSub: q('#r28-channel-sub'),
    edgeDir: q('#r28-edge-dir'), prompt: q('#r28-prompt'), toast: q('#r28-toast'),
    mapRow: q('#r28-map-row'), miniStage: q('#r28-mini-stage'), miniCvs: q('#r28-mini-cvs'),
    miniCtx: q('#r28-mini-cvs').getContext('2d'), expBar: q('#r28-exp-bar'),
    legendRow: q('#r28-legend-row'), navBar: q('#r28-nav-bar'), navBtn: q('#r28-nav-btn'),
    navMain: q('#r28-nav-main'), navDist: q('#r28-nav-dist'), navMap: q('#r28-nav-map'),
    teamPill: q('#r28-team-pill'),
    miniZin: q('#r28-mini-zin'), miniZout: q('#r28-mini-zout'), miniExp: q('#r28-mini-exp'),
    btnBag: q('#r28-btn-bag'), btnOpts: q('#r28-btn-opts'), btnTime: q('#r28-btn-time'),
    btnMusic: q('#r28-btn-music'), btnExit: q('#r28-btn-exit'),
    scoreNum: q('#r28-score-num'), scoreTier: q('#r28-score-tier'), layerTag: q('#r28-layer-tag'),
    pad: q('#r28-pad'), joy: q('#r28-joy'), joyKnob: q('#r28-joy-knob'),
    zonePill: q('#r28-zone-pill'), hintSub: q('#r28-hint-sub'), act: q('#r28-act'),
    panelWrap: q('#r28-panel-wrap'), panelTitle: q('#r28-panel-title'),
    panelClose: q('#r28-panel-close'), panelBody: q('#r28-panel-body'),
  });
  bindRaidUi();
}

function closePanel(interruptLoot = true, force = false) {
  if (!rt) return;
  if (!force && resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦（编入队伍/封装/放生）');
    if (rt.panelMode !== 'pack' || !rt.loot?.busy?.() || ui.panelWrap?.hidden) {
      openPackPanel(rt.pendingCapture);
    }
    return false;
  }
  if (interruptLoot && rt.panelMode === 'loot') {
    if (rt.panelNode?.id && !rt.openedNodeIds.has(rt.panelNode.id) && rt.loot && !rt.loot.has(rt.panelNode)) {
      rt.openedNodeIds.add(rt.panelNode.id);
      syncRaidGuardMeta();
    }
    rt.loot?.close?.();
  }
  rt.panelMode = null;
  rt.panelNode = null;
  if (ui.panelWrap) {
    ui.panelWrap.hidden = true;
    ui.panelWrap.classList.remove('is-loot-embedded');
  }
  if (ui.panelBody) ui.panelBody.innerHTML = '';
  if (!rt.inBattle) refreshPrompt();
  return true;
}

function openBagPanel() {
  if (!rt || rt.inBattle) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  setMiniExpanded(false);
  if (rt.panelMode === 'loot' && !rt.panelNode) {
    return closePanel(true);
  }
  closePanel(true);
  rt.panelMode = 'loot';
  rt.panelNode = null;
  ui.panelTitle.textContent = '随身背包与安全口袋';
  ui.panelWrap.classList.add('is-loot-embedded');
  ui.panelWrap.hidden = false;
  rt.loot?.open?.(null, ui.panelBody);
}

function openLootNodePanel(node, title) {
  if (!rt || rt.inBattle) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  setMiniExpanded(false);
  closePanel(true);
  rt.panelMode = 'loot';
  rt.panelNode = { id: node.id, x: node.x, y: node.y, type: node.type || 'container' };
  ui.panelTitle.textContent = title || node.name || '搜查物资';
  ui.panelWrap.classList.add('is-loot-embedded');
  ui.panelWrap.hidden = false;
  rt.loot?.open?.(node, ui.panelBody);
  if (node?.id) {
    rt.openedNodeIds.add(node.id);
    syncRaidGuardMeta();
  }
}

function openPackPanel(mon) {
  if (!rt || !mon) return;
  rt.pendingCapture = mon;
  setMiniExpanded(false);
  closePanel(true, true);
  rt.panelMode = 'pack';
  rt.panelNode = null;
  ui.panelTitle.textContent = `捕获处置 · ${mon.name || '精灵'}`;
  ui.panelWrap.classList.add('is-loot-embedded');
  ui.panelWrap.hidden = false;
  rt.loot?.pack?.(mon, ui.panelBody);
}

function openOptionsPanel() {
  if (!rt || rt.inBattle) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  setMiniExpanded(false);
  closePanel(true);
  rt.panelMode = 'options';
  ui.panelWrap.classList.remove('is-loot-embedded');
  ui.panelTitle.textContent = '探险控制台';
  ui.panelWrap.hidden = false;
  const body = ui.panelBody;
  body.innerHTML = '';

  const addRow = (title, desc, btnTxt, cls, onClick) => {
    const row = SAFE_EL('div');
    row.className = 'r28-opt-card';
    row.innerHTML = `<div><strong>${title}</strong><small>${desc}</small></div>`;
    const b = SAFE_EL('button');
    b.type = 'button';
    b.className = `r28-btn ${cls || ''}`.trim();
    b.textContent = btnTxt;
    b.addEventListener('click', onClick);
    row.appendChild(b);
    body.appendChild(row);
  };

  const phase = getDangerPhase(rt.elapsed);
  const note = SAFE_EL('div');
  note.className = 'r28-note';
  note.textContent = `当前区：${currentZoneName()} · 积分 ${rt.score}（${scoreTier(rt.score).label}） · 危险：${phase.name}。撤离只能前往黄色撤离点读条。`;
  body.appendChild(note);

  addRow('昼夜切换', `当前：${host.state.night ? '夜晚（更危险）' : '白天'}`, '切换', '', () => {
    host.toggleNight?.();
    terrainCacheNight = null;
    syncHud();
    openOptionsPanel();
  });
  addRow('背景音乐', `当前：${host.getMusicOn?.() ? '开启' : '关闭'}`, host.getMusicOn?.() ? '关闭' : '开启', '', () => {
    host.toggleMusic?.();
    syncHud();
    openOptionsPanel();
  });
  addRow('展开大地图', '查看当前图层地形、门与撤离点', '放大', '', () => {
    closePanel(false);
    setMiniExpanded(true);
  });
  addRow('队伍状态', `出战 ${host.state.team.filter((m) => m.hp > 0).length}/${host.state.team.length} 存活`, '查看', '', () => {
    openTeamInfoPanel();
  });
  addRow('素材署名', '查看开源与同人素材说明', '查看', '', () => {
    ui.panelTitle.textContent = '素材署名与免责声明';
    body.innerHTML = host.getCreditsHtml?.() || '<div class="r28-note">同人免费非营利演示。</div>';
  });
  addRow('放弃本次探险', '视为探险失利：仅保安全口袋，保留未出征宠', '放弃', 'is-danger', () => {
    openAbandonConfirm();
  });
}

function openTeamInfoPanel() {
  if (!rt) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  setMiniExpanded(false);
  rt.panelMode = 'info';
  ui.panelWrap.classList.remove('is-loot-embedded');
  ui.panelTitle.textContent = '出战队伍（只读）';
  ui.panelWrap.hidden = false;
  ui.panelBody.innerHTML = '';
  for (const m of host.state.team) {
    const row = SAFE_EL('div');
    row.className = 'r28-opt-card';
    const tags = ['surf', 'fly', 'smash'].filter((n) => hasFieldNeed([m], n)).map((n) => NEED_LABELS[n]);
    row.innerHTML = `<div><strong>${m.name} Lv.${m.level}${m.shiny ? ' ★闪' : ''}</strong><small>HP ${m.hp}/${m.maxHp}${tags.length ? ' · ' + tags.join('/') : ''}</small></div>`;
    ui.panelBody.appendChild(row);
  }
}

function openAbandonConfirm() {
  if (!rt) return;
  rt.panelMode = 'info';
  ui.panelWrap.classList.remove('is-loot-embedded');
  ui.panelTitle.textContent = '确认放弃探险';
  ui.panelWrap.hidden = false;
  ui.panelBody.innerHTML = `
    <div class="r28-note">放弃探险将按失败结算：<strong>出战队伍与非安全口袋物资会遗失</strong>，仅保留安全口袋物品与未出征伙伴。</div>
  `;
  const row = SAFE_EL('div');
  row.className = 'r28-opt-card';
  const cancel = SAFE_EL('button');
  cancel.type = 'button';
  cancel.className = 'r28-btn';
  cancel.textContent = '继续探险';
  cancel.addEventListener('click', () => closePanel(false));
  const ok = SAFE_EL('button');
  ok.type = 'button';
  ok.className = 'r28-btn is-danger';
  ok.textContent = '确认放弃';
  ok.addEventListener('click', () => finishRaid(false, '主动放弃探险'));
  row.append(cancel, ok);
  ui.panelBody.appendChild(row);
}

function currentZoneName() {
  if (!rt) return '';
  if (rt.layer !== surface) {
    return rt.layer.zone?.(rt.player.x, rt.player.y) || rt.activeDoor?.name || '室内';
  }
  return surface.zone?.(rt.player.x, rt.player.y) || '翠叶林湾';
}

function resetJoystick() {
  joyPointerId = null;
  joyVec.x = 0;
  joyVec.y = 0;
  ui.joy?.classList?.remove('is-active');
  if (ui.joyKnob) ui.joyKnob.style.transform = 'translate(0px, 0px)';
}

function moveVector() {
  let vx = joyVec.x;
  let vy = joyVec.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;
  const len = Math.hypot(vx, vy);
  return len > 0.08 ? { vx: vx / Math.max(1, len), vy: vy / Math.max(1, len), manual: true } : { vx: 0, vy: 0, manual: false };
}

function renderLegendRow() {
  if (!ui.legendRow || !rt) return;
  let items;
  if (rt.layer === surface) {
    items = [
      ['ext', '撤离'],
      ['door', '门'],
      ['cave', '洞'],
      ['mon', '怪'],
      ['ball', '球'],
      ['tgt', '目标'],
      ['me', '我'],
    ];
  } else {
    const hasExits = activeLayerExits(rt.layer).length > 0;
    const hasGuards = getLayerGuards(rt.layer).length > 0
      || (Array.isArray(rt.layer?.guards) && rt.layer.guards.length > 0);
    items = [['door', '出口']];
    if (hasExits) items.push(['uwext', '撤离']);
    if (hasGuards) items.push(['mon', '守卫']);
    items.push(['box', '容器'], ['lock', '锁箱'], ['ball', '球'], ['me', '我']);
  }
  ui.legendRow.innerHTML = items
    .map(([cls, txt]) => `<span class="r28-leg-item"><i class="r28-leg-dot ${cls}"></i>${txt}</span>`)
    .join('');
}

function renderExpandedBar() {
  if (!ui.expBar || !rt) return;
  ui.expBar.innerHTML = '';
  const mk = (txt, cls, onClick) => {
    const b = SAFE_EL('button');
    b.type = 'button';
    b.className = `r28-btn ${cls || ''}`.trim();
    b.textContent = txt;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    ui.expBar.appendChild(b);
  };
  mk(miniState.tapMode === 'mark' ? '点图:标点' : '点图:走往', miniState.tapMode === 'mark' ? 'is-selected' : '', () => {
    miniState.tapMode = miniState.tapMode === 'mark' ? 'walk' : 'mark';
    renderExpandedBar();
  });
  const layerExits = activeLayerExits(rt.layer);
  if (layerExits.length > 0) {
    mk('最近撤离', '', () => {
      rt.target = pickNearestExitTarget(rt.player.x, rt.player.y, host.state.team, { layer: rt.layer });
      syncNavGuide();
      renderExpandedBar();
      drawMinimap();
    });
    for (const ex of layerExits) {
      const sel = rt.target?.kind === 'exit' && String(rt.target.id) === String(ex.id);
      const lack = ex.need && !hasFieldNeed(host.state.team, ex.need);
      const tag = `${exitShortName(ex)}${ex.need ? '[' + (NEED_LABELS[ex.need]?.[0] || ex.need) + ']' : ''}`;
      mk(tag, sel ? 'is-selected' : (lack ? 'is-danger' : ''), () => {
        rt.target = { id: ex.id, x: ex.x, y: ex.y, name: ex.name || ex.id || '撤离点', kind: 'exit', need: ex.need || '' };
        syncNavGuide();
        renderExpandedBar();
        drawMinimap();
      });
    }
    if (rt.target) {
      mk('清标', '', () => {
        rt.target = null;
        syncNavGuide();
        renderExpandedBar();
        drawMinimap();
      });
    }
  }
}

function syncNavGuide() {
  if (!rt || !ui.navBtn || !ui.navMain || !ui.navDist) return;
  const layerExits = activeLayerExits(rt.layer);
  if (rt.layer !== surface && !layerExits.length) {
    ui.navBtn.className = 'r28-nav-btn';
    ui.navMain.textContent = rt.surfaceTarget ? `返回地表 → ${rt.surfaceTarget.name}` : '室内探索中';
    ui.navDist.textContent = '室内';
    return;
  }
  if (!rt.target) {
    ui.navBtn.className = 'r28-nav-btn';
    ui.navMain.textContent = '未选目标（点此选撤离点）';
    ui.navDist.textContent = '--';
    return;
  }
  const dx = rt.target.x - rt.player.x;
  const dy = rt.target.y - rt.player.y;
  const distPx = Math.hypot(dx, dy);
  const tiles = Math.round(distPx / 32);
  const c = getCompassDir(dx, dy);
  const lack = rt.target.need && !hasFieldNeed(host.state.team, rt.target.need);
  const arrived = distPx <= EXIT_RADIUS;
  ui.navBtn.className = `r28-nav-btn${lack ? ' is-missing' : (arrived ? ' is-arrived' : '')}`;
  const kindPrefix = rt.target.kind === 'exit' ? '撤离' : (rt.target.kind === 'cave' ? '洞穴' : (rt.target.kind === 'door' ? '入口' : '标记'));
  ui.navMain.textContent = `${kindPrefix} · ${rt.target.name}${lack ? `(缺${NEED_LABELS[rt.target.need] || rt.target.need})` : ''}`;
  ui.navDist.textContent = arrived ? '已抵达' : `${c.arrow}${c.label} ${tiles}格`;
}

function updateEdgeDirPointer(camX, camY, vw, vh) {
  if (!rt || !ui.edgeDir) return;
  const hasLayerExits = activeLayerExits(rt.layer).length > 0;
  if ((rt.layer !== surface && !hasLayerExits) || !rt.target || rt.inBattle) {
    ui.edgeDir.hidden = true;
    return;
  }
  const sx = rt.target.x - camX;
  const sy = rt.target.y - camY;
  const padX = 56;
  const padY = 44;
  if (sx >= 18 && sx <= vw - 18 && sy >= 18 && sy <= vh - 18) {
    ui.edgeDir.hidden = true;
    return;
  }
  const dx = rt.target.x - rt.player.x;
  const dy = rt.target.y - rt.player.y;
  const tiles = Math.round(Math.hypot(dx, dy) / 32);
  const c = getCompassDir(dx, dy);
  const cx = vw / 2;
  const cy = vh / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const hw = Math.max(40, cx - padX);
  const hh = Math.max(36, cy - padY);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = Math.abs(cos) > 0.001 ? hw / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 0.001 ? hh / Math.abs(sin) : Infinity;
  const k = Math.min(tx, ty);
  ui.edgeDir.hidden = false;
  ui.edgeDir.style.left = `${Math.round(clamp(cx + cos * k, padX, vw - padX))}px`;
  ui.edgeDir.style.top = `${Math.round(clamp(cy + sin * k, 52, vh - 58))}px`;
  const lack = rt.target.need && !hasFieldNeed(host.state.team, rt.target.need);
  ui.edgeDir.classList.toggle('is-missing', Boolean(lack));
  ui.edgeDir.textContent = `${c.arrow} ${exitShortName(rt.target)} ${tiles}格${lack ? '!' : ''}`;
}

function setMiniExpanded(on) {
  miniState.expanded = Boolean(on);
  ui.mapRow?.classList?.toggle('is-expanded', miniState.expanded);
  if (ui.miniExp) ui.miniExp.textContent = miniState.expanded ? '缩小' : '放大';
  if (ui.miniZin) ui.miniZin.hidden = !miniState.expanded;
  if (ui.miniZout) ui.miniZout.hidden = !miniState.expanded;
  if (miniState.expanded && rt) {
    resetJoystick();
    miniState.zoom = 1;
    const sw = ui.miniStage.clientWidth || 320;
    const sh = ui.miniStage.clientHeight || 220;
    const base = Math.max(sw / rt.layer.w, sh / rt.layer.h);
    miniState.panX = sw / 2 - rt.player.x * base;
    miniState.panY = sh / 2 - rt.player.y * base;
    renderExpandedBar();
  }
  syncMiniTransform();
  if (rt) drawMinimap();
}

function syncMiniTransform() {
  if (!rt || !ui.miniCvs) return;
  if (!miniState.expanded) {
    miniState.zoom = 1;
    miniState.panX = 0;
    miniState.panY = 0;
    ui.miniCvs.style.width = '100%';
    ui.miniCvs.style.height = '100%';
    ui.miniCvs.style.transform = '';
    return;
  }
  const sw = ui.miniStage.clientWidth || 320;
  const sh = ui.miniStage.clientHeight || 220;
  const base = Math.max(sw / rt.layer.w, sh / rt.layer.h);
  const scale = base * miniState.zoom;
  const mw = rt.layer.w * scale;
  const mh = rt.layer.h * scale;
  miniState.panX = mw <= sw ? (sw - mw) / 2 : clamp(miniState.panX, sw - mw, 0);
  miniState.panY = mh <= sh ? (sh - mh) / 2 : clamp(miniState.panY, sh - mh, 0);
  ui.miniCvs.style.width = `${mw}px`;
  ui.miniCvs.style.height = `${mh}px`;
  ui.miniCvs.style.transform = `translate3d(${miniState.panX}px, ${miniState.panY}px, 0)`;
}

function setMiniZoom(factor) {
  if (!miniState.expanded || !rt) return;
  const sw = ui.miniStage.clientWidth || 320;
  const sh = ui.miniStage.clientHeight || 220;
  const base = Math.max(sw / rt.layer.w, sh / rt.layer.h);
  const oldS = base * miniState.zoom;
  const cx = (sw / 2 - miniState.panX) / oldS;
  const cy = (sh / 2 - miniState.panY) / oldS;
  miniState.zoom = clamp(miniState.zoom * factor, 0.5, 4);
  const newS = base * miniState.zoom;
  miniState.panX = sw / 2 - cx * newS;
  miniState.panY = sh / 2 - cy * newS;
  syncMiniTransform();
}

function findNearestInteractable() {
  if (!rt) return null;
  const px = rt.player.x;
  const py = rt.player.y;
  let best = null;
  let bestScore = Infinity;

  // Ground balls on current layer (surface: filtered per-seed; underworld: moderate subset; indoor non-cave: none)
  for (const b of activeBalls(rt.layer)) {
    const node = { ...b, type: 'ball' };
    if (rt.loot && !rt.loot.has(node)) continue;
    const d = Math.hypot(px - b.x, py - b.y);
    if (d <= BALL_RADIUS && d - 6 < bestScore) {
      bestScore = d - 6;
      best = { kind: 'ball', raw: b, node, label: `拾取 ${b.name || '精灵球'}`, dist: d };
    }
  }

  // Interior containers
  for (const c of rt.layer.containers || []) {
    const node = { ...c, kind: rt.activeDoorKind || c.kind || 'home' };
    const hasLoot = rt.loot ? rt.loot.has(node) : true;
    const d = Math.hypot(px - c.x, py - c.y);
    if (d <= CONTAINER_RADIUS && hasLoot && d - 3 < bestScore) {
      bestScore = d - 3;
      const lockTxt = node.locked ? ' [锁]' : '';
      best = { kind: 'container', raw: c, node, label: `搜查 ${c.name || '容器'}${lockTxt}`, dist: d };
    }
  }

  // Surface doors
  if (rt.layer === surface) {
    for (const door of surface.doors || []) {
      const d = Math.hypot(px - door.x, py - door.y);
      if (d <= DOOR_RADIUS && d < bestScore) {
        bestScore = d;
        const verb = door.kind === 'cave' ? '进入洞穴' : '进入';
        best = { kind: 'door', raw: door, label: `${verb} ${door.name || door.kind}`, dist: d };
      }
    }
  } else {
    // Interior return points
    for (const ret of rt.layer.returns || []) {
      const d = Math.hypot(px - ret.x, py - ret.y);
      if (d <= DOOR_RADIUS && d < bestScore) {
        bestScore = d;
        best = { kind: 'return', raw: ret, label: `离开 ${ret.name || '返回地表'}`, dist: d };
      }
    }
  }
  return best;
}

function refreshPrompt() {
  if (!rt || !ui.prompt || !ui.act) return;
  const near = findNearestInteractable();
  if (near) {
    ui.prompt.hidden = false;
    ui.prompt.textContent = near.label;
    ui.act.classList.add('is-ready');
    ui.act.textContent = near.kind === 'ball' ? '拾取' : near.kind === 'container' ? '搜查' : near.kind === 'door' ? '进入' : '出门';
  } else {
    ui.prompt.hidden = true;
    ui.act.classList.remove('is-ready');
    ui.act.textContent = '背包';
  }
}

function enterDoor(door) {
  if (!rt || !door || rt.doorCooldown > 0) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  if (rt.encounters?.canEnter && !rt.encounters.canEnter(door)) {
    toast('该入口已被封锁或由守卫把守，请先交互处理');
    return;
  }
  const allDoors = surface.doors || [];
  let cacheKey = interiorCacheKey(door, allDoors);
  let interior = rt.interiorCache.get(cacheKey);
  if (!interior) {
    try {
      interior = makeInterior(door, allDoors);
    } catch (err) {
      toast(`无法进入：${err?.message || '室内加载失败'}`);
      return;
    }
    if (!interior) return toast('无法进入该建筑');
    if (interior.scopeKey) cacheKey = String(interior.scopeKey);
    rt.interiorCache.set(cacheKey, interior);
  }
  if (!rt.encounters && !rt.layerGuards.has(cacheKey) && Array.isArray(interior.guards) && interior.guards.length > 0) {
    rt.layerGuards.set(cacheKey, materializeLayerGuards(interior, cacheKey, rt.seed, rt.rank));
  }
  if ((cacheKey === UNDERWORLD_KEY || door.kind === 'cave') && !Array.isArray(rt.underworldBalls)) {
    rt.underworldBalls = selectUnderworldBalls(interior.balls || [], rt.seed);
  }
  closePanel(true);
  if (rt.layer === surface) {
    rt.surfaceTarget = rt.target || null;
  }
  const spawnPt = findInteriorSpawn(interior, door, host.state.team);
  rt.layer = interior;
  rt.activeDoor = door;
  rt.activeDoorKind = door.kind || 'home';
  rt.player.x = spawnPt.x;
  rt.player.y = spawnPt.y;
  rt.player.animMoving = false;
  rt.player.idleT = 0;
  resetFollowerTo(rt, spawnPt.x, spawnPt.y, rt.player.dir);
  rt.moveTarget = null;
  rt.channel = null;
  if (activeLayerExits(interior).length > 0) {
    rt.target = pickNearestExitTarget(spawnPt.x, spawnPt.y, host.state.team, { layer: interior });
  }
  if (ui.channel) ui.channel.hidden = true;
  rt.doorCooldown = 0.6;
  terrainCacheLayer = null;
  playCue('open');
  toast(`已进入 ${door.name || '室内'}`);
  renderLegendRow();
  renderExpandedBar();
  refreshPrompt();
  syncHud();
}

function exitInterior(ret) {
  if (!rt || rt.doorCooldown > 0) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  const doors = surface.doors || [];
  let target = doors.find((d) => String(d.id) === String(ret?.doorId));
  if (!target && rt.activeDoor?.pairId) {
    target = doors.find((d) => String(d.id) === String(rt.activeDoor.pairId));
  }
  if (!target) target = rt.activeDoor;
  closePanel(true);
  rt.layer = surface;
  rt.activeDoor = null;
  rt.activeDoorKind = null;
  if (target) {
    rt.player.x = target.x;
    rt.player.y = target.y;
  }
  rt.player.animMoving = false;
  rt.player.idleT = 0;
  resetFollowerTo(rt, rt.player.x, rt.player.y, rt.player.dir);
  if (rt.surfaceTarget) {
    rt.target = rt.surfaceTarget;
  } else {
    rt.target = pickNearestExitTarget(rt.player.x, rt.player.y, host.state.team, { layer: surface });
  }
  rt.moveTarget = null;
  rt.channel = null;
  if (ui.channel) ui.channel.hidden = true;
  rt.doorCooldown = 0.6;
  terrainCacheLayer = null;
  playCue('open');
  toast(`已返回 ${target?.name || '地表'}`);
  renderLegendRow();
  renderExpandedBar();
  refreshPrompt();
  syncHud();
}

function doInteract() {
  if (!rt || rt.inBattle) return;
  if (resolvePendingCaptureStatus()) {
    toast('请先处置捕获的宝可梦');
    return openPackPanel(rt.pendingCapture);
  }
  if (rt.encounters?.interact?.(rt.player, rt.layer)) {
    return;
  }
  if (rt.panelMode === 'loot' && !rt.panelNode) {
    return closePanel(true);
  }
  const near = findNearestInteractable();
  if (!near) {
    if (rt.panelMode) return closePanel(true);
    return openBagPanel();
  }
  if (near.kind === 'ball') {
    playCue('pick');
    openLootNodePanel(near.node, near.raw.name || '地上精灵球');
  } else if (near.kind === 'container') {
    openLootNodePanel(near.node, near.raw.name || '搜查容器');
  } else if (near.kind === 'door') {
    enterDoor(near.raw);
  } else if (near.kind === 'return') {
    exitInterior(near.raw);
  }
}

function triggerBattle(mon, kind = 'patrol', opts = {}) {
  if (!rt || rt.inBattle || !mon) return;
  if (mon.alive === false) return;
  if (rt.pendingCapture && resolvePendingCaptureStatus()) return;
  if (rt.panelMode) closePanel(true, true);
  rt.inBattle = true;
  rt.channel = null;
  if (ui.channel) ui.channel.hidden = true;
  rt.moveTarget = null;
  keys.clear();
  resetJoystick();
  syncBattleAudio();

  const lockedBattle = Boolean(
    mon.lockBattle === true
    || mon.escapeMode === 'locked'
    || (mon.noSmoke === true && mon.noEject === true)
    || (opts.lockedBattle === true && mon.escapeMode !== 'smoke_only' && mon.lockBattle !== false)
  );
  const onEncounterDone = typeof opts.onEncounterDone === 'function' ? opts.onEncounterDone : null;

  const h = heroMon();
  if (!h || !host.state.team.some((m) => m && m.hp > 0)) {
    rt.inBattle = false;
    onEncounterDone?.('lose');
    return finishRaid(false, '出战队伍全灭');
  }
  const enemy = {
    ...mon,
    id: mon.id,
    name: mon.name || names[mon.id] || `野怪${mon.id}`,
    level: mon.level || 5,
    hp: Number.isFinite(mon.hp) ? Math.max(1, Math.round(mon.hp)) : (mon.maxHp || 32),
    maxHp: Number.isFinite(mon.maxHp) ? Math.max(1, Math.round(mon.maxHp)) : 32,
  };
  if (lockedBattle) {
    enemy.noFlee = true;
    enemy.cantFlee = true;
    enemy.canFlee = false;
    enemy.noSmoke = true;
    enemy.noEject = true;
    enemy.lockBattle = true;
    enemy.escapeMode = 'locked';
  }
  let done = false;

  const battleParams = {
    hero: h,
    enemy,
    night: Boolean(host.state.night),
    team: host.state.team,
    bag: lockedBattle ? createLockedBattleBag(host.state.bag, host.items) : host.state.bag,
    onEnd(result, hp, active) {
      if (done || !rt) return;
      done = true;
      rt.inBattle = false;

      if (active && typeof active === 'object') {
        const idx = host.state.team.indexOf(active);
        if (idx >= 0) host.state.activeIdx = idx;
        if (Number.isFinite(hp)) active.hp = clamp(Math.round(hp), 0, active.maxHp || active.hp || 1);
      } else if (Number.isFinite(hp)) {
        h.hp = clamp(Math.round(hp), 0, h.maxHp);
      }

      // Always check full-team wipe FIRST across win/caught/flee/lose (handles mutual recoil KO!)
      const aliveIdx = host.state.team.findIndex((m) => m && m.hp > 0);
      if (aliveIdx < 0) {
        onEncounterDone?.('lose');
        return finishRaid(false, result === 'win' ? '同归于尽，出战队伍全灭' : '出战队伍全灭');
      }
      // Prevent 0 HP leader from staying in activeIdx slot
      const curLead = host.state.team[host.state.activeIdx];
      if (!curLead || curLead.hp <= 0) {
        host.state.activeIdx = aliveIdx;
      }

      rt.protectLeft = PROTECT_AFTER_BATTLE;
      rt.patrol?.protect?.(PROTECT_AFTER_BATTLE);

      if (result === 'win') {
        mon.alive = false;
        rt.runWins += 1;
        const sc = monBattleScore(mon);
        let gainedPts = 0;
        if (!sc.normal) {
          gainedPts = sc.pts;
          addScore(gainedPts, 'battle');
        } else if (rt.wildWinScored < 10) {
          rt.wildWinScored += 1;
          gainedPts = sc.pts;
          addScore(gainedPts, 'battle');
        }
        playCue('win');
        toast(`战胜 ${enemy.name}！+${gainedPts}分（3s 保护）`);
      } else if (result === 'caught') {
        mon.alive = false;
        rt.runCaught += 1;
        const caught = buildCaughtMon(enemy, mon);
        const highIvs = caught.ivs ? Object.values(caught.ivs).filter((v) => v >= 26).length : 0;
        if (caught.shiny || caught.isShiny) addScore(200, 'catch');
        else if (caught.rare || highIvs >= 2) addScore(90, 'catch');
        else addScore(45, 'catch');
        playCue('win');
        rt.caughtList.push(caught.name);
        rt.releaseConfirmed = false;
        openPackPanel(caught);
        toast(`捕获 ${caught.name}！残血 ${caught.hp}/${caught.maxHp}，请处置去向`);
      } else if (result === 'flee') {
        toast('成功脱离战斗（3s 保护）');
      } else if (result === 'lose') {
        toast('出战精灵倒下，已切换存活伙伴（3s 保护）');
      }

      if (onEncounterDone) {
        const encRes = result === 'win' || result === 'caught' ? 'win' : result === 'flee' ? 'flee' : 'lose';
        onEncounterDone(encRes);
      }

      // If there was an unresolved capture before battle, restore pack panel immediately
      if (result !== 'caught' && resolvePendingCaptureStatus()) {
        openPackPanel(rt.pendingCapture);
      }

      syncFieldAudio();
      // NEVER write mid-raid bag/team into camp SAVE_KEY; only update raid guard metadata
      syncRaidGuardMeta();
      syncHud();
    },
  };

  if (!isSessionDebug(rt) && !lockedBattle && rt.party?.tryBattle?.(mon, battleParams)) {
    return;
  }

  startBattle(battleParams);
}

function finishRaid(ok, reason) {
  if (!rt) return;
  const session = rt;
  let encSummary = null;
  try { encSummary = session.encounters?.finish?.(ok, host.state) || null; } catch { /* ignore */ }
  try { session.encounters?.dispose?.(); } catch { /* ignore */ }
  try { session.party?.dispose?.(); } catch { /* ignore */ }
  session.layerGuards?.clear?.();
  closePanel(true, true);
  cancelAnimationFrame(rafId);
  rafId = 0;
  raidActive = false;
  rt = null;
  keys.clear();
  resetJoystick();
  if (ui.channel) ui.channel.hidden = true;
  if (raidRoot) raidRoot.hidden = true;
  if (dropOv) dropOv.hidden = true;
  dropMapOpen = false;
  const sessionDebug = isSessionDebug(session);
  if (!sessionDebug) clearRaidGuard();

  const phase = getDangerPhase(session.elapsed);
  const tier = scoreTier(session.score);
  const s = host.state;
  // Preserve home32 & badge progression fields across extract/wipe/refresh snapshots
  if (session.preCamp?.home32 && (s.home32 === undefined || s.home32 === null || typeof s.home32 !== 'object')) {
    s.home32 = cloneDeep(session.preCamp.home32);
  }
  if (Array.isArray(session.preCamp?.badges) && !Array.isArray(s.badges)) {
    s.badges = cloneDeep(session.preCamp.badges);
  }
  if (Array.isArray(session.preCamp?.badgeRecords) && !Array.isArray(s.badgeRecords)) {
    s.badgeRecords = cloneDeep(session.preCamp.badgeRecords);
  }
  let summary;

  if (ok) {
    // Safety net: if an unresolved capture somehow remained at extract completion, keep it!
    if (session.pendingCapture) {
      const pm = session.pendingCapture;
      if (!s.team.includes(pm) && !s.box.includes(pm)) {
        if (s.team.length < 6) s.team.push(pm);
        else s.box.push(pm);
      }
      session.pendingCapture = null;
    }
    const capArr = Array.isArray(session.loot?.captured) ? session.loot.captured : [];
    const broughtMons = [];
    for (const cm of capArr) {
      if (!cm || typeof cm !== 'object') continue;
      if (s.team.includes(cm) || s.box.includes(cm)) continue;
      if (s.team.length < 6) s.team.push(cm);
      else s.box.push(cm);
      broughtMons.push(cm.name || names[cm.id] || '精灵');
    }

    s.stats.runs = Math.max(s.stats.runs || 0, session.preCamp?.stats?.runs || 0);
    s.stats.wins = (s.stats.wins || 0) + (session.runWins || 0);
    s.stats.caught = (s.stats.caught || 0) + (session.runCaught || 0);
    s.stats.extracted = (s.stats.extracted || 0) + 1;
    if (tier.key === 'valid' || tier.key === 'adv' || tier.key === 'master') {
      s.stats.validExtracts = (s.stats.validExtracts || 0) + 1;
    }
    if (tier.key === 'adv' || tier.key === 'master') {
      s.stats.advExtracts = (s.stats.advExtracts || 0) + 1;
    }
    if (tier.key === 'master') {
      s.stats.masterExtracts = (s.stats.masterExtracts || 0) + 1;
    }
    const aliveIdx = s.team.findIndex((m) => m && m.hp > 0);
    if (aliveIdx >= 0 && (!s.team[s.activeIdx] || s.team[s.activeIdx].hp <= 0)) {
      s.activeIdx = aliveIdx;
    }
    const gained = diffDict(s.bag, session.preBag);
    const allCaught = [...new Set([...session.caughtList, ...broughtMons])];
    summary = {
      ok: true,
      mode: 'r28',
      reason: reason || '成功撤离',
      score: session.score,
      scoreParts: session.scoreParts,
      tier: tier.key,
      tierLabel: tier.label,
      elapsed: Math.floor(session.elapsed),
      phaseName: phase.name,
      loot: gained,
      captured: allCaught,
      badges: encSummary?.carriedBadges || [],
      newBadges: encSummary?.newBadges || [],
      gold: 0,
    };
    playCue('win');
  } else {
    // Wipe: keep ONLY safe pocket items, lose non-safe items & pending captures, preserve non-deployed s.box
    session.pendingCapture = null;
    const safeDict = cloneDict(session.loot?.recover?.());
    const lostItems = diffDict(s.bag, safeDict);
    for (const k of Object.keys(s.bag)) delete s.bag[k];
    for (const [k, v] of Object.entries(safeDict)) s.bag[k] = v;

    const lostTeam = s.team.map((m) => m?.name || '精灵');
    s.team.length = 0;
    s.activeIdx = 0;
    s.stats.runs = Math.max(s.stats.runs || 0, session.preCamp?.stats?.runs || 0);

    let promoted = null;
    if (s.box.length > 0) {
      promoted = s.box.shift();
      if (!Number.isFinite(promoted.hp) || promoted.hp <= 0) {
        promoted.hp = Math.max(1, Math.floor((promoted.maxHp || 30) * 0.4));
      }
      s.team.push(promoted);
    }

    const totalAlive = s.team.filter((m) => m && m.hp > 0).length + s.box.filter((m) => m && m.hp > 0).length;
    const needsRescue = totalAlive === 0;
    const cooldownLeftMs = Math.max(0, RESCUE_COOLDOWN_MS - (Date.now() - (s.lastRescueAt || 0)));
    const rescueEligible = needsRescue && (s.gold || 0) < 500 && cooldownLeftMs <= 0;

    summary = {
      ok: false,
      mode: 'r28',
      reason: reason || '探险失利',
      score: session.score,
      scoreParts: session.scoreParts,
      tier: 'fail',
      tierLabel: '失利撤退',
      elapsed: Math.floor(session.elapsed),
      phaseName: phase.name,
      recovered: safeDict,
      lostItems,
      lostTeam,
      keptBoxCount: s.box.length + (promoted ? 1 : 0),
      promotedName: promoted?.name || null,
      needsRescue,
      rescueEligible,
      rescueCooldownMin: Math.ceil(cooldownLeftMs / 60000),
      rescued: false,
      droppedBadges: encSummary?.droppedBadges || [],
      gold: 0,
      lost: 0,
    };
  }

  if (sessionDebug) {
    summary.isDebug = true;
  } else if (typeof host.commitCampSave === 'function') {
    host.commitCampSave(s);
  } else {
    host.saveState?.();
  }
  host.showCamp?.();
  host.onReturnCamp?.(summary);
}

function syncFieldAudio() {
  if (!host?.getMusicOn?.()) return;
  playScene('field');
}

function syncBattleAudio() {
  if (!host?.getMusicOn?.()) return;
  playScene('battle');
}

function syncScoreBar() {
  if (!rt || !ui.scoreNum) return;
  const tier = scoreTier(rt.score);
  ui.scoreNum.textContent = String(rt.score);
  ui.scoreTier.textContent = tier.label;
  ui.scoreTier.className = `r28-score-tier ${tier.cls}`.trim();
  const baseLayerTag = rt.layer === surface
    ? '地表'
    : (rt.layer.scopeKey === UNDERWORLD_KEY ? '地下世界' : (rt.activeDoor?.name || '室内'));
  ui.layerTag.textContent = isSessionDebug(rt) ? `${baseLayerTag} · 调试` : baseLayerTag;
}

function syncHud() {
  if (!rt || !ui.heroName) return;
  const h = heroMon();
  if (h) {
    const pct = clamp((h.hp / Math.max(1, h.maxHp)) * 100, 0, 100);
    ui.heroName.textContent = h.name;
    ui.heroLv.textContent = `Lv.${h.level}`;
    ui.hpFill.style.width = `${pct}%`;
    ui.hpFill.style.background = pct > 50 ? '#42b855' : pct > 25 ? '#e59b22' : '#de3a31';
    ui.hpTxt.textContent = `${Math.max(0, Math.round(h.hp))}/${h.maxHp}`;
    const meta = getMonMeta(h.id);
    if (meta?.icon && ui.avatar.getAttribute('src') !== meta.icon) ui.avatar.setAttribute('src', meta.icon);
  }
  const alive = host.state.team.filter((m) => m && m.hp > 0).length;
  ui.teamCnt.textContent = `队${alive}/${host.state.team.length}`;
  if (ui.teamPill) ui.teamPill.textContent = `队${alive}/${host.state.team.length}`;
  ui.elapsed.textContent = fmtTime(rt.elapsed);
  if (ui.tierPill && rt.tier) {
    ui.tierPill.textContent = rt.tier.name;
    ui.tierPill.className = `r28-pill r28-tier-pill tier-${rt.tier.rank}`;
  }
  const phase = getDangerPhase(rt.elapsed);
  ui.phasePill.textContent = phase.name;
  ui.phasePill.className = `r28-pill phase-${phase.idx}`;
  if (rt.protectLeft > 0) {
    ui.protectPill.hidden = false;
    ui.protectPill.textContent = `保护 ${Math.ceil(rt.protectLeft)}s`;
  } else {
    ui.protectPill.hidden = true;
  }
  ui.btnTime.textContent = host.state.night ? '夜' : '昼';
  ui.btnTime.classList.toggle('is-selected', Boolean(host.state.night));
  const musicOn = Boolean(host.getMusicOn?.());
  ui.btnMusic.textContent = musicOn ? '音开' : '音关';
  ui.btnMusic.classList.toggle('is-selected', musicOn);
  ui.zonePill.textContent = currentZoneName();
  syncScoreBar();
  syncNavGuide();
}

function updateChannel(dt, phase) {
  if (!host.state.team.some((m) => m && m.hp > 0)) {
    return finishRaid(false, '出战队伍全灭');
  }
  const exits = activeLayerExits(rt.layer);
  if (!exits.length) {
    rt.channel = null;
    if (ui.channel) ui.channel.hidden = true;
    return;
  }
  const px = rt.player.x;
  const py = rt.player.y;
  let inside = null;
  for (const ex of exits) {
    const r = Number.isFinite(ex.r) ? ex.r : EXIT_RADIUS;
    if (Math.hypot(px - ex.x, py - ex.y) <= r) {
      inside = ex;
      break;
    }
  }
  if (!inside) {
    rt.channel = null;
    ui.channel.hidden = true;
    return;
  }
  if (inside.need && !hasFieldNeed(host.state.team, inside.need)) {
    rt.channel = null;
    ui.channel.hidden = false;
    ui.channelTitle.textContent = `${inside.name || '专属撤离点'} · 条件不足`;
    ui.channelFill.style.width = '0%';
    ui.channelSub.textContent = `需存活的【${NEED_LABELS[inside.need] || inside.need}】宝可梦`;
    return;
  }
  const baseSec = Number(inside.seconds) > 0 ? Number(inside.seconds) : 12;
  const totalSec = baseSec + (!inside.need ? phase.extraExitSec : 0);
  if (!rt.channel || rt.channel.exitId !== inside.id) {
    rt.channel = { exitId: inside.id, name: inside.name || '撤离点', progress: 0, total: totalSec };
  }
  rt.channel.total = totalSec;
  rt.channel.progress += dt;
  const pct = clamp((rt.channel.progress / totalSec) * 100, 0, 100);
  ui.channel.hidden = false;
  ui.channelTitle.textContent = `正在撤离 · ${rt.channel.name}`;
  ui.channelFill.style.width = `${pct.toFixed(1)}%`;
  ui.channelSub.textContent = `剩余 ${Math.max(0, totalSec - rt.channel.progress).toFixed(1)}s（离开圈内中断）`;
  if (rt.channel.progress >= totalSec) {
    finishRaid(true, `经由 ${rt.channel.name} 成功撤离`);
  }
}

function stepRaid(dt) {
  if (!rt) return;
  rt.time += dt;
  // Keep party29 syncing teammate state & coop turns even while in battle
  rt.party?.step?.(dt, rt.player, currentLayerKey(), heroMon(), Boolean(rt.inBattle));
  if (rt.inBattle) return; // Pause raid timer & patrol while in battle

  rt.elapsed += dt;
  if (rt.protectLeft > 0) rt.protectLeft = Math.max(0, rt.protectLeft - dt);
  if (rt.doorCooldown > 0) rt.doorCooldown = Math.max(0, rt.doorCooldown - dt);

  if (!host.state.team.some((m) => m && m.hp > 0)) {
    return finishRaid(false, '出战队伍全灭');
  }

  // Tick loot28 every frame (continues during searching!)
  rt.loot?.tick?.(dt);

  // Managed pending capture guard: prevent accidental close/loss of captured mon
  if (rt.pendingCapture) {
    const stillPending = resolvePendingCaptureStatus();
    if (!stillPending) {
      if (rt.panelMode === 'pack') closePanel(false, true);
    } else {
      if (rt.panelMode !== 'pack' || !rt.loot?.busy?.() || ui.panelWrap?.hidden) {
        openPackPanel(rt.pendingCapture);
        toast('捕获尚未处置，请先编入队伍/封装进背包/放生');
      }
      return; // Pause movement & patrol while user resolves capture placement
    }
  } else if ((rt.panelMode === 'pack' || rt.panelMode === 'loot') && rt.loot && !rt.loot.busy()) {
    // Also catches loot28 closing via document-level Escape (which stopsPropagation before window)
    if (rt.panelMode === 'loot' && rt.panelNode?.id && !rt.openedNodeIds.has(rt.panelNode.id) && !rt.loot.has(rt.panelNode)) {
      rt.openedNodeIds.add(rt.panelNode.id);
      syncRaidGuardMeta();
    }
    closePanel(false, true);
  }

  // Movement (allow moving away during search to interrupt it cleanly!)
  let { vx, vy, manual } = moveVector();
  if (manual) rt.moveTarget = null;
  else if (rt.moveTarget && rt.panelMode !== 'loot') {
    const dx = rt.moveTarget.x - rt.player.x;
    const dy = rt.moveTarget.y - rt.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 6) rt.moveTarget = null;
    else { vx = dx / dist; vy = dy / dist; }
  }

  const moving = vx !== 0 || vy !== 0;
  rt.player.moving = moving;
  let playerMovedDist = 0;
  if (moving && rt.panelMode !== 'options' && rt.panelMode !== 'info' && rt.panelMode !== 'pack') {
    rt.player.dir = vecToDir(vx, vy);
    const ox = rt.player.x;
    const oy = rt.player.y;
    const nx = clamp(ox + vx * WALK_SPEED * dt, 12, rt.layer.w - 12);
    const ny = clamp(oy + vy * WALK_SPEED * dt, 12, rt.layer.h - 12);
    const walkFn = rt.layer.canWalk;
    if (typeof walkFn === 'function') {
      const okBoth = walkFn(nx, ny, host.state.team);
      if (okBoth) {
        rt.player.x = nx;
        rt.player.y = ny;
      } else {
        const okX = walkFn(nx, oy, host.state.team);
        const okY = walkFn(ox, ny, host.state.team);
        if (okX) rt.player.x = nx;
        if (okY) rt.player.y = ny;
        if (!okX && !okY && !walkFn(ox, oy, host.state.team)) {
          // Escape edge if spawned slightly out of bounds
          rt.player.x = nx;
          rt.player.y = ny;
        }
      }
    } else {
      rt.player.x = nx;
      rt.player.y = ny;
    }
    playerMovedDist = Math.hypot(rt.player.x - ox, rt.player.y - oy);
    if (playerMovedDist < 0.1 && !manual) {
      rt.moveTarget = null;
    }
  }
  if (playerMovedDist > 0.05) {
    rt.player.walkDist = (rt.player.walkDist || 0) + playerMovedDist;
    rt.player.walkTime = rt.player.walkDist / WALK_SPEED;
    rt.player.animMoving = true;
    rt.player.idleT = 0;
    appendTrail(rt.playerTrail, rt.player.x, rt.player.y);
  } else {
    rt.player.idleT = (rt.player.idleT || 0) + dt;
    if (rt.player.idleT > 0.12) rt.player.animMoving = false;
  }

  // Update real-path follower lagging ~0.8 tile behind trainer feet (never cuts walls on corners)
  if (!rt.playerTrail?.length) resetFollowerTo(rt, rt.player.x, rt.player.y, rt.player.dir);
  const fTarget = sampleTrailLag(rt.playerTrail, FOLLOWER_LAG_PX, rt.layer.canWalk, host.state.team);
  if (fTarget && rt.follower) {
    const fDx = fTarget.x - rt.follower.x;
    const fDy = fTarget.y - rt.follower.y;
    const fDist = Math.hypot(fDx, fDy);
    if (fDist > 0.08) {
      rt.follower.dir = vecToDir(fDx, fDy);
      rt.follower.x = fTarget.x;
      rt.follower.y = fTarget.y;
      rt.follower.walkDist += fDist;
      rt.follower.moving = true;
      rt.follower.idleT = 0;
    } else {
      rt.follower.idleT += dt;
      if (rt.follower.idleT > 0.12) rt.follower.moving = false;
    }
  } else if (rt.follower) {
    rt.follower.idleT += dt;
    if (rt.follower.idleT > 0.12) rt.follower.moving = false;
  }

  // Interrupt active node search if player walks away
  if (rt.panelMode === 'loot' && rt.panelNode) {
    const dist = Math.hypot(rt.player.x - rt.panelNode.x, rt.player.y - rt.panelNode.y);
    if (dist > CONTAINER_RADIUS + 20) {
      closePanel(true);
      toast('已远离目标，搜查中断');
    }
  }

  // First-visit zone scoring on surface (§2.7: +40 per zone, max 5 = 200)
  if (rt.layer === surface) {
    const z = surface.zone?.(rt.player.x, rt.player.y);
    if (z && !rt.visitedZones.has(z) && rt.visitedZones.size < 5) {
      rt.visitedZones.add(z);
      addScore(40, 'zone');
      toast(`探索新区域：${z}（+40分）`);
    }
  }

  // Nearest interactable prompt
  refreshPrompt();

  // Optional encounters35 step (gym / NPC guards / gates)
  rt.encounters?.step?.(dt, rt.player, rt.layer);
  if (rt.inBattle) return;

  // Patrol (F) runs ONLY on surface, continues while searching!
  if (rt.layer === surface && rt.patrol) {
    const hit = rt.patrol.step(rt.player, dt, rt.elapsed);
    for (const m of rt.patrol.mons || []) {
      if (m && m.alive !== false) updateMonMotion(m, dt);
    }
    if (hit && hit.mon && hit.mon.alive !== false) {
      triggerBattle(hit.mon, hit.kind || 'patrol');
      return;
    }
  } else if (!rt.encounters) {
    // Fallback underworld / interior guards when encounters35 is absent (persists alive state per layerKey)
    const guards = getLayerGuards(rt.layer);
    const canWalk = rt.layer.canWalk;
    for (const g of guards) {
      if (!g || g.alive === false) continue;
      g.patrolTimer = (g.patrolTimer || 0) - dt;
      if (g.patrolTimer <= 0) {
        g.patrolAngle = (g.patrolAngle || 0) + Math.PI * 0.65;
        g.patrolTimer = 2.0 + ((hashSeed(g.guardId) % 7) * 0.35);
      }
      if (rt.panelMode !== 'options' && rt.panelMode !== 'info' && rt.panelMode !== 'pack') {
        const vx = Math.cos(g.patrolAngle || 0);
        const vy = Math.sin(g.patrolAngle || 0);
        const nx = g.x + vx * UW_GUARD_SPEED * dt;
        const ny = g.y + vy * UW_GUARD_SPEED * dt;
        if (Math.hypot(nx - g.homeX, ny - g.homeY) <= UW_GUARD_ROAM && (typeof canWalk !== 'function' || canWalk(nx, ny, host.state.team))) {
          g.x = nx;
          g.y = ny;
          g.dir = vecToDir(vx, vy);
        } else {
          g.patrolAngle = (g.patrolAngle || 0) + Math.PI * 0.75;
          g.patrolTimer = 1.6;
        }
      }
      updateMonMotion(g, dt);
      if (rt.protectLeft <= 0 && rt.panelMode !== 'options' && rt.panelMode !== 'info' && rt.panelMode !== 'pack') {
        if (Math.hypot(g.x - rt.player.x, g.y - rt.player.y) <= UW_GUARD_RADIUS) {
          triggerBattle(g, 'guard');
          return;
        }
      }
    }
  }

  const phase = getDangerPhase(rt.elapsed);
  updateChannel(dt, phase);
}

function updateCanvasSize() {
  if (!ui.top || !ui.cvs) return { w: 480, h: 300 };
  const rw = Math.max(120, Math.floor(ui.top.clientWidth || window.innerWidth || 480));
  const rh = Math.max(120, Math.floor(ui.top.clientHeight || (window.innerHeight || 640) * 0.47));
  if (ui.cvs.width !== rw || ui.cvs.height !== rh) {
    ui.cvs.width = rw;
    ui.cvs.height = rh;
  }
  return { w: rw, h: rh };
}

function drawBallSprite(ctx, x, y, t) {
  const bob = Math.sin(t * 4 + x * 0.03) * 1.8;
  const imgUrl = itemUrl('ball');
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (imgUrl && typeof Image !== 'undefined') {
    if (!drawBallSprite._img) {
      const im = new Image();
      im.src = imgUrl;
      drawBallSprite._img = im;
    }
    const im = drawBallSprite._img;
    if (im.complete && im.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, Math.round(x - 10), Math.round(y - 16 + bob), 20, 20);
      ctx.restore();
      return;
    }
  }
  ctx.translate(x, y - 6 + bob);
  ctx.fillStyle = '#fffaf4';
  ctx.strokeStyle = '#1d3152';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#de3a31';
  ctx.beginPath();
  ctx.arc(0, 0, 7, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.stroke();
  ctx.fillStyle = '#fffaf4';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMinimap() {
  if (!rt || !ui.miniCvs || !ui.miniCtx) return;
  const mw = ui.miniCvs.width;
  const mh = ui.miniCvs.height;
  const layer = rt.layer;
  if (terrainCacheLayer !== layer || terrainCacheNight !== host.state.night) {
    if (!terrainCacheCanvas) {
      terrainCacheCanvas = SAFE_EL('canvas');
      terrainCacheCanvas.width = 320;
      terrainCacheCanvas.height = 180;
    }
    const tctx = terrainCacheCanvas.getContext('2d');
    tctx.clearRect(0, 0, 320, 180);
    tctx.fillStyle = '#244d38';
    tctx.fillRect(0, 0, 320, 180);
    tctx.imageSmoothingEnabled = false;
    layer.map?.(tctx, 320, 180);
    terrainCacheLayer = layer;
    terrainCacheNight = host.state.night;
  }
  const mctx = ui.miniCtx;
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, mw, mh);
  mctx.drawImage(terrainCacheCanvas, 0, 0, mw, mh);

  const sx = mw / Math.max(1, layer.w);
  const sy = mh / Math.max(1, layer.h);

  if (layer === surface) {
    if (miniState.expanded) {
      drawRegionLabels(mctx, sx, sy, mw, mh, { minGapX: 46, minGapY: 12, onlyImportant: false });
    }
    for (const d of surface.doors || []) {
      mctx.fillStyle = d.kind === 'cave' ? '#9c6ade' : '#42b855';
      mctx.fillRect(d.x * sx - 1.5, d.y * sy - 1.5, 3, 3);
    }
    for (const ex of surface.exits || []) {
      const sel = rt.target?.kind === 'exit' && String(rt.target.id) === String(ex.id);
      mctx.fillStyle = ex.need ? '#76d6ff' : '#ffe052';
      mctx.strokeStyle = sel ? '#de3a31' : '#1d3152';
      mctx.lineWidth = sel ? 2 : 1;
      mctx.beginPath();
      mctx.arc(ex.x * sx, ex.y * sy, sel ? 5 : 3.6, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
      if (miniState.expanded) {
        const tag = `${exitShortName(ex)}${ex.need ? '[' + (NEED_LABELS[ex.need]?.[0] || ex.need) + ']' : ''}`;
        mctx.font = 'bold 9px sans-serif';
        mctx.textAlign = 'center';
        const tw = mctx.measureText(tag).width + 4;
        mctx.fillStyle = 'rgba(253,250,242,0.92)';
        mctx.fillRect(ex.x * sx - tw / 2, ex.y * sy - 16, tw, 11);
        mctx.fillStyle = '#1d3152';
        mctx.fillText(tag, ex.x * sx, ex.y * sy - 7.5);
      }
    }
    if (rt.target) {
      mctx.save();
      mctx.strokeStyle = 'rgba(255,87,34,0.88)';
      mctx.lineWidth = 1.6;
      mctx.setLineDash([4, 3]);
      mctx.beginPath();
      mctx.moveTo(rt.player.x * sx, rt.player.y * sy);
      mctx.lineTo(rt.target.x * sx, rt.target.y * sy);
      mctx.stroke();
      mctx.setLineDash([]);
      mctx.translate(rt.target.x * sx, rt.target.y * sy);
      mctx.rotate(Math.PI / 4);
      mctx.fillStyle = '#ff5722';
      mctx.strokeStyle = '#fff';
      mctx.lineWidth = 1.2;
      mctx.fillRect(-3.8, -3.8, 7.6, 7.6);
      mctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
      mctx.restore();
    }
    for (const m of rt.patrol?.mons || []) {
      if (!m || m.alive === false) continue;
      mctx.fillStyle = '#ef4444';
      mctx.fillRect(m.x * sx - 1.5, m.y * sy - 1.5, 3, 3);
    }
  } else {
    for (const c of layer.containers || []) {
      const node = { ...c, kind: rt.activeDoorKind || c.kind || 'home' };
      if (rt.loot && !rt.loot.has(node)) continue;
      mctx.fillStyle = c.locked ? '#e59b22' : '#ff9d2e';
      mctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4);
    }
    for (const r of layer.returns || []) {
      mctx.fillStyle = '#42b855';
      mctx.fillRect(r.x * sx - 3, r.y * sy - 3, 6, 6);
    }
    for (const ex of activeLayerExits(layer)) {
      const sel = rt.target?.kind === 'exit' && String(rt.target.id) === String(ex.id);
      mctx.fillStyle = '#3ee88b';
      mctx.strokeStyle = sel ? '#de3a31' : '#0a2016';
      mctx.lineWidth = sel ? 2 : 1.2;
      mctx.beginPath();
      mctx.arc(ex.x * sx, ex.y * sy, sel ? 5.2 : 4, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
      if (miniState.expanded) {
        const tag = exitShortName(ex);
        mctx.font = 'bold 9px sans-serif';
        mctx.textAlign = 'center';
        const tw = mctx.measureText(tag).width + 4;
        mctx.fillStyle = 'rgba(253,250,242,0.92)';
        mctx.fillRect(ex.x * sx - tw / 2, ex.y * sy - 16, tw, 11);
        mctx.fillStyle = '#1d3152';
        mctx.fillText(tag, ex.x * sx, ex.y * sy - 7.5);
      }
    }
    if (rt.target && activeLayerExits(layer).length > 0) {
      mctx.save();
      mctx.strokeStyle = 'rgba(62,232,139,0.9)';
      mctx.lineWidth = 1.6;
      mctx.setLineDash([4, 3]);
      mctx.beginPath();
      mctx.moveTo(rt.player.x * sx, rt.player.y * sy);
      mctx.lineTo(rt.target.x * sx, rt.target.y * sy);
      mctx.stroke();
      mctx.setLineDash([]);
      mctx.restore();
    }
    const encGuards = rt.encounters?.getState?.()?.guards;
    if (Array.isArray(encGuards) && encGuards.length > 0 && Array.isArray(layer.guards)) {
      const clearedSet = new Set(encGuards.filter((x) => x && x.cleared).map((x) => String(x.id)));
      for (const g of layer.guards) {
        if (!g || clearedSet.has(String(g.id))) continue;
        mctx.fillStyle = String(g.role || '').includes('boss') ? '#b91c1c' : '#ef4444';
        mctx.fillRect(g.x * sx - 2, g.y * sy - 2, 4, 4);
      }
    } else {
      for (const g of getLayerGuards(layer)) {
        if (!g || g.alive === false) continue;
        mctx.fillStyle = g.boss ? '#b91c1c' : '#ef4444';
        mctx.fillRect(g.x * sx - 2, g.y * sy - 2, 4, 4);
      }
    }
  }
  for (const b of activeBalls(layer)) {
    if (rt.loot && !rt.loot.has({ ...b, type: 'ball' })) continue;
    mctx.fillStyle = '#ff6b9d';
    mctx.fillRect(b.x * sx - 1.5, b.y * sy - 1.5, 3, 3);
  }
  mctx.fillStyle = '#ffffff';
  mctx.strokeStyle = '#1d3152';
  mctx.lineWidth = 1.6;
  mctx.beginPath();
  mctx.arc(rt.player.x * sx, rt.player.y * sy, 3.6, 0, Math.PI * 2);
  mctx.fill();
  mctx.stroke();
}

function renderRaid() {
  if (!rt || !ui.ctx) return;
  const { w: vw, h: vh } = updateCanvasSize();
  const layer = rt.layer;
  const viewW = Math.min(layer.w, vw);
  const viewH = Math.min(layer.h, vh);
  const camX = Math.round(layer.w <= vw ? (layer.w - vw) / 2 : clamp(rt.player.x - vw / 2, 0, layer.w - vw));
  const camY = Math.round(layer.h <= vh ? (layer.h - vh) / 2 : clamp(rt.player.y - vh / 2, 0, layer.h - vh));
  const view = { x: camX, y: camY, w: vw, h: vh };
  rt.cam = { x: camX, y: camY, w: viewW, h: viewH };

  const ctx = ui.ctx;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = layer === surface ? '#1e503d' : '#1b202b';
  ctx.fillRect(0, 0, vw, vh);

  const renderActors = [];
  const fgActors = [];
  const postOverlays = [];

  ctx.save();
  ctx.translate(-camX, -camY);
  layer.draw?.(ctx, view, rt.time, Boolean(host.state.night));

  // Exits (surface only)
  if (layer === surface) {
    const pulse = 0.5 + Math.sin(rt.time * 4) * 0.2;
    for (const ex of surface.exits || []) {
      const r = Number.isFinite(ex.r) ? ex.r : EXIT_RADIUS;
      ctx.save();
      ctx.strokeStyle = ex.need ? `rgba(118,214,255,${pulse})` : `rgba(255,224,82,${pulse})`;
      ctx.fillStyle = ex.need ? 'rgba(118,214,255,0.18)' : 'rgba(255,224,82,0.18)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const lbl = `${ex.name || '撤离点'}${ex.need ? ' [' + (NEED_LABELS[ex.need] || ex.need) + ']' : ''}`;
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = 'rgba(253,250,242,0.92)';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 1.5;
      const ly = ex.y - r - 18;
      ctx.fillRect(ex.x - tw / 2, ly, tw, 16);
      ctx.strokeRect(ex.x - tw / 2, ly, tw, 16);
      ctx.fillStyle = '#1d3152';
      ctx.fillText(lbl, ex.x, ly + 11.5);
      ctx.restore();
    }
    // Door markers when nearby
    for (const door of surface.doors || []) {
      const d = Math.hypot(rt.player.x - door.x, rt.player.y - door.y);
      if (d > 220) continue;
      ctx.save();
      ctx.fillStyle = door.kind === 'cave' ? 'rgba(156,106,222,0.65)' : 'rgba(255,229,138,0.75)';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(door.x, door.y, d <= DOOR_RADIUS ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Return markers
    for (const ret of layer.returns || []) {
      const near = Math.hypot(rt.player.x - ret.x, rt.player.y - ret.y) <= DOOR_RADIUS;
      ctx.save();
      ctx.fillStyle = near ? 'rgba(255,229,138,0.85)' : 'rgba(66,184,85,0.65)';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ret.x, ret.y, near ? 12 : 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Container unsearched hints
    for (const c of layer.containers || []) {
      const node = { ...c, kind: rt.activeDoorKind || c.kind || 'home' };
      if (rt.loot && !rt.loot.has(node)) continue;
      const near = Math.hypot(rt.player.x - c.x, rt.player.y - c.y) <= CONTAINER_RADIUS;
      const bob = Math.sin(rt.time * 5 + c.x) * 2;
      ctx.save();
      ctx.fillStyle = c.locked ? '#e59b22' : '#ffe58a';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 18 + bob, near ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Underworld extraction points (emerald pulsing beacon, separate from returns)
    const uwPulse = 0.52 + Math.sin(rt.time * 4.2) * 0.22;
    for (const ex of activeLayerExits(layer)) {
      const r = Number.isFinite(ex.r) ? ex.r : EXIT_RADIUS;
      ctx.save();
      ctx.strokeStyle = `rgba(62,232,139,${uwPulse})`;
      ctx.fillStyle = 'rgba(62,232,139,0.18)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const lbl = `${ex.name || '地下撤离点'} · ${Number(ex.seconds) || 12}s`;
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = 'rgba(253,250,242,0.92)';
      ctx.strokeStyle = '#1d3152';
      ctx.lineWidth = 1.5;
      const ly = ex.y - r - 18;
      ctx.fillRect(ex.x - tw / 2, ly, tw, 16);
      ctx.strokeRect(ex.x - tw / 2, ly, tw, 16);
      ctx.fillStyle = '#0f4c2f';
      ctx.fillText(lbl, ex.x, ly + 11.5);
      ctx.restore();
    }
    // Fallback underworld guard sprites (when encounters35 is absent) — Y-sorted & foreground-masked
    if (!rt.encounters) for (const g of getLayerGuards(layer)) {
      if (!g || g.alive === false) continue;
      if (g.x < camX - 64 || g.x > camX + vw + 64 || g.y < camY - 64 || g.y > camY + vh + 64) continue;
      const fx = Math.round(g.x);
      const fy = Math.round(g.y);
      const isAlpha = Boolean(g.boss || g.isAlpha);
      const isElite = !isAlpha && Boolean(g.elite);
      const szMeta = getFieldMonSize(g.id, { alpha: isAlpha });
      const dir = normalizeDir(g.dir);
      const motion = getMonMotion(g);
      fgActors.push({ x: fx, y: fy });
      renderActors.push({
        y: fy, order: 0,
        drawWorld: () => {
          drawMonShadow(ctx, fx, fy, g.id, { alpha: isAlpha, elite: isElite });
          const ok = drawWalk(ctx, g.id, fx, fy, szMeta.height, dir, motion.moving ? motion.dist / WALK_SPEED : 0, {
            exact: true, distance: motion.dist, moving: motion.moving, alpha: isAlpha,
          });
          if (!ok) drawMon(ctx, g.id, fx, fy, szMeta.height, false, 0);
        },
      });
      if (Math.hypot(rt.player.x - g.x, rt.player.y - g.y) <= 180) {
        const tag = `${g.label || '守卫'} Lv.${g.level}`;
        postOverlays.push(() => {
          const sx = fx - camX;
          const sy = fy - camY;
          ctx.save();
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(tag).width + 8;
          ctx.fillStyle = isAlpha ? 'rgba(140,30,26,0.92)' : 'rgba(29,49,82,0.88)';
          ctx.fillRect(Math.round(sx - tw / 2), Math.round(sy - szMeta.height - 14), Math.round(tw), 13);
          ctx.fillStyle = '#fdfaf2';
          ctx.fillText(tag, sx, Math.round(sy - szMeta.height - 4.5));
          ctx.restore();
        });
      }
    }
  }

  // Ground pokeballs drawn by E (unified activeBalls reference, Y-sorted with actors)
  for (const b of activeBalls(layer)) {
    if (rt.loot && !rt.loot.has({ ...b, type: 'ball' })) continue;
    const bx = Math.round(b.x);
    const by = Math.round(b.y);
    renderActors.push({ y: by, order: -1, drawWorld: () => drawBallSprite(ctx, bx, by, rt.time) });
  }

  // Optional encounters35 world overlays (world coords — inside ctx.translate, exact integer camera)
  rt.encounters?.draw?.(ctx, layer, camX, camY, rt.time);

  // Move target ring
  if (rt.moveTarget) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,248,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(rt.moveTarget.x), Math.round(rt.moveTarget.y), 7 + Math.sin(rt.time * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Patrol monsters (surface only) — calibrated size, alpha ~1.35x (<=36px), distance-driven gait
  if (layer === surface) {
    for (const m of rt.patrol?.mons || []) {
      if (!m || m.alive === false) continue;
      if (m.x < camX - 64 || m.x > camX + vw + 64 || m.y < camY - 64 || m.y > camY + vh + 64) continue;
      const fx = Math.round(m.x);
      const fy = Math.round(m.y);
      const role = String(m.role || '').toLowerCase();
      const isAlpha = Boolean(m.isAlpha || m.boss || role === 'alpha' || role === 'boss');
      const isElite = !isAlpha && Boolean(m.elite || role === 'elite' || role === 'rocket');
      const szMeta = getFieldMonSize(m.id, { alpha: isAlpha });
      const dir = normalizeDir(m.dir);
      const motion = getMonMotion(m);
      fgActors.push({ x: fx, y: fy });
      renderActors.push({
        y: fy, order: 0,
        drawWorld: () => {
          drawMonShadow(ctx, fx, fy, m.id, { alpha: isAlpha, elite: isElite });
          const ok = drawWalk(ctx, m.id, fx, fy, szMeta.height, dir, motion.moving ? motion.dist / WALK_SPEED : 0, {
            exact: true, distance: motion.dist, moving: motion.moving, alpha: isAlpha,
          });
          if (!ok) drawMon(ctx, m.id, fx, fy, szMeta.height, false, 0);
        },
      });
      if (isAlpha && Math.hypot(rt.player.x - m.x, rt.player.y - m.y) <= 220) {
        const tag = `头目 Lv.${m.level || '?'}`;
        postOverlays.push(() => {
          const sx = fx - camX;
          const sy = fy - camY;
          ctx.save();
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(tag).width + 8;
          ctx.fillStyle = 'rgba(140,30,26,0.92)';
          ctx.strokeStyle = '#ffe58a';
          ctx.lineWidth = 1;
          const bx = Math.round(sx - tw / 2);
          const by = Math.round(sy - szMeta.height - 15);
          ctx.fillRect(bx, by, Math.round(tw), 13);
          ctx.strokeRect(bx, by, Math.round(tw), 13);
          ctx.fillStyle = '#fff5d6';
          ctx.fillText(tag, sx, by + 9.5);
          ctx.restore();
        });
      }
    }
  }

  // Local follower (active lead mon following real walked path ~0.8 tile behind trainer)
  const h = heroMon();
  if (h && rt.follower) {
    const ffx = Math.round(rt.follower.x);
    const ffy = Math.round(rt.follower.y);
    const fSz = getFieldMonSize(h.id);
    fgActors.push({ x: ffx, y: ffy });
    renderActors.push({
      y: ffy, order: 0,
      drawWorld: () => {
        drawMonShadow(ctx, ffx, ffy, h.id);
        const ok = drawWalk(ctx, h.id, ffx, ffy, fSz.height, rt.follower.dir, rt.follower.moving ? rt.follower.walkDist / WALK_SPEED : 0, {
          exact: true, distance: rt.follower.walkDist, moving: rt.follower.moving,
        });
        if (!ok) drawMon(ctx, h.id, ffx, ffy, fSz.height, false, 0);
      },
    });
  }

  // Local player human trainer (PE-044: foot-bottom anchor, trainer38.js, no Pokémon fallback)
  const pfx = Math.round(rt.player.x);
  const pfy = Math.round(rt.player.y);
  fgActors.push({ x: pfx, y: pfy });
  renderActors.push({
    y: pfy, order: 1,
    drawWorld: () => {
      const wt = rt.player.animMoving ? rt.player.walkTime : 0;
      const ok = typeof TRAINER_MOD?.drawTrainer === 'function'
        ? Boolean(TRAINER_MOD.drawTrainer(ctx, pfx, pfy, rt.player.dir, wt, 0))
        : false;
      if (!ok) drawFallbackFootRing(ctx, pfx, pfy);
    },
  });

  // Online teammates (human trainer + follower) collected for unified Y-sort & drawForeground
  const peerEntries = typeof rt.party?.getRenderEntries === 'function' ? rt.party.getRenderEntries() : null;
  if (Array.isArray(peerEntries)) {
    for (const pe of peerEntries) {
      if (!pe || !Number.isFinite(pe.x) || !Number.isFinite(pe.y)) continue;
      if (pe.x < camX - 64 || pe.x > camX + vw + 64 || pe.y < camY - 64 || pe.y > camY + vh + 64) continue;
      fgActors.push({ x: pe.x, y: pe.y });
      renderActors.push({ y: pe.y, order: pe.order ?? 0, drawWorld: () => pe.drawWorld(ctx) });
    }
  }

  renderActors.sort((a, b) => (a.y - b.y) || (a.order - b.order));
  for (let i = 0; i < renderActors.length; i++) renderActors[i].drawWorld();
  ctx.restore();

  // Localized foreground occlusion pass (untransformed screen ctx, exact same integer camera)
  if (typeof layer.drawForeground === 'function' && fgActors.length > 0) {
    layer.drawForeground(ctx, camX, camY, vw, vh, fgActors);
  }

  // Post-foreground overlays (never occluded by grass/canopies)
  for (let i = 0; i < postOverlays.length; i++) postOverlays[i]();
  if (typeof rt.party?.drawOverlays === 'function') {
    rt.party.drawOverlays(ctx, camX, camY);
  } else {
    rt.party?.draw?.(ctx, camX, camY);
  }
  updateEdgeDirPointer(camX, camY, vw, vh);
}

function loop(now) {
  if (!raidActive || !rt) return;
  const dt = lastFrameMs ? Math.min(0.05, (now - lastFrameMs) / 1000) : 0.016;
  lastFrameMs = now;
  stepRaid(dt);
  if (!raidActive || !rt) return;
  renderRaid();
  hudTick += dt;
  minimapTick += dt;
  if (hudTick >= 0.25) { hudTick = 0; syncHud(); }
  if (minimapTick >= 0.12) { minimapTick = 0; drawMinimap(); }
  rafId = requestAnimationFrame(loop);
}

function bindRaidUi() {
  ui.btnBag.addEventListener('click', openBagPanel);
  ui.btnOpts.addEventListener('click', () => (rt?.panelMode === 'options' ? closePanel(false) : openOptionsPanel()));
  ui.btnTime.addEventListener('click', () => { host?.toggleNight?.(); terrainCacheNight = null; syncHud(); });
  ui.btnMusic.addEventListener('click', () => { host?.toggleMusic?.(); syncHud(); });
  ui.btnExit.addEventListener('click', openAbandonConfirm);
  ui.panelClose.addEventListener('click', () => closePanel(true));
  // Single-close-button embedding: intercept loot28's own × button cleanly
  ui.panelBody.addEventListener('click', (e) => {
    if (!rt) return;
    if (e.target?.closest?.('.l28-close')) {
      if (resolvePendingCaptureStatus()) {
        e.preventDefault();
        e.stopPropagation();
        toast('请先处置捕获的宝可梦（编入队伍/封装/放生）');
        return;
      }
      queueMicrotask(() => {
        if (rt && rt.panelMode === 'loot' && !rt.loot?.busy?.()) {
          closePanel(false, true);
        }
      });
    }
  }, true);
  ui.panelBody.addEventListener('click', (e) => {
    if (!rt?.pendingCapture) return;
    const btn = e.target?.closest?.('button');
    if (btn && String(btn.textContent || '').includes('确认放生')) {
      rt.releaseConfirmed = true;
    }
  });
  ui.navBtn.addEventListener('click', cycleExitTarget);
  ui.navMap.addEventListener('click', () => setMiniExpanded(!miniState.expanded));
  ui.edgeDir.addEventListener('click', () => setMiniExpanded(true));
  ui.teamPill.addEventListener('click', () => (rt?.panelMode === 'info' ? closePanel(false) : openTeamInfoPanel()));
  ui.act.addEventListener('click', doInteract);
  ui.prompt.addEventListener('click', doInteract);
  ui.miniExp.addEventListener('click', () => setMiniExpanded(!miniState.expanded));
  ui.miniZin.addEventListener('click', () => setMiniZoom(1.3));
  ui.miniZout.addEventListener('click', () => setMiniZoom(0.75));

  ui.miniStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.r28-mini-tools')) return;
    miniState.pointerId = e.pointerId;
    miniState.sx = e.clientX;
    miniState.sy = e.clientY;
    miniState.spx = miniState.panX;
    miniState.spy = miniState.panY;
    miniState.moved = false;
    safeCapture(ui.miniStage, e.pointerId);
  });
  ui.miniStage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== miniState.pointerId || !miniState.expanded) return;
    const dx = e.clientX - miniState.sx;
    const dy = e.clientY - miniState.sy;
    if (Math.hypot(dx, dy) > 6) miniState.moved = true;
    miniState.panX = miniState.spx + dx;
    miniState.panY = miniState.spy + dy;
    syncMiniTransform();
  });
  ui.miniStage.addEventListener('pointerup', (e) => {
    if (e.pointerId !== miniState.pointerId) return;
    miniState.pointerId = null;
    if (miniState.moved || !rt || rt.inBattle) return;
    const rect = ui.miniCvs.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const wx = ((e.clientX - rect.left) / rect.width) * rt.layer.w;
    const wy = ((e.clientY - rect.top) / rect.height) * rt.layer.h;
    const layerExits = activeLayerExits(rt.layer);
    if (miniState.expanded && miniState.tapMode === 'mark' && (rt.layer === surface || layerExits.length > 0)) {
      const tolW = (24 / rect.width) * rt.layer.w;
      const tolH = (24 / rect.height) * rt.layer.h;
      const tol = Math.max(tolW, tolH);
      let hit = null;
      let bestD = tol;
      for (const ex of layerExits) {
        const d = Math.hypot(ex.x - wx, ex.y - wy);
        if (d < bestD) { bestD = d; hit = { id: ex.id, x: ex.x, y: ex.y, name: ex.name || ex.id || '撤离点', kind: 'exit', need: ex.need || '' }; }
      }
      if (!hit && rt.layer === surface) {
        for (const dr of surface.doors || []) {
          const d = Math.hypot(dr.x - wx, dr.y - wy);
          if (d < bestD) { bestD = d; hit = { id: dr.id, x: dr.x, y: dr.y, name: dr.name || dr.kind, kind: dr.kind === 'cave' ? 'cave' : 'door', need: '' }; }
        }
      } else if (!hit) {
        for (const ret of rt.layer.returns || []) {
          const d = Math.hypot(ret.x - wx, ret.y - wy);
          if (d < bestD) { bestD = d; hit = { id: ret.id || ret.doorId, x: ret.x, y: ret.y, name: ret.name || '返回地表', kind: 'door', need: '' }; }
        }
      }
      rt.target = hit || { id: 'custom', x: clamp(wx, 12, rt.layer.w - 12), y: clamp(wy, 12, rt.layer.h - 12), name: '自定义标记', kind: 'custom', need: '' };
      syncNavGuide();
      renderExpandedBar();
      drawMinimap();
      const tiles = Math.round(Math.hypot(rt.target.x - rt.player.x, rt.target.y - rt.player.y) / 32);
      const c = getCompassDir(rt.target.x - rt.player.x, rt.target.y - rt.player.y);
      toast(`已标记：${rt.target.name}（${c.arrow}${c.label} ${tiles}格）`);
      return;
    }
    rt.moveTarget = { x: clamp(wx, 12, rt.layer.w - 12), y: clamp(wy, 12, rt.layer.h - 12) };
  });
  ui.miniStage.addEventListener('pointercancel', () => { miniState.pointerId = null; });

  ui.cvs.addEventListener('pointerdown', (e) => {
    if (!rt || rt.inBattle || rt.panelMode === 'options' || rt.panelMode === 'info' || rt.panelMode === 'pack') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = ui.cvs.getBoundingClientRect();
    const wx = rt.cam.x + (e.clientX - rect.left);
    const wy = rt.cam.y + (e.clientY - rect.top);
    rt.moveTarget = { x: clamp(wx, 12, rt.layer.w - 12), y: clamp(wy, 12, rt.layer.h - 12) };
  });

  const updateJoy = (cx, cy) => {
    const rect = ui.joy.getBoundingClientRect();
    const mx = rect.left + rect.width / 2;
    const my = rect.top + rect.height / 2;
    const maxR = Math.max(18, rect.width * 0.31);
    const dx = cx - mx;
    const dy = cy - my;
    const d = Math.hypot(dx, dy);
    const c = Math.min(maxR, d);
    const nx = d > 0 ? dx / d : 0;
    const ny = d > 0 ? dy / d : 0;
    ui.joyKnob.style.transform = `translate(${nx * c}px, ${ny * c}px)`;
    const mag = c / maxR;
    joyVec.x = mag > 0.12 ? nx * mag : 0;
    joyVec.y = mag > 0.12 ? ny * mag : 0;
  };
  ui.joy.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyPointerId = e.pointerId;
    ui.joy.classList.add('is-active');
    safeCapture(ui.joy, e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  ui.joy.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });
  const endJoy = (e) => { if (e.pointerId === joyPointerId) resetJoystick(); };
  ui.joy.addEventListener('pointerup', endJoy);
  ui.joy.addEventListener('pointercancel', endJoy);

  if (!keyBound) {
    keyBound = true;
    window.addEventListener('keydown', (e) => {
      if (!raidActive && !dropMapOpen) return;
      if (dropMapOpen) {
        if (e.code === 'Escape') closeRaid28Map();
        if (e.code === 'Enter') confirmDropStart(selectedDrop || drops[0]);
        return;
      }
      if (rt?.inBattle) return;
      if (e.code === 'Escape' && rt?.panelMode) return closePanel(true);
      if (e.target?.closest?.('input,textarea,select')) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      keys.add(e.code);
      if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && !e.target?.closest?.('button')) doInteract();
      if (e.code === 'KeyB') openBagPanel();
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); resetJoystick(); });
  }
  ensureWindowResizeBound();
}

function resolveLaunchParams(drop, opts = {}) {
  const rank = normalizeRank(opts.rank ?? host?.rank ?? host?.state?.rank ?? 1);
  const startMs = Number.isFinite(Number(opts.startMs)) && Number(opts.startMs) > 0
    ? Math.floor(Number(opts.startMs))
    : Date.now();
  let seed = Number.isFinite(Number(opts.seed)) && Number(opts.seed) > 0
    ? (Math.floor(Number(opts.seed)) & 0x7fffffff)
    : 0;
  if (!seed) {
    if (online?.code) {
      seed = hashSeed(`${online.code}:${drop?.id || ''}:${startMs}`);
    } else {
      const runsNext = ((host?.state?.stats?.runs) || 0) + 1;
      seed = ((startMs & 0x7fffffff) ^ (runsNext * 2654435761)) >>> 0;
      seed = (seed & 0x7fffffff) || 1;
    }
  }
  return { rank, startMs, seed };
}

function confirmDropStart(drop) {
  if (!host || !drop) return;
  const { rank, startMs, seed } = resolveLaunchParams(drop, { rank: host.rank ?? host.state?.rank ?? 1 });
  const amHost = !isDebugActive() && Boolean(online?.code && (!online.host || !online.pid || online.host === online.pid));
  if (amHost) {
    online.emit('start', { dropId: drop.id, seed, rank, startMs });
    online.setState?.({ phase: 'raid', dropId: drop.id, rank, layer: 'surface' });
  }
  startRaid(drop, { seed, rank, startMs, fromBroadcast: false });
}

function startRaid(drop, launchOpts = {}) {
  if (!host || !drop) return;
  const s = host.state;
  const aliveIdx = s.team.findIndex((m) => m && m.hp > 0);
  if (!s.team.length || aliveIdx < 0) {
    toast('队伍已无存活精灵，请先前往营地恢复或申请救助');
    dropMapOpen = false;
    if (dropOv) dropOv.hidden = true;
    host.showCamp?.();
    return;
  }
  if (!s.team[s.activeIdx] || s.team[s.activeIdx].hp <= 0) {
    s.activeIdx = aliveIdx;
  }

  const { rank, startMs, seed } = resolveLaunchParams(drop, launchOpts);
  const tierCfg = getTier(rank);

  // Strip legacy removed item `scroll` from bag if present (no compensation, other items preserved)
  if (s.bag && Object.prototype.hasOwnProperty.call(s.bag, 'scroll')) {
    try { delete s.bag.scroll; } catch { /* ignore read-only bag */ }
  }

  const isDebug = isDebugActive();
  // Backup immutable pre-raid camp snapshot BEFORE mutating raid state; NEVER write mid-raid bag/team to SAVE_KEY
  const preCamp = snapshotCampState(s, 1);
  if (!isDebug && typeof host.commitCampSave === 'function') host.commitCampSave(preCamp);
  s.stats.runs = preCamp.stats.runs;

  dropMapOpen = false;
  if (dropOv) dropOv.hidden = true;
  host.hideCamp?.();
  ensureRaidDom();
  raidRoot.hidden = false;
  if (ui.channel) ui.channel.hidden = true;
  terrainCacheLayer = null;

  const surfaceBalls = selectSurfaceBalls(surface.balls || [], { seed, surface, drops });

  const loot = createLoot({
    bag: s.bag,
    team: s.team,
    items: host.items,
    seed,
    rank,
    toast: (msg) => toast(msg),
    score: (n) => addScore(n, 'loot'),
    noise: (n) => emitNoise(n),
  });

  const patrol = createPatrol(surface, drops, host.makeMon, { rank, seed });
  patrol?.protect?.(PROTECT_AFTER_BATTLE);

  const party = !isDebug && typeof PARTY_MOD?.createParty === 'function'
    ? PARTY_MOD.createParty({
      online,
      seed,
      toast: (msg) => toast(msg),
      onJoin: (mon) => triggerBattle(mon, 'party'),
    })
    : null;

  const encounters = typeof ENCOUNTERS_MOD?.createEncounters === 'function'
    ? ENCOUNTERS_MOD.createEncounters({
      surface,
      rank,
      seed,
      team: s.team,
      makeMon: host.makeMon,
      online: isDebug ? null : online,
      toast: (msg) => toast(msg),
      battle: (mon, done) => triggerBattle(mon, 'encounter', { onEncounterDone: done }),
    })
    : null;

  rt = {
    isDebug,
    startedAt: startMs,
    startMs,
    seed,
    rank,
    tier: tierCfg,
    dropId: drop.id,
    preCamp,
    openedNodeIds: new Set(),
    layer: surface,
    surfaceBalls,
    underworldBalls: null,
    activeDoor: null,
    activeDoorKind: null,
    interiorCache: new Map(),
    layerGuards: new Map(),
    surfaceTarget: null,
    loot,
    patrol,
    party,
    encounters,
    player: { x: drop.x, y: drop.y, dir: 'down', walkTime: 0, walkDist: 0, moving: false, animMoving: false, idleT: 0 },
    playerTrail: [{ x: drop.x, y: drop.y }],
    follower: { x: drop.x, y: drop.y, dir: 'down', walkDist: 0, moving: false, idleT: 0 },
    cam: { x: 0, y: 0, w: 480, h: 300 },
    moveTarget: null,
    target: pickNearestExitTarget(drop.x, drop.y, s.team, { layer: surface }),
    channel: null,
    panelMode: null,
    panelNode: null,
    pendingCapture: null,
    releaseConfirmed: false,
    inBattle: false,
    protectLeft: PROTECT_AFTER_BATTLE,
    doorCooldown: 0,
    elapsed: 0,
    time: 0,
    score: 0,
    scoreParts: { zone: 0, battle: 0, catch: 0, loot: 0 },
    visitedZones: new Set(),
    wildWinScored: 0,
    runWins: 0,
    runCaught: 0,
    caughtList: [],
    preBag: cloneDict(s.bag),
  };

  raidActive = true;
  lastFrameMs = 0;
  hudTick = 0;
  minimapTick = 0;
  syncRaidGuardMeta();
  closePanel(false, true);
  setMiniExpanded(false);
  renderLegendRow();
  renderExpandedBar();
  syncFieldAudio();
  syncHud();
  renderRaid();
  drawMinimap();
  toast(isDebug
    ? `已进入 ${drop.name || '翠叶林湾'}（${tierCfg.name} · 调试沙盒不存档/不联网）`
    : `已进入 ${drop.name || '翠叶林湾'}（${tierCfg.name}）· 刷新不带出未撤离战利品`);
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

export function openRaid28Map(ctx, dropId) {
  if (ctx) host = ctx;
  if (!host) return;
  ensureRoomStartSub();
  if (!host.state?.team?.some?.((m) => m && m.hp > 0)) {
    host.showCamp?.();
    host.onNoAliveTeam?.();
    return;
  }
  if (!Array.isArray(drops) || !drops.length) {
    return;
  }
  // When dropId is provided (e.g. room member auto-follow), skip drop selection screen
  if (dropId) {
    const targetDrop = drops.find((d) => String(d.id) === String(dropId)) || drops[0];
    selectedDrop = targetDrop;
    const matchStart = lastRoomStart
      && (!online?.code || lastRoomStart.code === String(online.code))
      && (!lastRoomStart.dropId || lastRoomStart.dropId === String(dropId))
      ? lastRoomStart
      : null;
    const sharedStartMs = matchStart?.startMs || host.startMs || Date.now();
    const sharedRank = matchStart?.rank ?? host.rank ?? host.state?.rank ?? 1;
    const sharedSeed = matchStart?.seed || host.seed || (online?.code ? hashSeed(`${online.code}:${targetDrop.id}:${matchStart?.startMs || ''}`) : 0);
    if (!isDebugActive() && online?.code) {
      online.setState?.({ phase: 'raid', dropId: targetDrop.id, rank: normalizeRank(sharedRank), layer: 'surface' });
    }
    startRaid(targetDrop, { seed: sharedSeed, rank: sharedRank, startMs: sharedStartMs, fromBroadcast: true });
    return;
  }
  ensureDropDom();
  if (!selectedDrop) selectedDrop = drops[0];
  dmState.zoom = 1;
  dmState.panX = 0;
  dmState.panY = 0;
  dropMapOpen = true;
  dropOv.hidden = false;
  host.hideCamp?.();
  playCue('open');
  syncDropQuick();
  renderDropMap();
}

export function closeRaid28Map() {
  dropMapOpen = false;
  if (dropOv) dropOv.hidden = true;
  if (!raidActive) host?.showCamp?.();
}

export function isRaid28Active() {
  return raidActive || dropMapOpen;
}

export function isRaid28InProgress() {
  return raidActive;
}

export function getRaid28DebugBalls() {
  if (!rt) return null;
  const sBalls = Array.isArray(rt.surfaceBalls) ? rt.surfaceBalls : [];
  const curBalls = activeBalls(rt.layer);
  return {
    seed: rt.seed,
    surfaceCount: sBalls.length,
    surfaceIds: sBalls.map((b) => b.id),
    surfaceBalls: sBalls.map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y, tier: b.tier })),
    activeLayerKey: currentLayerKey(),
    activeCount: curBalls.length,
    activeIds: curBalls.map((b) => b.id),
  };
}
