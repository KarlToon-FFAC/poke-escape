import {
  ITEMS_BY_ID,
  SPECIES_BY_DEX,
  calcStats,
  generateWildPokemon,
  getMove,
  getSpecies,
  type BossTargetId,
  type FullItemDef,
  type FullSpeciesConfig,
} from '../../core';
import type {
  BossSpeciesId,
  GridItemPlacement,
  HideoutFacilityId,
  InventoryGrid,
  MoveSlot,
  PokemonInstance,
  PokemonType,
} from '../../core/types';
import { PMD_BY_DEX, getGenerationDir } from '../assets/pmdRegistry';
import { battleSpriteRelPath, type BattleSpriteSubdir } from '../../ui/battle/battleAssets';

/**
 * Maps legacy PMD dex IDs not present in the 39-species Gen 1 core table
 * onto valid core Gen 1 species so getSpecies() never throws.
 */
const LEGACY_DEX_FALLBACK: Readonly<Record<number, number>> = {
  4: 58,   // Charmander -> Growlithe (Fire)
  7: 60,   // Squirtle -> Poliwag (Water)
  54: 55,  // Psyduck -> Golduck (Water)
  133: 25, // Eevee -> Pikachu
};

export function normalizeCoreDexId(dexId: number): number {
  if (SPECIES_BY_DEX[dexId]) return dexId;
  return LEGACY_DEX_FALLBACK[dexId] ?? 25;
}

/**
 * Resolves a local PMD SpriteCollab walk-sheet dexId for ANY of the 39 core species,
 * so every captured Gen 1 Pokémon can patrol the Hideout camp without missing textures.
 */
const TYPE_TO_PMD_DEX: Readonly<Record<PokemonType, number>> = {
  Grass: 1,
  Poison: 43,
  Fire: 58,
  Water: 129,
  Electric: 25,
  Flying: 16,
  Normal: 143,
  Bug: 43,
  Fighting: 143,
  Rock: 143,
  Ground: 143,
  Psychic: 150,
  Ghost: 150,
  Ice: 144,
  Dragon: 146,
};

export function resolvePmdSpriteDexId(dexId: number): number {
  if (PMD_BY_DEX.has(dexId)) return dexId;
  const sp = SPECIES_BY_DEX[dexId];
  if (sp) {
    for (const t of sp.types) {
      const mapped = TYPE_TO_PMD_DEX[t];
      if (mapped && PMD_BY_DEX.has(mapped)) return mapped;
    }
  }
  return 25;
}

export function getSpeciesSafe(dexId: number): FullSpeciesConfig {
  return getSpecies(normalizeCoreDexId(dexId));
}

export function bossDexIdToTargetId(dexId: BossSpeciesId): BossTargetId {
  switch (dexId) {
    case 144:
      return 'articuno';
    case 145:
      return 'zapdos';
    case 146:
      return 'moltres';
    case 150:
      return 'mewtwo';
  }
}

/**
 * Gen 5 NDS pixel battle sprites from PokeAPI/sprites with automatic static & local fallback.
 */
export function getBattleSpriteUrls(
  dexId: number,
  side: 'front' | 'back',
  isShiny = false,
): { animated: string; staticPng: string; localFallback: string } {
  const pmdDex = resolvePmdSpriteDexId(dexId);
  const padded = String(pmdDex).padStart(4, '0');
  const viteBase = (import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '/');
  const animDir: BattleSpriteSubdir = isShiny ? (side === 'back' ? 'back-shiny' : 'front-shiny') : side;
  const staticDir: BattleSpriteSubdir = side === 'back' ? 'back-static' : 'front-static';
  return {
    animated: `${viteBase}assets/battle-sprites/${battleSpriteRelPath(dexId, animDir, 'gif')}`,
    staticPng: `${viteBase}assets/battle-sprites/${battleSpriteRelPath(dexId, staticDir, 'png')}`,
    localFallback: `${viteBase}assets/pmd/${getGenerationDir(pmdDex)}/${padded}/Walk-Anim.png`,
  };
}

