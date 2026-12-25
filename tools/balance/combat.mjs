// R29N/R31N 战斗数值平衡模拟（直导 aurora/battleCore、battleData、patrol28，固定种子，不改生产代码）
import { applyItemToAlly, calcCatchRate, calcDamage, calcFleeRate, createStages, ensureMonFields, ensureMoves, getEffectiveSpeed, getTypeEff, isFleeBlocked } from '../../aurora/battleCore.js';
import { BATTLE_ITEMS, SPECIES_BY_SLOT } from '../../aurora/battleData.js';
import { BIOME_TABLES, getDangerPhase, getShinyRate } from '../../aurora/patrol28.js';

const SEED = Number(process.env.SEED || 20261225), TRIALS = Number(process.env.TRIALS || 400);
const mkRng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const qtl = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((s.length - 1) * q))] || 0; };
const ci95 = (p, n) => 1.96 * Math.sqrt(Math.max(0, p * (1 - p)) / Math.max(1, n));
const pick = (a, r) => a[Math.floor(r() * a.length)];
function buildMon(id, lv, role = 'wild', mode = 'base', players = 1, syncCap = null) {
  const effLv = syncCap ? Math.min(lv, syncCap) : lv, spec = SPECIES_BY_SLOT[id];
  const m = { id, name: spec.name, level: effLv, role, isAlpha: role === 'alpha', isBoss: role === 'boss', isElite: role === 'elite' };
  if (mode === 'base') { m.maxHp = 28 + effLv * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2); m.hp = m.maxHp; } // aurora/main.js makeMon
  else {
    ensureMonFields(m);
    const rM = role === 'boss' ? 3.2 : role === 'alpha' ? 2.2 : role === 'elite' ? 1.35 : 1;
    const cM = (role === 'boss' || role === 'alpha') ? (1 + 0.65 * (players - 1)) : (1 + 0.75 * (players - 1));
    m.maxHp = Math.round(m.maxHp * rM * cM); m.hp = m.maxHp;
  }
  return ensureMonFields(m);
}
function pickMove(atk, def, rng, smart = true) {
  const av = ensureMoves(atk).filter((m) => m.pp > 0);
  if (!av.length) return { id: 'struggle', type: 'normal', category: 'physical', power: 45, accuracy: 100, priority: 0, pp: 1, isStruggle: true };
  if (!smart) return pick(av, rng);
  let best = av[0], bs = -1;
  for (const mv of av) {
    const eff = mv.power > 0 ? getTypeEff(mv.type, def) : 0, stab = SPECIES_BY_SLOT[atk.id].types.includes(mv.type) ? 1.5 : 1;
    const sc = mv.category === 'status' ? (def.status === 'none' && mv.statusEffect === 'sleep' ? 55 : 5) : mv.power * stab * eff * (mv.accuracy / 100);
    if (sc > bs) { bs = sc; best = mv; }
  }
  return best;
}
function canAct(m, rng) {
  if (m.status === 'sleep') { if (rng() < 0.35) { m.status = 'none'; return true; } return false; }
  if (m.status === 'freeze') { if (rng() < 0.25) { m.status = 'none'; return true; } return false; }
  return !(m.status === 'paralysis' && rng() < 0.25);
}
function hit(atk, def, mv, rng, mode, scale = 1) {
  if (mv.category === 'status') { if (mv.statusEffect && def.status === 'none' && rng() * 100 <= mv.accuracy) def.status = mv.statusEffect; return 0; }
  const r = calcDamage(atk, def, mv, { atkStages: createStages(), defStages: createStages(), rng });
  if (r.missed || r.eff === 0) return 0;
  const dmg = Math.max(1, Math.round(r.dmg * (mode === 'rec' ? 28 / 50 : 1) * scale));
  def.hp = Math.max(0, def.hp - dmg);
  if (mv.drainRatio > 0) atk.hp = Math.min(atk.maxHp, atk.hp + Math.max(1, Math.round(dmg * mv.drainRatio)));
  if (mv.recoilRatio > 0 && atk.hp > 0) atk.hp = Math.max(0, atk.hp - Math.max(1, Math.round(dmg * mv.recoilRatio)));
  if (def.hp > 0 && mv.statusEffect && def.status === 'none' && rng() < mv.statusChance) def.status = mv.statusEffect;
  return dmg;
}
function simBattle({ teamSpecs, enemySpec, players = 1, mode = 'base', syncCap = null, tryCatch = false, tryFlee = false, rng }) {
  const parties = Array.from({ length: players }, () => teamSpecs.map(([id, lv]) => buildMon(id, lv, 'ally', mode, 1, syncCap)));
  const active = parties.map(() => 0), enemy = buildMon(enemySpec.id, enemySpec.lv, enemySpec.role, mode, players, null);
  const potDef = BATTLE_ITEMS[enemy.level >= 65 ? 'hyper_potion' : enemy.level >= 30 ? 'super_potion' : 'potion'];
  const ballDef = BATTLE_ITEMS[enemy.level >= 65 ? 'ultra_ball' : enemy.level >= 25 ? 'great' : 'ball'];
  let turns = 0, potions = 0, balls = 0, fleeTries = 0, result = 'lose', shield = 0, shieldIdx = 0;
  const initHp = parties.flat().reduce((s, m) => s + m.maxHp, 0), sThresh = [0.7, 0.35];
  while (turns < 35) {
    turns++;
    const liveP = parties.map((p, i) => ({ i, mon: p[active[i]] })).filter((x) => x.mon?.hp > 0);
    if (!liveP.length) { result = 'lose'; break; }
    if (enemy.hp <= 0) { result = 'win'; break; }
    if (tryFlee) {
      if (isFleeBlocked(enemy)) { result = 'blocked'; break; }
      fleeTries++;
      const p0 = liveP[0].mon, fR = mode === 'base' ? calcFleeRate(p0, enemy, fleeTries) : Math.max(0.15, Math.min(0.95, 0.45 + 0.35 * (getEffectiveSpeed(p0) / Math.max(1, getEffectiveSpeed(enemy)) - 1) + 0.2 * (fleeTries - 1)));
      if (rng() < fR) { result = 'flee'; break; }
    }
    const acts = []; let caught = false;
    for (const { i, mon } of liveP) {
      if (tryCatch && enemy.hp / enemy.maxHp <= 0.35 && balls < 4 && enemySpec.role !== 'boss') {
        balls++;
        const cR = mode === 'base' ? calcCatchRate(ballDef, enemy, mon, turns) : Math.max(0.02, Math.min(0.98, ((3 * enemy.maxHp - 2 * enemy.hp) / (3 * enemy.maxHp)) * (SPECIES_BY_SLOT[enemy.id].catchRate / 255) * ballDef.ballMult * (enemy.status === 'sleep' ? 2 : enemy.status !== 'none' ? 1.5 : 1) * (enemy.isAlpha ? 0.65 : 1)));
        if (rng() < cR) { caught = true; break; } continue;
      }
      if (mon.hp / mon.maxHp < 0.42 && potions < 4 * players) { applyItemToAlly(potDef, mon); potions++; continue; }
      const mv = pickMove(mon, enemy, rng, true); if (!mv.isStruggle) mv.pp--;
      acts.push({ side: 'ally', i, mon, mv, prio: mv.priority || 0, spe: getEffectiveSpeed(mon), tie: rng() });
    }
    if (caught) { result = 'caught'; break; }
    const eActs = mode === 'rec' && enemySpec.role !== 'boss' && players > 1 ? Math.min(players, 2 + Math.floor(players / 3)) : 1;
    for (let k = 0; k < eActs; k++) { const eMv = pickMove(enemy, liveP[0].mon, rng, enemySpec.role !== 'wild'); acts.push({ side: 'enemy', mon: enemy, mv: eMv, prio: eMv.priority || 0, spe: getEffectiveSpeed(enemy), tie: rng() }); }
    acts.sort((a, b) => (b.prio - a.prio) || (b.spe - a.spe) || (b.tie - a.tie));
    for (const a of acts) {
      if (a.mon.hp <= 0 || enemy.hp <= 0 || !canAct(a.mon, rng)) continue;
      if (a.side === 'ally') {
        const d = hit(a.mon, enemy, a.mv, rng, mode, shield > 0 ? 0.5 : 1);
        if (shield > 0) shield = Math.max(0, shield - d * (getTypeEff(a.mv.type, enemy) >= 2 ? 2 : 1));
        if (mode === 'rec' && enemySpec.role === 'boss' && shieldIdx < 2 && enemy.hp / enemy.maxHp <= sThresh[shieldIdx]) { shield = 180 * players; shieldIdx++; }
      } else {
        const live = parties.map((p, i) => ({ i, mon: p[active[i]] })).filter((x) => x.mon?.hp > 0); if (!live.length) break;
        const bM = mode === 'rec' && enemySpec.role === 'boss' ? 1.15 : 1;
        if (a.mv.isAoe) for (const t of live) hit(enemy, t.mon, a.mv, rng, mode, (live.length > 1 ? 0.85 : 1) * bM);
        else hit(enemy, pick(live, rng).mon, a.mv, rng, mode, bM);
        if (mode === 'rec' && enemySpec.role === 'boss' && turns % 3 === 0) for (const t of live) hit(enemy, t.mon, ensureMoves(enemy)[1] || ensureMoves(enemy)[0], rng, mode, 0.85 * bM);
      }
    }
    for (const m of [enemy, ...parties.map((p, i) => p[active[i]]).filter(Boolean)]) if (m.hp > 0 && (m.status === 'burn' || m.status === 'poison')) m.hp = Math.max(0, m.hp - Math.max(1, Math.round(m.maxHp / 16)));
    for (let i = 0; i < players; i++) if (parties[i][active[i]].hp <= 0) { const n = parties[i].findIndex((m) => m.hp > 0); if (n >= 0) active[i] = n; }
    if (parties.every((p) => p.every((m) => m.hp <= 0))) { result = 'lose'; break; }
    if (enemy.hp <= 0) { result = 'win'; break; }
  }
  return { result, turns, potions: potions / players, hpLossPct: (1 - parties.flat().reduce((s, m) => s + Math.max(0, m.hp), 0) / Math.max(1, initHp)) * 100 };
}
function runBatch(cfg, salt) {
  const rng = mkRng(SEED + salt * 997); let w = 0, c = 0, f = 0, pS = 0, lS = 0; const ts = [];
  for (let k = 0; k < TRIALS; k++) {
    const r = simBattle({ ...cfg, enemySpec: typeof cfg.enemyFn === 'function' ? cfg.enemyFn(rng) : cfg.enemy, rng });
    if (r.result === 'win' || r.result === 'caught') w++; if (r.result === 'caught') c++; if (r.result === 'flee') f++;
    ts.push(r.turns); pS += r.potions; lS += r.hpLossPct;
  }
  const wr = w / TRIALS;
  return { wr: +(wr * 100).toFixed(1), ci: +(ci95(wr, TRIALS) * 100).toFixed(1), t50: qtl(ts, 0.5), t90: qtl(ts, 0.9), hp: +(lS / TRIALS).toFixed(1), pot: +(pS / TRIALS).toFixed(2), cap: +((c / TRIALS) * 100).toFixed(1), fl: +((f / TRIALS) * 100).toFixed(1) };
}
const W1 = (r) => ({ id: pick([3, 5, 7, 10, 14], r), lv: 5 + Math.floor(r() * 3), role: 'wild' });
const SC = [
  ['S1_小火龙Lv5vs草坪野怪', { teamSpecs: [[0, 5]], enemyFn: W1, tryCatch: true }], ['S2_杰尼龟Lv5vs草坪野怪', { teamSpecs: [[1, 5]], enemyFn: W1, tryCatch: true }],
  ['S3_妙蛙种子Lv5vs草坪野怪', { teamSpecs: [[2, 5]], enemyFn: W1, tryCatch: true }], ['S4_皮卡丘Lv5vs草坪野怪', { teamSpecs: [[12, 5]], enemyFn: W1, tryCatch: true }],
  ['S5_救助小拉达Lv5vs草坪', { teamSpecs: [[10, 5]], enemyFn: W1, tryCatch: true }], ['E1_1P_Lv20巡逻Lv22', { teamSpecs: [[0, 20], [18, 20], [13, 20]], enemy: { id: 19, lv: 22, role: 'patrol' }, players: 1 }],
  ['E2_2P_Lv20巡逻Lv22', { teamSpecs: [[0, 20], [18, 20], [13, 20]], enemy: { id: 19, lv: 22, role: 'patrol' }, players: 2 }], ['E3_4P_Lv20巡逻Lv22', { teamSpecs: [[0, 20], [18, 20], [13, 20]], enemy: { id: 19, lv: 22, role: 'patrol' }, players: 4 }],
  ['E4_1P_Lv35精英Lv36', { teamSpecs: [[21, 35], [18, 35], [30, 35]], enemy: { id: 37, lv: 36, role: 'elite' }, players: 1 }], ['E5_4P_Lv35精英Lv36', { teamSpecs: [[21, 35], [18, 35], [30, 35]], enemy: { id: 37, lv: 36, role: 'elite' }, players: 4 }],
  ['B1_1P_Lv55闪电鸟Boss', { teamSpecs: [[30, 55], [40, 55], [44, 55]], enemy: { id: 42, lv: 55, role: 'boss' }, players: 1 }], ['B2_2P_Lv55闪电鸟Boss', { teamSpecs: [[30, 55], [40, 55], [44, 55]], enemy: { id: 42, lv: 55, role: 'boss' }, players: 2 }],
  ['B3_4P_Lv55闪电鸟Boss', { teamSpecs: [[30, 55], [40, 55], [44, 55]], enemy: { id: 42, lv: 55, role: 'boss' }, players: 4 }], ['T1_新芽常规Lv22打核心32', { teamSpecs: [[9, 22], [18, 22], [13, 22]], enemy: { id: 34, lv: 32, role: 'patrol' } }],
  ['T2_新芽越级Lv28进徽章外围42', { teamSpecs: [[9, 28], [18, 28], [13, 28]], enemy: { id: 27, lv: 42, role: 'wild' } }], ['T2_新芽越级Lv28闯徽章核心66', { teamSpecs: [[9, 28], [18, 28], [13, 28]], enemy: { id: 33, lv: 66, role: 'alpha' } }],
  ['T2_徽章常规Lv54打核心66', { teamSpecs: [[21, 54], [38, 54], [30, 54]], enemy: { id: 33, lv: 66, role: 'alpha' } }], ['T3_徽章越级Lv58进冠军外围70', { teamSpecs: [[21, 58], [38, 58], [30, 58]], enemy: { id: 18, lv: 70, role: 'wild' } }],
  ['T3_徽章越级Lv58闯冠军核心96', { teamSpecs: [[21, 58], [38, 58], [30, 58]], enemy: { id: 44, lv: 96, role: 'alpha' } }], ['T3_冠军常规Lv88打核心96', { teamSpecs: [[44, 88], [40, 88], [38, 88], [21, 88]], enemy: { id: 44, lv: 96, role: 'alpha' } }],
  ['D1_一强五弱(95+5x5均20)新芽核心34_无封顶', { teamSpecs: [[44, 95], [5, 5], [5, 5], [5, 5], [5, 5], [5, 5]], enemy: { id: 34, lv: 34, role: 'elite' }, syncCap: null }],
  ['D2_一强五弱(95+5x5均20)新芽核心34_封顶35', { teamSpecs: [[44, 95], [5, 5], [5, 5], [5, 5], [5, 5], [5, 5]], enemy: { id: 34, lv: 34, role: 'elite' }, syncCap: 35 }],
  ['D3_一强五弱(95+5x5均20)新芽头目35_封顶35', { teamSpecs: [[44, 95], [5, 5], [5, 5], [5, 5], [5, 5], [5, 5]], enemy: { id: 33, lv: 35, role: 'alpha' }, syncCap: 35 }],
  ['D4_一强五弱(100+5x45均54)徽章核心68_无封顶', { teamSpecs: [[44, 100], [18, 45], [13, 45], [9, 45], [30, 45], [21, 45]], enemy: { id: 33, lv: 68, role: 'alpha' }, syncCap: null }],
  ['D5_一强五弱(100+5x45均54)徽章核心68_封顶70', { teamSpecs: [[44, 100], [18, 45], [13, 45], [9, 45], [30, 45], [21, 45]], enemy: { id: 33, lv: 68, role: 'alpha' }, syncCap: 70 }],
  ['F1_低速逃跑Lv15遇Lv30野怪', { teamSpecs: [[29, 15]], enemy: { id: 13, lv: 30, role: 'wild' }, tryFlee: true }], ['F2_高速逃跑Lv20遇Lv20野怪', { teamSpecs: [[12, 20]], enemy: { id: 30, lv: 20, role: 'wild' }, tryFlee: true }],
];
console.log(`=== R29N/R31N Sim | SEED=${SEED} | TRIALS=${TRIALS} | Biomes=${Object.keys(BIOME_TABLES).length} | P4Shiny=${getShinyRate(3, true, getDangerPhase(1800)).toFixed(5)} ===`);
console.log('Scenario | BASE(WR±CI T50/90 HP% Pot Cap Flee) | REC(WR±CI T50/90 HP% Pot Cap Flee) | ΔWR');
SC.forEach(([n, c], i) => {
  const b = runBatch({ ...c, mode: 'base' }, i + 1), r = runBatch({ ...c, mode: 'rec' }, i + 1);
  console.log(`${n} | ${b.wr}±${b.ci}% ${b.t50}/${b.t90}t -${b.hp}% p${b.pot} c${b.cap}% f${b.fl}% | ${r.wr}±${r.ci}% ${r.t50}/${r.t90}t -${r.hp}% p${r.pot} c${r.cap}% f${r.fl}% | ${(r.wr - b.wr).toFixed(1)}%`);
});
