// Battle static data for all 46 mapped aurora/roster species, moves, type chart, statuses, and items.
// Pure ES module (no DOM or asset imports) so it works identically in browser/Vite and Node unit tests.

export const TYPE_INFO = Object.freeze({
  normal: { label: '一般', short: '普', color: '#9aa0a6', dark: '#5e646a' },
  fire: { label: '火', short: '火', color: '#e85d35', dark: '#a33219' },
  water: { label: '水', short: '水', color: '#3b82d6', dark: '#1e4f91' },
  grass: { label: '草', short: '草', color: '#4caf50', dark: '#297030' },
  electric: { label: '电', short: '电', color: '#e5b31a', dark: '#997208' },
  ice: { label: '冰', short: '冰', color: '#58b8cc', dark: '#2f7c8c' },
  fighting: { label: '格斗', short: '斗', color: '#c44b3c', dark: '#80271d' },
  poison: { label: '毒', short: '毒', color: '#9c52b8', dark: '#642c7a' },
  ground: { label: '地面', short: '地', color: '#c79e54', dark: '#82632c' },
  flying: { label: '飞行', short: '飞', color: '#7ea6e0', dark: '#466ba6' },
  psychic: { label: '超能', short: '超', color: '#e05c8d', dark: '#962e56' },
  bug: { label: '虫', short: '虫', color: '#8ab029', dark: '#567013' },
  rock: { label: '岩石', short: '岩', color: '#a8965c', dark: '#6b5d33' },
  ghost: { label: '幽灵', short: '鬼', color: '#6b589c', dark: '#403363' },
  dragon: { label: '龙', short: '龙', color: '#5c52d6', dark: '#352d8c' },
  dark: { label: '恶', short: '恶', color: '#6b5c58', dark: '#3d3230' },
  steel: { label: '钢', short: '钢', color: '#8d9cb0', dark: '#546273' },
  fairy: { label: '妖精', short: '妖', color: '#d97eb8', dark: '#8f4775' },
});

