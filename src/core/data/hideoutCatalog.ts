import type {
  PokemonType,
  HideoutBuildingFootprint,
  HideoutBuildingId,
  HideoutFacilityId,
  HideoutMerchantId,
} from '../types';
import type { SpeciesTier } from './species';

export interface MaterialCost {
  itemId: string;
  quantity: number;
}

export interface BuildingLevelCost {
  gold: number;
  materials: readonly MaterialCost[];
}

export interface HideoutCatalogEntry extends HideoutBuildingFootprint {
  cnName: string;
  description: string;
  maxInstances: number;
  maxLevel: number;
  comfortScore: number;
  /** Costs indexed by target level: levelCosts[1] = build Lv.1, levelCosts[2] = upgrade to Lv.2, etc. */
  levelCosts: Partial<Record<1 | 2 | 3, BuildingLevelCost>>;
  /** Optional boss dexId whose defeat unlocks this trophy statue. */
  unlockBossDexId?: 144 | 145 | 146 | 150;
}

/**
 * Palworld-style worker gate for high-tier recipes. At least `minWorkers`
 * (default 1) of the participating workers must EACH satisfy every listed condition.
 */
export interface CraftingWorkerRequirement {
  minWorkers?: number;
  /** Minimum species base stat total. */
  minBst?: number;
  /** Minimum species tier (Low < Mid < High < Legendary). */
  minSpeciesTier?: SpeciesTier;
  /** Minimum number of IV = 31 stats. */
  minPerfectIvCount?: number;
  /** Minimum sum of the six IVs (max 186). */
  minIvSum?: number;
  /** At least one of these types must match (species type, or learnset move type when allowMoveTypeAffinity). */
  requiredTypes?: readonly PokemonType[];
  /**
   * MVP roster has no non-legendary Psychic species, so recipes may also accept a worker
   * whose learnset contains a move of one of the required types ("属性契合").
   */
  allowMoveTypeAffinity?: boolean;
  summary?: string;
}

export interface WorkshopRecipe {
  recipeId: string;
  outputItemId: string;
  outputQuantity: number;
  requiredWorkshopLevel: 1 | 2 | 3;
  goldCost: number;
  materials: readonly MaterialCost[];
  description: string;
  /** Optional high-tier worker gate (see CraftingWorkerRequirement). */
  workerRequirement?: CraftingWorkerRequirement;
  /** Elemental affinity used for the crafting type-match bonus (defaults to workerRequirement.requiredTypes). */
  affinityTypes?: readonly PokemonType[];
}

/** Alias used by the worker crafting API. */
export type CraftingRecipe = WorkshopRecipe;

function fp(
  buildingId: HideoutBuildingId,
  category: HideoutBuildingFootprint['category'],
  widthTiles: number,
  heightTiles: number,
  layer: HideoutBuildingFootprint['layer'],
  walkable: boolean,
  collides: boolean,
  doorOffsetX = 0,
  doorOffsetY = 0,
): HideoutBuildingFootprint {
  return { buildingId, category, widthTiles, heightTiles, doorOffsetX, doorOffsetY, layer, walkable, collides };
}

