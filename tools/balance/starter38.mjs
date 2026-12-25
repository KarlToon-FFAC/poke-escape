// R38Balance / PE-041 新手区 & 低危开局战斗数值平衡模拟脚本
// 直接导入现网 aurora/battleCore.js、battleData.js、patrol28.js、tiers33.js，固定种子可复现。
import {
  applyItemToAlly,
  calcDamage,
  calcFleeRate,
  createStages,
  ensureMonFields,
  ensureMoves,
  getEffectiveSpeed,
  getMonStats,
  getTypeEff,
  isFleeBlocked,
} from '../../aurora/battleCore.js';
import { BATTLE_ITEMS, MOVES_DB, SPECIES_BY_SLOT } from '../../aurora/battleData.js';
import { BIOME_TABLES, getRarePool, getTierLevelRange } from '../../aurora/patrol28.js';
import { getTier } from '../../aurora/tiers33.js';

const SEED = Number(process.env.SEED || 20261225);
const TRIALS = Number(process.env.TRIALS || 400);
const STARTERS = [0, 1, 2]; // 小火龙, 杰尼龟, 妙蛙种子
const LEVELS = [5, 6, 7, 8];
const IV_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

function mkRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];
const qtl = (arr, q) => {
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * q))] || 0;
};
const ci95 = (p, n) => 1.96 * Math.sqrt(Math.max(0, p * (1 - p)) / Math.max(1, n));

// 与 aurora/main.js makeMon 完全一致的 HP 口径
function makeMainMon(id, level) {
  const spec = SPECIES_BY_SLOT[id];
  const maxHp = 28 + level * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2);
  return { id, name: spec.name, level, hp: maxHp, maxHp };
}

// 计算按 IV 生效后的真实属性（battleCore.getMonStats 仅在 mon.stats 存在时覆写默认 IV=15）
function computeStatsFromIvs(id, level, ivs, hpMode = 'main') {
  const spec = SPECIES_BY_SLOT[id];
  const calc = (base, iv) => Math.max(5, Math.floor(((2 * base + iv) * level) / 100 + 5));
  const stats = {
    atk: calc(spec.baseStats.atk, ivs.atk),
    def: calc(spec.baseStats.def, ivs.def),
    spa: calc(spec.baseStats.spa, ivs.spa),
    spd: calc(spec.baseStats.spd, ivs.spd),
    spe: calc(spec.baseStats.spe, ivs.spe),
  };
  let maxHp;
  if (hpMode === 'main_iv') {
    // 保留 main.js 基础血量曲线，叠加与标准公式等价的 HP IV 偏移（避免非V陡峭，相对 IV=15 调整）
    const baseMain = 28 + level * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2);
    const ivDelta = Math.round(((ivs.hp - 15) * level) / 100);
    maxHp = Math.max(18, baseMain + ivDelta);
  } else if (hpMode === 'standard') {
    maxHp = Math.max(12, Math.floor(((2 * spec.baseStats.hp + ivs.hp) * level) / 100 + level + 10));
  } else {
    maxHp = 28 + level * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2);
  }
  return { maxHp, stats };
}

function rollIvs(profile, rng) {
  const ivs = {};
  if (profile === 'default15') {
    for (const k of IV_KEYS) ivs[k] = 15;
    return ivs;
  }
  if (profile === 'low_0v_4_10') {
    // 0V，其余集中 4..10（三角分布趋中，曲线平缓）
    for (const k of IV_KEYS) {
      const u = (rng() + rng()) * 0.5;
      ivs[k] = Math.min(10, Math.max(4, Math.round(4 + u * 6)));
    }
    return ivs;
  }
  if (profile === 'low_0v_6_12') {
    for (const k of IV_KEYS) {
      const u = (rng() + rng()) * 0.5;
      ivs[k] = Math.min(12, Math.max(6, Math.round(6 + u * 6)));
    }
    return ivs;
  }
  if (profile === 'low_alpha_1v') {
    // 至多 1V，其余 4..10 平缓分布
    const vKey = pick(IV_KEYS, rng);
    for (const k of IV_KEYS) {
      if (k === vKey) ivs[k] = 31;
      else {
        const u = (rng() + rng()) * 0.5;
        ivs[k] = Math.min(10, Math.max(4, Math.round(4 + u * 6)));
      }
    }
    return ivs;
  }
  if (profile === 'high_2v') {
    // 高危区/闪光对照：2V + 其余 14..24
    const keys = IV_KEYS.slice();
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    keys.forEach((k, idx) => {
      ivs[k] = idx < 2 ? 31 : 14 + Math.floor(rng() * 11);
    });
    return ivs;
  }
  // uniform 0..31
  for (const k of IV_KEYS) ivs[k] = Math.floor(rng() * 32);
  return ivs;
}

