import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Stub static CSS/image imports so aurora/loot28.js executes directly under node --test.
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', source: 'export default "";', shortCircuit: true };
    }
    if (/\.(png|jpg|jpeg|webp|gif|svg|mp3|wav)$/i.test(url)) {
      return {
        format: 'module',
        source: `export default ${JSON.stringify(url)};`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

import { TIERS, canEnter, getTier, teamAverage } from '../tiers33.js';
import {
  MAX_MON_LEVEL,
  createPatrol,
  getRarePool,
  getShinyRate,
  getTierLevelRange,
  BIOME_TABLES,
} from '../patrol28.js';

const { createLoot, rollNodeLoot } = await import('../loot28.js');

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMon(id, level = 5) {
  const maxHp = 28 + level * 4;
  return { id, name: `mon-${id}`, level, hp: maxHp, maxHp };
}

function makeWorldMock(opts = {}) {
  const w = opts.w ?? 10240;
  const h = opts.h ?? 10240;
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
      { id: 'caveA', x: 3200, y: 2400, name: '溪洞口A', kind: 'cave', pairId: 'caveB' },
      { id: 'lab1', x: 7800, y: 6400, name: '遗迹研究所', kind: 'lab' },
    ],
    exits: opts.exits ?? [
      { id: 'E1', x: 850, y: 600, name: '微风哨站', seconds: 20 },
      { id: 'E2', x: 1800, y: 8200, name: '浆果营地', seconds: 20 },
      { id: 'E3', x: 5200, y: 9200, name: '晴空灯塔', seconds: 15 },
    ],
    balls: opts.balls ?? [
      { id: 'b0', x: 640, y: 640, name: '精灵球' },
      { id: 'b1', x: 2600, y: 3400, name: '精灵球' },
      { id: 'b2', x: 8200, y: 7200, name: '精灵球' },
    ],
    canWalk: (x, y) => x >= 0 && y >= 0 && x < w && y < h,
    grass: (x, y) => grassRects.some((r) => inRect(r, x, y)),
    zone,
  };
}

const DEFAULT_DROPS = [
  { id: 'dropA', name: '清溪渡口', x: 600, y: 600, risk: '低', tier: 'low' },
  { id: 'dropB', name: '浆果坡地', x: 1400, y: 7800 },
  { id: 'dropC', name: '东岸林道', x: 8800, y: 1200 },
];

// Minimal DOM stub for testing createLoot({ rank }) end-to-end without a browser.
function makeDomStub() {
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.className = '';
      this.textContent = '';
      this.children = [];
      this.attrs = {};
      this.dataset = {};
      this.style = {};
      this.listeners = {};
      this.scrollTop = 0;
      this.disabled = false;
      this._innerHTML = '';
    }
    set innerHTML(v) {
      this._innerHTML = v;
      if (v === '') this.children = [];
    }
    get innerHTML() {
      return this._innerHTML;
    }
    append(...nodes) {
      for (const n of nodes) this.children.push(n);
    }
    prepend(...nodes) {
      this.children.unshift(...nodes);
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    }
    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    }
    click() {
      if (this.disabled) return;
      for (const fn of this.listeners.click || []) {
        fn({ stopPropagation() {}, preventDefault() {} });
      }
    }
    findAll(pred, out = []) {
      if (pred(this)) out.push(this);
      for (const c of this.children) {
        if (c && typeof c.findAll === 'function') c.findAll(pred, out);
      }
      return out;
    }
    querySelector(sel) {
      if (sel === '[data-l28-pct]') return this.findAll((n) => n.dataset.l28Pct === '1')[0] || null;
      if (sel === '[data-l28-fill]') return this.findAll((n) => n.dataset.l28Fill === '1')[0] || null;
      return null;
    }
  }
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: (tag) => new FakeEl(tag),
    addEventListener() {},
    removeEventListener() {},
  };
  return {
    panel: new FakeEl('div'),
    restore() {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    },
  };
}

