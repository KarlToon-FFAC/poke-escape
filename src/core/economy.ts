import {
  SAVE_SCHEMA_VERSION,
  type ExtractionScoreResult,
  type GridItemPlacement,
  type HideoutMerchantId,
  type HideoutState,
  type PokemonInstance,
  type SaveData,
  type SixStats,
} from './types';
import { getItemDef, getSpecies, type MaterialCost } from './data';
import {
  calcInitialFertility,
  calcStats,
  countHighIVs,
  generateWildPokemon,
  STAT_KEYS,
} from './stats';
import {
  addItemToPlacements,
  consumeMaterials,
  getActiveMerchants,
  hasMaterials,
} from './hideout';

// ============================================================
// 1. Extraction Score & 3-Tier Valid Extraction Thresholds
// ============================================================

export interface ExtractionScoreInput {
  exploredZoneIds: string[];
  defeatedNormalCount: number;
  defeatedEliteCount: number;
  defeatedBossCount: number;
  capturedNormalCount: number;
  capturedRareHighIvCount: number;
  capturedShinyCount: number;
  lootScore: number;
  rescuedCaseCount: number;
}

/**
 * Computes Extraction Score and tier (GAME_DESIGN.md §2.7).
 * Caps: explored zones <= 5 (max 200), normal kills <= 10 (max 250).
 * Thresholds: <300 RunThrough, 300-599 ValidBasic, 600-999 ValidHigh, >=1000 ValidMaster.
 */
export function calculateExtractionScore(input: ExtractionScoreInput): ExtractionScoreResult {
  const uniqueZones = Array.from(new Set(input.exploredZoneIds));
  const exploreScore = Math.min(5, uniqueZones.length) * 40;
  const normalKillScore = Math.min(10, Math.max(0, input.defeatedNormalCount)) * 25;
  const eliteKillScore = Math.max(0, input.defeatedEliteCount) * 70;
  const bossKillScore = Math.max(0, input.defeatedBossCount) * 180;
  const capturedScore =
    Math.max(0, input.capturedNormalCount) * 45 +
    Math.max(0, input.capturedRareHighIvCount) * 90 +
    Math.max(0, input.capturedShinyCount) * 200;
  const lootScore = Math.max(0, input.lootScore);
  const rescueScore = Math.max(0, input.rescuedCaseCount) * 250;

  const totalScore =
    exploreScore +
    normalKillScore +
    eliteKillScore +
    bossKillScore +
    capturedScore +
    lootScore +
    rescueScore;

  let extractionTier: ExtractionScoreResult['extractionTier'];
  if (totalScore >= 1000) extractionTier = 'ValidMaster';
  else if (totalScore >= 600) extractionTier = 'ValidHigh';
  else if (totalScore >= 300) extractionTier = 'ValidBasic';
  else extractionTier = 'RunThrough';

  return {
    exploredZoneIds: uniqueZones,
    defeatedNormalCount: input.defeatedNormalCount,
    defeatedEliteCount: input.defeatedEliteCount,
    defeatedBossCount: input.defeatedBossCount,
    capturedScore,
    lootScore,
    rescuedCaseCount: input.rescuedCaseCount,
    totalScore,
    extractionTier,
  };
}

// ============================================================
// 2. Four Merchants, Trust Levels (Lv.1-Lv.4), Buy/Sell/Barter
// ============================================================

export interface MerchantStockEntry {
  itemId: string;
  requiredTrustLevel: 1 | 2 | 3 | 4;
  barterCost?: readonly MaterialCost[];
}

export interface MerchantConfig {
  merchantId: HideoutMerchantId;
  cnName: string;
  role: string;
  preferredSellItems: readonly string[];
  stock: readonly MerchantStockEntry[];
}

export const MERCHANT_TRUST_THRESHOLDS: Readonly<Record<1 | 2 | 3 | 4, number>> = {
  1: 0,
  2: 300,
  3: 800,
  4: 1600,
};