export const HIDEOUT_CATALOG_LIST: readonly HideoutCatalogEntry[] = [
  // 6 Core Facilities
  {
    ...fp('pokemon_center', 'facility', 4, 3, 'object', false, true, 1, 3),
    cnName: '宝可梦治疗站',
    description: '恢复队伍体力与 PP，解除重伤状态，并提供破产救助服务。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 10,
    levelCosts: {
      1: { gold: 0, materials: [] },
      2: { gold: 3000, materials: [{ itemId: 'mat_emerald_wood', quantity: 12 }, { itemId: 'mat_ore', quantity: 8 }] },
      3: { gold: 8000, materials: [{ itemId: 'mat_ruin_slate', quantity: 10 }, { itemId: 'mat_energy_core', quantity: 4 }] },
    },
  },
  {
    ...fp('ranch_pc', 'facility', 4, 3, 'object', false, true, 1, 3),
    cnName: '牧场与精灵电脑',
    description: '存取 PC 宝可梦并指派闲置宠打工产出资源（按有效撤离结算）。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 10,
    levelCosts: {
      1: { gold: 1000, materials: [{ itemId: 'mat_emerald_wood', quantity: 6 }, { itemId: 'mat_iron_scrap', quantity: 4 }] },
      2: { gold: 4000, materials: [{ itemId: 'mat_emerald_wood', quantity: 15 }, { itemId: 'mat_iron_scrap', quantity: 12 }] },
      3: { gold: 10000, materials: [{ itemId: 'mat_ruin_slate', quantity: 12 }, { itemId: 'mat_precision_parts', quantity: 6 }] },
    },
  },
  {
    ...fp('workshop', 'facility', 3, 3, 'object', false, true, 1, 3),
    cnName: '精灵球与战术工坊',
    description: '合成捕捉球、伤药、烟雾弹/逃脱按键以及 5 种 Boss 房卡与封印信物。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 8,
    levelCosts: {
      1: { gold: 1200, materials: [{ itemId: 'mat_emerald_wood', quantity: 8 }, { itemId: 'mat_iron_scrap', quantity: 6 }] },
      2: { gold: 4000, materials: [{ itemId: 'mat_iron_scrap', quantity: 14 }, { itemId: 'mat_ore', quantity: 10 }] },
      3: { gold: 10000, materials: [{ itemId: 'mat_precision_parts', quantity: 8 }, { itemId: 'mat_energy_core', quantity: 4 }] },
    },
  },
  {
    ...fp('training_ground', 'facility', 4, 3, 'object', false, true, 2, 3),
    cnName: '特训道场与培育屋',
    description: '离线特训努力值/经验，并解锁严限生育繁育与孵蛋温箱。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 10,
    levelCosts: {
      1: { gold: 1500, materials: [{ itemId: 'mat_emerald_wood', quantity: 10 }, { itemId: 'mat_ore', quantity: 6 }] },
      2: { gold: 4500, materials: [{ itemId: 'mat_emerald_wood', quantity: 15 }, { itemId: 'mat_alpha_trophy', quantity: 6 }] },
      3: { gold: 11000, materials: [{ itemId: 'mat_ruin_slate', quantity: 10 }, { itemId: 'mat_alpha_trophy', quantity: 4 }] },
    },
  },
  {
    ...fp('locker', 'facility', 3, 2, 'object', false, true, 1, 2),
    cnName: '战术储物柜',
    description: '扩容局外总仓库，可安全存放装备、建材与 Boss 房卡。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 6,
    levelCosts: {
      1: { gold: 800, materials: [{ itemId: 'mat_emerald_wood', quantity: 6 }, { itemId: 'mat_iron_scrap', quantity: 6 }] },
      2: { gold: 3500, materials: [{ itemId: 'mat_iron_scrap', quantity: 12 }, { itemId: 'mat_precision_parts', quantity: 4 }] },
      3: { gold: 9000, materials: [{ itemId: 'mat_ruin_slate', quantity: 8 }, { itemId: 'mat_precision_parts', quantity: 8 }] },
    },
  },
  {
    ...fp('intel_desk', 'facility', 3, 2, 'object', false, true, 1, 2),
    cnName: '情报台与雷达',
    description: '预览翠叶林湾天气词条、本局头目与神兽踪迹，刷新高危悬赏。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 8,
    levelCosts: {
      1: { gold: 1000, materials: [{ itemId: 'mat_emerald_wood', quantity: 6 }, { itemId: 'mat_precision_parts', quantity: 2 }] },
      2: { gold: 4500, materials: [{ itemId: 'mat_precision_parts', quantity: 6 }, { itemId: 'mat_emerald_wood', quantity: 10 }] },
      3: { gold: 12000, materials: [{ itemId: 'mat_energy_core', quantity: 5 }, { itemId: 'mat_ruin_slate', quantity: 8 }] },
    },
  },

  // 4 Merchant NPC Stations (built = merchant immediately moves in!)
  {
    ...fp('merchant_akai', 'merchant', 3, 2, 'object', false, true, 1, 2),
    cnName: '护林员阿凯·补给棚',
    description: '放置后护林员阿凯立刻入驻，开放基础球药、背包扩容与新手任务。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 6,
    levelCosts: {
      1: { gold: 500, materials: [{ itemId: 'mat_emerald_wood', quantity: 5 }] },
    },
  },
  {
    ...fp('merchant_mei', 'merchant', 3, 2, 'object', false, true, 1, 2),
    cnName: '古董商梅姨·珍品摊',
    description: '放置后梅姨入驻，高价收购大金并出售进化石与携带道具。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 8,
    levelCosts: {
      1: { gold: 1200, materials: [{ itemId: 'mat_emerald_wood', quantity: 8 }, { itemId: 'mat_ore', quantity: 4 }] },
    },
  },
  {
    ...fp('merchant_tieshan', 'merchant', 3, 2, 'object', false, true, 1, 2),
    cnName: '教官铁山·军需棚',
    description: '放置后铁山教官入驻，提供烟雾弹、逃脱按键与高阶技能机 TM。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 8,
    levelCosts: {
      1: { gold: 1500, materials: [{ itemId: 'mat_iron_scrap', quantity: 8 }, { itemId: 'mat_ore', quantity: 6 }] },
    },
  },
  {
    ...fp('merchant_lin', 'merchant', 3, 3, 'object', false, true, 1, 3),
    cnName: '林博士·基因研究站',
    description: '放置后林博士入驻，开放高危样本以物易物兑换基因耗材与安全口袋任务线。',
    maxInstances: 1,
    maxLevel: 3,
    comfortScore: 10,
    levelCosts: {
      1: { gold: 2000, materials: [{ itemId: 'mat_precision_parts', quantity: 4 }, { itemId: 'mat_ruin_slate', quantity: 4 }] },
    },
  },

  // 2 Ground Pavings (walkable, non-colliding, layer: 'ground')
  {
    ...fp('paving_stone', 'paving', 1, 1, 'ground', true, false, 0, 0),
    cnName: '石板小路',
    description: '可踩踏无碰撞的营地石板铺装，可与建筑及装饰分层叠加。',
    maxInstances: 999,
    maxLevel: 1,
    comfortScore: 1,
    levelCosts: { 1: { gold: 50, materials: [{ itemId: 'mat_ore', quantity: 1 }] } },
  },
  {
    ...fp('paving_wood', 'paving', 1, 1, 'ground', true, false, 0, 0),
    cnName: '木栈地板',
    description: '清爽自然的木栈板铺装，无碰撞阻挡。',
    maxInstances: 999,
    maxLevel: 1,
    comfortScore: 1,
    levelCosts: { 1: { gold: 50, materials: [{ itemId: 'mat_emerald_wood', quantity: 1 }] } },
  },

  // 10 Camp Decorations (including 4 Legendary Trophy Statues)
  {
    ...fp('decor_flowerbed', 'decor', 1, 1, 'object', false, true),
    cnName: '翠叶花坛',
    description: '点缀营地的清爽花丛。',
    maxInstances: 32,
    maxLevel: 1,
    comfortScore: 4,
    levelCosts: { 1: { gold: 150, materials: [{ itemId: 'mat_emerald_wood', quantity: 2 }] } },
  },
  {
    ...fp('decor_fence', 'decor', 1, 1, 'object', false, true),
    cnName: '木栅栏',
    description: '划分营地小径的经典宝可梦木栅栏。',
    maxInstances: 64,
    maxLevel: 1,
    comfortScore: 2,
    levelCosts: { 1: { gold: 80, materials: [{ itemId: 'mat_emerald_wood', quantity: 1 }] } },
  },
  {
    ...fp('decor_lamp', 'decor', 1, 1, 'object', false, true),
    cnName: '营地路灯',
    description: '温暖照明的探险路灯。',
    maxInstances: 24,
    maxLevel: 1,
    comfortScore: 5,
    levelCosts: { 1: { gold: 200, materials: [{ itemId: 'mat_iron_scrap', quantity: 2 }] } },
  },
  {
    ...fp('decor_campfire', 'decor', 2, 2, 'object', false, true),
    cnName: '探险篝火',
    description: '营地中心的暖意篝火，小队休整打卡点。',
    maxInstances: 4,
    maxLevel: 1,
    comfortScore: 12,
    levelCosts: { 1: { gold: 350, materials: [{ itemId: 'mat_emerald_wood', quantity: 4 }, { itemId: 'mat_ore', quantity: 2 }] } },
  },
  {
    ...fp('decor_bench', 'decor', 2, 1, 'object', false, true),
    cnName: '原木长椅',
    description: '供训练家歇脚的原木长椅。',
    maxInstances: 16,
    maxLevel: 1,
    comfortScore: 5,
    levelCosts: { 1: { gold: 180, materials: [{ itemId: 'mat_emerald_wood', quantity: 3 }] } },
  },
  {
    ...fp('decor_banner', 'decor', 1, 1, 'object', false, true),
    cnName: '精灵球旗帜',
    description: '随风飘扬的护林员探险旗帜。',
    maxInstances: 16,
    maxLevel: 1,
    comfortScore: 6,
    levelCosts: { 1: { gold: 250, materials: [{ itemId: 'mat_emerald_wood', quantity: 2 }, { itemId: 'mat_iron_scrap', quantity: 1 }] } },
  },
  {
    ...fp('statue_articuno', 'decor', 2, 2, 'object', false, true),
    cnName: '急冻鸟纪念雕像',
    description: '击败或捕获传说 Boss 急冻鸟后解锁的荣誉战利品雕像。',
    maxInstances: 1,
    maxLevel: 1,
    comfortScore: 30,
    unlockBossDexId: 144,
    levelCosts: { 1: { gold: 1000, materials: [{ itemId: 'mat_ruin_slate', quantity: 4 }, { itemId: 'mat_ice_crystal', quantity: 2 }] } },
  },
  {
    ...fp('statue_zapdos', 'decor', 2, 2, 'object', false, true),
    cnName: '闪电鸟纪念雕像',
    description: '击败或捕获传说 Boss 闪电鸟后解锁的荣誉战利品雕像。',
    maxInstances: 1,
    maxLevel: 1,
    comfortScore: 30,
    unlockBossDexId: 145,
    levelCosts: { 1: { gold: 1000, materials: [{ itemId: 'mat_ruin_slate', quantity: 4 }, { itemId: 'mat_thunder_crystal', quantity: 2 }] } },
  },
  {
    ...fp('statue_moltres', 'decor', 2, 2, 'object', false, true),
    cnName: '火焰鸟纪念雕像',
    description: '击败或捕获传说 Boss 火焰鸟后解锁的荣誉战利品雕像。',
    maxInstances: 1,
    maxLevel: 1,
    comfortScore: 30,
    unlockBossDexId: 146,
    levelCosts: { 1: { gold: 1000, materials: [{ itemId: 'mat_ruin_slate', quantity: 4 }, { itemId: 'mat_flame_crystal', quantity: 2 }] } },
  },
  {
    ...fp('statue_mewtwo', 'decor', 2, 2, 'object', false, true),
    cnName: '超梦纪念雕像',
    description: '击败或捕获终极隐藏 Boss 超梦后解锁的至高荣誉雕像。',
    maxInstances: 1,
    maxLevel: 1,
    comfortScore: 50,
    unlockBossDexId: 150,
    levelCosts: { 1: { gold: 2000, materials: [{ itemId: 'mat_ruin_slate', quantity: 6 }, { itemId: 'mat_energy_core', quantity: 2 }] } },
  },
] as const;

