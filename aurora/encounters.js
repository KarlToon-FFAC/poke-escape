// Field encounter controller (PE-018A): visible patrol routes + tall-grass ambush encounters.
// Shares exact drawn tall-grass hit rects from ./land.js and keeps all species IDs in 0..3
// so names, sprites, types, and moves stay 1:1 with battle.js MON_SPECS.

import { FIELD_TALL_GRASS_RECTS } from './land.js';

const BATTLE_SPECIES_IDS = Object.freeze([0, 1, 2, 3]); // 小火龙, 杰尼龟, 妙蛙种子, 波波
const PATROL_TRIGGER_RADIUS = 30; // matches main.js field encounter hit distance
const GRASS_STEP_PX = 16;
const GRASS_ENCOUNTER_CHANCE = 0.1;
const TELEPORT_DIST_PX = 48;
const TELEPORT_SPEED_PX = 400;

// 8 back-and-forth routes covering key crossroads, supplies, and extraction corridor.
// All stay clear of water (y >= 480), DROPS spawns (east 150,360 / north 240,170 / west 640,335),
// and static obstacles while leaving bypass room around every patrol.
const PATROL_SPECS = Object.freeze([
  { id: 3, lvOffset: 0, speed: 44, phase: 0.15, route: Object.freeze([{ x: 205, y: 262 }, { x: 335, y: 262 }]) }, // 东口-北坡岔路 / 宝箱1南侧
  { id: 2, lvOffset: 0, speed: 40, phase: 0.65, route: Object.freeze([{ x: 365, y: 155 }, { x: 495, y: 155 }]) }, // 北侧草地通道
  { id: 1, lvOffset: 1, speed: 38, phase: 0.35, route: Object.freeze([{ x: 456, y: 222 }, { x: 530, y: 222 }]) }, // 中央宝箱2北侧守卫
  { id: 0, lvOffset: 0, speed: 42, phase: 0.80, route: Object.freeze([{ x: 270, y: 398 }, { x: 415, y: 398 }]) }, // 南侧药剂1补给通道
  { id: 3, lvOffset: 1, speed: 46, phase: 0.25, route: Object.freeze([{ x: 580, y: 155 }, { x: 695, y: 155 }]) }, // 药剂2北侧 / 撤离上路
  { id: 1, lvOffset: 1, speed: 40, phase: 0.50, route: Object.freeze([{ x: 705, y: 235 }, { x: 790, y: 235 }]) }, // 宝箱4北侧 / 撤离南口
  { id: 2, lvOffset: 1, speed: 38, phase: 0.10, route: Object.freeze([{ x: 782, y: 320 }, { x: 782, y: 402 }]) }, // 宝箱3东侧 / 东南通道
  { id: 0, lvOffset: 1, speed: 44, phase: 0.70, route: Object.freeze([{ x: 732, y: 112 }, { x: 732, y: 185 }]) }, // 撤离点西侧主通道
]);

function isPointInTallGrass(x, y) {
  for (let i = 0; i < FIELD_TALL_GRASS_RECTS.length; i++) {
    const r = FIELD_TALL_GRASS_RECTS[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
      return true;
    }
  }
  return false;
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
  if (route.length === 1 || totalLen <= 0) {
    return { x: route[0].x, y: route[0].y };
  }
  const period = totalLen * 2;
  const wrapped = ((distAlong % period) + period) % period;
  const d = wrapped <= totalLen ? wrapped : period - wrapped;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (d <= acc + len || i === segLens.length - 1) {
      const t = len > 0 ? Math.max(0, Math.min(1, (d - acc) / len)) : 0;
      const a = route[i];
      const b = route[i + 1];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    acc += len;
  }
  const last = route[route.length - 1];
  return { x: last.x, y: last.y };
}

export function createEncounters(mkWild, baseLevel = 4) {
  if (typeof mkWild !== 'function') {
    throw new TypeError('createEncounters requires mkWild function');
  }
  const baseLv = Number.isFinite(baseLevel) ? Math.max(1, Math.floor(baseLevel)) : 4;

  const patrolStates = [];
  const mons = PATROL_SPECS.map((spec) => {
    const { segLens, totalLen } = measureRoute(spec.route);
    const distAlong = spec.phase * totalLen;
    const start = pointOnPingPong(spec.route, segLens, totalLen, distAlong);
    const mon = mkWild(spec.id, Math.round(start.x), Math.round(start.y), baseLv + spec.lvOffset, spec.phase);
    patrolStates.push({
      route: spec.route,
      segLens,
      totalLen,
      speed: spec.speed,
      distAlong,
    });
    return mon;
  });

  let protectLeft = 0;
  let lastX = null;
  let lastY = null;
  let lastInGrass = false;
  let grassDist = 0;

  function protect(seconds = 3) {
    const dur = Number.isFinite(seconds) ? Math.max(0, seconds) : 3;
    protectLeft = Math.max(protectLeft, dur);
    grassDist = 0;
  }

  function step(player, dtSeconds = 0) {
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;

    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      const st = patrolStates[i];
      if (!m.alive) {
        m.vx = 0;
        m.vy = 0;
        continue;
      }
      st.distAlong += st.speed * dt;
      const next = pointOnPingPong(st.route, st.segLens, st.totalLen, st.distAlong);
      m.vx = next.x - m.x;
      m.vy = next.y - m.y;
      m.x = next.x;
      m.y = next.y;
    }

    if (protectLeft > 0) {
      protectLeft = Math.max(0, protectLeft - dt);
    }

    if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) {
      return null;
    }

    const prevInGrass = lastInGrass;
    const inGrass = isPointInTallGrass(player.x, player.y);

    let moved = 0;
    let isTeleport = false;
    if (lastX === null || lastY === null) {
      lastX = player.x;
      lastY = player.y;
    } else {
      moved = Math.hypot(player.x - lastX, player.y - lastY);
      lastX = player.x;
      lastY = player.y;
      if (moved > 0) {
        if (dt <= 0 || moved > TELEPORT_DIST_PX || moved / dt > TELEPORT_SPEED_PX) {
          isTeleport = true;
        }
      }
    }
    lastInGrass = inGrass;

    if (!inGrass || !prevInGrass || isTeleport) {
      grassDist = 0;
    }

    if (protectLeft > 0) {
      grassDist = 0;
      return null;
    }

    for (let i = 0; i < mons.length; i++) {
      const m = mons[i];
      if (!m.alive) continue;
      if (Math.hypot(player.x - m.x, player.y - m.y) < PATROL_TRIGGER_RADIUS) {
        grassDist = 0;
        return { mon: m, kind: 'patrol' };
      }
    }

    if (inGrass && prevInGrass && !isTeleport && moved > 0) {
      grassDist += moved;
      while (grassDist >= GRASS_STEP_PX) {
        grassDist -= GRASS_STEP_PX;
        if (Math.random() < GRASS_ENCOUNTER_CHANCE) {
          grassDist = 0;
          const id = BATTLE_SPECIES_IDS[Math.floor(Math.random() * BATTLE_SPECIES_IDS.length)];
          const lv = baseLv + (Math.random() < 0.35 ? 1 : 0);
          const mon = mkWild(id, Math.round(player.x), Math.round(player.y), lv, 0);
          return { mon, kind: 'grass' };
        }
      }
    }

    return null;
  }

  return { mons, step, protect };
}
