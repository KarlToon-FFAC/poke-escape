// Pure battle core logic and multi-layer menu state machine (no DOM required).
// Directly mutates passed team/bag/enemy references only when actions are committed.
import {
  BATTLE_ITEMS,
  EFF_CHART,
  ITEM_GROUPS,
  MOVES_DB,
  NO_FLEE_ROLES,
  SPECIES_BY_DEX,
  SPECIES_BY_SLOT,
  SPECIES_COUNT,
  STATUS_INFO,
  TYPE_INFO,
  getBattleItemDef,
} from './battleData.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function resolveSlot(id) {
  const n = typeof id === 'string' && id.trim() !== '' ? Number(id) : id;
  const f = Number.isFinite(n) ? Math.floor(n) : 0;
  return ((f % SPECIES_COUNT) + SPECIES_COUNT) % SPECIES_COUNT;
}

export function getSpecByMon(mon) {
  if (mon && Number.isInteger(mon.dexId) && Object.prototype.hasOwnProperty.call(SPECIES_BY_DEX, mon.dexId)) {
    return SPECIES_BY_DEX[mon.dexId];
  }
  return SPECIES_BY_SLOT[resolveSlot(mon?.id)];
}

export function normalizeType(t) {
  if (typeof t !== 'string') return 'normal';
  const k = t.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(TYPE_INFO, k) ? k : 'normal';
}

export function getMonTypes(mon) {
  if (Array.isArray(mon?.types) && mon.types.length > 0) {
    return mon.types.map(normalizeType);
  }
  return [...getSpecByMon(mon).types];
}

export function getTypeEff(moveType, targetTypesOrMon) {
  const mType = normalizeType(moveType);
  const row = EFF_CHART[mType] || {};
  const types = Array.isArray(targetTypesOrMon) ? targetTypesOrMon.map(normalizeType) : getMonTypes(targetTypesOrMon);
  let mult = 1;
  for (const t of types) {
    if (Object.prototype.hasOwnProperty.call(row, t)) mult *= row[t];
  }
  return mult;
}

export function effBadge(eff) {
  if (eff === 0) return { text: '×0 无效', cls: 'immune' };
  if (eff >= 4) return { text: '×4 极克', cls: 'super' };
  if (eff >= 2) return { text: '×2 克制', cls: 'super' };
  if (eff > 0 && eff <= 0.25) return { text: '×0.25 极微', cls: 'weak' };
  if (eff > 0 && eff < 1) return { text: '×0.5 微弱', cls: 'weak' };
  return null;
}

export function normalizeMoveEntry(raw) {
  if (typeof raw === 'string') {
    const def = MOVES_DB[raw] || MOVES_DB.tackle;
    return { ...def, pp: def.maxPp, maxPp: def.maxPp };
  }
  if (raw && typeof raw === 'object') {
    const base = (raw.id && MOVES_DB[raw.id]) || (raw.moveId && MOVES_DB[raw.moveId]) || null;
    const maxPp = Math.max(1, Math.round(Number(raw.maxPp ?? raw.pp ?? base?.maxPp ?? 20) || 20));
    const ppRaw = Number(raw.pp ?? maxPp);
    const pp = clamp(Number.isFinite(ppRaw) ? Math.floor(ppRaw) : maxPp, 0, maxPp);
    return {
      id: raw.id || raw.moveId || base?.id || 'custom_move',
      name: raw.name || raw.cnName || base?.name || '撞击',
      type: normalizeType(raw.type || base?.type || 'normal'),
      category: raw.category || base?.category || 'physical',
      power: Math.max(0, Math.round(Number(raw.power ?? base?.power ?? 40) || 0)),
      accuracy: clamp(Math.round(Number(raw.accuracy ?? base?.accuracy ?? 100) || 100), 1, 100),
      pp,
      maxPp,
      priority: Number.isFinite(Number(raw.priority)) ? Number(raw.priority) : (base?.priority || 0),
      isAoe: Boolean(raw.isAoe ?? base?.isAoe),
      friendlyFire: Boolean(raw.friendlyFire ?? base?.friendlyFire),
      hitsPhysicalDef: Boolean(raw.hitsPhysicalDef ?? base?.hitsPhysicalDef),
      statusEffect: raw.statusEffect ?? base?.statusEffect ?? null,
      statusChance: Number.isFinite(Number(raw.statusChance)) ? Number(raw.statusChance) : (base?.statusChance || 0),
      highCrit: Boolean(raw.highCrit ?? base?.highCrit),
      falseSwipe: Boolean(raw.falseSwipe ?? base?.falseSwipe),
      drainRatio: Number(raw.drainRatio ?? base?.drainRatio ?? 0) || 0,
      recoilRatio: Number(raw.recoilRatio ?? base?.recoilRatio ?? 0) || 0,
      desc: raw.desc || base?.desc || '',
    };
  }
  return { ...MOVES_DB.tackle, pp: MOVES_DB.tackle.maxPp, maxPp: MOVES_DB.tackle.maxPp };
}