export const MERCHANTS_CATALOG: Readonly<Record<HideoutMerchantId, MerchantConfig>> = {
  merchant_akai: {
    merchantId: 'merchant_akai',
    cnName: '护林员·阿凯',
    role: '基础补给与背包扩容',
    preferredSellItems: ['mat_emerald_wood', 'oran_berry'],
    stock: [
      { itemId: 'poke_ball', requiredTrustLevel: 1 },
      { itemId: 'potion', requiredTrustLevel: 1 },
      { itemId: 'antidote', requiredTrustLevel: 1 },
      { itemId: 'great_ball', requiredTrustLevel: 2 },
      { itemId: 'super_potion', requiredTrustLevel: 2 },
      { itemId: 'ultra_ball', requiredTrustLevel: 3 },
      { itemId: 'full_restore', requiredTrustLevel: 3 },
      { itemId: 'revive_shard', requiredTrustLevel: 3 },
      { itemId: 'heavy_ball', requiredTrustLevel: 4 },
      { itemId: 'timer_ball', requiredTrustLevel: 4 },
    ],
  },
  merchant_mei: {
    merchantId: 'merchant_mei',
    cnName: '古董收藏家·梅姨',
    role: '大金变现、进化石与携带道具',
    preferredSellItems: ['nugget', 'star_piece', 'ancient_fossil'],
    stock: [
      { itemId: 'fire_stone', requiredTrustLevel: 2 },
      { itemId: 'water_stone', requiredTrustLevel: 2 },
      { itemId: 'thunder_stone', requiredTrustLevel: 2 },
      { itemId: 'leaf_stone', requiredTrustLevel: 2 },
      { itemId: 'focus_sash', requiredTrustLevel: 3 },
      { itemId: 'leftovers', requiredTrustLevel: 3 },
      { itemId: 'life_orb', requiredTrustLevel: 4 },
    ],
  },
  merchant_tieshan: {
    merchantId: 'merchant_tieshan',
    cnName: '战术教官·铁山',
    role: '脱战保命道具与技能机 TM',
    preferredSellItems: ['mat_alpha_trophy'],
    stock: [
      { itemId: 'smoke_bomb', requiredTrustLevel: 1 },
      { itemId: 'escape_rope', requiredTrustLevel: 1 },
      { itemId: 'eject_button', requiredTrustLevel: 2 },
      { itemId: 'tm_thunderbolt', requiredTrustLevel: 2 },
      { itemId: 'tm_ice_beam', requiredTrustLevel: 3 },
    ],
  },
  merchant_lin: {
    merchantId: 'merchant_lin',
    cnName: '基因研究员·林博士',
    role: '高危样本以物易物（严禁纯金币直售基因耗材）',
    preferredSellItems: ['mat_gene_sample', 'mat_alpha_trophy'],
    stock: [
      {
        itemId: 'gene_catalyst',
        requiredTrustLevel: 1,
        barterCost: [{ itemId: 'mat_gene_sample', quantity: 2 }],
      },
      {
        itemId: 'nature_stabilizer',
        requiredTrustLevel: 2,
        barterCost: [{ itemId: 'mat_gene_sample', quantity: 2 }, { itemId: 'mat_alpha_trophy', quantity: 1 }],
      },
      {
        itemId: 'gene_lock_single',
        requiredTrustLevel: 2,
        barterCost: [{ itemId: 'mat_gene_sample', quantity: 3 }],
      },
      {
        itemId: 'gene_lock_double',
        requiredTrustLevel: 3,
        barterCost: [{ itemId: 'mat_gene_sample', quantity: 4 }, { itemId: 'mat_energy_core', quantity: 1 }],
      },
    ],
  },
};

export function getMerchantTrustLevel(trustPoints: number): 1 | 2 | 3 | 4 {
  if (trustPoints >= MERCHANT_TRUST_THRESHOLDS[4]) return 4;
  if (trustPoints >= MERCHANT_TRUST_THRESHOLDS[3]) return 3;
  if (trustPoints >= MERCHANT_TRUST_THRESHOLDS[2]) return 2;
  return 1;
}

