import './loot28.css';
import { getTier } from './tiers33.js';
import { itemUrl } from './media.js';
import { getMonMeta, getMonMetaByDex } from './mon.js';
import icoKey from './latest/items/storage-key.png';
import icoAncientKey from './latest/items/old-sea-map.png';
import icoMewtwoKey from './latest/items/relic-band.png';
import icoUltra from './latest/items/luxury-ball.png';
import icoSuperPotion from './latest/items/max-potion.png';
import icoFullHeal from './latest/items/full-heal.png';
import icoRevive from './latest/items/max-revive.png';
import icoSitrus from './latest/items/sitrus-berry.png';
import icoEther from './latest/items/ether.png';
import icoElixir from './latest/items/elixir.png';
import icoSmoke from './latest/items/bright-powder.png';
import icoEject from './latest/items/eject-pack.png';
import icoRepel from './latest/items/repel.png';
import icoNugget from './latest/items/big-nugget.png';
import icoPearl from './latest/items/big-pearl.png';
import icoStardust from './latest/items/stardust.png';
import icoRelicGold from './latest/items/relic-gold.png';
import icoRelicCrown from './latest/items/relic-crown.png';
import icoFossil from './latest/items/dome-fossil.png';
import icoStone from './latest/items/moon-stone.png';
import icoTm from './latest/items/tm-normal.png';
import icoCatalyst from './latest/items/ability-patch.png';
import icoGeneLock from './latest/items/bottle-cap.png';
import icoGeneLock2 from './latest/items/gold-bottle-cap.png';
import icoCandy from './latest/items/rare-candy.png';
import icoMilk from './latest/items/moomoo-milk.png';
import icoHeartScale from './latest/items/heart-scale.png';
import icoDossier from './latest/items/town-map.png';
import icoBallUi from './latest/items/sport-ball.png';
import icoShield from './latest/ui-icons/ui/shield.png';
import icoChest from './latest/ui-icons/ui/chest.png';
import icoBag from './latest/ui-icons/ui/backpack.png';

const MAIN_W = 5;
const MAIN_H = 6;
const SAFE_W = 2;
const SAFE_H = 1;
const NORMAL_SCORE_CAP = 8;
const SCORE_MAP = { normal: 15, mid: 35, high: 75 };
const SEARCH_MODES = {
  quiet: { id: 'quiet', label: '轻搜', speed: 0.78, noise: 0.45, cls: 'is-quiet' },
  normal: { id: 'normal', label: '常规', speed: 1, noise: 1, cls: 'is-normal' },
  fast: { id: 'fast', label: '速搜', speed: 1.55, noise: 1.65, cls: 'is-fast' },
};
const MODE_ORDER = ['quiet', 'normal', 'fast'];
const EXTRA_ICONS = {
  key: icoKey, key_ancient_hall: icoAncientKey, key_mewtwo_gene: icoMewtwoKey,
  ultra: icoUltra, superPotion: icoSuperPotion, fullHeal: icoFullHeal,
  revive: icoRevive, sitrus: icoSitrus, ether: icoEther, elixir: icoElixir,
  smoke: icoSmoke, eject: icoEject, repel: icoRepel, nugget: icoNugget,
  pearl: icoPearl, stardust: icoStardust, relicGold: icoRelicGold,
  relicCrown: icoRelicCrown, fossil: icoFossil, stone: icoStone, tm: icoTm,
  catalyst: icoCatalyst, geneLock: icoGeneLock, geneLock2: icoGeneLock2,
  candy: icoCandy, milk: icoMilk, heartScale: icoHeartScale,
  dossier: icoDossier, captured_ball: icoBallUi, egg: icoBallUi, lost_case: icoChest,
};

const EXTRA_DEFS = {
  ball: { name: '精灵球', price: 25, sell: 10, desc: '战斗捕获野怪', w: 1, h: 1, maxStack: 10 },
  great: { name: '超级球', price: 55, sell: 24, desc: '更高捕获率', w: 1, h: 1, maxStack: 10 },
  ultra: { name: '高级球', price: 110, sell: 48, desc: '高捕获率球', w: 1, h: 1, maxStack: 10 },
  potion: { name: '伤药', price: 20, sell: 8, desc: '回复 24 HP', heal: 24, w: 1, h: 1, maxStack: 5 },
  superPotion: { name: '好伤药', price: 48, sell: 20, desc: '回复 60 HP', heal: 60, w: 1, h: 1, maxStack: 5 },
  herb: { name: '草药', price: 32, sell: 14, desc: '回复 40 HP', heal: 40, w: 1, h: 1, maxStack: 5 },
  berry: { name: '树果', price: 0, sell: 18, desc: '回复 14 HP', heal: 14, w: 1, h: 1, maxStack: 5 },
  sitrus: { name: '文柚果', price: 0, sell: 26, desc: '回复 30 HP', heal: 30, w: 1, h: 1, maxStack: 5 },
  milk: { name: '哞哞牛奶', price: 35, sell: 16, desc: '回复 50 HP', heal: 50, w: 1, h: 1, maxStack: 5 },
  fullHeal: { name: '万灵药', price: 40, sell: 18, desc: '解除异常状态', cure: true, w: 1, h: 1, maxStack: 5 },
  revive: { name: '活力块', price: 85, sell: 36, desc: '唤醒濒死精灵', revive: true, w: 1, h: 1, maxStack: 3 },
  ether: { name: 'PP单项小补', price: 45, sell: 18, desc: '恢复招式PP', w: 1, h: 1, maxStack: 5 },
  elixir: { name: 'PP多项补剂', price: 90, sell: 38, desc: '恢复全招式PP', w: 1, h: 1, maxStack: 3 },
  smoke: { name: '烟雾弹', price: 65, sell: 25, desc: '掩护全队脱战', w: 1, h: 1, maxStack: 3 },
  eject: { name: '逃脱按键', price: 55, sell: 22, desc: '单人紧急脱战', w: 1, h: 1, maxStack: 3 },
  repel: { name: '驱虫喷雾', price: 30, sell: 12, desc: '降低暗雷遭遇', w: 1, h: 1, maxStack: 3 },
  key: { name: '钥匙', price: 0, sell: 35, desc: '开启上锁容器', w: 1, h: 1, maxStack: 5, kind: 'key' },
  key_ancient_hall: { name: '古殿石钥', price: 0, sell: 120, desc: '封印密室钥匙', w: 1, h: 1, maxStack: 1, kind: 'key' },
  key_mewtwo_gene: { name: '基因密钥', price: 0, sell: 240, desc: '研究所封印卡', w: 1, h: 1, maxStack: 1, kind: 'key' },
  gem: { name: '星辉矿', price: 0, sell: 45, desc: '高价战利品', w: 1, h: 1, maxStack: 5, rare: true },
  stardust: { name: '星星沙子', price: 0, sell: 55, desc: '高价矿砂', w: 1, h: 1, maxStack: 5, rare: true },
  pearl: { name: '大珍珠', price: 0, sell: 70, desc: '莹润战利品', w: 1, h: 1, maxStack: 3, rare: true },
  nugget: { name: '大金珠', price: 0, sell: 130, desc: '稀有大金', w: 1, h: 1, maxStack: 1, rare: true },
  relicGold: { name: '古代金币', price: 0, sell: 150, desc: '珍贵遗物', w: 1, h: 1, maxStack: 1, rare: true },
  relicCrown: { name: '古代王冠', price: 0, sell: 280, desc: '终极古物', w: 1, h: 1, maxStack: 1, rare: true },
  relic: { name: '林湾遗物', price: 0, sell: 80, desc: '1×2可旋转遗物', w: 1, h: 2, maxStack: 1, rare: true },
  stone: { name: '进化石', price: 0, sell: 95, desc: '1×2可旋转石块', w: 1, h: 2, maxStack: 3, rare: true },
  tm: { name: '技能机TM', price: 0, sell: 90, desc: '1×2可旋转碟片', w: 1, h: 2, maxStack: 1, rare: true },
  fossil: { name: '古代化石', price: 0, sell: 180, desc: '2×2大型化石', w: 2, h: 2, maxStack: 1, rare: true },
  catalyst: { name: '基因催化剂', price: 0, sell: 140, desc: '繁育核心耗材', w: 1, h: 1, maxStack: 5, rare: true },
  geneLock: { name: '基因锁·单', price: 0, sell: 110, desc: '锁定1项31V', w: 1, h: 1, maxStack: 5, rare: true },
  geneLock2: { name: '基因锁·双', price: 0, sell: 190, desc: '锁定2项31V', w: 1, h: 1, maxStack: 3, rare: true },
  candy: { name: '神奇糖果', price: 0, sell: 110, desc: '珍贵育成糖', w: 1, h: 1, maxStack: 5, rare: true },
  heartScale: { name: '心之鳞片', price: 0, sell: 60, desc: '招式回忆素材', w: 1, h: 1, maxStack: 5 },
  dossier: { name: '旧档案', price: 0, sell: 40, desc: '可收购情报', w: 1, h: 1, maxStack: 3 },
  egg: { name: '宝可梦蛋', price: 0, sell: 0, desc: '禁入安全口袋', w: 1, h: 1, maxStack: 1, safePocketForbidden: true },
  lost_case: { name: '迷失球盒', price: 0, sell: 0, desc: '2×2禁入安全口袋', w: 2, h: 2, maxStack: 1, safePocketForbidden: true },
};
const INTERNAL_CAPTURED = { name: '已捕获精灵球', price: 0, sell: 0, desc: '待撤离解封，禁入安全口袋', w: 1, h: 1, maxStack: 1, safePocketForbidden: true, isCaptured: true };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hasOwn = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const safeInt = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);

