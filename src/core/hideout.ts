import type {
  BossSpeciesId,
  ExtractionScoreResult,
  GridItemPlacement,
  HideoutBuildingId,
  HideoutDecorId,
  HideoutFacilityId,
  HideoutMerchantId,
  HideoutPlacement,
  HideoutState,
  PokemonInstance,
} from './types';
import {
  getItemDef,
  getSpecies,
  HIDEOUT_CATALOG_BY_ID,
  MERCHANT_IDS_SET,
  WORKSHOP_RECIPES_BY_ID,
  type MaterialCost,
} from './data';

export interface HideoutGridConfig {
  width: number;
  height: number;
}

export const DEFAULT_HIDEOUT_GRID: HideoutGridConfig = {
  width: 32,
  height: 24,
};

export type StoredBuildingLevels = Partial<Record<HideoutBuildingId, number>>;

export function createInitialHideoutState(): HideoutState {
  return {
    placements: [
      {
        buildingId: 'pokemon_center',
        tileX: 6,
        tileY: 4,
        level: 1,
      },
    ],
    pavings: [],
    unlockedBuildingIds: [
      'pokemon_center',
      'merchant_akai',
      'paving_stone',
      'paving_wood',
      'decor_flowerbed',
      'decor_fence',
    ],
  };
}

export function unlockBuilding(state: HideoutState, buildingId: HideoutBuildingId): boolean {
  if (state.unlockedBuildingIds.includes(buildingId)) return false;
  state.unlockedBuildingIds.push(buildingId);
  return true;
}

const BOSS_STATUE_BY_DEX: Readonly<Record<BossSpeciesId, HideoutDecorId>> = {
  144: 'statue_articuno',
  145: 'statue_zapdos',
  146: 'statue_moltres',
  150: 'statue_mewtwo',
};

