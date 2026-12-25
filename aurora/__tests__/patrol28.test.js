import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SHINY_RATE,
  BIOME_TABLES,
  HIGH_SHINY_RATE,
  PMD_DIRS,
  TILE_PX,
  classifyZone,
  createPatrol,
  getDangerPhase,
  getShinyRate,
  hasLineOfSight,
} from '../patrol28.js';

function makeMon(id, level = 5) {
  const maxHp = 28 + level * 4;
  return { id, name: `mon-${id}`, level, hp: maxHp, maxHp };
}

function makeSeqRng(values, fallback = 0.99) {
  let i = 0;
  return () => (i < values.length ? values[i++] : fallback);
}

function makeWorldMock(opts = {}) {
  const w = opts.w ?? 10240;
  const h = opts.h ?? 10240;
  const walls = opts.walls ?? [];
  const grassRects = opts.grassRects ?? [];
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

  const zone =
    opts.zone ??
    ((x, y) => {
      if (x < w * 0.25 && y < h * 0.35) return '清溪渡口';
      if (x < w * 0.35 && y < h * 0.6) return '微风草坪';
      if (x < w * 0.35) return '浆果坡地';
      if (x < w * 0.65 && y < h * 0.35) return '风铃高地';
      if (x < w * 0.65 && y < h * 0.65) return '青苔湿地';
      if (x < w * 0.65) return '晴空岬角';
      if (y < h * 0.45) return '砾石小径';
      return '青苔小遗迹';
    });

  return {
    w,
    h,
    doors: opts.doors ?? [
      { id: 'ranger1', x: 665, y: 600, name: '护林员屋', kind: 'ranger' },
      { id: 'clinic1', x: 920, y: 820, name: '医院', kind: 'clinic' },
      { id: 'police1', x: 1120, y: 820, name: '警局', kind: 'police' },
      { id: 'caveA', x: 3200, y: 2400, name: '溪洞口A', kind: 'cave', pairId: 'caveB' },
      { id: 'caveB', x: 7400, y: 3100, name: '砾石洞口B', kind: 'cave', pairId: 'caveA' },
      { id: 'lab1', x: 7800, y: 6400, name: '遗迹研究所', kind: 'lab' },
    ],
    exits: opts.exits ?? [
      { id: 'E1', x: 850, y: 600, name: '微风哨站', seconds: 20 },
      { id: 'E2', x: 1800, y: 8200, name: '浆果营地', seconds: 20 },
      { id: 'E3', x: 5200, y: 9200, name: '晴空灯塔', seconds: 15 },
      { id: 'E4', x: 5100, y: 700, name: '风铃起降台', seconds: 10, need: 'fly' },
    ],
    balls: opts.balls ?? [
      { id: 'b0', x: 640, y: 640, name: '精灵球' },
      { id: 'b1', x: 2600, y: 3400, name: '精灵球' },
      { id: 'b2', x: 4800, y: 4800, name: '精灵球' },
      { id: 'b3', x: 8200, y: 7200, name: '精灵球' },
    ],
    canWalk(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      for (const r of walls) {
        if (inRect(r, x, y)) return false;
      }
      return true;
    },
    grass(x, y) {
      for (const r of grassRects) {
        if (inRect(r, x, y)) return true;
      }
      return false;
    },
    zone,
    ...(opts.blocksSight ? { blocksSight: opts.blocksSight } : {}),
  };
}

const DEFAULT_DROPS = [
  { id: 'dropA', name: '清溪渡口', x: 600, y: 600 },
  { id: 'dropB', name: '浆果坡地', x: 1400, y: 7800 },
  { id: 'dropC', name: '东岸林道', x: 8800, y: 1200 },
];

