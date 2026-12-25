import fs from 'node:fs';
import { surface } from '../../aurora/world28.js';
import { makeInterior } from '../../aurora/interiors28.js';
import { TIERS, getTier } from '../../aurora/tiers33.js';

// Load real rollNodeLoot / EXTRA_DEFS / tryAddToGrid / SCORE_MAP from aurora/loot28.js
const lootSrc = fs.readFileSync(new URL('../../aurora/loot28.js', import.meta.url), 'utf8')
  .replace(/^import\s+.*$/gm, '').replace(/export\s+function\s+createLoot[\s\S]*$/, '').replace(/^export\s+/gm, '');
const L = new Function('getTier', `
  const icoKey='',icoAncientKey='',icoMewtwoKey='',icoUltra='',icoSuperPotion='',icoFullHeal='',icoRevive='',icoSitrus='',icoEther='',icoElixir='',icoSmoke='',icoEject='',icoRepel='',icoNugget='',icoPearl='',icoStardust='',icoRelicGold='',icoRelicCrown='',icoFossil='',icoStone='',icoTm='',icoCatalyst='',icoGeneLock='',icoGeneLock2='',icoCandy='',icoMilk='',icoHeartScale='',icoDossier='',icoBallUi='',icoShield='',icoChest='',icoBag='';
  const itemUrl = () => '', getMonMeta = () => null, getMonMetaByDex = () => null;
  ${lootSrc}
  return { EXTRA_DEFS, CONT_SPECS, SCORE_MAP, MAIN_W, MAIN_H, SAFE_W, SAFE_H, NORMAL_SCORE_CAP,
    buildCatalog, defOf, makeRng, generateNodeState, rollNodeLoot, tryAddToGrid, effSize };
`)(getTier);

const CAT = L.buildCatalog({});
const SEED = Number(process.argv[2] || 20261225);
const N_RUNS = Number(process.argv[3] || 10000);
const qtile = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0;
const cellsOf = (g) => g.reduce((s, it) => s + L.effSize(it).w * L.effSize(it).h, 0);

// Index real world28 + interiors28 nodes by kind
const rooms = {};
for (const d of surface.doors) (rooms[d.kind] ||= []).push(makeInterior(d, surface.doors));
const starterRanger = makeInterior(surface.doors.find((d) => d.id === 'd_breeze_ranger_1'), surface.doors);
const pickNodes = (kinds, nB, nC, r, useStarter) => {
  const out = [];
  for (let i = 0; i < nB; i++) out.push({ ...(useStarter ? surface.balls[i] : surface.balls[Math.floor(r() * surface.balls.length)]), type: 'ball' });
  for (let i = 0; i < nC; i++) {
    const k = kinds[Math.floor(r() * kinds.length)];
    const rm = useStarter ? starterRanger : (rooms[k] || rooms.home)[Math.floor(r() * (rooms[k] || rooms.home).length)];
    const c = rm.containers[Math.floor(r() * rm.containers.length)];
    if (c) out.push({ ...c, kind: k });
  }
  return out;
};

// Risk & gameplay archetypes (explicit proxy risk params; loot/grid/score/loss are real)
const PROFS = [
  { id: 'newbie', name: '新手速撤(护林屋/E1)', b: 2, c: 4, ks: ['ranger'], z: 1, f: 0.4, m: 2.8, wipe: 0.08, kit: 110, sq: 1, start: true },
  { id: 'mid',    name: '常规搜楼(城镇/洞穴)', b: 4, c: 9, ks: ['home', 'shop', 'clinic', 'police', 'cave'], z: 3, f: 3.0, m: 11.0, wipe: 0.18, kit: 260, sq: 1 },
  { id: 'high',   name: '高风险跨区(遗迹/矿镇)', b: 6, c: 12, ks: ['lab', 'mine', 'police', 'cave'], z: 4, f: 5.5, m: 18.5, wipe: 0.34, kit: 520, sq: 1 },
  { id: 'coop2',  name: '双人分摊搜楼(2P)', b: 3, c: 7, ks: ['shop', 'clinic', 'police', 'lab', 'cave'], z: 3, f: 4.0, m: 12.5, wipe: 0.11, kit: 260, sq: 2 },
  { id: 'coop4',  name: '四人分摊跨区(4P)', b: 3, c: 5, ks: ['lab', 'mine', 'police', 'cave'], z: 4, f: 6.0, m: 16.0, wipe: 0.09, kit: 380, sq: 4 },
  { id: 'rat',    name: '低级越级速撤(Lv5跑刀)', b: 2, c: 5, ks: ['ranger'], z: 1, f: 0.25, m: 2.4, wipe: 0.10, kit: 45, sq: 1, start: true, skip: true },
];
const TUNED_LOOT = { 1: 0.12, 2: 0.28, 3: 0.48 }; // Proposed tier lootRate (base: 0.15/0.35/0.60)
const TUNED_ZONE = { newbie: 0.35, rat: 0.30, mid: 0.90, coop2: 0.95, high: 1.25, coop4: 1.20 };
const TIER_RISK = { 1: 1.0, 2: 1.45, 3: 2.05 };

