// PE-032 / R33X: Same-map 3-tier expedition definitions and entry eligibility rules.
// Pure ES module with zero external imports and zero circular dependencies.

export const TIERS = Object.freeze([
  Object.freeze({
    rank: 1,
    name: '新芽级',
    maxLevel: 35,
    shinyRate: 1 / 1024,
    rareRate: 0.08,
    lootRate: 0.15,
  }),
  Object.freeze({
    rank: 2,
    name: '徽章级',
    maxLevel: 70,
    shinyRate: 1 / 512,
    rareRate: 0.22,
    lootRate: 0.35,
  }),
  Object.freeze({
    rank: 3,
    name: '冠军级',
    maxLevel: 100,
    shinyRate: 1 / 256,
    rareRate: 0.38,
    lootRate: 0.60,
  }),
]);

const NON_DEPLOYED_LOCATIONS = new Set([
  'box',
  'storage',
  'stored',
  'warehouse',
  'pc',
  'ranch',
  'camp',
  'home',
  'farm',
  'daycare',
  'breeding',
  'training',
  'parked',
  'reserve',
  'bench',
  '仓库',
  '寄放',
  '营地',
]);

const EGG_NAMES = new Set(['蛋', '宝可梦蛋']);

function normalizeRank(rank) {
  const n = Number(rank);
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 1;
}

export function getTier(rank = 1) {
  const normalized = normalizeRank(rank);
  const src = TIERS[normalized - 1] || TIERS[0];
  return {
    rank: src.rank,
    name: src.name,
    maxLevel: src.maxLevel,
    shinyRate: src.shinyRate,
    rareRate: src.rareRate,
    lootRate: src.lootRate,
  };
}

function isEggEntry(mon) {
  if (mon.isEgg === true || mon.egg === true) return true;
  if (mon.egg && typeof mon.egg === 'object') return true;
  const tagFields = [mon.kind, mon.type, mon.role, mon.category, mon.itemId, mon.species, mon.id];
  for (let i = 0; i < tagFields.length; i++) {
    const v = tagFields[i];
    if (typeof v === 'string' && v.trim().toLowerCase() === 'egg') return true;
  }
  if (typeof mon.name === 'string' && EGG_NAMES.has(mon.name.trim())) return true;
  return false;
}

function isNonDeployedEntry(mon) {
  if (
    mon.deployed === false ||
    mon.isDeployed === false ||
    mon.inTeam === false ||
    mon.inParty === false
  ) {
    return true;
  }
  if (
    mon.inBox === true ||
    mon.isBox === true ||
    mon.stored === true ||
    mon.isStored === true ||
    mon.inStorage === true ||
    mon.isStorage === true ||
    mon.isReserve === true ||
    mon.isWarehouse === true ||
    mon.benched === true ||
    mon.parked === true ||
    mon.inWarehouse === true ||
    mon.inCamp === true
  ) {
    return true;
  }
  const locFields = [mon.location, mon.storage, mon.box, mon.slotType, mon.container, mon.source];
  for (let i = 0; i < locFields.length; i++) {
    const v = locFields[i];
    if (typeof v === 'string' && NON_DEPLOYED_LOCATIONS.has(v.trim().toLowerCase())) {
      return true;
    }
    if (v === true && i <= 2) return true;
  }
  if (typeof mon.status === 'string' && NON_DEPLOYED_LOCATIONS.has(mon.status.trim().toLowerCase())) {
    return true;
  }
  return false;
}

function getDeployedLevels(team) {
  if (!Array.isArray(team)) return [];
  const levels = [];
  for (let i = 0; i < team.length; i++) {
    const mon = team[i];
    if (!mon || typeof mon !== 'object') continue;
    if (isEggEntry(mon)) continue;
    if (isNonDeployedEntry(mon)) continue;
    const lv = mon.level;
    if (typeof lv !== 'number' || !Number.isFinite(lv) || lv <= 0) continue;
    levels.push(lv);
  }
  return levels;
}

export function teamAverage(team) {
  const levels = getDeployedLevels(team);
  if (levels.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < levels.length; i++) {
    sum += levels[i];
  }
  return sum / levels.length;
}

export function canEnter(team, rank = 1) {
  const levels = getDeployedLevels(team);
  if (levels.length === 0) return false;
  let sum = 0;
  for (let i = 0; i < levels.length; i++) {
    sum += levels[i];
  }
  const avg = sum / levels.length;
  const tier = getTier(rank);
  return avg <= tier.maxLevel;
}