describe('patrol28 contract & placement', () => {
  it('spawns valid walkable biome patrols covering exits, landmarks, and regional alpha', () => {
    const surface = makeWorldMock();
    const patrol = createPatrol(surface, DEFAULT_DROPS, makeMon);

    assert.equal(typeof patrol.step, 'function');
    assert.equal(typeof patrol.protect, 'function');
    assert.equal(typeof patrol.noise, 'function');
    assert.ok(patrol.mons.length >= 20, `expected >=20 patrols, got ${patrol.mons.length}`);

    const uniqueZones = new Set();
    const uniqueSpecies = new Set();
    let alphaCount = 0;

    for (const m of patrol.mons) {
      assert.equal(m.alive, true);
      assert.ok(PMD_DIRS.includes(m.dir), `invalid dir: ${m.dir}`);
      assert.equal(surface.canWalk(m.x, m.y), true);
      assert.ok(m.id >= 0 && m.id <= 45, `out of roster range: ${m.id}`);
      uniqueZones.add(m.zone);
      uniqueSpecies.add(m.id);
      if (m.role === 'alpha') alphaCount++;

      // Anti-face-spawn: clear of all drops, doors, and exit trigger circles.
      for (const d of DEFAULT_DROPS) {
        assert.ok(Math.hypot(m.x - d.x, m.y - d.y) >= 160);
      }
      for (const door of surface.doors) {
        assert.ok(Math.hypot(m.x - door.x, m.y - door.y) >= 40);
      }
      for (const ex of surface.exits) {
        const minExitDist = ex.id === 'E1' ? 287 : 127;
        assert.ok(
          Math.hypot(m.x - ex.x, m.y - ex.y) >= minExitDist,
          `mon at (${m.x},${m.y}) too close to exit ${ex.id}`,
        );
        for (const wp of m.route) {
          assert.ok(
            Math.hypot(wp.x - ex.x, wp.y - ex.y) >= minExitDist - 1,
            `waypoint (${wp.x},${wp.y}) cuts into exit ${ex.id} sanctuary`,
          );
        }
      }
    }

    assert.ok(uniqueZones.size >= 5, `expected >=5 zones, got ${uniqueZones.size}`);
    assert.ok(uniqueSpecies.size >= 8, `expected >=8 species, got ${uniqueSpecies.size}`);
    assert.equal(alphaCount, 1);

    // Starter town cap keeps initial neighborhood relaxed and bypassable.
    const starterNear = patrol.mons.filter((m) => Math.hypot(m.x - DEFAULT_DROPS[0].x, m.y - DEFAULT_DROPS[0].y) < 1400);
    assert.ok(starterNear.length <= 2, `expected <=2 starter patrols, got ${starterNear.length}`);
    // Main cave mouth and outer E1 corridor have nearby guards without camping the exit circle.
    assert.ok(patrol.mons.some((m) => Math.hypot(m.x - 3200, m.y - 2400) < 360));
    assert.ok(patrol.mons.some((m) => {
      const d = Math.hypot(m.x - 850, m.y - 600);
      return d >= 287 && d <= 520;
    }));
  });

  it('classifies starter town vs distant river and all 8 §4.1 biomes accurately', () => {
    const surface = makeWorldMock();
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 620, 620).key, 'meadow');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 2200, 2200).key, 'river');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 1500, 8000).key, 'berry');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 4800, 1200).key, 'highland');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 4800, 5000).key, 'wetland');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 4800, 8800).key, 'cape');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 8200, 2000).key, 'gravel');
    assert.equal(classifyZone(surface, DEFAULT_DROPS, 8200, 7200).key, 'ruins');
  });

  it('moves patrols along walkable routes and keeps valid 8-way dir', () => {
    const surface = makeWorldMock();
    const patrol = createPatrol(surface, DEFAULT_DROPS, makeMon);
    const sample = patrol.mons.find((m) => m.route.length > 1);
    assert.ok(sample);
    const startX = sample.x;
    const startY = sample.y;

    for (let i = 0; i < 40; i++) {
      patrol.step(DEFAULT_DROPS[0], 0.1, i * 0.1);
    }

    assert.ok(Math.hypot(sample.x - startX, sample.y - startY) > 20);
    assert.ok(PMD_DIRS.includes(sample.dir));
    assert.equal(surface.canWalk(sample.x, sample.y), true);
  });
});