export function ensureMoves(mon) {
  if (!mon || typeof mon !== 'object') return [{ ...MOVES_DB.tackle, pp: MOVES_DB.tackle.maxPp, maxPp: MOVES_DB.tackle.maxPp }];
  if (!Array.isArray(mon.moves) || mon.moves.length === 0) {
    const spec = getSpecByMon(mon);
    const list = (spec.learnset && spec.learnset.length ? spec.learnset : ['tackle']).slice(0, 4);
    mon.moves = list.map((id) => {
      const def = MOVES_DB[id] || MOVES_DB.tackle;
      return { ...def, pp: def.maxPp, maxPp: def.maxPp };
    });
  } else {
    for (let i = 0; i < mon.moves.length; i++) {
      const cur = mon.moves[i];
      if (!cur || typeof cur !== 'object' || cur.maxPp == null || !cur.type || !cur.name) {
        mon.moves[i] = normalizeMoveEntry(cur);
      } else {
        cur.maxPp = Math.max(1, Math.round(Number(cur.maxPp) || 1));
        cur.pp = clamp(Math.floor(Number(cur.pp ?? cur.maxPp)), 0, cur.maxPp);
        cur.type = normalizeType(cur.type);
        cur.category = cur.category || 'physical';
        cur.accuracy = clamp(Math.round(Number(cur.accuracy ?? 100) || 100), 1, 100);
        cur.power = Math.max(0, Math.round(Number(cur.power ?? 0) || 0));
      }
    }
    if (mon.moves.length > 4) mon.moves = mon.moves.slice(0, 4);
  }
  return mon.moves;
}

export function ensureMonFields(mon) {
  const spec = getSpecByMon(mon);
  const level = Math.max(1, Math.round(Number(mon?.level) || 5));
  const fallbackMaxHp = Math.max(1, Math.round(((2 * spec.baseStats.hp + 15) * level) / 100 + level + 10));
  const maxHp = Math.max(1, Math.round(Number(mon?.maxHp) || fallbackMaxHp));
  const hpRaw = mon?.hp == null ? maxHp : Number(mon.hp);
  const hp = clamp(Number.isFinite(hpRaw) ? Math.round(hpRaw) : maxHp, 0, maxHp);
  if (mon && typeof mon === 'object') {
    mon.maxHp = maxHp;
    mon.hp = hp;
    if (!mon.name) mon.name = spec.name;
    if (!mon.level) mon.level = level;
    if (!mon.status || !Object.prototype.hasOwnProperty.call(STATUS_INFO, mon.status)) {
      mon.status = 'none';
    }
    ensureMoves(mon);
  }
  return mon;
}

export function getMonStats(mon) {
  const spec = getSpecByMon(mon);
  const lv = Math.max(1, Math.round(Number(mon?.level) || 5));
  const calc = (base) => Math.max(5, Math.floor(((2 * base + 15) * lv) / 100 + 5));
  const src = mon?.stats && typeof mon.stats === 'object' ? mon.stats : {};
  return {
    hp: Math.max(1, Math.round(Number(mon?.maxHp) || 30)),
    atk: Math.max(1, Math.round(Number(src.atk) || calc(spec.baseStats.atk))),
    def: Math.max(1, Math.round(Number(src.def) || calc(spec.baseStats.def))),
    spa: Math.max(1, Math.round(Number(src.spa) || calc(spec.baseStats.spa))),
    spd: Math.max(1, Math.round(Number(src.spd) || calc(spec.baseStats.spd))),
    spe: Math.max(1, Math.round(Number(src.spe) || calc(spec.baseStats.spe))),
  };
}