export function buyFromMerchant(params: {
  hideoutState: HideoutState;
  merchantId: HideoutMerchantId;
  trustPoints: number;
  itemId: string;
  quantity: number;
  gold: number;
  stashItems: GridItemPlacement[];
}): { ok: boolean; remainingGold: number; trustGained: number; reason?: string } {
  const { hideoutState, merchantId, trustPoints, itemId, quantity, gold, stashItems } = params;
  if (!getActiveMerchants(hideoutState).includes(merchantId)) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'MERCHANT_NOT_STATIONED' };
  }
  const itemDef = getItemDef(itemId);
  if (itemDef.noDirectGoldPurchase || itemDef.buyPrice === null) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'GOLD_PURCHASE_FORBIDDEN' };
  }
  const merchant = MERCHANTS_CATALOG[merchantId];
  const entry = merchant.stock.find((s) => s.itemId === itemId);
  if (!entry) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'ITEM_NOT_SOLD_HERE' };
  }
  if (entry.barterCost) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'BARTER_ONLY_ITEM' };
  }
  const trustLevel = getMerchantTrustLevel(trustPoints);
  if (trustLevel < entry.requiredTrustLevel) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'TRUST_LEVEL_TOO_LOW' };
  }
  const totalCost = itemDef.buyPrice * quantity;
  if (gold < totalCost) {
    return { ok: false, remainingGold: gold, trustGained: 0, reason: 'INSUFFICIENT_GOLD' };
  }
  addItemToPlacements(stashItems, itemId, quantity);
  return {
    ok: true,
    remainingGold: gold - totalCost,
    trustGained: Math.floor(totalCost / 100),
  };
}

export function barterWithMerchant(params: {
  hideoutState: HideoutState;
  merchantId: HideoutMerchantId;
  trustPoints: number;
  itemId: string;
  stashItems: GridItemPlacement[];
}): { ok: boolean; trustGained: number; reason?: string } {
  const { hideoutState, merchantId, trustPoints, itemId, stashItems } = params;
  if (!getActiveMerchants(hideoutState).includes(merchantId)) {
    return { ok: false, trustGained: 0, reason: 'MERCHANT_NOT_STATIONED' };
  }
  const merchant = MERCHANTS_CATALOG[merchantId];
  const entry = merchant.stock.find((s) => s.itemId === itemId);
  if (!entry || !entry.barterCost) {
    return { ok: false, trustGained: 0, reason: 'NO_BARTER_OFFER' };
  }
  if (getMerchantTrustLevel(trustPoints) < entry.requiredTrustLevel) {
    return { ok: false, trustGained: 0, reason: 'TRUST_LEVEL_TOO_LOW' };
  }
  if (!hasMaterials(stashItems, entry.barterCost)) {
    return { ok: false, trustGained: 0, reason: 'INSUFFICIENT_BARTER_ITEMS' };
  }
  consumeMaterials(stashItems, entry.barterCost);
  addItemToPlacements(stashItems, itemId, 1);
  return { ok: true, trustGained: 30 };
}

export function sellToMerchant(params: {
  hideoutState: HideoutState;
  merchantId: HideoutMerchantId;
  itemId: string;
  quantity: number;
  stashItems: GridItemPlacement[];
}): { ok: boolean; goldEarned: number; trustGained: number; reason?: string } {
  const { hideoutState, merchantId, itemId, quantity, stashItems } = params;
  if (!getActiveMerchants(hideoutState).includes(merchantId)) {
    return { ok: false, goldEarned: 0, trustGained: 0, reason: 'MERCHANT_NOT_STATIONED' };
  }
  const def = getItemDef(itemId);
  if (def.sellPrice <= 0) {
    return { ok: false, goldEarned: 0, trustGained: 0, reason: 'ITEM_NOT_SELLABLE' };
  }
  if (!consumeMaterials(stashItems, [{ itemId, quantity }])) {
    return { ok: false, goldEarned: 0, trustGained: 0, reason: 'INSUFFICIENT_ITEMS' };
  }
  const merchant = MERCHANTS_CATALOG[merchantId];
  const bonus = merchant.preferredSellItems.includes(itemId) ? 1.2 : 1.0;
  const goldEarned = Math.floor(def.sellPrice * quantity * bonus);
  return {
    ok: true,
    goldEarned,
    trustGained: Math.floor(goldEarned / 150),
  };
}

// ============================================================
// 3. Quests (8 Main Milestones + Daily Bounties)
// ============================================================

export interface QuestDef {
  questId: string;
  kind: 'main' | 'daily';
  title: string;
  merchantId: HideoutMerchantId;
  targetCount: number;
  rewardGold: number;
  rewardTrust: number;
  rewardItems: readonly MaterialCost[];
  safePocketUpgradeTo?: { width: number; height: number };
}

export interface QuestProgress {
  questId: string;
  currentCount: number;
  completed: boolean;
  claimed: boolean;
}

