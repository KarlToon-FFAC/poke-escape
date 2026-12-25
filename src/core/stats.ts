import type {
  BallKind,
  MoveSlot,
  PokemonInstance,
  SixStats,
  StatKey,
  StatusCondition,
} from './types';
import { getMove, getSpecies, type SpeciesTier } from './data';

export const STAT_KEYS: readonly StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;

export const ZERO_STATS: SixStats = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
export const ALL_31_IVS: SixStats = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

export const RESONANCE_MAP: Readonly<Record<number, number>> = {
  0: 0.0,
  1: 0.0,
  2: 0.02,
  3: 0.04,
  4: 0.06,
  5: 0.08,
  6: 0.1,
};

export interface PerfectTraitDef {
  stat: StatKey;
  cnName: string;
  summary: string;
}

export const PERFECT_TRAITS: Readonly<Record<StatKey, PerfectTraitDef>> = {
  hp: {
    stat: 'hp',
    cnName: '生机不息',
    summary: '每场战斗首次受致命伤时（当前 HP ≥ 40%），以 1 HP 锁血并获得 10% MaxHP 护盾。',
  },
  atk: {
    stat: 'atk',
    cnName: '破甲锐锋',
    summary: '物理招式无视目标 10% 有效物防，且物理最终伤害 +5%。',
  },
  def: {
    stat: 'def',
    cnName: '磐石甲壳',
    summary: '受到的物理伤害最终 ×0.92，且免疫物理非必中要害。',
  },
  spa: {
    stat: 'spa',
    cnName: '灵能过载',
    summary: '特殊招式无视目标 10% 有效特防，且特殊最终伤害 +5%。',
  },
  spd: {
    stat: 'spd',
    cnName: '抗魔灵幕',
    summary: '受到的特殊伤害最终 ×0.92，且异常状态附加概率降低 25%。',
  },
  spe: {
    stat: 'spe',
    cnName: '疾风先机',
    summary: '同速必定先手（双方均为 Spe 31 时恢复 50/50）；速度高于目标时暴击率 +6%。',
  },
};

export interface NatureModifier {
  up?: Exclude<StatKey, 'hp'>;
  down?: Exclude<StatKey, 'hp'>;
}

export const NATURES: Readonly<Record<string, NatureModifier>> = {
  Hardy: {},
  Docile: {},
  Serious: {},
  Bashful: {},
  Quirky: {},
  Lonely: { up: 'atk', down: 'def' },
  Brave: { up: 'atk', down: 'spe' },
  Adamant: { up: 'atk', down: 'spa' },
  Naughty: { up: 'atk', down: 'spd' },
  Bold: { up: 'def', down: 'atk' },
  Relaxed: { up: 'def', down: 'spe' },
  Impish: { up: 'def', down: 'spa' },
  Lax: { up: 'def', down: 'spd' },
  Timid: { up: 'spe', down: 'atk' },
  Hasty: { up: 'spe', down: 'def' },
  Jolly: { up: 'spe', down: 'spa' },
  Naive: { up: 'spe', down: 'spd' },
  Modest: { up: 'spa', down: 'atk' },
  Mild: { up: 'spa', down: 'def' },
  Quiet: { up: 'spa', down: 'spe' },
  Rash: { up: 'spa', down: 'spd' },
  Calm: { up: 'spd', down: 'atk' },
  Gentle: { up: 'spd', down: 'def' },
  Sassy: { up: 'spd', down: 'spe' },
  Careful: { up: 'spd', down: 'spa' },
};

export const NATURE_NAMES = Object.keys(NATURES);

/** Mulberry32 deterministic PRNG in [0, 1). */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 0-31 IV four-tier strong multiplier (strictly matches verify_numbers.py).
 */
export function ivMultiplier(iv: number): number {
  const clamped = Math.max(0, Math.min(31, Math.floor(iv)));
  if (clamped <= 15) return Number((0.82 + clamped * 0.008).toFixed(4));
  if (clamped <= 25) return Number((0.95 + (clamped - 16) * (0.12 / 9)).toFixed(4));
  if (clamped <= 30) return Number((1.09 + (clamped - 26) * 0.0225).toFixed(4));
  return 1.25;
}