export function stageMult(stage) {
  const s = clamp(Math.round(Number(stage) || 0), -6, 6);
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

export function getEffectiveSpeed(mon, stages) {
  let spe = getMonStats(mon).spe * stageMult(stages?.spe || 0);
  if (mon?.status === 'paralysis') spe *= 0.5;
  return spe;
}

export function hasAnyPp(mon) {
  return ensureMoves(mon).some((m) => m.pp > 0);
}

export function getStruggleMove() {
  return { ...MOVES_DB.struggle, pp: 1, maxPp: 1, isStruggle: true };
}

export function hpColor(ratio) {
  if (ratio > 0.5) return '#42b855';
  if (ratio > 0.22) return '#f6c53b';
  return '#ef4c43';
}

export function calcDamage(attacker, defender, move, { atkStages, defStages, rng = Math.random } = {}) {
  if (!move || move.category === 'status' || move.power <= 0) {
    const eff = move ? getTypeEff(move.type, defender) : 1;
    return { dmg: 0, eff, crit: false, missed: false };
  }
  const accBoost = stageMult(atkStages?.acc || 0);
  const hitChance = clamp(move.accuracy * accBoost, 1, 100);
  if (rng() * 100 > hitChance) {
    return { dmg: 0, eff: getTypeEff(move.type, defender), crit: false, missed: true };
  }
  const eff = move.isStruggle ? 1 : getTypeEff(move.type, defender);
  if (eff === 0) {
    return { dmg: 0, eff: 0, crit: false, missed: false };
  }
  const lv = Math.max(1, Number(attacker?.level) || 5);
  const aStats = getMonStats(attacker);
  const dStats = getMonStats(defender);
  const isSpec = move.category === 'special';
  const usePhysDef = !isSpec || move.hitsPhysicalDef;
  const atkRaw = (isSpec ? aStats.spa : aStats.atk) * stageMult(isSpec ? atkStages?.spa : atkStages?.atk);
  const defRaw = (usePhysDef ? dStats.def : dStats.spd) * stageMult(usePhysDef ? defStages?.def : defStages?.spd);
  const critChance = move.highCrit ? 0.2 : 0.0625;
  const crit = rng() < critChance;
  const stab = !move.isStruggle && getMonTypes(attacker).includes(normalizeType(move.type)) ? 1.5 : 1;
  const burnMod = !isSpec && attacker?.status === 'burn' ? 0.5 : 1;
  const rand = 0.85 + rng() * 0.15;
  const base = (((2 * lv) / 5 + 2) * move.power * (atkRaw / Math.max(1, defRaw))) / 28 + 2;
  let dmg = Math.max(1, Math.round(base * stab * eff * burnMod * (crit ? 1.5 : 1) * rand));
  if (move.falseSwipe && defender && defender.hp > 0) {
    dmg = Math.min(dmg, Math.max(0, defender.hp - 1));
  }
  return { dmg, eff, crit, missed: false };
}

export function calcCatchRate(itemDef, enemy, hero, turnCount = 1) {
  if (itemDef?.guaranteed) return 1;
  const spec = getSpecByMon(enemy);
  const maxHp = Math.max(1, Number(enemy?.maxHp) || 1);
  const curHp = clamp(Number(enemy?.hp) || 1, 1, maxHp);
  const hpFactor = (3 * maxHp - 2 * curHp) / (3 * maxHp);
  let ballMult = Number(itemDef?.ballMult) || 1.0;
  if (itemDef?.isTimer) {
    ballMult = Math.min(3.0, 1.0 + Math.max(0, turnCount - 1) * 0.35);
  }
  const st = enemy?.status;
  const statusMult = st === 'sleep' || st === 'freeze' ? 2.0 : st && st !== 'none' ? 1.5 : 1.0;
  const catchNorm = clamp((spec.catchRate || 90) / 255, 0.08, 1);
  const lvDiff = ((Number(hero?.level) || 5) - (Number(enemy?.level) || 5)) * 0.02;
  return clamp(0.14 + (0.28 + 0.52 * catchNorm) * hpFactor * ballMult * statusMult * 0.72 + lvDiff, 0.08, 0.96);
}

export function getEscapeMode(enemy) {
  if (!enemy || typeof enemy !== 'object') return 'wild';
  const modeStr = typeof enemy.escapeMode === 'string' ? enemy.escapeMode.trim().toLowerCase() : '';
  if (enemy.lockBattle === true || modeStr === 'locked') return 'locked';
  if (modeStr === 'smoke_only') return 'smoke_only';
  if (isFleeBlocked(enemy)) return 'no_flee';
  return 'wild';
}

export function isBattleLocked(enemy) {
  return getEscapeMode(enemy) === 'locked';
}

export function isCaptureBlocked(enemy) {
  if (!enemy || typeof enemy !== 'object') return false;
  const mode = getEscapeMode(enemy);
  if (mode === 'locked' || mode === 'smoke_only') return true;
  return Boolean(enemy.noCapture || enemy.cantCapture || enemy.canCapture === false);
}

export function getCaptureBlockReason(enemy) {
  if (!isCaptureBlocked(enemy)) return null;
  const mode = getEscapeMode(enemy);
  if (mode === 'locked') return '主动挑战锁定，不可捕获！';
  if (mode === 'smoke_only') return '训练家战不可捕获对方宝可梦！';
  return '当前目标不可捕获！';
}

export function isSmokeEscapeItem(itemDef, itemKey = null) {
  if (!itemDef?.forceFlee) return false;
  const id = typeof itemDef.id === 'string' ? itemDef.id.trim().toLowerCase() : '';
  const key = typeof itemKey === 'string' ? itemKey.trim().toLowerCase() : '';
  return id === 'smoke' || id === 'smoke_bomb' || key === 'smoke' || key === 'smoke_bomb';
}

export function isEscapeItemAllowed(itemDef, enemy, itemKey = null) {
  if (!itemDef?.forceFlee) return true;
  const list = Array.isArray(enemy) ? enemy.filter(Boolean) : (enemy ? [enemy] : []);
  const isSmoke = isSmokeEscapeItem(itemDef, itemKey);
  for (const e of list) {
    const mode = getEscapeMode(e);
    if (mode === 'locked') return false;
    if (isSmoke && e.noSmoke) return false;
    if (!isSmoke && e.noEject) return false;
    if (mode === 'smoke_only' && !isSmoke) return false;
  }
  return true;
}

export function getEscapeItemBlockReason(itemDef, enemy, itemKey = null) {
  if (!itemDef?.forceFlee) return null;
  const list = Array.isArray(enemy) ? enemy.filter(Boolean) : (enemy ? [enemy] : []);
  const isSmoke = isSmokeEscapeItem(itemDef, itemKey);
  for (const e of list) {
    const mode = getEscapeMode(e);
    if (mode === 'locked') return '主动挑战锁定，禁止任何道具脱战！';
    if (isSmoke && e.noSmoke) return '当前战斗禁止使用烟雾弹脱战！';
    if (!isSmoke && e.noEject) return '当前战斗禁止使用该脱战道具！';
    if (mode === 'smoke_only' && !isSmoke) return '训练家战仅可用战术烟雾弹脱战！';
  }
  return null;
}

export function getEnemyRole(enemy) {
  if (!enemy || typeof enemy !== 'object') return 'wild';
  const roleStr = typeof enemy.role === 'string' ? enemy.role.trim().toLowerCase() : '';
  if (roleStr && NO_FLEE_ROLES.has(roleStr)) return roleStr;
  if (enemy.isAlpha) return 'alpha';
  if (enemy.boss || enemy.isBoss) return 'boss';
  if (enemy.elite || enemy.isElite) return 'elite';
  if (enemy.rocket || enemy.isRocket) return 'rocket';
  if (enemy.trainer || enemy.isTrainer) return 'trainer';
  return roleStr || 'wild';
}

export function isFleeBlocked(enemy) {
  if (!enemy || typeof enemy !== 'object') return false;
  const modeStr = typeof enemy.escapeMode === 'string' ? enemy.escapeMode.trim().toLowerCase() : '';
  if (enemy.lockBattle === true || modeStr === 'locked' || modeStr === 'smoke_only') return true;
  if (enemy.noFlee || enemy.cantFlee || enemy.canFlee === false) return true;
  if (enemy.isAlpha || enemy.boss || enemy.isBoss || enemy.elite || enemy.isElite || enemy.trainer || enemy.isTrainer || enemy.rocket || enemy.isRocket) {
    return true;
  }
  const roleStr = typeof enemy.role === 'string' ? enemy.role.trim().toLowerCase() : '';
  return Boolean(roleStr && NO_FLEE_ROLES.has(roleStr));
}

export function getFleeBlockReason(enemy) {
  if (!isFleeBlocked(enemy)) return null;
  const mode = getEscapeMode(enemy);
  if (mode === 'locked') return '主动挑战锁定，禁止逃跑、投降、捕获或任何道具脱战！';
  if (mode === 'smoke_only') return '训练家战不可常规逃跑，请使用背包内的战术烟雾弹脱战！';
  const role = getEnemyRole(enemy);
  const labelMap = {
    alpha: '头目(Alpha)战',
    boss: '头目战',
    legendary: '传说头目战',
    elite: '精英战',
    rocket: '火箭队战',
    trainer: '训练家战',
  };
  const label = labelMap[role] || '当前战斗';
  return `${label}不可常规逃跑，请使用烟雾弹或逃脱按键！`;
}

export function calcFleeRate(hero, enemy, attempts = 1) {
  if (isFleeBlocked(enemy)) return 0;
  const hSpe = getEffectiveSpeed(hero);
  const eSpe = Math.max(1, getEffectiveSpeed(enemy));
  const hLv = Math.max(1, Number(hero?.level) || 5);
  const eLv = Math.max(1, Number(enemy?.level) || 5);
  const base = 0.62 + ((hSpe - eSpe) / (hSpe + eSpe)) * 0.28 + (hLv - eLv) * 0.04 + (attempts - 1) * 0.16;
  return clamp(base, 0.4, 0.96);
}

export function resolveMoveTargetMode(move, aliveEnemies, aliveAlliesOnField = []) {
  const enemies = Array.isArray(aliveEnemies) ? aliveEnemies : [];
  const allies = Array.isArray(aliveAlliesOnField) ? aliveAlliesOnField : [];
  if (enemies.length === 0) {
    return { needsSelect: false, mode: 'none', targets: [], friendlyFire: false };
  }
  const hasFriendlyFire = Boolean(move?.isAoe && move?.friendlyFire && allies.length > 0);
  if (move?.isAoe) {
    if (enemies.length >= 2 || hasFriendlyFire) {
      return {
        needsSelect: true,
        mode: 'aoe',
        targets: enemies,
        friendlyFire: hasFriendlyFire,
        alliesHit: hasFriendlyFire ? allies : [],
      };
    }
    // Single enemy and no allies on field -> skip redundant confirmation
    return { needsSelect: false, mode: 'aoe-single', targets: [enemies[0]], friendlyFire: false, alliesHit: [] };
  }
  if (enemies.length === 1) {
    // Single-target & single enemy -> omit redundant confirmation
    return { needsSelect: false, mode: 'single-auto', targets: [enemies[0]], friendlyFire: false };
  }
  return { needsSelect: true, mode: 'single', targets: enemies, friendlyFire: false };
}

export function getAvailableBagGroups(bag, { legacyBallFallback = false } = {}) {
  const source = bag && typeof bag === 'object' ? bag : null;
  const groups = ITEM_GROUPS.map((g) => ({ ...g, items: [] }));
  const byId = Object.fromEntries(groups.map((g) => [g.id, g]));

  if (!source) {
    if (legacyBallFallback) {
      byId.capture.items.push({
        ...BATTLE_ITEMS.ball,
        key: 'ball',
        qty: Infinity,
        virtual: true,
      });
    }
    return groups;
  }

  const seen = new Set();
  for (const [key, rawQty] of Object.entries(source)) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    const def = getBattleItemDef(key);
    if (!def) continue; // non-battle loot/materials/keys stay hidden from battle commands
    seen.add(key);
    byId[def.group]?.items.push({ ...def, key, qty, virtual: false });
  }
  return groups;
}