describe('patrol28 tall-grass ambush', () => {
  it('never triggers while standing still in grass, outside grass, or on teleport', () => {
    const surface = makeWorldMock({
      w: 1000,
      h: 1000,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 100, y: 100, w: 300, h: 300 }],
      zone: () => '微风草坪',
    });
    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 120, y: 120 }], makeMon, {
      rng: () => 0.0,
    });

    for (let i = 0; i < 60; i++) {
      assert.equal(patrol.step({ x: 150, y: 150 }, 0.05, i * 0.05), null);
    }
    for (let i = 0; i < 20; i++) {
      assert.equal(patrol.step({ x: 50 + i * 2, y: 50 }, 0.05, 5 + i * 0.05), null);
    }
    // Teleport straight into grass resets distance.
    assert.equal(patrol.step({ x: 200, y: 200 }, 0.05, 10), null);
  });

  it('triggers biome-appropriate grass ambush when moving in grass and scales level by danger phase', () => {
    const surface = makeWorldMock({
      w: 1000,
      h: 1000,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 50, y: 50, w: 600, h: 600 }],
      zone: () => '青苔小遗迹',
    });
    const ruinsGrassIds = BIOME_TABLES.ruins.grass.map((g) => g.id);
    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 100, y: 100 }], makeMon, {
      rng: () => 0.0,
    });

    patrol.step({ x: 100, y: 100 }, 0.05, 0);
    let hit0 = null;
    for (let i = 1; i <= 10 && !hit0; i++) {
      hit0 = patrol.step({ x: 100 + i * 6, y: 100 }, 0.05, i * 0.05);
    }
    assert.ok(hit0);
    assert.equal(hit0.kind, 'grass');
    assert.ok(ruinsGrassIds.includes(hit0.mon.id));
    assert.equal(hit0.mon.level, BIOME_TABLES.ruins.minLv);

    // Phase 4 (1800s) -> +9 level bonus & furious flag.
    patrol.protect(0.1);
    patrol.step({ x: 100, y: 100 }, 0.15, 1800);
    let hit4 = null;
    for (let i = 1; i <= 10 && !hit4; i++) {
      hit4 = patrol.step({ x: 100 + i * 6, y: 100 }, 0.05, 1800 + i * 0.05);
    }
    assert.ok(hit4);
    assert.equal(hit4.kind, 'grass');
    assert.equal(hit4.mon.level, BIOME_TABLES.ruins.minLv + 9);
    assert.equal(hit4.mon.furious, true);
  });

  it('lower ambush chance when sneaking vs sprinting in grass', () => {
    const surface = makeWorldMock({
      w: 1000,
      h: 1000,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 0, y: 0, w: 900, h: 900 }],
      zone: () => '微风草坪',
    });
    const sneakPatrol = createPatrol(surface, [{ id: 'd', name: 's', x: 50, y: 50 }], makeMon, { rng: () => 0.09 });
    sneakPatrol.step({ x: 100, y: 100 }, 0.1, 0);
    let sneakHit = null;
    for (let i = 1; i <= 12; i++) {
      sneakHit = sneakPatrol.step({ x: 100 + i * 4, y: 100 }, 0.1, i * 0.1);
      if (sneakHit) break;
    }
    assert.equal(sneakHit, null);

    const sprintPatrol = createPatrol(surface, [{ id: 'd', name: 's', x: 50, y: 50 }], makeMon, { rng: () => 0.09 });
    sprintPatrol.step({ x: 100, y: 100 }, 0.1, 0);
    let sprintHit = null;
    for (let i = 1; i <= 12; i++) {
      sprintHit = sprintPatrol.step({ x: 100 + i * 16, y: 100 }, 0.1, i * 0.1);
      if (sprintHit) break;
    }
    assert.equal(sprintHit?.kind, 'grass');
  });
});