/**
 * Base stat compression formula: B_comp(B) = 25 + 1.15 * B^0.82.
 */
export function compressedBase(base: number): number {
  return 25 + 1.15 * Math.pow(base, 0.82);
}

export function countPerfectIVs(ivs: SixStats): number {
  let count = 0;
  for (const key of STAT_KEYS) {
    if (ivs[key] === 31) count += 1;
  }
  return count;
}

export function countHighIVs(ivs: SixStats, threshold = 26): number {
  let count = 0;
  for (const key of STAT_KEYS) {
    if (ivs[key] >= threshold) count += 1;
  }
  return count;
}

export function getActivePerfectTraits(ivs: SixStats): PerfectTraitDef[] {
  const traits: PerfectTraitDef[] = [];
  for (const key of STAT_KEYS) {
    if (ivs[key] === 31) {
      traits.push(PERFECT_TRAITS[key]);
    }
  }
  return traits;
}

export function getNatureMultipliers(nature: string): SixStats {
  const mod = NATURES[nature] ?? {};
  const result: SixStats = { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 };
  if (mod.up) result[mod.up] = 1.1;
  if (mod.down) result[mod.down] = 0.9;
  return result;
}

export interface CalcStatsResult {
  stats: SixStats;
  total: number;
  vCount: number;
  resonanceMultiplier: number;
}

/**
 * Calculates final 6 stats at a given level with IV multiplier, base compression,
 * EVs, nature, and Multi-V Resonance (strictly matches verify_numbers.py).
 */
export function calcStats(
  baseStats: SixStats,
  ivs: SixStats,
  level = 50,
  evs: SixStats = ZERO_STATS,
  nature = 'Hardy',
): CalcStatsResult {
  const vCount = countPerfectIVs(ivs);
  const resonanceMultiplier = 1 + (RESONANCE_MAP[vCount] ?? 0);
  const natureMults = getNatureMultipliers(nature);

  const stats: SixStats = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  let total = 0;

  for (const key of STAT_KEYS) {
    const cb = compressedBase(baseStats[key]);
    const m = ivMultiplier(ivs[key]);
    const ev = evs[key];
    let raw: number;
    if (key === 'hp') {
      raw = ((2 * cb * m + ev / 4) * level) / 100 + level + 15;
    } else {
      raw = (((2 * cb * m + ev / 4) * level) / 100 + 10) * natureMults[key];
    }
    const finalVal = Math.floor(raw * resonanceMultiplier);
    stats[key] = finalVal;
    total += finalVal;
  }

  return { stats, total, vCount, resonanceMultiplier };
}

export interface CalcDamageParams {
  level: number;
  power: number;
  atk: number;
  targetDef: number;
  stab?: number;
  typeEff?: number;
  atk31?: boolean;
  def31?: boolean;
  itemMult?: number;
  shieldActive?: boolean;
  /** Random roll in [0.92, 1.00]; defaults to 0.96 to match verify_numbers.py deterministic samples. */
  randFactor?: number;
}

/**
 * Damage formula strictly aligned with verify_numbers.py.
 */
export function calcDamage(params: CalcDamageParams): number {
  const {
    level,
    power,
    atk,
    targetDef,
    stab = 1.5,
    typeEff = 1.0,
    atk31 = false,
    def31 = false,
    itemMult = 1.0,
    shieldActive = false,
    randFactor = 0.96,
  } = params;

  if (power <= 0 || typeEff <= 0) return 0;

  const effDef = Math.max(1, targetDef * (atk31 ? 0.9 : 1.0));
  const baseDmg = (((2 * level) / 5 + 2) * power * (atk / effDef)) / 50 + 2;
  const traitMult = (atk31 ? 1.05 : 1.0) * (def31 ? 0.92 : 1.0);
  const shieldMult = shieldActive ? 0.5 : 1.0;

  return Math.floor(baseDmg * stab * typeEff * traitMult * itemMult * shieldMult * randFactor);
}