export function canUseItemOnTarget(itemDef, target, { isEnemy = false, isActive = false, bag = null, itemKey = null, moveIdx = null, teamWiped = false, enemy = null } = {}) {
  if (!itemDef) return { ok: false, reason: '无效道具' };
  if (itemDef.usableInBattle === false) return { ok: false, reason: '不可在战斗中使用' };
  if (teamWiped) return { ok: false, reason: '全队已失去战斗能力' };
  if (bag && itemKey != null && !itemDef.virtual) {
    const qty = Math.floor(Number(bag[itemKey]) || 0);
    if (qty <= 0) return { ok: false, reason: '库存不足' };
  }
  if (itemDef.group === 'capture') {
    if (!isEnemy) return { ok: false, reason: '只能对野生宝可梦使用' };
    if (!target || target.hp <= 0) return { ok: false, reason: '目标已失去战斗能力' };
    if (isCaptureBlocked(target)) return { ok: false, reason: getCaptureBlockReason(target) || '不可捕获' };
    return { ok: true };
  }
  if (itemDef.forceFlee) {
    const refEnemy = enemy ?? (isEnemy ? target : null);
    if (refEnemy && !isEscapeItemAllowed(itemDef, refEnemy, itemKey)) {
      return { ok: false, reason: getEscapeItemBlockReason(itemDef, refEnemy, itemKey) || '当前战斗禁止使用脱战道具' };
    }
    return { ok: true };
  }
  if (itemDef.buff) {
    if (!target || target.hp <= 0) return { ok: false, reason: '目标已濒死' };
    return { ok: true };
  }
  if (!target) return { ok: false, reason: '无有效目标' };
  if (itemDef.reviveRatio) {
    if (target.hp > 0) return { ok: false, reason: '未处于濒死状态' };
    return { ok: true };
  }
  if (target.hp <= 0) return { ok: false, reason: '已濒死，需活力碎片' };
  if (itemDef.ppHeal) {
    const moves = ensureMoves(target);
    if (moveIdx != null) {
      const mv = moves[moveIdx];
      if (!mv) return { ok: false, reason: '招式无效' };
      return mv.pp < mv.maxPp ? { ok: true } : { ok: false, reason: 'PP已满' };
    }
    return moves.some((m) => m.pp < m.maxPp) ? { ok: true } : { ok: false, reason: '所有招式PP已满' };
  }
  if (itemDef.ppHealAll) {
    return ensureMoves(target).some((m) => m.pp < m.maxPp) ? { ok: true } : { ok: false, reason: '所有招式PP已满' };
  }
  const needsHeal = Boolean(itemDef.heal && target.hp < target.maxHp);
  const hasCurableStatus = Boolean(
    itemDef.cures && target.status && target.status !== 'none' &&
    (itemDef.cures === 'all' || itemDef.cures === target.status),
  );
  if (itemDef.heal && itemDef.cures) {
    return needsHeal || hasCurableStatus ? { ok: true } : { ok: false, reason: '体力与状态均正常' };
  }
  if (itemDef.heal) {
    return needsHeal ? { ok: true } : { ok: false, reason: 'HP已满' };
  }
  if (itemDef.cures) {
    return hasCurableStatus ? { ok: true } : { ok: false, reason: target.status && target.status !== 'none' ? '不匹配当前状态' : '没有异常状态' };
  }
  if (isActive) return { ok: true };
  return { ok: false, reason: '当前无法使用' };
}

