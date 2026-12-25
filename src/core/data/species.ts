import type { BossSpeciesId, SixStats, SpeciesConfig } from '../types';

export type SpeciesTier = 'Low' | 'Mid' | 'High' | 'Legendary';
export type HmAbility = 'Surf' | 'Fly' | 'RockSmash';

export interface FullSpeciesConfig extends SpeciesConfig {
  tier: SpeciesTier;
  hmAbilities: readonly HmAbility[];
  baseFertility: number;
  learnset: readonly string[];
  bossProfile?: {
    defaultLevel: number;
    hpMult: number;
    statPressure: number;
    shieldBreakPoints: number;
    singleMoveId: string;
    aoeMoveId: string;
    hitsPhysicalDef?: boolean;
  };
}

function s(hp: number, atk: number, def: number, spa: number, spd: number, spe: number): SixStats {
  return { hp, atk, def, spa, spd, spe };
}

export const SPECIES_LIST: readonly FullSpeciesConfig[] = [
  // --- Low (20): BST <= 425, Base Fertility 4 ---
  { dexId: 1, cnName: '妙蛙种子', types: ['Grass', 'Poison'], baseStats: s(45, 49, 49, 65, 65, 45), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 45, learnset: ['tackle', 'vine_whip', 'razor_leaf', 'sleep_powder'] },
  { dexId: 10, cnName: '绿毛虫', types: ['Bug'], baseStats: s(45, 30, 35, 20, 20, 45), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['tackle', 'bug_bite'] },
  { dexId: 12, cnName: '巴大蝶', types: ['Bug', 'Flying'], baseStats: s(60, 45, 50, 90, 80, 70), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 45, learnset: ['bug_buzz', 'air_slash', 'sleep_powder', 'confusion'] },
  { dexId: 13, cnName: '独角虫', types: ['Bug', 'Poison'], baseStats: s(40, 35, 30, 20, 20, 50), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['poison_sting', 'bug_bite'] },
  { dexId: 15, cnName: '大针蜂', types: ['Bug', 'Poison'], baseStats: s(65, 90, 40, 45, 80, 75), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 45, learnset: ['x_scissor', 'poison_jab', 'quick_attack', 'false_swipe'] },
  { dexId: 16, cnName: '波波', types: ['Normal', 'Flying'], baseStats: s(40, 45, 40, 35, 35, 56), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['tackle', 'quick_attack', 'wing_attack'] },
  { dexId: 19, cnName: '小拉达', types: ['Normal'], baseStats: s(30, 56, 35, 25, 35, 72), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['tackle', 'quick_attack', 'hyper_fang'] },
  { dexId: 20, cnName: '拉达', types: ['Normal'], baseStats: s(55, 81, 60, 50, 70, 97), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 127, learnset: ['hyper_fang', 'quick_attack', 'double_edge', 'false_swipe'] },
  { dexId: 25, cnName: '皮卡丘', types: ['Electric'], baseStats: s(35, 55, 40, 50, 50, 90), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 190, learnset: ['thunder_shock', 'quick_attack', 'thunder_wave', 'thunderbolt'] },
  { dexId: 43, cnName: '走路草', types: ['Grass', 'Poison'], baseStats: s(45, 50, 55, 75, 65, 30), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['vine_whip', 'giga_drain', 'sleep_powder', 'sludge_bomb'] },
  { dexId: 47, cnName: '派拉斯特', types: ['Bug', 'Grass'], baseStats: s(60, 95, 80, 60, 80, 30), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 75, learnset: ['x_scissor', 'spore', 'false_swipe', 'giga_drain'] },
  { dexId: 58, cnName: '卡蒂狗', types: ['Fire'], baseStats: s(55, 70, 45, 70, 50, 60), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 190, learnset: ['ember', 'quick_attack', 'flamethrower', 'flare_blitz'] },
  { dexId: 60, cnName: '蚊香蝌蚪', types: ['Water'], baseStats: s(40, 50, 40, 40, 40, 90), tier: 'Low', hmAbilities: ['Surf'], baseFertility: 4, baseCatchRate: 255, learnset: ['water_gun', 'body_slam', 'surf'] },
  { dexId: 67, cnName: '豪力', types: ['Fighting'], baseStats: s(80, 100, 70, 50, 60, 45), tier: 'Low', hmAbilities: ['RockSmash'], baseFertility: 4, baseCatchRate: 90, learnset: ['karate_chop', 'brick_break', 'rock_slide', 'close_combat'] },
  { dexId: 74, cnName: '小拳石', types: ['Rock', 'Ground'], baseStats: s(40, 80, 100, 30, 30, 20), tier: 'Low', hmAbilities: ['RockSmash'], baseFertility: 4, baseCatchRate: 255, learnset: ['tackle', 'rock_throw', 'rock_slide', 'earthquake'] },
  { dexId: 92, cnName: '鬼斯', types: ['Ghost', 'Poison'], baseStats: s(30, 35, 30, 100, 35, 80), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 190, learnset: ['lick', 'shadow_ball', 'sludge_bomb'] },
  { dexId: 93, cnName: '鬼斯通', types: ['Ghost', 'Poison'], baseStats: s(45, 50, 45, 115, 55, 95), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 90, learnset: ['shadow_ball', 'sludge_bomb', 'psychic'] },
  { dexId: 63, cnName: '凯西', types: ['Psychic'], baseStats: s(25, 20, 15, 105, 55, 90), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 200, learnset: ['confusion', 'tackle'] },
  { dexId: 64, cnName: '勇基拉', types: ['Psychic'], baseStats: s(40, 35, 30, 120, 70, 105), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 100, learnset: ['confusion', 'psychic', 'shadow_ball'] },
  { dexId: 129, cnName: '鲤鱼王', types: ['Water'], baseStats: s(20, 10, 55, 15, 20, 80), tier: 'Low', hmAbilities: [], baseFertility: 4, baseCatchRate: 255, learnset: ['splash', 'tackle'] },

  // --- Mid (11): 426 <= BST <= 505, Base Fertility 3 ---
  { dexId: 18, cnName: '大比鸟', types: ['Normal', 'Flying'], baseStats: s(83, 80, 75, 70, 70, 101), tier: 'Mid', hmAbilities: ['Fly'], baseFertility: 3, baseCatchRate: 45, learnset: ['quick_attack', 'wing_attack', 'air_slash', 'brave_bird'] },
  { dexId: 26, cnName: '雷丘', types: ['Electric'], baseStats: s(60, 90, 55, 90, 80, 110), tier: 'Mid', hmAbilities: [], baseFertility: 3, baseCatchRate: 75, learnset: ['thunderbolt', 'quick_attack', 'thunder_wave', 'brick_break'] },
  { dexId: 45, cnName: '霸王花', types: ['Grass', 'Poison'], baseStats: s(75, 80, 85, 110, 90, 50), tier: 'Mid', hmAbilities: [], baseFertility: 3, baseCatchRate: 45, learnset: ['energy_ball', 'sludge_bomb', 'giga_drain', 'sleep_powder'] },
  { dexId: 55, cnName: '哥达鸭', types: ['Water'], baseStats: s(80, 82, 78, 95, 80, 85), tier: 'Mid', hmAbilities: ['Surf'], baseFertility: 3, baseCatchRate: 75, learnset: ['surf', 'ice_beam', 'psychic', 'brick_break'] },
  { dexId: 57, cnName: '火爆猴', types: ['Fighting'], baseStats: s(65, 105, 60, 60, 70, 95), tier: 'Mid', hmAbilities: ['RockSmash'], baseFertility: 3, baseCatchRate: 75, learnset: ['brick_break', 'close_combat', 'rock_slide', 'earthquake'] },
  { dexId: 68, cnName: '怪力', types: ['Fighting'], baseStats: s(90, 130, 80, 65, 85, 55), tier: 'Mid', hmAbilities: ['RockSmash'], baseFertility: 3, baseCatchRate: 45, learnset: ['close_combat', 'brick_break', 'stone_edge', 'ice_punch'] },
  { dexId: 76, cnName: '隆隆岩', types: ['Rock', 'Ground'], baseStats: s(80, 120, 130, 55, 65, 45), tier: 'Mid', hmAbilities: ['RockSmash'], baseFertility: 3, baseCatchRate: 45, learnset: ['stone_edge', 'earthquake', 'rock_slide', 'double_edge'] },
  { dexId: 94, cnName: '耿鬼', types: ['Ghost', 'Poison'], baseStats: s(60, 65, 60, 130, 75, 110), tier: 'Mid', hmAbilities: [], baseFertility: 3, baseCatchRate: 45, learnset: ['shadow_ball', 'sludge_bomb', 'psychic', 'thunderbolt'] },
  { dexId: 65, cnName: '胡地', types: ['Psychic'], baseStats: s(55, 50, 45, 135, 95, 120), tier: 'Mid', hmAbilities: [], baseFertility: 3, baseCatchRate: 50, learnset: ['psychic', 'psystrike', 'shadow_ball', 'confusion'] },
  { dexId: 123, cnName: '飞天螳螂', types: ['Bug', 'Flying'], baseStats: s(70, 110, 80, 55, 80, 105), tier: 'Mid', hmAbilities: ['Fly'], baseFertility: 3, baseCatchRate: 45, learnset: ['x_scissor', 'wing_attack', 'false_swipe', 'quick_attack'] },
  { dexId: 127, cnName: '凯罗斯', types: ['Bug'], baseStats: s(65, 125, 100, 55, 70, 85), tier: 'Mid', hmAbilities: ['RockSmash'], baseFertility: 3, baseCatchRate: 45, learnset: ['x_scissor', 'close_combat', 'stone_edge', 'earthquake'] },

  // --- High (7): BST >= 510, Base Fertility 2 ---
  { dexId: 3, cnName: '妙蛙花', types: ['Grass', 'Poison'], baseStats: s(80, 82, 83, 100, 100, 80), tier: 'High', hmAbilities: [], baseFertility: 2, baseCatchRate: 45, learnset: ['energy_ball', 'sludge_bomb', 'giga_drain', 'sleep_powder'] },
  { dexId: 59, cnName: '风速狗', types: ['Fire'], baseStats: s(90, 110, 80, 100, 80, 95), tier: 'High', hmAbilities: [], baseFertility: 2, baseCatchRate: 75, learnset: ['flare_blitz', 'flamethrower', 'quick_attack', 'double_edge'] },
  { dexId: 62, cnName: '蚊香泳士', types: ['Water', 'Fighting'], baseStats: s(90, 95, 95, 70, 90, 70), tier: 'High', hmAbilities: ['Surf', 'RockSmash'], baseFertility: 2, baseCatchRate: 45, learnset: ['waterfall', 'close_combat', 'ice_punch', 'surf'] },
  { dexId: 130, cnName: '暴鲤龙', types: ['Water', 'Flying'], baseStats: s(95, 125, 79, 60, 100, 81), tier: 'High', hmAbilities: ['Surf'], baseFertility: 2, baseCatchRate: 45, learnset: ['waterfall', 'earthquake', 'ice_punch', 'double_edge'] },
  { dexId: 131, cnName: '拉普拉斯', types: ['Water', 'Ice'], baseStats: s(130, 85, 80, 85, 95, 60), tier: 'High', hmAbilities: ['Surf'], baseFertility: 2, baseCatchRate: 45, learnset: ['ice_beam', 'surf', 'thunderbolt', 'body_slam'] },
  { dexId: 143, cnName: '卡比兽', types: ['Normal'], baseStats: s(160, 110, 65, 65, 110, 30), tier: 'High', hmAbilities: ['RockSmash'], baseFertility: 2, baseCatchRate: 25, learnset: ['body_slam', 'double_edge', 'earthquake', 'ice_punch'] },
  { dexId: 149, cnName: '快龙', types: ['Dragon', 'Flying'], baseStats: s(91, 134, 95, 100, 100, 80), tier: 'High', hmAbilities: ['Fly', 'Surf'], baseFertility: 2, baseCatchRate: 45, learnset: ['outrage', 'dragon_claw', 'ice_punch', 'earthquake'] },

  // --- Legendary (4): Bosses, Base Fertility 0 (Non-breedable) ---
  {
    dexId: 144, cnName: '急冻鸟', types: ['Ice', 'Flying'], baseStats: s(90, 85, 100, 95, 125, 85),
    tier: 'Legendary', hmAbilities: ['Fly'], baseFertility: 0, baseCatchRate: 15,
    learnset: ['ice_beam', 'blizzard', 'hurricane', 'air_slash'],
    bossProfile: { defaultLevel: 52, hpMult: 3.2, statPressure: 1.15, shieldBreakPoints: 180, singleMoveId: 'ice_beam', aoeMoveId: 'blizzard' },
  },
  {
    dexId: 145, cnName: '闪电鸟', types: ['Electric', 'Flying'], baseStats: s(90, 90, 85, 125, 90, 100),
    tier: 'Legendary', hmAbilities: ['Fly'], baseFertility: 0, baseCatchRate: 15,
    learnset: ['thunderbolt', 'thunder_discharge', 'hurricane', 'air_slash'],
    bossProfile: { defaultLevel: 52, hpMult: 3.2, statPressure: 1.15, shieldBreakPoints: 180, singleMoveId: 'thunderbolt', aoeMoveId: 'thunder_discharge' },
  },
  {
    dexId: 146, cnName: '火焰鸟', types: ['Fire', 'Flying'], baseStats: s(90, 100, 90, 125, 85, 90),
    tier: 'Legendary', hmAbilities: ['Fly'], baseFertility: 0, baseCatchRate: 15,
    learnset: ['flamethrower', 'heat_wave', 'hurricane', 'air_slash'],
    bossProfile: { defaultLevel: 52, hpMult: 3.2, statPressure: 1.15, shieldBreakPoints: 180, singleMoveId: 'flamethrower', aoeMoveId: 'heat_wave' },
  },
  {
    dexId: 150, cnName: '超梦', types: ['Psychic'], baseStats: s(106, 110, 90, 154, 90, 130),
    tier: 'Legendary', hmAbilities: [], baseFertility: 0, baseCatchRate: 10,
    learnset: ['psychic', 'psystrike', 'shadow_ball', 'ice_beam'],
    bossProfile: { defaultLevel: 55, hpMult: 3.8, statPressure: 1.2, shieldBreakPoints: 240, singleMoveId: 'psychic', aoeMoveId: 'psystrike', hitsPhysicalDef: true },
  },
] as const;

export const SPECIES_BY_DEX: Readonly<Record<number, FullSpeciesConfig>> = Object.fromEntries(
  SPECIES_LIST.map((sp) => [sp.dexId, sp]),
);

export const LEGENDARY_BOSS_IDS: readonly BossSpeciesId[] = [144, 145, 146, 150] as const;

export function getSpecies(dexId: number): FullSpeciesConfig {
  const sp = SPECIES_BY_DEX[dexId];
  if (!sp) {
    throw new Error(`Unknown dexId: ${dexId}`);
  }
  return sp;
}

export function getBaseStatTotal(stats: SixStats): number {
  return stats.hp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe;
}