export function unlockBossTrophyStatue(
  state: HideoutState,
  bossDexId: BossSpeciesId,
): HideoutDecorId {
  const statueId = BOSS_STATUE_BY_DEX[bossDexId];
  unlockBuilding(state, statueId);
  return statueId;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export interface PlacementCheckResult {
  ok: boolean;
  reason?:
    | 'NOT_UNLOCKED'
    | 'OUT_OF_BOUNDS'
    | 'MAX_INSTANCES_REACHED'
    | 'COLLISION_OCCUPIED';
}

/**
 * Validates whether a placement fits on the hideout grid.
 * Ground layer (pavings) and object layer (facilities, merchants, decors) are
 * completely independent and can overlap freely without blocking each other.
 */
export function canPlaceBuilding(
  state: HideoutState,
  placement: HideoutPlacement,
  grid: HideoutGridConfig = DEFAULT_HIDEOUT_GRID,
  ignoreInstance?: { buildingId: HideoutBuildingId; tileX: number; tileY: number },
): PlacementCheckResult {
  if (!state.unlockedBuildingIds.includes(placement.buildingId)) {
    return { ok: false, reason: 'NOT_UNLOCKED' };
  }

  const catalog = HIDEOUT_CATALOG_BY_ID[placement.buildingId];
  if (
    placement.tileX < 0 ||
    placement.tileY < 0 ||
    placement.tileX + catalog.widthTiles > grid.width ||
    placement.tileY + catalog.heightTiles > grid.height
  ) {
    return { ok: false, reason: 'OUT_OF_BOUNDS' };
  }

  const sameLayerList = catalog.layer === 'ground' ? state.pavings : state.placements;
  const filteredList = ignoreInstance
    ? sameLayerList.filter(
        (p) =>
          !(
            p.buildingId === ignoreInstance.buildingId &&
            p.tileX === ignoreInstance.tileX &&
            p.tileY === ignoreInstance.tileY
          ),
      )
    : sameLayerList;

  const existingSameIdCount = filteredList.filter(
    (p) => p.buildingId === placement.buildingId,
  ).length;
  if (existingSameIdCount >= catalog.maxInstances) {
    return { ok: false, reason: 'MAX_INSTANCES_REACHED' };
  }

  for (const existing of filteredList) {
    const existingFp = HIDEOUT_CATALOG_BY_ID[existing.buildingId];
    if (
      rectsOverlap(
        placement.tileX,
        placement.tileY,
        catalog.widthTiles,
        catalog.heightTiles,
        existing.tileX,
        existing.tileY,
        existingFp.widthTiles,
        existingFp.heightTiles,
      )
    ) {
      return { ok: false, reason: 'COLLISION_OCCUPIED' };
    }
  }

  return { ok: true };
}

export function placeBuilding(
  state: HideoutState,
  placement: HideoutPlacement,
  grid: HideoutGridConfig = DEFAULT_HIDEOUT_GRID,
  storedLevels?: StoredBuildingLevels,
): PlacementCheckResult {
  const check = canPlaceBuilding(state, placement, grid);
  if (!check.ok) return check;

  const catalog = HIDEOUT_CATALOG_BY_ID[placement.buildingId];
  const preservedLevel = storedLevels?.[placement.buildingId];
  const finalLevel = Math.min(
    catalog.maxLevel,
    Math.max(1, preservedLevel ?? placement.level),
  );
  const entry: HideoutPlacement = {
    buildingId: placement.buildingId,
    tileX: placement.tileX,
    tileY: placement.tileY,
    level: finalLevel,
  };

  if (catalog.layer === 'ground') {
    state.pavings.push(entry);
  } else {
    state.placements.push(entry);
  }
  return { ok: true };
}

export function moveBuilding(
  state: HideoutState,
  buildingId: HideoutBuildingId,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  grid: HideoutGridConfig = DEFAULT_HIDEOUT_GRID,
): { ok: boolean; reason?: string } {
  const catalog = HIDEOUT_CATALOG_BY_ID[buildingId];
  const list = catalog.layer === 'ground' ? state.pavings : state.placements;
  const target = list.find(
    (p) => p.buildingId === buildingId && p.tileX === fromX && p.tileY === fromY,
  );
  if (!target) {
    return { ok: false, reason: 'BUILDING_NOT_FOUND' };
  }

  const candidate: HideoutPlacement = {
    buildingId,
    tileX: toX,
    tileY: toY,
    level: target.level,
  };
  const check = canPlaceBuilding(state, candidate, grid, {
    buildingId,
    tileX: fromX,
    tileY: fromY,
  });
  if (!check.ok) return check;

  target.tileX = toX;
  target.tileY = toY;
  return { ok: true };
}

/**
 * Demolishes a placed building/decor/paving while preserving its unlocked blueprint
 * and recording its upgrade level into storedLevels so rebuilding keeps its level.
 */
export function removeBuilding(
  state: HideoutState,
  buildingId: HideoutBuildingId,
  tileX: number,
  tileY: number,
  storedLevels?: StoredBuildingLevels,
): { ok: boolean; preservedLevel?: number; reason?: string } {
  const catalog = HIDEOUT_CATALOG_BY_ID[buildingId];
  const list = catalog.layer === 'ground' ? state.pavings : state.placements;
  const idx = list.findIndex(
    (p) => p.buildingId === buildingId && p.tileX === tileX && p.tileY === tileY,
  );
  if (idx === -1) {
    return { ok: false, reason: 'BUILDING_NOT_FOUND' };
  }
  const [removed] = list.splice(idx, 1);
  // Demolishing a production facility releases its assigned workers (Palworld-style crafting).
  if (removed && !list.some((p) => p.buildingId === buildingId)) {
    if (state.facilityWorkers) {
      delete state.facilityWorkers[buildingId as HideoutFacilityId];
    }
  }
  if (storedLevels && removed) {
    storedLevels[buildingId] = Math.max(storedLevels[buildingId] ?? 1, removed.level);
  }
  return { ok: true, preservedLevel: removed?.level ?? 1 };
}

/**
 * Returns all merchant NPCs currently stationed in the hideout.
 * Placing a merchant's building immediately stations that NPC.
 */
export function getActiveMerchants(state: HideoutState): HideoutMerchantId[] {
  const active: HideoutMerchantId[] = [];
  for (const p of state.placements) {
    if (MERCHANT_IDS_SET.has(p.buildingId as HideoutMerchantId)) {
      active.push(p.buildingId as HideoutMerchantId);
    }
  }
  return active;
}

export function getFacilityLevel(state: HideoutState, facilityId: HideoutFacilityId): number {
  const found = state.placements.find((p) => p.buildingId === facilityId);
  return found ? found.level : 0;
}

// ============================================================
// Resource Helpers (Stash / Inventory Materials)
// ============================================================

export function countItemInPlacements(items: readonly GridItemPlacement[], itemId: string): number {
  let total = 0;
  for (const it of items) {
    if (it.itemId === itemId) total += it.quantity;
  }
  return total;
}

export function hasMaterials(
  items: readonly GridItemPlacement[],
  materials: readonly MaterialCost[],
): boolean {
  for (const req of materials) {
    if (countItemInPlacements(items, req.itemId) < req.quantity) return false;
  }
  return true;
}

export function consumeMaterials(
  items: GridItemPlacement[],
  materials: readonly MaterialCost[],
): boolean {
  if (!hasMaterials(items, materials)) return false;
  for (const req of materials) {
    let remaining = req.quantity;
    for (let i = items.length - 1; i >= 0 && remaining > 0; i -= 1) {
      const slot = items[i]!;
      if (slot.itemId !== req.itemId) continue;
      if (slot.quantity > remaining) {
        slot.quantity -= remaining;
        remaining = 0;
      } else {
        remaining -= slot.quantity;
        items.splice(i, 1);
      }
    }
  }
  return true;
}

export function addItemToPlacements(
  items: GridItemPlacement[],
  itemId: string,
  quantity: number,
): void {
  const def = getItemDef(itemId);
  let remaining = quantity;
  for (const slot of items) {
    if (slot.itemId === itemId && slot.quantity < def.maxStack) {
      const canAdd = Math.min(remaining, def.maxStack - slot.quantity);
      slot.quantity += canAdd;
      remaining -= canAdd;
      if (remaining <= 0) return;
    }
  }
  while (remaining > 0) {
    const qty = Math.min(remaining, def.maxStack);
    items.push({
      uid: `item_${itemId}_${items.length}_${qty}`,
      itemId,
      x: 0,
      y: 0,
      w: def.width,
      h: def.height,
      rotated: false,
      quantity: qty,
      safePocketForbidden: def.safePocketForbidden,
    });
    remaining -= qty;
  }
}

/**
 * Upgrades a placed hideout facility to level + 1 using stash materials and gold.
 */
export function upgradeBuilding(
  state: HideoutState,
  buildingId: HideoutBuildingId,
  stashItems: GridItemPlacement[],
  currentGold: number,
): { ok: boolean; newLevel?: number; remainingGold: number; reason?: string } {
  const placed = state.placements.find((p) => p.buildingId === buildingId);
  if (!placed) {
    return { ok: false, remainingGold: currentGold, reason: 'BUILDING_NOT_PLACED' };
  }
  const catalog = HIDEOUT_CATALOG_BY_ID[buildingId];
  const nextLevel = (placed.level + 1) as 1 | 2 | 3;
  if (nextLevel > catalog.maxLevel) {
    return { ok: false, remainingGold: currentGold, reason: 'ALREADY_MAX_LEVEL' };
  }
  const cost = catalog.levelCosts[nextLevel];
  if (!cost) {
    return { ok: false, remainingGold: currentGold, reason: 'NO_UPGRADE_COST_DEFINED' };
  }
  if (currentGold < cost.gold) {
    return { ok: false, remainingGold: currentGold, reason: 'INSUFFICIENT_GOLD' };
  }
  if (!hasMaterials(stashItems, cost.materials)) {
    return { ok: false, remainingGold: currentGold, reason: 'INSUFFICIENT_MATERIALS' };
  }
  consumeMaterials(stashItems, cost.materials);
  placed.level = nextLevel;
  return { ok: true, newLevel: nextLevel, remainingGold: currentGold - cost.gold };
}

export interface HideoutComfortSummary {
  totalComfort: number;
  decorCount: number;
  pavingCount: number;
  legendaryStatues: HideoutDecorId[];
}

export function calcHideoutComfort(state: HideoutState): HideoutComfortSummary {
  let totalComfort = 0;
  let decorCount = 0;
  const legendaryStatues: HideoutDecorId[] = [];

  for (const p of state.placements) {
    const entry = HIDEOUT_CATALOG_BY_ID[p.buildingId];
    totalComfort += entry.comfortScore;
    if (entry.category === 'decor') {
      decorCount += 1;
      if (entry.unlockBossDexId !== undefined) {
        legendaryStatues.push(p.buildingId as HideoutDecorId);
      }
    }
  }
  for (const pv of state.pavings) {
    totalComfort += HIDEOUT_CATALOG_BY_ID[pv.buildingId].comfortScore;
  }

  return {
    totalComfort,
    decorCount,
    pavingCount: state.pavings.length,
    legendaryStatues,
  };
}

/**
 * Settles idle ranch Pokémon resource output ONLY on a valid extraction (score >= 300).
 */
export function settleRanchProduction(
  state: HideoutState,
  ranchPokemon: readonly PokemonInstance[],
  extractionResult: ExtractionScoreResult,
): { settled: boolean; rewards: MaterialCost[]; reason?: string } {
  if (extractionResult.extractionTier === 'RunThrough') {
    return { settled: false, rewards: [], reason: 'RUN_THROUGH_NO_RANCH_PROGRESS' };
  }
  const ranchLevel = getFacilityLevel(state, 'ranch_pc');
  if (ranchLevel <= 0 || ranchPokemon.length === 0) {
    return { settled: false, rewards: [], reason: 'RANCH_NOT_ACTIVE' };
  }

  const maxWorkers = ranchLevel * 2;
  const activeWorkers = ranchPokemon.slice(0, maxWorkers);
  const rewardsMap: Record<string, number> = {};

  for (const mon of activeWorkers) {
    const sp = getSpecies(mon.dexId);
    const itemId = sp.types.includes('Grass') || sp.types.includes('Bug')
      ? 'mat_emerald_wood'
      : sp.types.includes('Rock') || sp.types.includes('Ground')
        ? 'mat_ore'
        : 'oran_berry';
    rewardsMap[itemId] = (rewardsMap[itemId] ?? 0) + ranchLevel;
  }

  const rewards: MaterialCost[] = Object.entries(rewardsMap).map(([itemId, quantity]) => ({
    itemId,
    quantity,
  }));
  return { settled: true, rewards };
}

// ============================================================
// Workshop Crafting (Standard Supplies + 5 Boss Keycards)
// ============================================================

export interface CraftCheckResult {
  ok: boolean;
  reason?:
    | 'UNKNOWN_RECIPE'
    | 'WORKSHOP_NOT_BUILT'
    | 'WORKSHOP_LEVEL_TOO_LOW'
    | 'INSUFFICIENT_GOLD'
    | 'INSUFFICIENT_MATERIALS';
}

export function canCraftWorkshopRecipe(
  state: HideoutState,
  recipeId: string,
  stashItems: readonly GridItemPlacement[],
  currentGold: number,
): CraftCheckResult {
  const recipe = WORKSHOP_RECIPES_BY_ID[recipeId];
  if (!recipe) return { ok: false, reason: 'UNKNOWN_RECIPE' };

  const wsLevel = getFacilityLevel(state, 'workshop');
  if (wsLevel <= 0) return { ok: false, reason: 'WORKSHOP_NOT_BUILT' };
  if (wsLevel < recipe.requiredWorkshopLevel) {
    return { ok: false, reason: 'WORKSHOP_LEVEL_TOO_LOW' };
  }
  if (currentGold < recipe.goldCost) {
    return { ok: false, reason: 'INSUFFICIENT_GOLD' };
  }
  if (!hasMaterials(stashItems, recipe.materials)) {
    return { ok: false, reason: 'INSUFFICIENT_MATERIALS' };
  }
  return { ok: true };
}

export function craftWorkshopRecipe(
  state: HideoutState,
  recipeId: string,
  stashItems: GridItemPlacement[],
  currentGold: number,
): { ok: boolean; outputItemId?: string; outputQuantity?: number; remainingGold: number; reason?: string } {
  const check = canCraftWorkshopRecipe(state, recipeId, stashItems, currentGold);
  if (!check.ok) {
    return { ok: false, remainingGold: currentGold, reason: check.reason };
  }
  const recipe = WORKSHOP_RECIPES_BY_ID[recipeId]!;
  consumeMaterials(stashItems, recipe.materials);
  addItemToPlacements(stashItems, recipe.outputItemId, recipe.outputQuantity);
  return {
    ok: true,
    outputItemId: recipe.outputItemId,
    outputQuantity: recipe.outputQuantity,
    remainingGold: currentGold - recipe.goldCost,
  };
}