const LEGACY_ITEM_ALIAS: Readonly<Record<string, string>> = {
  stardust: 'star_piece',
  sitrus_berry: 'oran_berry',
  hyper_potion: 'full_restore',
  rare_relic: 'ancient_fossil',
  ancient_core: 'mat_energy_core',
  key_frost_seal: 'key_articuno_seal',
  key_thunder_seal: 'key_zapdos_seal',
  key_flame_seal: 'key_moltres_seal',
  key_mewtwo_card: 'key_mewtwo_gene',
};

export function normalizeCoreItemId(itemId: string): string {
  if (ITEMS_BY_ID[itemId]) return itemId;
  return LEGACY_ITEM_ALIAS[itemId] ?? 'mat_emerald_wood';
}

export function getItemDefSafe(itemId: string): FullItemDef {
  const norm = normalizeCoreItemId(itemId);
  return ITEMS_BY_ID[norm] ?? ITEMS_BY_ID['mat_emerald_wood']!;
}

/**
 * Builds a real Gen 1 starter Pokémon backed by src/core/stats & src/core/data/moves.
 */
export function createStarterPokemon(dexId: number, level = 12, nickname?: string): PokemonInstance {
  const coreDex = normalizeCoreDexId(dexId);
  const sp = getSpecies(coreDex);
  const ivs = { hp: 26, atk: 26, def: 24, spa: 28, spd: 24, spe: 31 };
  const evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const nature = 'Hardy';
  const { stats } = calcStats(sp.baseStats, ivs, level, evs, nature);
  const moves = sp.learnset.slice(0, 4).map((moveId): MoveSlot => {
    const m = getMove(moveId);
    return { moveId, currentPp: m.maxPp, maxPp: m.maxPp };
  });

  return {
    instanceId: `starter_${coreDex}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    dexId: coreDex,
    nickname,
    level,
    exp: level * level * 10,
    ivs,
    evs,
    nature,
    isShiny: false,
    isAlpha: false,
    currentHp: stats.hp,
    maxHp: stats.hp,
    statusCondition: 'none',
    moves: [moves[0], moves[1], moves[2], moves[3]],
    heldItemId: null,
    caughtWithBall: 'poke',
    caughtInCurrentRun: false,
  };
}

/**
 * Migrates / validates any saved PokemonInstance so it always has real core species & valid moves.
 */
export function sanitizePokemonInstance(mon: PokemonInstance): PokemonInstance {
  const coreDex = normalizeCoreDexId(mon.dexId);
  const sp = getSpecies(coreDex);
  const { stats } = calcStats(sp.baseStats, mon.ivs, mon.level, mon.evs, mon.nature || 'Hardy');
  const validMoves: MoveSlot[] = [];
  for (const m of mon.moves) {
    if (!m) continue;
    try {
      const def = getMove(m.moveId);
      validMoves.push({
        moveId: m.moveId,
        currentPp: Math.min(def.maxPp, Math.max(0, m.currentPp)),
        maxPp: def.maxPp,
      });
    } catch {
      // skip invalid legacy move
    }
  }
  if (validMoves.length === 0) {
    for (const moveId of sp.learnset.slice(0, 4)) {
      const def = getMove(moveId);
      validMoves.push({ moveId, currentPp: def.maxPp, maxPp: def.maxPp });
    }
  }
  const maxHp = stats.hp;
  return {
    ...mon,
    dexId: coreDex,
    maxHp,
    currentHp: Math.min(maxHp, Math.max(0, mon.currentHp)),
    moves: [validMoves[0], validMoves[1], validMoves[2], validMoves[3]],
  };
}

export function healPartyFull(party: PokemonInstance[]): PokemonInstance[] {
  return party.map((mon) => {
    const clean = sanitizePokemonInstance(mon);
    const moves = clean.moves.map((m) => (m ? { ...m, currentPp: m.maxPp } : undefined)) as [
      MoveSlot?,
      MoveSlot?,
      MoveSlot?,
      MoveSlot?,
    ];
    return {
      ...clean,
      currentHp: clean.maxHp,
      statusCondition: 'none',
      moves,
    };
  });
}

export interface ExpGainSummary {
  expGained: number;
  levelUps: Array<{ instanceId: string; cnName: string; fromLevel: number; toLevel: number }>;
}

/**
 * Grants real EXP to alive party members after victory and recalculates stats on level-up.
 */
export function grantBattleExp(
  party: PokemonInstance[],
  defeatedEnemies: Array<{ dexId: number; level: number; isBoss: boolean; isElite: boolean }>,
): ExpGainSummary {
  let totalExp = 0;
  for (const e of defeatedEnemies) {
    const mult = e.isBoss ? 4.0 : e.isElite ? 1.8 : 1.0;
    totalExp += Math.round((e.level * 18 + 30) * mult);
  }
  const alive = party.filter((m) => m.currentHp > 0);
  if (alive.length === 0 || totalExp <= 0) {
    return { expGained: 0, levelUps: [] };
  }

  const perMonExp = Math.max(15, Math.round(totalExp / Math.max(1, alive.length * 0.7)));
  const levelUps: ExpGainSummary['levelUps'] = [];

  for (const mon of alive) {
    const fromLevel = mon.level;
    mon.exp += perMonExp;
    while (mon.level < 100 && mon.exp >= (mon.level + 1) * (mon.level + 1) * 10) {
      mon.level += 1;
    }
    if (mon.level > fromLevel) {
      const sp = getSpeciesSafe(mon.dexId);
      const { stats } = calcStats(sp.baseStats, mon.ivs, mon.level, mon.evs, mon.nature);
      const hpDelta = Math.max(0, stats.hp - mon.maxHp);
      mon.maxHp = stats.hp;
      mon.currentHp = Math.min(mon.maxHp, mon.currentHp + hpDelta);
      levelUps.push({
        instanceId: mon.instanceId,
        cnName: mon.nickname || sp.cnName,
        fromLevel,
        toLevel: mon.level,
      });
    }
  }

  return { expGained: perMonExp, levelUps };
}

const TALL_GRASS_POOL_BY_TIER: Readonly<Record<1 | 2 | 3, readonly number[]>> = {
  1: [16, 19, 10, 13, 43, 1, 25, 60],
  2: [25, 58, 55, 47, 67, 74, 92, 18, 12],
  3: [93, 123, 127, 59, 45, 76, 68, 143, 131],
};

export function rollTallGrassEncounter(
  riskTier: 1 | 2 | 3,
  rng: () => number = Math.random,
): { dexId: number; cnName: string; level: number; isElite: boolean } {
  const pool = TALL_GRASS_POOL_BY_TIER[riskTier];
  const dexId = pool[Math.floor(rng() * pool.length)] ?? 25;
  const sp = getSpecies(dexId);
  const baseLvl = riskTier === 1 ? 6 : riskTier === 2 ? 14 : 24;
  const level = baseLvl + Math.floor(rng() * 6);
  const isElite = riskTier >= 2 && rng() < 0.18;
  return { dexId, cnName: sp.cnName, level, isElite };
}

const CRATE_LOOT_BY_TIER: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: ['mat_emerald_wood', 'mat_iron_scrap', 'mat_ore', 'poke_ball', 'potion', 'oran_berry'],
  2: ['mat_iron_scrap', 'mat_ore', 'mat_ruin_slate', 'mat_precision_parts', 'great_ball', 'super_potion', 'nugget', 'mat_ice_crystal', 'mat_thunder_crystal'],
  3: ['mat_ruin_slate', 'mat_precision_parts', 'mat_energy_core', 'mat_ice_crystal', 'mat_thunder_crystal', 'mat_flame_crystal', 'ultra_ball', 'full_restore', 'star_piece', 'ancient_fossil'],
};

export function rollLootCrateDrops(
  baseItemId: string,
  riskTier: 1 | 2 | 3,
  activeBossDexIds: readonly BossSpeciesId[],
  rng: () => number = Math.random,
): Array<{ itemId: string; quantity: number; toSafePocket: boolean }> {
  const drops: Array<{ itemId: string; quantity: number; toSafePocket: boolean }> = [];
  const mainItem = normalizeCoreItemId(baseItemId);
  drops.push({ itemId: mainItem, quantity: riskTier === 3 ? 2 : 1, toSafePocket: false });

  const pool = CRATE_LOOT_BY_TIER[riskTier];
  const bonusMat = pool[Math.floor(rng() * pool.length)] ?? 'mat_emerald_wood';
  drops.push({ itemId: bonusMat, quantity: riskTier >= 2 ? 2 : 1, toSafePocket: false });

  if (riskTier >= 2 && rng() < (riskTier === 3 ? 0.42 : 0.25)) {
    const bossKeyByDex: Record<BossSpeciesId, string> = {
      144: 'key_articuno_seal',
      145: 'key_zapdos_seal',
      146: 'key_moltres_seal',
      150: 'key_mewtwo_gene',
    };
    const keyPool =
      activeBossDexIds.length > 0
        ? activeBossDexIds.map((d) => bossKeyByDex[d])
        : ['key_articuno_seal', 'key_zapdos_seal', 'key_moltres_seal', 'key_mewtwo_gene'];
    const keyId = keyPool[Math.floor(rng() * keyPool.length)] ?? 'key_articuno_seal';
    drops.push({ itemId: keyId, quantity: 1, toSafePocket: true });
  }

  return drops;
}

export function rollBattleVictoryLoot(
  enemies: Array<{ dexId: number; isBoss: boolean; isElite: boolean }>,
  rng: () => number = Math.random,
): Array<{ itemId: string; quantity: number }> {
  const drops: Array<{ itemId: string; quantity: number }> = [];
  for (const e of enemies) {
    if (e.isBoss) {
      const featherByBoss: Record<number, string> = {
        144: 'mat_articuno_feather',
        145: 'mat_zapdos_plume',
        146: 'mat_moltres_crest',
        150: 'mat_energy_core',
      };
      const trophy = featherByBoss[e.dexId] ?? 'mat_energy_core';
      drops.push({ itemId: trophy, quantity: 1 });
      drops.push({ itemId: 'mat_gene_sample', quantity: 1 });
      drops.push({ itemId: 'star_piece', quantity: 1 });
    } else if (e.isElite) {
      drops.push({ itemId: 'mat_alpha_trophy', quantity: 1 });
      drops.push({ itemId: rng() < 0.5 ? 'mat_ruin_slate' : 'mat_precision_parts', quantity: 1 });
    } else {
      const common = ['mat_emerald_wood', 'mat_iron_scrap', 'mat_ore', 'oran_berry'];
      drops.push({ itemId: common[Math.floor(rng() * common.length)]!, quantity: 1 });
    }
  }
  return drops;
}

export function createPlacement(itemId: string, quantity: number, index = 0): GridItemPlacement {
  const def = getItemDefSafe(itemId);
  return {
    uid: `item_${def.itemId}_${Date.now()}_${index}_${Math.floor(Math.random() * 1e5)}`,
    itemId: def.itemId,
    x: index % 6,
    y: Math.floor(index / 6),
    w: def.width,
    h: def.height,
    rotated: false,
    quantity,
    safePocketForbidden: def.safePocketForbidden,
  };
}

export function buildInventoryGrid(
  bagItems: GridItemPlacement[],
  safePocketItems: GridItemPlacement[],
  safePocketSize: { width: number; height: number } = { width: 2, height: 2 },
): InventoryGrid {
  return {
    width: 6,
    height: 6,
    items: bagItems,
    safePocket: {
      width: safePocketSize.width,
      height: safePocketSize.height,
      items: safePocketItems,
    },
  };
}

export type WorkerFacilityId = Extract<HideoutFacilityId, 'workshop' | 'ranch_pc' | 'training_ground'>;

export const WORKER_FACILITY_LABELS: Readonly<Record<WorkerFacilityId, { title: string; bubble: string }>> = {
  workshop: { title: '工坊制作助手', bubble: '⚒️ 锻造中' },
  ranch_pc: { title: '牧场生产助手', bubble: '🌾 采集' },
  training_ground: { title: '道场陪练助手', bubble: '💪 特训' },
};

/**
 * Generates starter PC Box companions so players can immediately test Party <-> PC swap
 * and Palworld-style Workshop worker assignment right out of the box!
 */
export function createStarterPcCompanions(): PokemonInstance[] {
  const growlithe = generateWildPokemon({ dexId: 58, level: 13, forcedIvs: { hp: 24, atk: 31, def: 22, spa: 26, spd: 20, spe: 28 } });
  const poliwag = generateWildPokemon({ dexId: 60, level: 12, forcedIvs: { hp: 25, atk: 20, def: 24, spa: 31, spd: 22, spe: 27 } });
  return [growlithe.pokemon, poliwag.pokemon];
}