describe('patrol28 vision cone, LOS occlusion, grass stealth, and sound', () => {
  it('blocks vision through walls and respects surface.blocksSight', () => {
    const wall = { x: 240, y: 0, w: 32, h: 500 };
    const surface = makeWorldMock({ w: 800, h: 500, doors: [], exits: [], balls: [], walls: [wall] });
    assert.equal(hasLineOfSight(surface, 200, 200, 320, 200), false);
    assert.equal(hasLineOfSight(surface, 100, 200, 200, 200), true);

    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    const guard = patrol.mons[0];
    guard.x = 200;
    guard.y = 200;
    guard.dir = 'right';
    patrol.step({ x: 300, y: 200 }, 0.05, 1);
    assert.equal(guard.alertState, 'patrol');

    const transparent = makeWorldMock({
      w: 800,
      h: 500,
      doors: [],
      exits: [],
      balls: [],
      blocksSight: () => false,
    });
    const patrol2 = createPatrol(transparent, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    const g2 = patrol2.mons[0];
    g2.x = 200;
    g2.y = 200;
    g2.dir = 'right';
    patrol2.step({ x: 300, y: 200 }, 0.05, 1);
    assert.equal(g2.alertState, 'chase');
  });

  it('shrinks sight range by 2 tiles when player is in tall grass and lets players lose aggro', () => {
    const surface = makeWorldMock({
      w: 1000,
      h: 1000,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 400, y: 400, w: 200, h: 200 }],
    });
    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    for (const m of patrol.mons) m.alive = false;
    const g = patrol.mons[0];
    g.alive = true;
    g.x = 300;
    g.y = 450;
    g.dir = 'right';

    // 140px away in grass: 160px - 64px = 96px -> unseen.
    patrol.step({ x: 440, y: 450 }, 0.05, 0);
    assert.equal(g.alertState, 'patrol');

    // 140px away in the open -> spotted!
    g.x = 300;
    g.y = 200;
    g.dir = 'right';
    patrol.step({ x: 440, y: 200 }, 0.05, 0.05);
    assert.equal(g.alertState, 'chase');

    // Break away far out of sight -> after chaseMemory (2.5s), drops back to patrol.
    patrol.step({ x: 950, y: 950 }, 0.05, 0.1);
    for (let i = 0; i < 30; i++) {
      patrol.step({ x: 950, y: 950 }, 0.1, 0.2 + i * 0.1);
    }
    assert.equal(g.alertState, 'patrol');
  });

  it('alerts facing-away guards on explicit noise() and dampens sound behind walls', () => {
    const wall = { x: 380, y: 0, w: 32, h: 600 };
    const surface = makeWorldMock({ w: 900, h: 600, doors: [], exits: [], balls: [], walls: [wall] });
    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    for (const m of patrol.mons) m.alive = false;
    const g = patrol.mons[0];
    g.alive = true;
    g.x = 200;
    g.y = 300;
    g.dir = 'left';

    const countClear = patrol.noise({ x: 360, y: 300 }, 0.7);
    assert.ok(countClear >= 1);
    assert.equal(g.alertState, 'alert');
    assert.equal(g.dir, 'right');
    const prevX = g.x;
    patrol.step({ x: 360, y: 300 }, 0.5, 1);
    assert.ok(g.x > prevX);

    const p2 = createPatrol(surface, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    for (const m of p2.mons) {
      m.x = 200;
      m.y = 300;
      m.dir = 'left';
    }
    assert.equal(p2.noise({ x: 430, y: 300 }, 0.7), 0);
  });

  it('alerts close guards to running footsteps while sneaking in grass stays silent', () => {
    const surface = makeWorldMock({
      w: 800,
      h: 800,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 100, y: 100, w: 300, h: 300 }],
    });
    const p = createPatrol(surface, [{ id: 'd', name: 's', x: 40, y: 40 }], makeMon);
    for (const m of p.mons) m.alive = false;
    const g = p.mons[0];
    g.alive = true;
    g.x = 200;
    g.y = 200;
    g.dir = 'left';

    p.step({ x: 242, y: 200 }, 0.1, 0);
    p.step({ x: 246, y: 200 }, 0.1, 0.1);
    assert.equal(g.alertState, 'patrol');

    g.x = 200;
    g.y = 500;
    g.dir = 'left';
    p.step({ x: 240, y: 500 }, 0.1, 1.0);
    g.x = 200;
    g.y = 500;
    g.dir = 'left';
    p.step({ x: 252, y: 500 }, 0.1, 1.1);
    assert.ok(g.alertState === 'alert' || g.alertState === 'chase', `expected alert/chase, got ${g.alertState}`);
    assert.equal(g.dir, 'right');
  });
});