describe('tiers33 contract & unrounded entry boundaries', () => {
  it('defines exact 3 tiers with 0..1 baseline rates and defaults invalid rank to 1', () => {
    assert.equal(TIERS.length, 3);
    assert.deepEqual(
      TIERS.map((t) => [t.rank, t.name, t.maxLevel]),
      [
        [1, '新芽级', 35],
        [2, '徽章级', 70],
        [3, '冠军级', 100],
      ],
    );
    assert.equal(TIERS[0].shinyRate, 1 / 1024);
    assert.equal(TIERS[1].shinyRate, 1 / 512);
    assert.equal(TIERS[2].shinyRate, 1 / 256);

    for (const t of TIERS) {
      for (const k of ['shinyRate', 'rareRate', 'lootRate']) {
        assert.ok(t[k] > 0 && t[k] <= 1, `${t.name} ${k}=${t[k]} must be in (0,1]`);
      }
    }
    assert.ok(TIERS[0].rareRate < TIERS[1].rareRate && TIERS[1].rareRate < TIERS[2].rareRate);
    assert.ok(TIERS[0].lootRate < TIERS[1].lootRate && TIERS[1].lootRate < TIERS[2].lootRate);

    for (const bad of [undefined, null, 0, -1, 4, NaN, 'abc', 1.5]) {
      assert.equal(getTier(bad).rank, 1);
      assert.equal(getTier(bad).name, '新芽级');
    }
    const copy = getTier(2);
    copy.maxLevel = 999;
    assert.equal(TIERS[1].maxLevel, 70);
  });

  it('computes true unrounded team average while excluding empty slots, eggs, and non-deployed box pets', () => {
    assert.equal(teamAverage([]), 0);
    assert.equal(teamAverage(null), 0);
    assert.equal(teamAverage([{ level: 35 }, { level: 36 }]), 35.5);
    assert.ok(Math.abs(teamAverage([{ level: 34 }, { level: 35 }, { level: 37 }]) - 106 / 3) < 1e-12);
    assert.equal(teamAverage([{ level: 100 }, { level: 10 }]), 55);

    const mixed = [
      { name: '幸福蛋', level: 30, hp: 0, active: false }, // fainted non-lead deployed mon counts; name contains 蛋
      { name: '蛋蛋', level: 40, active: true }, // name contains 蛋, not an egg
      null,
      undefined,
      false,
      {},
      { level: 100, isEgg: true },
      { level: 100, egg: true },
      { level: 100, kind: 'egg' },
      { level: 100, type: 'egg' },
      { level: 100, role: 'egg' },
      { level: 100, itemId: 'egg' },
      { level: 100, name: '宝可梦蛋' },
      { level: 100, name: '蛋' },
      { level: 100, deployed: false },
      { level: 100, inTeam: false },
      { level: 100, inParty: false },
      { level: 100, inBox: true },
      { level: 100, stored: true },
      { level: 100, inStorage: true },
      { level: 100, location: 'box' },
      { level: 100, location: 'storage' },
      { level: 100, location: '仓库' },
      { level: 100, status: 'reserve' },
      { level: 100, box: true },
    ];
    assert.equal(teamAverage(mixed), 35);
    assert.equal(canEnter(mixed, 1), true);
  });

  it('enforces 35/70/100 caps strictly, allows over-tier entry, and blocks empty/non-deployed teams', () => {
    assert.equal(canEnter([], 1), false);
    assert.equal(canEnter([null, { level: 5, isEgg: true }, { level: 5, inBox: true }], 1), false);

    // Low-level can enter all 3 tiers.
    const low = [{ level: 5 }, { level: 8 }];
    assert.equal(canEnter(low, 1), true);
    assert.equal(canEnter(low, 2), true);
    assert.equal(canEnter(low, 3), true);

    // Rank 1 boundary: 35 exact allowed; 35.5 and 35.01 rejected for rank 1, allowed for rank 2/3.
    assert.equal(canEnter([{ level: 30 }, { level: 39 }], 1), true); // 34.5
    assert.equal(canEnter([{ level: 35 }, { level: 35 }], 1), true); // 35.0
    assert.equal(canEnter([{ level: 35 }, { level: 36 }], 1), false); // 35.5 unrounded!
    assert.equal(canEnter([{ level: 35 }, { level: 36 }], 2), true);
    assert.equal(canEnter([{ level: 35.01 }], 1), false);
    assert.equal(canEnter([{ level: 35.01 }], 2), true);

    // Rank 2 boundary: 70 exact allowed; 70.5 rejected for rank 2, allowed for rank 3.
    assert.equal(canEnter([{ level: 70 }, { level: 70 }], 1), false);
    assert.equal(canEnter([{ level: 70 }, { level: 70 }], 2), true);
    assert.equal(canEnter([{ level: 70 }, { level: 71 }], 2), false); // 70.5
    assert.equal(canEnter([{ level: 70 }, { level: 71 }], 3), true);

    // Rank 3 boundary: 100 exact allowed; >100 rejected everywhere.
    assert.equal(canEnter([{ level: 100 }, { level: 100 }], 2), false);
    assert.equal(canEnter([{ level: 100 }, { level: 100 }], 3), true);
    assert.equal(canEnter([{ level: 101 }], 3), false);

    // Diluted team uses pure unrounded mean (no extra soft-cap admission gate).
    assert.equal(canEnter([{ level: 100 }, { level: 10 }], 1), false); // 55
    assert.equal(canEnter([{ level: 100 }, { level: 10 }], 2), true); // 55
  });
});

