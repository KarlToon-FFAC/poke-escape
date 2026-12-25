// PE-026 家园（藏身处）可玩首版（R32D）
// 导出 openHome({ state, save, toast }) 及纯规则辅助函数。
// 仅使用本仓既有素材（aurora/frlg/*.png、aurora/latest/*、aurora/mon.js、aurora/media.js），禁止生成与截图。
import './home32.css';
import buildingsUrl from './frlg/hideout_buildings.png';
import overworldUrl from './frlg/overworld.png';
import extrasUrl from './frlg/poke_extras.png';
import icoCoin from './latest/ui-icons/ui/coin.png';
import icoHeal from './latest/ui-icons/ui/heal.png';
import icoChest from './latest/ui-icons/ui/chest.png';
import icoStar from './latest/ui-icons/ui/star.png';
import icoKey from './latest/ui-icons/ui/key.png';
import icoHourglass from './latest/ui-icons/ui/hourglass.png';
import icoCompass from './latest/ui-icons/ui/compass.png';
import icoShield from './latest/ui-icons/ui/shield.png';
import icoMap from './latest/ui-icons/ui/map.png';
import icoGem from './latest/ui-icons/ui/gem.png';
import icoHeart from './latest/ui-icons/ui/heart.png';
import icoBag from './latest/ui-icons/ui/backpack.png';
import icoSettings from './latest/ui-icons/ui/settings.png';
import icoShop from './latest/ui-icons/ui/money-bag.png';
import icoBall from './latest/items/sport-ball.png';
import icoGreat from './latest/items/lure-ball.png';
import icoPotion from './latest/items/hyper-potion.png';
import icoHerb from './latest/items/revival-herb.png';
import icoBerry from './latest/items/cheri-berry.png';
import icoShard from './latest/items/comet-shard.png';
import icoRelic from './latest/items/relic-vase.png';
import icoStatue from './latest/items/relic-statue.png';
import { drawWalk, drawWalkByDex, getMonMeta, getMonMetaByDex, names } from './mon.js';
import { playCue } from './media.js';

// PE-044: 接入独立派发的 ./trainer38.js -> drawTrainer(ctx, x, y, dir, walkTime, variant=0) -> boolean
// Vite 编译期会静态替换 import.meta.glob 宏（不能用 typeof import.meta.glob 判断，否则构建后为 false）；
// 放在 try/catch 中兼容 Vite 构建/开发与纯 Node ESM 直接运行。
let drawTrainerFn = null;
let viteGlobActive = false;
let trainerLoadStarted = false;
try {
  const trainerMods = import.meta.glob('./trainer38.js', { eager: true });
  viteGlobActive = true;
  const mod = trainerMods['./trainer38.js'] || null;
  if (typeof mod?.drawTrainer === 'function') {
    drawTrainerFn = mod.drawTrainer;
    trainerLoadStarted = true;
  }
} catch {
  viteGlobActive = false;
}

function ensureTrainerLoaded(onReady) {
  if (drawTrainerFn || trainerLoadStarted || viteGlobActive) return;
  trainerLoadStarted = true;
  const spec = './trainer38.js';
  import(/* @vite-ignore */ spec)
    .then((mod) => {
      if (typeof mod?.drawTrainer === 'function') {
        drawTrainerFn = mod.drawTrainer;
        onReady?.();
      }
    })
    .catch(() => { /* ./trainer38.js 尚待并行模块交付 */ });
}

export const HOME_TILE = 32;
export const MAP_COLS = 40;
export const MAP_ROWS = 30;
export const HOME_GRID = Object.freeze({ width: 32, height: 24 });
export const BUILDABLE_OFFSET = Object.freeze({ x: 3, y: 3 });
export const DEPARTURE_DOCK_WORLD = Object.freeze({ x: 37, y: 13 });
export const HONOR_BOARD_WORLD = Object.freeze({ x: 33, y: 10 });
export const INITIAL_LOCKER_TILE = Object.freeze({ x: 11, y: 7 });
export const SPAWN_TILE = Object.freeze({ x: 12, y: 10 });

export const ITEM_META = Object.freeze({
  ball: { name: '精灵球', icon: icoBall },
  great: { name: '超级球', icon: icoGreat },
  potion: { name: '伤药', icon: icoPotion },
  herb: { name: '草药', icon: icoHerb },
  berry: { name: '树果', icon: icoBerry },
  gem: { name: '星辉矿', icon: icoShard },
  relic: { name: '林湾遗物', icon: icoRelic },
});

const UI_ICO = Object.freeze({
  coin: icoCoin, heal: icoHeal, chest: icoChest, star: icoStar,
  key: icoKey, time: icoHourglass, dock: icoCompass, shield: icoShield,
  map: icoMap, gem: icoGem, heart: icoHeart, statue: icoStatue,
  bag: icoBag, settings: icoSettings, shop: icoShop,
});

export const PRODUCTION_FACILITY_IDS = Object.freeze(['ranch_pc', 'workshop', 'training_ground']);

// 首版成本采用 Aurora 初始 120 金/stash 的 1:20 试玩代理映射（见 docs/HOME_DESIGN.md §5）
// R39：初始仅赠送仓库 locker，其余建筑由玩家逐步建造；成本适配 120 初始金开局可达
export const HOME_CATALOG = Object.freeze([
  { id: 'locker', name: '营地仓库', category: 'facility', layer: 'object', w: 2, h: 2, max: 1, maxLv: 3, comfort: 8, sheet: 'b', rect: [256, 0, 64, 64], icon: icoChest, serviceId: 'stash', desc: '营地初始核心建筑，查看与管理总仓库物资；可重排不可删除', costs: { 1: { gold: 35, mats: { berry: 1 } }, 2: { gold: 120, mats: { ball: 2, gem: 1 } }, 3: { gold: 260, mats: { gem: 2, relic: 1 } } }, pending: '网格仓库扩容与安全口袋整理待接入' },
  { id: 'pokemon_center', name: '宝可梦治疗站', category: 'facility', layer: 'object', w: 3, h: 2, max: 1, maxLv: 3, comfort: 10, sheet: 'b', rect: [0, 0, 64, 64], icon: icoHeal, serviceId: 'heal', desc: '建成后开放治疗站（全队与待命箱恢复满血）；与紧急救助分开', costs: { 1: { gold: 45, mats: { berry: 1 } }, 2: { gold: 120, mats: { berry: 2, ball: 1 } }, 3: { gold: 260, mats: { gem: 2, relic: 1 } } }, pending: '重伤治疗费与 Lv.3 免费好伤药待接入' },
  { id: 'ranch_pc', name: '牧场与精灵电脑', category: 'facility', layer: 'object', w: 3, h: 2, max: 1, maxLv: 3, comfort: 10, sheet: 'b', rect: [64, 0, 64, 64], icon: icoStar, workerCap: true, desc: '可派驻 1/2/3 只宠，按有效撤离产出补给', costs: { 1: { gold: 40, mats: { berry: 1 } }, 2: { gold: 140, mats: { berry: 2, gem: 1 } }, 3: { gold: 300, mats: { gem: 2, relic: 1 } } }, pending: 'PC 分盒筛选待接入' },
  { id: 'workshop', name: '精灵球与战术工坊', category: 'facility', layer: 'object', w: 3, h: 2, max: 1, maxLv: 3, comfort: 8, sheet: 'b', rect: [128, 0, 64, 64], icon: icoKey, workerCap: true, serviceId: 'craft', desc: '建成后开放工坊合成，可派驻 1/2/3 只宠享省料/暴击加成', costs: { 1: { gold: 45, mats: { ball: 1 } }, 2: { gold: 150, mats: { ball: 2, gem: 1 } }, 3: { gold: 320, mats: { gem: 2, relic: 1 } } }, pending: 'Boss 房卡配方与 IV 严格门槛待接入' },
  { id: 'training_ground', name: '特训道场与培育屋', category: 'facility', layer: 'object', w: 3, h: 2, max: 1, maxLv: 3, comfort: 10, sheet: 'b', rect: [192, 0, 64, 64], icon: icoHeart, workerCap: true, desc: '可派驻 1/2/3 只宠，按有效撤离推进特训经验', costs: { 1: { gold: 60, mats: { berry: 1, potion: 1 } }, 2: { gold: 160, mats: { gem: 1, herb: 1 } }, 3: { gold: 340, mats: { gem: 2, relic: 1 } } }, pending: 'EV 努力值与严限生育繁育待 IV 系统接入' },
  { id: 'intel_desk', name: '情报台与雷达', category: 'facility', layer: 'object', w: 2, h: 2, max: 1, maxLv: 3, comfort: 8, sheet: 'b', rect: [320, 0, 64, 64], icon: icoMap, desc: '查看累计远征与撤离分档战绩', costs: { 1: { gold: 45, mats: { gem: 1 } }, 2: { gold: 150, mats: { gem: 2 } }, 3: { gold: 320, mats: { gem: 2, relic: 1 } } }, pending: '动态天气预告与头目雷达待接入' },
  // 4 商人驻点（规范 §5.2 名称，建好即入驻）
  { id: 'merchant_akai', name: '护林员·阿凯（补给棚）', category: 'merchant', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 6, sheet: 'b', rect: [384, 0, 64, 64], icon: icoBall, serviceId: 'shop', desc: '建成后开放营地商店（基础球药与补给）', costs: { 1: { gold: 30, mats: { berry: 1 } } }, pending: '商人好感 Lv.1-4 商品阶梯待接入' },
  { id: 'merchant_mei', name: '古董收藏家·梅姨', category: 'merchant', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 8, sheet: 'b', rect: [448, 0, 64, 64], icon: icoGem, desc: '建好即入驻：战利品收购与珍品引导', costs: { 1: { gold: 55, mats: { gem: 1 } } }, pending: '进化石与携带道具商店待接入' },
  { id: 'merchant_tieshan', name: '战术教官·铁山', category: 'merchant', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 8, sheet: 'b', rect: [512, 0, 64, 64], icon: icoShield, desc: '建好即入驻：烟雾弹/逃脱按键与 TM 引导', costs: { 1: { gold: 65, mats: { ball: 2 } } }, pending: '技能机与战术道具商店待接入' },
  { id: 'merchant_lin', name: '基因研究员·林博士', category: 'merchant', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 10, sheet: 'b', rect: [576, 0, 64, 64], icon: icoShard, desc: '建好即入驻：高危样本研究与繁育引导', costs: { 1: { gold: 80, mats: { gem: 1, relic: 1 } } }, pending: '以物易物基因耗材与安全口袋线待接入' },
  // 2 地面铺装（ground 层，无碰撞）
  { id: 'paving_stone', name: '石板小路', category: 'paving', layer: 'ground', w: 1, h: 1, max: 300, maxLv: 1, comfort: 1, sheet: 'e', rect: [176, 0, 16, 16], icon: icoMap, desc: '无碰撞铺装，可叠在建筑下方', costs: { 1: { gold: 10, mats: {} } } },
  { id: 'paving_wood', name: '木栈地板', category: 'paving', layer: 'ground', w: 1, h: 1, max: 300, maxLv: 1, comfort: 1, sheet: 'e', rect: [192, 0, 16, 16], icon: icoMap, desc: '无碰撞木质铺装，自由规划庭院', costs: { 1: { gold: 10, mats: {} } } },
  // 6 营地装饰
  { id: 'decor_flowerbed', name: '翠叶花坛', category: 'decor', layer: 'object', w: 1, h: 1, max: 40, maxLv: 1, comfort: 4, sheet: 'e', rect: [224, 0, 16, 16], icon: icoBerry, desc: '庭院点缀，花草地面可直接穿行，无战力门槛', costs: { 1: { gold: 15, mats: {} } } },
  { id: 'decor_fence', name: '木栅栏', category: 'decor', layer: 'object', w: 1, h: 1, max: 60, maxLv: 1, comfort: 2, sheet: 'o', rect: [48, 272, 16, 16], icon: icoChest, desc: '围合花圃与牧场动线', costs: { 1: { gold: 10, mats: {} } } },
  { id: 'decor_lamp', name: '营地信标灯', category: 'decor', layer: 'object', w: 1, h: 1, max: 24, maxLv: 1, comfort: 5, sheet: 'e', rect: [16, 80, 16, 32], icon: icoHourglass, glow: 'warm', desc: '纯装饰：夜间散发暖黄光晕，零附赠服务', costs: { 1: { gold: 25, mats: {} } } },
  { id: 'decor_campfire', name: '探险篝火', category: 'decor', layer: 'object', w: 1, h: 1, max: 6, maxLv: 1, comfort: 12, sheet: 'e', rect: [240, 0, 16, 16], icon: icoHourglass, glow: 'fire', desc: '营地打卡中心，夜间火光摇曳', costs: { 1: { gold: 40, mats: { berry: 1 } } } },
  { id: 'decor_bench', name: '原木长椅', category: 'decor', layer: 'object', w: 2, h: 1, max: 16, maxLv: 1, comfort: 5, sheet: 'o', rect: [448, 64, 32, 16], icon: icoHeart, desc: '训练家与伙伴歇脚处', costs: { 1: { gold: 20, mats: {} } } },
  { id: 'decor_banner', name: '精灵球旗帜', category: 'decor', layer: 'object', w: 1, h: 1, max: 16, maxLv: 1, comfort: 6, sheet: 'o', rect: [48, 464, 16, 32], icon: icoStar, desc: '营地荣誉旗帜', costs: { 1: { gold: 25, mats: {} } } },
  // 4 神兽荣誉雕像（成就陈列）
  { id: 'statue_articuno', name: '急冻鸟雕像', category: 'statue', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 30, sheet: 'e', rect: [0, 80, 16, 32], icon: icoStatue, bossDex: 144, desc: '首次击败/捕获急冻鸟免费解锁', costs: { 1: { gold: 0, mats: {} } }, pending: '待神兽战结算写入 bossDefeats[144]' },
  { id: 'statue_zapdos', name: '闪电鸟雕像', category: 'statue', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 30, sheet: 'e', rect: [16, 80, 16, 32], icon: icoStatue, bossDex: 145, desc: '首次击败/捕获闪电鸟免费解锁', costs: { 1: { gold: 0, mats: {} } }, pending: '待神兽战结算写入 bossDefeats[145]' },
  { id: 'statue_moltres', name: '火焰鸟雕像', category: 'statue', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 30, sheet: 'e', rect: [32, 80, 16, 32], icon: icoStatue, bossDex: 146, desc: '首次击败/捕获火焰鸟免费解锁', costs: { 1: { gold: 0, mats: {} } }, pending: '待神兽战结算写入 bossDefeats[146]' },
  { id: 'statue_mewtwo', name: '超梦雕像', category: 'statue', layer: 'object', w: 2, h: 2, max: 1, maxLv: 1, comfort: 50, sheet: 'e', rect: [48, 80, 16, 32], icon: icoStatue, bossDex: 150, desc: '首次击败/捕获超梦免费解锁', costs: { 1: { gold: 0, mats: {} } }, pending: '待神兽战结算写入 bossDefeats[150]' },
]);

export const HOME_BY_ID = Object.freeze(Object.fromEntries(HOME_CATALOG.map((c) => [c.id, c])));

export const HOME_RECIPES = Object.freeze([
  { id: 'r_ball', name: '精灵球 ×3', minLv: 1, gold: 25, mats: { berry: 1 }, out: { ball: 3 }, desc: '基础捕捉球补给（代理配方）' },
  { id: 'r_potion', name: '伤药 ×2', minLv: 1, gold: 20, mats: { berry: 1 }, out: { potion: 2 }, desc: '基础回复药剂（代理配方）' },
  { id: 'r_great', name: '超级球 ×2', minLv: 2, gold: 45, mats: { ball: 2, gem: 1 }, out: { great: 2 }, desc: '需工坊 Lv.2' },
  { id: 'r_herb', name: '草药 ×2', minLv: 2, gold: 35, mats: { berry: 2, potion: 1 }, out: { herb: 2 }, desc: '需工坊 Lv.2' },
]);