function iconOf(key) {
  return EXTRA_ICONS[key] || itemUrl(key) || icoBallUi;
}

function buildCatalog(items) {
  const cat = {};
  if (items && typeof items === 'object') {
    for (const [k, v] of Object.entries(items)) {
      if (k === 'scroll' || !v || typeof v !== 'object') continue;
      cat[k] = { w: 1, h: 1, maxStack: 5, ...EXTRA_DEFS[k], ...v };
    }
  }
  for (const [k, def] of Object.entries(EXTRA_DEFS)) {
    if (!cat[k]) {
      cat[k] = { ...def };
      if (items && typeof items === 'object' && !Object.isFrozen(items)) {
        try { items[k] = { name: def.name, price: def.price, sell: def.sell, desc: def.desc, ...(def.heal ? { heal: def.heal } : {}) }; } catch {}
      }
    }
  }
  return cat;
}

function defOf(cat, key) {
  if (key === 'captured_ball') return INTERNAL_CAPTURED;
  return cat[key] || { name: key, desc: '未知物资', w: 1, h: 1, maxStack: 5, sell: 10 };
}

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seedStr) {
  let s = hash32(String(seedStr)) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const CONT_SPECS = {
  drawer: { label: '抽屉', seconds: 1.4, noise: 0.28, tier: 'normal', min: 1, max: 3 },
  cabinet: { label: '柜子', seconds: 1.8, noise: 0.42, tier: 'normal', min: 1, max: 3 },
  fridge: { label: '冰箱', seconds: 1.7, noise: 0.35, tier: 'normal', min: 1, max: 3 },
  desk: { label: '书桌', seconds: 1.5, noise: 0.22, tier: 'normal', min: 1, max: 2 },
  trash: { label: '垃圾桶', seconds: 1.0, noise: 0.25, tier: 'normal', min: 0, max: 2 },
  med: { label: '医药柜', seconds: 2.0, noise: 0.32, tier: 'mid', min: 1, max: 3 },
  tool: { label: '工具箱', seconds: 2.3, noise: 0.6, tier: 'mid', min: 1, max: 3 },
  file: { label: '档案柜', seconds: 2.1, noise: 0.3, tier: 'mid', min: 1, max: 3 },
  computer: { label: '终端机', seconds: 2.4, noise: 0.45, tier: 'mid', min: 1, max: 3 },
  safe: { label: '保险箱', seconds: 3.1, noise: 0.72, tier: 'high', min: 2, max: 4 },
};

const ROOM_POOLS = {
  home: [['berry', 24, 1, 2], ['potion', 18, 1, 2], ['milk', 14, 1, 1], ['ball', 14, 1, 2], ['key', 5, 1, 1], ['nugget', 3, 1, 1], ['relic', 2, 1, 1]],
  ranger: [['ball', 22, 1, 3], ['great', 14, 1, 2], ['potion', 18, 1, 2], ['smoke', 12, 1, 1], ['eject', 10, 1, 1], ['repel', 12, 1, 1], ['key', 9, 1, 1]],
  shop: [['ball', 20, 1, 3], ['great', 16, 1, 2], ['ultra', 8, 1, 1], ['potion', 18, 1, 2], ['superPotion', 10, 1, 1], ['herb', 10, 1, 1], ['repel', 10, 1, 1], ['smoke', 6, 1, 1]],
  clinic: [['potion', 20, 1, 2], ['superPotion', 16, 1, 2], ['herb', 18, 1, 2], ['fullHeal', 14, 1, 1], ['revive', 8, 1, 1], ['sitrus', 12, 1, 2], ['ether', 10, 1, 1], ['elixir', 5, 1, 1]],
  lab: [['dossier', 16, 1, 1], ['catalyst', 10, 1, 1], ['geneLock', 9, 1, 1], ['geneLock2', 4, 1, 1], ['ether', 12, 1, 1], ['elixir', 8, 1, 1], ['ultra', 10, 1, 1], ['stone', 9, 1, 1], ['tm', 9, 1, 1], ['eject', 8, 1, 1], ['key_mewtwo_gene', 2, 1, 1]],
  farm: [['berry', 26, 1, 3], ['sitrus', 18, 1, 2], ['milk', 18, 1, 2], ['herb', 14, 1, 1], ['heartScale', 8, 1, 1], ['nugget', 4, 1, 1]],
  mine: [['gem', 22, 1, 2], ['stardust', 18, 1, 2], ['pearl', 12, 1, 1], ['stone', 12, 1, 1], ['fossil', 9, 1, 1], ['nugget', 8, 1, 1], ['key_ancient_hall', 4, 1, 1]],
  police: [['key', 20, 1, 2], ['smoke', 16, 1, 1], ['eject', 14, 1, 1], ['great', 14, 1, 2], ['ultra', 9, 1, 1], ['dossier', 14, 1, 1], ['relicGold', 5, 1, 1], ['key_ancient_hall', 4, 1, 1]],
  school: [['dossier', 18, 1, 1], ['tm', 10, 1, 1], ['berry', 18, 1, 2], ['potion', 14, 1, 1], ['ball', 14, 1, 2], ['candy', 6, 1, 1], ['key', 4, 1, 1]],
  cave: [['gem', 20, 1, 2], ['stardust', 16, 1, 2], ['relic', 14, 1, 1], ['fossil', 11, 1, 1], ['pearl', 10, 1, 1], ['ultra', 10, 1, 1], ['catalyst', 7, 1, 1], ['relicCrown', 3, 1, 1]],
  ball: [['ball', 24, 1, 3], ['potion', 20, 1, 2], ['berry', 18, 1, 2], ['great', 12, 1, 1], ['gem', 10, 1, 1], ['herb', 10, 1, 1], ['smoke', 6, 1, 1], ['key', 6, 1, 1], ['relic', 5, 1, 1]],
};

// PE-032 / R33X: Tier-scaled upgraded loot pools selected with probability tierCfg.lootRate.
const TIER_LOOT_POOLS = {
  1: [
    ['great', 20, 1, 2], ['superPotion', 16, 1, 1], ['gem', 16, 1, 1], ['stardust', 14, 1, 1],
    ['pearl', 10, 1, 1], ['smoke', 12, 1, 1], ['eject', 10, 1, 1], ['sitrus', 14, 1, 2],
    ['relic', 8, 1, 1], ['revive', 8, 1, 1], ['ether', 10, 1, 1], ['key', 8, 1, 1],
  ],
  2: [
    ['ultra', 18, 1, 2], ['superPotion', 14, 1, 2], ['revive', 12, 1, 1], ['elixir', 10, 1, 1],
    ['stardust', 16, 1, 2], ['pearl', 14, 1, 2], ['nugget', 12, 1, 1], ['stone', 12, 1, 1],
    ['tm', 10, 1, 1], ['fossil', 8, 1, 1], ['relicGold', 8, 1, 1], ['catalyst', 9, 1, 1],
    ['geneLock', 8, 1, 1], ['candy', 6, 1, 1],
  ],
  3: [
    ['ultra', 16, 1, 2], ['revive', 12, 1, 2], ['elixir', 12, 1, 1], ['nugget', 16, 1, 1],
    ['relicGold', 14, 1, 1], ['relicCrown', 9, 1, 1], ['fossil', 12, 1, 1], ['stone', 11, 1, 1],
    ['tm', 11, 1, 1], ['catalyst', 14, 1, 1], ['geneLock', 12, 1, 1], ['geneLock2', 9, 1, 1],
    ['candy', 11, 1, 1], ['key_ancient_hall', 4, 1, 1], ['key_mewtwo_gene', 2, 1, 1],
  ],
};

function typeBias(type, key) {
  if (type === 'fridge') return ['berry', 'sitrus', 'milk', 'herb', 'potion'].includes(key) ? 2.4 : 0.45;
  if (type === 'med') return ['potion', 'superPotion', 'herb', 'fullHeal', 'revive', 'sitrus', 'ether', 'elixir'].includes(key) ? 2.6 : 0.35;
  if (type === 'tool') return ['ball', 'great', 'smoke', 'eject', 'repel', 'key'].includes(key) ? 2.5 : 0.4;
  if (type === 'file' || type === 'computer') return ['dossier', 'tm', 'catalyst', 'geneLock', 'geneLock2', 'key', 'key_ancient_hall', 'key_mewtwo_gene'].includes(key) ? 2.5 : 0.4;
  if (type === 'safe') return ['nugget', 'relicGold', 'relicCrown', 'relic', 'fossil', 'catalyst', 'geneLock', 'geneLock2', 'ultra', 'key_ancient_hall', 'key_mewtwo_gene', 'pearl', 'gem', 'stone', 'tm'].includes(key) ? 2.8 : 0.4;
  if (type === 'trash') return ['berry', 'ball', 'dossier'].includes(key) ? 2.2 : ['key', 'nugget'].includes(key) ? 0.8 : 0.25;
  return 1;
}

function pickWeighted(pool, rng, type) {
  let total = 0;
  const ws = pool.map(([k, weight]) => {
    const w = Math.max(0.2, weight * typeBias(type, k));
    total += w;
    return w;
  });
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= ws[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}
function generateNodeState(node, keyId, seed, cat, seqRef, tierCfg = getTier(1)) {
  const safeTier = tierCfg && Number.isFinite(tierCfg.rank) ? tierCfg : getTier(1);
  const rank = safeTier.rank;
  const lootRate = clamp(Number(safeTier.lootRate) || 0, 0, 1);
  const isBall = node?.type === 'ball';
  const spec = isBall ? { label: '地面精灵球', seconds: 0, noise: 0, tier: 'normal', min: 1, max: 2 } : (CONT_SPECS[node?.type] || CONT_SPECS.cabinet);
  const locked = !isBall && Boolean(node?.locked);
  const tier = locked ? 'high' : spec.tier;
  const seedTag = rank === 1 ? seed : `${seed}|t${rank}`;
  const rng = makeRng(`${seedTag}|${keyId}|${node?.type || ''}|${node?.kind || ''}`);
  const pool = isBall ? ROOM_POOLS.ball : (ROOM_POOLS[node?.kind] || ROOM_POOLS.home);
  const upgradePool = TIER_LOOT_POOLS[rank] || TIER_LOOT_POOLS[1];
  let count = spec.min + Math.floor(rng() * (spec.max - spec.min + 1));
  if (locked) count = Math.max(2, count);
  if (!isBall && rank >= 2 && rng() < lootRate * 0.5) count = Math.min(5, count + 1);
  const emptyTrashChance = rank === 1 ? 0.14 : 0.14 * (1 - lootRate);
  if (!isBall && node?.type === 'trash' && rng() < emptyTrashChance) count = 0;
  const items = [];
  for (let i = 0; i < count; i++) {
    const upgraded = rng() < lootRate;
    const chosenPool = upgraded ? upgradePool : pool;
    const [itemId, , minQ, maxQ] = pickWeighted(chosenPool, rng, isBall ? 'ball' : node?.type);
    const qty = minQ + Math.floor(rng() * (maxQ - minQ + 1));
    const def = defOf(cat, itemId);
    const merged = !def.safePocketForbidden && items.find((it) => it.itemId === itemId && it.qty + qty <= (def.maxStack || 5));
    if (merged) {
      merged.qty += qty;
      if (upgraded) merged.tierUpgraded = true;
    } else {
      items.push({ uid: `n${++seqRef.n}`, itemId, qty, revealAt: 0, tierUpgraded: upgraded });
    }
  }
  const totalSlots = items.length;
  items.forEach((it, idx) => { it.revealAt = isBall ? 0 : (idx + 1) / Math.max(1, totalSlots); });
  const duration = isBall ? 0 : clamp(Number(node?.seconds) || spec.seconds, 0.4, 8);
  const baseNoise = isBall ? 0 : clamp(Number.isFinite(Number(node?.noise)) ? Number(node.noise) : spec.noise, 0, 1);
  return {
    id: keyId, isBall, label: node?.name || spec.label, type: node?.type || 'cabinet',
    kind: node?.kind || '', tier, rank, tierName: safeTier.name, lootRate,
    locked, unlocked: !locked, searched: isBall,
    progress: isBall ? 1 : 0, duration, baseNoise, items, totalSlots, scored: false,
  };
}

export function rollNodeLoot(node, { seed = 'r28', rank = 1, items = {} } = {}) {
  const cat = buildCatalog(items);
  const tierCfg = getTier(rank);
  const keyId = node && node.id != null && node.id !== '' ? String(node.id) : 'preview';
  const st = generateNodeState(node || { type: 'cabinet', kind: 'home' }, keyId, seed, cat, { n: 0 }, tierCfg);
  return {
    id: st.id,
    rank: st.rank,
    tierName: st.tierName,
    lootRate: st.lootRate,
    items: st.items.map((it) => ({
      itemId: it.itemId,
      qty: it.qty,
      sell: defOf(cat, it.itemId).sell || 0,
      rare: Boolean(defOf(cat, it.itemId).rare),
      tierUpgraded: Boolean(it.tierUpgraded),
    })),
  };
}

const effSize = (it) => (it.rotated ? { w: it.h, h: it.w } : { w: it.w, h: it.h });

function overlaps(a, ax, ay, aw, ah) {
  const s = effSize(a);
  return ax < a.x + s.w && ax + aw > a.x && ay < a.y + s.h && ay + ah > a.y;
}

function fitsAt(list, gridW, gridH, x, y, w, h, ignoreUid = null) {
  if (x < 0 || y < 0 || x + w > gridW || y + h > gridH) return false;
  for (const it of list) {
    if (it.uid === ignoreUid) continue;
    if (overlaps(it, x, y, w, h)) return false;
  }
  return true;
}

function findSlot(list, gridW, gridH, w, h) {
  const orients = w === h ? [[w, h, false]] : [[w, h, false], [h, w, true]];
  for (const [ow, oh, rotated] of orients) {
    for (let y = 0; y <= gridH - oh; y++) {
      for (let x = 0; x <= gridW - ow; x++) {
        if (fitsAt(list, gridW, gridH, x, y, ow, oh)) return { x, y, rotated };
      }
    }
  }
  return null;
}
function tryAddToGrid(list, gridW, gridH, cat, itemId, qty, seqRef, opts = {}) {
  const def = defOf(cat, itemId);
  const forbidden = Boolean(opts.safePocketForbidden || def.safePocketForbidden || opts.mon);
  const maxStack = forbidden ? 1 : Math.max(1, def.maxStack || 5);
  let left = safeInt(qty);
  if (left <= 0) return 0;
  if (!forbidden) {
    for (const it of list) {
      if (it.itemId !== itemId || it.qty >= maxStack) continue;
      const add = Math.min(left, maxStack - it.qty);
      it.qty += add;
      left -= add;
      if (left <= 0) return safeInt(qty);
    }
  }
  while (left > 0) {
    const slot = findSlot(list, gridW, gridH, def.w || 1, def.h || 1);
    if (!slot) break;
    const take = Math.min(left, maxStack);
    list.push({
      uid: opts.uid || `g${++seqRef.n}`, itemId, x: slot.x, y: slot.y,
      w: def.w || 1, h: def.h || 1, rotated: slot.rotated, qty: take,
      safePocketForbidden: forbidden, ...(opts.mon ? { mon: opts.mon } : {}),
    });
    left -= take;
  }
  return safeInt(qty) - left;
}

function tryRotate(list, gridW, gridH, item) {
  if (!item || item.w === item.h) return false;
  const nextRot = !item.rotated;
  const nw = nextRot ? item.h : item.w;
  const nh = nextRot ? item.w : item.h;
  const maxX = Math.max(0, gridW - nw);
  const maxY = Math.max(0, gridH - nh);
  const tries = [[item.x, item.y], [clamp(item.x, 0, maxX), clamp(item.y, 0, maxY)]];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) tries.push([clamp(item.x + dx, 0, maxX), clamp(item.y + dy, 0, maxY)]);
  }
  for (const [tx, ty] of tries) {
    if (fitsAt(list, gridW, gridH, tx, ty, nw, nh, item.uid)) {
      item.x = tx; item.y = ty; item.rotated = nextRot;
      return true;
    }
  }
  return false;
}