export const HIDEOUT_CATALOG_BY_ID: Readonly<Record<HideoutBuildingId, HideoutCatalogEntry>> =
  Object.fromEntries(HIDEOUT_CATALOG_LIST.map((e) => [e.buildingId, e])) as Record<
    HideoutBuildingId,
    HideoutCatalogEntry
  >;

export const FACILITY_IDS_SET = new Set<HideoutFacilityId>([
  'pokemon_center', 'ranch_pc', 'workshop', 'training_ground', 'locker', 'intel_desk',
]);

export const MERCHANT_IDS_SET = new Set<HideoutMerchantId>([
  'merchant_akai', 'merchant_mei', 'merchant_tieshan', 'merchant_lin',
]);

/**
 * Workshop crafting recipes (standard tactical supplies + all 5 Boss Keycards / Seal Keys).
 */
export const WORKSHOP_RECIPES: readonly WorkshopRecipe[] = [
  // Standard Lv.1–Lv.3 consumables
  {
    recipeId: 'craft_poke_ball',
    outputItemId: 'poke_ball',
    outputQuantity: 3,
    requiredWorkshopLevel: 1,
    goldCost: 200,
    materials: [{ itemId: 'mat_iron_scrap', quantity: 2 }, { itemId: 'mat_ore', quantity: 1 }],
    description: '打造 3 枚基础精灵球。',
  },
  {
    recipeId: 'craft_smoke_bomb',
    outputItemId: 'smoke_bomb',
    outputQuantity: 1,
    requiredWorkshopLevel: 1,
    goldCost: 350,
    materials: [{ itemId: 'mat_emerald_wood', quantity: 2 }, { itemId: 'mat_ore', quantity: 2 }],
    description: '合成全队 Boss 战强制脱战烟雾弹。',
  },
  {
    recipeId: 'craft_eject_button',
    outputItemId: 'eject_button',
    outputQuantity: 1,
    requiredWorkshopLevel: 2,
    goldCost: 400,
    materials: [{ itemId: 'mat_iron_scrap', quantity: 3 }, { itemId: 'mat_precision_parts', quantity: 1 }],
    workerRequirement: {
      minWorkers: 1,
      minBst: 400,
      minPerfectIvCount: 1,
      summary: '需至少 1 只 BST ≥ 400 且至少 1 项 31V 的宝可梦参与制作。',
    },
    description: '合成单人 Boss 战强制脱战逃脱按键。',
  },
  {
    recipeId: 'craft_ultra_ball',
    outputItemId: 'ultra_ball',
    outputQuantity: 2,
    requiredWorkshopLevel: 3,
    goldCost: 900,
    materials: [{ itemId: 'mat_iron_scrap', quantity: 4 }, { itemId: 'mat_precision_parts', quantity: 2 }],
    workerRequirement: {
      minWorkers: 1,
      minBst: 450,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 1,
      summary: '需至少 1 只中阶以上（BST ≥ 450）且至少 1 项 31V 的宝可梦参与制作。',
    },
    description: '打造 2 枚高级球。',
  },

  // 5 Boss Keycards / Seal Keys
  {
    recipeId: 'craft_key_ancient_hall',
    outputItemId: 'key_ancient_hall',
    outputQuantity: 1,
    requiredWorkshopLevel: 1,
    goldCost: 600,
    materials: [
      { itemId: 'mat_ruin_slate', quantity: 2 },
      { itemId: 'mat_alpha_trophy', quantity: 1 },
    ],
    description: '合成「古殿石钥」，开启区域精英/头目密室挑战。',
  },
  {
    recipeId: 'craft_key_articuno_seal',
    outputItemId: 'key_articuno_seal',
    outputQuantity: 1,
    requiredWorkshopLevel: 2,
    goldCost: 1500,
    materials: [
      { itemId: 'mat_ice_crystal', quantity: 3 },
      { itemId: 'mat_ruin_slate', quantity: 2 },
      { itemId: 'mat_alpha_trophy', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 500,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 2,
      requiredTypes: ['Ice'],
      summary: '需至少 1 只冰系中阶以上（BST ≥ 500）且至少 2 项 31V 的宝可梦参与制作。',
    },
    affinityTypes: ['Ice'],
    description: '合成「冰羽封印石」，开启传说 Boss 急冻鸟挑战。',
  },
  {
    recipeId: 'craft_key_zapdos_seal',
    outputItemId: 'key_zapdos_seal',
    outputQuantity: 1,
    requiredWorkshopLevel: 2,
    goldCost: 1500,
    materials: [
      { itemId: 'mat_thunder_crystal', quantity: 3 },
      { itemId: 'mat_ruin_slate', quantity: 2 },
      { itemId: 'mat_alpha_trophy', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 450,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 2,
      requiredTypes: ['Electric'],
      summary: '需至少 1 只电系中阶以上（BST ≥ 450）且至少 2 项 31V 的宝可梦参与制作。',
    },
    affinityTypes: ['Electric'],
    description: '合成「雷鸣密匙」，开启传说 Boss 闪电鸟挑战。',
  },
  {
    recipeId: 'craft_key_moltres_seal',
    outputItemId: 'key_moltres_seal',
    outputQuantity: 1,
    requiredWorkshopLevel: 2,
    goldCost: 1500,
    materials: [
      { itemId: 'mat_flame_crystal', quantity: 3 },
      { itemId: 'mat_ruin_slate', quantity: 2 },
      { itemId: 'mat_alpha_trophy', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 500,
      minSpeciesTier: 'High',
      minPerfectIvCount: 2,
      requiredTypes: ['Fire'],
      summary: '需至少 1 只火系高阶（BST ≥ 500）且至少 2 项 31V 的宝可梦参与制作。',
    },
    affinityTypes: ['Fire'],
    description: '合成「炽炎纹章」，开启传说 Boss 火焰鸟挑战。',
  },
  {
    recipeId: 'craft_key_mewtwo_gene',
    outputItemId: 'key_mewtwo_gene',
    outputQuantity: 1,
    requiredWorkshopLevel: 3,
    goldCost: 3500,
    materials: [
      { itemId: 'mat_articuno_feather', quantity: 1 },
      { itemId: 'mat_zapdos_plume', quantity: 1 },
      { itemId: 'mat_moltres_crest', quantity: 1 },
      { itemId: 'mat_energy_core', quantity: 2 },
      { itemId: 'mat_gene_sample', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 480,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 3,
      requiredTypes: ['Psychic'],
      allowMoveTypeAffinity: true,
      summary: '需至少 1 只超能系（或掌握超能力招式）中阶以上（BST ≥ 480）且至少 3 项 31V 的宝可梦参与制作。',
    },
    affinityTypes: ['Psychic'],
    description: '集齐三神鸟羽徽、能量核心与头目基因样本，合成终极隐藏 Boss 超梦「基因密钥」。',
  },
  // High-tier breeding consumables (Palworld-style worker gates)
  {
    recipeId: 'craft_gene_catalyst',
    outputItemId: 'gene_catalyst',
    outputQuantity: 1,
    requiredWorkshopLevel: 3,
    goldCost: 1200,
    materials: [
      { itemId: 'mat_gene_sample', quantity: 2 },
      { itemId: 'mat_energy_core', quantity: 1 },
      { itemId: 'mat_ruin_slate', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 480,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 2,
      summary: '需至少 1 只中阶以上（BST ≥ 480）且至少 2 项 31V 的宝可梦参与制作。',
    },
    description: '自制「基因催化剂」，繁育高危耗材（不可纯金币购买）。',
  },
  {
    recipeId: 'craft_gene_lock_single',
    outputItemId: 'gene_lock_single',
    outputQuantity: 1,
    requiredWorkshopLevel: 3,
    goldCost: 1800,
    materials: [
      { itemId: 'mat_gene_sample', quantity: 3 },
      { itemId: 'mat_energy_core', quantity: 1 },
      { itemId: 'mat_precision_parts', quantity: 2 },
    ],
    workerRequirement: {
      minWorkers: 1,
      minBst: 500,
      minSpeciesTier: 'Mid',
      minPerfectIvCount: 3,
      summary: '需至少 1 只中阶以上（BST ≥ 500）且至少 3 项 31V 的宝可梦参与制作。',
    },
    description: '合成「基因锁·单」，锁定繁育子代 1 项遗传个体值。',
  },
] as const;

export const WORKSHOP_RECIPES_BY_ID: Readonly<Record<string, WorkshopRecipe>> = Object.fromEntries(
  WORKSHOP_RECIPES.map((r) => [r.recipeId, r]),
);
