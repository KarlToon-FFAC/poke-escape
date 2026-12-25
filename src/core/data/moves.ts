import type { PokemonType, StatusCondition } from '../types';

export type MoveCategory = 'physical' | 'special' | 'status';

export interface MoveDef {
  moveId: string;
  cnName: string;
  type: PokemonType;
  category: MoveCategory;
  power: number;
  accuracy: number;
  maxPp: number;
  priority: number;
  isAoe?: boolean;
  /** e.g. Psystrike calculates with user's SpA against target's physical Def. */
  hitsPhysicalDef?: boolean;
  statusEffect?: Exclude<StatusCondition, 'none'>;
  statusChance?: number;
  highCrit?: boolean;
  /** Leaves target with at least 1 HP (False Swipe). */
  falseSwipe?: boolean;
}

export const MOVES_LIST: readonly MoveDef[] = [
  // Normal
  { moveId: 'tackle', cnName: '撞击', type: 'Normal', category: 'physical', power: 40, accuracy: 100, maxPp: 35, priority: 0 },
  { moveId: 'quick_attack', cnName: '电光一闪', type: 'Normal', category: 'physical', power: 40, accuracy: 100, maxPp: 30, priority: 1 },
  { moveId: 'false_swipe', cnName: '点到为止', type: 'Normal', category: 'physical', power: 40, accuracy: 100, maxPp: 40, priority: 0, falseSwipe: true },
  { moveId: 'hyper_fang', cnName: '必杀门牙', type: 'Normal', category: 'physical', power: 80, accuracy: 90, maxPp: 15, priority: 0 },
  { moveId: 'body_slam', cnName: '泰山压顶', type: 'Normal', category: 'physical', power: 85, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'paralysis', statusChance: 0.3 },
  { moveId: 'double_edge', cnName: '舍身冲撞', type: 'Normal', category: 'physical', power: 100, accuracy: 100, maxPp: 15, priority: 0 },
  { moveId: 'hyper_beam', cnName: '破坏光线', type: 'Normal', category: 'special', power: 120, accuracy: 90, maxPp: 5, priority: 0 },
  { moveId: 'splash', cnName: '跃起', type: 'Normal', category: 'status', power: 0, accuracy: 100, maxPp: 40, priority: 0 },

  // Grass
  { moveId: 'vine_whip', cnName: '藤鞭', type: 'Grass', category: 'physical', power: 45, accuracy: 100, maxPp: 25, priority: 0 },
  { moveId: 'razor_leaf', cnName: '飞叶快刀', type: 'Grass', category: 'physical', power: 55, accuracy: 95, maxPp: 25, priority: 0, highCrit: true },
  { moveId: 'giga_drain', cnName: '终极吸取', type: 'Grass', category: 'special', power: 75, accuracy: 100, maxPp: 10, priority: 0 },
  { moveId: 'energy_ball', cnName: '能量球', type: 'Grass', category: 'special', power: 90, accuracy: 100, maxPp: 10, priority: 0 },
  { moveId: 'sleep_powder', cnName: '催眠粉', type: 'Grass', category: 'status', power: 0, accuracy: 75, maxPp: 15, priority: 0, statusEffect: 'sleep', statusChance: 1.0 },
  { moveId: 'spore', cnName: '蘑菇孢子', type: 'Grass', category: 'status', power: 0, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'sleep', statusChance: 1.0 },

  // Bug
  { moveId: 'bug_bite', cnName: '虫咬', type: 'Bug', category: 'physical', power: 60, accuracy: 100, maxPp: 20, priority: 0 },
  { moveId: 'x_scissor', cnName: '十字剪', type: 'Bug', category: 'physical', power: 80, accuracy: 100, maxPp: 15, priority: 0 },
  { moveId: 'bug_buzz', cnName: '虫鸣', type: 'Bug', category: 'special', power: 90, accuracy: 100, maxPp: 10, priority: 0 },

  // Poison
  { moveId: 'poison_sting', cnName: '毒针', type: 'Poison', category: 'physical', power: 35, accuracy: 100, maxPp: 35, priority: 0, statusEffect: 'poison', statusChance: 0.3 },
  { moveId: 'poison_jab', cnName: '毒击', type: 'Poison', category: 'physical', power: 80, accuracy: 100, maxPp: 20, priority: 0, statusEffect: 'poison', statusChance: 0.3 },
  { moveId: 'sludge_bomb', cnName: '污泥炸弹', type: 'Poison', category: 'special', power: 90, accuracy: 100, maxPp: 10, priority: 0, statusEffect: 'poison', statusChance: 0.3 },

  // Flying
  { moveId: 'wing_attack', cnName: '翅膀攻击', type: 'Flying', category: 'physical', power: 60, accuracy: 100, maxPp: 35, priority: 0 },
  { moveId: 'air_slash', cnName: '空气斩', type: 'Flying', category: 'special', power: 75, accuracy: 95, maxPp: 15, priority: 0 },
  { moveId: 'hurricane', cnName: '暴风', type: 'Flying', category: 'special', power: 105, accuracy: 80, maxPp: 10, priority: 0 },
  { moveId: 'brave_bird', cnName: '勇鸟猛攻', type: 'Flying', category: 'physical', power: 100, accuracy: 100, maxPp: 15, priority: 0 },

  // Electric
  { moveId: 'thunder_wave', cnName: '电磁波', type: 'Electric', category: 'status', power: 0, accuracy: 90, maxPp: 20, priority: 0, statusEffect: 'paralysis', statusChance: 1.0 },
  { moveId: 'thunder_shock', cnName: '电击', type: 'Electric', category: 'special', power: 40, accuracy: 100, maxPp: 30, priority: 0, statusEffect: 'paralysis', statusChance: 0.1 },
  { moveId: 'thunderbolt', cnName: '十万伏特', type: 'Electric', category: 'special', power: 90, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'paralysis', statusChance: 0.1 },
  { moveId: 'thunder_discharge', cnName: '雷鸣放电', type: 'Electric', category: 'special', power: 110, accuracy: 90, maxPp: 10, priority: 0, isAoe: true, statusEffect: 'paralysis', statusChance: 0.2 },

  // Fire
  { moveId: 'ember', cnName: '火花', type: 'Fire', category: 'special', power: 40, accuracy: 100, maxPp: 25, priority: 0, statusEffect: 'burn', statusChance: 0.1 },
  { moveId: 'flamethrower', cnName: '喷射火焰', type: 'Fire', category: 'special', power: 90, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'burn', statusChance: 0.1 },
  { moveId: 'flare_blitz', cnName: '闪焰冲锋', type: 'Fire', category: 'physical', power: 100, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'burn', statusChance: 0.1 },
  { moveId: 'heat_wave', cnName: '热风', type: 'Fire', category: 'special', power: 95, accuracy: 90, maxPp: 10, priority: 0, isAoe: true, statusEffect: 'burn', statusChance: 0.15 },

  // Water
  { moveId: 'water_gun', cnName: '水枪', type: 'Water', category: 'special', power: 40, accuracy: 100, maxPp: 25, priority: 0 },
  { moveId: 'waterfall', cnName: '攀瀑', type: 'Water', category: 'physical', power: 80, accuracy: 100, maxPp: 15, priority: 0 },
  { moveId: 'surf', cnName: '冲浪', type: 'Water', category: 'special', power: 90, accuracy: 100, maxPp: 15, priority: 0, isAoe: true },

  // Ice
  { moveId: 'ice_punch', cnName: '冰冻拳', type: 'Ice', category: 'physical', power: 75, accuracy: 100, maxPp: 15, priority: 0, statusEffect: 'freeze', statusChance: 0.1 },
  { moveId: 'ice_beam', cnName: '急冻光线', type: 'Ice', category: 'special', power: 90, accuracy: 100, maxPp: 10, priority: 0, statusEffect: 'freeze', statusChance: 0.1 },
  { moveId: 'blizzard', cnName: '暴风雪', type: 'Ice', category: 'special', power: 110, accuracy: 85, maxPp: 5, priority: 0, isAoe: true, statusEffect: 'freeze', statusChance: 0.15 },

  // Fighting
  { moveId: 'karate_chop', cnName: '空手劈', type: 'Fighting', category: 'physical', power: 55, accuracy: 100, maxPp: 25, priority: 0, highCrit: true },
  { moveId: 'brick_break', cnName: '劈瓦', type: 'Fighting', category: 'physical', power: 75, accuracy: 100, maxPp: 15, priority: 0 },
  { moveId: 'close_combat', cnName: '近身战', type: 'Fighting', category: 'physical', power: 105, accuracy: 100, maxPp: 5, priority: 0 },

  // Rock & Ground
  { moveId: 'rock_throw', cnName: '落岩', type: 'Rock', category: 'physical', power: 50, accuracy: 90, maxPp: 15, priority: 0 },
  { moveId: 'rock_slide', cnName: '岩崩', type: 'Rock', category: 'physical', power: 75, accuracy: 90, maxPp: 10, priority: 0, isAoe: true },
  { moveId: 'stone_edge', cnName: '尖石攻击', type: 'Rock', category: 'physical', power: 100, accuracy: 85, maxPp: 5, priority: 0, highCrit: true },
  { moveId: 'earthquake', cnName: '地震', type: 'Ground', category: 'physical', power: 100, accuracy: 100, maxPp: 10, priority: 0, isAoe: true },

  // Ghost
  { moveId: 'lick', cnName: '舌舔', type: 'Ghost', category: 'physical', power: 35, accuracy: 100, maxPp: 30, priority: 0, statusEffect: 'paralysis', statusChance: 0.3 },
  { moveId: 'shadow_ball', cnName: '暗影球', type: 'Ghost', category: 'special', power: 85, accuracy: 100, maxPp: 15, priority: 0 },

  // Psychic
  { moveId: 'confusion', cnName: '念力', type: 'Psychic', category: 'special', power: 50, accuracy: 100, maxPp: 25, priority: 0 },
  { moveId: 'psychic', cnName: '精神强念', type: 'Psychic', category: 'special', power: 90, accuracy: 100, maxPp: 10, priority: 0 },
  { moveId: 'psystrike', cnName: '精神击破', type: 'Psychic', category: 'special', power: 100, accuracy: 100, maxPp: 10, priority: 0, isAoe: true, hitsPhysicalDef: true },

  // Dragon
  { moveId: 'dragon_claw', cnName: '龙爪', type: 'Dragon', category: 'physical', power: 80, accuracy: 100, maxPp: 15, priority: 0 },
  { moveId: 'outrage', cnName: '逆鳞', type: 'Dragon', category: 'physical', power: 110, accuracy: 100, maxPp: 10, priority: 0 },
] as const;

export const MOVES_BY_ID: Readonly<Record<string, MoveDef>> = Object.fromEntries(
  MOVES_LIST.map((m) => [m.moveId, m]),
);

export function getMove(moveId: string): MoveDef {
  const move = MOVES_BY_ID[moveId];
  if (!move) {
    throw new Error(`Unknown moveId: ${moveId}`);
  }
  return move;
}