function buildMon(id, lv, { role = 'wild', ivProfile = 'default15', applyIvStats = false, hpMode = 'main', rng }) {
  const m = makeMainMon(id, lv);
  m.role = role;
  m.isAlpha = role === 'alpha';
  if (ivProfile !== 'none') {
    m.ivs = rollIvs(ivProfile, rng);
    if (applyIvStats) {
      const { maxHp, stats } = computeStatsFromIvs(id, lv, m.ivs, hpMode);
      m.maxHp = maxHp;
      m.hp = maxHp;
      m.stats = stats;
    }
  }
  return ensureMonFields(m);
}

// 物种实际早期威胁画像（基于真实种族值、learnset 最高本系威力、速度）
function analyzeSpeciesThreat(id, lv = 6) {
  const spec = SPECIES_BY_SLOT[id];
  const b = spec.baseStats;
  const bst = b.hp + b.atk + b.def + b.spa + b.spd + b.spe;
  let maxEffPower = 0;
  let maxMoveName = '';
  let hasStatusControl = false;
  let hasPriority = false;
  for (const mid of spec.learnset) {
    const mv = MOVES_DB[mid];
    if (!mv) continue;
    if (mv.statusEffect === 'sleep' || mv.statusEffect === 'paralysis') hasStatusControl = true;
    if ((mv.priority || 0) > 0) hasPriority = true;
    if (mv.power > 0) {
      const stab = spec.types.includes(mv.type) ? 1.5 : 1;
      const effP = mv.power * stab;
      if (effP > maxEffPower) {
        maxEffPower = effP;
        maxMoveName = `${mv.name}(${mv.power})`;
      }
    }
  }
  const offBase = Math.max(b.atk, b.spa);
  // 综合威胁分：攻方种族值 * 最高本系威力 / 100 + 速度 * 0.45 + BST * 0.12
  const threatScore = +((offBase * maxEffPower) / 100 + b.spe * 0.45 + bst * 0.12).toFixed(1);
  return { id, name: spec.name, bst, offBase, spe: b.spe, maxEffPower, maxMoveName, hasStatusControl, hasPriority, threatScore };
}

function pickMove(atk, def, rng, smart = true) {
  const av = ensureMoves(atk).filter((m) => m.pp > 0);
  if (!av.length) return { ...MOVES_DB.struggle, pp: 1, maxPp: 1, isStruggle: true };
  if (!smart) return pick(av, rng);
  let best = av[0];
  let bestScore = -1;
  for (const mv of av) {
    const eff = mv.power > 0 ? getTypeEff(mv.type, def) : 0;
    const stab = SPECIES_BY_SLOT[atk.id].types.includes(mv.type) ? 1.5 : 1;
    const aStats = getMonStats(atk);
    const statWeight = mv.category === 'special' ? aStats.spa : aStats.atk;
    const sc =
      mv.category === 'status'
        ? def.status === 'none' && mv.statusEffect === 'sleep'
          ? 520
          : def.status === 'none' && mv.statusEffect === 'paralysis'
            ? 240
            : 10
        : mv.power * stab * eff * (mv.accuracy / 100) * (statWeight / 10);
    if (sc > bestScore) {
      bestScore = sc;
      best = mv;
    }
  }
  return best;
}

