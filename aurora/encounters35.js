// PE-033 / PE-034 / PE-035 / R29L / R33L:
// Standalone overworld town gyms, blocker & key-card gate mechanisms, seeded strong roaming NPCs,
// underworld guard integration, and multiplayer idempotent sync via online29.
// Uses strictly unmodified repository assets; zero generated art or screenshot crops.
import { getTier, teamAverage } from './tiers33.js';

const STYLE_ID = 'pe-e35-style';
const INTERACT_RADIUS = 62;
const KEY_PICKUP_RADIUS = 56;
const GUARD_TRIGGER_RADIUS = 34;
const THREAT_WARN_RADIUS = 230;
const THREAT_WARN_COOLDOWN = 30;
const PATROL_ESCAPE_COOLDOWN = 25;
const FIGHT_LOCK_TTL_MS = 180_000;
const MAX_ENTITY_DIST_FROM_DROP = 280;
const MAX_ENTITY_DIST_FROM_DOOR = 220;
const MAX_ENTITY_DIST_FROM_EXIT = 300;
const MIN_STRONG_SPACING = 220;
const TILE_PX = 32;

// Explicit literal URLs so Vite bundles assets cleanly while raw Node.js runs natively.
const ASSET_URLS = Object.freeze({
  npcRed: new URL('../public/assets/sprites/merchant_akai.png', import.meta.url).href,
  npcPurple: new URL('../public/assets/sprites/merchant_lin.png', import.meta.url).href,
  npcGreen: new URL('../public/assets/sprites/merchant_mei.png', import.meta.url).href,
  npcAmber: new URL('../public/assets/sprites/merchant_tieshan.png', import.meta.url).href,
  trainer: new URL('../public/assets/sprites/trainer.png', import.meta.url).href,
  overworld: new URL('./frlg/overworld.png', import.meta.url).href,
  keyStorage: new URL('./latest/items/storage-key.png', import.meta.url).href,
  keyPass: new URL('./latest/items/rainbow-pass.png', import.meta.url).href,
  keyRelic: new URL('./latest/items/relic-band.png', import.meta.url).href,
  icoKey: new URL('./latest/ui-icons/ui/key.png', import.meta.url).href,
  icoKeySilver: new URL('./latest/ui-icons/ui/key-silver.png', import.meta.url).href,
  icoShield: new URL('./latest/ui-icons/ui/shield.png', import.meta.url).href,
  icoSword: new URL('./latest/ui-icons/ui/sword.png', import.meta.url).href,
  icoStar: new URL('./latest/ui-icons/ui/star.png', import.meta.url).href,
  icoChest: new URL('./latest/ui-icons/ui/chest.png', import.meta.url).href,
  typeWater: new URL('./latest/ui-icons/types/water.svg', import.meta.url).href,
  typeGrass: new URL('./latest/ui-icons/types/grass.svg', import.meta.url).href,
  typeRock: new URL('./latest/ui-icons/types/rock.svg', import.meta.url).href,
  typeElectric: new URL('./latest/ui-icons/types/electric.svg', import.meta.url).href,
});

const GYM_SIGN_T = Object.freeze([48, 464, 16, 16]);
const GYM_SIGN_B = Object.freeze([48, 480, 16, 16]);

// Fallback canonical drops from world28.js if surface.drops is absent.
const CANONICAL_DROPS = Object.freeze([
  Object.freeze({ id: 'drop_breeze', x: 1648, y: 1488 }),
  Object.freeze({ id: 'drop_berry', x: 1680, y: 4880 }),
  Object.freeze({ id: 'drop_gravel', x: 7824, y: 4624 }),
]);

// 4 town theme gyms (verified walkable & clear of doors/drops/exits in world28.js).
const GYM_SPECS = Object.freeze([
  Object.freeze({
    id: 'gym_qingxi',
    town: '清溪渡口',
    name: '清溪水之馆',
    leader: '澜汐',
    theme: 'water',
    themeLabel: '水属性',
    badgeId: 'badge_qingxi_water',
    badgeName: '清溪水徽章',
    color: '#2e86de',
    bgSoft: '#e4f1ff',
    sprite: 'npcPurple',
    typeIcon: 'typeWater',
    x: 5232,
    y: 1520,
    speciesId: 38, // 拉普拉斯
    speciesName: '拉普拉斯',
    baseLevel: 18,
    line: '潮声与暗流会考验每一只伙伴的韧性。准备好了，就来赢取清溪水徽章！',
  }),
  Object.freeze({
    id: 'gym_terrace',
    town: '梯田集市',
    name: '梯田翠林馆',
    leader: '穗禾',
    theme: 'grass',
    themeLabel: '草属性',
    badgeId: 'badge_terrace_grass',
    badgeName: '梯田翠徽章',
    color: '#2f9e44',
    bgSoft: '#e6f6e9',
    sprite: 'npcGreen',
    typeIcon: 'typeGrass',
    x: 2288,
    y: 4752,
    speciesId: 4, // 妙蛙花
    speciesName: '妙蛙花',
    baseLevel: 21,
    line: '果林扎根于风雨之上。想带走梯田翠徽章，就全力以赴吧！',
  }),
  Object.freeze({
    id: 'gym_mine',
    town: '阶地矿镇',
    name: '阶地岩岳馆',
    leader: '铁岩',
    theme: 'rock',
    themeLabel: '岩石/格斗',
    badgeId: 'badge_mine_rock',
    badgeName: '阶地岩徽章',
    color: '#b0722c',
    bgSoft: '#f8eedf',
    sprite: 'npcAmber',
    typeIcon: 'typeRock',
    x: 8368,
    y: 4656,
    speciesId: 30, // 隆隆岩
    speciesName: '隆隆岩',
    baseLevel: 24,
    line: '矿脉不会向犹豫者敞开！正面击碎防线，带走阶地岩徽章！',
  }),
  Object.freeze({
    id: 'gym_port',
    town: '晴空港',
    name: '晴空雷帆馆',
    leader: '航风',
    theme: 'electric',
    themeLabel: '电/飞行',
    badgeId: 'badge_port_sky',
    badgeName: '晴空雷徽章',
    color: '#d99000',
    bgSoft: '#fff6db',
    sprite: 'npcRed',
    typeIcon: 'typeElectric',
    x: 2576,
    y: 7760,
    speciesId: 13, // 雷丘
    speciesName: '雷丘',
    baseLevel: 26,
    line: '海风骤起之时，唯有雷电指引航道！接受挑战，赢取晴空雷徽章！',
  }),
]);

// Mechanism 1: Door-blocking guards (主动挑战 -> 胜利后直接进门，无需门卡，完全锁战).
const BLOCKER_SPECS = Object.freeze([
  Object.freeze({
    id: 'blk_town_lab',
    doorId: 'd_town_lab',
    doorName: '清溪研究所',
    name: '林岚',
    title: '研究站守卫',
    sprite: 'npcPurple',
    speciesId: 26, // 胡地
    speciesName: '胡地',
    baseLevel: 16,
    line: '研究所内封存高价值档案，击败我后大门直接放行，无需门卡！',
  }),
  Object.freeze({
    id: 'blk_ruin_lab',
    doorId: 'd_ruin_lab_1',
    doorName: '遗迹考古站',
    name: '石铭',
    title: '遗迹守门官',
    sprite: 'npcAmber',
    speciesId: 28, // 怪力
    speciesName: '怪力',
    baseLevel: 24,
    line: '考古站严禁擅闯。想取走古物，就先正面击败我！',
  }),
  Object.freeze({
    id: 'blk_gravel_police',
    doorId: 'd_gravel_police_1',
    doorName: '东路检查站',
    name: '铁衡',
    title: '矿区治安队长',
    sprite: 'npcRed',
    speciesId: 21, // 风速狗
    speciesName: '风速狗',
    baseLevel: 22,
    line: '东路检查站已封锁。胜者免卡通行，退缩者寸步难行！',
  }),
  Object.freeze({
    id: 'blk_port_lab',
    doorId: 'd_port_lab_1',
    doorName: '潮汐观测所',
    name: '海岳',
    title: '港务首席护卫',
    sprite: 'npcGreen',
    speciesId: 37, // 暴鲤龙
    speciesName: '暴鲤龙',
    baseLevel: 25,
    line: '潮汐核心舱由我把守，击败我即刻放行！',
  }),
]);

// Mechanism 2: Keyed doors (必须击败别处指定持卡NPC -> 拾取其掉落专属门卡/钥匙 -> 回门交互解锁不二战，不能自带).
const KEY_GATE_SPECS = Object.freeze([
  Object.freeze({
    doorId: 'd_town_police',
    doorName: '清溪警局',
    keyId: 'e35_card_qingxi_vault',
    keyName: '清溪档案门卡',
    keyIcon: 'keyPass',
    holderId: 'kh_qingxi',
    holderName: '陈彻',
    holderTitle: '叛逃档案员',
    holderZone: '清溪渡口',
    holderHint: '清溪渡口东街石工坊南侧空地',
    holderSprite: 'trainer',
    x: 6096,
    y: 1552,
    speciesId: 32, // 鬼斯通
    speciesName: '鬼斯通',
    baseLevel: 17,
    purpose: '开启【清溪警局】证物室大门（开门不二战，仅限本局掉落拾取）',
  }),
  Object.freeze({
    doorId: 'd_moss_lab_1',
    doorName: '湿地采样站',
    keyId: 'e35_key_moss_lab',
    keyName: '湿地采样室钥匙',
    keyIcon: 'keyStorage',
    holderId: 'kh_moss',
    holderName: '影泽',
    holderTitle: '黑市采样头目',
    holderZone: '青苔湿地',
    holderHint: '青苔湿地中东段枯林空地',
    holderSprite: 'npcPurple',
    x: 5424,
    y: 4912,
    speciesId: 33, // 耿鬼
    speciesName: '耿鬼',
    baseLevel: 21,
    purpose: '开启【湿地采样站】隔离门（开门不二战，仅限本局掉落拾取）',
  }),
  Object.freeze({
    doorId: 'd_gravel_lab_1',
    doorName: '地矿化验所',
    keyId: 'e35_card_mine_core',
    keyName: '岩芯化验室门卡',
    keyIcon: 'keyPass',
    holderId: 'kh_mine',
    holderName: '赤岩',
    holderTitle: '偷采队长',
    holderZone: '砾石小径',
    holderHint: '砾石小径南坡岔道口',
    holderSprite: 'npcAmber',
    x: 7824,
    y: 5616,
    speciesId: 19, // 火爆猴
    speciesName: '火爆猴',
    baseLevel: 22,
    purpose: '开启【地矿化验所】密门（开门不二战，仅限本局掉落拾取）',
  }),
  Object.freeze({
    doorId: 'd_port_police_1',
    doorName: '港务稽查署',
    keyId: 'e35_key_port_seal',
    keyName: '港务稽查金钥',
    keyIcon: 'keyRelic',
    holderId: 'kh_port',
    holderName: '黑帆',
    holderTitle: '走私船长',
    holderZone: '晴空岬角',
    holderHint: '晴空港东南码头外侧',
    holderSprite: 'npcRed',
    x: 3312,
    y: 8208,
    speciesId: 23, // 蚊香泳士
    speciesName: '蚊香泳士',
    baseLevel: 25,
    purpose: '开启【港务稽查署】封锁门（开门不二战，仅限本局掉落拾取）',
  }),
]);