export const MAIN_QUESTS: readonly QuestDef[] = [
  { questId: 'Q01', kind: 'main', title: '初探微风草坪', merchantId: 'merchant_akai', targetCount: 1, rewardGold: 1500, rewardTrust: 100, rewardItems: [{ itemId: 'poke_ball', quantity: 5 }] },
  { questId: 'Q02', kind: 'main', title: '烟雾求生', merchantId: 'merchant_tieshan', targetCount: 1, rewardGold: 1200, rewardTrust: 120, rewardItems: [{ itemId: 'eject_button', quantity: 2 }] },
  { questId: 'Q03', kind: 'main', title: '交通协奏', merchantId: 'merchant_akai', targetCount: 1, rewardGold: 1800, rewardTrust: 120, rewardItems: [{ itemId: 'mat_precision_parts', quantity: 3 }] },
  { questId: 'Q04', kind: 'main', title: '青苔广场挑战', merchantId: 'merchant_tieshan', targetCount: 1, rewardGold: 2500, rewardTrust: 180, rewardItems: [{ itemId: 'ultra_ball', quantity: 3 }], safePocketUpgradeTo: { width: 3, height: 1 } },
  { questId: 'Q05', kind: 'main', title: '基因初探', merchantId: 'merchant_lin', targetCount: 1, rewardGold: 2000, rewardTrust: 180, rewardItems: [{ itemId: 'nature_stabilizer', quantity: 1 }] },
  { questId: 'Q06', kind: 'main', title: '刀尖护蛋', merchantId: 'merchant_lin', targetCount: 2, rewardGold: 2500, rewardTrust: 200, rewardItems: [{ itemId: 'gene_catalyst', quantity: 1 }] },
  { questId: 'Q07', kind: 'main', title: '绝境救援', merchantId: 'merchant_akai', targetCount: 1, rewardGold: 3000, rewardTrust: 250, rewardItems: [{ itemId: 'smoke_bomb', quantity: 2 }] },
  { questId: 'Q08', kind: 'main', title: '狂潮见证', merchantId: 'merchant_lin', targetCount: 1, rewardGold: 5000, rewardTrust: 350, rewardItems: [{ itemId: 'gene_lock_double', quantity: 1 }], safePocketUpgradeTo: { width: 2, height: 2 } },
] as const;

export const DAILY_BOUNTIES: readonly QuestDef[] = [
  { questId: 'D01', kind: 'daily', title: '每日生态清扫', merchantId: 'merchant_akai', targetCount: 5, rewardGold: 1000, rewardTrust: 80, rewardItems: [{ itemId: 'great_ball', quantity: 3 }] },
  { questId: 'D02', kind: 'daily', title: '每日古董寻宝', merchantId: 'merchant_mei', targetCount: 1, rewardGold: 1500, rewardTrust: 100, rewardItems: [{ itemId: 'super_potion', quantity: 3 }] },
  { questId: 'D03', kind: 'daily', title: '每日高危样本采集', merchantId: 'merchant_lin', targetCount: 1, rewardGold: 1200, rewardTrust: 120, rewardItems: [{ itemId: 'mat_gene_sample', quantity: 1 }] },
] as const;

export function updateQuestProgress(
  progress: QuestProgress,
  questDef: QuestDef,
  delta = 1,
): QuestProgress {
  if (progress.claimed) return progress;
  const nextCount = Math.min(questDef.targetCount, progress.currentCount + delta);
  return {
    ...progress,
    currentCount: nextCount,
    completed: nextCount >= questDef.targetCount,
  };
}

export function claimQuestReward(
  progress: QuestProgress,
  questDef: QuestDef,
  stashItems: GridItemPlacement[],
): { ok: boolean; rewardGold: number; rewardTrust: number; safePocketUpgradeTo?: { width: number; height: number }; reason?: string } {
  if (!progress.completed) {
    return { ok: false, rewardGold: 0, rewardTrust: 0, reason: 'QUEST_NOT_COMPLETED' };
  }
  if (progress.claimed) {
    return { ok: false, rewardGold: 0, rewardTrust: 0, reason: 'ALREADY_CLAIMED' };
  }
  progress.claimed = true;
  for (const item of questDef.rewardItems) {
    addItemToPlacements(stashItems, item.itemId, item.quantity);
  }
  return {
    ok: true,
    rewardGold: questDef.rewardGold,
    rewardTrust: questDef.rewardTrust,
    safePocketUpgradeTo: questDef.safePocketUpgradeTo,
  };
}