function canAct(m, rng) {
  if (m.status === 'sleep') {
    if (rng() < 0.35) {
      m.status = 'none';
      return true;
    }
    return false;
  }
  if (m.status === 'freeze') {
    if (rng() < 0.25) {
      m.status = 'none';
      return true;
    }
    return false;
  }
  return !(m.status === 'paralysis' && rng() < 0.25);
}

function execHit(atk, def, mv, rng) {
  if (mv.category === 'status') {
    if (mv.statusEffect && def.status === 'none' && rng() * 100 <= mv.accuracy) {
      def.status = mv.statusEffect;
    }
    return { dmg: 0, missed: false };
  }
  const r = calcDamage(atk, def, mv, { atkStages: createStages(), defStages: createStages(), rng });
  if (r.missed || r.eff === 0) return { dmg: 0, missed: r.missed };
  def.hp = Math.max(0, def.hp - r.dmg);
  if (mv.drainRatio > 0 && r.dmg > 0) atk.hp = Math.min(atk.maxHp, atk.hp + Math.max(1, Math.round(r.dmg * mv.drainRatio)));
  if (mv.recoilRatio > 0 && r.dmg > 0 && atk.hp > 0) atk.hp = Math.max(0, atk.hp - Math.max(1, Math.round(r.dmg * mv.recoilRatio)));
  if (def.hp > 0 && mv.statusEffect && def.status === 'none' && rng() < mv.statusChance) {
    def.status = mv.statusEffect;
  }
  return { dmg: r.dmg, missed: false };
}

function sim1v1({
  starterId,
  starterLv,
  enemyId,
  enemyLv,
  enemyRole = 'wild',
  enemyIvProfile = 'default15',
  applyIvStats = false,
  hpMode = 'main',
  potionsCap = 0,
  enemySmart = true,
  rng,
}) {
  const hero = buildMon(starterId, starterLv, { role: 'ally', ivProfile: 'default15', applyIvStats: false, hpMode: 'main', rng });
  const enemy = buildMon(enemyId, enemyLv, { role: enemyRole, ivProfile: enemyIvProfile, applyIvStats, hpMode, rng });
  const initHp = hero.maxHp;
  const potDef = BATTLE_ITEMS.potion;
  let turns = 0;
  let potions = 0;
  let enemyFirstT1 = false;
  let firstHitDmg = 0;
  const fleeT1 = isFleeBlocked(enemy) ? 0 : calcFleeRate(hero, enemy, 1);

  while (turns < 30 && hero.hp > 0 && enemy.hp > 0) {
    turns++;
    const hUsePot = potions < potionsCap && hero.hp / hero.maxHp < 0.42;
    const hMv = hUsePot ? null : pickMove(hero, enemy, rng, true);
    const eMv = pickMove(enemy, hero, rng, enemySmart);
    if (hMv && !hMv.isStruggle) hMv.pp--;
    if (eMv && !eMv.isStruggle) eMv.pp--;

    const hPrio = hUsePot ? 6 : hMv.priority || 0;
    const ePrio = eMv.priority || 0;
    const hSpe = getEffectiveSpeed(hero);
    const eSpe = getEffectiveSpeed(enemy);
    const heroFirst = hPrio !== ePrio ? hPrio > ePrio : hSpe !== eSpe ? hSpe > eSpe : rng() < 0.5;
    if (turns === 1) enemyFirstT1 = !heroFirst;

    const order = heroFirst ? ['hero', 'enemy'] : ['enemy', 'hero'];
    for (const side of order) {
      if (hero.hp <= 0 || enemy.hp <= 0) break;
      if (side === 'hero') {
        if (hUsePot) {
          applyItemToAlly(potDef, hero);
          potions++;
        } else if (canAct(hero, rng)) {
          execHit(hero, enemy, hMv, rng);
        }
      } else if (canAct(enemy, rng)) {
        const res = execHit(enemy, hero, eMv, rng);
        if (turns === 1) firstHitDmg = res.dmg;
      }
    }

    for (const m of [hero, enemy]) {
      if (m.hp > 0 && (m.status === 'burn' || m.status === 'poison')) {
        m.hp = Math.max(0, m.hp - Math.max(1, Math.round(m.maxHp / 16)));
      }
    }
  }

  const win = enemy.hp <= 0 && hero.hp > 0;
  const koIn2 = !win && turns <= 2;
  const hpLossPct = (1 - Math.max(0, hero.hp) / initHp) * 100;
  return { win, koIn2, turns, enemyFirstT1, firstHitDmg, hpLossPct, fleeT1, fleeBlocked: isFleeBlocked(enemy) };
}