describe('patrol28 tier wiring (fixed-seed empirical tests)', () => {
  it('scales shiny rates (1/1024, 1/512, 1/256) and keeps Phase 4 1.5x bonus', () => {
    assert.equal(getShinyRate(1, false, 0, 1), 1 / 1024);
    assert.equal(getShinyRate(1, false, 0, 2), 1 / 512);
    assert.equal(getShinyRate(1, false, 0, 3), 1 / 256);
    assert.equal(getShinyRate(1, false, 1800, 1), (1 / 1024) * 1.5);
    assert.equal(getShinyRate(1, false, 1800, 2), (1 / 512) * 1.5);
    assert.equal(getShinyRate(1, false, 1800, 3), (1 / 256) * 1.5);
    // Default omitted rank matches rank 1.
    assert.equal(getShinyRate(1, false, 0), getShinyRate(1, false, 0, 1));
    // Alpha floor stays at least 1/512 even in rank 1.
    assert.equal(getShinyRate(1, true, 0, 1), 1 / 512);
    assert.equal(getShinyRate(1, true, 0, 3), 1 / 256);
  });

  it('scales enemy level curves across ranks while preserving lower-risk outer detour and E1 sanctuary', () => {
    const starter1 = getTierLevelRange(BIOME_TABLES.meadow, 1, true);
    const starter2 = getTierLevelRange(BIOME_TABLES.meadow, 2, true);
    const starter3 = getTierLevelRange(BIOME_TABLES.meadow, 3, true);
    const core1 = getTierLevelRange(BIOME_TABLES.ruins, 1, false);
    const core2 = getTierLevelRange(BIOME_TABLES.ruins, 2, false);
    const core3 = getTierLevelRange(BIOME_TABLES.ruins, 3, false);

    assert.ok(starter1.maxLv < starter2.minLv && starter2.maxLv < starter3.minLv);
    assert.ok(core1.maxLv < core2.minLv && core2.maxLv < core3.minLv);
    // Outer detour stays meaningfully lower than core in every tier (for under-leveled bypass).
    assert.ok(starter2.maxLv < core2.minLv - 15);
    assert.ok(starter3.maxLv < core3.minLv - 15);

    const world = makeWorldMock();
    const byRank = {};
    for (const rank of [1, 2, 3]) {
      const p = createPatrol(world, DEFAULT_DROPS, makeMon, { seed: 2026, rank, rng: mulberry32(900 + rank) });
      byRank[rank] = p;
      const e1 = world.exits[0];
      for (const m of p.mons) {
        assert.equal(m.tierRank, rank);
        assert.equal(m.tierName, getTier(rank).name);
        assert.ok(m.level >= 1 && m.level <= MAX_MON_LEVEL, `rank=${rank} level=${m.level} out of 1..100`);
        assert.ok(Math.hypot(m.x - e1.x, m.y - e1.y) >= 287, `rank=${rank} patrol camps E1`);
      }
      const starterMons = p.mons.filter((m) => Math.hypot(m.x - DEFAULT_DROPS[0].x, m.y - DEFAULT_DROPS[0].y) < 1400);
      assert.ok(starterMons.length <= 2, `rank=${rank} starter should remain stealthable`);
    }

    const avgLv = (p) => p.mons.reduce((s, m) => s + m.level, 0) / p.mons.length;
    assert.ok(avgLv(byRank[1]) < avgLv(byRank[2]) && avgLv(byRank[2]) < avgLv(byRank[3]));

    // Escalation in rank 3 scales Dragonite (42 + 46 + 9 = 97) and clamps at Lv.100 when danger keeps escalating.
    byRank[3].step({ x: 600, y: 600 }, 0.1, 1800);
    for (const m of byRank[3].mons) {
      assert.ok(m.level <= MAX_MON_LEVEL, `phase4 rank3 mon exceeded Lv.100: ${m.level}`);
    }
    const dragonite = byRank[3].mons.find((m) => m.id === 44 && m.spawnedPhase === 4);
    assert.ok(dragonite);
    assert.equal(dragonite.level, 97);
    byRank[3].step({ x: 600, y: 600 }, 0.1, 2400); // +4 extra danger bonus -> 101 clamped to 100
    assert.equal(dragonite.level, 100);
    for (const m of byRank[3].mons) {
      assert.ok(m.level <= MAX_MON_LEVEL, `late phase4 rank3 mon exceeded Lv.100: ${m.level}`);
    }
  });

  it('matches empirical rare rates, species pools, and shiny rates across fixed-seed grass trials', () => {
    // Roaming birds (41/42/43) appear only in rank 3 rare pools; Mewtwo (45) stays excluded everywhere.
    for (const rank of [1, 2, 3]) {
      for (const bk of Object.keys(BIOME_TABLES)) {
        const pool = getRarePool(bk, rank);
        assert.ok(!pool.includes(45), 'Mewtwo must stay excluded from wild rare pools');
        if (rank < 3) {
          assert.ok(!pool.some((id) => id === 41 || id === 42 || id === 43));
        }
      }
    }
    assert.ok(getRarePool('highland', 3).includes(42));
    assert.ok(getRarePool('cape', 3).includes(41));
    assert.ok(getRarePool('ruins', 3).includes(43));

    const emptyGrassWorld = makeWorldMock({
      w: 128,
      h: 128,
      doors: [],
      exits: [],
      balls: [],
      grassRects: [{ x: 0, y: 0, w: 128, h: 128 }],
      zone: () => '微风草坪',
    });
    const fullCover = [
      { id: 'd1', name: 's1', x: 40, y: 40 },
      { id: 'd2', name: 's2', x: 88, y: 40 },
      { id: 'd3', name: 's3', x: 40, y: 88 },
      { id: 'd4', name: 's4', x: 88, y: 88 },
    ];

    function sampleGrass(rank, trials, elapsed, seed) {
      const rng = mulberry32(seed);
      // Force ambush trigger on every grass step while keeping species/level/shiny/rare RNG deterministic.
      let call = 0;
      const patrol = createPatrol(emptyGrassWorld, fullCover, makeMon, {
        rank,
        rng: () => (call++ === 0 ? 0.0 : rng()),
      });
      let rareCount = 0;
      let shinyCount = 0;
      let levelSum = 0;
      let x = 32;
      for (let i = 0; i < trials; i++) {
        call = 0;
        patrol.protect(0.05);
        patrol.step({ x, y: 64 }, 0.1, elapsed);
        patrol.step({ x, y: 64 }, 0.05, elapsed + 0.05);
        const nx = x < 64 ? x + 20 : x - 20;
        const hit = patrol.step({ x: nx, y: 64 }, 0.05, elapsed + 0.1);
        x = nx;
        assert.equal(hit?.kind, 'grass');
        if (hit.mon.rare) rareCount++;
        if (hit.mon.shiny) shinyCount++;
        levelSum += hit.mon.level;
        assert.equal(hit.mon.tierRank, rank);
        assert.equal(hit.mon.shinyRate, getShinyRate(1, false, elapsed, rank));
      }
      return {
        rareRate: rareCount / trials,
        shinyRate: shinyCount / trials,
        avgLevel: levelSum / trials,
        rareCount,
        shinyCount,
      };
    }

    const r1 = sampleGrass(1, 2000, 0, 11111);
    const r2 = sampleGrass(2, 2000, 0, 11111);
    const r3 = sampleGrass(3, 2000, 0, 11111);

    // Rare encounter rates track 0.08 / 0.22 / 0.38 within tight sampling tolerance.
    assert.ok(r1.rareRate > 0.055 && r1.rareRate < 0.105, `r1 rare=${r1.rareRate}`);
    assert.ok(r2.rareRate > 0.185 && r2.rareRate < 0.255, `r2 rare=${r2.rareRate}`);
    assert.ok(r3.rareRate > 0.34 && r3.rareRate < 0.42, `r3 rare=${r3.rareRate}`);
    assert.ok(r1.rareRate < r2.rareRate && r2.rareRate < r3.rareRate);
    assert.ok(r1.avgLevel < r2.avgLevel && r2.avgLevel < r3.avgLevel);

    // Larger fixed-seed trials confirm shiny ordering & Phase 4 1.5x uplift in real encounters.
    const s1 = sampleGrass(1, 16000, 0, 424242);
    const s2 = sampleGrass(2, 16000, 0, 424242);
    const s3 = sampleGrass(3, 16000, 0, 424242);
    const s3Phase4 = sampleGrass(3, 16000, 1800, 424242);
    assert.ok(s1.shinyCount > 5 && s1.shinyCount < 32, `r1 shiny=${s1.shinyCount}/16000 (~15.6)`);
    assert.ok(s2.shinyCount > 18 && s2.shinyCount < 50, `r2 shiny=${s2.shinyCount}/16000 (~31.2)`);
    assert.ok(s3.shinyCount > 40 && s3.shinyCount < 90, `r3 shiny=${s3.shinyCount}/16000 (~62.5)`);
    assert.ok(s1.shinyCount < s2.shinyCount && s2.shinyCount < s3.shinyCount);
    assert.ok(s3Phase4.shinyCount > s3.shinyCount, `phase4=${s3Phase4.shinyCount} should exceed base=${s3.shinyCount}`);
    assert.ok(s3Phase4.shinyCount > 68 && s3Phase4.shinyCount < 125, `r3 p4 shiny=${s3Phase4.shinyCount}/16000 (~93.8)`);
  });
});