const DEFAULT_UNLOCKED = [
  'pokemon_center', 'ranch_pc', 'workshop', 'training_ground', 'locker', 'intel_desk',
  'merchant_akai', 'merchant_mei', 'merchant_tieshan', 'merchant_lin',
  'paving_stone', 'paving_wood', 'decor_flowerbed', 'decor_fence',
  'decor_lamp', 'decor_campfire', 'decor_bench', 'decor_banner',
];

function cloneObj(v) {
  return JSON.parse(JSON.stringify(v));
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function getCostLabel(cost) {
  if (!cost) return '免费';
  const parts = [];
  if (cost.gold > 0) parts.push(`${cost.gold}金`);
  for (const [k, n] of Object.entries(cost.mats || {})) {
    if (n > 0) parts.push(`${ITEM_META[k]?.name || k}×${n}`);
  }
  return parts.length ? parts.join(' ') : '免费';
}

function findFreeTileFor(home, id, preferX = INITIAL_LOCKER_TILE.x, preferY = INITIAL_LOCKER_TILE.y) {
  const c = HOME_BY_ID[id];
  if (!c) return { x: 0, y: 0 };
  const fits = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx + c.w > HOME_GRID.width || ty + c.h > HOME_GRID.height) return false;
    if (rectsOverlap(tx, ty, c.w, c.h, SPAWN_TILE.x, SPAWN_TILE.y, 1, 1)) return false;
    if (rectsOverlap(tx, ty, c.w, c.h, 31, 9, 1, 3)) return false;
    for (const ex of home.placements || []) {
      const ec = HOME_BY_ID[ex.buildingId];
      if (ec && rectsOverlap(tx, ty, c.w, c.h, ex.tileX, ex.tileY, ec.w, ec.h)) return false;
    }
    return true;
  };
  if (fits(preferX, preferY)) return { x: preferX, y: preferY };
  for (let r = 1; r <= Math.max(HOME_GRID.width, HOME_GRID.height); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const tx = preferX + dx;
        const ty = preferY + dy;
        if (fits(tx, ty)) return { x: tx, y: ty };
      }
    }
  }
  return { x: preferX, y: preferY };
}

export const SERVICE_BUILDING_MAP = Object.freeze({
  stash: 'locker',
  heal: 'pokemon_center',
  shop: 'merchant_akai',
  craft: 'workshop',
});

export function isServiceOpen(home, serviceId) {
  const bid = SERVICE_BUILDING_MAP[serviceId];
  if (!bid || !home) return false;
  return Boolean(getPlacement(home, bid));
}

export function ensureHomeState(state) {
  if (!state.stash || typeof state.stash !== 'object') state.stash = {};
  if (!Array.isArray(state.team)) state.team = [];
  if (!Array.isArray(state.box)) state.box = [];
  if (!state.stats || typeof state.stats !== 'object') state.stats = {};
  if (!Number.isFinite(state.gold)) state.gold = 0;

  const validNow = Math.max(0, Math.floor(state.stats.validExtracts || 0));
  if (!state.home32 || typeof state.home32 !== 'object') {
    // R39 新档：唯一初始建筑为「营地仓库 (locker)」，门前铺设干净整齐的石板入户小路（与东向道路三行齐平）
    const pavings = [
      { buildingId: 'paving_stone', tileX: 11, tileY: 9, level: 1 },
      { buildingId: 'paving_stone', tileX: 12, tileY: 9, level: 1 },
      { buildingId: 'paving_stone', tileX: 11, tileY: 10, level: 1 },
      { buildingId: 'paving_stone', tileX: 12, tileY: 10, level: 1 },
      { buildingId: 'paving_stone', tileX: 11, tileY: 11, level: 1 },
      { buildingId: 'paving_stone', tileX: 12, tileY: 11, level: 1 },
    ];
    state.home32 = {
      version: 2,
      r39Migrated: true,
      placements: [{ buildingId: 'locker', tileX: INITIAL_LOCKER_TILE.x, tileY: INITIAL_LOCKER_TILE.y, level: 1 }],
      pavings,
      unlockedBuildingIds: [...DEFAULT_UNLOCKED],
      storedBuildings: {},
      storedLevels: { locker: 1 },
      decorStock: {},
      facilityWorkers: {},
      lastValidExtracts: validNow,
      bossDefeats: {},
      claimHistory: { totalClaims: 0, totalItems: 0 },
      trainingLog: { sessions: 0 },
      comfortPeak: 12,
    };
  }
  const h = state.home32;
  if (!Array.isArray(h.placements)) h.placements = [];
  if (!Array.isArray(h.pavings)) h.pavings = [];
  if (!Array.isArray(h.unlockedBuildingIds)) h.unlockedBuildingIds = [...DEFAULT_UNLOCKED];
  for (const id of DEFAULT_UNLOCKED) {
    if (!h.unlockedBuildingIds.includes(id)) h.unlockedBuildingIds.push(id);
  }
  if (!h.storedBuildings || typeof h.storedBuildings !== 'object') h.storedBuildings = {};
  if (!h.storedLevels || typeof h.storedLevels !== 'object') h.storedLevels = {};
  if (!h.decorStock || typeof h.decorStock !== 'object') h.decorStock = {};
  if (!h.facilityWorkers || typeof h.facilityWorkers !== 'object') h.facilityWorkers = {};
  if (!h.bossDefeats || typeof h.bossDefeats !== 'object') h.bossDefeats = {};
  if (!h.claimHistory || typeof h.claimHistory !== 'object') h.claimHistory = { totalClaims: 0, totalItems: 0 };
  if (!h.trainingLog || typeof h.trainingLog !== 'object') h.trainingLog = { sessions: 0 };
  if (!Number.isFinite(h.lastValidExtracts)) h.lastValidExtracts = validNow;

  // R39 旧档一次性无损迁移（仅执行一次，绝不重置玩家真实建造/等级/派驻/物资）
  if (!h.r39Migrated && (h.version || 1) < 2) {
    const storedPcLv = Number(h.storedLevels.pokemon_center || 0);
    // 仅移除「未升级（<= Lv.1）的旧强制免费治疗站赠品」；若玩家已升至 Lv.2+ 则完整保留
    h.placements = h.placements.filter((p) => {
      if (!p || p.buildingId !== 'pokemon_center') return true;
      const lv = Math.max(1, Number(p.level || 1));
      return lv >= 2 || storedPcLv >= 2;
    });
    if (h.storedBuildings.pokemon_center && storedPcLv < 2) {
      delete h.storedBuildings.pokemon_center;
    }
    if (storedPcLv < 2 && !h.placements.some((p) => p.buildingId === 'pokemon_center')) {
      delete h.storedLevels.pokemon_center;
    }
    if (h.facilityWorkers.pokemon_center && !h.placements.some((p) => p.buildingId === 'pokemon_center')) {
      delete h.facilityWorkers.pokemon_center;
    }
    // 若旧档无仓库（既未摆放也未入库），自动补一座营地仓库至不重叠的空位
    const hasLocker = h.placements.some((p) => p.buildingId === 'locker') || Boolean(h.storedBuildings.locker);
    if (!hasLocker) {
      const spot = findFreeTileFor(h, 'locker', INITIAL_LOCKER_TILE.x, INITIAL_LOCKER_TILE.y);
      const lv = Math.max(1, Number(h.storedLevels.locker || 1));
      h.placements.push({ buildingId: 'locker', tileX: spot.x, tileY: spot.y, level: lv });
      h.storedLevels.locker = lv;
    }
    h.version = 2;
    h.r39Migrated = true;
  } else {
    h.version = 2;
    h.r39Migrated = true;
  }

  // 保底：仅当仓库既未放置也未入库时补齐（防止旧异常档软锁）
  if (!h.placements.some((p) => p.buildingId === 'locker') && !h.storedBuildings.locker) {
    const spot = findFreeTileFor(h, 'locker', INITIAL_LOCKER_TILE.x, INITIAL_LOCKER_TILE.y);
    const lv = Math.max(1, Number(h.storedLevels.locker || 1));
    h.placements.push({ buildingId: 'locker', tileX: spot.x, tileY: spot.y, level: lv });
    h.storedLevels.locker = lv;
  }

  // 同步已解锁的神兽雕像
  for (const c of HOME_CATALOG) {
    if (c.bossDex && (h.bossDefeats[c.bossDex] || 0) > 0 && !h.unlockedBuildingIds.includes(c.id)) {
      h.unlockedBuildingIds.push(c.id);
    }
  }
  const cf = calcComfort(h).total;
  h.comfortPeak = Math.max(h.comfortPeak || 0, cf);
  return h;
}

export function isUnlocked(home, id) {
  const c = HOME_BY_ID[id];
  if (!c) return false;
  if (c.bossDex) return (home.bossDefeats?.[c.bossDex] || 0) > 0 || home.unlockedBuildingIds.includes(id);
  return home.unlockedBuildingIds.includes(id);
}

export function getPlacement(home, id) {
  return home.placements.find((p) => p.buildingId === id) || null;
}

export function getFacilityLevel(home, id) {
  return getPlacement(home, id)?.level || 0;
}

export function getWorkerCapacity(id, level) {
  if (!PRODUCTION_FACILITY_IDS.includes(id) || level <= 0) return 0;
  return Math.min(3, Math.max(0, Math.floor(level)));
}

export function getMonKey(mon) {
  if (!mon) return '';
  return mon.instanceId || mon.uid || '';
}

function ensureMonUid(mon, seedIdx = 0) {
  if (mon.instanceId) return mon.instanceId;
  if (!mon.uid) {
    mon.uid = `h${Date.now().toString(36)}_${seedIdx}_${Math.random().toString(36).slice(2, 6)}`;
  }
  return mon.uid;
}

export function findMonByKey(state, key) {
  for (let i = 0; i < state.team.length; i++) {
    if (getMonKey(state.team[i]) === key) return { mon: state.team[i], list: 'team', idx: i };
  }
  for (let i = 0; i < state.box.length; i++) {
    if (getMonKey(state.box[i]) === key) return { mon: state.box[i], list: 'box', idx: i };
  }
  return null;
}

export function getWorkerFacility(home, monKey) {
  if (!monKey) return null;
  for (const fid of PRODUCTION_FACILITY_IDS) {
    if ((home.facilityWorkers[fid] || []).includes(monKey)) return fid;
  }
  return null;
}

export function canAfford(state, cost) {
  if (!cost) return true;
  if ((state.gold || 0) < (cost.gold || 0)) return false;
  for (const [k, n] of Object.entries(cost.mats || {})) {
    if ((state.stash[k] || 0) < n) return false;
  }
  return true;
}

function payCost(state, cost) {
  if (!cost) return;
  state.gold = Math.max(0, (state.gold || 0) - (cost.gold || 0));
  for (const [k, n] of Object.entries(cost.mats || {})) {
    state.stash[k] = Math.max(0, (state.stash[k] || 0) - n);
  }
}

export function canPlaceItem(home, id, tileX, tileY, ignore = null) {
  const c = HOME_BY_ID[id];
  if (!c) return { ok: false, reason: '未知物件' };
  if (!isUnlocked(home, id)) return { ok: false, reason: '尚未解锁蓝图' };
  if (tileX < 0 || tileY < 0 || tileX + c.w > HOME_GRID.width || tileY + c.h > HOME_GRID.height) {
    return { ok: false, reason: '超出可建造草坪' };
  }
  const list = (c.layer === 'ground' ? home.pavings : home.placements).filter(
    (p) => !(ignore && p.buildingId === ignore.buildingId && p.tileX === ignore.tileX && p.tileY === ignore.tileY),
  );
  if (list.filter((p) => p.buildingId === id).length >= c.max) {
    return { ok: false, reason: `已达上限 ${c.max}` };
  }
  // 不封死出生点与码头入口（地面铺装允许）
  if (c.layer === 'object' && rectsOverlap(tileX, tileY, c.w, c.h, SPAWN_TILE.x, SPAWN_TILE.y, 1, 1)) {
    return { ok: false, reason: '不能占用营地出生点' };
  }
  if (c.layer === 'object' && rectsOverlap(tileX, tileY, c.w, c.h, 31, 9, 1, 3)) {
    return { ok: false, reason: '不能堵住出发码头通道' };
  }
  for (const ex of list) {
    const ec = HOME_BY_ID[ex.buildingId];
    if (ec && rectsOverlap(tileX, tileY, c.w, c.h, ex.tileX, ex.tileY, ec.w, ec.h)) {
      return { ok: false, reason: '与现有物件重叠' };
    }
  }
  return { ok: true };
}

export function placeItem(state, id, tileX, tileY) {
  const h = ensureHomeState(state);
  const c = HOME_BY_ID[id];
  const chk = canPlaceItem(h, id, tileX, tileY);
  if (!chk.ok) return chk;
  const fromStored = (c.category === 'facility' || c.category === 'merchant') && Boolean(h.storedBuildings[id]);
  const fromStock = (h.decorStock[id] || 0) > 0;
  const cost = fromStored || fromStock ? null : c.costs[1];
  if (cost && !canAfford(state, cost)) return { ok: false, reason: `资源不足（需 ${getCostLabel(cost)}）` };

  const prev = cloneObj({ p: h.placements, pv: h.pavings, sb: h.storedBuildings, sl: h.storedLevels, ds: h.decorStock, fw: h.facilityWorkers, gold: state.gold, stash: state.stash });
  if (fromStored) delete h.storedBuildings[id];
  else if (fromStock) h.decorStock[id] = Math.max(0, h.decorStock[id] - 1);
  else payCost(state, cost);

  const level = Math.min(c.maxLv, Math.max(1, h.storedLevels[id] || 1));
  const entry = { buildingId: id, tileX, tileY, level };
  if (c.layer === 'ground') h.pavings.push(entry);
  else h.placements.push(entry);
  h.comfortPeak = Math.max(h.comfortPeak || 0, calcComfort(h).total);
  return { ok: true, free: Boolean(fromStored || fromStock), prev };
}

export function moveItem(state, id, fromX, fromY, toX, toY) {
  const h = ensureHomeState(state);
  const c = HOME_BY_ID[id];
  if (!c) return { ok: false, reason: '未知物件' };
  const list = c.layer === 'ground' ? h.pavings : h.placements;
  const target = list.find((p) => p.buildingId === id && p.tileX === fromX && p.tileY === fromY);
  if (!target) return { ok: false, reason: '未找到目标物件' };
  const chk = canPlaceItem(h, id, toX, toY, { buildingId: id, tileX: fromX, tileY: fromY });
  if (!chk.ok) return chk;
  const prev = cloneObj({ p: h.placements, pv: h.pavings, sb: h.storedBuildings, sl: h.storedLevels, ds: h.decorStock, fw: h.facilityWorkers, gold: state.gold, stash: state.stash });
  target.tileX = toX;
  target.tileY = toY;
  return { ok: true, prev };
}