/**
 * Builds Legendary Boss stats (strictly matches verify_numbers.py make_boss_stats).
 */
export function makeBossStats(
  baseStats: SixStats,
  level: number,
  hpMult: number,
  statPressure: number,
  players = 1,
): SixStats {
  const { stats } = calcStats(baseStats, ALL_31_IVS, level);
  const coopHp = 1 + 0.65 * Math.max(0, players - 1);
  return {
    hp: Math.floor(stats.hp * hpMult * coopHp),
    atk: Math.floor(stats.atk * statPressure),
    def: Math.floor(stats.def * statPressure),
    spa: Math.floor(stats.spa * statPressure),
    spd: Math.floor(stats.spd * statPressure),
    spe: stats.spe,
  };
}

/**
 * Temtem-style initial fertility calculation (GAME_DESIGN.md §3.4).
 */
export function calcInitialFertility(
  tier: SpeciesTier,
  ivs: SixStats,
  isShiny: boolean,
  isRescue = false,
): number {
  if (isRescue || tier === 'Legendary') return 0;
  const baseFert = tier === 'Low' ? 4 : tier === 'Mid' ? 3 : 2;
  const highVCount = countHighIVs(ivs, 26);
  return Math.max(1, baseFert - Math.floor(highVCount / 2) - (isShiny ? 1 : 0));
}

export function getStatusCatchMultiplier(status: StatusCondition): number {
  if (status === 'sleep' || status === 'freeze') return 2.0;
  if (status === 'poison' || status === 'paralysis' || status === 'burn') return 1.5;
  return 1.0;
}

export interface CatchProbabilityParams {
  baseCatchRate: number;
  currentHp: number;
  maxHp: number;
  ballMult: number;
  status?: StatusCondition;
  isAlpha?: boolean;
  isLegendaryBoss?: boolean;
  shieldBroken?: boolean;
}

/**
 * Capture probability formula aligned with GAME_DESIGN.md §3.5 & verify_numbers.py.
 */
export function calcCatchProbability(params: CatchProbabilityParams): number {
  const {
    baseCatchRate,
    currentHp,
    maxHp,
    ballMult,
    status = 'none',
    isAlpha = false,
    isLegendaryBoss = false,
    shieldBroken = false,
  } = params;

  if (ballMult >= 255) return 1.0;

  const safeMax = Math.max(1, maxHp);
  const hpRatio = Math.max(0, Math.min(1, currentHp / safeMax));
  const hpFactor = (3 - 2 * hpRatio) / 3;
  const statusMult = getStatusCatchMultiplier(status);

  let raw: number;
  if (isLegendaryBoss) {
    const weakMod = shieldBroken ? 2.5 : 0.5;
    raw = hpFactor * (baseCatchRate / 255) * ballMult * statusMult * weakMod;
  } else {
    const alphaMult = isAlpha ? 0.65 : 1.0;
    raw = hpFactor * (baseCatchRate / 255) * ballMult * statusMult * alphaMult;
  }

  return Math.max(0.02, Math.min(0.98, raw));
}

export interface GenerateWildPokemonOptions {
  dexId: number;
  level: number;
  instanceId?: string;
  isAlpha?: boolean;
  isHighRiskZone?: boolean;
  dangerPhase?: 0 | 1 | 2 | 3 | 4;
  forceShiny?: boolean;
  forcedIvs?: SixStats;
  forcedNature?: string;
  caughtWithBall?: BallKind | null;
  caughtInCurrentRun?: boolean;
  rng?: () => number;
}

export interface GeneratedPokemonResult {
  pokemon: PokemonInstance;
  stats: SixStats;
  initialFertility: number;
}

function buildMoveSlots(learnset: readonly string[]): [MoveSlot?, MoveSlot?, MoveSlot?, MoveSlot?] {
  const picked = learnset.slice(0, 4).map((moveId): MoveSlot => {
    const def = getMove(moveId);
    return { moveId: def.moveId, currentPp: def.maxPp, maxPp: def.maxPp };
  });
  return [picked[0], picked[1], picked[2], picked[3]];
}