describe('patrol28 danger escalation, defeated permanence, and protection', () => {
  it('matches §2.6 phase thresholds and spawns escalation threats without face-spawning', () => {
    assert.equal(getDangerPhase(0).index, 0);
    assert.equal(getDangerPhase(480).index, 1);
    assert.equal(getDangerPhase(900).index, 2);
    assert.equal(getDangerPhase(1320).index, 3);
    assert.equal(getDangerPhase(1800).index, 4);
    assert.equal(getDangerPhase(1800).levelBonus, 9);
    assert.equal(getDangerPhase(2100).levelBonus, 11);
    assert.equal(getDangerPhase(2100).shinyMult, 1.5);

    const surface = makeWorldMock();
    const patrol = createPatrol(surface, DEFAULT_DROPS, makeMon, { rng: makeSeqRng([0.5, 0.5, 0.5]) });
    const baseCount = patrol.mons.length;
    const baseFirstLv = patrol.mons[0].baseLevel;
    const damaged = patrol.mons[1];
    damaged.hp = 5;

    const player = { x: 600, y: 600 };
    patrol.step(player, 0.1, 480);
    assert.ok(patrol.mons.some((m) => m.role === 'rocket' && m.spawnedPhase === 1));
    assert.equal(patrol.mons[0].level, baseFirstLv + 2);
    assert.equal(damaged.hp, 5);

    patrol.step(player, 0.1, 900);
    assert.ok(patrol.mons.some((m) => m.role === 'elite' && m.spawnedPhase === 2));

    patrol.step(player, 0.1, 1320);
    assert.ok(patrol.mons.some((m) => m.id === 40 && m.role === 'alpha' && m.spawnedPhase === 3));

    patrol.step(player, 0.1, 1800);
    assert.ok(patrol.mons.some((m) => m.id === 44 && m.role === 'alpha' && m.spawnedPhase === 4));
    assert.equal(patrol.mons.filter((m) => m.spawnedPhase === 4 && m.role === 'rocket').length, 2);
    assert.ok(patrol.mons.every((m) => m.furious));
    assert.equal(patrol.mons.length, baseCount + 6);

    for (const m of patrol.mons.slice(baseCount)) {
      assert.ok(Math.hypot(m.x - player.x, m.y - player.y) >= 220);
    }

    // Re-running Phase 4 never spawns duplicates.
    patrol.step(player, 0.1, 2100);
    assert.equal(patrol.mons.length, baseCount + 6);
    assert.equal(patrol.mons[0].level, baseFirstLv + 11);
  });

  it('never moves, triggers, alerts, or respawns defeated mons (alive = false)', () => {
    const surface = makeWorldMock();
    const patrol = createPatrol(surface, DEFAULT_DROPS, makeMon);
    const target = patrol.mons[0];
    const startX = target.x;
    const startY = target.y;
    const startLv = target.level;
    target.alive = false;

    patrol.noise({ x: startX, y: startY }, 1.0);
    assert.equal(patrol.step({ x: startX, y: startY }, 0.5, 1850), null);
    assert.equal(target.alive, false);
    assert.equal(target.x, startX);
    assert.equal(target.y, startY);
    assert.equal(target.level, startLv);
    assert.equal(target.alertState, 'patrol');

    const dragonite = patrol.mons.find((m) => m.id === 44);
    assert.ok(dragonite);
    dragonite.alive = false;
    const countAfter = patrol.mons.length;
    patrol.step({ x: 600, y: 600 }, 0.1, 2400);
    assert.equal(dragonite.alive, false);
    assert.equal(patrol.mons.length, countAfter);
  });

  it('honors protect(seconds) grace window for both patrol and grass encounters', () => {
    const surface = makeWorldMock({
      w: 800,
      h: 800,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 0, y: 0, w: 800, h: 800 }],
    });
    const patrol = createPatrol(surface, [{ id: 'd', name: 's', x: 50, y: 50 }], makeMon, { rng: () => 0.0 });
    const g = patrol.mons[0];
    g.x = 300;
    g.y = 300;

    patrol.protect(3);
    assert.equal(patrol.step({ x: 300, y: 300 }, 1.0, 1), null);
    assert.equal(patrol.step({ x: 300, y: 300 }, 1.0, 2), null);
    assert.equal(patrol.noise({ x: 300, y: 300 }, 1.0), 0);

    const hit = patrol.step({ x: g.x, y: g.y }, 1.1, 3.1);
    assert.deepEqual(hit, { mon: g, kind: 'patrol' });
  });

  it('validates actual spawn position and every route waypoint against antiFaceRadius on escalation', () => {
    // Player sits at (400, 300) in a 1000x800 world with walkable ground so routes would otherwise sweep into player's face.
    const surface = makeWorldMock({ w: 1000, h: 800, doors: [], exits: [], balls: [] });
    const player = { x: 400, y: 300 };
    const drops = [{ id: 'd', name: 's', x: 100, y: 100 }];

    for (let seed = 1; seed <= 12; seed++) {
      const patrol = createPatrol(surface, drops, makeMon, { seed, rng: () => 0.5 });
      const baseCount = patrol.mons.length;
      patrol.step(player, 0.1, 480);
      patrol.step(player, 0.1, 900);
      patrol.step(player, 0.1, 1320);
      patrol.step(player, 0.1, 1800);

      for (const m of patrol.mons.slice(baseCount)) {
        const phase = getDangerPhase(
          m.spawnedPhase === 1 ? 480 : m.spawnedPhase === 2 ? 900 : m.spawnedPhase === 3 ? 1320 : 1800,
        );
        const antiFace = Math.max(220, Math.round(phase.sightPx * 0.9));
        assert.ok(
          Math.hypot(m.x - player.x, m.y - player.y) >= antiFace,
          `spawned mon (seed=${seed}, phase=${m.spawnedPhase}) at (${m.x},${m.y}) violated antiFace=${antiFace}`,
        );
        for (const wp of m.route) {
          assert.ok(
            Math.hypot(wp.x - player.x, wp.y - player.y) >= antiFace - 1,
            `route waypoint (${wp.x},${wp.y}) violated antiFace=${antiFace}`,
          );
        }
      }
    }

    // Cramped map where every walkable spot is within antiFaceRadius -> escalation must NOT spawn.
    const tiny = makeWorldMock({ w: 300, h: 300, doors: [], exits: [], balls: [] });
    const tinyPatrol = createPatrol(tiny, [{ id: 'd', name: 's', x: 30, y: 30 }], makeMon);
    const tinyBase = tinyPatrol.mons.length;
    tinyPatrol.step({ x: 150, y: 150 }, 0.1, 1800);
    assert.equal(tinyPatrol.mons.length, tinyBase);
  });

  it('applies §3.3 shiny rates, Phase 4 1.5x multiplier, and guaranteed shiny IV floor', () => {
    assert.equal(getShinyRate(1, false, 0), BASE_SHINY_RATE);
    assert.equal(getShinyRate(1, false, 1800), BASE_SHINY_RATE * 1.5);
    assert.equal(getShinyRate(3, false, 0), HIGH_SHINY_RATE);
    assert.equal(getShinyRate(2, true, 0), HIGH_SHINY_RATE);
    assert.equal(getShinyRate(3, false, 1800), HIGH_SHINY_RATE * 1.5);
    assert.equal(getShinyRate(2, true, 1800), HIGH_SHINY_RATE * 1.5);

    // r = 0.0012 lies strictly between 1/1024 (~0.000977) and 1.5/1024 (~0.001465).
    const betweenT1 = 0.0012;
    const emptySurface = makeWorldMock({
      w: 128,
      h: 128,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 0, y: 0, w: 128, h: 128 }],
      zone: () => '微风草坪',
    });

    const fullDropCover = [
      { id: 'd1', name: 's1', x: 40, y: 40 },
      { id: 'd2', name: 's2', x: 88, y: 40 },
      { id: 'd3', name: 's3', x: 40, y: 88 },
      { id: 'd4', name: 's4', x: 88, y: 88 },
    ];

    // Phase 0 grass ambush: roll 0 (trigger), 0.1 (species), 0.2 (level), betweenT1 (shiny check -> false).
    const p0Clean = createPatrol(emptySurface, fullDropCover, makeMon, {
      rng: makeSeqRng([0.0, 0.1, 0.2, betweenT1], 0.5),
    });
    assert.equal(p0Clean.mons.length, 0);
    p0Clean.step({ x: 50, y: 64 }, 0.05, 0);
    const hit0 = p0Clean.step({ x: 70, y: 64 }, 0.05, 0.05);
    assert.equal(hit0?.kind, 'grass');
    assert.equal(hit0.mon.shiny, false);
    assert.equal(hit0.mon.shinyRate, BASE_SHINY_RATE);

    // Phase 4 grass ambush: same shiny roll now succeeds thanks to shinyMult = 1.5!
    const p4Clean = createPatrol(emptySurface, fullDropCover, makeMon, {
      rng: makeSeqRng([0.0, 0.1, 0.2, betweenT1], 0.5),
    });
    assert.equal(p4Clean.mons.length, 0);
    p4Clean.step({ x: 50, y: 64 }, 0.05, 1800);
    const hit4 = p4Clean.step({ x: 70, y: 64 }, 0.05, 1800.05);
    assert.equal(hit4?.kind, 'grass');
    assert.equal(hit4.mon.shiny, true);
    assert.equal(hit4.mon.shinyRate, BASE_SHINY_RATE * 1.5);
    const ivVals = Object.values(hit4.mon.ivs);
    assert.equal(ivVals.length, 6);
    assert.ok(ivVals.filter((v) => v === 31).length >= 2);
    assert.ok(ivVals.filter((v) => v >= 28).length >= 4);
    assert.ok(ivVals.every((v) => v >= 20 && v <= 31));

    // Alpha / Tier 3 escalation spawn: r = 0.0025 lies between 1/512 (~0.001953) and 1.5/512 (~0.002930).
    const betweenAlpha = 0.0025;
    const worldP0 = makeWorldMock();
    const patrolAlpha0 = createPatrol(worldP0, DEFAULT_DROPS, makeMon, { rng: () => betweenAlpha });
    const alpha0 = patrolAlpha0.mons.find((m) => m.role === 'alpha');
    assert.ok(alpha0);
    assert.equal(alpha0.shiny, false);
    assert.equal(alpha0.shinyRate, HIGH_SHINY_RATE);

    const patrolAlpha4 = createPatrol(worldP0, DEFAULT_DROPS, makeMon, { rng: () => betweenAlpha });
    patrolAlpha4.step({ x: 600, y: 600 }, 0.1, 1800);
    const dragonite = patrolAlpha4.mons.find((m) => m.id === 44 && m.spawnedPhase === 4);
    assert.ok(dragonite);
    assert.equal(dragonite.shiny, true);
    assert.equal(dragonite.shinyRate, HIGH_SHINY_RATE * 1.5);
    assert.ok(Object.values(dragonite.ivs).filter((v) => v === 31).length >= 2);
  });

  it('keeps E1 clear of patrol camping, retains flare risk, and cools down fleeing pursuers past 20s', () => {
    const d0 = { id: 'drop_breeze', name: '清溪林缘', x: 1600, y: 1600, risk: '低', tier: 'low' };
    const e1 = { id: 'E1', name: '微风哨站', x: d0.x - 240, y: d0.y + 70, seconds: 20 };
    const surface = makeWorldMock({
      doors: [{ id: 'ranger1', x: d0.x, y: d0.y - 64, name: '护林员屋', kind: 'ranger' }],
      exits: [e1],
      balls: [{ id: 'b0', x: d0.x - 40, y: d0.y + 20, name: '路边精灵球' }],
      zone: (x, y) => (x < 3000 && y < 3000 ? '微风草坪' : '青苔小遗迹'),
    });
    const patrol = createPatrol(surface, [d0], makeMon, { seed: 42, rng: () => 0.5 });

    // No patrol or route waypoint sits inside E1's 288px sanctuary.
    for (const m of patrol.mons) {
      assert.ok(Math.hypot(m.x - e1.x, m.y - e1.y) >= 287);
      for (const wp of m.route) {
        assert.ok(Math.hypot(wp.x - e1.x, wp.y - e1.y) >= 286);
      }
    }

    // Standing silently inside E1 for 22s (> 20s channel) incurs zero interruptions.
    for (let i = 0; i < 220; i++) {
      assert.equal(patrol.step({ x: e1.x, y: e1.y }, 0.1, i * 0.1), null);
    }

    // Outer E1 guard still hears a 14-tile (448px) extraction flare (real risk preserved).
    const e1Guard = patrol.mons
      .slice()
      .sort((a, b) => Math.hypot(a.x - e1.x, a.y - e1.y) - Math.hypot(b.x - e1.x, b.y - e1.y))[0];
    assert.ok(e1Guard);
    const guardDist = Math.hypot(e1Guard.x - e1.x, e1Guard.y - e1.y);
    assert.ok(guardDist >= 287 && guardDist <= 448, `expected outer guard in [287,448], got ${guardDist.toFixed(1)}`);
    const alerted = patrol.noise({ x: e1.x, y: e1.y }, 1.5); // (2 + 12) * 32 = 448px
    assert.ok(alerted >= 1, 'flare signal should still alert outer patrol');
    assert.equal(e1Guard.alertState, 'alert');

    // Simulate triggering that exact guard and fleeing (raid28 calls protect(3)).
    const unrelated = patrol.mons.find((m) => m !== e1Guard && m.alertState === 'patrol');
    assert.ok(unrelated);
    e1Guard.x = e1.x + 10;
    e1Guard.y = e1.y;
    const hit = patrol.step({ x: e1.x, y: e1.y }, 0.1, 25);
    assert.deepEqual(hit, { mon: e1Guard, kind: 'patrol' });

    patrol.protect(3);
    assert.equal(e1Guard.alertState, 'patrol');
    assert.ok(e1Guard.cooldownLeft >= 24.9);
    assert.equal(unrelated.cooldownLeft, 0);

    // For 22s after fleeing (enough to complete 20s extraction), the same guard does NOT re-interrupt.
    for (let i = 1; i <= 220; i++) {
      const res = patrol.step({ x: e1.x, y: e1.y }, 0.1, 25 + i * 0.1);
      assert.equal(res, null, `unexpected re-interrupt at +${(i * 0.1).toFixed(1)}s`);
      assert.equal(e1Guard.alertState, 'patrol');
    }
    // It should have retreated well away from E1 center (not camping the door).
    assert.ok(Math.hypot(e1Guard.x - e1.x, e1Guard.y - e1.y) >= 200);
    // Flare during cooldown still ignores the cooling-down guard.
    assert.equal(patrol.noise({ x: e1Guard.x, y: e1Guard.y }, 0.8), 0);

    // After 25s cooldown expires, the same guard reactivates and can chase/trigger again.
    patrol.step({ x: e1.x, y: e1.y }, 0.5, 51);
    patrol.step({ x: e1.x, y: e1.y }, 1.0, 52);
    patrol.step({ x: e1.x, y: e1.y }, 1.0, 53);
    patrol.step({ x: e1.x, y: e1.y }, 1.0, 54);
    assert.equal(e1Guard.cooldownLeft, 0);
    assert.ok(patrol.noise({ x: e1Guard.x, y: e1Guard.y }, 0.8) >= 1);
    const reHit = patrol.step({ x: e1Guard.x, y: e1Guard.y }, 0.1, 55);
    assert.deepEqual(reHit, { mon: e1Guard, kind: 'patrol' });
  });

  it('caps low-risk starter area patrol and grass levels to 5..7 while keeping outer/high tiers untouched', () => {
    const d0 = { id: 'drop_breeze', name: '清溪林缘', x: 1600, y: 1600, risk: '低', tier: 'low' };
    const surface = makeWorldMock({
      exits: [{ id: 'E1', name: '微风哨站', x: d0.x - 240, y: d0.y + 70, seconds: 20 }],
      grassRects: [
        { x: 1500, y: 1500, w: 300, h: 300 }, // starter low-risk grass
        { x: 8000, y: 8000, w: 300, h: 300 }, // outer high-risk grass
      ],
      zone: (x, y) => (x < 5000 ? '微风草坪' : '青苔小遗迹'),
    });

    for (let seed = 1; seed <= 10; seed++) {
      const patrol = createPatrol(surface, [d0], makeMon, { seed, rng: () => 0.5 });
      const near = patrol.mons.filter((m) => Math.hypot(m.x - d0.x, m.y - d0.y) < 1400);
      for (const m of near) {
        assert.ok(m.level >= 5 && m.level <= 7, `seed=${seed} starter patrol lv=${m.level} out of 5..7`);
      }
    }

    // Grass encounter in starter area with max roll (0.999) stays capped at Lv.7; min roll (0.0) is Lv.5.
    const emptySurface = makeWorldMock({
      w: 128,
      h: 128,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 0, y: 0, w: 128, h: 128 }],
      zone: () => '微风草坪',
    });
    const fullDrops = [
      { id: 'd1', name: 's1', x: 40, y: 40, risk: '低', tier: 'low' },
      { id: 'd2', name: 's2', x: 88, y: 40, risk: '低', tier: 'low' },
      { id: 'd3', name: 's3', x: 40, y: 88, risk: '低', tier: 'low' },
      { id: 'd4', name: 's4', x: 88, y: 88, risk: '低', tier: 'low' },
    ];
    const pMax = createPatrol(emptySurface, fullDrops, makeMon, { rng: makeSeqRng([0.0, 0.5, 0.999, 0.5]) });
    pMax.step({ x: 50, y: 64 }, 0.05, 0);
    const hitMax = pMax.step({ x: 70, y: 64 }, 0.05, 0.05);
    assert.equal(hitMax?.kind, 'grass');
    assert.equal(hitMax.mon.level, 7);

    const pMin = createPatrol(emptySurface, fullDrops, makeMon, { rng: makeSeqRng([0.0, 0.5, 0.0, 0.5]) });
    pMin.step({ x: 50, y: 64 }, 0.05, 0);
    const hitMin = pMin.step({ x: 70, y: 64 }, 0.05, 0.05);
    assert.equal(hitMin?.kind, 'grass');
    assert.equal(hitMin.mon.level, 5);
  });

  it('keeps 10240x10240 simulation fast across 600 ticks', () => {
    const surface = makeWorldMock();
    const patrol = createPatrol(surface, DEFAULT_DROPS, makeMon);
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) {
      patrol.step({ x: 600 + (i % 200), y: 600 }, 1 / 60, i / 60);
    }
    const elapsedMs = performance.now() - t0;
    assert.ok(elapsedMs < 1000, `expected <1000ms, got ${elapsedMs.toFixed(1)}ms`);
    assert.equal(TILE_PX, 32);
  });
});