export function recycleItem(state, id, tileX, tileY) {
  const h = ensureHomeState(state);
  const c = HOME_BY_ID[id];
  if (!c) return { ok: false, reason: '未知物件' };
  if (id === 'locker') return { ok: false, reason: '营地仓库可移动重排，不能删除' };
  const list = c.layer === 'ground' ? h.pavings : h.placements;
  const idx = list.findIndex((p) => p.buildingId === id && p.tileX === tileX && p.tileY === tileY);
  if (idx < 0) return { ok: false, reason: '未找到目标物件' };
  const prev = cloneObj({ p: h.placements, pv: h.pavings, sb: h.storedBuildings, sl: h.storedLevels, ds: h.decorStock, fw: h.facilityWorkers, gold: state.gold, stash: state.stash });
  const [removed] = list.splice(idx, 1);
  let released = 0;
  if (c.category === 'facility' || c.category === 'merchant') {
    h.storedLevels[id] = Math.max(h.storedLevels[id] || 1, removed.level || 1);
    h.storedBuildings[id] = true;
    if (h.facilityWorkers[id]?.length) {
      released = h.facilityWorkers[id].length;
      delete h.facilityWorkers[id];
    }
  } else {
    h.decorStock[id] = (h.decorStock[id] || 0) + 1;
  }
  return { ok: true, released, prev };
}

export function salvageDecorStock(state, id) {
  const h = ensureHomeState(state);
  const c = HOME_BY_ID[id];
  if (!c || (c.category !== 'decor' && c.category !== 'paving')) return { ok: false, reason: '仅可拆解库存铺装/装饰' };
  if ((h.decorStock[id] || 0) <= 0) return { ok: false, reason: '库存不足' };
  const cost = c.costs[1] || { gold: 0, mats: {} };
  const refundGold = Math.floor((cost.gold || 0) * 0.8);
  h.decorStock[id] -= 1;
  state.gold = (state.gold || 0) + refundGold;
  for (const [k, n] of Object.entries(cost.mats || {})) {
    state.stash[k] = (state.stash[k] || 0) + n;
  }
  return { ok: true, refundGold, refundMats: cost.mats || {} };
}

export function restoreUndoSnapshot(state, snap) {
  const h = ensureHomeState(state);
  h.placements = cloneObj(snap.p);
  h.pavings = cloneObj(snap.pv);
  h.storedBuildings = cloneObj(snap.sb);
  h.storedLevels = cloneObj(snap.sl);
  h.decorStock = cloneObj(snap.ds);
  h.facilityWorkers = cloneObj(snap.fw);
  state.gold = snap.gold;
  state.stash = cloneObj(snap.stash);
}

export function upgradeFacility(state, id) {
  const h = ensureHomeState(state);
  const c = HOME_BY_ID[id];
  const pl = getPlacement(h, id);
  if (!c || !pl) return { ok: false, reason: '请先建造该设施' };
  if (pl.level >= c.maxLv) return { ok: false, reason: '已达最高等级' };
  const next = pl.level + 1;
  const cost = c.costs[next];
  if (!cost) return { ok: false, reason: '暂无升级配置' };
  if (!canAfford(state, cost)) return { ok: false, reason: `资源不足（需 ${getCostLabel(cost)}）` };
  payCost(state, cost);
  pl.level = next;
  h.storedLevels[id] = next;
  return { ok: true, level: next };
}

export function assignWorker(state, facilityId, sourceList, index) {
  const h = ensureHomeState(state);
  if (!PRODUCTION_FACILITY_IDS.includes(facilityId)) return { ok: false, reason: '该设施不可派驻' };
  const lv = getFacilityLevel(h, facilityId);
  const cap = getWorkerCapacity(facilityId, lv);
  if (lv <= 0) return { ok: false, reason: '请先建造该设施' };
  const list = sourceList === 'team' ? state.team : state.box;
  const mon = list[index];
  if (!mon) return { ok: false, reason: '未找到宝可梦' };
  const key = ensureMonUid(mon, index);
  const elsewhere = getWorkerFacility(h, key);
  if (elsewhere) return { ok: false, reason: `已在「${HOME_BY_ID[elsewhere]?.name || elsewhere}」派驻` };
  const cur = h.facilityWorkers[facilityId] || [];
  if (cur.length >= cap) return { ok: false, reason: `派驻位已满（${cur.length}/${cap}），升级可扩容` };
  // 禁止派驻宠随队出征：从队伍移入待命箱
  if (sourceList === 'team') {
    if (state.team.length <= 1) return { ok: false, reason: '不能派驻最后 1 只出战宝可梦' };
    state.team.splice(index, 1);
    state.box.push(mon);
    if (state.activeIdx >= state.team.length) state.activeIdx = 0;
  }
  h.facilityWorkers[facilityId] = [...cur, key];
  return { ok: true, key, count: h.facilityWorkers[facilityId].length, cap };
}

export function unassignWorker(state, facilityId, monKey, toTeam = false) {
  const h = ensureHomeState(state);
  const cur = h.facilityWorkers[facilityId] || [];
  if (!cur.includes(monKey)) return { ok: false, reason: '未在该设施派驻' };
  h.facilityWorkers[facilityId] = cur.filter((k) => k !== monKey);
  if (toTeam && state.team.length < 6) {
    const found = findMonByKey(state, monKey);
    if (found && found.list === 'box') {
      state.box.splice(found.idx, 1);
      state.team.push(found.mon);
    }
  }
  return { ok: true };
}

// 兼容 §5.4 IV 加成公式；无 ivs 时回退为保守等级估算并标注 simplified: true
export function evaluateWorkerBonus(state, facilityId = 'workshop') {
  const h = ensureHomeState(state);
  const ids = h.facilityWorkers[facilityId] || [];
  const mons = ids.map((k) => findMonByKey(state, k)?.mon).filter(Boolean);
  if (mons.length === 0) return { count: 0, saveRate: 0, critRate: 0, speedMult: 1, simplified: false };
  const hasFullIv = mons.every((m) => m.ivs && typeof m.ivs === 'object');
  if (hasFullIv) {
    const scored = mons.map((m) => {
      const ivs = m.ivs;
      const sum = (ivs.hp || 0) + (ivs.atk || 0) + (ivs.def || 0) + (ivs.spa || 0) + (ivs.spd || 0) + (ivs.spe || 0);
      const p = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].filter((k) => ivs[k] === 31).length;
      const r = Math.min(1, sum / 186);
      const pr = p / 6;
      return { save: 0.16 * r + 0.1 * pr + (ivs.def === 31 ? 0.04 : 0) + (ivs.spd === 31 ? 0.04 : 0), crit: 0.08 * r + 0.14 * pr + (ivs.spa === 31 ? 0.06 : 0) + (ivs.atk === 31 ? 0.05 : 0), spd: 0.5 * r + 0.25 * pr + (ivs.spe === 31 ? 0.15 : 0), power: r + pr };
    }).sort((a, b) => b.power - a.power);
    const w = [1, 0.5, 0.25];
    let save = 0, crit = 0, spd = 0;
    scored.forEach((s, i) => { save += s.save * (w[i] || 0.1); crit += s.crit * (w[i] || 0.1); spd += s.spd * (w[i] || 0.1); });
    if (scored.length > 1) spd += 0.1 * Math.min(scored.length - 1, 2);
    return { count: mons.length, saveRate: Math.min(0.35, save), critRate: Math.min(0.4, crit), speedMult: Math.min(2.2, 1 + spd), simplified: false };
  }
  const lvSum = mons.reduce((acc, m) => acc + Math.min(100, Math.max(1, m.level || 1)), 0);
  return {
    count: mons.length,
    saveRate: Math.min(0.15, Number((lvSum * 0.002 + mons.length * 0.02).toFixed(3))),
    critRate: Math.min(0.2, Number((lvSum * 0.003 + mons.length * 0.03).toFixed(3))),
    speedMult: Math.min(1.6, Number((1 + lvSum * 0.006 + (mons.length - 1) * 0.1).toFixed(2))),
    simplified: true,
  };
}

export function getPendingValidExtracts(state) {
  const h = ensureHomeState(state);
  const total = Math.max(0, Math.floor(state.stats?.validExtracts || 0));
  return Math.max(0, total - (h.lastValidExtracts || 0));
}

export function claimProduction(state) {
  const h = ensureHomeState(state);
  const delta = getPendingValidExtracts(state);
  if (delta <= 0) return { ok: false, reason: '暂无可结算的有效撤离周期' };
  const ranchLv = getFacilityLevel(h, 'ranch_pc');
  const ranchWorkers = (h.facilityWorkers.ranch_pc || []).length;
  const dojoLv = getFacilityLevel(h, 'training_ground');
  const dojoWorkers = h.facilityWorkers.training_ground || [];
  const rewards = {};
  if (ranchLv > 0 && ranchWorkers > 0) {
    rewards.berry = (rewards.berry || 0) + delta * ranchWorkers * ranchLv;
    if (ranchLv >= 2) rewards.potion = (rewards.potion || 0) + delta;
    if (ranchLv >= 3) rewards.gem = (rewards.gem || 0) + delta;
  }
  let trained = 0;
  if (dojoLv > 0 && dojoWorkers.length > 0) {
    for (const k of dojoWorkers) {
      const f = findMonByKey(state, k);
      if (f?.mon && (f.mon.level || 1) < 100) {
        f.mon.level = Math.min(100, (f.mon.level || 1) + delta * (dojoLv >= 3 ? 2 : 1));
        f.mon.maxHp = Math.max(f.mon.maxHp || 20, 28 + f.mon.level * 4 + 2);
        f.mon.hp = f.mon.maxHp;
        trained += 1;
      }
    }
    h.trainingLog.sessions = (h.trainingLog.sessions || 0) + delta;
  }
  if (getFacilityLevel(h, 'pokemon_center') >= 3) {
    rewards.potion = (rewards.potion || 0) + delta;
  }
  let totalItems = 0;
  for (const [k, n] of Object.entries(rewards)) {
    state.stash[k] = (state.stash[k] || 0) + n;
    totalItems += n;
  }
  h.lastValidExtracts = Math.max(0, Math.floor(state.stats?.validExtracts || 0));
  h.claimHistory.totalClaims = (h.claimHistory.totalClaims || 0) + 1;
  h.claimHistory.totalItems = (h.claimHistory.totalItems || 0) + totalItems;
  return { ok: true, delta, rewards, trained };
}

export function craftRecipe(state, recipeId, rng = Math.random) {
  const h = ensureHomeState(state);
  const lv = getFacilityLevel(h, 'workshop');
  const rec = HOME_RECIPES.find((r) => r.id === recipeId);
  if (!rec) return { ok: false, reason: '未知配方' };
  if (lv <= 0) return { ok: false, reason: '请先建造工坊' };
  if (lv < rec.minLv) return { ok: false, reason: `需工坊 Lv.${rec.minLv}` };
  const bonus = evaluateWorkerBonus(state, 'workshop');
  const mats = {};
  for (const [k, n] of Object.entries(rec.mats || {})) {
    mats[k] = Math.max(1, Math.ceil(n * (1 - bonus.saveRate) - 1e-9));
  }
  const cost = { gold: rec.gold, mats };
  if (!canAfford(state, cost)) return { ok: false, reason: `资源不足（需 ${getCostLabel(cost)}）` };
  payCost(state, cost);
  const crit = bonus.critRate > 0 && rng() < bonus.critRate;
  const gained = {};
  for (const [k, n] of Object.entries(rec.out)) {
    const qty = n + (crit ? 1 : 0);
    state.stash[k] = (state.stash[k] || 0) + qty;
    gained[k] = qty;
  }
  return { ok: true, gained, crit, bonus };
}

export function calcComfort(home) {
  let total = 0, decorCount = 0, facilityCount = 0, merchantCount = 0;
  for (const p of home.placements || []) {
    const c = HOME_BY_ID[p.buildingId];
    if (!c) continue;
    total += c.comfort || 0;
    if (c.category === 'decor' || c.category === 'statue') decorCount += 1;
    else if (c.category === 'facility') facilityCount += 1;
    else if (c.category === 'merchant') merchantCount += 1;
  }
  for (const pv of home.pavings || []) {
    total += HOME_BY_ID[pv.buildingId]?.comfort || 0;
  }
  return { total, decorCount, pavingCount: (home.pavings || []).length, facilityCount, merchantCount };
}

export function evaluateAchievements(state) {
  const h = ensureHomeState(state);
  const st = state.stats || {};
  const cf = calcComfort(h);
  const anyLv2 = PRODUCTION_FACILITY_IDS.some((fid) => getFacilityLevel(h, fid) >= 2);
  return [
    { id: 'a_run', title: '初次启程', desc: '完成 1 次探险', done: (st.runs || 0) >= 1, prog: `${st.runs || 0}/1` },
    { id: 'a_valid', title: '有效撤离', desc: '完成 1 次 ≥300 分有效撤离', done: (st.validExtracts || 0) >= 1, prog: `${st.validExtracts || 0}/1` },
    { id: 'a_adv', title: '进阶探险家', desc: '完成 1 次 ≥600 分撤离', done: (st.advExtracts || 0) >= 1, prog: `${st.advExtracts || 0}/1` },
    { id: 'a_master', title: '大师远征家', desc: '完成 1 次 ≥1000 分撤离', done: (st.masterExtracts || 0) >= 1, prog: `${st.masterExtracts || 0}/1` },
    { id: 'a_catch', title: '初次捕获', desc: '累计捕获 1 只宝可梦', done: (st.caught || 0) >= 1, prog: `${st.caught || 0}/1` },
    { id: 'a_craft', title: '营地巧匠', desc: '任意生产设施达到 Lv.2', done: anyLv2, prog: anyLv2 ? '1/1' : '0/1' },
    { id: 'a_all6', title: '六业俱兴', desc: '建造全部 6 座核心设施', done: cf.facilityCount >= 6, prog: `${cf.facilityCount}/6` },
    { id: 'a_comfort', title: '温馨家园', desc: '家园舒适度达到 60', done: Math.max(cf.total, h.comfortPeak || 0) >= 60, prog: `${Math.max(cf.total, h.comfortPeak || 0)}/60` },
  ];
}

// === 素材加载、像素缩略图与营地渲染器 ===
const sheets = { b: null, o: null, e: null };
const thumbCache = new Map();
let sheetsInit = false;

function loadSheets(onReady) {
  if (typeof Image === 'undefined') return;
  if (sheetsInit) {
    if (sheets.b?.complete && sheets.o?.complete && sheets.e?.complete) onReady?.();
    return;
  }
  sheetsInit = true;
  const map = { b: buildingsUrl, o: overworldUrl, e: extrasUrl };
  let left = 3;
  for (const [k, url] of Object.entries(map)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      sheets[k] = img;
      thumbCache.clear();
      left -= 1;
      if (left <= 0) onReady?.();
    };
    img.onerror = () => {
      left -= 1;
      if (left <= 0) onReady?.();
    };
    img.src = url;
  }
}

function getThumbUrl(item) {
  if (!item) return '';
  const img = sheets[item.sheet];
  if (!img || !img.complete || !img.naturalWidth || typeof document === 'undefined') return item.icon || '';
  if (thumbCache.has(item.id)) return thumbCache.get(item.id);
  try {
    const [sx, sy, sw, sh] = item.rect;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const url = c.toDataURL();
    thumbCache.set(item.id, url);
    return url;
  } catch {
    return item.icon || '';
  }
}

function hash2(x, y) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function blit(ctx, img, rect, dx, dy, dw, dh) {
  if (!img) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, rect[0], rect[1], rect[2], rect[3], Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
}

function drawMonIconFallback(mon) {
  if (!mon) return '';
  const meta = Number.isInteger(mon.dexId) ? getMonMetaByDex(mon.dexId) : getMonMeta(mon.id || 0);
  return meta?.icon || icoBall;
}

function drawEntityWalk(ctx, mon, x, y, size, dir, t) {
  if (!mon) return;
  if (Number.isInteger(mon.dexId) && drawWalkByDex(ctx, mon.dexId, x, y, size, dir, t)) return;
  drawWalk(ctx, mon.id || 0, x, y, size, dir, t);
}