function runScenario(label, enemyGen, opts, salt) {
  const rng = mkRng(SEED + salt * 1301);
  let wins = 0;
  let ko2 = 0;
  let eFirst = 0;
  let hpLoss = 0;
  let firstDmg = 0;
  let fleeSum = 0;
  let blocked = 0;
  const turns = [];
  for (let i = 0; i < TRIALS; i++) {
    const e = enemyGen(rng);
    const r = sim1v1({
      starterId: opts.starterId,
      starterLv: opts.starterLv,
      enemyId: e.id,
      enemyLv: e.lv,
      enemyRole: e.role || 'wild',
      enemyIvProfile: opts.enemyIvProfile || 'default15',
      applyIvStats: Boolean(opts.applyIvStats),
      hpMode: opts.hpMode || 'main',
      potionsCap: opts.potionsCap ?? 0,
      enemySmart: opts.enemySmart ?? true,
      rng,
    });
    if (r.win) wins++;
    if (r.koIn2) ko2++;
    if (r.enemyFirstT1) eFirst++;
    hpLoss += r.hpLossPct;
    firstDmg += r.firstHitDmg;
    fleeSum += r.fleeT1;
    if (r.fleeBlocked) blocked++;
    turns.push(r.turns);
  }
  const wr = wins / TRIALS;
  return {
    label,
    wr: +(wr * 100).toFixed(1),
    ci: +(ci95(wr, TRIALS) * 100).toFixed(1),
    ko2: +((ko2 / TRIALS) * 100).toFixed(1),
    eFirst: +((eFirst / TRIALS) * 100).toFixed(1),
    t50: qtl(turns, 0.5),
    t90: qtl(turns, 0.9),
    hpLoss: +(hpLoss / TRIALS).toFixed(1),
    dmg1: +(firstDmg / TRIALS).toFixed(1),
    flee1: +((fleeSum / TRIALS) * 100).toFixed(1),
    blockedPct: +((blocked / TRIALS) * 100).toFixed(1),
  };
}

// 1. 审计飞天螳螂 (34) 与早期高威胁物种的所有入口
console.log(`=== R38Balance / PE-041 新手区战斗模拟 | SEED=${SEED} | TRIALS=${TRIALS} ===\n`);

console.log('--- [1] 飞天螳螂(34)与早期遭遇路径审计 (patrol28.js 现网) ---');
const t1 = getTier(1);
for (const key of ['meadow', 'berry', 'river', 'wetland', 'gravel', 'highland', 'ruins', 'cape']) {
  const b = BIOME_TABLES[key];
  const rare = getRarePool(key, 1);
  const inPatrol = b.patrol.includes(34);
  const inGrass = b.grass.some((g) => g.id === 34);
  const inRare = rare.includes(34);
  const starterRange = getTierLevelRange(b, 1, true);
  if (inPatrol || inGrass || inRare || b.tier === 1) {
    console.log(
      `Biome=${key}(${b.name}, T${b.tier}, Lv${b.minLv}..${b.maxLv}, starterLv=${starterRange.minLv}..${starterRange.maxLv})` +
        ` | Scyther34: patrol=${inPatrol} grass=${inGrass} rare=${inRare}(rareRate=${(t1.rareRate * 100).toFixed(0)}%)`,
    );
    if (b.tier === 1) {
      const pThreat = b.patrol.map((id) => {
        const t = analyzeSpeciesThreat(id);
        return `${t.name}(${id}:BST${t.bst},Spe${t.spe},${t.maxMoveName},Th=${t.threatScore})`;
      });
      const rThreat = rare.map((id) => {
        const t = analyzeSpeciesThreat(id);
        return `${t.name}(${id}:BST${t.bst},Spe${t.spe},${t.maxMoveName},Th=${t.threatScore})`;
      });
      console.log(`  Patrol池: ${pThreat.join(' | ')}`);
      console.log(`  Rare池:   ${rThreat.join(' | ')}`);
    }
  }
}