// ============================================================
// 4. Temtem-Style Strict Fertility Breeding & Anti-Run-Through Eggs
// ============================================================

export interface BreedingParent {
  pokemon: PokemonInstance;
  fertility: number;
  isRescuePokemon?: boolean;
}

export type EggTier = 'Normal' | 'High' | 'Master';

export interface PokemonEgg {
  eggId: string;
  dexId: number;
  tier: EggTier;
  requiredScore: 300 | 600 | 1000;
  requiredExtractions: 2 | 3 | 4;
  completedExtractions: number;
  /** Eggs are strictly forbidden from Safe Pocket and must occupy a party slot! */
  safePocketForbidden: true;
  inheritedIvs: SixStats;
  inheritedNature: string;
  childFertility: number;
  isShiny: boolean;
}

export interface BreedResult {
  ok: boolean;
  egg?: PokemonEgg;
  reason?: string;
}

export function breedPokemon(params: {
  father: BreedingParent;
  mother: BreedingParent;
  stashItems: GridItemPlacement[];
  useGeneLock?: 'none' | 'single' | 'double';
  useNatureStabilizer?: boolean;
  breedingLabLevel?: 1 | 2 | 3;
  rng?: () => number;
}): BreedResult {
  const {
    father,
    mother,
    stashItems,
    useGeneLock = 'none',
    useNatureStabilizer = false,
    breedingLabLevel = 1,
    rng = Math.random,
  } = params;

  const fatherSp = getSpecies(father.pokemon.dexId);
  const motherSp = getSpecies(mother.pokemon.dexId);

  if (fatherSp.tier === 'Legendary' || motherSp.tier === 'Legendary') {
    return { ok: false, reason: 'LEGENDARY_NON_BREEDABLE' };
  }
  if (father.isRescuePokemon || mother.isRescuePokemon) {
    return { ok: false, reason: 'RESCUE_POKEMON_NON_BREEDABLE' };
  }
  if (father.fertility <= 0 || mother.fertility <= 0) {
    return { ok: false, reason: 'INSUFFICIENT_FERTILITY' };
  }

  const requiredConsumables: MaterialCost[] = [{ itemId: 'gene_catalyst', quantity: 1 }];
  if (useGeneLock === 'single') requiredConsumables.push({ itemId: 'gene_lock_single', quantity: 1 });
  if (useGeneLock === 'double') requiredConsumables.push({ itemId: 'gene_lock_double', quantity: 1 });
  if (useNatureStabilizer) requiredConsumables.push({ itemId: 'nature_stabilizer', quantity: 1 });

  if (!hasMaterials(stashItems, requiredConsumables)) {
    return { ok: false, reason: 'MISSING_BREEDING_CONSUMABLES' };
  }
  consumeMaterials(stashItems, requiredConsumables);

  // Strict Temtem fertility inheritance: child = max(0, min(fatherBefore, motherBefore) - 1)
  const childFertility = Math.max(0, Math.min(father.fertility, mother.fertility) - 1);
  father.fertility -= 1;
  mother.fertility -= 1;

  // Inherit IVs
  const lockCount = useGeneLock === 'double' ? 2 : useGeneLock === 'single' ? 1 : 0;
  const sortedStats = [...STAT_KEYS].sort(
    (a, b) =>
      Math.max(father.pokemon.ivs[b], mother.pokemon.ivs[b]) -
      Math.max(father.pokemon.ivs[a], mother.pokemon.ivs[a]),
  );
  const lockedKeys = new Set(sortedStats.slice(0, lockCount));

  const inheritedIvs: SixStats = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  for (const key of STAT_KEYS) {
    if (lockedKeys.has(key)) {
      inheritedIvs[key] = Math.max(father.pokemon.ivs[key], mother.pokemon.ivs[key]);
    } else {
      const avg = Math.round((father.pokemon.ivs[key] + mother.pokemon.ivs[key]) / 2);
      const jitter = Math.floor(rng() * 5) - 2;
      inheritedIvs[key] = Math.max(0, Math.min(31, avg + jitter));
    }
  }

  // Lv.3 Breeding Lab bonus: 15% chance random +2 IV
  if (breedingLabLevel >= 3 && rng() < 0.15) {
    const bonusKey = STAT_KEYS[Math.floor(rng() * 6)]!;
    inheritedIvs[bonusKey] = Math.min(31, inheritedIvs[bonusKey] + 2);
  }

  const hasShinyParent = father.pokemon.isShiny || mother.pokemon.isShiny;
  const isShiny = rng() < (hasShinyParent ? 1 / 256 : 1 / 1024);

  const combinedHighVs = countHighIVs(father.pokemon.ivs, 26) + countHighIVs(mother.pokemon.ivs, 26);
  let tier: EggTier;
  let requiredScore: 300 | 600 | 1000;
  let requiredExtractions: 2 | 3 | 4;

  if (combinedHighVs >= 8 || hasShinyParent || isShiny) {
    tier = 'Master';
    requiredScore = 1000;
    requiredExtractions = 4;
  } else if (combinedHighVs >= 4) {
    tier = 'High';
    requiredScore = 600;
    requiredExtractions = 3;
  } else {
    tier = 'Normal';
    requiredScore = 300;
    requiredExtractions = 2;
  }

  const egg: PokemonEgg = {
    eggId: `egg_${mother.pokemon.dexId}_${Math.floor(rng() * 1e9)}`,
    dexId: mother.pokemon.dexId,
    tier,
    requiredScore,
    requiredExtractions,
    completedExtractions: 0,
    safePocketForbidden: true,
    inheritedIvs,
    inheritedNature: useNatureStabilizer ? mother.pokemon.nature : father.pokemon.nature,
    childFertility,
    isShiny,
  };

  return { ok: true, egg };
}