function monDisplayName(mon) {
  if (!mon) return '宝可梦';
  return mon.name || mon.nickname || names[mon.id] || `精灵#${mon.dexId || mon.id || 0}`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// === 家园运行时 UI（奶白深蓝双屏 + 横屏宽屏） ===
let activeSession = null;

function getFenceRect(home, tx, ty) {
  const l = hasFenceAt(home, tx - 1, ty);
  const r = hasFenceAt(home, tx + 1, ty);
  const u = hasFenceAt(home, tx, ty - 1);
  const d = hasFenceAt(home, tx, ty + 1);
  if ((u || d) && !l && !r) return [32, 288, 16, 16]; // FENCE_V
  if (l && r) return [48, 272, 16, 16]; // FENCE_M
  if (!l && r) return [32, 272, 16, 16]; // FENCE_L
  if (l && !r) return [64, 272, 16, 16]; // FENCE_R
  return [48, 272, 16, 16];
}

function getBuildingTag(c, level) {
  const short = {
    locker: '仓库',
    pokemon_center: '治疗站',
    ranch_pc: '牧场',
    workshop: '工坊',
    training_ground: '道场',
    intel_desk: '情报台',
    merchant_akai: '阿凯店',
    merchant_mei: '梅姨摊',
    merchant_tieshan: '铁山棚',
    merchant_lin: '林博士',
  }[c.id] || c.name.slice(0, 3);
  return `${short} Lv.${level}`;
}

function getHeroSummary(state) {
  const team = Array.isArray(state.team) ? state.team : [];
  if (team.length === 0) {
    return {
      empty: true,
      allFainted: false,
      teamCount: 0,
      teamAlive: 0,
      lead: null,
      icon: UI_ICO.heart,
      name: '暂无出战精灵',
      level: 0,
      hp: 0,
      maxHp: 0,
      pct: 0,
      hpClass: 'is-hp-low',
    };
  }
  const activeIdx = Number.isInteger(state.activeIdx) && state.activeIdx >= 0 && state.activeIdx < team.length ? state.activeIdx : 0;
  const aliveList = team.filter((m) => m && Number(m.hp || 0) > 0);
  const lead = team[activeIdx] || team[0];
  const level = Number.isFinite(lead?.level) ? Math.max(1, Math.floor(lead.level)) : 1;
  const maxHp = Math.max(1, Number.isFinite(lead?.maxHp) && lead.maxHp > 0 ? Math.round(lead.maxHp) : (28 + level * 4));
  const hp = Math.max(0, Math.min(maxHp, Math.round(Number.isFinite(lead?.hp) ? lead.hp : maxHp)));
  const pct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
  const hpClass = pct > 50 ? 'is-hp-high' : pct > 20 ? 'is-hp-mid' : 'is-hp-low';
  return {
    empty: false,
    allFainted: aliveList.length === 0,
    teamCount: team.length,
    teamAlive: aliveList.length,
    lead,
    icon: drawMonIconFallback(lead),
    name: monDisplayName(lead),
    level,
    hp,
    maxHp,
    pct,
    hpClass,
  };
}

export const PLAYER_FOOT = Object.freeze({ rx: 9, ry: 5, oy: -2 });
export const FOLLOWER_FOOT = Object.freeze({ rx: 8, ry: 4, oy: -2 });

// 确定性自然林地边框（仅落在可建造草坪外缘，杜绝随机散点和机械棋盘；绘制与树干碰撞共用同一源）
const FOREST_BORDER_TREES = Object.freeze([
  // 北缘主林带（双层错落，预留东侧海湾视野）
  [0, 0, 0], [2, 0, 0], [4, 0, 1], [6, 0, 0], [8, 0, 0], [10, 0, 0], [12, 0, 1], [14, 0, 0],
  [16, 0, 0], [18, 0, 1], [20, 0, 0], [22, 0, 0], [24, 0, 0], [26, 0, 1], [28, 0, 0], [30, 0, 0], [32, 0, 0],
  [1, 1, 0], [3, 1, 0], [7, 1, 1], [11, 1, 0], [17, 1, 0], [23, 1, 1], [29, 1, 0], [33, 1, 0],
  // 西缘林带（自然收拢）
  [0, 2, 0], [0, 4, 1], [0, 6, 0], [0, 8, 0], [0, 10, 0], [0, 12, 1], [0, 14, 0],
  [0, 16, 0], [0, 18, 0], [0, 20, 1], [0, 22, 0], [0, 24, 0], [0, 26, 0],
  [1, 5, 0], [1, 11, 0], [1, 17, 1], [1, 23, 0],
  // 南缘主林带（双层错落）
  [0, 28, 0], [2, 28, 0], [4, 28, 0], [6, 28, 1], [8, 28, 0], [10, 28, 0], [12, 28, 0], [14, 28, 1],
  [16, 28, 0], [18, 28, 0], [20, 28, 0], [22, 28, 1], [24, 28, 0], [26, 28, 0], [28, 28, 0], [30, 28, 1], [32, 28, 0],
  [1, 27, 0], [5, 27, 1], [9, 27, 0], [15, 27, 0], [21, 27, 1], [27, 27, 0], [31, 27, 0],
]);

// 仅在林缘/码头旁做有章法的固定小景（纯地面花草可走，零附赠服务）
const BORDER_FLORA = Object.freeze([
  [2, 3, [0, 128, 16, 16]], [2, 4, [16, 128, 16, 16]],
  [2, 25, [0, 128, 16, 16]], [2, 26, [16, 128, 16, 16]],
  [33, 2, [0, 128, 16, 16]], [34, 2, [16, 128, 16, 16]],
  [33, 27, [0, 128, 16, 16]], [34, 27, [16, 128, 16, 16]],
]);

// 场景固定实体物件（绘制、前后遮挡 sortY 与脚底碰撞共用单一数据源，零附赠服务）
const WORLD_SOLID_PROPS = Object.freeze([
  { id: 'honor_board', sheet: 'o', rect: [544, 32, 16, 16], dx: HONOR_BOARD_WORLD.x * HOME_TILE, dy: HONOR_BOARD_WORLD.y * HOME_TILE, dw: 32, dh: 32, col: { x: HONOR_BOARD_WORLD.x * HOME_TILE + 5, y: HONOR_BOARD_WORLD.y * HOME_TILE + 14, w: 22, h: 16 }, sortY: HONOR_BOARD_WORLD.y * HOME_TILE + 30 },
  { id: 'pier_sign', sheet: 'o', rect: [544, 32, 16, 16], dx: 34 * HOME_TILE, dy: 11 * HOME_TILE, dw: 32, dh: 32, col: { x: 34 * HOME_TILE + 6, y: 11 * HOME_TILE + 14, w: 20, h: 16 }, sortY: 11 * HOME_TILE + 30 },
  { id: 'pier_crate_n', sheet: 'o', rect: [480, 0, 16, 16], dx: 35 * HOME_TILE, dy: 11 * HOME_TILE, dw: 32, dh: 32, col: { x: 35 * HOME_TILE + 3, y: 11 * HOME_TILE + 10, w: 26, h: 20 }, sortY: 11 * HOME_TILE + 30 },
  { id: 'pier_crate_s', sheet: 'o', rect: [480, 0, 16, 16], dx: 35 * HOME_TILE, dy: 15 * HOME_TILE, dw: 32, dh: 32, col: { x: 35 * HOME_TILE + 3, y: 15 * HOME_TILE + 10, w: 26, h: 20 }, sortY: 15 * HOME_TILE + 30 },
  { id: 'pier_post_n', sheet: 'o', rect: [32, 288, 16, 16], dx: 38 * HOME_TILE + 8, dy: 12 * HOME_TILE, dw: 32, dh: 32, col: { x: 38 * HOME_TILE + 14, y: 12 * HOME_TILE + 10, w: 18, h: 20 }, sortY: 12 * HOME_TILE + 28 },
  { id: 'pier_post_s', sheet: 'o', rect: [32, 288, 16, 16], dx: 38 * HOME_TILE + 8, dy: 14 * HOME_TILE, dw: 32, dh: 32, col: { x: 38 * HOME_TILE + 14, y: 14 * HOME_TILE + 10, w: 18, h: 20 }, sortY: 14 * HOME_TILE + 28 },
]);

function hasFenceAt(home, tx, ty) {
  return (home?.placements || []).some((p) => p.buildingId === 'decor_fence' && p.tileX === tx && p.tileY === ty);
}

export function getPlacementCollider(home, p) {
  const c = HOME_BY_ID[p?.buildingId];
  if (!c || c.layer === 'ground' || c.id === 'decor_flowerbed') return null; // 草花路面可走
  const dx = (BUILDABLE_OFFSET.x + p.tileX) * HOME_TILE;
  const dy = (BUILDABLE_OFFSET.y + p.tileY) * HOME_TILE;
  if (c.category === 'facility' || c.category === 'merchant') {
    return { kind: c.category, id: c.id, x: dx + 2, y: dy + 4, w: c.w * HOME_TILE - 4, h: c.h * HOME_TILE - 6, sortY: dy + c.h * HOME_TILE };
  }
  if (c.category === 'statue') {
    return { kind: 'statue', id: c.id, x: dx + 10, y: dy + 22, w: c.w * HOME_TILE - 20, h: c.h * HOME_TILE - 24, sortY: dy + c.h * HOME_TILE };
  }
  if (c.id === 'decor_bench') {
    return { kind: 'decor', id: c.id, x: dx + 4, y: dy + 10, w: c.w * HOME_TILE - 8, h: 18, sortY: dy + 30 };
  }
  if (c.id === 'decor_fence') {
    const l = hasFenceAt(home, p.tileX - 1, p.tileY);
    const r = hasFenceAt(home, p.tileX + 1, p.tileY);
    const u = hasFenceAt(home, p.tileX, p.tileY - 1);
    const d = hasFenceAt(home, p.tileX, p.tileY + 1);
    const left = l ? dx : dx + 2;
    const right = r ? dx + HOME_TILE : dx + HOME_TILE - 2;
    const top = u ? dy : dy + 12;
    const bottom = d ? dy + HOME_TILE : dy + HOME_TILE - 2;
    return { kind: 'fence', id: c.id, x: left, y: top, w: right - left, h: bottom - top, sortY: dy + 30 };
  }
  if (c.id === 'decor_lamp') {
    return { kind: 'decor', id: c.id, x: dx + 7, y: dy + 16, w: 18, h: 14, sortY: dy + 30 };
  }
  if (c.id === 'decor_campfire') {
    return { kind: 'decor', id: c.id, x: dx + 4, y: dy + 12, w: 24, h: 16, sortY: dy + 28 };
  }
  if (c.id === 'decor_banner') {
    return { kind: 'decor', id: c.id, x: dx + 8, y: dy + 18, w: 16, h: 12, sortY: dy + 30 };
  }
  return { kind: 'object', id: c.id, x: dx + 2, y: dy + 6, w: c.w * HOME_TILE - 4, h: c.h * HOME_TILE - 8, sortY: dy + c.h * HOME_TILE };
}

export function getSolidRects(home) {
  const rects = [];
  for (const [tx, ty] of FOREST_BORDER_TREES) {
    rects.push({ kind: 'tree', id: `tree_${tx}_${ty}`, x: tx * HOME_TILE + 12, y: ty * HOME_TILE + 38, w: 40, h: 24, sortY: ty * HOME_TILE + 60 });
  }
  for (const pr of WORLD_SOLID_PROPS) {
    rects.push({ kind: 'prop', id: pr.id, x: pr.col.x, y: pr.col.y, w: pr.col.w, h: pr.col.h, sortY: pr.sortY });
  }
  for (const p of home?.placements || []) {
    const col = getPlacementCollider(home, p);
    if (col) rects.push(col);
  }
  return rects;
}

function getFootBox(x, y, foot = PLAYER_FOOT) {
  const rx = foot?.rx ?? PLAYER_FOOT.rx;
  const ry = foot?.ry ?? PLAYER_FOOT.ry;
  const oy = foot?.oy ?? PLAYER_FOOT.oy;
  return { l: x - rx, r: x + rx, t: y + oy - ry, b: y + oy + ry };
}

function boxOverlapsRect(box, rect) {
  return box.l < rect.x + rect.w && box.r > rect.x && box.t < rect.y + rect.h && box.b > rect.y;
}

function isOutOfHomeBounds(box) {
  if (box.l < 3 * HOME_TILE || box.t < 3 * HOME_TILE || box.b > 27 * HOME_TILE) return true;
  if (box.r > 36 * HOME_TILE) {
    const onPier = box.t >= 12 * HOME_TILE + 6 && box.b <= 15 * HOME_TILE - 6 && box.r <= 38 * HOME_TILE + 12;
    if (!onPier) return true;
  }
  return false;
}

function collidesWithSolids(solids, x, y, foot = PLAYER_FOOT) {
  const box = getFootBox(x, y, foot);
  if (isOutOfHomeBounds(box)) return true;
  for (let i = 0; i < solids.length; i++) {
    if (boxOverlapsRect(box, solids[i])) return true;
  }
  return false;
}

export function isFootBlocked(home, x, y, foot = PLAYER_FOOT) {
  return collidesWithSolids(getSolidRects(home), x, y, foot);
}

// 真实脚底 AABB 分步碰撞解析：防止斜向穿角与快速穿墙，支持沿墙顺滑滑动
export function moveEntityWithCollision(home, entity, moveX, moveY, foot = PLAYER_FOOT) {
  const maxDelta = Math.max(Math.abs(moveX), Math.abs(moveY));
  if (!(maxDelta > 0)) return false;
  const steps = Math.max(1, Math.ceil(maxDelta / 4));
  const sx = moveX / steps;
  const sy = moveY / steps;
  const solids = getSolidRects(home);
  const startX = entity.x;
  const startY = entity.y;
  let curX = startX;
  let curY = startY;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && sy !== 0) {
      const canX = !collidesWithSolids(solids, curX + sx, curY, foot);
      const canY = !collidesWithSolids(solids, curX, curY + sy, foot);
      if (canX && canY && !collidesWithSolids(solids, curX + sx, curY + sy, foot)) {
        curX += sx;
        curY += sy;
        continue;
      }
      // 任一正交投影受阻时严禁直接斜穿角；仅沿可通行的轴滑动
      if (canX && !collidesWithSolids(solids, curX + sx, curY, foot)) curX += sx;
      else if (canY && !collidesWithSolids(solids, curX, curY + sy, foot)) curY += sy;
      continue;
    }
    if (sx !== 0 && !collidesWithSolids(solids, curX + sx, curY, foot)) curX += sx;
    if (sy !== 0 && !collidesWithSolids(solids, curX, curY + sy, foot)) curY += sy;
  }
  entity.x = curX;
  entity.y = curY;
  return Math.hypot(curX - startX, curY - startY) > 0.05;
}

function wouldTrapEntity(home, buildingId, tileX, tileY, entityX, entityY, foot = PLAYER_FOOT) {
  const col = getPlacementCollider(home, { buildingId, tileX, tileY });
  if (!col) return false;
  return boxOverlapsRect(getFootBox(entityX, entityY, foot), col);
}

function hitTestPlacement(home, tx, ty) {
  for (let i = home.placements.length - 1; i >= 0; i--) {
    const p = home.placements[i];
    const c = HOME_BY_ID[p.buildingId];
    if (c && tx >= p.tileX && tx < p.tileX + c.w && ty >= p.tileY && ty < p.tileY + c.h) return p;
  }
  for (let i = home.pavings.length - 1; i >= 0; i--) {
    const p = home.pavings[i];
    if (tx === p.tileX && ty === p.tileY) return p;
  }
  return null;
}