console.log('\n--- [2] 初始三御家(Lv5..8) vs 同级飞天螳螂(34)：基线 vs 单改IV对照 ---');
console.log('对局 | 模式 | 胜率±CI | <=2回合倒下 | 敌先手 | T1伤 | T50/90 | 均损HP% | 首轮逃跑');
let salt = 1;
for (const sid of STARTERS) {
  const sName = SPECIES_BY_SLOT[sid].name;
  for (const lv of LEVELS) {
    const base = runScenario(
      `${sName}Lv${lv} vs 飞天螳螂Lv${lv}`,
      () => ({ id: 34, lv, role: 'patrol' }),
      { starterId: sid, starterLv: lv, enemyIvProfile: 'default15', applyIvStats: false, potionsCap: 0 },
      salt++,
    );
    const iv0v = runScenario(
      `${sName}Lv${lv} vs 飞天螳螂Lv${lv}`,
      () => ({ id: 34, lv, role: 'patrol' }),
      { starterId: sid, starterLv: lv, enemyIvProfile: 'low_0v_4_10', applyIvStats: true, hpMode: 'main_iv', potionsCap: 0 },
      salt++,
    );
    const ivAlpha1v = runScenario(
      `${sName}Lv${lv} vs 头目飞天螳螂Lv${lv}`,
      () => ({ id: 34, lv, role: 'alpha' }),
      { starterId: sid, starterLv: lv, enemyIvProfile: 'low_alpha_1v', applyIvStats: true, hpMode: 'main_iv', potionsCap: 0 },
      salt++,
    );
    console.log(
      `${sName}Lv${lv} | BASE(IV15) | ${base.wr}±${base.ci}% | ${base.ko2}% | ${base.eFirst}% | ${base.dmg1} | ${base.t50}/${base.t90} | ${base.hpLoss}% | ${base.flee1}%`,
    );
    console.log(
      `${sName}Lv${lv} | 仅IV(0V 4-10) | ${iv0v.wr}±${iv0v.ci}% | ${iv0v.ko2}% | ${iv0v.eFirst}% | ${iv0v.dmg1} | ${iv0v.t50}/${iv0v.t90} | ${iv0v.hpLoss}% | ${iv0v.flee1}%`,
    );
    if (lv === 6) {
      console.log(
        `${sName}Lv${lv} | 头目(1V禁逃) | ${ivAlpha1v.wr}±${ivAlpha1v.ci}% | ${ivAlpha1v.ko2}% | ${ivAlpha1v.eFirst}% | ${ivAlpha1v.dmg1} | ${ivAlpha1v.t50}/${ivAlpha1v.t90} | ${ivAlpha1v.hpLoss}% | 禁逃(${ivAlpha1v.blockedPct}%)`,
      );
    }
  }
}

// 3. 现网低危巡逻池(meadow / berry) 逐物种与整体对照：BASE vs 单改IV vs 威胁分级池 vs 组合方案
const LOW_STARTER_PATROL_REC = {
  meadow: [3, 5, 7, 10, 14, 2], // 波波/绿毛虫/独角虫/小拉达/走路草/妙蛙种子 (去除高威胁 巴大蝶6/大针蜂8/拉达11)
  berry: [3, 5, 7, 10, 14, 12, 39], // 波波/绿毛虫/独角虫/小拉达/走路草/皮卡丘/伊布 (去除 巴大蝶6/大针蜂8/拉达11)
};
const LOW_STARTER_RARE_REC = {
  meadow: [2, 12, 39], // 妙蛙种子/皮卡丘/伊布 (稀有且可战，无雷丘/飞天螳螂突袭)
  berry: [2, 12, 39, 17, 20], // 妙蛙种子/皮卡丘/伊布/可达鸭/卡蒂狗 (飞天螳螂34与雷丘13移出低危出生突袭，保留在可选头目/外围)
};