/**
 * Advances hatching ONLY for eggs carried in active party slots (1-6)
 * AND ONLY when extraction score meets each egg's required threshold.
 * RunThrough (<300) NEVER advances any egg!
 */
export function advancePartyEggsOnExtraction(
  partyEggs: PokemonEgg[],
  extractionResult: ExtractionScoreResult,
  rng: () => number = Math.random,
): { remainingEggs: PokemonEgg[]; hatched: Array<{ pokemon: PokemonInstance; fertility: number }> } {
  const remainingEggs: PokemonEgg[] = [];
  const hatched: Array<{ pokemon: PokemonInstance; fertility: number }> = [];

  for (const egg of partyEggs) {
    if (
      extractionResult.extractionTier !== 'RunThrough' &&
      extractionResult.totalScore >= egg.requiredScore
    ) {
      egg.completedExtractions += 1;
    }

    if (egg.completedExtractions >= egg.requiredExtractions) {
      const gen = generateWildPokemon({
        dexId: egg.dexId,
        level: 5,
        forceShiny: egg.isShiny,
        forcedIvs: egg.inheritedIvs,
        forcedNature: egg.inheritedNature,
        rng,
      });
      hatched.push({ pokemon: gen.pokemon, fertility: egg.childFertility });
    } else {
      remainingEggs.push(egg);
    }
  }

  return { remainingEggs, hatched };
}

// ============================================================
// 5. Bankruptcy Rescue Protocol (Anti-Softlock)
// ============================================================

export const RESCUE_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
export type RescueChoiceDexId = 19 | 16 | 10; // Rattata, Pidgey, Caterpie

export function canClaimBankruptcyRescue(params: {
  party: readonly PokemonInstance[];
  pcBox: readonly PokemonInstance[];
  gold: number;
  lastRescueAtMs: number | null;
  nowMs: number;
  manualZeroMonRequest?: boolean;
}): { ok: boolean; reason?: string } {
  const livingCount =
    params.party.filter((p) => p.currentHp > 0).length +
    params.pcBox.filter((p) => p.currentHp > 0).length;
  if (livingCount > 0) {
    return { ok: false, reason: 'STILL_HAS_LIVING_POKEMON' };
  }
  if (!params.manualZeroMonRequest && params.gold >= 500) {
    return { ok: false, reason: 'GOLD_ABOVE_THRESHOLD' };
  }
  if (
    params.lastRescueAtMs !== null &&
    params.nowMs - params.lastRescueAtMs < RESCUE_COOLDOWN_MS
  ) {
    return { ok: false, reason: 'RESCUE_COOLDOWN_ACTIVE' };
  }
  return { ok: true };
}