// Verified candidate anchors for seeded strong roaming NPCs (PE-034).
const STRONG_ANCHORS = Object.freeze([
  Object.freeze({ x: 3216, y: 1520, zone: '微风草坪', dir: 'h', range: 64 }),
  Object.freeze({ x: 6704, y: 2128, zone: '清溪渡口', dir: 'v', range: 56 }),
  Object.freeze({ x: 8912, y: 1808, zone: '风铃高地', dir: 'h', range: 64 }),
  Object.freeze({ x: 2928, y: 3920, zone: '浆果坡地', dir: 'v', range: 56 }),
  Object.freeze({ x: 4912, y: 4432, zone: '青苔湿地', dir: 'h', range: 64 }),
  Object.freeze({ x: 6128, y: 4208, zone: '青苔湿地', dir: 'v', range: 56 }),
  Object.freeze({ x: 9008, y: 3824, zone: '砾石小径', dir: 'v', range: 56 }),
  Object.freeze({ x: 7920, y: 6320, zone: '砾石小径', dir: 'h', range: 64 }),
  Object.freeze({ x: 8624, y: 7408, zone: '青苔小遗迹', dir: 'v', range: 56 }),
  Object.freeze({ x: 5168, y: 7856, zone: '晴空岬角', dir: 'h', range: 64 }),
  Object.freeze({ x: 4432, y: 8304, zone: '晴空岬角', dir: 'h', range: 56 }),
  Object.freeze({ x: 6704, y: 7632, zone: '青苔小遗迹', dir: 'v', range: 56 }),
]);

const STRONG_ARCHETYPES = Object.freeze([
  Object.freeze({ kind: 'roamer', label: '巡回训练家', name: '苍岚', sprite: 'npcRed', speciesId: 44, speciesName: '快龙', bonusLv: 5, threat: '极危', reward: '高额积分与战利' }),
  Object.freeze({ kind: 'treasure', label: '寻宝队', name: '金珀', sprite: 'npcAmber', speciesId: 21, speciesName: '风速狗', bonusLv: 3, threat: '高危', reward: '高阶补给情报' }),
  Object.freeze({ kind: 'hunter', label: '洞穴猎手', name: '墨锋', sprite: 'npcPurple', speciesId: 33, speciesName: '耿鬼', bonusLv: 4, threat: '高危', reward: '稀有挑战积分' }),
  Object.freeze({ kind: 'roamer', label: '巡回训练家', name: '凌羽', sprite: 'npcGreen', speciesId: 34, speciesName: '飞天螳螂', bonusLv: 3, threat: '中危', reward: '挑战积分与声望' }),
  Object.freeze({ kind: 'treasure', label: '寻宝队', name: '沙砾', sprite: 'npcAmber', speciesId: 30, speciesName: '隆隆岩', bonusLv: 4, threat: '高危', reward: '矿产线索奖励' }),
  Object.freeze({ kind: 'hunter', label: '洞穴猎手', name: '霜魄', sprite: 'trainer', speciesId: 37, speciesName: '暴鲤龙', bonusLv: 5, threat: '极危', reward: '精英挑战积分' }),
]);

const UNDERWORLD_ROLE_META = Object.freeze({
  mine_patrol: { label: '矿道巡逻员', sprite: 'npcAmber', speciesId: 27, speciesName: '豪力', patrol: true },
  mine_sentry: { label: '矿井哨兵', sprite: 'npcAmber', speciesId: 30, speciesName: '隆隆岩', patrol: false },
  river_patrol: { label: '暗河巡逻员', sprite: 'npcGreen', speciesId: 18, speciesName: '哥达鸭', patrol: true },
  river_guard: { label: '暗河守卫', sprite: 'npcPurple', speciesId: 23, speciesName: '蚊香泳士', patrol: false },
  lab_patrol: { label: '采样巡逻员', sprite: 'npcPurple', speciesId: 32, speciesName: '鬼斯通', patrol: true },
  hub_sentinel: { label: '中枢哨卫', sprite: 'npcRed', speciesId: 21, speciesName: '风速狗', patrol: false },
  shaft_sentry: { label: '竖井哨卫', sprite: 'npcAmber', speciesId: 28, speciesName: '怪力', patrol: false },
  ruin_warden: { label: '遗迹典狱长', sprite: 'npcPurple', speciesId: 33, speciesName: '耿鬼', patrol: false },
  vault_guard: { label: '密库守卫', sprite: 'npcRed', speciesId: 26, speciesName: '胡地', patrol: false },
  vault_boss: { label: '密库首领', sprite: 'npcRed', speciesId: 37, speciesName: '暴鲤龙', patrol: false },
  exit_guard: { label: '升降梯守卫', sprite: 'npcAmber', speciesId: 38, speciesName: '拉普拉斯', patrol: false },
});

const E35_CSS = `
.e35-backdrop{position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,28,48,.52);backdrop-filter:blur(2px);font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;color:#1d3152;touch-action:manipulation}
.e35-backdrop[hidden]{display:none!important}
.e35-card{width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 28px);overflow-y:auto;background:#fdfaf2;border:2.5px solid #1d3152;border-radius:14px;box-shadow:inset 0 1px 0 #fff,inset 0 -3px 0 #e5dcc5,0 10px 28px rgba(10,20,38,.42);padding:12px 14px 13px}
.e35-head{display:flex;align-items:center;gap:10px;padding-bottom:8px;border-bottom:1.5px solid #ded5bd}
.e35-ico-wrap{flex:0 0 38px;width:38px;height:38px;border-radius:10px;border:1.5px solid #1d3152;background:#f1ebd9;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 #fff}
.e35-ico{width:24px;height:24px;object-fit:contain;image-rendering:pixelated}
.e35-titles{flex:1;min-width:0}
.e35-kicker{font-size:10px;font-weight:800;letter-spacing:.4px;color:#5b6980;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.e35-title{font-size:15px;font-weight:900;color:#1d3152;line-height:1.25;margin-top:1px}
.e35-badge-pill{display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:800;border:1px solid rgba(29,49,82,.35);background:#e6f0fb;color:#1d3152}
.e35-badge-pill.is-lock{background:#ffe0dc;border-color:#9b241d;color:#7a1813}
.e35-badge-pill.is-smoke{background:#fff3c4;border-color:#9e6b00;color:#6c4700}
.e35-badge-pill.is-ok{background:#daf5df;border-color:#237a36;color:#165423}
.e35-body{margin-top:9px;font-size:12.5px;line-height:1.48;color:#273b5e}
.e35-meta{margin-top:8px;padding:7px 9px;background:#f3ede0;border:1.5px solid #d7ceb6;border-radius:9px;font-size:11.5px;line-height:1.45;display:flex;flex-direction:column;gap:3px}
.e35-warn{margin-top:8px;padding:6px 9px;border-radius:8px;border:1.5px solid #b83a32;background:#fff0ee;color:#7c1a15;font-size:11px;font-weight:800;line-height:1.38}
.e35-warn.is-smoke{border-color:#b57e00;background:#fff8db;color:#6b4600}
.e35-warn.is-info{border-color:#3b6998;background:#edf5ff;color:#1f4873}
.e35-actions{margin-top:11px;display:flex;gap:8px;justify-content:flex-end}
.e35-btn{flex:1;min-height:38px;padding:6px 12px;border-radius:10px;border:2px solid #1d3152;background:#fdfaf2;color:#1d3152;font-size:12.5px;font-weight:900;cursor:pointer;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #e5dcc5,0 2px 0 rgba(29,49,82,.25)}
.e35-btn:active{transform:translateY(1px);box-shadow:inset 0 1px 0 #fff,0 1px 0 #1d3152}
.e35-btn.is-primary{background:linear-gradient(180deg,#f46353 0%,#de3a31 100%);border-color:#7d1c17;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -2px 0 #a3221d,0 2px 0 #6b1511}
.e35-btn.is-gold{background:linear-gradient(180deg,#ffe58a 0%,#f5c542 100%);border-color:#8a5600;color:#4a2b00;box-shadow:inset 0 1px 0 #fff8d6,inset 0 -2px 0 #c98f12,0 2px 0 #6b4300}
.e35-btn:disabled{opacity:.55;cursor:not-allowed}
@media (orientation:landscape) and (max-height:460px){
  .e35-card{width:min(430px,calc(100vw - 32px));padding:9px 12px 10px}
  .e35-btn{min-height:34px}
}
`;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot((ax || 0) - (bx || 0), (ay || 0) - (by || 0));
}

function hash32(input) {
  const s = String(input ?? '0');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = hash32(seed) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compassDir(dx, dy) {
  const labels = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'];
  const oct = Math.round((Math.atan2(dy, dx) * 4) / Math.PI);
  return labels[((oct % 8) + 8) % 8];
}

function scaleLevel(baseLevel, rank, maxLv = 100) {
  const r = rank === 3 ? 3 : rank === 2 ? 2 : 1;
  const base = Number.isFinite(Number(baseLevel)) ? Number(baseLevel) : 10;
  const scaled = r === 1 ? base : r === 2 ? base + 30 : base + 60;
  return clamp(Math.round(scaled), 3, Math.max(5, Math.min(100, maxLv)));
}

function levelThreatTag(enemyLv, avgLv) {
  const diff = enemyLv - (avgLv || 0);
  if (avgLv <= 0) return enemyLv >= 65 ? '极危' : enemyLv >= 30 ? '高危' : '中危';
  if (diff >= 10) return '极危';
  if (diff >= 4) return '高危';
  if (diff >= -2) return '均势';
  return '可战';
}

function ensureStyle() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = E35_CSS;
  document.head.appendChild(st);
}