function makePoolGen(biomeKey, useRecPool, lvLo, lvHi) {
  const b = BIOME_TABLES[biomeKey];
  const pPool = useRecPool ? LOW_STARTER_PATROL_REC[biomeKey] : b.patrol;
  const rPool = useRecPool ? LOW_STARTER_RARE_REC[biomeKey] : getRarePool(biomeKey, 1);
  return (rng) => {
    const isRare = rng() < t1.rareRate;
    const id = isRare ? pick(rPool, rng) : pick(pPool, rng);
    const lv = lvLo + Math.floor(rng() * (lvHi - lvLo + 1));
    return { id, lv, role: 'patrol' };
  };
}

console.log('\n--- [3] 低危出生巡逻整池对照（Lv5~7 出生区，御三家Lv6单挑，无伤药 vs 1伤药） ---');
console.log('区域+御三家 | 方案 | 胜率±CI | <=2回合倒下 | 敌先手 | T1伤 | 均损HP% | 首轮逃跑');
for (const biomeKey of ['meadow', 'berry']) {
  for (const sid of STARTERS) {
    const tag = `${biomeKey}/${SPECIES_BY_SLOT[sid].name}Lv6`;
    const configs = [
      ['A_BASE(现网池+IV15)', false, 'default15', false],
      ['B_单改IV(现网池+0V 4-10)', false, 'low_0v_4_10', true],
      ['C_仅限威胁池(新池+IV15)', true, 'default15', false],
      ['D_组合(新池+0V 4-10)', true, 'low_0v_4_10', true],
    ];
    for (const [name, useRec, ivProf, applyIv] of configs) {
      const r = runScenario(
        `${tag} ${name}`,
        makePoolGen(biomeKey, useRec, 5, 7),
        { starterId: sid, starterLv: 6, enemyIvProfile: ivProf, applyIvStats: applyIv, hpMode: 'main_iv', potionsCap: 0 },
        salt++,
      );
      console.log(`${tag} | ${name} | ${r.wr}±${r.ci}% | ${r.ko2}% | ${r.eFirst}% | ${r.dmg1} | ${r.hpLoss}% | ${r.flee1}%`);
    }
  }
}

console.log('\n--- [4] 现网 T1 巡逻池单怪威胁排查（御三家Lv6均分，0伤药，BASE vs 0V 4-10） ---');
const t1Unique = [...new Set([...BIOME_TABLES.meadow.patrol, ...BIOME_TABLES.berry.patrol, ...getRarePool('meadow', 1), ...getRarePool('berry', 1)])];
console.log('ID | 物种 | BST | 速度 | 最高本系招 | 威胁分 | BASE均胜率 | BASE<=2T倒 | 0V均胜率 | 0V<=2T倒 | 均首轮逃跑');
for (const eid of t1Unique) {
  const th = analyzeSpeciesThreat(eid, 6);
  let bWr = 0, bKo2 = 0, ivWr = 0, ivKo2 = 0, fl = 0;
  for (const sid of STARTERS) {
    const rb = runScenario('', () => ({ id: eid, lv: 6, role: 'patrol' }), { starterId: sid, starterLv: 6, enemyIvProfile: 'default15', applyIvStats: false }, salt++);
    const ri = runScenario('', () => ({ id: eid, lv: 6, role: 'patrol' }), { starterId: sid, starterLv: 6, enemyIvProfile: 'low_0v_4_10', applyIvStats: true, hpMode: 'main_iv' }, salt++);
    bWr += rb.wr; bKo2 += rb.ko2; ivWr += ri.wr; ivKo2 += ri.ko2; fl += rb.flee1;
  }
  console.log(
    `${String(eid).padStart(2)} | ${th.name} | ${th.bst} | ${th.spe} | ${th.maxMoveName} | ${th.threatScore} | ${(bWr / 3).toFixed(1)}% | ${(bKo2 / 3).toFixed(1)}% | ${(ivWr / 3).toFixed(1)}% | ${(ivKo2 / 3).toFixed(1)}% | ${(fl / 3).toFixed(1)}%`,
  );
}
