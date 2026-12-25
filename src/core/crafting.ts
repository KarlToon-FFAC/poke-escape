/**
 * Palworld-style hideout Pokémon worker crafting.
 *
 * Pure TypeScript, zero Phaser / DOM dependency.
 * - Facility worker assignment (assignedWorkerIds) persisted on HideoutState.facilityWorkers
 *   and mirrored onto HideoutPlacement.assignedWorkerIds.
 * - IV-based crafting bonuses: evaluateCraftingBonus(recipe, workers).
 * - High-tier recipe worker gates: canCraftRecipe / craftRecipeWithWorkers.
 */
import type {
  GridItemPlacement,
  HideoutFacilityId,
  HideoutState,
  PokemonInstance,
  PokemonType,
  SixStats,
} from './types';
import {
  getBaseStatTotal,
  getItemDef,
  getMove,
  getSpecies,
  MOVES_BY_ID,
  WORKSHOP_RECIPES_BY_ID,
  type CraftingWorkerRequirement,
  type MaterialCost,
  type SpeciesTier,
  type WorkshopRecipe,
} from './data';
import {
  addItemToPlacements,
  consumeMaterials,
  countItemInPlacements,
  getFacilityLevel,
} from './hideout';
import { countPerfectIVs, STAT_KEYS } from './stats';

// ============================================================
// Constants
// ============================================================

/** Facilities that accept assigned Pokémon workers. */
export const PRODUCTION_FACILITY_IDS: readonly HideoutFacilityId[] = [
  'workshop',
  'ranch_pc',
  'training_ground',
] as const;

export const MAX_IV_SUM = 31 * 6; // 186

export const CRAFTING_BONUS_CAPS = {
  materialSaveRate: 0.35,
  extraYieldCritChance: 0.4,
  speedMultiplier: 2.2,
} as const;

export const SPECIES_TIER_RANK: Readonly<Record<SpeciesTier, number>> = {
  Low: 0,
  Mid: 1,
  High: 2,
  Legendary: 3,
};

export const SPECIES_TIER_CN: Readonly<Record<SpeciesTier, string>> = {
  Low: '低阶',
  Mid: '中阶',
  High: '高阶',
  Legendary: '传说',
};

export const POKEMON_TYPE_CN: Readonly<Record<PokemonType, string>> = {
  Normal: '一般', Fire: '火', Water: '水', Grass: '草', Electric: '电', Ice: '冰',
  Fighting: '格斗', Poison: '毒', Ground: '地面', Flying: '飞行', Psychic: '超能力', Bug: '虫',
  Rock: '岩石', Ghost: '幽灵', Dragon: '龙',
};

const FACILITY_CN: Partial<Record<HideoutFacilityId, string>> = {
  workshop: '精灵球/道具工坊',
  ranch_pc: '牧场与精灵电脑',
  training_ground: '训练场',
};

export function isProductionFacility(facilityId: string): facilityId is HideoutFacilityId {
  return (PRODUCTION_FACILITY_IDS as readonly string[]).includes(facilityId);
}