function simOne(tier, prof, tuned, idx) {
  const r = L.makeRng(`${SEED}|${tier.rank}|${prof.id}|${idx}`), seq = { n: 0 }, main = [], safe = [];
  const nodes = pickNodes(prof.ks, prof.b, prof.c, r, prof.start);
  let score = prof.z * 40, normCnt = 0, full = 0, keys = 1, safeVal = 0, mainVal = 0, upCnt = 0;
  const effTier = tuned ? { ...tier, lootRate: Math.min(0.85, TUNED_LOOT[tier.rank] * TUNED_ZONE[prof.id]) } : tier;
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (nd.locked && keys <= 0) continue;
    if (nd.locked) keys--;
    const rolled = tuned
      ? L.generateNodeState(nd, `${nd.id}_${idx}_${i}`, `${SEED}_${tier.rank}`, CAT, seq, effTier)
      : L.rollNodeLoot({ ...nd, id: `${nd.id}_${idx}_${i}` }, { seed: `${SEED}_${tier.rank}`, rank: tier.rank });
    const cTier = nd.locked ? 'high' : (nd.type === 'ball' ? 'normal' : (L.CONT_SPECS[nd.type]?.tier || 'normal'));
    if (cTier === 'normal') { if (normCnt < L.NORMAL_SCORE_CAP) { normCnt++; score += 15; } }
    else score += L.SCORE_MAP[cTier] || 35;
    for (const it of rolled.items) {
      if (it.itemId === 'key') keys += it.qty;
      if (it.tierUpgraded) upCnt++;
      const def = L.defOf(CAT, it.itemId);
      const unitSell = def.sell || 10;
      const banSafe = tuned && prof.skip && tier.rank >= 2 && unitSell >= 120;
      const toSafe = !def.safePocketForbidden && !banSafe && unitSell >= 70;
      let got = toSafe ? L.tryAddToGrid(safe, L.SAFE_W, L.SAFE_H, CAT, it.itemId, it.qty, seq) : 0;
      const gotSafe = got;
      if (got < it.qty) got += L.tryAddToGrid(main, L.MAIN_W, L.MAIN_H, CAT, it.itemId, it.qty - got, seq);
      if (got < it.qty) full++;
      safeVal += gotSafe * unitSell; mainVal += (got - gotSafe) * unitSell;
    }
  }
  const fights = Math.max(0, Math.round(prof.f + (r() - 0.5) * 2));
  const caught = fights > 0 && r() < (0.38 / Math.sqrt(prof.sq)) ? 1 : 0;
  score += Math.min(10, fights) * 25 + caught * 45;
  const rare = caught && r() < tier.rareRate ? 1 : 0;
  const shiny = caught && r() < tier.shinyRate * (prof.id === 'high' ? 1.5 : 1.0) ? 1 : 0;
  const skipRisk = prof.skip && tier.rank >= 2 ? (tuned ? (tier.rank === 3 ? 0.55 : 0.30) : (tier.rank === 3 ? 0.14 : 0.06)) : 0;
  const wipeP = Math.min(0.92, prof.wipe * (prof.skip ? 1.0 : TIER_RISK[tier.rank] * 0.72) + skipRisk);
  const surv = r() >= wipeP;
  const rescued = !surv && prof.sq > 1 && r() < (prof.sq === 4 ? 0.68 : 0.45);
  const instanced = prof.sq > 1 ? fights * 18 * (1 + (tier.rank - 1) * 0.45) : 0;
  const monVal = (rare ? 180 : caught ? 50 : 0) * (1 + (tier.rank - 1) * 0.4) + (shiny ? 1200 : 0);
  const gross = surv ? (safeVal + mainVal + instanced + monVal) : (rescued ? safeVal + mainVal * 0.65 : safeVal);
  const cost = surv ? prof.kit * 0.28 : (rescued ? prof.kit * 0.45 : prof.kit * (prof.skip ? 1.0 : 1.35));
  const net = gross - cost;
  return { surv, valid: surv && score >= 300, net, gpm: net / prof.m, cells: cellsOf(main), full, score, rare, shiny, upCnt };
}

const rows = [];
for (const tier of TIERS) for (const prof of PROFS) for (const tuned of [false, true]) {
  const nets = []; let surv = 0, valid = 0, cells = 0, fullRuns = 0, fullDrops = 0, score = 0, rare = 0, shiny = 0, up = 0, gpm = 0;
  for (let i = 0; i < N_RUNS; i++) {
    const x = simOne(tier, prof, tuned, i);
    nets.push(x.net); gpm += x.gpm; if (x.surv) surv++; if (x.valid) valid++;
    cells += x.cells; if (x.full > 0) fullRuns++; fullDrops += x.full;
    score += x.score; rare += x.rare; shiny += x.shiny; up += x.upCnt;
  }
  nets.sort((a, b) => a - b);
  rows.push({
    档位: `${tier.name}(≤${tier.maxLevel})`, 策略: prof.name, 方案: tuned ? '调参' : '基线',
    '撤出%': +(surv / N_RUNS * 100).toFixed(1), '有效%': +(valid / N_RUNS * 100).toFixed(1),
    P10: Math.round(qtile(nets, 0.1)), P50: Math.round(qtile(nets, 0.5)), P90: Math.round(qtile(nets, 0.9)),
    均值: Math.round(nets.reduce((a, b) => a + b, 0) / N_RUNS), '金/分': +(gpm / N_RUNS).toFixed(1),
    '占格/30': +(cells / N_RUNS).toFixed(1), '满包%': +(fullRuns / N_RUNS * 100).toFixed(1),
    '拒收/百局': +(fullDrops / N_RUNS * 100).toFixed(1), 均分: Math.round(score / N_RUNS),
    '升档件': +(up / N_RUNS).toFixed(2), '稀有%': +(rare / N_RUNS * 100).toFixed(2),
    '闪/万': +(shiny * 10000 / N_RUNS).toFixed(1),
  });
}
console.log(`SEED=${SEED} N_RUNS=${N_RUNS}/档×策略×方案 (总模拟=${rows.length * N_RUNS}局) | MAP=${surface.doors.length}门/${surface.exits.length}出口/${surface.balls.length}球`);
console.table(rows);