describe('loot28 tier wiring (fixed-seed empirical & createLoot integration)', () => {
  it('defaults omitted rank to 1 and stays deterministic per seed and rank', () => {
    const node = { id: 'home_1_drawer', type: 'drawer', kind: 'home' };
    const dflt = rollNodeLoot(node, { seed: 'seed-abc' });
    const r1 = rollNodeLoot(node, { seed: 'seed-abc', rank: 1 });
    assert.deepEqual(dflt, r1);
    assert.equal(r1.rank, 1);
    assert.equal(r1.tierName, '新芽级');
    assert.equal(r1.lootRate, 0.15);

    const r3a = rollNodeLoot(node, { seed: 'seed-abc', rank: 3 });
    const r3b = rollNodeLoot(node, { seed: 'seed-abc', rank: 3 });
    assert.deepEqual(r3a, r3b);
    assert.equal(r3a.rank, 3);
    assert.equal(r3a.tierName, '冠军级');
  });

  it('increases upgraded drop rate, rare count, and sell value monotonically from rank 1 to 3', () => {
    const types = ['drawer', 'cabinet', 'med', 'tool', 'file', 'safe', 'ball'];
    const kinds = ['home', 'ranger', 'clinic', 'lab', 'mine', 'cave'];
    const N = 600;

    function measureRank(rank) {
      let slots = 0;
      let upgradedSlots = 0;
      let rareItems = 0;
      let totalSell = 0;
      for (let i = 0; i < N; i++) {
        const node = {
          id: `n_${i}`,
          type: types[i % types.length],
          kind: kinds[i % kinds.length],
          locked: i % 15 === 0,
        };
        const res = rollNodeLoot(node, { seed: 'tier-bench-42', rank });
        for (const it of res.items) {
          slots++;
          if (it.tierUpgraded) upgradedSlots++;
          if (it.rare) rareItems += it.qty;
          totalSell += it.sell * it.qty;
        }
      }
      return {
        upgradeRate: upgradedSlots / Math.max(1, slots),
        avgSell: totalSell / N,
        rarePerNode: rareItems / N,
      };
    }

    const m1 = measureRank(1);
    const m2 = measureRank(2);
    const m3 = measureRank(3);

    assert.ok(m1.upgradeRate > 0.11 && m1.upgradeRate < 0.20, `r1 upgrade=${m1.upgradeRate}`);
    assert.ok(m2.upgradeRate > 0.29 && m2.upgradeRate < 0.42, `r2 upgrade=${m2.upgradeRate}`);
    assert.ok(m3.upgradeRate > 0.53 && m3.upgradeRate < 0.68, `r3 upgrade=${m3.upgradeRate}`);
    assert.ok(m1.upgradeRate < m2.upgradeRate && m2.upgradeRate < m3.upgradeRate);
    assert.ok(m1.rarePerNode < m2.rarePerNode && m2.rarePerNode < m3.rarePerNode);
    assert.ok(m1.avgSell < m2.avgSell && m2.avgSell < m3.avgSell);
  });

  it('wires createLoot({ rank }) end-to-end with UI tier badge, pickup, and no refresh on reopen', () => {
    const dom = makeDomStub();
    try {
      const bag = {};
      const team = [makeMon(0, 20)];
      const loot = createLoot({ bag, team, items: {}, seed: 'e2e-r3', rank: 3 });
      const ball = { id: 'ball_r3_1', type: 'ball', name: '野外精灵球', x: 100, y: 100 };

      assert.equal(loot.has(ball), true);
      loot.open(ball, dom.panel);
      assert.equal(loot.busy(), true);

      const badges = dom.panel.findAll((n) => n.className.includes('l28-badge'));
      assert.ok(badges.some((b) => b.textContent === '冠军级'), 'expected 冠军级 badge in rank 3 loot header');

      const expected = rollNodeLoot(ball, { seed: 'e2e-r3', rank: 3 });
      const takeAllBtn = dom.panel.findAll((n) => n.tagName === 'BUTTON' && n.textContent === '全部拾取')[0];
      assert.ok(takeAllBtn);
      takeAllBtn.click();

      for (const it of expected.items) {
        assert.equal(bag[it.itemId], it.qty, `bag mismatch for ${it.itemId}`);
      }
      assert.equal(loot.has(ball), false);

      // Reopening the same cleared ball must NOT respawn items.
      loot.close();
      loot.open(ball, dom.panel);
      assert.ok(dom.panel.findAll((n) => n.textContent === '精灵球已空。').length > 0);
      assert.equal(loot.has(ball), false);
      loot.close();

      // Default omitted rank behaves like rank 1 and shows no rank>=2 badge.
      const lootDefault = createLoot({ bag: {}, team: [makeMon(0, 10)], items: {}, seed: 'e2e-r1' });
      lootDefault.open({ id: 'ball_r1_1', type: 'ball', name: '精灵球' }, dom.panel);
      const r1Badges = dom.panel.findAll((n) => n.className.includes('l28-badge'));
      assert.ok(!r1Badges.some((b) => b.textContent === '徽章级' || b.textContent === '冠军级'));
      lootDefault.close();
    } finally {
      dom.restore();
    }
  });
});