export function consumeBagItem(bag, key, isVirtual = false) {
  if (isVirtual) return true;
  if (!bag || typeof bag !== 'object' || typeof key !== 'string') return false;
  const cur = Math.floor(Number(bag[key]) || 0);
  if (cur <= 0) return false;
  bag[key] = cur - 1;
  return true;
}

export function applyItemToAlly(itemDef, target, { moveIdx = null, stages = null } = {}) {
  const notes = [];
  if (itemDef.reviveRatio) {
    const restored = Math.max(1, Math.round(target.maxHp * itemDef.reviveRatio));
    target.hp = clamp(restored, 1, target.maxHp);
    target.status = 'none';
    notes.push(`苏醒并回复至 ${target.hp}/${target.maxHp} HP`);
  } else {
    if (itemDef.heal && target.hp < target.maxHp) {
      const prev = target.hp;
      target.hp = clamp(target.hp + itemDef.heal, 0, target.maxHp);
      notes.push(`回复 ${target.hp - prev} HP`);
    }
    if (itemDef.cures && target.status && target.status !== 'none' && (itemDef.cures === 'all' || itemDef.cures === target.status)) {
      const label = STATUS_INFO[target.status]?.label || target.status;
      target.status = 'none';
      notes.push(`解除${label}`);
    }
  }
  if (itemDef.ppHeal && moveIdx != null) {
    const mv = ensureMoves(target)[moveIdx];
    if (mv) {
      const prev = mv.pp;
      mv.pp = clamp(mv.pp + itemDef.ppHeal, 0, mv.maxPp);
      notes.push(`「${mv.name}」PP +${mv.pp - prev}`);
    }
  }
  if (itemDef.ppHealAll) {
    let total = 0;
    for (const mv of ensureMoves(target)) {
      const prev = mv.pp;
      mv.pp = clamp(mv.pp + itemDef.ppHealAll, 0, mv.maxPp);
      total += mv.pp - prev;
    }
    if (total > 0) notes.push(`全招式共回复 ${total} PP`);
  }
  if (itemDef.buff && stages) {
    const { stat, delta } = itemDef.buff;
    const prev = stages[stat] || 0;
    stages[stat] = clamp(prev + delta, -6, 6);
    const lbl = { atk: '物攻', def: '物防', spa: '特攻', spd: '特防', spe: '速度', acc: '命中' }[stat] || stat;
    notes.push(stages[stat] > prev ? `${lbl}提升` : `${lbl}已达上限`);
  }
  return notes.length ? `${target.name}${notes.join('，')}！` : `${target.name}使用了${itemDef.name}。`;
}