function facilityName(facilityId: string): string {
  return FACILITY_CN[facilityId as HideoutFacilityId] ?? facilityId;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1).replace(/\.0$/, '')}%`;
}

// ============================================================
// 1. Facility worker assignment
// ============================================================

/**
 * Worker slots of a facility at a given level.
 * Non-production facilities: 0. Production facilities: Lv1 = 1, Lv2 = 2, Lv3 = 3.
 */
export function getFacilityWorkerCapacity(facilityId: string, level: number): number {
  if (!isProductionFacility(facilityId) || level <= 0) return 0;
  return clamp(Math.floor(level), 0, 3);
}

function ensureWorkerMap(state: HideoutState): Partial<Record<HideoutFacilityId, string[]>> {
  if (!state.facilityWorkers) {
    // Migrate legacy/placement-only data if a placement carries assignedWorkerIds.
    const migrated: Partial<Record<HideoutFacilityId, string[]>> = {};
    for (const p of state.placements) {
      if (isProductionFacility(p.buildingId) && p.assignedWorkerIds && p.assignedWorkerIds.length > 0) {
        migrated[p.buildingId] = [...p.assignedWorkerIds];
      }
    }
    state.facilityWorkers = migrated;
  }
  return state.facilityWorkers;
}

function syncPlacementMirror(state: HideoutState, facilityId: HideoutFacilityId): void {
  const ids = state.facilityWorkers?.[facilityId] ?? [];
  for (const p of state.placements) {
    if (p.buildingId !== facilityId) continue;
    if (ids.length > 0) p.assignedWorkerIds = [...ids];
    else delete p.assignedWorkerIds;
  }
}

/** Assigned worker ids of one facility, or of all facilities when facilityId is omitted. */
export function getAssignedWorkerIds(state: HideoutState, facilityId?: HideoutFacilityId): string[] {
  const map = state.facilityWorkers ?? {};
  if (facilityId) {
    if (state.facilityWorkers) return [...(map[facilityId] ?? [])];
    const placement = state.placements.find((p) => p.buildingId === facilityId);
    return [...(placement?.assignedWorkerIds ?? [])];
  }
  if (!state.facilityWorkers) {
    const out: string[] = [];
    for (const p of state.placements) {
      if (isProductionFacility(p.buildingId)) out.push(...(p.assignedWorkerIds ?? []));
    }
    return out;
  }
  const out: string[] = [];
  for (const fid of PRODUCTION_FACILITY_IDS) out.push(...(map[fid] ?? []));
  return out;
}

/** Facility a Pokémon is assigned to, or null. */
export function getWorkerFacility(state: HideoutState, pokemonId: string): HideoutFacilityId | null {
  for (const fid of PRODUCTION_FACILITY_IDS) {
    if (getAssignedWorkerIds(state, fid).includes(pokemonId)) return fid;
  }
  return null;
}

export function isPokemonAssignedAsWorker(state: HideoutState, pokemonId: string): boolean {
  return getWorkerFacility(state, pokemonId) !== null;
}

export type AssignWorkerReason =
  | 'NOT_PRODUCTION_FACILITY'
  | 'FACILITY_NOT_BUILT'
  | 'CAPACITY_FULL'
  | 'ALREADY_ASSIGNED_HERE'
  | 'ASSIGNED_ELSEWHERE';

export interface AssignWorkerResult {
  ok: boolean;
  reason?: AssignWorkerReason;
  message: string;
  facilityId: HideoutFacilityId | string;
  pokemonId: string;
  assignedWorkerIds: string[];
  capacity: number;
}

export function assignWorkerToFacility(
  state: HideoutState,
  facilityId: HideoutFacilityId | string,
  pokemonId: string,
): AssignWorkerResult {
  const base = { facilityId, pokemonId };
  if (!isProductionFacility(facilityId)) {
    return {
      ...base, ok: false, reason: 'NOT_PRODUCTION_FACILITY',
      message: `「${facilityName(facilityId)}」不是可派驻宝可梦的生产设施。`,
      assignedWorkerIds: [], capacity: 0,
    };
  }
  const level = getFacilityLevel(state, facilityId);
  const capacity = getFacilityWorkerCapacity(facilityId, level);
  const current = getAssignedWorkerIds(state, facilityId);
  if (level <= 0) {
    return {
      ...base, ok: false, reason: 'FACILITY_NOT_BUILT',
      message: `「${facilityName(facilityId)}」尚未建造或未解锁，无法派驻宝可梦。`,
      assignedWorkerIds: current, capacity: 0,
    };
  }
  if (current.includes(pokemonId)) {
    return {
      ...base, ok: false, reason: 'ALREADY_ASSIGNED_HERE',
      message: `该宝可梦已派驻在「${facilityName(facilityId)}」。`,
      assignedWorkerIds: current, capacity,
    };
  }
  const elsewhere = getWorkerFacility(state, pokemonId);
  if (elsewhere) {
    return {
      ...base, ok: false, reason: 'ASSIGNED_ELSEWHERE',
      message: `该宝可梦已派驻在「${facilityName(elsewhere)}」，请先撤回再派驻到其他设施。`,
      assignedWorkerIds: current, capacity,
    };
  }
  if (current.length >= capacity) {
    return {
      ...base, ok: false, reason: 'CAPACITY_FULL',
      message: `「${facilityName(facilityId)}」Lv.${level} 派驻位已满（${current.length}/${capacity}），升级设施可增加派驻位。`,
      assignedWorkerIds: current, capacity,
    };
  }
  const map = ensureWorkerMap(state);
  map[facilityId] = [...current, pokemonId];
  syncPlacementMirror(state, facilityId);
  return {
    ...base, ok: true,
    message: `已将宝可梦派驻到「${facilityName(facilityId)}」（${current.length + 1}/${capacity}）。派驻期间不能随队出征。`,
    assignedWorkerIds: [...map[facilityId]!], capacity,
  };
}

export interface UnassignWorkerResult {
  ok: boolean;
  reason?: 'NOT_ASSIGNED_HERE';
  message: string;
  facilityId: HideoutFacilityId | string;
  pokemonId: string;
  assignedWorkerIds: string[];
}

export function unassignWorkerFromFacility(
  state: HideoutState,
  facilityId: HideoutFacilityId | string,
  pokemonId: string,
): UnassignWorkerResult {
  const current = isProductionFacility(facilityId) ? getAssignedWorkerIds(state, facilityId) : [];
  if (!isProductionFacility(facilityId) || !current.includes(pokemonId)) {
    return {
      ok: false, reason: 'NOT_ASSIGNED_HERE',
      message: `该宝可梦未派驻在「${facilityName(facilityId)}」。`,
      facilityId, pokemonId, assignedWorkerIds: current,
    };
  }
  const map = ensureWorkerMap(state);
  map[facilityId] = current.filter((id) => id !== pokemonId);
  syncPlacementMirror(state, facilityId);
  return {
    ok: true,
    message: `已将宝可梦从「${facilityName(facilityId)}」撤回，可重新编入出征队伍。`,
    facilityId, pokemonId, assignedWorkerIds: [...map[facilityId]!],
  };
}

/**
 * Releases every worker assigned to a facility (e.g. when the building is demolished).
 * Returns the released Pokémon ids.
 */
export function releaseFacilityWorkers(state: HideoutState, facilityId: string): string[] {
  if (!isProductionFacility(facilityId)) return [];
  const released = getAssignedWorkerIds(state, facilityId);
  if (state.facilityWorkers) delete state.facilityWorkers[facilityId];
  for (const p of state.placements) {
    if (p.buildingId === facilityId) delete p.assignedWorkerIds;
  }
  return released;
}

export interface SquadRaidValidation {
  ok: boolean;
  blockedPokemonIds: string[];
  reasons: string[];
}

/** Enforces 「派驻期间不随队出征」. */
export function validateSquadForRaid(
  state: HideoutState,
  squadPokemonIds: readonly string[],
): SquadRaidValidation {
  const blocked: string[] = [];
  const reasons: string[] = [];
  for (const id of squadPokemonIds) {
    const fid = getWorkerFacility(state, id);
    if (fid) {
      blocked.push(id);
      reasons.push(`宝可梦 ${id} 正在「${facilityName(fid)}」派驻制作，派驻期间不能随队出征，请先撤回。`);
    }
  }
  return { ok: blocked.length === 0, blockedPokemonIds: blocked, reasons };
}

// ============================================================
// 2. IV-based crafting bonus
// ============================================================

export type CraftingQualityTier = 'standard' | 'fine' | 'masterwork' | 'legendary';

export const CRAFTING_QUALITY_CN: Readonly<Record<CraftingQualityTier, string>> = {
  standard: '普通',
  fine: '精良',
  masterwork: '大师',
  legendary: '传说',
};

export interface CraftingWorkerContribution {
  pokemonId: string;
  dexId: number;
  cnName: string;
  ivSum: number;
  perfectIvCount: number;
  materialSaveRate: number;
  extraYieldCritChance: number;
  speedBonus: number;
  qualityScore: number;
  matchedType: boolean;
}

export interface CraftingBonusResult {
  workerCount: number;
  materialSaveRate: number;
  extraYieldCritChance: number;
  speedMultiplier: number;
  qualityScore: number;
  qualityBonus: CraftingQualityTier;
  qualityLabel: string;
  matchedTypeBonus: boolean;
  affinityTypes: PokemonType[];
  contributions: CraftingWorkerContribution[];
  breakdown: string[];
}

export type CraftingRecipeLike = Pick<WorkshopRecipe, 'recipeId'> &
  Partial<Pick<WorkshopRecipe, 'workerRequirement' | 'affinityTypes' | 'outputItemId'>>;

export function sumIvs(ivs: SixStats): number {
  let total = 0;
  for (const k of STAT_KEYS) total += ivs[k];
  return total;
}

export function getRecipeAffinityTypes(recipe: CraftingRecipeLike): PokemonType[] {
  const list = recipe.affinityTypes ?? recipe.workerRequirement?.requiredTypes ?? [];
  return [...list];
}

function learnsetHasMoveType(dexId: number, types: readonly PokemonType[]): boolean {
  const sp = getSpecies(dexId);
  return sp.learnset.some((moveId) => {
    const mv = MOVES_BY_ID[moveId] ?? getMove(moveId);
    return types.includes(mv.type);
  });
}

/** Species type match, optionally extended to learnset move-type affinity. */
export function workerMatchesTypes(
  worker: Pick<PokemonInstance, 'dexId'>,
  types: readonly PokemonType[],
  allowMoveTypeAffinity = false,
): boolean {
  if (types.length === 0) return false;
  const sp = getSpecies(worker.dexId);
  if (sp.types.some((t) => types.includes(t))) return true;
  return allowMoveTypeAffinity && learnsetHasMoveType(worker.dexId, types);
}

interface RawContribution extends CraftingWorkerContribution {
  power: number;
}

function rawContribution(worker: PokemonInstance, affinity: readonly PokemonType[], allowAffinityMoves: boolean): RawContribution {
  const sp = getSpecies(worker.dexId);
  const ivSum = sumIvs(worker.ivs);
  const perfect = countPerfectIVs(worker.ivs);
  const ivRatio = clamp(ivSum / MAX_IV_SUM, 0, 1);
  const pRatio = perfect / 6;
  const matchedType = workerMatchesTypes(worker, affinity, allowAffinityMoves);

  // 材料节省：IV 总和 + 31V 数量 + 防御/特防 31V「精工」专精
  let save = 0.16 * ivRatio + 0.1 * pRatio;
  if (worker.ivs.def === 31) save += 0.04;
  if (worker.ivs.spd === 31) save += 0.04;
  if (matchedType) save += 0.01;

  // 额外产出暴击：31V 数量 + 特攻/攻击 31V「匠心」专精 + 属性契合
  let crit = 0.08 * ivRatio + 0.14 * pRatio;
  if (worker.ivs.spa === 31) crit += 0.06;
  if (worker.ivs.atk === 31) crit += 0.05;
  if (matchedType) crit += 0.07;

  // 制作效率：IV 总和 + 速度 31V「敏捷」专精
  let speed = 0.5 * ivRatio + 0.25 * pRatio;
  if (worker.ivs.spe === 31) speed += 0.15;
  if (matchedType) speed += 0.05;

  let quality = 55 * ivRatio + 35 * pRatio;
  if (matchedType) quality += 10;

  return {
    pokemonId: worker.instanceId,
    dexId: worker.dexId,
    cnName: worker.nickname ?? sp.cnName,
    ivSum,
    perfectIvCount: perfect,
    materialSaveRate: save,
    extraYieldCritChance: crit,
    speedBonus: speed,
    qualityScore: quality,
    matchedType,
    power: ivRatio + pRatio,
  };
}

export function qualityTierForScore(score: number): CraftingQualityTier {
  if (score >= 85) return 'legendary';
  if (score >= 60) return 'masterwork';
  if (score >= 30) return 'fine';
  return 'standard';
}

/**
 * Computes bounded crafting bonuses from the participating workers' IVs.
 * Best worker contributes fully; each additional worker contributes 50% / 25% (diminishing).
 */
export function evaluateCraftingBonus(
  recipe: CraftingRecipeLike,
  workers: readonly PokemonInstance[],
): CraftingBonusResult {
  const affinity = getRecipeAffinityTypes(recipe);
  const allowAffinityMoves = recipe.workerRequirement?.allowMoveTypeAffinity ?? false;
  const raw = workers
    .map((w) => rawContribution(w, affinity, allowAffinityMoves))
    .sort((a, b) => b.power - a.power);
  const weights = [1, 0.5, 0.25];

  let save = 0;
  let crit = 0;
  let speed = 0;
  let quality = 0;
  raw.forEach((c, i) => {
    const w = weights[i] ?? 0.1;
    save += c.materialSaveRate * w;
    crit += c.extraYieldCritChance * w;
    speed += c.speedBonus * w;
    quality += c.qualityScore * w;
  });
  if (raw.length > 1) speed += 0.1 * Math.min(raw.length - 1, 2);

  const materialSaveRate = round4(clamp(save, 0, CRAFTING_BONUS_CAPS.materialSaveRate));
  const extraYieldCritChance = round4(clamp(crit, 0, CRAFTING_BONUS_CAPS.extraYieldCritChance));
  const speedMultiplier = round4(clamp(1 + speed, 1, CRAFTING_BONUS_CAPS.speedMultiplier));
  const qualityScore = Math.round(clamp(quality, 0, 100) * 10) / 10;
  const qualityBonus = raw.length === 0 ? 'standard' : qualityTierForScore(qualityScore);
  const matchedTypeBonus = raw.some((c) => c.matchedType);

  const breakdown: string[] = [];
  if (raw.length === 0) {
    breakdown.push('未派驻制作宝可梦：无个体值加成（材料节省 0%、额外产出 0%、效率 ×1.00、品质 普通）。');
  } else {
    raw.forEach((c, i) => {
      const w = weights[i] ?? 0.1;
      const specialties: string[] = [];
      const mon = workers.find((x) => x.instanceId === c.pokemonId)!;
      if (mon.ivs.def === 31 || mon.ivs.spd === 31) specialties.push('防御/特防 31V 精工');
      if (mon.ivs.spa === 31 || mon.ivs.atk === 31) specialties.push('攻击/特攻 31V 匠心');
      if (mon.ivs.spe === 31) specialties.push('速度 31V 敏捷');
      if (c.matchedType) specialties.push(`属性契合（${affinity.map((t) => POKEMON_TYPE_CN[t]).join('/')}）`);
      breakdown.push(
        `${i === 0 ? '主力工匠' : `协助工匠（贡献 ${Math.round(w * 100)}%）`}「${c.cnName}」：IV 总和 ${c.ivSum}/186，31V ×${c.perfectIvCount}` +
          (specialties.length ? `，${specialties.join('、')}` : ''),
      );
    });
    if (affinity.length > 0) {
      breakdown.push(
        matchedTypeBonus
          ? `属性契合加成已生效：${affinity.map((t) => POKEMON_TYPE_CN[t]).join('/')}系工匠提升额外产出与效率。`
          : `未有 ${affinity.map((t) => POKEMON_TYPE_CN[t]).join('/')}系工匠参与，未获得属性契合加成。`,
      );
    }
  }
  breakdown.push(`材料节省率：${pct(materialSaveRate)}（上限 ${pct(CRAFTING_BONUS_CAPS.materialSaveRate)}）`);
  breakdown.push(`额外产出暴击率：${pct(extraYieldCritChance)}（触发时额外 +1 产出，上限 ${pct(CRAFTING_BONUS_CAPS.extraYieldCritChance)}）`);
  breakdown.push(`制作效率倍率：×${speedMultiplier.toFixed(2)}（上限 ×${CRAFTING_BONUS_CAPS.speedMultiplier.toFixed(2)}）`);
  breakdown.push(`品质评分：${qualityScore} → ${CRAFTING_QUALITY_CN[qualityBonus]}`);

  return {
    workerCount: raw.length,
    materialSaveRate,
    extraYieldCritChance,
    speedMultiplier,
    qualityScore,
    qualityBonus,
    qualityLabel: CRAFTING_QUALITY_CN[qualityBonus],
    matchedTypeBonus,
    affinityTypes: affinity,
    contributions: raw.map(({ power: _power, ...rest }) => rest),
    breakdown,
  };
}

// ============================================================
// 3. Recipe gating & crafting
// ============================================================

/**
 * Crafting context. Compatible with SavePayload (stash / party / pcBox / hideout);
 * gold is tracked outside SavePayload, so pass it explicitly.
 */
export interface CraftingState {
  hideout: HideoutState;
  stash: GridItemPlacement[];
  gold: number;
  party: readonly PokemonInstance[];
  pcBox?: readonly PokemonInstance[];
}

export interface MissingMaterial {
  itemId: string;
  name: string;
  required: number;
  owned: number;
}

export type CraftFacilityError =
  | 'UNKNOWN_RECIPE'
  | 'WORKSHOP_NOT_BUILT'
  | 'WORKSHOP_LEVEL_TOO_LOW';

export interface CanCraftRecipeResult {
  ok: boolean;
  recipeId: string;
  missingMaterials: MissingMaterial[];
  missingGold: number;
  facilityError: CraftFacilityError | null;
  unmetWorkerRequirements: string[];
  matchedWorkerIds: string[];
  workerIds: string[];
  bonus: CraftingBonusResult;
  messages: string[];
}

function findOwnedPokemon(state: CraftingState, id: string): PokemonInstance | undefined {
  return state.party.find((p) => p.instanceId === id) ?? state.pcBox?.find((p) => p.instanceId === id);
}

function describeWorker(mon: PokemonInstance): string {
  return `「${mon.nickname ?? getSpecies(mon.dexId).cnName}」`;
}

/** Checks one worker against every condition; returns Chinese gap messages (empty = qualifies). */
export function checkWorkerRequirement(
  worker: PokemonInstance,
  req: CraftingWorkerRequirement,
): string[] {
  const gaps: string[] = [];
  const sp = getSpecies(worker.dexId);
  const bst = getBaseStatTotal(sp.baseStats);
  const perfect = countPerfectIVs(worker.ivs);
  const ivSum = sumIvs(worker.ivs);
  const name = describeWorker(worker);
  if (req.minBst !== undefined && bst < req.minBst) {
    gaps.push(`${name}种族值 BST ${bst} 低于要求的 ${req.minBst}`);
  }
  if (req.minSpeciesTier !== undefined && SPECIES_TIER_RANK[sp.tier] < SPECIES_TIER_RANK[req.minSpeciesTier]) {
    gaps.push(`${name}为${SPECIES_TIER_CN[sp.tier]}宝可梦，要求至少${SPECIES_TIER_CN[req.minSpeciesTier]}`);
  }
  if (req.minPerfectIvCount !== undefined && perfect < req.minPerfectIvCount) {
    gaps.push(`${name}仅有 ${perfect} 项 31V，要求至少 ${req.minPerfectIvCount} 项 31V`);
  }
  if (req.minIvSum !== undefined && ivSum < req.minIvSum) {
    gaps.push(`${name}IV 总和 ${ivSum} 低于要求的 ${req.minIvSum}`);
  }
  if (req.requiredTypes && req.requiredTypes.length > 0 &&
      !workerMatchesTypes(worker, req.requiredTypes, req.allowMoveTypeAffinity ?? false)) {
    const typeNames = req.requiredTypes.map((t) => POKEMON_TYPE_CN[t]).join('/');
    gaps.push(
      `${name}属性不符：需要${typeNames}系` +
        (req.allowMoveTypeAffinity ? `（或掌握${typeNames}系招式）` : '') +
        `宝可梦，当前为 ${sp.types.map((t) => POKEMON_TYPE_CN[t]).join('/')}系`,
    );
  }
  return gaps;
}

function discountedQuantity(quantity: number, saveRate: number): number {
  if (quantity <= 0) return 0;
  return Math.max(1, Math.ceil(quantity * (1 - saveRate) - 1e-9));
}

/** Materials actually consumed after applying materialSaveRate (each material keeps at least 1). */
export function computeDiscountedMaterials(
  materials: readonly MaterialCost[],
  saveRate: number,
): MaterialCost[] {
  return materials.map((m) => ({ itemId: m.itemId, quantity: discountedQuantity(m.quantity, saveRate) }));
}

const EMPTY_BONUS_RECIPE: CraftingRecipeLike = { recipeId: '' };

export function canCraftRecipe(
  state: CraftingState,
  recipeId: string,
  workerIds?: readonly string[],
): CanCraftRecipeResult {
  const recipe = WORKSHOP_RECIPES_BY_ID[recipeId];
  const ids = [...(workerIds ?? getAssignedWorkerIds(state.hideout, 'workshop'))];
  const result: CanCraftRecipeResult = {
    ok: false,
    recipeId,
    missingMaterials: [],
    missingGold: 0,
    facilityError: null,
    unmetWorkerRequirements: [],
    matchedWorkerIds: [],
    workerIds: ids,
    bonus: evaluateCraftingBonus(recipe ?? EMPTY_BONUS_RECIPE, []),
    messages: [],
  };
  if (!recipe) {
    result.facilityError = 'UNKNOWN_RECIPE';
    result.messages.push(`未知配方：${recipeId}。`);
    return result;
  }

  const workers: PokemonInstance[] = [];
  for (const id of ids) {
    const mon = findOwnedPokemon(state, id);
    if (!mon) {
      result.unmetWorkerRequirements.push(`找不到宝可梦 ${id}（需在队伍或电脑中）。`);
      continue;
    }
    workers.push(mon);
  }
  result.bonus = evaluateCraftingBonus(recipe, workers);

  const wsLevel = getFacilityLevel(state.hideout, 'workshop');
  if (wsLevel <= 0) {
    result.facilityError = 'WORKSHOP_NOT_BUILT';
    result.messages.push('尚未建造「精灵球/道具工坊」，无法制作。');
  } else if (wsLevel < recipe.requiredWorkshopLevel) {
    result.facilityError = 'WORKSHOP_LEVEL_TOO_LOW';
    result.messages.push(`工坊等级不足：当前 Lv.${wsLevel}，该配方需要 Lv.${recipe.requiredWorkshopLevel}。`);
  }

  if (state.gold < recipe.goldCost) {
    result.missingGold = recipe.goldCost - state.gold;
    result.messages.push(`金币不足：需要 ${recipe.goldCost}，还差 ${result.missingGold}。`);
  }

  for (const m of computeDiscountedMaterials(recipe.materials, result.bonus.materialSaveRate)) {
    const owned = countItemInPlacements(state.stash, m.itemId);
    if (owned < m.quantity) {
      result.missingMaterials.push({
        itemId: m.itemId,
        name: getItemDef(m.itemId).name,
        required: m.quantity,
        owned,
      });
      result.messages.push(`材料不足：「${getItemDef(m.itemId).name}」需要 ${m.quantity}，现有 ${owned}。`);
    }
  }

  const req = recipe.workerRequirement;
  if (req) {
    const need = req.minWorkers ?? 1;
    if (workers.length === 0) {
      result.unmetWorkerRequirements.push(
        `该高阶配方需要宝可梦参与制作：${req.summary ?? `至少 ${need} 只符合条件的宝可梦`}`,
      );
    } else {
      const failures: string[] = [];
      for (const w of workers) {
        const gaps = checkWorkerRequirement(w, req);
        if (gaps.length === 0) result.matchedWorkerIds.push(w.instanceId);
        else failures.push(gaps.join('；'));
      }
      if (result.matchedWorkerIds.length < need) {
        result.unmetWorkerRequirements.push(
          `符合条件的制作宝可梦不足：需要 ${need} 只，当前 ${result.matchedWorkerIds.length} 只。${req.summary ?? ''}`,
        );
        for (const f of failures) result.unmetWorkerRequirements.push(f);
      }
    }
  } else {
    result.matchedWorkerIds = workers.map((w) => w.instanceId);
  }

  result.ok =
    result.facilityError === null &&
    result.missingGold === 0 &&
    result.missingMaterials.length === 0 &&
    result.unmetWorkerRequirements.length === 0;
  if (result.ok) result.messages.push('可以制作。');
  return result;
}

export interface CraftWithWorkersResult {
  ok: boolean;
  recipeId: string;
  check: CanCraftRecipeResult;
  outputItemId: string | null;
  baseOutputQuantity: number;
  bonusOutputQuantity: number;
  totalOutputQuantity: number;
  extraYieldCrit: boolean;
  consumedMaterials: MaterialCost[];
  savedMaterials: MaterialCost[];
  goldSpent: number;
  remainingGold: number;
  bonus: CraftingBonusResult;
  summary: string[];
}

/**
 * Crafts a recipe with workers: consumes discounted materials + gold, grants output,
 * and rolls extraYieldCritChance for +1 bonus output. Mutates state.stash only on success.
 */
export function craftRecipeWithWorkers(
  state: CraftingState,
  recipeId: string,
  workerIds?: readonly string[],
  rng: () => number = Math.random,
): CraftWithWorkersResult {
  const check = canCraftRecipe(state, recipeId, workerIds);
  const recipe = WORKSHOP_RECIPES_BY_ID[recipeId];
  const fail: CraftWithWorkersResult = {
    ok: false,
    recipeId,
    check,
    outputItemId: recipe?.outputItemId ?? null,
    baseOutputQuantity: 0,
    bonusOutputQuantity: 0,
    totalOutputQuantity: 0,
    extraYieldCrit: false,
    consumedMaterials: [],
    savedMaterials: [],
    goldSpent: 0,
    remainingGold: state.gold,
    bonus: check.bonus,
    summary: check.ok ? [] : [...check.messages, ...check.unmetWorkerRequirements],
  };
  if (!check.ok || !recipe) return fail;

  const bonus = check.bonus;
  const consumed = computeDiscountedMaterials(recipe.materials, bonus.materialSaveRate);
  const saved = recipe.materials
    .map((m, i) => ({ itemId: m.itemId, quantity: m.quantity - consumed[i]!.quantity }))
    .filter((m) => m.quantity > 0);
  consumeMaterials(state.stash, consumed);

  const crit = bonus.extraYieldCritChance > 0 && rng() < bonus.extraYieldCritChance;
  const bonusQty = crit ? 1 : 0;
  const total = recipe.outputQuantity + bonusQty;
  addItemToPlacements(state.stash, recipe.outputItemId, total);

  const outName = getItemDef(recipe.outputItemId).name;
  const summary: string[] = [`制作成功：「${outName}」×${recipe.outputQuantity}（品质：${bonus.qualityLabel}）。`];
  if (crit) summary.push(`额外产出暴击！额外获得「${outName}」×1。`);
  for (const s of saved) summary.push(`材料节省：「${getItemDef(s.itemId).name}」×${s.quantity}。`);
  summary.push(`消耗金币 ${recipe.goldCost}。`);

  return {
    ok: true,
    recipeId,
    check,
    outputItemId: recipe.outputItemId,
    baseOutputQuantity: recipe.outputQuantity,
    bonusOutputQuantity: bonusQty,
    totalOutputQuantity: total,
    extraYieldCrit: crit,
    consumedMaterials: consumed,
    savedMaterials: saved,
    goldSpent: recipe.goldCost,
    remainingGold: state.gold - recipe.goldCost,
    bonus,
    summary,
  };
}

/** Lists every recipe that declares a workerRequirement (for UI tables). */
export function listWorkerGatedRecipes(): WorkshopRecipe[] {
  return Object.values(WORKSHOP_RECIPES_BY_ID).filter((r) => r.workerRequirement !== undefined);
}