const imgCache = new Map();
function getAssetImg(key) {
  if (typeof Image === 'undefined') return null;
  const url = ASSET_URLS[key];
  if (!url) return null;
  let im = imgCache.get(url);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = url;
    imgCache.set(url, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

function layerKeyOf(layer, surface) {
  if (!layer || layer === surface) return 'surface';
  if (typeof layer.scopeKey === 'string' && layer.scopeKey) return layer.scopeKey;
  if (typeof layer.id === 'string' && layer.id) return layer.id;
  if (Array.isArray(layer.guards) || Array.isArray(layer.returns) || Array.isArray(layer.containers)) {
    return Array.isArray(layer.guards) ? 'cave:underworld' : 'interior';
  }
  if (Array.isArray(layer.doors)) return 'surface';
  return 'interior';
}

function findSafeWalkPos(surface, x0, y0, team, extraOffsets = null) {
  if (!surface || typeof surface.canWalk !== 'function') return { x: x0, y: y0 };
  const offsets = extraOffsets || [
    [0, 0], [0, 20], [0, 32], [-24, 0], [24, 0], [0, -24],
    [-32, 32], [32, 32], [-32, -32], [32, -32],
  ];
  for (const [dx, dy] of offsets) {
    const tx = clamp(x0 + dx, 16, (surface.w || 10240) - 16);
    const ty = clamp(y0 + dy, 16, (surface.h || 10240) - 16);
    if (surface.canWalk(tx, ty, team)) return { x: tx, y: ty };
  }
  return { x: x0, y: y0 };
}

function buildEnemyMon(makeMon, spec, extra) {
  const id = Number.isInteger(spec.speciesId) ? spec.speciesId : 21;
  const lv = clamp(Math.round(extra.level || spec.baseLevel || 15), 1, 100);
  let base = null;
  if (typeof makeMon === 'function') {
    try {
      base = makeMon(id, lv);
    } catch {
      base = null;
    }
  }
  const fallbackHp = 32 + lv * 5;
  const maxHp = Math.max(1, Math.round(Number(base?.maxHp) || fallbackHp));
  const locked = Boolean(extra.lockBattle);
  return {
    ...(base || {}),
    id: base?.id ?? id,
    speciesId: id,
    name: extra.displayName || `${extra.title || ''}${spec.speciesName || base?.name || ''}`.trim() || `强敌${id}`,
    level: lv,
    maxHp,
    hp: maxHp,
    alive: true,
    role: locked ? (extra.role || 'trainer') : (extra.role || 'elite'),
    roleLabel: extra.roleLabel || '',
    encounterKind: extra.encounterKind,
    encounterId: extra.encounterId,
    trainer: true,
    isTrainer: true,
    noFlee: true,
    cantFlee: true,
    canFlee: false,
    noSmoke: locked,
    noEject: locked,
    noSurrender: true,
    lockBattle: locked,
    escapeAllowed: false,
    escapeMode: locked ? 'locked' : 'smoke_only',
  };
}

function drawPillLabel(ctx, text, x, y, bg = 'rgba(253,250,242,0.94)', border = '#1d3152', fg = '#1d3152') {
  ctx.save();
  ctx.font = 'bold 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width + 10;
  const th = 16;
  const rx = Math.round(x - tw / 2);
  const ry = Math.round(y - th / 2);
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.fillRect(rx, ry, tw, th);
  ctx.strokeRect(rx, ry, tw, th);
  ctx.fillStyle = fg;
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawNpcSprite(ctx, spriteKey, x, y, dir = 'down', time = 0, moving = false) {
  const im = getAssetImg(spriteKey);
  ctx.save();
  ctx.fillStyle = 'rgba(15,28,48,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (im) {
    // merchant_*.png (64x128) & trainer.png top block (16x32 frames, rows: down/right/up/left).
    const row = dir === 'right' ? 1 : dir === 'up' ? 2 : dir === 'left' ? 3 : 0;
    const col = moving ? Math.floor(time * 6) % 4 : (Math.floor(time * 1.6) % 2 === 0 ? 0 : 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, col * 16, row * 32, 16, 32, Math.round(x - 14), Math.round(y - 44), 28, 48);
    ctx.restore();
    return;
  }
  // Minimal headless/fallback placeholder before image finishes decoding.
  ctx.fillStyle = '#de3a31';
  ctx.strokeStyle = '#1d3152';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawIconAt(ctx, assetKey, x, y, size = 18) {
  const im = getAssetImg(assetKey);
  if (!im) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(im, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  ctx.restore();
  return true;
}

function drawGymNode(ctx, gym, time) {
  const { x, y, color, bgSoft, cleared } = gym;
  const pulse = 0.55 + Math.sin(time * 2.8 + x * 0.01) * 0.2;
  ctx.save();
  // Theme arena dais ring
  ctx.fillStyle = cleared ? 'rgba(66,184,85,0.16)' : bgSoft;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 34, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = cleared ? '#2f9e44' : color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 34, 19, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Official FRLG gym signpost beside the dais
  const ow = getAssetImg('overworld');
  if (ow) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ow, GYM_SIGN_T[0], GYM_SIGN_T[1], 16, 16, Math.round(x - 44), Math.round(y - 36), 24, 24);
    ctx.drawImage(ow, GYM_SIGN_B[0], GYM_SIGN_B[1], 16, 16, Math.round(x - 44), Math.round(y - 12), 24, 24);
  }
  ctx.restore();

  drawNpcSprite(ctx, gym.sprite, x, y, 'down', time, false);

  // Type badge floating above leader
  const bob = Math.sin(time * 3.4 + y * 0.01) * 2;
  drawIconAt(ctx, cleared ? 'icoStar' : gym.typeIcon, x, y - 56 + bob, cleared ? 18 : 20);
  if (!cleared) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - 56 + bob, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const tag = cleared ? `✓ ${gym.badgeName}` : `道馆·${gym.leader} Lv.${gym.level}`;
  drawPillLabel(
    ctx,
    tag,
    x,
    y - 76 + bob * 0.5,
    cleared ? 'rgba(218,245,223,0.95)' : 'rgba(253,250,242,0.95)',
    cleared ? '#237a36' : color,
    cleared ? '#165423' : '#1d3152',
  );
}

function drawKeyPickup(ctx, drop, time) {
  const bob = Math.sin(time * 4.5 + drop.x * 0.02) * 3;
  const pulse = 0.45 + Math.sin(time * 5) * 0.3;
  ctx.save();
  ctx.fillStyle = 'rgba(255,224,82,0.28)';
  ctx.strokeStyle = `rgba(217,144,0,${pulse.toFixed(2)})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(drop.x, drop.y + 2, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (!drawIconAt(ctx, drop.icon || 'icoKey', drop.x, drop.y - 12 + bob, 22)) {
    ctx.save();
    ctx.fillStyle = '#f5c542';
    ctx.strokeStyle = '#6b4300';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y - 10 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  drawPillLabel(ctx, `拾取·${drop.keyName}`, drop.x, drop.y - 34 + bob * 0.4, '#fff8db', '#9e6b00', '#5a3a00');
}

function createModalHost() {
  if (typeof document === 'undefined' || !document.body) return null;
  ensureStyle();
  const backdrop = document.createElement('div');
  backdrop.className = 'e35-backdrop';
  backdrop.hidden = true;

  const card = document.createElement('div');
  card.className = 'e35-card';
  const head = document.createElement('div');
  head.className = 'e35-head';
  const icoWrap = document.createElement('div');
  icoWrap.className = 'e35-ico-wrap';
  const icoImg = document.createElement('img');
  icoImg.className = 'e35-ico';
  icoImg.alt = '';
  icoWrap.appendChild(icoImg);

  const titles = document.createElement('div');
  titles.className = 'e35-titles';
  const kicker = document.createElement('div');
  kicker.className = 'e35-kicker';
  const titleEl = document.createElement('div');
  titleEl.className = 'e35-title';
  titles.append(kicker, titleEl);
  head.append(icoWrap, titles);

  const body = document.createElement('div');
  body.className = 'e35-body';
  const meta = document.createElement('div');
  meta.className = 'e35-meta';
  const warn = document.createElement('div');
  warn.className = 'e35-warn';
  const actions = document.createElement('div');
  actions.className = 'e35-actions';

  card.append(head, body, meta, warn, actions);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  const onBackdropClick = (e) => {
    if (e.target === backdrop) currentCancel?.();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && !backdrop.hidden) {
      e.stopPropagation();
      currentCancel?.();
    }
  };
  let currentCancel = null;
  backdrop.addEventListener('click', onBackdropClick);
  window.addEventListener('keydown', onKey, true);

  return {
    show(cfg) {
      currentCancel = cfg.onCancel || (() => this.hide());
      icoImg.src = ASSET_URLS[cfg.icon || 'icoShield'] || ASSET_URLS.icoShield;
      kicker.textContent = '';
      if (cfg.kicker) {
        const span = document.createElement('span');
        span.textContent = cfg.kicker;
        kicker.appendChild(span);
      }
      if (cfg.pill) {
        const pill = document.createElement('span');
        pill.className = `e35-badge-pill ${cfg.pillCls || ''}`.trim();
        pill.textContent = cfg.pill;
        kicker.appendChild(pill);
      }
      titleEl.textContent = cfg.title || '';
      body.textContent = cfg.body || '';

      meta.textContent = '';
      const lines = Array.isArray(cfg.meta) ? cfg.meta.filter(Boolean) : [];
      meta.hidden = lines.length === 0;
      for (const ln of lines) {
        const d = document.createElement('div');
        d.textContent = ln;
        meta.appendChild(d);
      }

      if (cfg.warn) {
        warn.hidden = false;
        warn.className = `e35-warn ${cfg.warnCls || ''}`.trim();
        warn.textContent = cfg.warn;
      } else {
        warn.hidden = true;
      }

      actions.textContent = '';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'e35-btn';
      cancelBtn.textContent = cfg.cancelLabel || '关闭';
      cancelBtn.addEventListener('click', () => {
        const fn = cfg.onCancel;
        this.hide();
        fn?.();
      });
      actions.appendChild(cancelBtn);

      if (cfg.confirmLabel && typeof cfg.onConfirm === 'function') {
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = `e35-btn ${cfg.confirmCls || 'is-primary'}`.trim();
        okBtn.textContent = cfg.confirmLabel;
        okBtn.addEventListener('click', () => {
          const fn = cfg.onConfirm;
          this.hide();
          fn();
        });
        actions.appendChild(okBtn);
      }
      backdrop.hidden = false;
    },
    hide() {
      backdrop.hidden = true;
      currentCancel = null;
    },
    dispose() {
      backdrop.removeEventListener('click', onBackdropClick);
      window.removeEventListener('keydown', onKey, true);
      backdrop.remove();
    },
  };
}

function selectStrongNpcs(surface, seed, rank, tierMaxLv, blockedPoints) {
  const rng = makeRng(`e35-strong:${seed}:r${rank}`);
  const drops = Array.isArray(surface?.drops) && surface.drops.length ? surface.drops : CANONICAL_DROPS;
  const doors = Array.isArray(surface?.doors) ? surface.doors : [];
  const exits = Array.isArray(surface?.exits) ? surface.exits : [];
  const candidates = [...STRONG_ANCHORS];
  // Fisher-Yates deterministic shuffle by run seed
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const picked = [];
  const wantCount = Math.min(6, 4 + Math.floor(rng() * 3)); // 4..6 strong NPCs per run
  const isClear = (pt) => {
    if (drops.some((d) => dist(pt.x, pt.y, d.x, d.y) < MAX_ENTITY_DIST_FROM_DROP)) return false;
    if (doors.some((d) => dist(pt.x, pt.y, d.x, d.y) < MAX_ENTITY_DIST_FROM_DOOR)) return false;
    if (exits.some((e) => dist(pt.x, pt.y, e.x, e.y) < MAX_ENTITY_DIST_FROM_EXIT)) return false;
    if (blockedPoints.some((b) => dist(pt.x, pt.y, b.x, b.y) < 180)) return false;
    if (picked.some((p) => dist(pt.x, pt.y, p.x, p.y) < MIN_STRONG_SPACING)) return false;
    if (surface && typeof surface.canWalk === 'function' && !surface.canWalk(pt.x, pt.y, [])) return false;
    return true;
  };

  for (let i = 0; i < candidates.length && picked.length < wantCount; i++) {
    const anc = candidates[i];
    if (!isClear(anc)) continue;
    const arch = STRONG_ARCHETYPES[(i + Math.floor(rng() * STRONG_ARCHETYPES.length)) % STRONG_ARCHETYPES.length];
    const baseLv = 18 + arch.bonusLv + Math.floor(rng() * 5);
    const level = scaleLevel(baseLv, rank, tierMaxLv);
    picked.push({
      id: `strong_${i}_${anc.x}_${anc.y}`,
      kind: arch.kind,
      label: arch.label,
      name: arch.name,
      zone: anc.zone,
      sprite: arch.sprite,
      speciesId: arch.speciesId,
      speciesName: arch.speciesName,
      level,
      threat: arch.threat,
      reward: arch.reward,
      anchorX: anc.x,
      anchorY: anc.y,
      x: anc.x,
      y: anc.y,
      dir: anc.dir === 'h' ? 'right' : 'down',
      axis: anc.dir,
      range: anc.range,
      phase: rng() * Math.PI * 2,
      speed: 28 + Math.floor(rng() * 14),
      defeated: false,
      escapeCooldown: 0,
      warnCooldown: 0,
    });
  }
  return picked;
}

function buildUnderworldGuardMeta(g, rank, maxLv) {
  const role = String(g.role || 'guard').toLowerCase();
  const preset = UNDERWORLD_ROLE_META[role] || {
    label: role.includes('patrol') ? '地下巡逻员' : role.includes('boss') ? '地下首领' : '地下守卫',
    sprite: role.includes('patrol') ? 'npcGreen' : role.includes('boss') ? 'npcRed' : 'npcAmber',
    speciesId: role.includes('boss') ? 37 : role.includes('patrol') ? 27 : 30,
    speciesName: role.includes('boss') ? '暴鲤龙' : role.includes('patrol') ? '豪力' : '隆隆岩',
    patrol: role.includes('patrol'),
  };
  const isPatrol = preset.patrol || role.includes('patrol');
  const rawLv = Number.isFinite(Number(g.level)) ? Number(g.level) : 9;
  const level = rank === 1
    ? clamp(Math.round(rawLv), 5, Math.min(35, maxLv))
    : rank === 2
      ? clamp(Math.round(rawLv + 28), 36, Math.min(68, maxLv))
      : clamp(Math.round(rawLv + 58), 68, Math.min(98, maxLv));
  return {
    id: String(g.id),
    doorId: g.doorId ? String(g.doorId) : null,
    role,
    isPatrol,
    label: preset.label,
    sprite: preset.sprite,
    speciesId: preset.speciesId,
    speciesName: preset.speciesName,
    anchorX: Number(g.x) || 0,
    anchorY: Number(g.y) || 0,
    x: Number(g.x) || 0,
    y: Number(g.y) || 0,
    dir: 'down',
    phase: (hash32(g.id) % 628) / 100,
    level,
    range: isPatrol ? 44 : 0,
    status: 'locked', // locked | fighting | cleared
    cleared: false,
    escapeCooldown: 0,
    warnCooldown: 0,
  };
}

export function createEncounters({
  surface,
  rank = 1,
  seed = 'default',
  team = [],
  makeMon,
  online = null,
  toast = () => {},
  battle = null,
} = {}) {
  const tier = getTier(rank);
  const normRank = tier.rank;
  const maxLv = tier.maxLevel;
  const safeToast = typeof toast === 'function' ? toast : () => {};
  const doors = Array.isArray(surface?.doors) ? surface.doors : [];
  const doorById = new Map(doors.map((d) => [String(d.id), d]));

  const modal = createModalHost();
  let disposed = false;
  let fighting = false;
  let pendingConfirm = null; // headless & DOM confirm mirror { kind, id, title, onConfirm, onCancel }
  let elapsed = 0;

  // Build 4 town gyms
  const gyms = GYM_SPECS.map((spec) => {
    const pos = findSafeWalkPos(surface, spec.x, spec.y, team);
    return {
      ...spec,
      x: pos.x,
      y: pos.y,
      level: scaleLevel(spec.baseLevel, normRank, maxLv),
      status: 'locked', // locked | fighting | cleared
      cleared: false,
      clearedBy: null,
    };
  });
  const gymById = new Map(gyms.map((g) => [g.id, g]));

  // Mechanism 1: Door-blocking guards (no key required after win; locked battle)
  const blockers = BLOCKER_SPECS.map((spec) => {
    const door = doorById.get(spec.doorId) || null;
    const baseX = door ? door.x : 0;
    const baseY = door ? door.y + 18 : 0;
    const pos = door ? findSafeWalkPos(surface, baseX, baseY, team, [[0, 0], [0, 14], [0, -14], [-18, 8], [18, 8]]) : { x: baseX, y: baseY };
    return {
      ...spec,
      x: pos.x,
      y: pos.y,
      doorX: door ? door.x : pos.x,
      doorY: door ? door.y : pos.y,
      present: Boolean(door),
      level: scaleLevel(spec.baseLevel, normRank, maxLv),
      status: 'locked', // locked | fighting | cleared
      cleared: false,
      clearedBy: null,
    };
  }).filter((b) => b.present);
  const blockerById = new Map(blockers.map((b) => [b.id, b]));
  const blockerByDoorId = new Map(blockers.map((b) => [b.doorId, b]));

  // Mechanism 2: Keyed doors + distant key-holder NPCs (defeat -> world drop -> pickup -> unlock without 2nd fight)
  const keyDoors = [];
  const keyHolders = [];
  const keyDoorByDoorId = new Map();
  const keyDoorByKeyId = new Map();
  const keyHolderById = new Map();
  for (const spec of KEY_GATE_SPECS) {
    const door = doorById.get(spec.doorId) || null;
    if (!door) continue;
    const pos = findSafeWalkPos(surface, spec.x, spec.y, team);
    const kDoor = {
      doorId: spec.doorId,
      doorName: door.name || spec.doorName,
      x: door.x,
      y: door.y,
      keyId: spec.keyId,
      keyName: spec.keyName,
      keyIcon: spec.keyIcon,
      holderId: spec.holderId,
      holderName: spec.holderName,
      holderZone: spec.holderZone,
      holderHint: spec.holderHint,
      purpose: spec.purpose,
      unlocked: false,
      unlockedBy: null,
    };
    const holder = {
      id: spec.holderId,
      doorId: spec.doorId,
      doorName: kDoor.doorName,
      keyId: spec.keyId,
      keyName: spec.keyName,
      keyIcon: spec.keyIcon,
      name: spec.holderName,
      title: spec.holderTitle,
      zone: spec.holderZone,
      hint: spec.holderHint,
      purpose: spec.purpose,
      sprite: spec.holderSprite,
      speciesId: spec.speciesId,
      speciesName: spec.speciesName,
      x: pos.x,
      y: pos.y,
      level: scaleLevel(spec.baseLevel, normRank, maxLv),
      status: 'locked', // locked | fighting | cleared
      cleared: false,
      clearedBy: null,
    };
    keyDoors.push(kDoor);
    keyHolders.push(holder);
    keyDoorByDoorId.set(kDoor.doorId, kDoor);
    keyDoorByKeyId.set(kDoor.keyId, kDoor);
    keyHolderById.set(holder.id, holder);
  }

  // Run-only picked keys & world dropped keys (never reads camp/bag keys!)
  const droppedKeys = new Map(); // keyId -> { keyId, keyName, icon, doorId, doorName, x, y, lk, picked, pickedBy }
  const pickedKeys = new Set();  // keyIds picked up in THIS run
  const keyOwners = new Map();   // keyId -> pid (owner of dropped pickup)
  const runBadges = new Map();   // badgeId -> { id, name, gymId, town, rank, earnedAt }
  const fightLocks = new Map();  // `${kind}:${id}` -> { pid, at }
  const guardMap = new Map();    // underworld/interior guardId -> guard runtime state

  // Seeded strong roaming NPCs avoiding drops, doors, exits, gyms, blockers, key holders
  const reservedPts = [
    ...gyms.map((g) => ({ x: g.x, y: g.y })),
    ...blockers.map((b) => ({ x: b.x, y: b.y })),
    ...keyHolders.map((k) => ({ x: k.x, y: k.y })),
  ];
  const strongNpcs = selectStrongNpcs(surface, seed, normRank, maxLv, reservedPts);
  const strongById = new Map(strongNpcs.map((n) => [n.id, n]));

  function myPid() {
    return online && typeof online.pid === 'string' && online.pid ? online.pid : 'local';
  }

  function roomActivePids() {
    if (!online || !online.code || !Array.isArray(online.players)) return null;
    const set = new Set();
    for (const p of online.players) {
      if (p && typeof p.pid === 'string' && p.pid) set.add(p.pid);
    }
    return set.size > 0 ? set : null;
  }

  function pruneLocks() {
    const now = Date.now();
    const active = roomActivePids();
    for (const [k, info] of fightLocks.entries()) {
      if (!info || now - info.at > FIGHT_LOCK_TTL_MS) {
        fightLocks.delete(k);
        continue;
      }
      if (active && info.pid && info.pid !== myPid() && !active.has(info.pid)) {
        fightLocks.delete(k);
      }
    }
  }

  function isRemotelyLocked(kind, id) {
    pruneLocks();
    const info = fightLocks.get(`${kind}:${id}`);
    return Boolean(info && info.pid !== myPid());
  }

  function canUseRunKey(keyId) {
    if (!pickedKeys.has(keyId)) return false;
    const owner = keyOwners.get(keyId);
    const me = myPid();
    if (!owner || owner === me || owner === 'local') return true;
    const active = roomActivePids();
    // If original picker disconnected/left room, avoid soft-lock so teammates can unlock.
    return Boolean(active && !active.has(owner));
  }

  function emitOnline(type, data) {
    if (!online || typeof online.emit !== 'function') return false;
    try {
      return Boolean(online.emit(type, data));
    } catch {
      return false;
    }
  }

  function buildSnapPayload() {
    return {
      gy: gyms.filter((g) => g.cleared).map((g) => g.id),
      bl: blockers.filter((b) => b.cleared).map((b) => b.id),
      ku: keyDoors.filter((d) => d.unlocked).map((d) => d.doorId),
      gc: [...guardMap.values()].filter((g) => g.cleared).map((g) => g.id),
      nc: strongNpcs.filter((n) => n.defeated).map((n) => n.id),
      kp: [...pickedKeys].map((k) => [k, keyOwners.get(k) || '']),
      dk: [...droppedKeys.values()].map((d) => [d.keyId, Math.round(d.x), Math.round(d.y), d.lk, d.picked ? 1 : 0]),
    };
  }

  function markGymCleared(gymId, badgeId, byPid) {
    const g = gymById.get(gymId);
    if (!g || g.cleared) return;
    g.cleared = true;
    g.status = 'cleared';
    g.clearedBy = byPid || null;
    fightLocks.delete(`gym:${g.id}`);
    if (!runBadges.has(g.badgeId) && (!badgeId || badgeId === g.badgeId)) {
      runBadges.set(g.badgeId, {
        id: g.badgeId,
        name: g.badgeName,
        gymId: g.id,
        town: g.town,
        rank: normRank,
        earnedAt: Date.now(),
      });
    }
  }

  function markBlockerCleared(blockerId, byPid) {
    const b = blockerById.get(blockerId) || blockerByDoorId.get(blockerId);
    if (!b || b.cleared) return;
    b.cleared = true;
    b.status = 'cleared';
    b.clearedBy = byPid || null;
    fightLocks.delete(`blocker:${b.id}`);
  }

  function ensureKeyDropped(holderId, keyId, x, y, lk, byPid) {
    const holder = keyHolderById.get(holderId);
    const kDoor = keyDoorByKeyId.get(keyId) || (holder ? keyDoorByDoorId.get(holder.doorId) : null);
    if (holder && !holder.cleared) {
      holder.cleared = true;
      holder.status = 'cleared';
      holder.clearedBy = byPid || null;
      fightLocks.delete(`key_holder:${holder.id}`);
    }
    if (!kDoor) return;
    const resolvedKeyId = kDoor.keyId;
    if (!droppedKeys.has(resolvedKeyId)) {
      droppedKeys.set(resolvedKeyId, {
        keyId: resolvedKeyId,
        keyName: kDoor.keyName,
        icon: kDoor.keyIcon || 'icoKey',
        doorId: kDoor.doorId,
        doorName: kDoor.doorName,
        purpose: kDoor.purpose,
        x: Number.isFinite(Number(x)) ? Number(x) : (holder?.x ?? 0),
        y: Number.isFinite(Number(y)) ? Number(y) : (holder?.y ?? 0),
        lk: lk || 'surface',
        picked: pickedKeys.has(resolvedKeyId),
        pickedBy: keyOwners.get(resolvedKeyId) || null,
      });
    }
  }

  function markKeyPicked(keyId, byPid) {
    const kDoor = keyDoorByKeyId.get(keyId);
    if (!kDoor) return false;
    // Dedup: keep first valid owner unless that owner left the room.
    const existingOwner = keyOwners.get(keyId);
    const active = roomActivePids();
    if (existingOwner && existingOwner !== byPid && (!active || active.has(existingOwner))) {
      return false;
    }
    pickedKeys.add(keyId);
    if (!existingOwner && byPid) keyOwners.set(keyId, byPid);
    const d = droppedKeys.get(keyId);
    if (d) {
      d.picked = true;
      d.pickedBy = keyOwners.get(keyId) || byPid || null;
    } else if (keyHolderById.has(kDoor.holderId)) {
      const h = keyHolderById.get(kDoor.holderId);
      h.cleared = true;
      h.status = 'cleared';
    }
    return true;
  }

  function markDoorUnlocked(doorId, byPid) {
    const kDoor = keyDoorByDoorId.get(String(doorId));
    if (!kDoor || kDoor.unlocked) return;
    kDoor.unlocked = true;
    kDoor.unlockedBy = byPid || null;
    const d = droppedKeys.get(kDoor.keyId);
    if (d) d.picked = true;
  }

  function markGuardCleared(guardId) {
    const id = String(guardId);
    const existing = guardMap.get(id);
    if (existing) {
      existing.cleared = true;
      existing.status = 'cleared';
    } else {
      guardMap.set(id, { id, cleared: true, status: 'cleared', x: 0, y: 0, anchorX: 0, anchorY: 0, isPatrol: false });
    }
    fightLocks.delete(`guard:${id}`);
  }

  function markStrongCleared(npcId) {
    const n = strongById.get(String(npcId));
    if (!n || n.defeated) return;
    n.defeated = true;
    fightLocks.delete(`strong:${n.id}`);
  }

  function applyOnlineEvent(ev) {
    if (!ev || typeof ev.type !== 'string') return;
    const d = ev.data || {};
    const sender = ev.pid || d.pid || null;
    switch (ev.type) {
      case 'e35:sync_req':
        if (sender && sender !== myPid()) emitOnline('e35:sync_snap', buildSnapPayload());
        break;
      case 'e35:sync_snap':
        if (Array.isArray(d.gy)) d.gy.forEach((id) => markGymCleared(id, null, sender));
        if (Array.isArray(d.bl)) d.bl.forEach((id) => markBlockerCleared(id, sender));
        if (Array.isArray(d.ku)) d.ku.forEach((id) => markDoorUnlocked(id, sender));
        if (Array.isArray(d.gc)) d.gc.forEach((id) => markGuardCleared(id));
        if (Array.isArray(d.nc)) d.nc.forEach((id) => markStrongCleared(id));
        if (Array.isArray(d.dk)) {
          for (const row of d.dk) {
            if (!Array.isArray(row) || !row[0]) continue;
            const kDoor = keyDoorByKeyId.get(row[0]);
            if (kDoor) ensureKeyDropped(kDoor.holderId, row[0], row[1], row[2], row[3], sender);
            if (row[4]) markKeyPicked(row[0], null);
          }
        }
        if (Array.isArray(d.kp)) {
          for (const row of d.kp) {
            if (Array.isArray(row) && row[0]) markKeyPicked(row[0], row[1] || null);
          }
        }
        break;
      case 'e35:gym_clear':
        if (d.id) markGymCleared(d.id, d.badgeId, sender);
        break;
      case 'e35:blocker_clear':
        if (d.id || d.doorId) markBlockerCleared(d.id || d.doorId, sender);
        break;
      case 'e35:key_drop':
        if (d.keyId) ensureKeyDropped(d.id, d.keyId, d.x, d.y, d.lk, sender);
        break;
      case 'e35:key_pick':
        if (d.keyId) markKeyPicked(d.keyId, sender);
        break;
      case 'e35:key_unlock':
        if (d.doorId) markDoorUnlocked(d.doorId, sender);
        break;
      case 'e35:guard_clear':
        if (d.id) markGuardCleared(d.id);
        break;
      case 'e35:npc_clear':
        if (d.id) markStrongCleared(d.id);
        break;
      case 'e35:fight_lock':
        if (d.kind && d.id && sender) {
          fightLocks.set(`${d.kind}:${d.id}`, { pid: sender, at: Date.now() });
        }
        break;
      default:
        break;
    }
  }

  let unsubOnline = null;
  if (online && typeof online.subscribe === 'function') {
    unsubOnline = online.subscribe((msg) => {
      if (disposed || !msg) return;
      pruneLocks();
      if (Array.isArray(msg.events)) {
        for (const ev of msg.events) applyOnlineEvent(ev);
      }
    });
    if (online.code) {
      emitOnline('e35:sync_req', { pid: myPid() });
    }
  }

  function syncLayerGuards(layer) {
    if (!layer || layer === surface || !Array.isArray(layer.guards)) return [];
    const list = [];
    for (const raw of layer.guards) {
      if (!raw || raw.id == null) continue;
      const id = String(raw.id);
      let st = guardMap.get(id);
      if (!st) {
        st = buildUnderworldGuardMeta(raw, normRank, maxLv);
        guardMap.set(id, st);
      } else if (!st.label) {
        // Hydrate cleared stub synced before entering cave.
        const hydrated = buildUnderworldGuardMeta(raw, normRank, maxLv);
        Object.assign(hydrated, { cleared: st.cleared, status: st.status });
        st = hydrated;
        guardMap.set(id, st);
      }
      list.push(st);
    }
    return list;
  }

  function openConfirm(cfg) {
    const wrapped = {
      kind: cfg.kind || 'info',
      id: cfg.id || '',
      title: cfg.title || '',
      confirmLabel: cfg.confirmLabel || null,
      onConfirm: cfg.onConfirm || null,
      onCancel: cfg.onCancel || null,
    };
    pendingConfirm = wrapped;
    if (modal) {
      modal.show({
        ...cfg,
        onConfirm: cfg.onConfirm
          ? () => {
            pendingConfirm = null;
            cfg.onConfirm();
          }
          : null,
        onCancel: () => {
          pendingConfirm = null;
          cfg.onCancel?.();
        },
      });
    }
  }

  function launchBattle({ kind, id, entity, mon, onWin, onFail, onFlee }) {
    if (disposed || fighting) return false;
    if (typeof battle !== 'function') {
      safeToast('当前环境未接入战斗回调');
      return false;
    }
    if (isRemotelyLocked(kind, id)) {
      safeToast('队友正在挑战该目标，请稍候');
      return false;
    }
    fighting = true;
    if (entity) entity.status = 'fighting';
    fightLocks.set(`${kind}:${id}`, { pid: myPid(), at: Date.now() });
    emitOnline('e35:fight_lock', { kind, id, pid: myPid() });

    let settled = false;
    const done = (result) => {
      if (settled || disposed) return;
      settled = true;
      fighting = false;
      fightLocks.delete(`${kind}:${id}`);
      if (result === 'win') {
        onWin?.();
      } else if (result === 'flee') {
        if (entity && !entity.cleared && !entity.defeated) entity.status = 'locked';
        onFlee?.();
      } else {
        if (entity && !entity.cleared && !entity.defeated) entity.status = 'locked';
        onFail?.();
      }
    };

    try {
      battle(mon, done);
    } catch {
      done('lose');
      return false;
    }
    return true;
  }

  function canEnter(door) {
    if (!door || typeof door !== 'object') return true;
    const doorId = door.id != null ? String(door.id) : '';
    if (doorId) {
      const blocker = blockerByDoorId.get(doorId);
      if (blocker && !blocker.cleared) return false;

      const kDoor = keyDoorByDoorId.get(doorId);
      if (kDoor && !kDoor.unlocked) return false;
    }
    if (door.guardId != null) {
      const g = guardMap.get(String(door.guardId));
      if (g && !g.cleared) return false;
    }
    return true;
  }

  function promptKeyDoor(kDoor, player) {
    if (kDoor.unlocked) {
      safeToast(`【${kDoor.doorName}】已解锁，可直接进入`);
      return false;
    }
    if (canUseRunKey(kDoor.keyId)) {
      markDoorUnlocked(kDoor.doorId, myPid());
      emitOnline('e35:key_unlock', { doorId: kDoor.doorId, keyId: kDoor.keyId, pid: myPid() });
      safeToast(`已使用【${kDoor.keyName}】开启【${kDoor.doorName}】，可直接进入（不二战）！`);
      return true;
    }
    if (pickedKeys.has(kDoor.keyId)) {
      const ownerPid = keyOwners.get(kDoor.keyId);
      const ownerObj = Array.isArray(online?.players) ? online.players.find((p) => p?.pid === ownerPid) : null;
      const ownerName = ownerObj?.name || '队友';
      openConfirm({
        kind: 'key_door_info',
        id: kDoor.doorId,
        icon: kDoor.keyIcon || 'icoKey',
        kicker: '门卡已由队友拾取',
        pill: '等待解锁',
        pillCls: 'is-smoke',
        title: kDoor.doorName,
        body: `本局专属【${kDoor.keyName}】当前由 ${ownerName} 持有，待其前往门口解锁后全队即可直接进入（不二战）。`,
        meta: [`用途：${kDoor.purpose}`],
        warn: '仅接受本局指定NPC掉落并拾取的门卡，无法从营地自带。',
        warnCls: 'is-info',
        cancelLabel: '知道了',
      });
      return true;
    }
    const holder = keyHolderById.get(kDoor.holderId);
    const dx = (holder?.x ?? kDoor.x) - (player?.x ?? kDoor.x);
    const dy = (holder?.y ?? kDoor.y) - (player?.y ?? kDoor.y);
    const tiles = Math.round(dist(0, 0, dx, dy) / TILE_PX);
    const clueDir = `${compassDir(dx, dy)}方约 ${tiles} 格`;
    const dropped = droppedKeys.get(kDoor.keyId);
    const statusBody = dropped && !dropped.picked
      ? `【${kDoor.holderName}】已被击败！请前往其战败位置（${clueDir}）交互拾取掉落的【${kDoor.keyName}】。`
      : `此门已锁定，不可自带钥匙打开。请先击败持有者【${holder?.title || ''}·${kDoor.holderName}】，拾取其掉落的【${kDoor.keyName}】后再来解锁。`;
    openConfirm({
      kind: 'key_door_clue',
      id: kDoor.doorId,
      icon: kDoor.keyIcon || 'icoKey',
      kicker: '钥匙型门禁 · 不可自带',
      pill: dropped && !dropped.picked ? '待拾取钥匙' : '需击败持卡NPC',
      pillCls: 'is-smoke',
      title: `${kDoor.doorName}（已上锁）`,
      body: statusBody,
      meta: [
        `所需门卡/钥匙：${kDoor.keyName}`,
        `用途：${kDoor.purpose}`,
        `线索：${kDoor.holderHint}（当前${clueDir}）`,
      ],
      warn: '拾取门卡后返回开门无需再战；门禁不接受从营地带来的通用钥匙。',
      warnCls: 'is-info',
      cancelLabel: '前往寻找',
    });
    return true;
  }

  function pickupDroppedKey(drop) {
    if (drop.picked) return false;
    const ok = markKeyPicked(drop.keyId, myPid());
    if (!ok) {
      safeToast(`【${drop.keyName}】已被队友拾取`);
      return true;
    }
    emitOnline('e35:key_pick', { keyId: drop.keyId, pid: myPid(), name: online?.name || '' });
    safeToast(`拾取【${drop.keyName}】！返回【${drop.doorName}】开门不二战`);
    openConfirm({
      kind: 'key_picked',
      id: drop.keyId,
      icon: drop.icon || 'icoKey',
      kicker: '获得本局专属门卡/钥匙',
      pill: '开门不二战',
      pillCls: 'is-ok',
      title: drop.keyName,
      body: `已将【${drop.keyName}】收好！前往【${drop.doorName}】交互即可直接解锁进入，不会触发二次战斗。`,
      meta: [`用途：${drop.purpose}`],
      cancelLabel: '好的',
    });
    return true;
  }

  function promptBlocker(b) {
    if (b.cleared) return false;
    const avg = teamAverage(team);
    const threat = levelThreatTag(b.level, avg);
    openConfirm({
      kind: 'blocker',
      id: b.id,
      icon: 'icoShield',
      kicker: `堵门型守卫 · ${b.doorName}`,
      pill: '完全锁战',
      pillCls: 'is-lock',
      title: `${b.title}·${b.name}`,
      body: b.line,
      meta: [
        `守卫主力：${b.speciesName} Lv.${b.level}（威胁：${threat}）`,
        `胜利后：【${b.doorName}】直接解锁进入，无需门卡`,
      ],
      warn: '禁脱战警告：不可常规逃跑、烟雾弹、逃脱按键或认输！败北不会放行。',
      cancelLabel: '暂不挑战',
      confirmLabel: '确认迎战',
      onConfirm: () => {
        const mon = buildEnemyMon(makeMon, b, {
          level: b.level,
          title: `${b.title}·`,
          role: 'trainer',
          roleLabel: '堵门守卫',
          encounterKind: 'blocker',
          encounterId: b.id,
          lockBattle: true,
        });
        launchBattle({
          kind: 'blocker',
          id: b.id,
          entity: b,
          mon,
          onWin: () => {
            markBlockerCleared(b.id, myPid());
            emitOnline('e35:blocker_clear', { id: b.id, doorId: b.doorId, pid: myPid() });
            safeToast(`击败 ${b.name}！【${b.doorName}】已放行，无需门卡即可进入`);
          },
          onFlee: () => {
            safeToast('守卫战禁止脱战，大门保持封锁！');
          },
          onFail: () => {
            safeToast(`未能击败 ${b.name}，【${b.doorName}】仍处于封锁`);
          },
        });
      },
    });
    return true;
  }

  function promptKeyHolder(h, layer) {
    if (h.cleared) return false;
    const avg = teamAverage(team);
    const threat = levelThreatTag(h.level, avg);
    const lk = layerKeyOf(layer, surface);
    openConfirm({
      kind: 'key_holder',
      id: h.id,
      icon: h.keyIcon || 'icoKey',
      kicker: `持卡目标 · ${h.zone}`,
      pill: '必掉门卡 / 锁战',
      pillCls: 'is-lock',
      title: `${h.title}·${h.name}`,
      body: `击败我后会掉落【${h.keyName}】在原地，拾取后可开启【${h.doorName}】（开门不二战）。`,
      meta: [
        `主力：${h.speciesName} Lv.${h.level}（威胁：${threat}）`,
        `必掉物品：${h.keyName}`,
        `用途：${h.purpose}`,
      ],
      warn: '禁脱战警告：不可常规逃跑、烟雾弹、逃脱按键或认输！',
      cancelLabel: '先绕开',
      confirmLabel: '发起挑战',
      onConfirm: () => {
        const mon = buildEnemyMon(makeMon, h, {
          level: h.level,
          title: `${h.title}·`,
          role: 'trainer',
          roleLabel: '持卡守卫',
          encounterKind: 'key_holder',
          encounterId: h.id,
          lockBattle: true,
        });
        launchBattle({
          kind: 'key_holder',
          id: h.id,
          entity: h,
          mon,
          onWin: () => {
            ensureKeyDropped(h.id, h.keyId, h.x, h.y, lk, myPid());
            emitOnline('e35:key_drop', {
              id: h.id,
              keyId: h.keyId,
              x: Math.round(h.x),
              y: Math.round(h.y),
              lk,
              pid: myPid(),
            });
            safeToast(`击败 ${h.name}！原地掉落【${h.keyName}】，请主动交互拾取`);
          },
          onFlee: () => {
            safeToast('持卡目标战禁止脱战，未能取得门卡！');
          },
          onFail: () => {
            safeToast(`未能击败 ${h.name}，门卡仍在对方手中`);
          },
        });
      },
    });
    return true;
  }

  function promptGym(g) {
    if (g.cleared) {
      openConfirm({
        kind: 'gym_cleared',
        id: g.id,
        icon: 'icoStar',
        kicker: `${g.town} · 道馆已通关`,
        pill: '已获徽章',
        pillCls: 'is-ok',
        title: g.name,
        body: `本局已赢得【${g.badgeName}】，请避免重复挑战。成功撤离后徽章将带回营地展示！`,
        meta: [`馆主：${g.leader}（${g.themeLabel}）`],
        cancelLabel: '返回',
      });
      return true;
    }
    const avg = teamAverage(team);
    const threat = levelThreatTag(g.level, avg);
    openConfirm({
      kind: 'gym',
      id: g.id,
      icon: g.typeIcon,
      kicker: `${g.town} · 主题道馆（${g.themeLabel}）`,
      pill: '完全锁战',
      pillCls: 'is-lock',
      title: `${g.name} · 馆主${g.leader}`,
      body: g.line,
      meta: [
        `王牌：${g.speciesName} Lv.${g.level}（档位：${tier.name} · 威胁：${threat}）`,
        `胜利奖励：${g.badgeName}（有效撤离带回营地）`,
      ],
      warn: '道馆挑战禁脱战：不可常规逃跑、烟雾弹、逃脱按键或认输！',
      cancelLabel: '暂不挑战',
      confirmLabel: '确认挑战',
      onConfirm: () => {
        const mon = buildEnemyMon(makeMon, g, {
          level: g.level,
          title: `馆主${g.leader}·`,
          role: 'trainer',
          roleLabel: '道馆挑战',
          encounterKind: 'gym',
          encounterId: g.id,
          lockBattle: true,
        });
        launchBattle({
          kind: 'gym',
          id: g.id,
          entity: g,
          mon,
          onWin: () => {
            markGymCleared(g.id, g.badgeId, myPid());
            emitOnline('e35:gym_clear', { id: g.id, badgeId: g.badgeId, pid: myPid() });
            safeToast(`战胜馆主 ${g.leader}！获得【${g.badgeName}】（撤离后带回营地）`);
          },
          onFlee: () => {
            safeToast('道馆挑战禁止脱战，未赢得徽章！');
          },
          onFail: () => {
            safeToast(`挑战【${g.name}】失败，未获得徽章`);
          },
        });
      },
    });
    return true;
  }

  function promptStrongNpc(n) {
    if (n.defeated) return false;
    const avg = teamAverage(team);
    const threat = levelThreatTag(n.level, avg);
    openConfirm({
      kind: 'strong',
      id: n.id,
      icon: 'icoSword',
      kicker: `局内强敌 · ${n.label}（${n.zone}）`,
      pill: '可烟雾弹脱战',
      pillCls: 'is-smoke',
      title: `${n.label}·${n.name}（${threat}）`,
      body: `遭遇本局按种子刷新的强力对手！可直接绕行避开，或主动迎战赢取奖励。`,
      meta: [
        `主力：${n.speciesName} Lv.${n.level}（我方均等：${avg > 0 ? avg.toFixed(1) : '--'}）`,
        `预期收益：${n.reward}`,
      ],
      warn: '禁常规逃跑，但允许使用战术烟雾弹/逃脱按键强制脱战！',
      warnCls: 'is-smoke',
      cancelLabel: '绕行避开',
      confirmLabel: '迎战强敌',
      onConfirm: () => {
        const mon = buildEnemyMon(makeMon, n, {
          level: n.level,
          title: `${n.label}·`,
          role: 'elite',
          roleLabel: n.label,
          encounterKind: 'strong',
          encounterId: n.id,
          lockBattle: false,
        });
        launchBattle({
          kind: 'strong',
          id: n.id,
          entity: n,
          mon,
          onWin: () => {
            markStrongCleared(n.id);
            emitOnline('e35:npc_clear', { id: n.id, pid: myPid() });
            safeToast(`击败强敌 ${n.label}·${n.name}！`);
          },
          onFlee: () => {
            n.escapeCooldown = PATROL_ESCAPE_COOLDOWN;
            safeToast('借助烟雾弹脱离强敌战斗（25s冷却）');
          },
          onFail: () => {
            n.escapeCooldown = 10;
            safeToast(`不敌 ${n.label}·${n.name}`);
          },
        });
      },
    });
    return true;
  }

  function promptUnderworldGuard(g) {
    if (g.cleared) return false;
    const avg = teamAverage(team);
    const threat = levelThreatTag(g.level, avg);
    const locked = !g.isPatrol;
    openConfirm({
      kind: 'guard',
      id: g.id,
      icon: locked ? 'icoShield' : 'icoSword',
      kicker: `地下区域 · ${g.isPatrol ? '巡逻守卫' : '定点守卫'}`,
      pill: locked ? '完全锁战' : '可烟雾弹脱战',
      pillCls: locked ? 'is-lock' : 'is-smoke',
      title: `${g.label}（${threat}）`,
      body: locked
        ? '地下要地守卫，击败后永久解除该处封锁。'
        : '地下巡逻守卫，可绕行或借助烟雾弹脱战。',
      meta: [`主力：${g.speciesName} Lv.${g.level}（档位：${tier.name}）`],
      warn: locked
        ? '禁脱战警告：不可常规逃跑、烟雾弹、逃脱按键或认输！'
        : '禁常规逃跑，允许战术烟雾弹/逃脱按键强制脱战！',
      warnCls: locked ? '' : 'is-smoke',
      cancelLabel: '撤退',
      confirmLabel: '确认交战',
      onConfirm: () => {
        const mon = buildEnemyMon(makeMon, g, {
          level: g.level,
          title: `${g.label}·`,
          role: g.isPatrol ? 'elite' : 'trainer',
          roleLabel: g.label,
          encounterKind: 'guard',
          encounterId: g.id,
          lockBattle: locked,
        });
        launchBattle({
          kind: 'guard',
          id: g.id,
          entity: g,
          mon,
          onWin: () => {
            markGuardCleared(g.id);
            emitOnline('e35:guard_clear', { id: g.id, pid: myPid() });
            safeToast(`击败地下${g.label}！`);
          },
          onFlee: () => {
            if (g.isPatrol) {
              g.escapeCooldown = PATROL_ESCAPE_COOLDOWN;
              safeToast('已借烟雾弹脱离地下巡逻（25s冷却）');
            } else {
              safeToast('定点守卫战禁止脱战，封锁未解除！');
            }
          },
          onFail: () => {
            safeToast(`未能击败${g.label}`);
          },
        });
      },
    });
    return true;
  }

  function interact(player, layer) {
    if (disposed || fighting || !player) return false;
    const px = Number(player.x);
    const py = Number(player.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return false;
    const lk = layerKeyOf(layer, surface);

    // 1. Dropped world key/card pickup (highest priority, current layer)
    for (const drop of droppedKeys.values()) {
      if (drop.picked || drop.lk !== lk) continue;
      if (dist(px, py, drop.x, drop.y) <= KEY_PICKUP_RADIUS) {
        return pickupDroppedKey(drop);
      }
    }

    if (lk === 'surface') {
      // 2. Keyed doors (unlock with run-picked key, no 2nd fight, or show clue)
      for (const kDoor of keyDoors) {
        if (kDoor.unlocked) continue;
        if (dist(px, py, kDoor.x, kDoor.y) <= INTERACT_RADIUS) {
          return promptKeyDoor(kDoor, player);
        }
      }

      // 3. Blocker guards (also intercept attempts on blocker door itself before cleared)
      for (const b of blockers) {
        if (b.cleared) continue;
        if (dist(px, py, b.x, b.y) <= INTERACT_RADIUS || dist(px, py, b.doorX, b.doorY) <= INTERACT_RADIUS - 4) {
          return promptBlocker(b);
        }
      }

      // 4. Key-holder NPCs
      for (const h of keyHolders) {
        if (h.cleared) continue;
        if (dist(px, py, h.x, h.y) <= INTERACT_RADIUS) {
          return promptKeyHolder(h, layer);
        }
      }

      // 5. Town theme gyms
      for (const g of gyms) {
        if (dist(px, py, g.x, g.y) <= INTERACT_RADIUS + 6) {
          return promptGym(g);
        }
      }

      // 6. Seeded strong roaming NPCs
      for (const n of strongNpcs) {
        if (n.defeated) continue;
        if (dist(px, py, n.x, n.y) <= INTERACT_RADIUS) {
          return promptStrongNpc(n);
        }
      }
      return false;
    }

    // Underworld / interior guards
    const guards = syncLayerGuards(layer);
    for (const g of guards) {
      if (g.cleared) continue;
      if (dist(px, py, g.x, g.y) <= INTERACT_RADIUS) {
        return promptUnderworldGuard(g);
      }
    }
    return false;
  }

  function step(dt, player, layer) {
    if (disposed || fighting) return null;
    const stepDt = Number.isFinite(Number(dt)) && Number(dt) > 0 ? Math.min(Number(dt), 0.5) : 0;
    elapsed += stepDt;
    pruneLocks();

    const lk = layerKeyOf(layer, surface);
    if (lk === 'surface') {
      for (const n of strongNpcs) {
        if (n.defeated) continue;
        if (n.escapeCooldown > 0) n.escapeCooldown = Math.max(0, n.escapeCooldown - stepDt);
        if (n.warnCooldown > 0) n.warnCooldown = Math.max(0, n.warnCooldown - stepDt);
        // Gentle bypassable oscillation around anchor
        const prevX = n.x;
        const prevY = n.y;
        const off = Math.sin(elapsed * 0.8 + n.phase) * n.range;
        const nx = n.axis === 'h' ? n.anchorX + off : n.anchorX;
        const ny = n.axis === 'v' ? n.anchorY + off : n.anchorY;
        if (!surface?.canWalk || surface.canWalk(nx, ny, [])) {
          n.x = nx;
          n.y = ny;
        }
        const dx = n.x - prevX;
        const dy = n.y - prevY;
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.01) n.dir = dx >= 0 ? 'right' : 'left';
        else if (Math.abs(dy) > 0.01) n.dir = dy >= 0 ? 'down' : 'up';

        if (player && n.warnCooldown <= 0 && dist(player.x, player.y, n.x, n.y) <= THREAT_WARN_RADIUS) {
          n.warnCooldown = THREAT_WARN_COOLDOWN;
          const threat = levelThreatTag(n.level, teamAverage(team));
          safeToast(`⚠ 前方强敌：${n.label}·${n.name} Lv.${n.level}（${threat}），可绕行或主动挑战`);
          return { type: 'threat', npcId: n.id, threat, level: n.level };
        }
      }
      return null;
    }

    // Underworld / interior guards
    const guards = syncLayerGuards(layer);
    for (const g of guards) {
      if (g.cleared) continue;
      if (g.escapeCooldown > 0) g.escapeCooldown = Math.max(0, g.escapeCooldown - stepDt);
      if (g.warnCooldown > 0) g.warnCooldown = Math.max(0, g.warnCooldown - stepDt);
      if (!g.isPatrol) continue;

      const prevX = g.x;
      const nx = g.anchorX + Math.sin(elapsed * 1.1 + g.phase) * g.range;
      if (!layer?.canWalk || layer.canWalk(nx, g.anchorY, [])) {
        g.x = nx;
      }
      if (Math.abs(g.x - prevX) > 0.01) g.dir = g.x >= prevX ? 'right' : 'left';

      // Patrol guards actively engage on close contact (smoke bomb allowed).
      if (player && !pendingConfirm && g.escapeCooldown <= 0 && dist(player.x, player.y, g.x, g.y) <= GUARD_TRIGGER_RADIUS) {
        if (!isRemotelyLocked('guard', g.id)) {
          const mon = buildEnemyMon(makeMon, g, {
            level: g.level,
            title: `${g.label}·`,
            role: 'elite',
            roleLabel: g.label,
            encounterKind: 'guard',
            encounterId: g.id,
            lockBattle: false,
          });
          launchBattle({
            kind: 'guard',
            id: g.id,
            entity: g,
            mon,
            onWin: () => {
              markGuardCleared(g.id);
              emitOnline('e35:guard_clear', { id: g.id, pid: myPid() });
              safeToast(`击败地下${g.label}！`);
            },
            onFlee: () => {
              g.escapeCooldown = PATROL_ESCAPE_COOLDOWN;
              safeToast('已借烟雾弹脱离地下巡逻（25s冷却）');
            },
            onFail: () => {
              g.escapeCooldown = 10;
              safeToast(`不敌地下${g.label}`);
            },
          });
          return { type: 'patrol_engage', guardId: g.id };
        }
      }
    }
    return null;
  }

  function draw(ctx, layer, vx = 0, vy = 0, time = 0) {
    if (!ctx || disposed) return;
    const vw = (ctx.canvas && ctx.canvas.width > 0 ? ctx.canvas.width : 960) + 140;
    const vh = (ctx.canvas && ctx.canvas.height > 0 ? ctx.canvas.height : 640) + 140;
    const inView = (x, y) => x >= vx - 120 && x <= vx + vw && y >= vy - 120 && y <= vy + vh;
    const lk = layerKeyOf(layer, surface);

    if (lk === 'surface') {
      // Town gyms
      for (const g of gyms) {
        if (!inView(g.x, g.y)) continue;
        drawGymNode(ctx, g, time);
      }

      // Blocker guards & locked door shields
      for (const b of blockers) {
        if (!inView(b.x, b.y) && !inView(b.doorX, b.doorY)) continue;
        if (b.cleared) {
          drawPillLabel(ctx, '✓ 已放行', b.doorX, b.doorY - 22, 'rgba(218,245,223,0.92)', '#237a36', '#165423');
          continue;
        }
        drawNpcSprite(ctx, b.sprite, b.x, b.y, 'down', time, false);
        drawIconAt(ctx, 'icoShield', b.x, b.y - 52, 16);
        drawPillLabel(ctx, `堵门守卫·${b.name} Lv.${b.level}`, b.x, b.y - 68, '#fff0ee', '#9b241d', '#7a1813');
      }

      // Keyed door indicators
      for (const kd of keyDoors) {
        if (!inView(kd.x, kd.y)) continue;
        if (kd.unlocked) {
          drawPillLabel(ctx, '✓ 门已开', kd.x, kd.y - 22, 'rgba(218,245,223,0.92)', '#237a36', '#165423');
          continue;
        }
        const ready = canUseRunKey(kd.keyId);
        drawIconAt(ctx, ready ? 'icoKey' : 'icoKeySilver', kd.x, kd.y - 24 + Math.sin(time * 3.6) * 2, 18);
        drawPillLabel(
          ctx,
          ready ? `开门·${kd.keyName}` : `锁·需${kd.keyName}`,
          kd.x,
          kd.y - 42,
          ready ? '#fff8db' : '#eef3f9',
          ready ? '#9e6b00' : '#435776',
          ready ? '#5a3a00' : '#1d3152',
        );
      }

      // Distant key-holder NPCs
      for (const h of keyHolders) {
        if (h.cleared || !inView(h.x, h.y)) continue;
        drawNpcSprite(ctx, h.sprite, h.x, h.y, 'down', time, false);
        drawIconAt(ctx, h.keyIcon || 'icoKey', h.x, h.y - 54 + Math.sin(time * 3.5) * 2, 18);
        drawPillLabel(ctx, `持卡·${h.name} Lv.${h.level}`, h.x, h.y - 72, '#fff6db', '#9e6b00', '#5a3a00');
      }

      // Strong roaming NPCs with pulsing threat ring
      for (const n of strongNpcs) {
        if (n.defeated || !inView(n.x, n.y)) continue;
        const pulse = 0.4 + Math.sin(time * 4.2 + n.phase) * 0.25;
        ctx.save();
        ctx.strokeStyle = n.threat === '极危' ? `rgba(222,58,49,${pulse.toFixed(2)})` : `rgba(229,155,34,${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 2, 24, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        drawNpcSprite(ctx, n.sprite, n.x, n.y, n.dir, time, true);
        drawIconAt(ctx, 'icoSword', n.x, n.y - 54, 16);
        drawPillLabel(ctx, `⚠${n.label}·${n.name} Lv.${n.level}`, n.x, n.y - 71, '#ffe0dc', '#8c1e1a', '#6b1511');
      }
    } else {
      // Underworld / interior guards
      const guards = syncLayerGuards(layer);
      for (const g of guards) {
        if (g.cleared || !inView(g.x, g.y)) continue;
        const locked = !g.isPatrol;
        if (g.isPatrol) {
          ctx.save();
          ctx.strokeStyle = 'rgba(229,155,34,0.45)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(g.x, g.y, GUARD_TRIGGER_RADIUS, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        drawNpcSprite(ctx, g.sprite, g.x, g.y, g.dir, time, g.isPatrol);
        drawIconAt(ctx, locked ? 'icoShield' : 'icoSword', g.x, g.y - 52, 16);
        drawPillLabel(
          ctx,
          `${locked ? '守卫' : '巡逻'}·${g.label} Lv.${g.level}`,
          g.x,
          g.y - 68,
          locked ? '#fff0ee' : '#fff8db',
          locked ? '#9b241d' : '#9e6b00',
          locked ? '#7a1813' : '#5a3a00',
        );
      }
    }

    // World dropped keys on current layer
    for (const drop of droppedKeys.values()) {
      if (drop.picked || drop.lk !== lk || !inView(drop.x, drop.y)) continue;
      drawKeyPickup(ctx, drop, time);
    }
  }

  function finish(ok, state) {
    const newList = [...runBadges.values()];
    let carriedBadges = [];
    let droppedBadges = [];
    if (ok) {
      carriedBadges = newList.map((b) => b.id);
      if (state && typeof state === 'object') {
        if (!Array.isArray(state.badges)) state.badges = [];
        if (!Array.isArray(state.badgeRecords)) state.badgeRecords = [];
        const existingIds = new Set(state.badges);
        for (const rec of newList) {
          if (!existingIds.has(rec.id)) {
            state.badges.push(rec.id);
            existingIds.add(rec.id);
          }
          if (!state.badgeRecords.some((r) => r && r.id === rec.id)) {
            state.badgeRecords.push({ ...rec });
          }
        }
      }
    } else {
      droppedBadges = newList.map((b) => b.id);
    }
    return {
      ok: Boolean(ok),
      carriedBadges,
      newBadges: ok ? newList.map((b) => ({ ...b })) : [],
      droppedBadges,
      clearedGyms: gyms.filter((g) => g.cleared).map((g) => g.id),
      clearedDoors: blockers.filter((b) => b.cleared).map((b) => b.doorId),
      clearedGuards: [...guardMap.values()].filter((g) => g.cleared).map((g) => g.id),
      defeatedNpcs: strongNpcs.filter((n) => n.defeated).map((n) => n.id),
      keysPicked: [...pickedKeys],
      doorsUnlocked: keyDoors.filter((d) => d.unlocked).map((d) => d.doorId),
    };
  }

  function getState() {
    return {
      rank: normRank,
      tierName: tier.name,
      fighting,
      pendingModal: pendingConfirm ? { kind: pendingConfirm.kind, id: pendingConfirm.id, title: pendingConfirm.title } : null,
      badges: [...runBadges.keys()],
      gyms: gyms.map((g) => ({ id: g.id, town: g.town, x: g.x, y: g.y, level: g.level, cleared: g.cleared })),
      blockers: blockers.map((b) => ({ id: b.id, doorId: b.doorId, x: b.x, y: b.y, level: b.level, cleared: b.cleared })),
      keyDoors: keyDoors.map((d) => ({ doorId: d.doorId, keyId: d.keyId, unlocked: d.unlocked, holderId: d.holderId })),
      keyHolders: keyHolders.map((h) => ({ id: h.id, keyId: h.keyId, x: h.x, y: h.y, level: h.level, cleared: h.cleared })),
      droppedKeys: [...droppedKeys.values()].map((d) => ({ ...d })),
      pickedKeys: [...pickedKeys],
      strongNpcs: strongNpcs.map((n) => ({ id: n.id, x: n.x, y: n.y, level: n.level, threat: n.threat, defeated: n.defeated })),
      guards: [...guardMap.values()].map((g) => ({ id: g.id, isPatrol: g.isPatrol, level: g.level, cleared: g.cleared })),
    };
  }

  function confirmPending() {
    if (!pendingConfirm || typeof pendingConfirm.onConfirm !== 'function') return false;
    const fn = pendingConfirm.onConfirm;
    pendingConfirm = null;
    modal?.hide();
    fn();
    return true;
  }

  function cancelPending() {
    if (!pendingConfirm) return false;
    const fn = pendingConfirm.onCancel;
    pendingConfirm = null;
    modal?.hide();
    fn?.();
    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    pendingConfirm = null;
    fighting = false;
    fightLocks.clear();
    if (typeof unsubOnline === 'function') {
      try { unsubOnline(); } catch { /* ignore */ }
      unsubOnline = null;
    }
    modal?.dispose();
  }

  return {
    canEnter,
    interact,
    draw,
    step,
    finish,
    dispose,
    getState,
    confirmPending,
    cancelPending,
  };
}
