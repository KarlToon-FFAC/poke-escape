import type { BallKind, ItemDef, StatusCondition } from '../types';

export type ItemGroup =
  | 'capture'
  | 'recovery'
  | 'tactical'
  | 'growth_breeding'
  | 'loot_material'
  | 'boss_key'
  | 'special';

export interface FullItemDef extends ItemDef {
  group: ItemGroup;
  maxStack: number;
  buyPrice: number | null;
  sellPrice: number;
  ballKind?: BallKind;
  ballMultiplier?: number;
  healAmount?: number;
  curesStatus?: StatusCondition | 'all';
  isBreedingConsumable?: boolean;
  /** Strictly forbids pure-gold purchase from any merchant (barter or raid drop only). */
  noDirectGoldPurchase?: boolean;
  description: string;
}

export const BOSS_KEY_ITEM_IDS = [
  'key_ancient_hall',
  'key_articuno_seal',
  'key_zapdos_seal',
  'key_moltres_seal',
  'key_mewtwo_gene',
] as const;

export type CoreBossKeyItemId = (typeof BOSS_KEY_ITEM_IDS)[number];

export const ITEMS_LIST: readonly FullItemDef[] = [
  // ① Capture Balls
  { itemId: 'poke_ball', name: '精灵球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 10, maxStack: 10, buyPrice: 200, sellPrice: 100, ballKind: 'poke', ballMultiplier: 1.0, description: '基础捕捉球（1.0× 捕获倍率）。' },
  { itemId: 'great_ball', name: '超级球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 20, maxStack: 10, buyPrice: 600, sellPrice: 300, ballKind: 'great', ballMultiplier: 1.5, description: '进阶捕捉球（1.5× 捕获倍率）。' },
  { itemId: 'ultra_ball', name: '高级球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 35, maxStack: 10, buyPrice: 1200, sellPrice: 600, ballKind: 'ultra', ballMultiplier: 2.0, description: '高阶捕捉球（2.0× 捕获倍率）。' },
  { itemId: 'heavy_ball', name: '重球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: 1600, sellPrice: 800, ballKind: 'heavy', ballMultiplier: 2.5, description: '针对大型/头目宝可梦的高倍捕捉球（2.5×）。' },
  { itemId: 'timer_ball', name: '计时球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: 1600, sellPrice: 800, ballKind: 'timer', ballMultiplier: 2.5, description: '持久战与神兽拉锯战利器（2.5×）。' },
  { itemId: 'master_ball', name: '大师球', category: 'ball', group: 'capture', width: 1, height: 1, safePocketForbidden: false, score: 200, maxStack: 1, buyPrice: null, sellPrice: 0, ballKind: 'master', ballMultiplier: 255, description: '必定捕获的稀世之球（仅极稀有任务产出）。' },

  // ② Recovery & Status
  { itemId: 'oran_berry', name: '橙橙果', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 8, maxStack: 5, buyPrice: 100, sellPrice: 50, healAmount: 20, description: '野生树果，回复 20 HP。' },
  { itemId: 'potion', name: '伤药', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 12, maxStack: 5, buyPrice: 200, sellPrice: 100, healAmount: 30, description: '基础回复药剂，回复 30 HP。' },
  { itemId: 'super_potion', name: '好伤药', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 25, maxStack: 5, buyPrice: 600, sellPrice: 300, healAmount: 80, description: '高效回复药剂，回复 80 HP。' },
  { itemId: 'full_restore', name: '全复药', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 50, maxStack: 5, buyPrice: 1800, sellPrice: 900, healAmount: 9999, curesStatus: 'all', description: '回满 HP 并解除全部异常状态。' },
  { itemId: 'antidote', name: '解毒药', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 10, maxStack: 5, buyPrice: 150, sellPrice: 75, curesStatus: 'poison', description: '解除中毒状态。' },
  { itemId: 'paralyze_heal', name: '解麻药', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 10, maxStack: 5, buyPrice: 150, sellPrice: 75, curesStatus: 'paralysis', description: '解除麻痹状态。' },
  { itemId: 'revive_shard', name: '活力碎片', category: 'medicine', group: 'recovery', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 5, buyPrice: 1500, sellPrice: 750, healAmount: 50, description: '唤醒濒死宝可梦并恢复一半体力。' },

  // ③ Combat & Tactical Escape
  { itemId: 'smoke_bomb', name: '战术烟雾弹', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 35, maxStack: 3, buyPrice: 900, sellPrice: 450, description: '以 +6 优先级掩护全队 100% 强制脱离 Boss/头目战。' },
  { itemId: 'eject_button', name: '逃脱按键', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 30, maxStack: 3, buyPrice: 700, sellPrice: 350, description: '以 +6 优先级令使用者单人 100% 强制脱离 Boss/头目战。' },
  { itemId: 'escape_rope', name: '离洞绳', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 25, maxStack: 3, buyPrice: 550, sellPrice: 275, description: '快速脱离洞穴/遗迹区域返回外围。' },
  { itemId: 'focus_sash', name: '气势披带', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 65, maxStack: 1, buyPrice: 2400, sellPrice: 1200, description: '携带道具：满血受致命伤时保留 1 HP（单次消耗）。' },
  { itemId: 'leftovers', name: '吃剩的东西', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 75, maxStack: 1, buyPrice: 3200, sellPrice: 1600, description: '携带道具：每回合结束回复少量 HP。' },
  { itemId: 'life_orb', name: '生命宝珠', category: 'loot', group: 'tactical', width: 1, height: 1, safePocketForbidden: false, score: 90, maxStack: 1, buyPrice: 4500, sellPrice: 2250, description: '携带道具：招式威力 ×1.2，攻击后反伤少许体力。' },

  // ④ Growth & Breeding (strictly NO direct gold purchase for gene consumables!)
  { itemId: 'fire_stone', name: '火之石', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 60, maxStack: 5, buyPrice: 2200, sellPrice: 1100, description: '进化石：用于火系宝可梦进化。' },
  { itemId: 'water_stone', name: '水之石', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 60, maxStack: 5, buyPrice: 2200, sellPrice: 1100, description: '进化石：用于水系宝可梦进化。' },
  { itemId: 'thunder_stone', name: '雷之石', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 60, maxStack: 5, buyPrice: 2200, sellPrice: 1100, description: '进化石：用于电系宝可梦进化。' },
  { itemId: 'leaf_stone', name: '叶之石', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 60, maxStack: 5, buyPrice: 2200, sellPrice: 1100, description: '进化石：用于草系宝可梦进化。' },
  { itemId: 'tm_thunderbolt', name: '技能机·十万伏特', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 70, maxStack: 1, buyPrice: 2600, sellPrice: 1300, description: '教导宝可梦学习十万伏特。' },
  { itemId: 'tm_ice_beam', name: '技能机·急冻光线', category: 'material', group: 'growth_breeding', width: 1, height: 2, safePocketForbidden: false, score: 85, maxStack: 1, buyPrice: 3200, sellPrice: 1600, description: '教导宝可梦学习急冻光线。' },
  { itemId: 'gene_catalyst', name: '基因催化剂', category: 'material', group: 'growth_breeding', width: 1, height: 1, safePocketForbidden: false, score: 110, maxStack: 5, buyPrice: null, sellPrice: 900, isBreedingConsumable: true, noDirectGoldPurchase: true, description: '高危区产出/以物易物专属：启动繁育必需耗材，严禁纯金币购买。' },
  { itemId: 'gene_lock_single', name: '基因锁·单', category: 'material', group: 'growth_breeding', width: 1, height: 1, safePocketForbidden: false, score: 130, maxStack: 5, buyPrice: null, sellPrice: 1200, isBreedingConsumable: true, noDirectGoldPurchase: true, description: '锁定亲本 1 项最高 IV 遗传给子代，严禁纯金币购买。' },
  { itemId: 'gene_lock_double', name: '基因锁·双', category: 'material', group: 'growth_breeding', width: 1, height: 1, safePocketForbidden: false, score: 180, maxStack: 5, buyPrice: null, sellPrice: 1800, isBreedingConsumable: true, noDirectGoldPurchase: true, description: '锁定亲本 2 项最高 IV 遗传给子代，严禁纯金币购买。' },
  { itemId: 'nature_stabilizer', name: '性格稳定剂', category: 'material', group: 'growth_breeding', width: 1, height: 1, safePocketForbidden: false, score: 100, maxStack: 5, buyPrice: null, sellPrice: 800, isBreedingConsumable: true, noDirectGoldPurchase: true, description: '稳定继承亲本性格，严禁纯金币购买。' },

  // ⑤ Loot, Building Materials, Attribute Crystals & Boss Drops
  { itemId: 'nugget', name: '金珠', category: 'loot', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 75, maxStack: 1, buyPrice: null, sellPrice: 3000, description: '纯金打造的变现大金，古董商梅姨高价收购。' },
  { itemId: 'star_piece', name: '星之碎片', category: 'loot', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 90, maxStack: 1, buyPrice: null, sellPrice: 4500, description: '闪耀红光的稀罕大金。' },
  { itemId: 'ancient_fossil', name: '古代化石', category: 'loot', group: 'loot_material', width: 2, height: 2, safePocketForbidden: false, score: 120, maxStack: 1, buyPrice: null, sellPrice: 6000, description: '2×2 大型古董大金，价值极高。' },
  { itemId: 'mat_emerald_wood', name: '翠叶原木', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 15, maxStack: 10, buyPrice: null, sellPrice: 180, description: '藏身处建造与升级常用基础木材。' },
  { itemId: 'mat_ore', name: '矿石', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 18, maxStack: 10, buyPrice: null, sellPrice: 220, description: '用于设施升级与工坊打造。' },
  { itemId: 'mat_iron_scrap', name: '铁片', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 20, maxStack: 10, buyPrice: null, sellPrice: 250, description: '打造球壳、储物柜与工坊设备。' },
  { itemId: 'mat_ruin_slate', name: '遗迹石板', category: 'material', group: 'loot_material', width: 1, height: 2, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: null, sellPrice: 650, description: '青苔遗迹产出的高阶建材与封印石坯料。' },
  { itemId: 'mat_precision_parts', name: '精密零件', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 40, maxStack: 10, buyPrice: null, sellPrice: 600, description: '升级电脑、雷达与工坊的精密件。' },
  { itemId: 'mat_energy_core', name: '能量核心', category: 'material', group: 'loot_material', width: 2, height: 2, safePocketForbidden: false, score: 85, maxStack: 5, buyPrice: null, sellPrice: 1600, description: '高危区产出的高能核心，合成超梦基因密钥的关键材料。' },
  { itemId: 'mat_alpha_trophy', name: '头目战利品', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 65, maxStack: 10, buyPrice: null, sellPrice: 1100, description: '击败精英/头目掉落的勋章与组织样本。' },
  { itemId: 'mat_gene_sample', name: '头目基因样本', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 80, maxStack: 10, buyPrice: null, sellPrice: 1200, description: '林博士悬赏收购样本，也可用于以物易物兑换基因耗材或合成基因密钥。' },
  { itemId: 'mat_ice_crystal', name: '寒冰结晶', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: null, sellPrice: 700, description: '冰属性高纯度结晶，工坊合成冰羽封印石材料。' },
  { itemId: 'mat_thunder_crystal', name: '雷霆结晶', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: null, sellPrice: 700, description: '电属性高纯度结晶，工坊合成雷鸣密匙材料。' },
  { itemId: 'mat_flame_crystal', name: '烈焰结晶', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 45, maxStack: 10, buyPrice: null, sellPrice: 700, description: '火属性高纯度结晶，工坊合成炽炎纹章材料。' },
  { itemId: 'mat_articuno_feather', name: '急冻鸟冰羽', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 150, maxStack: 5, buyPrice: null, sellPrice: 2800, description: '击败或捕获急冻鸟掉落的传说羽徽，用于合成超梦基因密钥。' },
  { itemId: 'mat_zapdos_plume', name: '闪电鸟雷羽', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 150, maxStack: 5, buyPrice: null, sellPrice: 2800, description: '击败或捕获闪电鸟掉落的传说羽徽，用于合成超梦基因密钥。' },
  { itemId: 'mat_moltres_crest', name: '火焰鸟炎羽', category: 'material', group: 'loot_material', width: 1, height: 1, safePocketForbidden: false, score: 150, maxStack: 5, buyPrice: null, sellPrice: 2800, description: '击败或捕获火焰鸟掉落的传说羽徽，用于合成超梦基因密钥。' },

  // ⑥ Boss Keycards & Seal Keys (can be stored in stash/safe pocket; drops in LostPokeCase if carried in main bag)
  { itemId: 'key_ancient_hall', name: '古殿石钥', category: 'key', group: 'boss_key', width: 1, height: 1, safePocketForbidden: false, score: 90, maxStack: 3, buyPrice: null, sellPrice: 1500, description: '区域精英/头目密室房卡，中/高危容器掉落或工坊合成。' },
  { itemId: 'key_articuno_seal', name: '冰羽封印石', category: 'key', group: 'boss_key', width: 1, height: 1, safePocketForbidden: false, score: 140, maxStack: 3, buyPrice: null, sellPrice: 2500, description: '急冻鸟 Boss 挑战封印卡，开启急冻鸟传说战时由发起者消耗 1 张。' },
  { itemId: 'key_zapdos_seal', name: '雷鸣密匙', category: 'key', group: 'boss_key', width: 1, height: 1, safePocketForbidden: false, score: 140, maxStack: 3, buyPrice: null, sellPrice: 2500, description: '闪电鸟 Boss 挑战封印卡，开启闪电鸟传说战时由发起者消耗 1 张。' },
  { itemId: 'key_moltres_seal', name: '炽炎纹章', category: 'key', group: 'boss_key', width: 1, height: 1, safePocketForbidden: false, score: 140, maxStack: 3, buyPrice: null, sellPrice: 2500, description: '火焰鸟 Boss 挑战封印卡，开启火焰鸟传说战时由发起者消耗 1 张。' },
  { itemId: 'key_mewtwo_gene', name: '基因密钥', category: 'key', group: 'boss_key', width: 1, height: 1, safePocketForbidden: false, score: 250, maxStack: 3, buyPrice: null, sellPrice: 5000, description: '超梦隐藏 Boss 封印卡，需集齐三神鸟羽徽与高阶材料在工坊合成。' },

  // ⑦ Special Safe-Pocket-Forbidden Items
  { itemId: 'captured_ball', name: '已捕获精灵球（待撤离）', category: 'captured_ball', group: 'special', width: 1, height: 1, safePocketForbidden: true, score: 45, maxStack: 1, buyPrice: null, sellPrice: 0, description: '封装着本局新捕获宝可梦，严禁放入安全口袋，必须成功撤离。' },
  { itemId: 'pokemon_egg', name: '宝可梦蛋', category: 'key', group: 'special', width: 1, height: 1, safePocketForbidden: true, score: 0, maxStack: 1, buyPrice: null, sellPrice: 0, description: '严禁放入安全口袋，必须占出战位并通过达标有效撤离推进孵化。' },
  { itemId: 'lost_poke_case', name: '迷失球盒', category: 'lost_case', group: 'special', width: 2, height: 2, safePocketForbidden: true, score: 250, maxStack: 1, buyPrice: null, sellPrice: 0, description: '全灭队友遗落的 2×2 救援重物，严禁放入安全口袋，成功带出即可救回队友全部宝可梦。' },
] as const;

export const ITEMS_BY_ID: Readonly<Record<string, FullItemDef>> = Object.fromEntries(
  ITEMS_LIST.map((item) => [item.itemId, item]),
);

export function getItemDef(itemId: string): FullItemDef {
  const item = ITEMS_BY_ID[itemId];
  if (!item) {
    throw new Error(`Unknown itemId: ${itemId}`);
  }
  return item;
}