export const EFF_CHART = Object.freeze({
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  electric: { water: 2, grass: 0.5, electric: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, grass: 0.5, electric: 2, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { grass: 2, electric: 0.5, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
});

export const CATEGORY_INFO = Object.freeze({
  physical: { label: '物理', short: '物', color: '#c85a32' },
  special: { label: '特殊', short: '特', color: '#3b73b8' },
  status: { label: '变化', short: '变', color: '#7a7f87' },
});

export const STATUS_INFO = Object.freeze({
  none: null,
  poison: { label: '中毒', short: '毒', color: '#9c52b8' },
  paralysis: { label: '麻痹', short: '麻', color: '#d49d11' },
  burn: { label: '灼伤', short: '灼', color: '#e04f2b' },
  sleep: { label: '睡眠', short: '眠', color: '#6b7a94' },
  freeze: { label: '冰冻', short: '冻', color: '#45a7c2' },
});

const mkMove = (id, name, type, category, power, accuracy, pp, extra = {}) => Object.freeze({
  id,
  name,
  type,
  category,
  power,
  accuracy,
  pp,
  maxPp: pp,
  priority: extra.priority || 0,
  isAoe: Boolean(extra.isAoe),
  friendlyFire: Boolean(extra.friendlyFire),
  hitsPhysicalDef: Boolean(extra.hitsPhysicalDef),
  statusEffect: extra.statusEffect || null,
  statusChance: extra.statusChance || 0,
  highCrit: Boolean(extra.highCrit),
  falseSwipe: Boolean(extra.falseSwipe),
  drainRatio: extra.drainRatio || 0,
  recoilRatio: extra.recoilRatio || 0,
  desc: extra.desc || '',
});

export const MOVES_DB = Object.freeze({
  // Normal
  tackle: mkMove('tackle', '撞击', 'normal', 'physical', 40, 100, 35, { desc: '用整个身体撞向对手。' }),
  quick_attack: mkMove('quick_attack', '电光一闪', 'normal', 'physical', 40, 100, 30, { priority: 1, desc: '先制攻击（优先度 +1）。' }),
  false_swipe: mkMove('false_swipe', '点到为止', 'normal', 'physical', 40, 100, 40, { falseSwipe: true, desc: '手下留情，至少给对手留 1 HP。' }),
  hyper_fang: mkMove('hyper_fang', '必杀门牙', 'normal', 'physical', 80, 90, 15, { desc: '用锋利门牙撕咬对手。' }),
  body_slam: mkMove('body_slam', '泰山压顶', 'normal', 'physical', 85, 100, 15, { statusEffect: 'paralysis', statusChance: 0.3, desc: '30% 概率使对手麻痹。' }),
  double_edge: mkMove('double_edge', '舍身冲撞', 'normal', 'physical', 100, 100, 15, { recoilRatio: 0.25, desc: '拼尽全力冲撞，自身承受少量反伤。' }),
  hyper_beam: mkMove('hyper_beam', '破坏光线', 'normal', 'special', 120, 90, 5, { desc: '发射强力光束造成巨额伤害。' }),
  splash: mkMove('splash', '跃起', 'normal', 'status', 0, 100, 40, { desc: '扑腾跃起，几乎什么都不会发生。' }),
  struggle: mkMove('struggle', '挣扎', 'normal', 'physical', 45, 100, 99, { recoilRatio: 0.25, desc: 'PP 耗尽后的最后手段，自身会受伤。' }),

  // Grass
  vine_whip: mkMove('vine_whip', '藤鞭', 'grass', 'physical', 45, 100, 25, { desc: '挥舞藤蔓抽打对手。' }),
  razor_leaf: mkMove('razor_leaf', '飞叶快刀', 'grass', 'physical', 55, 95, 25, { highCrit: true, desc: '容易击中要害。' }),
  giga_drain: mkMove('giga_drain', '终极吸取', 'grass', 'special', 75, 100, 10, { drainRatio: 0.5, desc: '回复造成伤害一半的 HP。' }),
  energy_ball: mkMove('energy_ball', '能量球', 'grass', 'special', 90, 100, 10, { desc: '凝聚自然能量发动攻击。' }),
  sleep_powder: mkMove('sleep_powder', '催眠粉', 'grass', 'status', 0, 75, 15, { statusEffect: 'sleep', statusChance: 1, desc: '撒出催眠粉末，使对手陷入睡眠。' }),
  spore: mkMove('spore', '蘑菇孢子', 'grass', 'status', 0, 100, 15, { statusEffect: 'sleep', statusChance: 1, desc: '必中催眠孢子，使对手陷入睡眠。' }),

  // Bug
  bug_bite: mkMove('bug_bite', '虫咬', 'bug', 'physical', 60, 100, 20, { desc: '用力啃咬对手。' }),
  x_scissor: mkMove('x_scissor', '十字剪', 'bug', 'physical', 80, 100, 15, { desc: '用镰刀或利爪交叉劈砍。' }),
  bug_buzz: mkMove('bug_buzz', '虫鸣', 'bug', 'special', 90, 100, 10, { desc: '释放刺耳音波震击对手。' }),

  // Poison
  poison_sting: mkMove('poison_sting', '毒针', 'poison', 'physical', 35, 100, 35, { statusEffect: 'poison', statusChance: 0.3, desc: '30% 概率使对手中毒。' }),
  poison_jab: mkMove('poison_jab', '毒击', 'poison', 'physical', 80, 100, 20, { statusEffect: 'poison', statusChance: 0.3, desc: '30% 概率使对手中毒。' }),
  sludge_bomb: mkMove('sludge_bomb', '污泥炸弹', 'poison', 'special', 90, 100, 10, { statusEffect: 'poison', statusChance: 0.3, desc: '30% 概率使对手中毒。' }),

  // Flying
  wing_attack: mkMove('wing_attack', '翅膀攻击', 'flying', 'physical', 60, 100, 35, { desc: '张开翅膀俯冲打击对手。' }),
  air_slash: mkMove('air_slash', '空气斩', 'flying', 'special', 75, 95, 15, { desc: '发射锐利风刃切割对手。' }),
  hurricane: mkMove('hurricane', '暴风', 'flying', 'special', 105, 80, 10, { desc: '卷起强烈暴风席卷对手。' }),
  brave_bird: mkMove('brave_bird', '勇鸟猛攻', 'flying', 'physical', 100, 100, 15, { recoilRatio: 0.25, desc: '高速俯冲猛攻，自身承受少量反伤。' }),

  // Electric
  thunder_wave: mkMove('thunder_wave', '电磁波', 'electric', 'status', 0, 90, 20, { statusEffect: 'paralysis', statusChance: 1, desc: '使对手麻痹并降低其速度。' }),
  thunder_shock: mkMove('thunder_shock', '电击', 'electric', 'special', 40, 100, 30, { statusEffect: 'paralysis', statusChance: 0.1, desc: '10% 概率使对手麻痹。' }),
  thunderbolt: mkMove('thunderbolt', '十万伏特', 'electric', 'special', 90, 100, 15, { statusEffect: 'paralysis', statusChance: 0.1, desc: '10% 概率使对手麻痹。' }),
  thunder_discharge: mkMove('thunder_discharge', '雷鸣放电', 'electric', 'special', 110, 90, 10, { isAoe: true, friendlyFire: true, statusEffect: 'paralysis', statusChance: 0.2, desc: '范围放电，多目标时会波及队友；20% 概率麻痹。' }),

  // Fire
  ember: mkMove('ember', '火花', 'fire', 'special', 40, 100, 25, { statusEffect: 'burn', statusChance: 0.1, desc: '10% 概率使对手灼伤。' }),
  flamethrower: mkMove('flamethrower', '喷射火焰', 'fire', 'special', 90, 100, 15, { statusEffect: 'burn', statusChance: 0.1, desc: '10% 概率使对手灼伤。' }),
  flare_blitz: mkMove('flare_blitz', '闪焰冲锋', 'fire', 'physical', 100, 100, 15, { statusEffect: 'burn', statusChance: 0.1, recoilRatio: 0.25, desc: '10% 概率灼伤，自身承受少量反伤。' }),
  heat_wave: mkMove('heat_wave', '热风', 'fire', 'special', 95, 90, 10, { isAoe: true, statusEffect: 'burn', statusChance: 0.15, desc: '攻击敌方全体；15% 概率灼伤。' }),

  // Water
  water_gun: mkMove('water_gun', '水枪', 'water', 'special', 40, 100, 25, { desc: '喷射水流攻击对手。' }),
  bubble_beam: mkMove('bubble_beam', '泡沫光线', 'water', 'special', 65, 100, 20, { desc: '发射大量泡沫光线冲击对手。' }),
  waterfall: mkMove('waterfall', '攀瀑', 'water', 'physical', 80, 100, 15, { desc: '顶着水柱猛烈撞向对手。' }),
  surf: mkMove('surf', '冲浪', 'water', 'special', 90, 100, 15, { isAoe: true, friendlyFire: true, desc: '范围巨浪攻击，多目标时会波及队友。' }),

  // Ice
  ice_punch: mkMove('ice_punch', '冰冻拳', 'ice', 'physical', 75, 100, 15, { statusEffect: 'freeze', statusChance: 0.1, desc: '10% 概率使对手冰冻。' }),
  ice_beam: mkMove('ice_beam', '急冻光线', 'ice', 'special', 90, 100, 10, { statusEffect: 'freeze', statusChance: 0.1, desc: '10% 概率使对手冰冻。' }),
  blizzard: mkMove('blizzard', '暴风雪', 'ice', 'special', 110, 85, 5, { isAoe: true, statusEffect: 'freeze', statusChance: 0.15, desc: '攻击敌方全体；15% 概率冰冻。' }),

  // Fighting
  karate_chop: mkMove('karate_chop', '空手劈', 'fighting', 'physical', 55, 100, 25, { highCrit: true, desc: '容易击中要害。' }),
  brick_break: mkMove('brick_break', '劈瓦', 'fighting', 'physical', 75, 100, 15, { desc: '挥动手刀击破防御。' }),
  close_combat: mkMove('close_combat', '近身战', 'fighting', 'physical', 105, 100, 5, { desc: '舍身贴近猛烈打击对手。' }),

  // Rock & Ground
  rock_throw: mkMove('rock_throw', '落岩', 'rock', 'physical', 50, 90, 15, { desc: '投掷石块砸向对手。' }),
  rock_slide: mkMove('rock_slide', '岩崩', 'rock', 'physical', 75, 90, 10, { isAoe: true, desc: '攻击敌方全体。' }),
  stone_edge: mkMove('stone_edge', '尖石攻击', 'rock', 'physical', 100, 85, 5, { highCrit: true, desc: '容易击中要害。' }),
  earthquake: mkMove('earthquake', '地震', 'ground', 'physical', 100, 100, 10, { isAoe: true, friendlyFire: true, desc: '范围地震，多目标时会波及队友。' }),

  // Ghost
  lick: mkMove('lick', '舌舔', 'ghost', 'physical', 35, 100, 30, { statusEffect: 'paralysis', statusChance: 0.3, desc: '30% 概率使对手麻痹。' }),
  shadow_ball: mkMove('shadow_ball', '暗影球', 'ghost', 'special', 85, 100, 15, { desc: '投掷黑影球攻击对手。' }),

  // Psychic
  confusion: mkMove('confusion', '念力', 'psychic', 'special', 50, 100, 25, { desc: '发射微弱念力攻击对手。' }),
  psychic: mkMove('psychic', '精神强念', 'psychic', 'special', 90, 100, 10, { desc: '发射强力念力冲击对手。' }),
  psystrike: mkMove('psystrike', '精神击破', 'psychic', 'special', 100, 100, 10, { isAoe: true, hitsPhysicalDef: true, desc: '范围攻击敌方全体，按目标物防结算。' }),

  // Dragon & Dark
  dragon_claw: mkMove('dragon_claw', '龙爪', 'dragon', 'physical', 80, 100, 15, { desc: '用锐利巨爪撕裂对手。' }),
  outrage: mkMove('outrage', '逆鳞', 'dragon', 'physical', 110, 100, 10, { desc: '暴怒横扫对手，威力强大。' }),
  bite: mkMove('bite', '咬住', 'dark', 'physical', 60, 100, 25, { desc: '用尖牙咬住对手发动攻击。' }),
});

const bs = (hp, atk, def, spa, spd, spe) => Object.freeze({ hp, atk, def, spa, spd, spe });
const sp = (slot, dexId, name, types, baseStats, tier, catchRate, learnset) => Object.freeze({
  slot,
  dexId,
  name,
  types: Object.freeze(types),
  baseStats,
  tier,
  catchRate,
  learnset: Object.freeze(learnset),
});

// Exact 1:1 order with aurora/roster/index.js ORDERED_SPECIES (46 species: 42 MVP + 4 extra PMD)
export const SPECIES_BY_SLOT = Object.freeze([
  sp(0, 4, '小火龙', ['fire'], bs(39, 52, 43, 60, 50, 65), 'Low', 45, ['ember', 'flamethrower', 'bite', 'tackle']),
  sp(1, 7, '杰尼龟', ['water'], bs(44, 48, 65, 50, 64, 43), 'Low', 45, ['water_gun', 'bubble_beam', 'confusion', 'tackle']),
  sp(2, 1, '妙蛙种子', ['grass', 'poison'], bs(45, 49, 49, 65, 65, 45), 'Low', 45, ['tackle', 'vine_whip', 'razor_leaf', 'sleep_powder']),
  sp(3, 16, '波波', ['normal', 'flying'], bs(40, 45, 40, 35, 35, 56), 'Low', 255, ['tackle', 'quick_attack', 'wing_attack']),
  sp(4, 3, '妙蛙花', ['grass', 'poison'], bs(80, 82, 83, 100, 100, 80), 'High', 45, ['energy_ball', 'sludge_bomb', 'giga_drain', 'sleep_powder']),
  sp(5, 10, '绿毛虫', ['bug'], bs(45, 30, 35, 20, 20, 45), 'Low', 255, ['tackle', 'bug_bite']),
  sp(6, 12, '巴大蝶', ['bug', 'flying'], bs(60, 45, 50, 90, 80, 70), 'Low', 45, ['bug_buzz', 'air_slash', 'sleep_powder', 'confusion']),
  sp(7, 13, '独角虫', ['bug', 'poison'], bs(40, 35, 30, 20, 20, 50), 'Low', 255, ['poison_sting', 'bug_bite']),
  sp(8, 15, '大针蜂', ['bug', 'poison'], bs(65, 90, 40, 45, 80, 75), 'Low', 45, ['x_scissor', 'poison_jab', 'quick_attack', 'false_swipe']),
  sp(9, 18, '大比鸟', ['normal', 'flying'], bs(83, 80, 75, 70, 70, 101), 'Mid', 45, ['quick_attack', 'wing_attack', 'air_slash', 'brave_bird']),
  sp(10, 19, '小拉达', ['normal'], bs(30, 56, 35, 25, 35, 72), 'Low', 255, ['tackle', 'quick_attack', 'hyper_fang']),
  sp(11, 20, '拉达', ['normal'], bs(55, 81, 60, 50, 70, 97), 'Low', 127, ['hyper_fang', 'quick_attack', 'double_edge', 'false_swipe']),
  sp(12, 25, '皮卡丘', ['electric'], bs(35, 55, 40, 50, 50, 90), 'Low', 190, ['thunder_shock', 'quick_attack', 'thunder_wave', 'thunderbolt']),
  sp(13, 26, '雷丘', ['electric'], bs(60, 90, 55, 90, 80, 110), 'Mid', 75, ['thunderbolt', 'quick_attack', 'thunder_wave', 'brick_break']),
  sp(14, 43, '走路草', ['grass', 'poison'], bs(45, 50, 55, 75, 65, 30), 'Low', 255, ['vine_whip', 'giga_drain', 'sleep_powder', 'sludge_bomb']),
  sp(15, 45, '霸王花', ['grass', 'poison'], bs(75, 80, 85, 110, 90, 50), 'Mid', 45, ['energy_ball', 'sludge_bomb', 'giga_drain', 'sleep_powder']),
  sp(16, 47, '派拉斯特', ['bug', 'grass'], bs(60, 95, 80, 60, 80, 30), 'Low', 75, ['x_scissor', 'spore', 'false_swipe', 'giga_drain']),
  sp(17, 54, '可达鸭', ['water'], bs(50, 52, 48, 65, 50, 55), 'Low', 190, ['water_gun', 'confusion', 'tackle', 'ice_beam']),
  sp(18, 55, '哥达鸭', ['water'], bs(80, 82, 78, 95, 80, 85), 'Mid', 75, ['surf', 'ice_beam', 'psychic', 'brick_break']),
  sp(19, 57, '火爆猴', ['fighting'], bs(65, 105, 60, 60, 70, 95), 'Mid', 75, ['brick_break', 'close_combat', 'rock_slide', 'earthquake']),
  sp(20, 58, '卡蒂狗', ['fire'], bs(55, 70, 45, 70, 50, 60), 'Low', 190, ['ember', 'quick_attack', 'flamethrower', 'flare_blitz']),
  sp(21, 59, '风速狗', ['fire'], bs(90, 110, 80, 100, 80, 95), 'High', 75, ['flare_blitz', 'flamethrower', 'quick_attack', 'double_edge']),
  sp(22, 60, '蚊香蝌蚪', ['water'], bs(40, 50, 40, 40, 40, 90), 'Low', 255, ['water_gun', 'body_slam', 'surf']),
  sp(23, 62, '蚊香泳士', ['water', 'fighting'], bs(90, 95, 95, 70, 90, 70), 'High', 45, ['waterfall', 'close_combat', 'ice_punch', 'surf']),
  sp(24, 63, '凯西', ['psychic'], bs(25, 20, 15, 105, 55, 90), 'Low', 200, ['confusion', 'tackle']),
  sp(25, 64, '勇基拉', ['psychic'], bs(40, 35, 30, 120, 70, 105), 'Low', 100, ['confusion', 'psychic', 'shadow_ball']),
  sp(26, 65, '胡地', ['psychic'], bs(55, 50, 45, 135, 95, 120), 'Mid', 50, ['psychic', 'psystrike', 'shadow_ball', 'confusion']),
  sp(27, 67, '豪力', ['fighting'], bs(80, 100, 70, 50, 60, 45), 'Low', 90, ['karate_chop', 'brick_break', 'rock_slide', 'close_combat']),
  sp(28, 68, '怪力', ['fighting'], bs(90, 130, 80, 65, 85, 55), 'Mid', 45, ['close_combat', 'brick_break', 'stone_edge', 'ice_punch']),
  sp(29, 74, '小拳石', ['rock', 'ground'], bs(40, 80, 100, 30, 30, 20), 'Low', 255, ['tackle', 'rock_throw', 'rock_slide', 'earthquake']),
  sp(30, 76, '隆隆岩', ['rock', 'ground'], bs(80, 120, 130, 55, 65, 45), 'Mid', 45, ['stone_edge', 'earthquake', 'rock_slide', 'double_edge']),
  sp(31, 92, '鬼斯', ['ghost', 'poison'], bs(30, 35, 30, 100, 35, 80), 'Low', 190, ['lick', 'shadow_ball', 'sludge_bomb']),
  sp(32, 93, '鬼斯通', ['ghost', 'poison'], bs(45, 50, 45, 115, 55, 95), 'Low', 90, ['shadow_ball', 'sludge_bomb', 'psychic']),
  sp(33, 94, '耿鬼', ['ghost', 'poison'], bs(60, 65, 60, 130, 75, 110), 'Mid', 45, ['shadow_ball', 'sludge_bomb', 'psychic', 'thunderbolt']),
  sp(34, 123, '飞天螳螂', ['bug', 'flying'], bs(70, 110, 80, 55, 80, 105), 'Mid', 45, ['x_scissor', 'wing_attack', 'false_swipe', 'quick_attack']),
  sp(35, 127, '凯罗斯', ['bug'], bs(65, 125, 100, 55, 70, 85), 'Mid', 45, ['x_scissor', 'close_combat', 'stone_edge', 'earthquake']),
  sp(36, 129, '鲤鱼王', ['water'], bs(20, 10, 55, 15, 20, 80), 'Low', 255, ['splash', 'tackle']),
  sp(37, 130, '暴鲤龙', ['water', 'flying'], bs(95, 125, 79, 60, 100, 81), 'High', 45, ['waterfall', 'earthquake', 'ice_punch', 'double_edge']),
  sp(38, 131, '拉普拉斯', ['water', 'ice'], bs(130, 85, 80, 85, 95, 60), 'High', 45, ['ice_beam', 'surf', 'thunderbolt', 'body_slam']),
  sp(39, 133, '伊布', ['normal'], bs(55, 55, 50, 45, 65, 55), 'Low', 45, ['tackle', 'quick_attack', 'bite', 'body_slam']),
  sp(40, 143, '卡比兽', ['normal'], bs(160, 110, 65, 65, 110, 30), 'High', 25, ['body_slam', 'double_edge', 'earthquake', 'ice_punch']),
  sp(41, 144, '急冻鸟', ['ice', 'flying'], bs(90, 85, 100, 95, 125, 85), 'Legendary', 15, ['ice_beam', 'blizzard', 'hurricane', 'air_slash']),
  sp(42, 145, '闪电鸟', ['electric', 'flying'], bs(90, 90, 85, 125, 90, 100), 'Legendary', 15, ['thunderbolt', 'thunder_discharge', 'hurricane', 'air_slash']),
  sp(43, 146, '火焰鸟', ['fire', 'flying'], bs(90, 100, 90, 125, 85, 90), 'Legendary', 15, ['flamethrower', 'heat_wave', 'hurricane', 'air_slash']),
  sp(44, 149, '快龙', ['dragon', 'flying'], bs(91, 134, 95, 100, 100, 80), 'High', 45, ['outrage', 'dragon_claw', 'ice_punch', 'earthquake']),
  sp(45, 150, '超梦', ['psychic'], bs(106, 110, 90, 154, 90, 130), 'Legendary', 10, ['psychic', 'psystrike', 'shadow_ball', 'ice_beam']),
]);

export const SPECIES_COUNT = SPECIES_BY_SLOT.length;

const _byDex = {};
for (const entry of SPECIES_BY_SLOT) _byDex[entry.dexId] = entry;
export const SPECIES_BY_DEX = Object.freeze(_byDex);

export const ITEM_GROUPS = Object.freeze([
  { id: 'capture', label: '精灵球', desc: '捕获野生宝可梦' },
  { id: 'recovery', label: '回复药', desc: '回复 HP / PP / 复苏' },
  { id: 'status', label: '状态药', desc: '解除异常状态' },
  { id: 'tactical', label: '战术', desc: '脱战与临时强化' },
]);

export const NO_FLEE_ROLES = Object.freeze(new Set([
  'alpha',
  'boss',
  'elite',
  'trainer',
  'rocket',
  'legendary',
]));

export const BATTLE_ITEMS = Object.freeze({
  // Capture balls (aurora/main.js + src/core/data/items.ts)
  ball: { id: 'ball', name: '精灵球', group: 'capture', target: 'enemy', ballMult: 1.0, iconKey: 'ball', desc: '基础捕捉球（1.0×）' },
  poke_ball: { id: 'poke_ball', name: '精灵球', group: 'capture', target: 'enemy', ballMult: 1.0, iconKey: 'ball', desc: '基础捕捉球（1.0×）' },
  great: { id: 'great', name: '超级球', group: 'capture', target: 'enemy', ballMult: 1.5, iconKey: 'great', desc: '进阶捕捉球（1.5×）' },
  great_ball: { id: 'great_ball', name: '超级球', group: 'capture', target: 'enemy', ballMult: 1.5, iconKey: 'great', desc: '进阶捕捉球（1.5×）' },
  ultra_ball: { id: 'ultra_ball', name: '高级球', group: 'capture', target: 'enemy', ballMult: 2.0, iconKey: 'ultra_ball', desc: '高阶捕捉球（2.0×）' },
  heavy_ball: { id: 'heavy_ball', name: '重球', group: 'capture', target: 'enemy', ballMult: 2.5, iconKey: 'heavy_ball', desc: '大型/头目捕捉球（2.5×）' },
  timer_ball: { id: 'timer_ball', name: '计时球', group: 'capture', target: 'enemy', ballMult: 2.5, isTimer: true, iconKey: 'timer_ball', desc: '回合越长捕获率越高（最高 3.0×）' },
  master_ball: { id: 'master_ball', name: '大师球', group: 'capture', target: 'enemy', ballMult: 255, guaranteed: true, iconKey: 'master_ball', desc: '必定捕获目标' },

  // Recovery HP / PP / Revive
  berry: { id: 'berry', name: '树果', group: 'recovery', target: 'ally', heal: 14, iconKey: 'berry', desc: '回复 14 HP' },
  oran_berry: { id: 'oran_berry', name: '橙橙果', group: 'recovery', target: 'ally', heal: 20, iconKey: 'berry', desc: '回复 20 HP' },
  sitrus_berry: { id: 'sitrus_berry', name: '文柚果', group: 'recovery', target: 'ally', heal: 30, iconKey: 'sitrus_berry', desc: '回复 30 HP' },
  potion: { id: 'potion', name: '伤药', group: 'recovery', target: 'ally', heal: 24, iconKey: 'potion', desc: '回复 24 HP' },
  herb: { id: 'herb', name: '草药', group: 'recovery', target: 'ally', heal: 40, iconKey: 'herb', desc: '回复 40 HP' },
  super_potion: { id: 'super_potion', name: '好伤药', group: 'recovery', target: 'ally', heal: 80, iconKey: 'super_potion', desc: '回复 80 HP' },
  hyper_potion: { id: 'hyper_potion', name: '厉害伤药', group: 'recovery', target: 'ally', heal: 120, iconKey: 'potion', desc: '回复 120 HP' },
  max_potion: { id: 'max_potion', name: '全满药', group: 'recovery', target: 'ally', heal: 9999, iconKey: 'max_potion', desc: '回复全部 HP' },
  full_restore: { id: 'full_restore', name: '全复药', group: 'recovery', target: 'ally', heal: 9999, cures: 'all', iconKey: 'max_potion', desc: '回满 HP 并解除异常状态' },
  revive_shard: { id: 'revive_shard', name: '活力碎片', group: 'recovery', target: 'ally', reviveRatio: 0.5, iconKey: 'herb', desc: '唤醒濒死精灵并回复 50% HP' },
  revive: { id: 'revive', name: '活力碎片', group: 'recovery', target: 'ally', reviveRatio: 0.5, iconKey: 'herb', desc: '唤醒濒死精灵并回复 50% HP' },
  max_revive: { id: 'max_revive', name: '活力块', group: 'recovery', target: 'ally', reviveRatio: 1.0, iconKey: 'max_revive', desc: '唤醒濒死精灵并回满 HP' },
  ether: { id: 'ether', name: 'PP单项小补剂', group: 'recovery', target: 'ally-move', ppHeal: 10, iconKey: 'ether', desc: '指定 1 个招式回复 10 PP' },
  max_ether: { id: 'max_ether', name: 'PP单项全补剂', group: 'recovery', target: 'ally-move', ppHeal: 99, iconKey: 'max_ether', desc: '指定 1 个招式回满 PP' },
  elixir: { id: 'elixir', name: 'PP多项小补剂', group: 'recovery', target: 'ally', ppHealAll: 10, iconKey: 'elixir', desc: '全部招式各回复 10 PP' },
  max_elixir: { id: 'max_elixir', name: 'PP多项全补剂', group: 'recovery', target: 'ally', ppHealAll: 99, iconKey: 'max_elixir', desc: '全部招式回满 PP' },

  // Status cures
  antidote: { id: 'antidote', name: '解毒药', group: 'status', target: 'ally', cures: 'poison', iconKey: 'pecha_berry', desc: '解除中毒状态' },
  pecha_berry: { id: 'pecha_berry', name: '桃桃果', group: 'status', target: 'ally', cures: 'poison', iconKey: 'pecha_berry', desc: '解除中毒状态' },
  paralyze_heal: { id: 'paralyze_heal', name: '解麻药', group: 'status', target: 'ally', cures: 'paralysis', iconKey: 'cheri_berry', desc: '解除麻痹状态' },
  burn_heal: { id: 'burn_heal', name: '灼伤药', group: 'status', target: 'ally', cures: 'burn', iconKey: 'burn_heal', desc: '解除灼伤状态' },
  ice_heal: { id: 'ice_heal', name: '解冻药', group: 'status', target: 'ally', cures: 'freeze', iconKey: 'ice_heal', desc: '解除冰冻状态' },
  awakening: { id: 'awakening', name: '解眠药', group: 'status', target: 'ally', cures: 'sleep', iconKey: 'awakening', desc: '解除睡眠状态' },
  full_heal: { id: 'full_heal', name: '万灵药', group: 'status', target: 'ally', cures: 'all', iconKey: 'full_heal', desc: '解除全部异常状态' },
  lum_berry: { id: 'lum_berry', name: '木子果', group: 'status', target: 'ally', cures: 'all', iconKey: 'lum_berry', desc: '解除全部异常状态' },

  // Tactical / non-usable in-battle markers
  smoke: { id: 'smoke', name: '烟雾弹', group: 'tactical', target: 'field', forceFlee: true, priority: 6, iconKey: 'eject_pack', desc: '掩护全队必定脱离战斗（+6 优先，头目/精英/训练家可用）' },
  smoke_bomb: { id: 'smoke_bomb', name: '战术烟雾弹', group: 'tactical', target: 'field', forceFlee: true, priority: 6, iconKey: 'eject_pack', desc: '掩护全队必定脱离战斗（+6 优先，头目/精英/训练家可用）' },
  eject: { id: 'eject', name: '逃脱按键', group: 'tactical', target: 'field', forceFlee: true, priority: 6, iconKey: 'eject_pack', desc: '令出战宝可梦紧急脱离战斗（+6 优先，头目/精英/训练家可用）' },
  eject_button: { id: 'eject_button', name: '逃脱按键', group: 'tactical', target: 'field', forceFlee: true, priority: 6, iconKey: 'eject_pack', desc: '令出战宝可梦紧急脱离战斗（+6 优先，头目/精英/训练家可用）' },
  x_attack: { id: 'x_attack', name: '力量强化', group: 'tactical', target: 'self', buff: { stat: 'atk', delta: 1 }, iconKey: 'x_attack', desc: '出战精灵物攻提升 1 级' },
  x_defense: { id: 'x_defense', name: '防御强化', group: 'tactical', target: 'self', buff: { stat: 'def', delta: 1 }, iconKey: 'x_defense', desc: '出战精灵物防提升 1 级' },
  x_speed: { id: 'x_speed', name: '速度强化', group: 'tactical', target: 'self', buff: { stat: 'spe', delta: 1 }, iconKey: 'x_speed', desc: '出战精灵速度提升 1 级' },
  x_sp_atk: { id: 'x_sp_atk', name: '特攻强化', group: 'tactical', target: 'self', buff: { stat: 'spa', delta: 1 }, iconKey: 'x_sp_atk', desc: '出战精灵特攻提升 1 级' },
  x_sp_def: { id: 'x_sp_def', name: '特防强化', group: 'tactical', target: 'self', buff: { stat: 'spd', delta: 1 }, iconKey: 'x_sp_def', desc: '出战精灵特防提升 1 级' },
  x_accuracy: { id: 'x_accuracy', name: '命中强化', group: 'tactical', target: 'self', buff: { stat: 'acc', delta: 1 }, iconKey: 'x_accuracy', desc: '出战精灵命中提升 1 级' },
  escape_rope: { id: 'escape_rope', name: '离洞绳', group: 'tactical', target: 'none', usableInBattle: false, iconKey: 'escape_rope', desc: '不可在战斗中使用' },
});

export function getBattleItemDef(key) {
  if (typeof key !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(BATTLE_ITEMS, key) ? BATTLE_ITEMS[key] : null;
}