function monName(m) {
  if (!m) return '宝可梦';
  const meta = Number.isFinite(m.id) ? getMonMeta(m.id) : (Number.isFinite(m.dexId) ? getMonMetaByDex(m.dexId) : null);
  return m.nickname || m.name || meta?.name || `精灵${m.id ?? m.dexId ?? ''}`;
}
function monIcon(m) {
  const meta = m && Number.isFinite(m.id) ? getMonMeta(m.id) : (m && Number.isFinite(m.dexId) ? getMonMetaByDex(m.dexId) : null);
  return meta?.icon || icoBallUi;
}
function monHpVal(m) {
  if (!m) return 0;
  return Number.isFinite(m.hp) ? m.hp : (Number.isFinite(m.currentHp) ? m.currentHp : (m.maxHp || 1));
}
export function createLoot({ bag = {}, team = [], items = {}, seed = 'r28', toast, score, noise, rank = 1 } = {}) {
  const tierCfg = getTier(rank);
  const cat = buildCatalog(items);
  const seqRef = { n: 0 };
  const mainGrid = [];
  const safePocket = [];
  const overflow = [];
  const captured = [];
  const nodeStates = new Map();
  const anonIds = new WeakMap();
  let normalScoredCount = 0;
  let searchMode = 'normal';
  let activeNode = null;
  let activePanel = null;
  let activeView = null; // 'node' | 'bag' | 'pack'
  let searching = false;
  let noiseAccum = 0;
  let pendingCapture = null;
  let sel = null; // { zone: 'main'|'safe', uid }
  let cursor = { x: 0, y: 0 };
  let confirmDiscardUid = null;
  let confirmReleaseCap = false;
  let banner = null; // { text, cls }
  let rootEl = null;
  let keyBound = false;

  const notify = (msg) => { if (typeof toast === 'function') toast(msg); };
  const emitScore = (n) => { if (typeof score === 'function' && n > 0) score(n); };
  const emitNoise = (n) => { if (typeof noise === 'function' && n > 0) noise(clamp(n, 0, 1)); };

  function sumList(list, key) {
    let t = 0;
    for (const it of list) if (it.itemId === key) t += it.qty;
    return t;
  }
  const totalCarried = (key) => sumList(mainGrid, key) + sumList(safePocket, key) + sumList(overflow, key);
  const listOf = (zone) => (zone === 'safe' ? safePocket : mainGrid);
  const dimsOf = (zone) => (zone === 'safe' ? [SAFE_W, SAFE_H] : [MAIN_W, MAIN_H]);

  function writeBag(key) {
    if (!bag || key === 'captured_ball') return;
    const total = totalCarried(key);
    if (total > 0 || hasOwn(bag, key)) bag[key] = total;
  }

  function removeQtyFromList(list, key, need) {
    let left = need;
    for (let i = list.length - 1; i >= 0 && left > 0; i--) {
      if (list[i].itemId !== key) continue;
      const take = Math.min(left, list[i].qty);
      list[i].qty -= take;
      left -= take;
      if (list[i].qty <= 0) list.splice(i, 1);
    }
    return need - left;
  }
  function syncFromBag() {
    if (!bag || typeof bag !== 'object') return;
    if (hasOwn(bag, 'scroll')) {
      try { delete bag.scroll; } catch { /* ignore read-only bag */ }
    }
    const keys = new Set(Object.keys(bag));
    for (const it of mainGrid) if (it.itemId !== 'captured_ball' && it.itemId !== 'scroll') keys.add(it.itemId);
    for (const it of safePocket) if (it.itemId !== 'captured_ball' && it.itemId !== 'scroll') keys.add(it.itemId);
    for (const it of overflow) if (it.itemId !== 'captured_ball' && it.itemId !== 'scroll') keys.add(it.itemId);
    for (const k of keys) {
      if (k === 'captured_ball' || k === 'scroll') continue;
      const target = safeInt(bag[k]);
      const cur = totalCarried(k);
      if (target < cur) {
        let drop = cur - target;
        drop -= removeQtyFromList(overflow, k, drop);
        drop -= removeQtyFromList(mainGrid, k, drop);
        if (drop > 0) removeQtyFromList(safePocket, k, drop);
      } else if (target > cur) {
        const added = tryAddToGrid(mainGrid, MAIN_W, MAIN_H, cat, k, target - cur, seqRef);
        const rem = target - cur - added;
        if (rem > 0) {
          const ex = overflow.find((o) => o.itemId === k);
          if (ex) ex.qty += rem;
          else overflow.push({ uid: `ov${++seqRef.n}`, itemId: k, qty: rem });
        }
      }
    }
    if (sel && !findSelected()) sel = null;
  }

  function findSelected() {
    if (!sel) return null;
    const it = listOf(sel.zone).find((x) => x.uid === sel.uid);
    return it ? { zone: sel.zone, item: it } : null;
  }

  function usedCells(list) {
    let n = 0;
    for (const it of list) { const s = effSize(it); n += s.w * s.h; }
    return n;
  }

  function getNodeKey(node) {
    if (node && node.id != null && node.id !== '') return String(node.id);
    if (!node || typeof node !== 'object') return 'anon';
    if (!anonIds.has(node)) anonIds.set(node, `anon_${++seqRef.n}`);
    return anonIds.get(node);
  }

  function getNodeState(node) {
    const id = getNodeKey(node);
    if (!nodeStates.has(id)) nodeStates.set(id, generateNodeState(node, id, seed, cat, seqRef, tierCfg));
    return nodeStates.get(id);
  }

  function awardNodeScore(st) {
    if (!st || st.scored) return;
    if (st.tier === 'normal') {
      if (normalScoredCount >= NORMAL_SCORE_CAP) { st.scored = true; return; }
      normalScoredCount += 1;
    }
    st.scored = true;
    emitScore(SCORE_MAP[st.tier] || 15);
  }
  const setBanner = (text, cls = 'is-info') => { banner = text ? { text, cls } : null; };
  const hasKeyAvailable = () => sumList(mainGrid, 'key') + sumList(safePocket, 'key') + sumList(overflow, 'key') > 0;

  function unlockActive() {
    if (!activeNode) return;
    const st = getNodeState(activeNode);
    if (st.unlocked) return;
    syncFromBag();
    let used = removeQtyFromList(mainGrid, 'key', 1);
    if (!used) used = removeQtyFromList(overflow, 'key', 1);
    if (!used) used = removeQtyFromList(safePocket, 'key', 1);
    if (!used) { setBanner('需要「钥匙」才能解锁该容器', 'is-err'); notify('缺少钥匙'); return render(); }
    writeBag('key');
    st.unlocked = true;
    searching = true;
    noiseAccum = 0;
    setBanner('已使用钥匙开锁，开始搜查…', 'is-ok');
    emitNoise(clamp(st.baseNoise * 0.65, 0.1, 0.8));
    notify('已解锁容器');
    render();
  }

  function isRevealed(st, item) {
    return st.isBall || st.searched || st.progress >= item.revealAt - 1e-4;
  }

  function takeFromNode(uid, target = 'main') {
    if (!activeNode) return 0;
    const st = getNodeState(activeNode);
    const idx = st.items.findIndex((it) => it.uid === uid);
    if (idx < 0) return 0;
    const entry = st.items[idx];
    if (!isRevealed(st, entry)) return 0;
    syncFromBag();
    const def = defOf(cat, entry.itemId);
    if (target === 'safe' && def.safePocketForbidden) {
      setBanner(`「${def.name}」禁止放入安全口袋`, 'is-err'); notify('禁止放入安全口袋'); render(); return 0;
    }
    const list = listOf(target);
    const [gw, gh] = dimsOf(target);
    const taken = tryAddToGrid(list, gw, gh, cat, entry.itemId, entry.qty, seqRef);
    if (taken <= 0) {
      setBanner(target === 'safe' ? '安全口袋放不下该物品' : '背包已满或空间不足：可旋转整理、移入安全袋、丢弃或交换', 'is-err');
      notify(target === 'safe' ? '安全口袋已满' : '背包空间不足');
      render();
      return 0;
    }
    entry.qty -= taken;
    if (entry.qty <= 0) st.items.splice(idx, 1);
    writeBag(entry.itemId);
    if (st.isBall) awardNodeScore(st);
    setBanner(`已拾取 ${def.name} ×${taken}${entry.qty > 0 ? '（剩余留原地）' : ''}`, 'is-ok');
    notify(`拾取 ${def.name} ×${taken}`);
    render();
    return taken;
  }

  function takeAllFromNode() {
    if (!activeNode) return;
    syncFromBag();
    const st = getNodeState(activeNode);
    let totalTaken = 0;
    let blocked = false;
    for (const entry of [...st.items]) {
      if (!isRevealed(st, entry)) continue;
      const before = entry.qty;
      const list = mainGrid;
      const got = tryAddToGrid(list, MAIN_W, MAIN_H, cat, entry.itemId, entry.qty, seqRef);
      if (got > 0) {
        entry.qty -= got; totalTaken += got;
        if (entry.qty <= 0) st.items.splice(st.items.indexOf(entry), 1);
        writeBag(entry.itemId);
      }
      if (got < before) blocked = true;
    }
    if (totalTaken > 0 && st.isBall) awardNodeScore(st);
    setBanner(blocked ? `已拾取 ${totalTaken} 件，其余背包放不下` : (totalTaken > 0 ? `已全部拾取（${totalTaken} 件）` : '暂无可拾取物品'), blocked ? '' : 'is-ok');
    if (totalTaken > 0) notify(`拾取 ${totalTaken} 件物资`);
    render();
  }
  function swapWithLoot(lootUid) {
    if (!activeNode) return false;
    const picked = findSelected();
    if (!picked) { setBanner('请先在下方背包选中 1 件要换出的物品', 'is-info'); return render(); }
    const st = getNodeState(activeNode);
    const lIdx = st.items.findIndex((x) => x.uid === lootUid);
    if (lIdx < 0 || !isRevealed(st, st.items[lIdx])) return false;
    const entry = st.items[lIdx];
    const bItem = picked.item;
    const list = listOf(picked.zone);
    const [gw, gh] = dimsOf(picked.zone);
    const lDef = defOf(cat, entry.itemId);
    if (picked.zone === 'safe' && lDef.safePocketForbidden) {
      setBanner(`「${lDef.name}」禁止放入安全口袋`, 'is-err'); render(); return false;
    }
    const maxS = lDef.safePocketForbidden ? 1 : Math.max(1, lDef.maxStack || 5);
    const takeQty = Math.min(entry.qty, maxS);
    const without = list.filter((x) => x.uid !== bItem.uid);
    let slot = null;
    for (const [ow, oh, rot] of (lDef.w === lDef.h ? [[lDef.w, lDef.h, false]] : [[lDef.w, lDef.h, false], [lDef.h, lDef.w, true]])) {
      if (fitsAt(without, gw, gh, bItem.x, bItem.y, ow, oh)) { slot = { x: bItem.x, y: bItem.y, rot }; break; }
    }
    if (!slot) {
      const f = findSlot(without, gw, gh, lDef.w || 1, lDef.h || 1);
      if (f) slot = { x: f.x, y: f.y, rot: f.rotated };
    }
    if (!slot) { setBanner('腾出当前物品后仍放不下该尺寸物资，请先整理腾格', 'is-err'); render(); return false; }
    const rIdx = list.indexOf(bItem);
    list.splice(rIdx, 1);
    const newItem = { uid: `g${++seqRef.n}`, itemId: entry.itemId, x: slot.x, y: slot.y, w: lDef.w || 1, h: lDef.h || 1, rotated: slot.rot, qty: takeQty, safePocketForbidden: Boolean(lDef.safePocketForbidden) };
    list.push(newItem);
    entry.qty -= takeQty;
    if (entry.qty <= 0) st.items.splice(lIdx, 1);
    if (bItem.itemId === 'captured_ball' && bItem.mon) {
      const cIdx = captured.indexOf(bItem.mon);
      if (cIdx >= 0) captured.splice(cIdx, 1);
      setBanner('已放生精灵球并换入物资', 'is-ok');
    } else {
      st.items.push({ uid: `n${++seqRef.n}`, itemId: bItem.itemId, qty: bItem.qty, revealAt: 0 });
      writeBag(bItem.itemId);
      setBanner(`已用 ${defOf(cat, bItem.itemId).name} 交换 ${lDef.name}`, 'is-ok');
    }
    writeBag(entry.itemId);
    if (st.isBall) awardNodeScore(st);
    sel = { zone: picked.zone, uid: newItem.uid };
    confirmDiscardUid = null;
    render();
    return true;
  }

  function transferSelected(toZone) {
    const picked = findSelected();
    if (!picked || picked.zone === toZone) return false;
    const it = picked.item;
    const def = defOf(cat, it.itemId);
    if (toZone === 'safe' && (it.safePocketForbidden || def.safePocketForbidden || it.mon)) {
      setBanner(`「${def.name}」禁止放入安全口袋`, 'is-err'); notify('该物品禁入安全口袋'); render(); return false;
    }
    const [gw, gh] = dimsOf(toZone);
    const dest = listOf(toZone);
    const src = listOf(picked.zone);
    const moved = tryAddToGrid(dest, gw, gh, cat, it.itemId, it.qty, seqRef, it.mon ? { mon: it.mon, safePocketForbidden: true } : {});
    if (moved <= 0) {
      setBanner(toZone === 'safe' ? '安全口袋空间不足（2×1）' : '主背包空间不足（5×6）', 'is-err');
      notify('目标区域空间不足'); render(); return false;
    }
    it.qty -= moved;
    if (it.qty <= 0) { src.splice(src.indexOf(it), 1); sel = null; }
    confirmDiscardUid = null;
    setBanner(toZone === 'safe' ? `已移入安全口袋：${def.name} ×${moved}` : `已取回主背包：${def.name} ×${moved}`, 'is-ok');
    render();
    return true;
  }
  function rotateSelected() {
    const picked = findSelected();
    if (!picked) { setBanner('请先选中 1 件物品再旋转', 'is-info'); return render(); }
    const [gw, gh] = dimsOf(picked.zone);
    if (picked.item.w === picked.item.h) { setBanner('正方形物品无需旋转', 'is-info'); return render(); }
    if (!tryRotate(listOf(picked.zone), gw, gh, picked.item)) {
      setBanner('空间不足，无法旋转该物品', 'is-err'); notify('无法旋转');
    } else {
      setBanner(`已旋转「${defOf(cat, picked.item.itemId).name}」`, 'is-ok');
    }
    render();
  }

  function clickGridCell(zone, x, y) {
    const picked = findSelected();
    const list = listOf(zone);
    const [gw, gh] = dimsOf(zone);
    if (!picked) { cursor = { x, y }; return render(); }
    if (picked.zone !== zone) { return transferSelected(zone); }
    const it = picked.item;
    const s = effSize(it);
    if (!fitsAt(list, gw, gh, x, y, s.w, s.h, it.uid)) {
      setBanner('此处空间被占用或越界，可先旋转(R)或移开其他物品', 'is-err');
      return render();
    }
    it.x = x; it.y = y;
    cursor = { x, y };
    setBanner(`已移动「${defOf(cat, it.itemId).name}」`, 'is-info');
    render();
  }

  function useSelected() {
    const picked = findSelected();
    if (!picked) return;
    const it = picked.item;
    const def = defOf(cat, it.itemId);
    if (def.noRaidUse) {
      setBanner('该物资不可在探险中使用，请前往撤离点读条', 'is-err'); notify('该物资不可直接使用'); return render();
    }
    if (it.itemId === 'captured_ball' && it.mon) {
      if (team.length >= 6) { setBanner('队伍已满（6/6），无法编入', 'is-err'); return render(); }
      team.push(it.mon);
      const ci = captured.indexOf(it.mon);
      if (ci >= 0) captured.splice(ci, 1);
      listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1);
      sel = null; confirmDiscardUid = null;
      setBanner(`已将 ${monName(it.mon)} 编入队伍`, 'is-ok'); notify(`${monName(it.mon)} 加入队伍`);
      return render();
    }
    if (!Array.isArray(team) || team.length === 0) { setBanner('当前队伍为空', 'is-err'); return render(); }
    if (def.revive) {
      const target = team.find((m) => monHpVal(m) <= 0);
      if (!target) { setBanner('没有濒死的宝可梦', 'is-info'); return render(); }
      const nhp = Math.max(1, Math.floor((target.maxHp || 20) * 0.5));
      if ('hp' in target) target.hp = nhp;
      if ('currentHp' in target) target.currentHp = nhp;
      it.qty -= 1;
      if (it.qty <= 0) { listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1); sel = null; }
      writeBag(it.itemId); setBanner(`${monName(target)} 已苏醒（${nhp} HP）`, 'is-ok'); return render();
    }
    if (def.heal) {
      const target = team.find((m) => monHpVal(m) > 0 && monHpVal(m) < (m.maxHp || 1));
      if (!target) { setBanner('全队体力已满', 'is-info'); return render(); }
      const next = Math.min(target.maxHp || 1, monHpVal(target) + def.heal);
      if ('hp' in target) target.hp = next;
      if ('currentHp' in target) target.currentHp = next;
      it.qty -= 1;
      if (it.qty <= 0) { listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1); sel = null; }
      writeBag(it.itemId); setBanner(`${monName(target)} 回复 ${def.heal} HP`, 'is-ok'); return render();
    }
    if (def.cure) {
      const target = team.find((m) => (m.statusCondition && m.statusCondition !== 'none') || (m.status && m.status !== 'none'));
      if (!target) { setBanner('队伍没有异常状态', 'is-info'); return render(); }
      if ('statusCondition' in target) target.statusCondition = 'none';
      if ('status' in target) target.status = 'none';
      it.qty -= 1;
      if (it.qty <= 0) { listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1); sel = null; }
      writeBag(it.itemId); setBanner(`已治愈 ${monName(target)} 异常状态`, 'is-ok'); return render();
    }
  }
  function discardSelected() {
    const picked = findSelected();
    if (!picked) return;
    const it = picked.item;
    if (confirmDiscardUid !== it.uid) {
      confirmDiscardUid = it.uid;
      setBanner(it.mon ? `再点一次「确认放生」放生 ${monName(it.mon)}` : `再点一次「确认丢弃」移除 ${defOf(cat, it.itemId).name} ×${it.qty}`, '');
      return render();
    }
    confirmDiscardUid = null;
    listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1);
    sel = null;
    if (it.itemId === 'captured_ball' && it.mon) {
      const ci = captured.indexOf(it.mon);
      if (ci >= 0) captured.splice(ci, 1);
      setBanner(`已放生 ${monName(it.mon)}，腾出 1×1 格`, 'is-info');
    } else {
      writeBag(it.itemId);
      setBanner(`已丢弃 ${defOf(cat, it.itemId).name} ×${it.qty}`, 'is-info');
    }
    render();
  }

  function storeSelectedToNode() {
    if (!activeNode) return;
    const picked = findSelected();
    if (!picked || picked.item.itemId === 'captured_ball') return;
    const st = getNodeState(activeNode);
    const it = picked.item;
    const ex = !defOf(cat, it.itemId).safePocketForbidden && st.items.find((x) => x.itemId === it.itemId);
    if (ex) ex.qty += it.qty;
    else st.items.push({ uid: `n${++seqRef.n}`, itemId: it.itemId, qty: it.qty, revealAt: 0 });
    listOf(picked.zone).splice(listOf(picked.zone).indexOf(it), 1);
    sel = null; confirmDiscardUid = null;
    writeBag(it.itemId);
    setBanner(`已将 ${defOf(cat, it.itemId).name} ×${it.qty} 放回${st.isBall ? '地面' : '容器'}`, 'is-info');
    render();
  }

  function discardOverflow(uid) {
    const idx = overflow.findIndex((o) => o.uid === uid);
    if (idx < 0) return;
    const [o] = overflow.splice(idx, 1);
    writeBag(o.itemId);
    setBanner(`已丢弃暂存 ${defOf(cat, o.itemId).name} ×${o.qty}`, 'is-info');
    render();
  }

  function packJoinTeam() {
    if (!pendingCapture) return;
    if (team.length >= 6) { setBanner('队伍已满 (6/6)，请封装进背包或放生', 'is-err'); return render(); }
    const mon = pendingCapture;
    if (mon.caughtInCurrentRun === undefined) mon.caughtInCurrentRun = true;
    team.push(mon);
    pendingCapture = null; confirmReleaseCap = false;
    notify(`${monName(mon)} 已临时编入队伍`);
    close();
  }

  function packEncapsulate() {
    if (!pendingCapture) return false;
    syncFromBag();
    const mon = pendingCapture;
    if (mon.caughtInCurrentRun === undefined) mon.caughtInCurrentRun = true;
    const added = tryAddToGrid(mainGrid, MAIN_W, MAIN_H, cat, 'captured_ball', 1, seqRef, { mon, safePocketForbidden: true });
    if (added <= 0) {
      setBanner('背包已满！请先移入安全袋/使用/丢弃 1 件腾出 1×1 空位，再封装', 'is-err');
      notify('背包已满，请先整理腾格');
      render();
      return false;
    }
    captured.push(mon);
    pendingCapture = null; confirmReleaseCap = false;
    notify(`已将 ${monName(mon)} 封装进背包（禁入安全口袋）`);
    close();
    return true;
  }

  function packRelease() {
    if (!pendingCapture) return;
    if (!confirmReleaseCap) {
      confirmReleaseCap = true;
      setBanner(`再点一次「确认放生」放生 ${monName(pendingCapture)}`, '');
      return render();
    }
    const name = monName(pendingCapture);
    pendingCapture = null; confirmReleaseCap = false;
    notify(`已放生 ${name}`);
    close();
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function ico(url, cls = 'l28-ico') {
    const img = el('img', cls);
    img.src = url;
    img.alt = '';
    return img;
  }
  function mkBtn(text, cls, onClick, disabled = false) {
    const b = el('button', `l28-btn ${cls || ''}`.trim(), text);
    b.type = 'button';
    b.disabled = Boolean(disabled);
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  function renderHeader(root) {
    const head = el('div', 'l28-head');
    const main = el('div', 'l28-head-main');
    const st = activeNode ? getNodeState(activeNode) : null;
    if (activeView === 'pack') {
      main.append(ico(icoBallUi), el('h3', 'l28-title', '捕获处置'));
      main.append(el('span', 'l28-badge is-high', `队伍 ${team.length}/6`));
    } else if (st) {
      main.append(ico(st.isBall ? icoBallUi : icoChest), el('h3', 'l28-title', st.label));
      if (st.rank >= 2) main.append(el('span', `l28-badge ${st.rank >= 3 ? 'is-high' : 'is-mid'}`, st.tierName));
      if (!st.unlocked) main.append(el('span', 'l28-badge is-lock', '已上锁'));
      else if (st.tier === 'high') main.append(el('span', 'l28-badge is-high', '高危'));
      else if (st.tier === 'mid') main.append(el('span', 'l28-badge is-mid', '中级'));
      else main.append(el('span', 'l28-badge', st.isBall ? '地面球' : '普通'));
    } else {
      main.append(ico(icoBag), el('h3', 'l28-title', '随身背包'));
      if (tierCfg.rank >= 2) main.append(el('span', `l28-badge ${tierCfg.rank >= 3 ? 'is-high' : 'is-mid'}`, tierCfg.name));
      main.append(el('span', 'l28-badge', `${usedCells(mainGrid)}/${MAIN_W * MAIN_H} 格`));
    }
    const closeBtn = el('button', 'l28-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭并中断');
    closeBtn.addEventListener('click', close);
    head.append(main, closeBtn);
    root.append(head);
  }

  function renderCaptureCard(root) {
    if (!pendingCapture) return;
    const card = el('div', 'l28-card is-capture');
    const row = el('div', 'l28-cap-row');
    const box = el('div', 'l28-cap-mon');
    box.append(ico(monIcon(pendingCapture), ''));
    const info = el('div', 'l28-cap-info');
    const hp = monHpVal(pendingCapture);
    info.append(
      el('div', 'l28-cap-name', `${pendingCapture.isShiny ? '★ ' : ''}${monName(pendingCapture)} Lv.${pendingCapture.level || 1}`),
      el('div', 'l28-cap-sub', `HP ${hp}/${pendingCapture.maxHp || hp} · 封装占1×1格，禁入安全袋`),
    );
    row.append(box, info);
    const hasFree = Boolean(findSlot(mainGrid, MAIN_W, MAIN_H, 1, 1));
    const btns = el('div', 'l28-cap-btns');
    btns.append(
      mkBtn(team.length < 6 ? '编入队伍' : '队伍已满(6/6)', team.length < 6 ? 'is-ok' : '', packJoinTeam, team.length >= 6),
      mkBtn(hasFree ? '封装进背包' : '背包已满(先腾格)', hasFree ? 'is-primary' : 'is-warn', packEncapsulate, !hasFree),
      mkBtn(confirmReleaseCap ? '确认放生' : '放生', confirmReleaseCap ? 'is-primary' : '', packRelease),
    );
    card.append(row, btns);
    root.append(card);
  }
  function renderNodeCard(root) {
    if (!activeNode) return;
    const st = getNodeState(activeNode);
    const card = el('div', 'l28-card');
    const head = el('div', 'l28-sec-head');
    head.append(el('span', 'l28-sec-title', st.isBall ? '地面物资' : `容器 · ${st.label}`));
    const right = el('div', 'l28-mode-row');
    if (st.unlocked && !st.isBall && st.items.some((x) => isRevealed(st, x))) {
      right.append(mkBtn('全收', 'is-sm is-ok', takeAllFromNode));
    } else if (st.isBall && st.items.length > 0) {
      right.append(mkBtn('全部拾取', 'is-sm is-ok', takeAllFromNode));
    }
    head.append(right);
    card.append(head);

    if (!st.unlocked) {
      const hasK = hasKeyAvailable();
      card.append(
        el('div', 'l28-empty', hasK ? '此容器已上锁，可使用 1 把「钥匙」解锁并搜查。' : '此容器已上锁，需要「钥匙」才能开启。'),
        mkBtn(hasK ? '用钥匙开锁' : '缺少钥匙', hasK ? 'is-primary' : '', unlockActive, !hasK),
      );
      root.append(card);
      return;
    }

    if (!st.isBall && !st.searched) {
      const mRow = el('div', 'l28-mode-row');
      for (const mk of MODE_ORDER) {
        const m = SEARCH_MODES[mk];
        mRow.append(mkBtn(m.label, `is-sm ${searchMode === mk ? 'is-sel' : ''}`, () => { searchMode = mk; render(); }));
      }
      mRow.append(mkBtn(searching ? '暂停/中断' : '继续搜查', `is-sm ${searching ? 'is-warn' : 'is-ok'}`, () => {
        searching = !searching;
        setBanner(searching ? '正在搜查…' : '已暂停搜查，随时可继续或关闭离开', 'is-info');
        render();
      }));
      const modeSpec = SEARCH_MODES[searchMode];
      const effNoise = clamp(st.baseNoise * modeSpec.noise, 0, 1);
      const pw = el('div', 'l28-prog-wrap');
      const pm = el('div', 'l28-prog-meta');
      const pct = Math.round(st.progress * 100);
      const pctEl = el('span', '', `${searching ? '搜查中' : '已暂停'} ${pct}%`);
      pctEl.dataset.l28Pct = '1';
      pm.append(pctEl, el('span', `l28-noise-tag ${modeSpec.cls}`, `动静 ${Math.round(effNoise * 100)}%`));
      const track = el('div', 'l28-prog-track');
      const fill = el('div', `l28-prog-fill ${!searching ? 'is-paused' : (effNoise >= 0.48 ? 'is-noisy' : '')}`.trim());
      fill.dataset.l28Fill = '1';
      fill.style.width = `${pct}%`;
      track.append(fill);
      pw.append(pm, track);
      card.append(mRow, pw);
    }

    const list = el('div', 'l28-loot-list');
    const hiddenCount = st.items.filter((x) => !isRevealed(st, x)).length;
    if (st.searched && st.items.length === 0) {
      list.append(el('div', 'l28-empty', st.isBall ? '精灵球已空。' : '已经搜空，没有剩余物资。'));
    } else {
      for (const entry of st.items) {
        if (!isRevealed(st, entry)) continue;
        const def = defOf(cat, entry.itemId);
        const row = el('div', 'l28-loot-row');
        const info = el('div', 'l28-loot-info');
        const txt = el('div', 'l28-loot-text');
        txt.append(el('div', 'l28-loot-name', `${def.name} ×${entry.qty}`), el('div', 'l28-loot-meta', `${def.w || 1}×${def.h || 1}${def.safePocketForbidden ? ' · 禁安全袋' : ''}`));
        info.append(ico(iconOf(entry.itemId)), txt);
        const acts = el('div', 'l28-loot-acts');
        acts.append(mkBtn('拾取', 'is-sm is-ok', () => takeFromNode(entry.uid, 'main')));
        if (!def.safePocketForbidden && findSlot(safePocket, SAFE_W, SAFE_H, def.w || 1, def.h || 1)) {
          acts.append(mkBtn('安全袋', 'is-sm is-safe', () => takeFromNode(entry.uid, 'safe')));
        }
        if (sel) acts.append(mkBtn('交换', 'is-sm is-warn', () => swapWithLoot(entry.uid)));
        row.append(info, acts);
        list.append(row);
      }
      if (hiddenCount > 0) list.append(el('div', 'l28-loot-row is-hidden', `还有 ${hiddenCount} 格未搜查完毕…`));
    }
    card.append(list);
    root.append(card);
  }
  function renderGrid(zone, gw, gh) {
    const isSafe = zone === 'safe';
    const list = listOf(zone);
    const grid = el('div', isSafe ? 'l28-safe-grid' : 'l28-main-grid');
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const cell = el('button', `l28-cell${isSafe ? ' is-safe-cell' : ''}${!isSafe && cursor.x === x && cursor.y === y ? ' is-cursor' : ''}`);
        cell.type = 'button';
        cell.style.gridColumn = `${x + 1} / span 1`;
        cell.style.gridRow = `${y + 1} / span 1`;
        cell.setAttribute('aria-label', `${isSafe ? '安全袋' : '背包'}格子 ${x + 1},${y + 1}`);
        cell.addEventListener('click', (e) => { e.stopPropagation(); clickGridCell(zone, x, y); });
        grid.append(cell);
      }
    }
    for (const it of list) {
      const s = effSize(it);
      const def = defOf(cat, it.itemId);
      const isSel = sel && sel.zone === zone && sel.uid === it.uid;
      const cls = ['l28-item'];
      if (isSafe) cls.push('is-safe');
      if (def.kind === 'key') cls.push('is-key');
      if (def.isCaptured) cls.push('is-captured');
      if (def.rare) cls.push('is-rare');
      if (isSel) cls.push('is-selected');
      const btn = el('button', cls.join(' '));
      btn.type = 'button';
      btn.style.gridColumn = `${it.x + 1} / span ${s.w}`;
      btn.style.gridRow = `${it.y + 1} / span ${s.h}`;
      const label = it.mon ? monName(it.mon) : def.name;
      btn.setAttribute('aria-label', `${label} 数量 ${it.qty} 尺寸 ${s.w}×${s.h}`);
      btn.append(ico(it.mon ? monIcon(it.mon) : iconOf(it.itemId), s.w > 1 || s.h > 1 ? 'l28-ico l28-ico-lg' : 'l28-ico'));
      btn.append(el('span', 'l28-item-lbl', label));
      if (it.qty > 1) btn.append(el('span', 'l28-item-qty', `×${it.qty}`));
      if (it.rotated) btn.append(el('span', 'l28-item-rot', '↻'));
      if (it.mon?.isShiny) btn.append(el('span', 'l28-item-shiny', '★'));
      if (it.safePocketForbidden || def.safePocketForbidden) btn.append(el('span', 'l28-item-ban', '禁'));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDiscardUid = null;
        sel = isSel ? null : { zone, uid: it.uid };
        if (!isSafe) cursor = { x: it.x, y: it.y };
        render();
      });
      grid.append(btn);
    }
    return grid;
  }

  function renderDetail(container) {
    const picked = findSelected();
    if (!picked) {
      container.append(el('div', 'l28-detail', '点选物品后可移动空格、旋转(R)、移入安全袋、使用或丢弃。'));
      return;
    }
    const { zone, item: it } = picked;
    const def = defOf(cat, it.itemId);
    const s = effSize(it);
    const box = el('div', 'l28-detail');
    const top = el('div', 'l28-detail-top');
    const icoBox = el('div', 'l28-detail-ico');
    icoBox.append(ico(it.mon ? monIcon(it.mon) : iconOf(it.itemId), 'l28-ico l28-ico-lg'));
    const info = el('div', 'l28-detail-info');
    const name = it.mon ? `${it.mon.isShiny ? '★ ' : ''}${monName(it.mon)} Lv.${it.mon.level || 1}` : `${def.name} ×${it.qty}`;
    const meta = it.mon ? `待撤离 · HP ${monHpVal(it.mon)}/${it.mon.maxHp || monHpVal(it.mon)} · 禁安全袋` : `${s.w}×${s.h} · ${def.desc || ''}${def.safePocketForbidden ? ' · 禁安全袋' : ''}`;
    info.append(el('div', 'l28-detail-name', name), el('div', 'l28-detail-desc', meta));
    top.append(icoBox, info);
    const acts = el('div', 'l28-detail-acts');
    if (it.w !== it.h) acts.append(mkBtn('旋转 (R)', 'is-sm', rotateSelected));
    if (zone === 'main') acts.append(mkBtn('入安全袋', 'is-sm is-safe', () => transferSelected('safe'), Boolean(it.safePocketForbidden || def.safePocketForbidden || it.mon)));
    else acts.append(mkBtn('回背包', 'is-sm is-ok', () => transferSelected('main')));
    if (it.mon) acts.append(mkBtn('编入队伍', 'is-sm is-ok', useSelected, team.length >= 6));
    else if (def.heal || def.cure || def.revive) acts.append(mkBtn('使用', 'is-sm is-ok', useSelected));
    else if (def.noRaidUse) acts.append(mkBtn('不可用', 'is-sm', useSelected, true));
    if (activeNode && !it.mon) acts.append(mkBtn('放回', 'is-sm', storeSelectedToNode));
    acts.append(mkBtn(confirmDiscardUid === it.uid ? (it.mon ? '确认放生' : '确认丢弃') : (it.mon ? '放生' : '丢弃'), confirmDiscardUid === it.uid ? 'is-sm is-primary' : 'is-sm is-warn', discardSelected));
    box.append(top, acts);
    container.append(box);
  }
  function renderInventory(root) {
    const layout = el('div', 'l28-inv-layout');
    const mainWrap = el('div', 'l28-main-wrap');
    const mCard = el('div', 'l28-card');
    const mHead = el('div', 'l28-sec-head');
    mHead.append(el('span', 'l28-sec-title', '主背包 5×6'), el('span', 'l28-sec-sub', `已占 ${usedCells(mainGrid)}/${MAIN_W * MAIN_H} 格`));
    mCard.append(mHead, renderGrid('main', MAIN_W, MAIN_H));
    mainWrap.append(mCard);

    const sideWrap = el('div', 'l28-side-wrap');
    const sCard = el('div', 'l28-card is-safe');
    const sHead = el('div', 'l28-sec-head');
    sHead.append(el('span', 'l28-sec-title', '安全口袋'), el('span', 'l28-sec-sub', `${usedCells(safePocket)}/${SAFE_W * SAFE_H} 格`));
    sHead.prepend(ico(icoShield, 'l28-ico l28-ico-sm'));
    sCard.append(sHead, renderGrid('safe', SAFE_W, SAFE_H), el('div', 'l28-sec-sub', '全灭仅保留此处物品；蛋与捕获球禁入'));
    sideWrap.append(sCard);
    renderDetail(sideWrap);

    if (overflow.length > 0) {
      const oCard = el('div', 'l28-card');
      oCard.append(el('div', 'l28-sec-title', '超容暂存（原有超格物资）'));
      const ol = el('div', 'l28-overflow-list');
      for (const o of overflow) {
        const d = defOf(cat, o.itemId);
        ol.append(mkBtn(`${d.name}×${o.qty} 放包/弃`, 'is-sm is-warn', () => {
          const added = tryAddToGrid(mainGrid, MAIN_W, MAIN_H, cat, o.itemId, o.qty, seqRef);
          if (added > 0) { o.qty -= added; if (o.qty <= 0) overflow.splice(overflow.indexOf(o), 1); writeBag(o.itemId); render(); }
          else discardOverflow(o.uid);
        }));
      }
      oCard.append(ol);
      sideWrap.append(oCard);
    }
    layout.append(mainWrap, sideWrap);
    root.append(layout);
  }

  function render() {
    if (!activePanel) return;
    if (!rootEl) {
      rootEl = el('div', 'l28-root');
      activePanel.innerHTML = '';
      activePanel.append(rootEl);
    }
    const prevScroll = rootEl.scrollTop || 0;
    rootEl.innerHTML = '';
    renderHeader(rootEl);
    if (banner) rootEl.append(el('div', `l28-banner ${banner.cls || ''}`.trim(), banner.text));
    if (activeView === 'pack') renderCaptureCard(rootEl);
    else if (activeView === 'node') renderNodeCard(rootEl);
    renderInventory(rootEl);
    rootEl.scrollTop = prevScroll;
  }
  function onKeyDown(e) {
    if (!activePanel || !activeView) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); e.stopPropagation(); rotateSelected(); return; }
    if (k === 'q' || k === 'Q') {
      if (activeView === 'node' && activeNode) {
        const st = getNodeState(activeNode);
        if (!st.isBall && !st.searched && st.unlocked) {
          e.preventDefault(); e.stopPropagation();
          searchMode = MODE_ORDER[(MODE_ORDER.indexOf(searchMode) + 1) % MODE_ORDER.length];
          render();
        }
      }
      return;
    }
    if (k === 'f' || k === 'F') {
      if (activeView === 'node' && activeNode) { e.preventDefault(); e.stopPropagation(); takeAllFromNode(); }
      return;
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault(); e.stopPropagation();
      if (k === 'ArrowLeft') cursor.x = clamp(cursor.x - 1, 0, MAIN_W - 1);
      if (k === 'ArrowRight') cursor.x = clamp(cursor.x + 1, 0, MAIN_W - 1);
      if (k === 'ArrowUp') cursor.y = clamp(cursor.y - 1, 0, MAIN_H - 1);
      if (k === 'ArrowDown') cursor.y = clamp(cursor.y + 1, 0, MAIN_H - 1);
      render();
      return;
    }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault(); e.stopPropagation();
      const hit = mainGrid.find((it) => { const s = effSize(it); return cursor.x >= it.x && cursor.x < it.x + s.w && cursor.y >= it.y && cursor.y < it.y + s.h; });
      if (hit) { sel = sel && sel.zone === 'main' && sel.uid === hit.uid ? null : { zone: 'main', uid: hit.uid }; render(); }
      else if (sel) clickGridCell('main', cursor.x, cursor.y);
      return;
    }
    if ((k === 'Delete' || k === 'x' || k === 'X') && sel) {
      e.preventDefault(); e.stopPropagation(); discardSelected();
    }
  }

  function bindKeys() {
    if (!keyBound && typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('keydown', onKeyDown);
      keyBound = true;
    }
  }
  function unbindKeys() {
    if (keyBound && typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener('keydown', onKeyDown);
      keyBound = false;
    }
  }
  function close() {
    if (searching && activeNode) {
      const st = getNodeState(activeNode);
      if (!st.searched && !st.isBall) notify(`已中断搜查「${st.label}」(${Math.round(st.progress * 100)}%)`);
    }
    searching = false;
    noiseAccum = 0;
    activeNode = null;
    activeView = null;
    confirmDiscardUid = null;
    confirmReleaseCap = false;
    banner = null;
    unbindKeys();
    if (activePanel) { activePanel.innerHTML = ''; }
    activePanel = null;
    rootEl = null;
  }

  function open(node, panel) {
    syncFromBag();
    confirmDiscardUid = null;
    confirmReleaseCap = false;
    if (pendingCapture) {
      activeNode = null;
      activeView = 'pack';
      activePanel = panel || activePanel;
      rootEl = null;
      setBanner('请先处置当前捕获的宝可梦', 'is-info');
      bindKeys();
      render();
      return;
    }
    activeNode = node || null;
    activeView = node ? 'node' : 'bag';
    activePanel = panel || null;
    rootEl = null;
    searching = false;
    noiseAccum = 0;
    banner = null;
    if (node) {
      const st = getNodeState(node);
      if (!st.isBall && st.unlocked && !st.searched) {
        searching = true;
        setBanner(st.progress > 0 ? `继续搜查「${st.label}」…` : `正在搜查「${st.label}」…`, 'is-info');
      }
    }
    bindKeys();
    render();
  }

  function tick(dt) {
    if (!activePanel || activeView !== 'node' || !activeNode || !searching) return;
    if (!Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 0.5);
    const st = getNodeState(activeNode);
    if (st.isBall || st.searched || !st.unlocked) { searching = false; return; }
    const modeSpec = SEARCH_MODES[searchMode] || SEARCH_MODES.normal;
    const prevRevealed = st.items.filter((x) => isRevealed(st, x)).length;
    st.progress = clamp(st.progress + (step * modeSpec.speed) / st.duration, 0, 1);
    const effNoise = clamp(st.baseNoise * modeSpec.noise, 0.02, 1);
    noiseAccum += step;
    if (noiseAccum >= 0.45) { noiseAccum = 0; emitNoise(effNoise); }
    const nowRevealed = st.items.filter((x) => isRevealed(st, x)).length;
    if (st.progress >= 1) {
      st.searched = true;
      searching = false;
      emitNoise(clamp(effNoise * 0.7, 0.05, 0.9));
      awardNodeScore(st);
      setBanner(st.items.length > 0 ? `搜查完成，发现 ${st.items.length} 组物资` : '搜查完成，里面是空的', st.items.length > 0 ? 'is-ok' : 'is-info');
      render();
    } else if (nowRevealed > prevRevealed) {
      render();
    } else if (rootEl && rootEl.querySelector) {
      const pct = Math.round(st.progress * 100);
      const pctEl = rootEl.querySelector('[data-l28-pct]');
      const fillEl = rootEl.querySelector('[data-l28-fill]');
      if (pctEl) pctEl.textContent = `${searching ? '搜查中' : '已暂停'} ${pct}%`;
      if (fillEl) fillEl.style.width = `${pct}%`;
    }
  }
  function has(node) {
    if (!node) return false;
    const st = getNodeState(node);
    return !st.searched || st.items.length > 0;
  }

  function busy() {
    return Boolean(activePanel && activeView);
  }

  function pack(mon, panel) {
    if (!mon) return;
    syncFromBag();
    confirmDiscardUid = null;
    confirmReleaseCap = false;
    pendingCapture = mon;
    if (!panel) {
      if (team.length < 6) { packJoinTeam(); return; }
      packEncapsulate();
      return;
    }
    activeNode = null;
    activeView = 'pack';
    activePanel = panel;
    rootEl = null;
    searching = false;
    const hasFree = Boolean(findSlot(mainGrid, MAIN_W, MAIN_H, 1, 1));
    if (team.length >= 6 && !hasFree) setBanner('队伍与背包均已满！请整理/丢弃腾出 1×1 空位后封装，或放生', 'is-err');
    else if (team.length >= 6) setBanner('队伍已满 (6/6)，可封装进背包（禁入安全口袋）或放生', 'is-info');
    else setBanner('捕获成功！选择临时编入队伍、封装进背包，或放生', 'is-ok');
    bindKeys();
    render();
  }

  function recover() {
    syncFromBag();
    const out = {};
    for (const it of safePocket) {
      const def = defOf(cat, it.itemId);
      if (it.safePocketForbidden || def.safePocketForbidden || it.mon || it.itemId === 'captured_ball') continue;
      if (it.qty > 0) out[it.itemId] = (out[it.itemId] || 0) + it.qty;
    }
    return out;
  }

  syncFromBag();
  return { open, tick, close, has, busy, pack, recover, captured };
}