export function getTurnOrder(actorA, moveA, stagesA, actorB, moveB, stagesB, rng = Math.random) {
  const prioA = Number(moveA?.priority) || 0;
  const prioB = Number(moveB?.priority) || 0;
  if (prioA !== prioB) return prioA > prioB ? 'A' : 'B';
  const speA = getEffectiveSpeed(actorA, stagesA);
  const speB = getEffectiveSpeed(actorB, stagesB);
  if (Math.abs(speA - speB) > 0.001) return speA > speB ? 'A' : 'B';
  return rng() < 0.5 ? 'A' : 'B';
}

export function createStages() {
  return { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 };
}

export function createBattleState({ hero, enemy, enemies, team, bag, night = false } = {}) {
  const hasRealBag = bag != null && typeof bag === 'object';
  let teamRef = null;
  let activeIdx = 0;

  if (Array.isArray(team) && team.length > 0) {
    teamRef = team;
    for (const m of teamRef) ensureMonFields(m);
    let found = hero ? teamRef.indexOf(hero) : -1;
    if (found < 0 && hero) {
      found = teamRef.findIndex((m) => m.id === hero.id && m.level === hero.level && m.name === hero.name);
    }
    if (found < 0) found = teamRef.findIndex((m) => m.hp > 0);
    activeIdx = found >= 0 ? found : 0;
    if (teamRef[activeIdx].hp <= 0) {
      const firstAlive = teamRef.findIndex((m) => m.hp > 0);
      if (firstAlive >= 0) activeIdx = firstAlive;
    }
  } else {
    const hObj = hero && typeof hero === 'object' ? hero : { id: 0, level: 5 };
    ensureMonFields(hObj);
    teamRef = [hObj];
    activeIdx = 0;
  }

  const enemyList = Array.isArray(enemies) && enemies.length > 0
    ? enemies
    : [enemy && typeof enemy === 'object' ? enemy : { id: 1, level: 4 }];
  for (const e of enemyList) ensureMonFields(e);

  const state = {
    team: teamRef,
    activeIdx,
    heroArg: hero && hero !== teamRef[activeIdx] ? hero : null,
    enemies: enemyList,
    primaryEnemyIdx: 0,
    bag: hasRealBag ? bag : null,
    legacyBallFallback: !hasRealBag,
    night: Boolean(night),
    turn: 1,
    fleeAttempts: 0,
    heroStages: createStages(),
    enemyStages: enemyList.map(() => createStages()),
    menuStack: [{ layer: 'root' }],
    moveDetailIdx: null,
    forcedSwitch: false,
    result: null,
    ended: false,
  };

  state.active = () => state.team[state.activeIdx];
  state.aliveEnemies = () => state.enemies
    .map((mon, idx) => ({ mon, idx }))
    .filter((entry) => entry.mon.hp > 0);
  state.aliveBench = () => state.team
    .map((mon, idx) => ({ mon, idx }))
    .filter((entry) => entry.idx !== state.activeIdx && entry.mon.hp > 0);
  state.primaryEnemy = () => {
    const alive = state.aliveEnemies();
    if (alive.length > 0) {
      const cur = alive.find((e) => e.idx === state.primaryEnemyIdx);
      if (cur) return cur;
      state.primaryEnemyIdx = alive[0].idx;
      return alive[0];
    }
    return { mon: state.enemies[0], idx: 0 };
  };
  state.syncHeroArg = () => {
    if (state.heroArg && state.active()) {
      const a = state.active();
      state.heroArg.hp = a.hp;
      state.heroArg.maxHp = a.maxHp;
      state.heroArg.status = a.status;
    }
  };
  state.topMenu = () => state.menuStack[state.menuStack.length - 1] || { layer: 'root' };
  state.pushMenu = (entry) => {
    state.menuStack.push(entry);
    return entry;
  };
  state.popMenu = () => {
    if (state.forcedSwitch && state.topMenu().layer === 'force-switch') return false;
    if (state.menuStack.length <= 1) return false;
    state.menuStack.pop();
    return true;
  };
  state.resetMenu = (layer = 'root') => {
    state.menuStack = [{ layer }];
    state.moveDetailIdx = null;
  };
  state.switchTo = (idx, { forced = false } = {}) => {
    if (!Number.isInteger(idx) || idx < 0 || idx >= state.team.length) return { ok: false, reason: '队伍编号无效' };
    if (idx === state.activeIdx) return { ok: false, reason: '已在场上' };
    if (state.team[idx].hp <= 0) return { ok: false, reason: '已失去战斗能力' };
    state.activeIdx = idx;
    state.heroStages = createStages();
    state.forcedSwitch = false;
    state.moveDetailIdx = null;
    state.syncHeroArg();
    state.resetMenu('root');
    return { ok: true, mon: state.team[idx], forced };
  };
  state.isTeamWiped = () => state.team.every((m) => m.hp <= 0);
  state.escapeEnemies = () => {
    const alive = state.aliveEnemies();
    return alive.length > 0 ? alive.map((entry) => entry.mon) : state.enemies;
  };
  state.escapeMode = () => {
    const list = state.escapeEnemies();
    if (list.some((e) => getEscapeMode(e) === 'locked')) return 'locked';
    if (list.some((e) => getEscapeMode(e) === 'smoke_only')) return 'smoke_only';
    if (list.some((e) => isFleeBlocked(e))) return 'no_flee';
    return 'wild';
  };
  state.isLockedBattle = () => state.escapeMode() === 'locked';
  state.isSurrenderBlocked = () => {
    const mode = state.escapeMode();
    return mode === 'locked' || mode === 'smoke_only';
  };
  state.isCaptureBlocked = () => state.escapeEnemies().some((e) => isCaptureBlocked(e));
  state.captureBlockReason = () => {
    const hit = state.escapeEnemies().find((e) => isCaptureBlocked(e));
    return hit ? getCaptureBlockReason(hit) : null;
  };
  state.isFleeBlocked = () => {
    const alive = state.aliveEnemies();
    if (alive.length > 0) return alive.some((entry) => isFleeBlocked(entry.mon));
    return state.enemies.some((e) => isFleeBlocked(e));
  };
  state.fleeBlockReason = () => {
    const list = state.escapeEnemies();
    const locked = list.find((e) => getEscapeMode(e) === 'locked');
    if (locked) return getFleeBlockReason(locked);
    const smokeOnly = list.find((e) => getEscapeMode(e) === 'smoke_only');
    if (smokeOnly) return getFleeBlockReason(smokeOnly);
    const hit = list.find((e) => isFleeBlocked(e));
    return hit ? getFleeBlockReason(hit) : null;
  };
  state.getEscapeItems = () => {
    const list = state.escapeEnemies();
    const groups = getAvailableBagGroups(state.bag, { legacyBallFallback: false });
    const tactical = groups.find((g) => g.id === 'tactical');
    return tactical
      ? tactical.items.filter((it) => it.forceFlee && it.usableInBattle !== false && it.qty > 0 && isEscapeItemAllowed(it, list, it.key))
      : [];
  };
  state.checkOutcome = () => {
    // Mutual KO wipe strictly prioritizes lose over win.
    if (state.isTeamWiped()) return 'lose';
    if (state.enemies.every((e) => e.hp <= 0)) return 'win';
    if (state.active().hp <= 0 && state.aliveBench().length > 0) return 'force-switch';
    return null;
  };
  return state;
}

export function getMoveTargetHint(move) {
  if (!move) return '单体';
  if (move.isAoe && move.friendlyFire) return '范围(多目标误伤队友)';
  if (move.isAoe) return '敌方全体';
  return '敌方单体';
}