/**
 * Generates a wild Pokémon instance with shiny roll, guaranteed high IVs on shiny
 * (4 stats >= 28 with >= 2 at 31, remaining 2 >= 20), and initial fertility.
 */
export function generateWildPokemon(options: GenerateWildPokemonOptions): GeneratedPokemonResult {
  const rng = options.rng ?? Math.random;
  const species = getSpecies(options.dexId);
  const isAlpha = Boolean(options.isAlpha);

  // Shiny roll: 1/1024 base, 1/512 in Tier 3 / Boss / Alpha, x1.5 in Phase 4
  let shinyProb = options.isHighRiskZone || isAlpha || species.tier === 'Legendary' ? 1 / 512 : 1 / 1024;
  if (options.dangerPhase === 4) {
    shinyProb *= 1.5;
  }
  const isShiny = options.forceShiny !== undefined ? options.forceShiny : rng() < shinyProb;

  let ivs: SixStats;
  if (options.forcedIvs) {
    ivs = { ...options.forcedIvs };
  } else if (isShiny) {
    // Shiny guaranteed high IVs: 4 stats >= 28 (at least 2 forced to 31), remaining 2 >= 20
    const keys = [...STAT_KEYS];
    for (let i = keys.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = keys[i]!;
      keys[i] = keys[j]!;
      keys[j] = tmp;
    }
    const generated: SixStats = { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 };
    // First 2 keys -> 31
    generated[keys[0]!] = 31;
    generated[keys[1]!] = 31;
    // Next 2 keys -> 28..31
    generated[keys[2]!] = 28 + Math.floor(rng() * 4);
    generated[keys[3]!] = 28 + Math.floor(rng() * 4);
    // Remaining 2 keys -> 20..31
    generated[keys[4]!] = 20 + Math.floor(rng() * 12);
    generated[keys[5]!] = 20 + Math.floor(rng() * 12);
    ivs = generated;
  } else {
    ivs = {
      hp: Math.floor(rng() * 32),
      atk: Math.floor(rng() * 32),
      def: Math.floor(rng() * 32),
      spa: Math.floor(rng() * 32),
      spd: Math.floor(rng() * 32),
      spe: Math.floor(rng() * 32),
    };
    // Alpha guarantees at least 2 stats >= 26
    if (isAlpha) {
      const k1 = STAT_KEYS[Math.floor(rng() * 6)]!;
      let k2 = STAT_KEYS[Math.floor(rng() * 6)]!;
      if (k2 === k1) k2 = STAT_KEYS[(STAT_KEYS.indexOf(k1) + 1) % 6]!;
      ivs[k1] = Math.max(ivs[k1], 26 + Math.floor(rng() * 6));
      ivs[k2] = Math.max(ivs[k2], 26 + Math.floor(rng() * 6));
    }
  }

  const nature = options.forcedNature ?? NATURE_NAMES[Math.floor(rng() * NATURE_NAMES.length)]!;
  const evs: SixStats = { ...ZERO_STATS };
  const { stats } = calcStats(species.baseStats, ivs, options.level, evs, nature);
  const initialFertility = calcInitialFertility(species.tier, ivs, isShiny, false);

  const pokemon: PokemonInstance = {
    instanceId: options.instanceId ?? `pkmn_${options.dexId}_${Math.floor(rng() * 1e9)}`,
    dexId: options.dexId,
    level: options.level,
    exp: 0,
    ivs,
    evs,
    nature,
    isShiny,
    isAlpha,
    currentHp: stats.hp,
    maxHp: stats.hp,
    statusCondition: 'none',
    moves: buildMoveSlots(species.learnset),
    heldItemId: null,
    caughtWithBall: options.caughtWithBall ?? null,
    caughtInCurrentRun: options.caughtInCurrentRun ?? false,
  };

  return { pokemon, stats, initialFertility };
}