export function claimBankruptcyRescue(params: {
  choiceDexId: RescueChoiceDexId;
  party: PokemonInstance[];
  pcBox: readonly PokemonInstance[];
  stashItems: GridItemPlacement[];
  gold: number;
  lastRescueAtMs: number | null;
  nowMs: number;
  manualZeroMonRequest?: boolean;
}): {
  ok: boolean;
  rescuePokemon?: PokemonInstance;
  fertility: 0;
  isRescuePokemon: true;
  claimedAtMs?: number;
  reason?: string;
} {
  const check = canClaimBankruptcyRescue(params);
  if (!check.ok) {
    return { ok: false, fertility: 0, isRescuePokemon: true, reason: check.reason };
  }

  const fixedLowIvs: SixStats = { hp: 8, atk: 8, def: 8, spa: 8, spd: 8, spe: 8 };
  const sp = getSpecies(params.choiceDexId);
  const { stats } = calcStats(sp.baseStats, fixedLowIvs, 5);
  const gen = generateWildPokemon({
    dexId: params.choiceDexId,
    level: 5,
    instanceId: `rescue_${params.choiceDexId}_${params.nowMs}`,
    forceShiny: false,
    forcedIvs: fixedLowIvs,
    forcedNature: 'Hardy',
  });
  gen.pokemon.maxHp = stats.hp;
  gen.pokemon.currentHp = stats.hp;

  // Verify fertility is strictly 0
  const fert = calcInitialFertility(sp.tier, fixedLowIvs, false, true);
  if (fert !== 0) {
    throw new Error('Rescue Pokémon fertility must be 0');
  }

  params.party.push(gen.pokemon);
  addItemToPlacements(params.stashItems, 'poke_ball', 5);
  addItemToPlacements(params.stashItems, 'potion', 3);

  return {
    ok: true,
    rescuePokemon: gen.pokemon,
    fertility: 0,
    isRescuePokemon: true,
    claimedAtMs: params.nowMs,
  };
}

// ============================================================
// 6. LocalStorage Persistence (Injectable + Node/Vitest Fallback)
// ============================================================

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_SAVE_KEY = 'poke_escape_save_v1';

export function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function getDefaultStorage(): StorageLike {
  try {
    const maybeStorage = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (maybeStorage && typeof maybeStorage.getItem === 'function') {
      return maybeStorage;
    }
  } catch {
    // Fallback to in-memory storage in restricted environments
  }
  return createMemoryStorage();
}

/** Deterministic FNV-1a 32-bit hex checksum for SaveData integrity verification. */
export function computeSaveChecksum(payloadJson: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payloadJson.length; i += 1) {
    hash ^= payloadJson.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function saveGameData(
  save: Omit<SaveData, 'schemaVersion' | 'checksum'>,
  storage: StorageLike = getDefaultStorage(),
  key = DEFAULT_SAVE_KEY,
): SaveData {
  const payloadJson = JSON.stringify(save.payload);
  const fullSave: SaveData = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    updatedAt: save.updatedAt,
    profileId: save.profileId,
    checksum: computeSaveChecksum(payloadJson),
    payload: save.payload,
  };
  storage.setItem(key, JSON.stringify(fullSave));
  return fullSave;
}

export function loadGameData(
  storage: StorageLike = getDefaultStorage(),
  key = DEFAULT_SAVE_KEY,
): { ok: true; data: SaveData } | { ok: false; reason: string } {
  const raw = storage.getItem(key);
  if (!raw) return { ok: false, reason: 'SAVE_NOT_FOUND' };
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.schemaVersion !== SAVE_SCHEMA_VERSION) {
      return { ok: false, reason: 'SCHEMA_VERSION_MISMATCH' };
    }
    if (!parsed.payload || typeof parsed.checksum !== 'string') {
      return { ok: false, reason: 'MALFORMED_SAVE' };
    }
    const expected = computeSaveChecksum(JSON.stringify(parsed.payload));
    if (parsed.checksum !== expected) {
      return { ok: false, reason: 'CHECKSUM_MISMATCH' };
    }
    return { ok: true, data: parsed as SaveData };
  } catch {
    return { ok: false, reason: 'INVALID_JSON' };
  }
}