function findNearestInteractable(home, px, py) {
  const candidates = [];
  const pwx = px / HOME_TILE;
  const pwy = py / HOME_TILE;
  // 固定出发码头（仅提供出发跳转，零附赠治疗/商店服务）
  candidates.push({
    kind: 'dock',
    id: 'departure_dock',
    name: '出发码头',
    dist: Math.hypot(pwx - (DEPARTURE_DOCK_WORLD.x + 0.5), pwy - (DEPARTURE_DOCK_WORLD.y + 0.5)),
  });
  // 荣誉陈列牌
  candidates.push({
    kind: 'board',
    id: 'honor_board',
    name: '荣誉陈列牌',
    dist: Math.hypot(pwx - (HONOR_BOARD_WORLD.x + 0.5), pwy - (HONOR_BOARD_WORLD.y + 0.5)),
  });
  for (const p of home.placements) {
    const c = HOME_BY_ID[p.buildingId];
    if (!c) continue;
    const cx = BUILDABLE_OFFSET.x + p.tileX + c.w / 2;
    const cy = BUILDABLE_OFFSET.y + p.tileY + c.h;
    const d = Math.hypot(pwx - cx, pwy - cy);
    if (d <= Math.max(1.85, c.w * 0.72 + 0.9)) {
      candidates.push({ kind: 'placement', id: p.buildingId, placement: p, name: c.name, dist: d });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0] && candidates[0].dist <= 2.35 ? candidates[0] : null;
}

export function openHome({
  state,
  save = () => {},
  toast = () => {},
  primary = false,
  onAction = null,
  isBlocked = () => false,
} = {}) {
  if (!state || typeof state !== 'object') return null;
  if (typeof document === 'undefined') return null;
  if (activeSession) activeSession.close(false);

  const isPrimary = Boolean(primary);
  const checkBlocked = () => {
    try { return Boolean(isBlocked?.()); } catch { return false; }
  };
  const emitAction = (id) => {
    if (typeof onAction === 'function') {
      onAction(id);
      return true;
    }
    return false;
  };

  let home = ensureHomeState(state);
  const root = document.createElement('div');
  root.id = 'h32-root';
  root.className = `h32-root is-walk${isPrimary ? ' h32-primary' : ''}`;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', '营地家园');
  root.innerHTML = `
    <div class="h32-top">
      <canvas class="h32-cvs" id="h32-cvs"></canvas>
      <div class="h32-hud-tl" id="h32-hud-tl"></div>
      <div class="h32-hud-tr">
        <button type="button" class="h32-btn is-sm" id="h32-night">昼</button>
        ${isPrimary ? '' : '<button type="button" class="h32-btn is-sm is-navy" id="h32-exit">返回营地</button>'}
      </div>
      <div class="h32-mode-hint" id="h32-mode-hint" hidden></div>
      <button type="button" class="h32-prompt" id="h32-prompt" hidden></button>
      <div class="h32-toast" id="h32-toast" hidden></div>
    </div>
    <div class="h32-lower">
      <div class="h39-dock" id="h39-dock">
        <div class="h39-main-row">
          <button type="button" class="h39-rescue" id="h39-rescue" aria-label="队伍状态与救助"></button>
          <button type="button" class="h39-go" id="h39-go">
            <img class="h32-ico" src="${UI_ICO.dock}" alt="" />
            <span>出发</span>
          </button>
        </div>
        <div class="h39-nav" id="h39-nav">
          <button type="button" class="h32-btn is-sm h39-nav-btn" id="h39-online"><img class="h32-ico" src="${UI_ICO.shield}" alt="" /><span>联机</span></button>
          <button type="button" class="h32-btn is-sm h39-nav-btn" id="h39-team"><img class="h32-ico" src="${UI_ICO.star}" alt="" /><span>队伍</span></button>
          <button type="button" class="h32-btn is-sm h39-nav-btn" id="h39-stash"><img class="h32-ico" src="${UI_ICO.chest}" alt="" /><span>仓库</span></button>
          <button type="button" class="h32-btn is-sm h39-nav-btn" id="h39-options"><img class="h32-ico" src="${UI_ICO.settings}" alt="" /><span>设置</span></button>
        </div>
      </div>
      <div class="h32-modebar" id="h32-modebar">
        <button type="button" class="h32-btn is-active" data-mode="walk">走动</button>
        <button type="button" class="h32-btn" data-mode="place">建造</button>
        <button type="button" class="h32-btn" data-mode="move">重排</button>
        <button type="button" class="h32-btn" data-mode="recycle">回收</button>
        <button type="button" class="h32-btn" id="h32-undo" disabled>撤销</button>
        <button type="button" class="h32-btn" id="h32-ach-btn">陈列</button>
      </div>
      <div class="h32-claim-bar" id="h32-claim-bar" hidden></div>
      <div class="h32-body" id="h32-body"></div>
      <div class="h32-panel" id="h32-panel" hidden></div>
    </div>
  `;
  document.body.appendChild(root);

  const cvs = root.querySelector('#h32-cvs');
  const ctx = cvs.getContext('2d');
  const hudTl = root.querySelector('#h32-hud-tl');
  const nightBtn = root.querySelector('#h32-night');
  const exitBtn = root.querySelector('#h32-exit');
  const modeHintEl = root.querySelector('#h32-mode-hint');
  const promptBtn = root.querySelector('#h32-prompt');
  const localToastEl = root.querySelector('#h32-toast');
  const modebarEl = root.querySelector('#h32-modebar');
  const undoBtn = root.querySelector('#h32-undo');
  const achBtn = root.querySelector('#h32-ach-btn');
  const claimBarEl = root.querySelector('#h32-claim-bar');
  const bodyEl = root.querySelector('#h32-body');
  const panelEl = root.querySelector('#h32-panel');
  const rescueBtn = root.querySelector('#h39-rescue');
  const goBtn = root.querySelector('#h39-go');
  const onlineBtn = root.querySelector('#h39-online');
  const teamBtn = root.querySelector('#h39-team');
  const stashBtn = root.querySelector('#h39-stash');
  const optionsBtn = root.querySelector('#h39-options');

  let closed = false;
  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let mode = 'walk';
  let tab = 'facility';
  let selectedBuildId = 'pokemon_center';
  let moveTarget = null;
  let panelState = null;
  let hoverTile = null;
  let nightView = Boolean(state.night);
  let walkGoal = null;
  let toastTimer = null;
  let joyVec = { x: 0, y: 0 };
  let joyActive = false;
  let joyPointerId = null;
  let viewW = 360;
  let viewH = 260;
  let camX = 0;
  let camY = 0;
  let wasBlocked = false;
  const undoStack = [];
  const keys = new Set();

  const player = {
    x: (BUILDABLE_OFFSET.x + SPAWN_TILE.x + 0.5) * HOME_TILE,
    y: (BUILDABLE_OFFSET.y + SPAWN_TILE.y + 0.8) * HOME_TILE,
    dir: 'down',
    walkTime: 0,
    moving: false,
  };

  const follower = {
    x: (BUILDABLE_OFFSET.x + SPAWN_TILE.x + 0.5) * HOME_TILE - 26,
    y: (BUILDABLE_OFFSET.y + SPAWN_TILE.y + 0.8) * HOME_TILE + 14,
    dir: 'down',
    walkTime: 0,
    monKey: '',
  };

  const persist = () => {
    try { save(); } catch { /* ignore save error */ }
  };

  const notify = (msg, ms = 1900) => {
    localToastEl.textContent = msg;
    localToastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { localToastEl.hidden = true; }, ms);
    try { toast(msg, ms); } catch { /* ignore */ }
  };

  const pushUndo = (prev) => {
    if (!prev) return;
    undoStack.push(prev);
    if (undoStack.length > 20) undoStack.shift();
    undoBtn.disabled = false;
  };

  const syncPrimaryChrome = () => {
    const hero = getHeroSummary(state);
    rescueBtn.classList.toggle('is-alert', hero.empty || hero.allFainted);
    rescueBtn.classList.toggle('is-empty', hero.empty);
    if (hero.empty) {
      rescueBtn.innerHTML = `
        <span class="h39-rescue-ava is-empty"><img src="${hero.icon}" alt="" /></span>
        <span class="h39-rescue-info">
          <strong>${esc(hero.name)}</strong>
          <small>0/0 · 点此救助</small>
        </span>
        <span class="h39-rescue-badge is-alert">救助</span>
      `;
    } else {
      const subText = hero.allFainted
        ? '全队濒死 · 点此救助'
        : `Lv.${hero.level} · HP ${hero.hp}/${hero.maxHp}`;
      rescueBtn.innerHTML = `
        <span class="h39-rescue-ava ${hero.allFainted ? 'is-fainted' : ''}"><img src="${hero.icon}" alt="" /></span>
        <span class="h39-rescue-info">
          <strong>${esc(hero.name)} <small class="h39-team-cnt">${hero.teamAlive}/${hero.teamCount}</small></strong>
          <span class="h39-hp-track"><span class="h39-hp-fill ${hero.hpClass}" style="width:${hero.pct}%"></span></span>
          <small>${esc(subText)}</small>
        </span>
        <span class="h39-rescue-badge ${hero.allFainted ? 'is-alert' : ''}">${hero.allFainted ? '救助' : '恢复'}</span>
      `;
    }
    goBtn.classList.toggle('is-warn', hero.empty || hero.allFainted);
  };

  const syncQuickChipsInPlace = () => {
    const row = bodyEl.querySelector('.h32-quick-row');
    if (!row) return;
    const quickIds = ['locker', 'pokemon_center', 'merchant_akai', 'workshop', 'ranch_pc', 'training_ground', 'intel_desk'];
    const labels = {
      locker: '仓库',
      pokemon_center: '治疗站',
      merchant_akai: '补给棚',
      workshop: '工坊',
      ranch_pc: '牧场',
      training_ground: '道场',
      intel_desk: '情报台',
    };
    row.innerHTML = quickIds.map((id) => {
      const c = HOME_BY_ID[id];
      const pl = getPlacement(home, id);
      return `<button type="button" class="h32-quick-chip ${pl ? 'is-built' : ''}" data-quick="${id}">
        <img class="h32-ico" src="${c.icon}" alt="" />
        <span>${labels[id]}${pl ? ` Lv.${pl.level}` : ' (未建)'}</span>
      </button>`;
    }).join('');
    row.querySelectorAll('button[data-quick]').forEach((b) => b.addEventListener('click', () => {
      if (checkBlocked()) return;
      const id = b.dataset.quick;
      const pl = getPlacement(home, id);
      if (pl) openFacilityPanel(id);
      else {
        tab = HOME_BY_ID[id].category;
        selectedBuildId = id;
        setMode('place');
        notify(`「${HOME_BY_ID[id].name}」尚未建造，选位置即可放置`);
      }
    }));
  };

  const syncHud = () => {
    const cf = calcComfort(home);
    hudTl.innerHTML = `
      <span class="h32-pill"><img class="h32-ico" src="${UI_ICO.coin}" alt="" />${state.gold || 0}</span>
      <span class="h32-pill is-gold"><img class="h32-ico" src="${UI_ICO.star}" alt="" />舒适 ${cf.total}</span>
      <span class="h32-pill"><img class="h32-ico" src="${UI_ICO.chest}" alt="" />设施 ${cf.facilityCount}/6</span>
    `;
    nightBtn.textContent = nightView ? '夜' : '昼';
    nightBtn.classList.toggle('is-active', nightView);
    undoBtn.disabled = undoStack.length === 0;
    syncPrimaryChrome();

    const pending = getPendingValidExtracts(state);
    if (pending > 0) {
      claimBarEl.hidden = false;
      claimBarEl.innerHTML = `<span>有效撤离 +${pending} 周期可结算（牧场/特训）</span><button type="button" class="h32-btn is-sm is-ok" id="h32-claim-now">领取</button>`;
      claimBarEl.querySelector('#h32-claim-now')?.addEventListener('click', () => {
        if (checkBlocked()) return;
        const res = claimProduction(state);
        if (!res.ok) return notify(res.reason);
        const parts = Object.entries(res.rewards).map(([k, n]) => `${ITEM_META[k]?.name || k}×${n}`);
        if (res.trained > 0) parts.push(`特训 ${res.trained} 只升级`);
        notify(parts.length ? `已结算：${parts.join('、')}` : `已推进 ${res.delta} 个有效撤离周期`);
        playCue('pick');
        persist();
        syncHud();
        if (panelState) renderPanel();
      });
    } else {
      claimBarEl.hidden = true;
    }

    root.classList.toggle('is-walk', mode === 'walk');
    for (const b of modebarEl.querySelectorAll('button[data-mode]')) {
      b.classList.toggle('is-active', b.dataset.mode === mode);
    }

    if (mode === 'place') {
      const c = HOME_BY_ID[selectedBuildId];
      modeHintEl.hidden = false;
      modeHintEl.textContent = `建造：${c?.name || ''} · 点草坪放置或点「放脚前」`;
    } else if (mode === 'move') {
      modeHintEl.hidden = false;
      modeHintEl.textContent = moveTarget
        ? `重排：已选中「${HOME_BY_ID[moveTarget.buildingId]?.name}」，点新空位放置`
        : '重排：点击要移动的建筑、铺装或装饰';
    } else if (mode === 'recycle') {
      modeHintEl.hidden = false;
      modeHintEl.textContent = '回收：点击建筑(保等级入库)或装饰(入库存可拆解)';
    } else {
      modeHintEl.hidden = true;
    }
  };

  const setMode = (next) => {
    mode = next;
    moveTarget = null;
    if (next !== 'walk') walkGoal = null;
    if (next !== 'walk') { panelState = null; panelEl.hidden = true; }
    syncHud();
    renderBody();
  };

  const getPlayerFrontTile = () => {
    const ptx = Math.floor(player.x / HOME_TILE) - BUILDABLE_OFFSET.x;
    const pty = Math.floor((player.y - 6) / HOME_TILE) - BUILDABLE_OFFSET.y;
    const off = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[player.dir] || [0, 1];
    return { tx: Math.max(0, Math.min(HOME_GRID.width - 1, ptx + off[0])), ty: Math.max(0, Math.min(HOME_GRID.height - 1, pty + off[1])) };
  };

  const renderBody = () => {
    if (mode === 'walk') {
      bodyEl.innerHTML = `
        <div class="h32-walk-wrap">
          <div class="h32-quick-row"></div>
          <div class="h32-pad">
            <div class="h32-joy" id="h32-joy"><div class="h32-joy-knob" id="h32-joy-knob"></div></div>
            <div class="h32-pad-mid">
              <div class="h32-pad-tip">WASD/方向键/摇杆/点地走动<br/>靠近设施点「互动」或上方快捷入口</div>
              <div class="h32-btn-row">
                <button type="button" class="h32-btn is-sm" id="h32-go-build">摆设施/装饰</button>
                <button type="button" class="h32-btn is-sm" id="h32-go-ach">成就陈列</button>
              </div>
            </div>
            <button type="button" class="h32-act-btn" id="h32-act">互动</button>
          </div>
        </div>
      `;
      syncQuickChipsInPlace();
      bindWalkControls();
      return;
    }

    if (mode === 'place') {
      const tabs = [
        ['facility', '设施'],
        ['merchant', '商人'],
        ['paving', '铺装'],
        ['decor', '装饰'],
        ['statue', '雕像'],
      ];
      const list = HOME_CATALOG.filter((c) => c.category === tab);
      const sel = HOME_BY_ID[selectedBuildId] || list[0];
      if (sel && sel.id !== selectedBuildId) selectedBuildId = sel.id;
      const fromStored = sel && Boolean(home.storedBuildings[sel.id]);
      const stockQty = sel ? (home.decorStock[sel.id] || 0) : 0;
      bodyEl.innerHTML = `
        <div class="h32-tabs">
          ${tabs.map(([k, label]) => `<button type="button" class="h32-btn ${tab === k ? 'is-active' : ''}" data-tab="${k}">${label}</button>`).join('')}
        </div>
        <div class="h32-scroll">
          <div class="h32-grid">
            ${list.map((c) => {
              const unlocked = isUnlocked(home, c.id);
              const builtCount = (c.layer === 'ground' ? home.pavings : home.placements).filter((p) => p.buildingId === c.id).length;
              const stored = Boolean(home.storedBuildings[c.id]);
              const stk = home.decorStock[c.id] || 0;
              const costText = stored ? `库存重放(Lv.${home.storedLevels[c.id] || 1})` : stk > 0 ? `库存×${stk}(免费)` : getCostLabel(c.costs[1]);
              return `<button type="button" class="h32-card ${selectedBuildId === c.id ? 'is-selected' : ''} ${unlocked ? '' : 'is-locked'}" data-bid="${c.id}">
                <div class="h32-card-head">
                  <div class="h32-thumb"><img src="${getThumbUrl(c)}" alt="" /></div>
                  <div class="h32-card-title">
                    <strong>${esc(c.name)}</strong>
                    <small>${c.w}×${c.h} · 舒适+${c.comfort}</small>
                  </div>
                </div>
                <div class="h32-card-meta">
                  <span class="h32-tag ${unlocked ? (stored || stk > 0 ? 'is-ok' : '') : 'is-lock'}">${unlocked ? esc(costText) : '未解锁'}</span>
                  ${c.max === 1 && builtCount > 0 ? '<span class="h32-tag is-warn">已建</span>' : builtCount > 0 ? `<span class="h32-tag">已放 ${builtCount}</span>` : ''}
                  ${c.workerCap ? '<span class="h32-tag">可派驻</span>' : ''}
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="h32-place-foot">
          <span class="h32-note">${esc(sel?.desc || '')}</span>
          ${stockQty > 0 && (sel?.category === 'decor' || sel?.category === 'paving') ? `<button type="button" class="h32-btn is-sm" id="h32-salvage">拆解返还</button>` : ''}
          <button type="button" class="h32-btn is-sm is-ok" id="h32-place-front">放脚前</button>
        </div>
      `;
      bodyEl.querySelectorAll('button[data-tab]').forEach((b) => b.addEventListener('click', () => {
        tab = b.dataset.tab;
        const first = HOME_CATALOG.find((c) => c.category === tab);
        if (first) selectedBuildId = first.id;
        syncHud();
        renderBody();
      }));
      bodyEl.querySelectorAll('button[data-bid]').forEach((b) => b.addEventListener('click', () => {
        selectedBuildId = b.dataset.bid;
        syncHud();
        renderBody();
      }));
      bodyEl.querySelector('#h32-place-front')?.addEventListener('click', () => {
        const ft = getPlayerFrontTile();
        const res = tryPlaceItem(selectedBuildId, ft.tx, ft.ty);
        if (!res.ok) return notify(res.reason);
        pushUndo(res.prev);
        playCue('open');
        notify(`已摆放「${HOME_BY_ID[selectedBuildId].name}」${res.free ? '（使用库存）' : ''}`);
        persist();
        syncHud();
        renderBody();
      });
      bodyEl.querySelector('#h32-salvage')?.addEventListener('click', () => {
        const res = salvageDecorStock(state, selectedBuildId);
        if (!res.ok) return notify(res.reason);
        const parts = [`+${res.refundGold}金`, ...Object.entries(res.refundMats).map(([k, n]) => `${ITEM_META[k]?.name || k}×${n}`)];
        notify(`拆解返还：${parts.join(' ')}`);
        playCue('pick');
        persist();
        syncHud();
        renderBody();
      });
      return;
    }

    if (mode === 'move') {
      bodyEl.innerHTML = `
        <div class="h32-scroll">
          <div class="h32-info-box">
            <strong>重排模式（零费用 · 保留等级与派驻）</strong><br/>
            ${moveTarget ? `当前已选中：<b>${esc(HOME_BY_ID[moveTarget.buildingId]?.name)}</b>（Lv.${moveTarget.level}），请点击草坪新空位放下。` : '请点击画布中已摆放的设施、商人棚、装饰或铺装进行移动。'}<br/>
            <small>注：东侧出发码头为固定锚点不可移动；营地仓库可移动重排但不可删除。</small>
          </div>
          <div class="h32-btn-row" style="margin-top:6px;">
            ${moveTarget ? '<button type="button" class="h32-btn is-sm is-ok" id="h32-move-front">移至脚前</button><button type="button" class="h32-btn is-sm" id="h32-move-cancel">取消选中</button>' : ''}
          </div>
        </div>
      `;
      bodyEl.querySelector('#h32-move-front')?.addEventListener('click', () => {
        if (!moveTarget) return;
        const ft = getPlayerFrontTile();
        const res = tryMoveItem(moveTarget.buildingId, moveTarget.tileX, moveTarget.tileY, ft.tx, ft.ty);
        if (!res.ok) return notify(res.reason);
        pushUndo(res.prev);
        moveTarget = null;
        notify('已完成重排');
        persist();
        syncHud();
        renderBody();
      });
      bodyEl.querySelector('#h32-move-cancel')?.addEventListener('click', () => { moveTarget = null; syncHud(); renderBody(); });
      return;
    }

    if (mode === 'recycle') {
      const stockEntries = Object.entries(home.decorStock).filter(([, n]) => n > 0);
      bodyEl.innerHTML = `
        <div class="h32-scroll">
          <div class="h32-info-box">
            <strong>回收模式</strong><br/>
            • 点击<b>设施 / 商人棚</b>：收进库存并<b>保留等级</b>，自动释放派驻伙伴。<br/>
            • 点击<b>铺装 / 装饰 / 雕像</b>：存入库存，可免费重放或返还拆解（80% 金 + 100% 材料）。<br/>
            • 营地仓库与出发码头不可删除（防软锁）；治疗站回收后保留等级入库。
          </div>
          ${stockEntries.length ? `<div class="h32-section" style="margin-top:6px;"><div class="h32-section-title">可拆解装饰/铺装库存</div>${stockEntries.map(([id, n]) => `
            <div class="h32-row">
              <div class="h32-row-info"><strong>${esc(HOME_BY_ID[id]?.name || id)} ×${n}</strong></div>
              <button type="button" class="h32-btn is-sm" data-salv="${id}">拆解1个</button>
            </div>`).join('')}</div>` : ''}
        </div>
      `;
      bodyEl.querySelectorAll('button[data-salv]').forEach((b) => b.addEventListener('click', () => {
        const res = salvageDecorStock(state, b.dataset.salv);
        if (!res.ok) return notify(res.reason);
        notify(`已拆解返还 +${res.refundGold}金`);
        persist();
        syncHud();
        renderBody();
      }));
    }
  };

  const bindWalkControls = () => {
    bodyEl.querySelector('#h32-go-build')?.addEventListener('click', () => { if (!checkBlocked()) setMode('place'); });
    bodyEl.querySelector('#h32-go-ach')?.addEventListener('click', () => { if (!checkBlocked()) openAchPanel(); });
    bodyEl.querySelector('#h32-act')?.addEventListener('click', () => { if (!checkBlocked()) triggerInteract(); });

    const joy = bodyEl.querySelector('#h32-joy');
    const knob = bodyEl.querySelector('#h32-joy-knob');
    if (!joy || !knob) return;
    const resetJoy = () => {
      joyActive = false;
      joyPointerId = null;
      joyVec = { x: 0, y: 0 };
      knob.style.transform = 'translate(-50%, -50%)';
    };
    const updateJoy = (ev) => {
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.34;
      let dx = ev.clientX - cx;
      let dy = ev.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      joyVec = { x: dx / maxR, y: dy / maxR };
      knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    };
    joy.addEventListener('pointerdown', (ev) => {
      if (checkBlocked()) return;
      ev.preventDefault();
      walkGoal = null;
      joyActive = true;
      joyPointerId = ev.pointerId;
      joy.setPointerCapture?.(ev.pointerId);
      updateJoy(ev);
    });
    joy.addEventListener('pointermove', (ev) => {
      if (checkBlocked()) { resetJoy(); return; }
      if (joyActive && ev.pointerId === joyPointerId) updateJoy(ev);
    });
    joy.addEventListener('pointerup', resetJoy);
    joy.addEventListener('pointercancel', resetJoy);
  };

  const openFacilityPanel = (id) => {
    panelState = { kind: 'facility', id };
    renderPanel();
  };
  const openAchPanel = () => {
    panelState = { kind: 'ach' };
    renderPanel();
  };

  const renderPanel = () => {
    if (!panelState) { panelEl.hidden = true; return; }
    panelEl.hidden = false;

    if (panelState.kind === 'ach') {
      const achs = evaluateAchievements(state);
      const cf = calcComfort(home);
      const statues = HOME_CATALOG.filter((c) => c.category === 'statue');
      panelEl.innerHTML = `
        <div class="h32-panel-head">
          <h3><img class="h32-ico" src="${UI_ICO.statue}" alt="" />荣誉陈列馆</h3>
          <button type="button" class="h32-btn is-sm" id="h32-p-close">关闭</button>
        </div>
        <div class="h32-panel-body">
          <div class="h32-stat-grid">
            <div class="h32-stat-card"><strong>${cf.total}</strong>舒适度（峰值 ${home.comfortPeak || 0}）</div>
            <div class="h32-stat-card"><strong>${cf.decorCount} / ${cf.pavingCount}</strong>装饰 / 铺装</div>
            <div class="h32-stat-card"><strong>${cf.facilityCount}/6 · ${cf.merchantCount}/4</strong>设施 / 入驻商人</div>
            <div class="h32-stat-card"><strong>${state.stats?.validExtracts || 0}</strong>有效撤离（≥300分）</div>
          </div>
          <div class="h32-section">
            <div class="h32-section-title"><span>神兽纪念雕像（纯荣誉无数值门槛）</span><small>待神兽战结算写入</small></div>
            ${statues.map((s) => {
              const ok = isUnlocked(home, s.id);
              return `<div class="h32-ach-row ${ok ? 'is-done' : ''}">
                <div class="h32-row-info"><strong>${esc(s.name)}</strong><small>${esc(s.desc)}</small></div>
                ${ok ? `<button type="button" class="h32-btn is-sm is-ok" data-place-statue="${s.id}">去摆放</button>` : '<span class="h32-tag is-lock">未解锁</span>'}
              </div>`;
            }).join('')}
          </div>
          <div class="h32-section">
            <div class="h32-section-title"><span>营地与远征荣誉</span></div>
            ${achs.map((a) => `<div class="h32-ach-row ${a.done ? 'is-done' : ''}">
              <div class="h32-row-info"><strong>${esc(a.title)}</strong><small>${esc(a.desc)}</small></div>
              <span class="h32-tag ${a.done ? 'is-ok' : ''}">${a.done ? '已达成' : a.prog}</span>
            </div>`).join('')}
          </div>
        </div>
      `;
      panelEl.querySelector('#h32-p-close')?.addEventListener('click', () => { panelState = null; panelEl.hidden = true; });
      panelEl.querySelectorAll('button[data-place-statue]').forEach((b) => b.addEventListener('click', () => {
        tab = 'statue';
        selectedBuildId = b.dataset.placeStatue;
        panelState = null;
        panelEl.hidden = true;
        setMode('place');
      }));
      return;
    }

    const id = panelState.id;
    const c = HOME_BY_ID[id];
    const pl = getPlacement(home, id);
    if (!c || !pl) { panelState = null; panelEl.hidden = true; return; }

    const nextCost = pl.level < c.maxLv ? c.costs[pl.level + 1] : null;
    const canUp = nextCost ? canAfford(state, nextCost) : false;
    const cap = getWorkerCapacity(id, pl.level);
    const workers = (home.facilityWorkers[id] || []).map((k) => ({ key: k, found: findMonByKey(state, k) })).filter((w) => w.found);
    const freeTeam = state.team.map((m, idx) => ({ m, idx, list: 'team' })).filter((x) => !getWorkerFacility(home, getMonKey(x.m)));
    const freeBox = state.box.map((m, idx) => ({ m, idx, list: 'box' })).filter((x) => !getWorkerFacility(home, getMonKey(x.m)));
    const bonus = cap > 0 ? evaluateWorkerBonus(state, id) : null;

    let specialHtml = '';
    if (id === 'pokemon_center') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>治疗站服务</span><small>已建成开放</small></div>
        <button type="button" class="h32-btn is-ok" id="h32-heal-all">治疗全队与待命箱 HP</button>
        <div class="h32-info-box is-pending">注：「治疗」为治疗站建筑服务，与零队伍/全濒死时的「紧急救助/恢复」分开。</div>
      </div>`;
    } else if (id === 'merchant_akai') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>营地商店服务</span><small>已建成开放</small></div>
        <button type="button" class="h32-btn is-ok" id="h32-open-shop">打开补给商店</button>
      </div>`;
    } else if (id === 'workshop') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>工坊合成（代理配方）</span><small>省料 ${Math.round(bonus.saveRate * 100)}% · 暴击 ${Math.round(bonus.critRate * 100)}%</small></div>
        ${typeof onAction === 'function' ? '<button type="button" class="h32-btn is-navy" id="h32-open-craft">打开营地合成台</button>' : ''}
        ${HOME_RECIPES.map((r) => `<div class="h32-row">
          <div class="h32-row-info"><strong>${esc(r.name)}</strong><small>${esc(getCostLabel({ gold: r.gold, mats: r.mats }))} · ${esc(r.desc)}</small></div>
          <button type="button" class="h32-btn is-sm is-ok" data-craft="${r.id}" ${pl.level < r.minLv ? 'disabled' : ''}>合成</button>
        </div>`).join('')}
        ${bonus.simplified ? '<div class="h32-info-box is-pending">当前为等级简化加成估算，待 0–31 IV 个体接入后切换 §5.4 完整公式。</div>' : ''}
      </div>`;
    } else if (id === 'ranch_pc') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>牧场产出（按有效撤离结算）</span><small>待领 ${getPendingValidExtracts(state)} 周期</small></div>
        <div class="h32-info-box">每完成 1 次 ≥300 分有效撤离：每只派驻宠产出 <b>树果×${pl.level}</b>${pl.level >= 2 ? '，Lv.2 额外 +伤药' : ''}${pl.level >= 3 ? '，Lv.3 额外 +星辉矿' : ''}。</div>
      </div>`;
    } else if (id === 'training_ground') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>特训道场（已结算 ${home.trainingLog.sessions || 0} 次）</span></div>
        <div class="h32-info-box">每完成 1 次有效撤离：派驻宠等级 +${pl.level >= 3 ? 2 : 1}。</div>
        <div class="h32-info-box is-pending">暂未实现：EV 努力值分配/洗点与严限生育繁育孵蛋（待 0–31 IV 系统接入）。</div>
      </div>`;
    } else if (id === 'locker') {
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title"><span>营地仓库物资</span><small>初始核心建筑</small></div>
        ${typeof onAction === 'function' ? '<button type="button" class="h32-btn is-navy" id="h32-open-stash">打开总仓库存取</button>' : ''}
        <div class="h32-stat-grid">
          ${Object.entries(ITEM_META).map(([k, m]) => `<div class="h32-stat-card"><strong>${state.stash[k] || 0}</strong>${esc(m.name)}</div>`).join('')}
        </div>
      </div>`;
    } else if (id === 'intel_desk') {
      const st = state.stats || {};
      specialHtml = `<div class="h32-section">
        <div class="h32-section-title">远征战绩总览</div>
        <div class="h32-stat-grid">
          <div class="h32-stat-card"><strong>${st.runs || 0}</strong>累计出击</div>
          <div class="h32-stat-card"><strong>${st.extracted || 0}</strong>成功撤离</div>
          <div class="h32-stat-card"><strong>${st.validExtracts || 0}</strong>有效撤离</div>
          <div class="h32-stat-card"><strong>${st.caught || 0}</strong>捕获总数</div>
        </div>
      </div>`;
    }

    const workerHtml = cap > 0 ? `
      <div class="h32-section">
        <div class="h32-section-title"><span>伙伴派驻（${workers.length}/${cap}）</span><small>派驻中不随队出征</small></div>
        ${workers.map(({ key, found }) => `<div class="h32-row">
          <img class="h32-mon-ico" src="${drawMonIconFallback(found.mon)}" alt="" />
          <div class="h32-row-info"><strong>${esc(monDisplayName(found.mon))} Lv.${found.mon.level || 1}</strong><small>正在设施周围工作中</small></div>
          <button type="button" class="h32-btn is-sm" data-unassign="${key}">撤回</button>
          ${state.team.length < 6 ? `<button type="button" class="h32-btn is-sm is-ok" data-unassign-team="${key}">回队</button>` : ''}
        </div>`).join('')}
        ${workers.length < cap ? `<div class="h32-row-info"><small>选择休整伙伴派驻：</small></div>
          ${[...freeBox, ...freeTeam].slice(0, 6).map((x) => `<div class="h32-row">
            <img class="h32-mon-ico" src="${drawMonIconFallback(x.m)}" alt="" />
            <div class="h32-row-info"><strong>${esc(monDisplayName(x.m))} Lv.${x.m.level || 1}</strong><small>${x.list === 'team' ? '队伍中（派驻自动移入箱）' : '待命箱'}</small></div>
            <button type="button" class="h32-btn is-sm is-ok" data-assign-list="${x.list}" data-assign-idx="${x.idx}">派驻</button>
          </div>`).join('')}` : ''}
      </div>` : '';

    panelEl.innerHTML = `
      <div class="h32-panel-head">
        <h3><img class="h32-ico" src="${c.icon}" alt="" />${esc(c.name)} · Lv.${pl.level}</h3>
        <button type="button" class="h32-btn is-sm" id="h32-p-close">关闭</button>
      </div>
      <div class="h32-panel-body">
        <div class="h32-info-box">${esc(c.desc)} · 舒适 +${c.comfort}</div>
        ${nextCost ? `<div class="h32-section">
          <div class="h32-section-title"><span>升级至 Lv.${pl.level + 1}</span><small>${esc(getCostLabel(nextCost))}</small></div>
          <button type="button" class="h32-btn is-ok" id="h32-upgrade" ${canUp ? '' : 'disabled'}>${canUp ? `立即升级 Lv.${pl.level + 1}` : '资源不足（需代理材料）'}</button>
        </div>` : c.maxLv > 1 ? '<div class="h32-tag is-ok">已满级 Lv.3</div>' : ''}
        ${specialHtml}
        ${workerHtml}
        ${c.pending ? `<div class="h32-info-box is-pending">暂未实现：${esc(c.pending)}</div>` : ''}
      </div>
    `;

    panelEl.querySelector('#h32-p-close')?.addEventListener('click', () => { panelState = null; panelEl.hidden = true; });
    panelEl.querySelector('#h32-upgrade')?.addEventListener('click', () => {
      const res = upgradeFacility(state, id);
      if (!res.ok) return notify(res.reason);
      playCue('win');
      notify(`「${c.name}」已升级至 Lv.${res.level}！`);
      persist();
      syncHud();
      renderPanel();
    });
    panelEl.querySelector('#h32-heal-all')?.addEventListener('click', () => {
      if (!isServiceOpen(home, 'heal')) return notify('请先建造「宝可梦治疗站」');
      if (emitAction('heal')) return;
      for (const m of state.team) m.hp = m.maxHp;
      for (const m of state.box) m.hp = m.maxHp;
      playCue('pick');
      notify('治疗站已为全队与待命箱恢复满血！');
      persist();
      syncPrimaryChrome();
    });
    panelEl.querySelector('#h32-open-shop')?.addEventListener('click', () => {
      if (!isServiceOpen(home, 'shop')) return notify('请先建造「护林员·阿凯（补给棚）」');
      if (!emitAction('shop')) notify('商店入口需主营地接入');
    });
    panelEl.querySelector('#h32-open-craft')?.addEventListener('click', () => {
      if (!isServiceOpen(home, 'craft')) return notify('请先建造「精灵球与战术工坊」');
      if (!emitAction('craft')) notify('工坊入口需主营地接入');
    });
    panelEl.querySelector('#h32-open-stash')?.addEventListener('click', () => {
      if (!isServiceOpen(home, 'stash')) return notify('请先摆放「营地仓库」');
      if (!emitAction('stash')) notify('仓库入口需主营地接入');
    });
    panelEl.querySelectorAll('button[data-craft]').forEach((b) => b.addEventListener('click', () => {
      const res = craftRecipe(state, b.dataset.craft);
      if (!res.ok) return notify(res.reason);
      const got = Object.entries(res.gained).map(([k, n]) => `${ITEM_META[k]?.name || k}×${n}`).join(' ');
      playCue('pick');
      notify(`${res.crit ? '暴击产出！' : '合成成功：'}${got}`);
      persist();
      syncHud();
      renderPanel();
    }));
    panelEl.querySelectorAll('button[data-assign-list]').forEach((b) => b.addEventListener('click', () => {
      const res = assignWorker(state, id, b.dataset.assignList, Number(b.dataset.assignIdx));
      if (!res.ok) return notify(res.reason);
      playCue('pick');
      notify(`已派驻伙伴（${res.count}/${res.cap}），已从出征队隔离`);
      persist();
      syncHud();
      renderPanel();
    }));
    panelEl.querySelectorAll('button[data-unassign]').forEach((b) => b.addEventListener('click', () => {
      const res = unassignWorker(state, id, b.dataset.unassign, false);
      if (!res.ok) return notify(res.reason);
      notify('已撤回至待命箱');
      persist();
      renderPanel();
    }));
    panelEl.querySelectorAll('button[data-unassign-team]').forEach((b) => b.addEventListener('click', () => {
      const res = unassignWorker(state, id, b.dataset.unassignTeam, true);
      if (!res.ok) return notify(res.reason);
      notify('已撤回并编入出征队');
      persist();
      renderPanel();
    }));
  };

  const triggerInteract = () => {
    const near = findNearestInteractable(home, player.x, player.y);
    if (!near) return notify('靠近设施、商人、雕像或码头再互动');
    if (near.kind === 'dock') {
      if (!emitAction('go')) {
        notify('返回营地准备出击');
        close(true);
      }
    } else if (near.kind === 'board') {
      openAchPanel();
    } else if (near.placement) {
      openFacilityPanel(near.placement.buildingId);
    }
  };

  const screenToTile = (ev) => {
    const rect = cvs.getBoundingClientRect();
    const wx = Math.floor((ev.clientX - rect.left + camX) / HOME_TILE);
    const wy = Math.floor((ev.clientY - rect.top + camY) / HOME_TILE);
    return { wx, wy, tx: wx - BUILDABLE_OFFSET.x, ty: wy - BUILDABLE_OFFSET.y };
  };

  const onCanvasMove = (ev) => {
    if (checkBlocked()) return;
    hoverTile = screenToTile(ev);
  };

  const onCanvasDown = (ev) => {
    if (checkBlocked()) return;
    const { wx, wy, tx, ty } = screenToTile(ev);
    hoverTile = { wx, wy, tx, ty };
    if (mode === 'walk') {
      if (wx >= 0 && wy >= 0 && wx < MAP_COLS && wy < MAP_ROWS) {
        walkGoal = { x: (wx + 0.5) * HOME_TILE, y: (wy + 0.7) * HOME_TILE };
      }
      return;
    }
    if (mode === 'place') {
      const res = tryPlaceItem(selectedBuildId, tx, ty);
      if (!res.ok) return notify(res.reason);
      pushUndo(res.prev);
      playCue('open');
      notify(`已摆放「${HOME_BY_ID[selectedBuildId].name}」`);
      persist();
      syncHud();
      renderBody();
      return;
    }
    if (mode === 'move') {
      if (!moveTarget) {
        const hit = hitTestPlacement(home, tx, ty);
        if (!hit) return notify('此处没有可移动的物件');
        moveTarget = hit;
        syncHud();
        renderBody();
      } else {
        const res = tryMoveItem(moveTarget.buildingId, moveTarget.tileX, moveTarget.tileY, tx, ty);
        if (!res.ok) return notify(res.reason);
        pushUndo(res.prev);
        moveTarget = null;
        playCue('open');
        notify('已完成重排');
        persist();
        syncHud();
        renderBody();
      }
      return;
    }
    if (mode === 'recycle') {
      const hit = hitTestPlacement(home, tx, ty);
      if (!hit) return notify('此处没有可回收的物件');
      const name = HOME_BY_ID[hit.buildingId]?.name || hit.buildingId;
      const res = recycleItem(state, hit.buildingId, hit.tileX, hit.tileY);
      if (!res.ok) return notify(res.reason);
      pushUndo(res.prev);
      notify(`已回收「${name}」${res.released ? `（释放 ${res.released} 只派驻宠）` : ''}`);
      persist();
      syncHud();
      renderBody();
    }
  };

  const onKeyDown = (ev) => {
    if (checkBlocked()) return;
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      keys.add(k);
      walkGoal = null;
    } else if (k === 'escape') {
      if (panelState) { panelState = null; panelEl.hidden = true; }
      else if (mode !== 'walk') setMode('walk');
      else if (!isPrimary) close(true);
    } else if (k === 'e' || k === ' ') {
      if (mode === 'walk' && !panelState) { ev.preventDefault(); triggerInteract(); }
    }
  };
  const onKeyUp = (ev) => keys.delete(ev.key.toLowerCase());

  const resize = () => {
    const rect = cvs.parentElement.getBoundingClientRect();
    viewW = Math.max(160, Math.round(rect.width));
    viewH = Math.max(120, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(viewW * dpr);
    cvs.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };

  const tryPlaceItem = (id, tx, ty) => {
    if (wouldTrapEntity(home, id, tx, ty, player.x, player.y, PLAYER_FOOT)) {
      return { ok: false, reason: '不能压在人物脚下' };
    }
    const res = placeItem(state, id, tx, ty);
    if (res.ok && wouldTrapEntity(home, id, tx, ty, follower.x, follower.y, FOLLOWER_FOOT)) {
      resetFollowerNearPlayer();
    }
    return res;
  };

  const tryMoveItem = (id, fromX, fromY, toX, toY) => {
    if (wouldTrapEntity(home, id, toX, toY, player.x, player.y, PLAYER_FOOT)) {
      return { ok: false, reason: '不能移动到人物脚下' };
    }
    const res = moveItem(state, id, fromX, fromY, toX, toY);
    if (res.ok && wouldTrapEntity(home, id, toX, toY, follower.x, follower.y, FOLLOWER_FOOT)) {
      resetFollowerNearPlayer();
    }
    return res;
  };

  const resetFollowerNearPlayer = () => {
    const offsets = {
      down: [[0, -30], [-28, 0], [28, 0], [0, 30]],
      up: [[0, 30], [-28, 0], [28, 0], [0, -30]],
      left: [[30, 0], [0, 28], [0, -28], [-30, 0]],
      right: [[-30, 0], [0, 28], [0, -28], [30, 0]],
    }[player.dir] || [[0, -30], [-28, 0], [28, 0], [0, 30]];
    const solids = getSolidRects(home);
    for (const [ox, oy] of offsets) {
      const cx = player.x + ox;
      const cy = player.y + oy;
      if (!collidesWithSolids(solids, cx, cy, FOLLOWER_FOOT)) {
        follower.x = cx;
        follower.y = cy;
        follower.dir = player.dir;
        follower.walkTime = 0;
        return;
      }
    }
    follower.x = player.x;
    follower.y = player.y;
    follower.dir = player.dir;
    follower.walkTime = 0;
  };

  const stepAndDraw = (ts) => {
    if (closed) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    elapsed += dt;

    const blocked = checkBlocked();
    if (blocked && !wasBlocked) {
      keys.clear();
      walkGoal = null;
      joyActive = false;
      joyPointerId = null;
      joyVec = { x: 0, y: 0 };
      const knob = bodyEl.querySelector('#h32-joy-knob');
      if (knob) knob.style.transform = 'translate(-50%, -50%)';
    }
    wasBlocked = blocked;

    // 移动逻辑（被主界面弹窗/联机/战斗遮罩阻挡时冻结，避免漂移）
    let mx = blocked ? 0 : joyVec.x;
    let my = blocked ? 0 : joyVec.y;
    if (!blocked) {
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (mode === 'walk' && !panelState && Math.hypot(mx, my) < 0.05 && walkGoal) {
        const gx = walkGoal.x - player.x;
        const gy = walkGoal.y - player.y;
        const gd = Math.hypot(gx, gy);
        if (gd < 6) walkGoal = null;
        else { mx = gx / gd; my = gy / gd; }
      }
    }
    const len = Math.hypot(mx, my);
    if (!blocked && mode === 'walk' && !panelState && len > 0.05) {
      const sp = 148 * dt;
      player.moving = moveEntityWithCollision(home, player, (mx / len) * sp, (my / len) * sp, PLAYER_FOOT);
      player.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');
      player.walkTime = player.moving ? player.walkTime + dt : 0;
      if (!player.moving && walkGoal && Math.hypot(walkGoal.x - player.x, walkGoal.y - player.y) > 4) {
        walkGoal = null;
      }
    } else {
      player.moving = false;
      player.walkTime = 0; // PE-044: 停步时间必须为 0
    }

    // PE-044 / PE-046: 首发伙伴跟随（空队只有真人主角；同用真实脚底碰撞，不穿建筑/树干/椅子/箱子）
    const leadTeam = Array.isArray(state.team) ? state.team : [];
    const leadMon = leadTeam.length > 0 ? (leadTeam[state.activeIdx || 0] || leadTeam[0]) : null;
    if (leadMon) {
      const leadKey = getMonKey(leadMon) || `${leadMon.dexId ?? leadMon.id ?? 0}:${leadMon.name || ''}`;
      if (follower.monKey !== leadKey || Math.hypot(player.x - follower.x, player.y - follower.y) > 220) {
        follower.monKey = leadKey;
        resetFollowerNearPlayer();
      } else if (!blocked) {
        const fdx = player.x - follower.x;
        const fdy = player.y - follower.y;
        const fd = Math.hypot(fdx, fdy);
        const desired = 30;
        if (fd > desired + 2) {
          const pull = Math.min(fd - desired, Math.max(138 * dt, (fd - desired) * 6 * dt));
          const movedF = moveEntityWithCollision(home, follower, (fdx / fd) * pull, (fdy / fd) * pull, FOLLOWER_FOOT);
          if (movedF) {
            follower.dir = Math.abs(fdx) > Math.abs(fdy) ? (fdx > 0 ? 'right' : 'left') : (fdy > 0 ? 'down' : 'up');
            follower.walkTime += dt;
          } else {
            follower.walkTime = 0;
          }
        } else {
          follower.walkTime = 0;
        }
      } else {
        follower.walkTime = 0;
      }
    } else {
      follower.monKey = '';
      follower.walkTime = 0;
    }

    const worldW = MAP_COLS * HOME_TILE;
    const worldH = MAP_ROWS * HOME_TILE;
    camX = Math.max(0, Math.min(Math.max(0, worldW - viewW), player.x - viewW / 2));
    camY = Math.max(0, Math.min(Math.max(0, worldH - viewH), player.y - viewH / 2));

    // 绘制场景
    ctx.fillStyle = '#2b7a9b';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));
    ctx.imageSmoothingEnabled = false;

    const ow = sheets.o;
    const ex = sheets.e;
    const x0 = Math.max(0, Math.floor(camX / HOME_TILE) - 1);
    const x1 = Math.min(MAP_COLS - 1, Math.ceil((camX + viewW) / HOME_TILE) + 1);
    const y0 = Math.max(0, Math.floor(camY / HOME_TILE) - 1);
    const y1 = Math.min(MAP_ROWS - 1, Math.ceil((camY + viewH) / HOME_TILE) + 1);
    const waterFrame = Math.floor(elapsed * 2.5) % 4;

    // 1. 干净地形基底（杜绝 hash2 随机草皮噪声）+ 岸线过渡 + 仓库门前入户小路与码头通道
    for (let wy = y0; wy <= y1; wy++) {
      for (let wx = x0; wx <= x1; wx++) {
        const px = wx * HOME_TILE;
        const py = wy * HOME_TILE;
        if (wx >= 37) {
          blit(ctx, ow, [waterFrame * 16, 32, 16, 16], px, py, HOME_TILE, HOME_TILE);
        } else if (wx === 36) {
          blit(ctx, ow, [32, 112, 16, 16], px, py, HOME_TILE, HOME_TILE); // WATER_L 岸边浅水
        } else if (wx === 35) {
          blit(ctx, ow, [192, 272, 16, 16], px, py, HOME_TILE, HOME_TILE); // SAND_0 自然沙滩边缘
        } else {
          blit(ctx, ow, [0, 160, 16, 16], px, py, HOME_TILE, HOME_TILE); // GRASS_3 纯净草地底色
        }

        // 仓库门前固定入户通道（左缘与仓库齐平 wx 14..32, wy 12..14），向东连至码头过渡石台
        if (wx >= 14 && wx <= 32 && wy >= 12 && wy <= 14) {
          blit(ctx, ow, [224, 240, 16, 16], px, py, HOME_TILE, HOME_TILE); // DIRT_0
          if (wy === 12) {
            ctx.fillStyle = 'rgba(90, 128, 86, 0.28)';
            ctx.fillRect(px, py, HOME_TILE, 2);
          } else if (wy === 14) {
            ctx.fillStyle = 'rgba(90, 128, 86, 0.34)';
            ctx.fillRect(px, py + HOME_TILE - 2, HOME_TILE, 2);
          }
        }
        // 码头入口石板过渡台（wx 33..34, wy 12..14）
        if (wx >= 33 && wx <= 34 && wy >= 12 && wy <= 14) {
          blit(ctx, ow, [224, 192, 16, 16], px, py, HOME_TILE, HOME_TILE); // STONE_FLOOR
        }
        // 木栈码头（对齐岸线与水体，无贴图撕裂）
        if (wy >= 12 && wy <= 14 && wx >= 35 && wx <= 38) {
          const bridgeRect = wy === 12
            ? [wx % 2 === 0 ? 96 : 112, 96, 16, 16]
            : wy === 14
              ? [wx % 2 === 0 ? 96 : 112, 112, 16, 16]
              : [144, 96, 16, 16];
          blit(ctx, ow, bridgeRect, px, py, HOME_TILE, HOME_TILE);
        }
      }
    }

    // 1b. 有章法的林缘花簇（纯地面花草可走，零附赠服务）
    if (ow) {
      for (const [fx, fy, rect] of BORDER_FLORA) {
        if (fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1) {
          blit(ctx, ow, rect, fx * HOME_TILE, fy * HOME_TILE, HOME_TILE, HOME_TILE);
        }
      }
    }

    // 2. 可建造草坪细虚线边界（仅建造/重排/回收时高亮）
    if (mode !== 'walk') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 229, 138, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(BUILDABLE_OFFSET.x * HOME_TILE, BUILDABLE_OFFSET.y * HOME_TILE, HOME_GRID.width * HOME_TILE, HOME_GRID.height * HOME_TILE);
      ctx.restore();
    }

    // 3. ground 层铺装（玩家可编辑，位于建筑与人物脚底之下，完全可走）
    for (const pv of home.pavings) {
      const c = HOME_BY_ID[pv.buildingId];
      if (!c) continue;
      blit(ctx, sheets[c.sheet], c.rect, (BUILDABLE_OFFSET.x + pv.tileX) * HOME_TILE, (BUILDABLE_OFFSET.y + pv.tileY) * HOME_TILE, HOME_TILE, HOME_TILE);
    }

    // 4. 扁平花坛（decor_flowerbed）：归入地面可走层，永远绘制在脚底之下
    for (const p of home.placements) {
      if (p.buildingId !== 'decor_flowerbed') continue;
      const c = HOME_BY_ID[p.buildingId];
      if (!c) continue;
      blit(ctx, sheets[c.sheet], c.rect, (BUILDABLE_OFFSET.x + p.tileX) * HOME_TILE, (BUILDABLE_OFFSET.y + p.tileY) * HOME_TILE, c.w * HOME_TILE, c.h * HOME_TILE);
    }

    // 5. 码头标签（纯场景提示，零附赠服务）
    const txLbl = 36 * HOME_TILE + 6;
    ctx.fillStyle = 'rgba(29, 49, 82, 0.86)';
    ctx.fillRect(txLbl, 11 * HOME_TILE + 10, 44, 15);
    ctx.fillStyle = '#ffe58a';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('出发', txLbl + 11, 11 * HOME_TILE + 21);

    // 6. 统一 Y-排序层（PE-046：林木树干、箱子/标牌、荣誉牌、建筑、椅子、围栏、灯柱、派驻宠、跟宠、主角前后遮挡严格对齐）
    const drawList = [];
    if (ex) {
      for (const [tx, ty, isBerry] of FOREST_BORDER_TREES) {
        if (tx + 2 < x0 || tx > x1 || ty + 2 < y0 || ty > y1) continue;
        drawList.push({
          y: ty * HOME_TILE + 60,
          z: 0,
          draw: () => blit(ctx, ex, isBerry ? [32, 16, 32, 32] : [0, 16, 32, 32], tx * HOME_TILE, ty * HOME_TILE, 64, 64),
        });
      }
    }
    if (ow) {
      for (const pr of WORLD_SOLID_PROPS) {
        drawList.push({
          y: pr.sortY,
          z: 1,
          draw: () => blit(ctx, sheets[pr.sheet], pr.rect, pr.dx, pr.dy, pr.dw, pr.dh),
        });
      }
    }
    for (const p of home.placements) {
      if (p.buildingId === 'decor_flowerbed') continue;
      const c = HOME_BY_ID[p.buildingId];
      if (!c) continue;
      const dx = (BUILDABLE_OFFSET.x + p.tileX) * HOME_TILE;
      const dy = (BUILDABLE_OFFSET.y + p.tileY) * HOME_TILE;
      const bottomY = dy + c.h * HOME_TILE;
      const col = getPlacementCollider(home, p);
      drawList.push({ y: col?.sortY ?? bottomY, z: 2, draw: () => {
        const img = sheets[c.sheet];
        if (c.category === 'facility' || c.category === 'merchant') {
          const dw = c.w * HOME_TILE;
          ctx.fillStyle = 'rgba(20, 35, 30, 0.25)';
          ctx.fillRect(dx + 4, bottomY - 6, dw - 8, 8);
          blit(ctx, img, c.rect, dx, bottomY - dw, dw, dw);
          const tag = getBuildingTag(c, p.level);
          ctx.font = 'bold 9px sans-serif';
          const tw = typeof ctx.measureText === 'function' ? ctx.measureText(tag).width : tag.length * 9;
          const tagW = Math.max(46, Math.ceil(tw) + 12);
          const tagX = dx + Math.round((dw - tagW) / 2);
          ctx.fillStyle = 'rgba(29, 49, 82, 0.92)';
          ctx.fillRect(tagX, bottomY - dw - 6, tagW, 14);
          ctx.fillStyle = '#ffe58a';
          ctx.fillText(tag, tagX + 6, bottomY - dw + 4);
        } else if (c.category === 'statue') {
          ctx.fillStyle = 'rgba(255, 229, 138, 0.35)';
          ctx.fillRect(dx + 6, dy + 6, c.w * HOME_TILE - 12, c.h * HOME_TILE - 12);
          blit(ctx, img, c.rect, dx + 16, bottomY - 64, 32, 64);
        } else if (c.id === 'decor_banner' || c.id === 'decor_lamp') {
          blit(ctx, img, c.rect, dx, bottomY - 64, 32, 64);
        } else if (c.id === 'decor_fence') {
          blit(ctx, ow, getFenceRect(home, p.tileX, p.tileY), dx, dy, HOME_TILE, HOME_TILE);
        } else {
          blit(ctx, img, c.rect, dx, dy, c.w * HOME_TILE, c.h * HOME_TILE);
        }
        if (c.glow && (nightView || c.glow === 'fire')) {
          const gr = c.glow === 'fire' ? 38 + Math.sin(elapsed * 9) * 4 : 46;
          const g = ctx.createRadialGradient(dx + c.w * 16, dy + c.h * 16, 4, dx + c.w * 16, dy + c.h * 16, gr);
          g.addColorStop(0, c.glow === 'fire' ? 'rgba(255, 165, 65, 0.5)' : 'rgba(255, 232, 140, 0.42)');
          g.addColorStop(1, 'rgba(255, 180, 70, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(dx + c.w * 16, dy + c.h * 16, gr, 0, Math.PI * 2); ctx.fill();
        }
      } });
      // 派驻伙伴在设施门前巡游
      const wList = home.facilityWorkers[p.buildingId] || [];
      wList.forEach((wk, wi) => {
        const mon = findMonByKey(state, wk)?.mon;
        if (!mon) return;
        const ox = Math.sin(elapsed * 0.9 + wi * 2.1) * 18;
        const wxp = dx + c.w * 16 + (wi - (wList.length - 1) / 2) * 24 + ox;
        const wyp = bottomY + 18 + Math.cos(elapsed * 0.7 + wi) * 4;
        const dir = Math.cos(elapsed * 0.9 + wi * 2.1) >= 0 ? 'right' : 'left';
        drawList.push({ y: wyp, draw: () => {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath(); ctx.ellipse(wxp, wyp - 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
          drawEntityWalk(ctx, mon, wxp, wyp, 28, dir, elapsed);
          ctx.fillStyle = '#1d3152';
          ctx.fillRect(wxp - 7, wyp - 34, 14, 7);
          ctx.fillStyle = '#ffe58a';
          ctx.fillRect(wxp - 5, wyp - 32, 10, 3);
        } });
      });
    }

    // PE-044: 首发宝可梦跟随（空队时不绘制跟随，只保留真人主角）
    if (leadMon) {
      drawList.push({ y: follower.y, z: 3, draw: () => {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(follower.x, follower.y - 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        drawEntityWalk(ctx, leadMon, follower.x, follower.y, 28, follower.dir, follower.walkTime);
      } });
    }

    // PE-044: 真人训练家主角（坐标足底，停步 walkTime=0，variant=0）
    drawList.push({ y: player.y, z: 3, draw: () => {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(player.x, player.y - 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      const drawn = typeof drawTrainerFn === 'function'
        ? Boolean(drawTrainerFn(ctx, player.x, player.y, player.dir, player.moving ? player.walkTime : 0, 0))
        : false;
      if (!drawn) {
        // trainer38.js 尚待交付或图片加载中：仅绘制脚底定位圈，绝不自绘人物占位或用宝可梦顶替真人
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 229, 138, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(player.x, player.y - 2, 12, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } });
    drawList.sort((a, b) => (a.y - b.y) || ((a.z || 0) - (b.z || 0)));
    for (const d of drawList) d.draw();

    // 7. 摆放/重排幽灵预览
    if ((mode === 'place' || (mode === 'move' && moveTarget)) && hoverTile) {
      const pid = mode === 'place' ? selectedBuildId : moveTarget.buildingId;
      const pc = HOME_BY_ID[pid];
      if (pc) {
        const chk = canPlaceItem(home, pid, hoverTile.tx, hoverTile.ty, mode === 'move' ? moveTarget : null);
        ctx.fillStyle = chk.ok ? 'rgba(66, 184, 85, 0.35)' : 'rgba(222, 58, 49, 0.38)';
        ctx.strokeStyle = chk.ok ? '#257a33' : '#8c1e1a';
        ctx.lineWidth = 2;
        const gx = (BUILDABLE_OFFSET.x + hoverTile.tx) * HOME_TILE;
        const gy = (BUILDABLE_OFFSET.y + hoverTile.ty) * HOME_TILE;
        ctx.fillRect(gx, gy, pc.w * HOME_TILE, pc.h * HOME_TILE);
        ctx.strokeRect(gx, gy, pc.w * HOME_TILE, pc.h * HOME_TILE);
      }
    }
    ctx.restore();

    if (nightView) {
      ctx.fillStyle = 'rgba(18, 28, 62, 0.32)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    const near = !blocked && mode === 'walk' && !panelState ? findNearestInteractable(home, player.x, player.y) : null;
    if (near) {
      promptBtn.hidden = false;
      promptBtn.textContent = `互动：${near.name} (E)`;
    } else {
      promptBtn.hidden = true;
    }
    const actBtn = bodyEl.querySelector('#h32-act');
    if (actBtn) actBtn.classList.toggle('is-ready', Boolean(near));

    rafId = requestAnimationFrame(stepAndDraw);
  };

  const refresh = () => {
    if (closed) return;
    home = ensureHomeState(state);
    nightView = Boolean(state.night);
    syncHud();
    if (mode === 'walk') {
      if (!joyActive) syncQuickChipsInPlace();
    } else {
      renderBody();
    }
    if (panelState) renderPanel();
  };

  const close = (doSave = false) => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(toastTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
    cvs.removeEventListener('pointermove', onCanvasMove);
    cvs.removeEventListener('pointerdown', onCanvasDown);
    if (doSave) persist();
    root.remove();
    if (activeSession?.close === close) activeSession = null;
  };

  // 绑定事件
  exitBtn?.addEventListener('click', () => close(true));
  nightBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    nightView = !nightView;
    syncHud();
  });
  promptBtn.addEventListener('click', () => { if (!checkBlocked()) triggerInteract(); });
  achBtn.addEventListener('click', () => { if (!checkBlocked()) openAchPanel(); });
  goBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('go')) close(true);
  });
  onlineBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('online')) notify('联机房间需主营地接入');
  });
  teamBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('team')) notify('队伍管理需主营地接入');
  });
  stashBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('stash')) openFacilityPanel('locker');
  });
  optionsBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('options')) notify('设置入口需主营地接入');
  });
  rescueBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    if (!emitAction('rescue')) notify('救助/恢复入口需主营地接入');
  });
  undoBtn.addEventListener('click', () => {
    if (checkBlocked()) return;
    const snap = undoStack.pop();
    if (!snap) return;
    restoreUndoSnapshot(state, snap);
    notify('已撤销上一步操作');
    persist();
    syncHud();
    renderBody();
  });
  modebarEl.querySelectorAll('button[data-mode]').forEach((b) => b.addEventListener('click', () => {
    if (checkBlocked()) return;
    setMode(b.dataset.mode);
  }));
  cvs.addEventListener('pointermove', onCanvasMove);
  cvs.addEventListener('pointerdown', onCanvasDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);

  resize();
  syncHud();
  renderBody();
  loadSheets(() => {
    if (!closed && mode === 'place') renderBody();
  });
  ensureTrainerLoaded(() => { /* next raf paints trainer automatically */ });
  rafId = requestAnimationFrame(stepAndDraw);

  activeSession = { close, refresh, home, getSnapshot: () => cloneObj(home) };
  return activeSession;
}
