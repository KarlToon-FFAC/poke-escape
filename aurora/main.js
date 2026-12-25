import { drawWorld } from './land.js';
import { drawMon, drawWalk, getMonMeta, names } from './mon.js';
import { startBattle } from './battle.js';
import { drawTile } from './open/index.js';
import { itemUrl, playCue, playScene } from './media.js';

const W = 960;
const H = 540;
const SAVE_KEY = 'poke-escape-aurora-v1';
const RUN_SECONDS = 180;
const PLAYER_MIN_X = 28;
const PLAYER_MAX_X = W - 28;
const PLAYER_MIN_Y = 92;
const PLAYER_MAX_Y = H - 46;
const CAMP_SPAWN_X = 480;
const CAMP_SPAWN_Y = 242;
const BUILDING_HALF_W = 50;
const BUILDING_H = 104;
const PLAYER_FOOT_RX = 9;
const PLAYER_FOOT_RY = 5;
const PMD_DIRS = ['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left'];

const ITEMS = {
  ball: { name: '精灵球', icon: '⚪', price: 25, sell: 10, desc: '战斗捕获野怪' },
  great: { name: '超级球', icon: '🔵', price: 55, sell: 24, desc: '更高捕获率' },
  potion: { name: '伤药', icon: '🧪', price: 20, sell: 8, desc: '回复 24 HP', heal: 24 },
  herb: { name: '草药', icon: '🌿', price: 32, sell: 14, desc: '回复 40 HP', heal: 40 },
  berry: { name: '树果', icon: '🍓', price: 0, sell: 18, desc: '回复 14 HP', heal: 14 },
  gem: { name: '星辉矿', icon: '💎', price: 0, sell: 45, desc: '高价战利品' },
  relic: { name: '林湾遗物', icon: '🏺', price: 0, sell: 80, desc: '稀有战利品' },
  scroll: { name: '回城卷', icon: '📜', price: 40, sell: 15, desc: '立刻安全撤离' },
};

const FACILITIES = [
  { id: 'heal', label: '恢复站', icon: '➕', x: 180, y: 195 },
  { id: 'shop', label: '道具店', icon: '🛒', x: 380, y: 195 },
  { id: 'stash', label: '仓库', icon: '📦', x: 580, y: 195 },
  { id: 'team', label: '队伍', icon: '👥', x: 780, y: 195 },
  { id: 'sell', label: '收购铺', icon: '💰', x: 180, y: 385 },
  { id: 'craft', label: '合成台', icon: '⚒', x: 380, y: 385 },
  { id: 'time', label: '昼夜钟', icon: '☀', x: 580, y: 385 },
  { id: 'deploy', label: '探险门', icon: '🚪', x: 780, y: 385 },
];

const DROPS = [
  { id: 'east', name: '翠叶东口', x: 150, y: 360, risk: '低', tier: 'low', note: '草药与宝箱较多' },
  { id: 'north', name: '林雾北坡', x: 240, y: 170, risk: '中', tier: 'mid', note: '常见妙蛙与波波' },
  { id: 'west', name: '溪湾西岸', x: 640, y: 335, risk: '高', tier: 'high', note: '夜出稀有遗物' },
];

function makeMon(id, level = 5) {
  const maxHp = 28 + level * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2);
  return { id, name: names[id] || `精灵${id}`, level, hp: maxHp, maxHp };
}

function defaultState() {
  return {
    gold: 120,
    night: false,
    stash: { ball: 6, great: 2, potion: 4, herb: 1, berry: 2, gem: 0, relic: 0, scroll: 1 },
    bag: { ball: 4, great: 1, potion: 2, herb: 0, berry: 0, gem: 0, relic: 0, scroll: 1 },
    team: [makeMon(0, 5), makeMon(2, 4)],
    activeIdx: 0,
    stats: { runs: 0, wins: 0, caught: 0, extracted: 0 },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    return {
      gold: Number.isFinite(s.gold) ? Math.max(0, Math.floor(s.gold)) : d.gold,
      night: Boolean(s.night),
      stash: { ...d.stash, ...(s.stash || {}) },
      bag: { ...d.bag, ...(s.bag || {}) },
      team: Array.isArray(s.team) && s.team.length ? s.team : d.team,
      activeIdx: Number.isInteger(s.activeIdx) ? Math.max(0, s.activeIdx) : 0,
      stats: { ...d.stats, ...(s.stats || {}) },
    };
  } catch {
    return defaultState();
  }
}

const state = loadState();
if (state.activeIdx >= state.team.length) state.activeIdx = 0;

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

const $ = (id) => document.getElementById(id);
const gameBox = $('game-box');
const canvas = $('world-canvas');
const ctx = canvas.getContext('2d');
const miniCanvas = $('minimap');
const mctx = miniCanvas.getContext('2d');
const campPinsEl = $('camp-pins');
const hudCamp = $('hud-camp');
const hudField = $('hud-field');
const campUtilRow = $('camp-util-row');
const fieldUtilRow = $('field-util-row');
const touchPad = $('touch-pad');
const joystickEl = $('joystick');
const joyKnobEl = $('joy-knob');
const toastEl = $('toast');
const drawerEl = $('drawer');
const itemBeltEl = $('item-belt');
const dropMapEl = $('drop-map');
const dropMapViewport = $('drop-map-viewport');
const dropMapCanvas = $('drop-map-canvas');
const dmCtx = dropMapCanvas.getContext('2d');
const dropMapPinsEl = $('drop-map-pins');
const dropMapQuickEl = $('drop-map-quick');

let musicOn = false;

let mode = 'camp';
let drawerOpen = null;
let inBattle = false;
let toastTimer = null;
let worldTime = 0;
let lastFrame = 0;
let runTimer = RUN_SECONDS;
let runGold = 0;
let runLoot = {};
let encounterCd = 1.5;

const player = { x: CAMP_SPAWN_X, y: CAMP_SPAWN_Y, dir: 1, walkDir: 'down', walkTime: 0, moving: false };
const extractZone = { x: 845, y: 120, r: 42 };
let pickups = [];
let wildMons = [];

const cam = { x: 0, y: 0, scale: 1, viewW: W, viewH: H, boxW: W, boxH: H };
const joyVec = { x: 0, y: 0 };
let joyPointerId = null;
let moveTarget = null;
let dropMapOpen = false;
let lastAvatarKey = '';
const terrainCache = new Map();
const dropMapState = {
  selected: DROPS[0],
  scale: 1,
  panX: 0,
  panY: 0,
  fitMode: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  startPanX: 0,
  startPanY: 0,
  moved: false,
  lastDraw: 0,
};

const keys = new Set();

function hero() {
  return state.team[state.activeIdx] || state.team[0];
}

function showToast(msg, ms = 1800) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, ms);
}

function currentSceneMode() {
  if (!musicOn) return 'off';
  if (inBattle) return 'battle';
  return mode === 'field' ? 'field' : 'camp';
}

function syncSceneAudio() {
  const target = currentSceneMode();
  const ok = playScene(target);
  if (musicOn && !ok) {
    musicOn = false;
    showToast('当前环境不支持音频播放');
  }
}

function itemIconHtml(key, size = 20) {
  const url = itemUrl(key);
  const info = ITEMS[key];
  const name = info?.name || key;
  if (url) {
    return `<img class="item-icon" src="${url}" alt="${name}" width="${size}" height="${size}" style="display:inline-block;width:${size}px;height:${size}px;object-fit:contain;vertical-align:middle;image-rendering:pixelated;" />`;
  }
  return info?.icon || '';
}

function toggleMusic() {
  musicOn = !musicOn;
  syncSceneAudio();
  syncHud();
}

function toggleDayNight() {
  state.night = !state.night;
  saveState();
  syncHud();
  showToast(state.night ? '已切换至夜晚' : '已切换至白天');
}

function addItem(target, key, delta) {
  target[key] = Math.max(0, (target[key] || 0) + delta);
}

function buildCampPins() {
  campPinsEl.innerHTML = '';
  for (const f of FACILITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `camp-pin${f.id === 'deploy' ? ' is-deploy' : ''}`;
    btn.dataset.fac = f.id;
    btn.innerHTML = `<span class="pin-ico">${f.icon}</span><span>${f.label}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleFacility(f.id);
    });
    campPinsEl.appendChild(btn);
  }
  syncCampPins();
}

function updateCamera() {
  const boxW = gameBox.clientWidth || W;
  const boxH = gameBox.clientHeight || H;
  const scale = Math.max(boxW / W, boxH / H);
  const viewW = Math.min(W, boxW / scale);
  const viewH = Math.min(H, boxH / scale);
  const maxCamX = Math.max(0, W - viewW);
  const maxCamY = Math.max(0, H - viewH);
  cam.boxW = boxW;
  cam.boxH = boxH;
  cam.scale = scale;
  cam.viewW = viewW;
  cam.viewH = viewH;
  cam.x = Math.max(0, Math.min(maxCamX, player.x - viewW / 2));
  cam.y = Math.max(0, Math.min(maxCamY, player.y - viewH / 2));
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.transform = `translate3d(${-cam.x * scale}px, ${-cam.y * scale}px, 0)`;
}

function screenToWorld(clientX, clientY) {
  const rect = gameBox.getBoundingClientRect();
  const sx = clientX - rect.left - gameBox.clientLeft;
  const sy = clientY - rect.top - gameBox.clientTop;
  return { x: cam.x + sx / cam.scale, y: cam.y + sy / cam.scale };
}

function syncCampPins() {
  if (mode !== 'camp') return;
  for (const btn of campPinsEl.children) {
    const f = FACILITIES.find((it) => it.id === btn.dataset.fac);
    if (!f) continue;
    const ico = f.id === 'time' ? (state.night ? '🌙' : '☀') : f.icon;
    const icoEl = btn.firstElementChild;
    if (icoEl && icoEl.textContent !== ico) icoEl.textContent = ico;
    btn.style.left = `${(f.x - cam.x) * cam.scale}px`;
    btn.style.top = `${(f.y + 8 - cam.y) * cam.scale}px`;
  }
}

function hitsCampBuilding(x, y) {
  for (const f of FACILITIES) {
    const minX = f.x - BUILDING_HALF_W - PLAYER_FOOT_RX;
    const maxX = f.x + BUILDING_HALF_W + PLAYER_FOOT_RX;
    const minY = f.y - BUILDING_H - PLAYER_FOOT_RY;
    const maxY = f.y + PLAYER_FOOT_RY;
    if (x > minX && x < maxX && y > minY && y < maxY) return true;
  }
  return false;
}

function resolveCampMove(ox, oy, nx, ny) {
  const cx = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, nx));
  const cy = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, ny));
  const x = hitsCampBuilding(cx, oy) ? ox : cx;
  const y = hitsCampBuilding(x, cy) ? oy : cy;
  return { x, y };
}

function safeCapture(el, pointerId) {
  try {
    el?.setPointerCapture?.(pointerId);
  } catch {
    // ignore synthetic or inactive pointer ids
  }
}

function nearestFacility(maxDist = 66) {
  let best = null;
  let bestD = maxDist;
  for (const f of FACILITIES) {
    const d = Math.hypot(player.x - f.x, player.y - (f.y + 18));
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function handleFacility(id) {
  if (inBattle) return;
  if (id === 'time') return toggleDayNight();
  if (id === 'deploy') return openDrawer('map');
  if (id === 'heal') {
    for (const m of state.team) m.hp = m.maxHp;
    saveState();
    syncHud();
    showToast('全队精灵已恢复满血');
    return openDrawer('heal');
  }
  openDrawer(id);
}

function syncAvatar(el, id) {
  if (!el) return;
  const meta = getMonMeta(id);
  const src = meta?.icon || '';
  if (el.getAttribute('src') !== src) el.setAttribute('src', src);
}

function syncHud() {
  const isCamp = mode === 'camp';
  gameBox.dataset.mode = mode;
  hudCamp.hidden = !isCamp || dropMapOpen;
  campPinsEl.hidden = !isCamp || dropMapOpen;
  hudField.hidden = isCamp || dropMapOpen;
  campUtilRow.hidden = !isCamp || dropMapOpen;
  fieldUtilRow.hidden = isCamp || dropMapOpen;
  $('top-minimap-wrap').hidden = inBattle || dropMapOpen;
  touchPad.hidden = inBattle || dropMapOpen || Boolean(drawerOpen);

  $('camp-gold').textContent = `💰 ${state.gold}`;
  $('btn-camp-time').textContent = state.night ? '🌙' : '☀';
  $('q-time-ico').textContent = state.night ? '🌙' : '☀';
  $('btn-camp-music').textContent = musicOn ? '♫' : '♪';
  $('btn-field-time').textContent = state.night ? '🌙' : '☀';
  $('btn-field-music').textContent = musicOn ? '♫' : '♪';

  const h = hero();
  if (h) {
    const pct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
    const col = pct > 50 ? '#42b855' : pct > 25 ? '#e59b22' : '#de3a31';
    for (const prefix of ['camp-', '']) {
      $(`${prefix}hero-name`).textContent = h.name;
      $(`${prefix}hero-lv`).textContent = `Lv.${h.level}`;
      const fill = $(`${prefix}hero-hp-fill`);
      fill.style.width = `${pct}%`;
      fill.style.background = col;
      $(`${prefix}hero-hp-text`).textContent = `${h.hp}/${h.maxHp}`;
      syncAvatar($(`${prefix}hero-avatar`), h.id);
    }
  }
  $('field-gold').textContent = `💰 ${runGold}`;
  const mm = String(Math.floor(Math.max(0, runTimer) / 60)).padStart(2, '0');
  const ss = String(Math.floor(Math.max(0, runTimer) % 60)).padStart(2, '0');
  $('field-timer').textContent = `${mm}:${ss}`;
  renderBelt();
}

function renderBelt() {
  const slots = ['potion', 'herb', 'ball', 'great', 'scroll'];
  itemBeltEl.innerHTML = '';
  for (const key of slots) {
    const info = ITEMS[key];
    const cnt = state.bag[key] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'belt-btn';
    btn.disabled = cnt <= 0 || key === 'ball' || key === 'great';
    btn.title = key === 'ball' || key === 'great' ? `${info.name}（战斗中使用）` : `${info.name}：${info.desc}`;
    btn.setAttribute('aria-label', `${info.name} 数量 ${cnt}`);
    btn.innerHTML = `<span class="belt-top"><span class="belt-ico">${itemIconHtml(key, 18)}</span><span class="belt-cnt">×${cnt}</span></span><span class="belt-name">${info.name}</span>`;
    btn.addEventListener('click', () => useBagItem(key));
    itemBeltEl.appendChild(btn);
  }
}

function useBagItem(key) {
  if ((state.bag[key] || 0) <= 0) return;
  const info = ITEMS[key];
  if (info.heal) {
    const h = hero();
    if (h.hp >= h.maxHp) return showToast('当前体力已满');
    addItem(state.bag, key, -1);
    h.hp = Math.min(h.maxHp, h.hp + info.heal);
    playCue('pick');
    saveState();
    syncHud();
    showToast(`${h.name} 回复了 ${info.heal} HP`);
    if (drawerOpen === 'bag') renderDrawer();
  } else if (key === 'scroll' && mode === 'field') {
    addItem(state.bag, key, -1);
    extractNow('使用回城卷撤离');
  }
}

function spawnField(drop) {
  player.x = drop.x;
  player.y = drop.y;
  runTimer = RUN_SECONDS;
  runGold = 0;
  runLoot = {};
  encounterCd = 2.0;

  pickups = [
    { x: 260, y: 185, key: 'chest', opened: false, gold: 35, loot: 'berry' },
    { x: 480, y: 245, key: 'chest', opened: false, gold: 45, loot: 'gem' },
    { x: 690, y: 390, key: 'chest', opened: false, gold: 55, loot: state.night ? 'relic' : 'gem' },
    { x: 340, y: 365, key: 'potion', opened: false, gold: 0, loot: 'potion' },
    { x: 610, y: 180, key: 'potion', opened: false, gold: 0, loot: 'herb' },
    { x: 760, y: 270, key: 'chest', opened: false, gold: 65, loot: state.night ? 'relic' : 'ball' },
  ];

  const baseLv = drop.id === 'west' ? 6 : drop.id === 'north' ? 5 : 4;
  const lvBonus = state.night ? 2 : 0;
  const mkWild = (id, x, y, lv, phase) => {
    const maxHp = 22 + lv * 4;
    return { id, x, y, homeX: x, homeY: y, level: lv, hp: maxHp, maxHp, alive: true, phase, vx: 0, vy: 0 };
  };
  wildMons = [
    mkWild(3, 300, 295, baseLv + lvBonus, 0.4),
    mkWild(2, 525, 165, baseLv + lvBonus + 1, 1.7),
    mkWild(1, 640, 335, baseLv + lvBonus, 2.9),
    mkWild(0, 760, 395, baseLv + lvBonus + 1, 4.1),
  ];
}

function enterField(drop) {
  if (hero().hp <= 0) {
    for (const m of state.team) m.hp = Math.max(1, Math.floor(m.maxHp * 0.5));
  }
  mode = 'field';
  moveTarget = null;
  state.stats.runs += 1;
  closeDrawer();
  spawnField(drop);
  syncSceneAudio();
  saveState();
  syncHud();
  showToast(`已空降至${drop.name}，收集物资后前往右上撤离点`);
}

function extractNow(reason = '成功撤离') {
  mode = 'camp';
  state.gold += runGold;
  state.stats.extracted += 1;
  for (const [k, v] of Object.entries(runLoot)) {
    if (v > 0) addItem(state.stash, k, v);
  }
  player.x = CAMP_SPAWN_X;
  player.y = CAMP_SPAWN_Y;
  moveTarget = null;
  const summary = { ok: true, reason, gold: runGold, loot: { ...runLoot } };
  runGold = 0;
  runLoot = {};
  syncSceneAudio();
  playCue('win');
  saveState();
  syncHud();
  openDrawer('settle', summary);
}

function failRun(reason = '探险失利') {
  mode = 'camp';
  const kept = Math.floor(runGold * 0.25);
  state.gold += kept;
  for (const m of state.team) m.hp = Math.max(1, Math.floor(m.maxHp * 0.4));
  player.x = CAMP_SPAWN_X;
  player.y = CAMP_SPAWN_Y;
  moveTarget = null;
  const summary = { ok: false, reason, gold: kept, lost: runGold - kept, loot: {} };
  runGold = 0;
  runLoot = {};
  syncSceneAudio();
  saveState();
  syncHud();
  openDrawer('settle', summary);
}

function triggerEncounter(mon) {
  if (inBattle || !mon.alive) return;
  inBattle = true;
  keys.clear();
  resetJoystick();
  moveTarget = null;
  closeDrawer();
  syncSceneAudio();
  syncHud();

  const h = hero();
  const enemy = { id: mon.id, name: names[mon.id] || `野怪${mon.id}`, hp: mon.hp, maxHp: mon.maxHp, level: mon.level };
  let done = false;

  startBattle({
    hero: { id: h.id, name: h.name, hp: Math.max(1, h.hp), maxHp: h.maxHp, level: h.level },
    enemy,
    night: state.night,
    onEnd(result, hp) {
      if (done) return;
      done = true;
      inBattle = false;
      h.hp = Math.max(0, Math.min(h.maxHp, Number.isFinite(hp) ? Math.round(hp) : h.hp));
      encounterCd = 2.0;

      if (result === 'win') {
        mon.alive = false;
        state.stats.wins += 1;
        const reward = 20 + mon.level * 6;
        runGold += reward;
        addItem(runLoot, state.night ? 'gem' : 'berry', 1);
        syncSceneAudio();
        playCue('win');
        showToast(`战胜${enemy.name}！+${reward} 金币`);
      } else if (result === 'caught') {
        mon.alive = false;
        state.stats.caught += 1;
        const caught = makeMon(mon.id, mon.level);
        if (state.team.length < 6) {
          state.team.push(caught);
          showToast(`成功捕获 ${caught.name}！已加入队伍`);
        } else {
          runGold += 45;
          showToast(`队伍已满，捕获奖励 +45 金币`);
        }
        syncSceneAudio();
        playCue('win');
      } else if (result === 'flee') {
        syncSceneAudio();
        showToast('成功脱离战斗');
      } else if (result === 'lose') {
        saveState();
        syncHud();
        return failRun('精灵失去战斗能力');
      }
      saveState();
      syncHud();
    },
  });
}

let drawerData = null;

function openDrawer(type, data = null) {
  if (type === 'map') {
    drawerOpen = null;
    drawerData = null;
    drawerEl.hidden = true;
    playCue('open');
    openDropMap();
    return;
  }
  dropMapOpen = false;
  dropMapEl.hidden = true;
  drawerOpen = type;
  drawerData = data;
  drawerEl.hidden = false;
  if (type !== 'settle') playCue('open');
  resetJoystick();
  moveTarget = null;
  renderDrawer();
  syncHud();
}

function closeDrawer() {
  drawerOpen = null;
  drawerData = null;
  drawerEl.hidden = true;
  if (dropMapOpen) {
    dropMapOpen = false;
    dropMapEl.hidden = true;
  }
  syncHud();
}

function renderDrawer() {
  if (!drawerOpen) return;
  const titles = {
    bag: '随身背包',
    stash: '营地仓库',
    shop: '道具商店',
    sell: '物资收购',
    craft: '便携合成',
    team: '队伍管理',
    heal: '恢复中心',
    map: '选择探险落点',
    settle: '探险结算',
    credits: '素材署名与免责声明',
  };
  let html = `<div class="drawer-head"><span>${titles[drawerOpen] || '菜单'}</span>`;
  html += `<button type="button" class="drawer-close" id="btn-drawer-close">×</button></div>`;
  html += `<div class="drawer-body" id="drawer-body"></div>`;
  drawerEl.innerHTML = html;
  $('btn-drawer-close').addEventListener('click', closeDrawer);
  const body = $('drawer-body');

  if (drawerOpen === 'bag') renderBag(body);
  else if (drawerOpen === 'stash') renderStash(body);
  else if (drawerOpen === 'shop') renderShop(body);
  else if (drawerOpen === 'sell') renderSell(body);
  else if (drawerOpen === 'craft') renderCraft(body);
  else if (drawerOpen === 'team') renderTeam(body);
  else if (drawerOpen === 'heal') renderHeal(body);
  else if (drawerOpen === 'map') renderMap(body);
  else if (drawerOpen === 'settle') renderSettle(body);
  else if (drawerOpen === 'credits') renderCredits(body);
}

function renderBag(body) {
  body.innerHTML = `<div class="note-box">点击伤药/草药/树果可治疗队长，点击回城卷立刻撤离。当前战利品金币：${runGold}</div>`;
  const grid = document.createElement('div');
  grid.className = 'inv-grid';
  for (const [k, info] of Object.entries(ITEMS)) {
    const cnt = state.bag[k] || 0;
    const lootCnt = runLoot[k] || 0;
    if (cnt === 0 && lootCnt === 0 && k !== 'ball' && k !== 'potion') continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot';
    btn.innerHTML = `<span class="ico">${itemIconHtml(k, 24)}</span><span>${info.name}</span><span class="cnt">×${cnt + lootCnt}</span>`;
    btn.addEventListener('click', () => (cnt > 0 ? useBagItem(k) : showToast('战利品需撤离后入库')));
    grid.appendChild(btn);
  }
  body.appendChild(grid);
}

function renderStash(body) {
  body.innerHTML = `<div class="note-box">仓库与背包间点击调拨：左击仓库→取出到背包，下方背包可存回仓库。</div>`;
  const g1 = document.createElement('div');
  g1.className = 'inv-grid';
  for (const [k, info] of Object.entries(ITEMS)) {
    const cnt = state.stash[k] || 0;
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'inv-slot';
    slot.innerHTML = `<span class="ico">${itemIconHtml(k, 24)}</span><span>${info.name}</span><span class="cnt">库${cnt}</span>`;
    slot.addEventListener('click', () => {
      if ((state.stash[k] || 0) <= 0) return;
      addItem(state.stash, k, -1);
      addItem(state.bag, k, 1);
      playCue('pick');
      saveState();
      syncHud();
      renderDrawer();
    });
    g1.appendChild(slot);
  }
  body.appendChild(g1);
  const label = document.createElement('div');
  label.className = 'note-box';
  label.textContent = '随身背包（点击存回仓库）';
  body.appendChild(label);
  const g2 = document.createElement('div');
  g2.className = 'inv-grid';
  for (const [k, info] of Object.entries(ITEMS)) {
    const cnt = state.bag[k] || 0;
    if (cnt <= 0) continue;
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'inv-slot';
    slot.innerHTML = `<span class="ico">${itemIconHtml(k, 24)}</span><span>${info.name}</span><span class="cnt">包${cnt}</span>`;
    slot.addEventListener('click', () => {
      addItem(state.bag, k, -1);
      addItem(state.stash, k, 1);
      playCue('pick');
      saveState();
      syncHud();
      renderDrawer();
    });
    g2.appendChild(slot);
  }
  body.appendChild(g2);
}

function renderShop(body) {
  body.innerHTML = `<div class="note-box">当前金币：${state.gold}（购入物品直接放入背包）</div>`;
  for (const [k, info] of Object.entries(ITEMS)) {
    if (!info.price) continue;
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>${itemIconHtml(k, 18)} ${info.name}</strong><small>${info.desc} · 背包×${state.bag[k] || 0}</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-btn';
    btn.textContent = `买 ${info.price}`;
    btn.addEventListener('click', () => {
      if (state.gold < info.price) return showToast('金币不足');
      state.gold -= info.price;
      addItem(state.bag, k, 1);
      playCue('pick');
      saveState();
      syncHud();
      renderDrawer();
    });
    row.appendChild(btn);
    body.appendChild(row);
  }
}

function renderSell(body) {
  body.innerHTML = `<div class="note-box">收购仓库中的多余物资换取金币。</div>`;
  let any = false;
  for (const [k, info] of Object.entries(ITEMS)) {
    const cnt = state.stash[k] || 0;
    if (!cnt) continue;
    any = true;
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>${itemIconHtml(k, 18)} ${info.name} ×${cnt}</strong><small>单价 ${info.sell} 金币</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-btn ok';
    btn.textContent = `卖 +${info.sell}`;
    btn.addEventListener('click', () => {
      addItem(state.stash, k, -1);
      state.gold += info.sell;
      playCue('pick');
      saveState();
      syncHud();
      renderDrawer();
    });
    row.appendChild(btn);
    body.appendChild(row);
  }
  if (!any) body.innerHTML += `<div class="note-box">仓库暂时空着，快去野外搜刮吧！</div>`;
}

function renderCraft(body) {
  body.innerHTML = `<div class="note-box">使用采集树果或星辉矿合成实用补给。</div>`;
  const recipes = [
    { name: '草药 ×1', cost: { berry: 2 }, gain: 'herb', text: '消耗 树果×2' },
    { name: '超级球 ×1', cost: { gem: 1 }, gain: 'great', text: '消耗 星辉矿×1' },
    { name: '回城卷 ×1', cost: { gem: 1, berry: 1 }, gain: 'scroll', text: '消耗 星辉矿×1 + 树果×1' },
  ];
  for (const r of recipes) {
    const ok = Object.entries(r.cost).every(([k, n]) => (state.stash[k] || 0) >= n);
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>${itemIconHtml(r.gain, 18)} ${r.name}</strong><small>${r.text}</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-btn';
    btn.disabled = !ok;
    btn.textContent = ok ? '合成' : '材料不足';
    btn.addEventListener('click', () => {
      for (const [k, n] of Object.entries(r.cost)) addItem(state.stash, k, -n);
      addItem(state.bag, r.gain, 1);
      playCue('pick');
      saveState();
      syncHud();
      showToast(`已合成 ${r.name}`);
      renderDrawer();
    });
    row.appendChild(btn);
    body.appendChild(row);
  }
}

function renderTeam(body) {
  body.innerHTML = `<div class="note-box">当前出战队伍（${state.team.length}/6），点击设为队长。</div>`;
  state.team.forEach((m, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>${idx === state.activeIdx ? '★ ' : ''}${m.name} Lv.${m.level}</strong><small>HP ${m.hp}/${m.maxHp}</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `row-btn${idx === state.activeIdx ? ' ok' : ''}`;
    btn.textContent = idx === state.activeIdx ? '队长' : '设为队长';
    btn.addEventListener('click', () => {
      state.activeIdx = idx;
      saveState();
      syncHud();
      renderDrawer();
    });
    row.appendChild(btn);
    body.appendChild(row);
  });
}

function renderHeal(body) {
  body.innerHTML = `<div class="settle-big ok">✓ 全队已恢复满血</div>`;
  for (const m of state.team) {
    body.innerHTML += `<div class="row-card"><strong>${m.name} Lv.${m.level}</strong><span>HP ${m.hp}/${m.maxHp}</span></div>`;
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn ok';
  btn.textContent = '返回营地';
  btn.addEventListener('click', closeDrawer);
  body.appendChild(btn);
}

function renderMap(body) {
  const row = document.createElement('div');
  row.className = 'row-card';
  row.innerHTML = `<div><strong>当前时段：${state.night ? '🌙 夜晚' : '☀ 白天'}</strong><small>夜间稀有战利品更高，野怪等级 +2</small></div>`;
  const tbtn = document.createElement('button');
  tbtn.type = 'button';
  tbtn.className = 'row-btn';
  tbtn.textContent = '切换昼夜';
  tbtn.addEventListener('click', () => {
    toggleDayNight();
    renderDrawer();
  });
  row.appendChild(tbtn);
  body.appendChild(row);
  for (const d of DROPS) {
    const card = document.createElement('div');
    card.className = 'row-card';
    card.innerHTML = `<div><strong>${d.name}（风险：${d.risk}）</strong><small>${d.note}</small></div>`;
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'row-btn danger';
    go.textContent = '出发';
    go.addEventListener('click', () => enterField(d));
    card.appendChild(go);
    body.appendChild(card);
  }
}

function renderSettle(body) {
  const s = drawerData || { ok: true, reason: '撤离', gold: 0, loot: {} };
  body.innerHTML = `<div class="settle-big ${s.ok ? 'ok' : 'fail'}">${s.ok ? '✓ ' : '✗ '}${s.reason}</div>`;
  body.innerHTML += `<div class="row-card"><strong>${s.ok ? '带回金币' : '保底金币'}</strong><span>+${s.gold}</span></div>`;
  if (!s.ok && s.lost) {
    body.innerHTML += `<div class="row-card"><strong>遗失金币</strong><span>-${s.lost}</span></div>`;
  }
  const lootEntries = Object.entries(s.loot || {}).filter(([, v]) => v > 0);
  if (lootEntries.length) {
    const txt = lootEntries.map(([k, v]) => `${ITEMS[k]?.name || k}×${v}`).join('，');
    body.innerHTML += `<div class="note-box">入库战利品：${txt}</div>`;
  }
  body.innerHTML += `<div class="note-box">累计：探险 ${state.stats.runs} · 撤离 ${state.stats.extracted} · 胜利 ${state.stats.wins} · 捕获 ${state.stats.caught}</div>`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn ok';
  btn.textContent = '回到营地';
  btn.addEventListener('click', closeDrawer);
  body.appendChild(btn);
}

function renderCredits(body) {
  body.innerHTML = `
    <div class="credits-card">
      <strong>Serene Village - revamped - RPG Tileset [16x16]</strong>
      <div class="credits-meta">作者：LimeZu · 许可：CC BY 4.0（须署名与注明修改）</div>
      <div class="credits-meta">修改说明：当前仓库 aurora/incoming/serene-village/ 保留原包未修改（运行画面暂未接入；如后续接入进行 16×16 切片、调色、缩放或组合排版，将在本说明同步标注修改内容）。</div>
      <div class="credits-links">
        <a href="https://limezu.itch.io/serenevillagerevamped" target="_blank" rel="noopener noreferrer">素材主页</a>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0 许可</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>Free 16x16 Puny World Tileset</strong>
      <div class="credits-meta">作者：Kurt Gabriel Sotelo（Shade / merchant-shade） · 许可：CC0 1.0 Universal</div>
      <div class="credits-meta">说明：仓库 aurora/incoming/puny-world/ 原包未修改备用。</div>
      <div class="credits-links">
        <a href="https://merchant-shade.itch.io/16x16-puny-world" target="_blank" rel="noopener noreferrer">素材主页</a>
        <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 许可</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>Kenney Tiny Town / Tiny Dungeon</strong>
      <div class="credits-meta">作者：Kenney · 许可：CC0 1.0 Universal</div>
      <div class="credits-meta">说明：aurora/open/tiles/ 收录 15 张未修改的 16×16 瓦片（经公开镜像 github.com/shorepine/kenney 获取）。</div>
      <div class="credits-links">
        <a href="https://kenney.nl/assets/tiny-town" target="_blank" rel="noopener noreferrer">Tiny Town</a>
        <a href="https://kenney.nl/assets/tiny-dungeon" target="_blank" rel="noopener noreferrer">Tiny Dungeon</a>
        <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 许可</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>Monster Taming Game Essentials - MyPixelWorld Special Packs #01</strong>
      <div class="credits-meta">作者：scarloxy · 许可：CC BY 4.0（须署名并附许可链接）</div>
      <div class="credits-meta">说明：aurora/freeart/meadow.png（原始 backgrounds/background1.png，640×360 未修改；上游页面标注 No generative AI was used）。</div>
      <div class="credits-links">
        <a href="https://scarloxy.itch.io/mpwsp01" target="_blank" rel="noopener noreferrer">素材主页</a>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0 许可</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>Ninja Adventure Asset Pack（音频与 UI 图标）</strong>
      <div class="credits-meta">作者：Pixel-boy &amp; AAA · 许可：CC0 1.0 Universal（Public Domain）</div>
      <div class="credits-meta">说明：aurora/latest/audio/bgm/ 与 sfx/ 收录的营地/野外/战斗背景音乐、拾取提示与胜利短曲，以及 ui-icons/status/status.png（回城卷图标）；开门音效等部分 SFX 来自 Kenney（CC0 1.0）。</div>
      <div class="credits-links">
        <a href="https://pixel-boy.itch.io/ninja-adventure-asset-pack" target="_blank" rel="noopener noreferrer">Ninja Adventure</a>
        <a href="https://kenney.nl/assets/rpg-audio" target="_blank" rel="noopener noreferrer">Kenney RPG Audio</a>
        <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 许可</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>GBA FireRed / LeafGreen (FRLG) 用户提供图集说明</strong>
      <div class="credits-meta">来源：用户仓库提供（aurora/frlg/ 与 aurora/user-art/frlg/，上游 pret/pokefirered）。</div>
      <div class="credits-meta">版权说明：Pokémon / 宝可梦原版图块、角色形象与商标版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有；仅限个人免费非营利同人演示，如权利方提出要求须立即下架。</div>
      <div class="credits-links">
        <a href="https://github.com/pret/pokefirered" target="_blank" rel="noopener noreferrer">pret/pokefirered</a>
      </div>
    </div>
    <div class="credits-card">
      <strong>用户仓库宝可梦素材来源（aurora/user-art/ 与 latest/items/）</strong>
      <div class="credits-meta">battle-sprites/（初代 151 只正/背动态图与小图标）与 aurora/latest/items/（道具像素图标）：提取自本仓库 main 分支，上游 PokeAPI/sprites（社区素材，原形象版权归 Pokémon 官方所有，非营利同人使用）。</div>
      <div class="credits-meta">pmd/（大地图 8 向行走图）：提取自本仓库 main 分支，上游 PMDCollab/SpriteCollab（CC BY-NC 4.0，署名-非商业性使用）。</div>
      <div class="credits-links">
        <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noopener noreferrer">PokeAPI/sprites</a>
        <a href="https://github.com/PMDCollab/SpriteCollab" target="_blank" rel="noopener noreferrer">PMDCollab</a>
        <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a>
      </div>
    </div>
    <div class="credits-disclaimer">
      <strong>同人免责声明：</strong>本项目《宝可梦搜打撤：翠叶林湾》仅限个人免费游玩与学习演示，严格保持免费非营利，禁止收费、内购、捐助、广告或任何商业用途。Pokémon / 宝可梦及相关名称与形象版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有，本项目与官方无任何关联；如权利方提出要求，将立即配合下架。
    </div>
  `;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn ok';
  btn.textContent = '关闭';
  btn.addEventListener('click', closeDrawer);
  body.appendChild(btn);
}

function getTerrainSnapshot(kind, night) {
  const key = `${kind}-${night ? 1 : 0}`;
  let entry = terrainCache.get(key);
  if (!entry) {
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    entry = { canvas: off, ctx: off.getContext('2d'), last: -1 };
    terrainCache.set(key, entry);
  }
  if (entry.last < 0 || (worldTime < 4 && worldTime - entry.last > 0.35)) {
    entry.ctx.clearRect(0, 0, W, H);
    drawWorld(entry.ctx, kind, 0, night);
    entry.last = worldTime;
  }
  return entry.canvas;
}

function dropTierFromPos(x, y) {
  if (x > 560 && y > 240) return { id: 'west', risk: '高', tier: 'high', note: '稀有遗物区 · 高级野怪' };
  if (y < 210) return { id: 'north', risk: '中', tier: 'mid', note: '林雾坡地 · 进阶战利品' };
  return { id: 'east', risk: '低', tier: 'low', note: '翠叶平地 · 适合收集补给' };
}

function updateDropMapFooter() {
  const d = dropMapState.selected || DROPS[0];
  $('drop-sel-dot').className = `dot ${d.tier || 'low'}`;
  $('drop-sel-name').textContent = d.name;
  $('drop-sel-meta').textContent = `${d.risk}风险 · ${d.note}${state.night ? ' · 夜间等级+2' : ''}`;
  $('btn-map-time').textContent = state.night ? '🌙 夜晚' : '☀ 白天';
  for (const b of dropMapQuickEl.children) {
    b.classList.toggle('is-selected', !d.custom && b.dataset.drop === d.id);
  }
}

function getDropMapViewportSize() {
  const rect = dropMapViewport.getBoundingClientRect();
  const vpW = rect.width || dropMapViewport.clientWidth || gameBox.clientWidth || 390;
  const vpH = rect.height || dropMapViewport.clientHeight || Math.max(260, (gameBox.clientHeight || 844) - 180);
  return { vpW, vpH };
}

function clampDropPan() {
  const { vpW, vpH } = getDropMapViewportSize();
  const mapW = W * dropMapState.scale;
  const mapH = H * dropMapState.scale;
  if (mapW <= vpW) dropMapState.panX = (vpW - mapW) / 2;
  else dropMapState.panX = Math.max(vpW - mapW, Math.min(0, dropMapState.panX));
  if (mapH <= vpH) dropMapState.panY = (vpH - mapH) / 2;
  else dropMapState.panY = Math.max(vpH - mapH, Math.min(0, dropMapState.panY));
}

function focusDropOnMap(d) {
  const { vpW, vpH } = getDropMapViewportSize();
  dropMapState.panX = vpW / 2 - d.x * dropMapState.scale;
  dropMapState.panY = vpH / 2 - d.y * dropMapState.scale;
  clampDropPan();
}

function syncDropMapView() {
  clampDropPan();
  dropMapCanvas.style.width = `${W * dropMapState.scale}px`;
  dropMapCanvas.style.height = `${H * dropMapState.scale}px`;
  dropMapCanvas.style.transform = `translate3d(${dropMapState.panX}px, ${dropMapState.panY}px, 0)`;
  const sel = dropMapState.selected || DROPS[0];
  for (const el of dropMapPinsEl.children) {
    const wx = Number(el.dataset.x);
    const wy = Number(el.dataset.y);
    el.style.left = `${wx * dropMapState.scale + dropMapState.panX}px`;
    el.style.top = `${(wy - 6) * dropMapState.scale + dropMapState.panY}px`;
    if (el.dataset.drop) {
      el.classList.toggle('is-selected', sel.id === el.dataset.drop && !sel.custom);
    }
  }
  updateDropMapFooter();
}

function buildDropMapUI() {
  dropMapPinsEl.innerHTML = '';
  dropMapQuickEl.innerHTML = '';
  for (const d of DROPS) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'dm-pin';
    pin.dataset.drop = d.id;
    pin.dataset.x = String(d.x);
    pin.dataset.y = String(d.y);
    pin.innerHTML = `<i class="dot ${d.tier}"></i><span>${d.name}</span>`;
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      dropMapState.selected = d;
      focusDropOnMap(d);
      syncDropMapView();
      renderDropMapCanvas(true);
    });
    dropMapPinsEl.appendChild(pin);

    const qb = document.createElement('button');
    qb.type = 'button';
    qb.className = 'dm-quick-btn';
    qb.dataset.drop = d.id;
    qb.innerHTML = `<i class="dot ${d.tier}"></i><span>${d.name}</span>`;
    qb.addEventListener('click', () => {
      dropMapState.selected = d;
      focusDropOnMap(d);
      syncDropMapView();
      renderDropMapCanvas(true);
    });
    dropMapQuickEl.appendChild(qb);
  }
  const ext = document.createElement('div');
  ext.className = 'dm-pin is-extract';
  ext.dataset.x = String(extractZone.x);
  ext.dataset.y = String(extractZone.y);
  ext.textContent = '★ 撤离点';
  dropMapPinsEl.appendChild(ext);
}

function renderDropMapCanvas(force = false) {
  if (!dropMapOpen && !force) return;
  dmCtx.imageSmoothingEnabled = false;
  drawWorld(dmCtx, 'field', worldTime, state.night);
  dmCtx.save();
  dmCtx.strokeStyle = '#ffe052';
  dmCtx.fillStyle = 'rgba(255,224,82,0.22)';
  dmCtx.lineWidth = 4;
  dmCtx.beginPath();
  dmCtx.arc(extractZone.x, extractZone.y, extractZone.r, 0, Math.PI * 2);
  dmCtx.fill();
  dmCtx.stroke();
  const sel = dropMapState.selected || DROPS[0];
  const pulse = 18 + Math.sin(worldTime * 5) * 4;
  dmCtx.strokeStyle = '#fffdf8';
  dmCtx.lineWidth = 5;
  dmCtx.beginPath();
  dmCtx.arc(sel.x, sel.y, pulse, 0, Math.PI * 2);
  dmCtx.stroke();
  dmCtx.strokeStyle = '#de3a31';
  dmCtx.lineWidth = 2.5;
  dmCtx.beginPath();
  dmCtx.arc(sel.x, sel.y, pulse, 0, Math.PI * 2);
  dmCtx.stroke();
  dmCtx.fillStyle = '#de3a31';
  dmCtx.beginPath();
  dmCtx.arc(sel.x, sel.y, 6, 0, Math.PI * 2);
  dmCtx.fill();
  dmCtx.restore();
  dropMapState.lastDraw = worldTime;
}

function setDropMapFit() {
  const { vpW, vpH } = getDropMapViewportSize();
  dropMapState.fitMode = true;
  dropMapState.scale = Math.min(vpW / W, vpH / H);
  dropMapState.panX = (vpW - W * dropMapState.scale) / 2;
  dropMapState.panY = (vpH - H * dropMapState.scale) / 2;
  syncDropMapView();
}

function setDropMapZoom(factor) {
  const { vpW, vpH } = getDropMapViewportSize();
  const minS = Math.min(vpW / W, vpH / H);
  const cover = Math.max(vpW / W, vpH / H);
  const maxS = Math.max(2.6, cover * 2.2);
  const cx = (vpW / 2 - dropMapState.panX) / dropMapState.scale;
  const cy = (vpH / 2 - dropMapState.panY) / dropMapState.scale;
  dropMapState.fitMode = false;
  dropMapState.scale = Math.max(minS, Math.min(maxS, dropMapState.scale * factor));
  dropMapState.panX = vpW / 2 - cx * dropMapState.scale;
  dropMapState.panY = vpH / 2 - cy * dropMapState.scale;
  syncDropMapView();
}

function applyDropMapCover() {
  const { vpW, vpH } = getDropMapViewportSize();
  const cover = Math.max(vpW / W, vpH / H);
  dropMapState.fitMode = false;
  dropMapState.scale = cover;
  dropMapState.selected = dropMapState.selected || DROPS[0];
  focusDropOnMap(dropMapState.selected);
  syncDropMapView();
  renderDropMapCanvas(true);
}

function openDropMap() {
  dropMapOpen = true;
  dropMapEl.hidden = false;
  resetJoystick();
  moveTarget = null;
  if (!dropMapPinsEl.children.length) buildDropMapUI();
  void dropMapViewport.offsetHeight;
  applyDropMapCover();
  syncHud();
  requestAnimationFrame(() => {
    if (dropMapOpen && !dropMapState.fitMode) applyDropMapCover();
  });
}

function selectDropAtClient(clientX, clientY) {
  const rect = dropMapViewport.getBoundingClientRect();
  const wx = (clientX - rect.left - dropMapState.panX) / dropMapState.scale;
  const wy = (clientY - rect.top - dropMapState.panY) / dropMapState.scale;
  let near = null;
  let best = 62;
  for (const d of DROPS) {
    const dist = Math.hypot(wx - d.x, wy - d.y);
    if (dist < best) {
      best = dist;
      near = d;
    }
  }
  if (near) {
    dropMapState.selected = near;
  } else {
    const x = Math.round(Math.max(58, Math.min(W - 58, wx)));
    const y = Math.round(Math.max(92, Math.min(410, wy)));
    const meta = dropTierFromPos(x, y);
    dropMapState.selected = { ...meta, name: '选定落点', x, y, custom: true };
  }
  syncDropMapView();
  renderDropMapCanvas(true);
}

function resetJoystick() {
  joyPointerId = null;
  joyVec.x = 0;
  joyVec.y = 0;
  joystickEl.classList.remove('is-active');
  joyKnobEl.style.transform = 'translate(0px, 0px)';
}

function vecToDir(vx, vy) {
  const oct = Math.round((Math.atan2(vx, vy) * 4) / Math.PI);
  return PMD_DIRS[((oct % 8) + 8) % 8];
}

function moveVector() {
  let vx = joyVec.x;
  let vy = joyVec.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;
  const len = Math.hypot(vx, vy);
  return len > 0.08 ? { vx: vx / Math.max(1, len), vy: vy / Math.max(1, len), manual: true } : { vx: 0, vy: 0, manual: false };
}

function update(dt) {
  worldTime += dt;
  if (inBattle || dropMapOpen) {
    if (dropMapOpen && worldTime - dropMapState.lastDraw > 0.35) renderDropMapCanvas();
    return;
  }

  let { vx, vy, manual } = moveVector();
  if (manual) {
    moveTarget = null;
  } else if (moveTarget) {
    const dx = moveTarget.x - player.x;
    const dy = moveTarget.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 6) {
      player.x = moveTarget.x;
      player.y = moveTarget.y;
      moveTarget = null;
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }

  const speed = mode === 'camp' ? 185 : 175;
  player.moving = vx !== 0 || vy !== 0;
  if (player.moving) {
    player.walkDir = vecToDir(vx, vy);
    player.walkTime += dt;
    if (vx < 0) player.dir = -1;
    else if (vx > 0) player.dir = 1;
  }
  const nx = player.x + vx * speed * dt;
  const ny = player.y + vy * speed * dt;
  if (mode === 'camp') {
    const ox = player.x;
    const oy = player.y;
    const res = resolveCampMove(ox, oy, nx, ny);
    player.x = res.x;
    player.y = res.y;
    if (moveTarget && !manual && Math.hypot(player.x - ox, player.y - oy) < 0.2) {
      moveTarget = null;
    }
  } else {
    player.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, nx));
    player.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, ny));
  }

  if (mode === 'camp') {
    const near = nearestFacility();
    for (const btn of campPinsEl.children) {
      btn.classList.toggle('is-near', Boolean(near && btn.dataset.fac === near.id));
    }
    $('btn-touch-act').classList.toggle('is-ready', Boolean(near));
    $('camp-hint').textContent = near
      ? `点「互动」或按 E 进入「${near.label}」`
      : '拖动摇杆或点地移动 · 点击设施打开';
    return;
  }
  $('btn-touch-act').classList.toggle('is-ready', true);

  runTimer -= dt;
  if (runTimer <= 0) return failRun('探险超时');
  if (encounterCd > 0) encounterCd -= dt;

  for (const p of pickups) {
    if (p.opened) continue;
    if (Math.hypot(player.x - p.x, player.y - p.y) < 30) {
      p.opened = true;
      if (p.gold) runGold += p.gold;
      if (p.loot) addItem(p.key === 'potion' ? state.bag : runLoot, p.loot, 1);
      playCue(p.key === 'chest' ? 'open' : 'pick');
      saveState();
      syncHud();
      showToast(
        p.key === 'potion'
          ? `拾取 ${ITEMS[p.loot]?.name || p.loot}`
          : `开启宝箱：+${p.gold}金 ${ITEMS[p.loot]?.name || ''}×1`,
      );
    }
  }

  for (const m of wildMons) {
    if (!m.alive) continue;
    const nx = m.homeX + Math.sin(worldTime * 0.9 + m.phase) * 28;
    const ny = m.homeY + Math.cos(worldTime * 0.7 + m.phase) * 14;
    m.vx = nx - m.x;
    m.vy = ny - m.y;
    m.x = nx;
    m.y = ny;
    if (encounterCd <= 0 && Math.hypot(player.x - m.x, player.y - m.y) < 30) {
      triggerEncounter(m);
      break;
    }
  }

  if (Math.hypot(player.x - extractZone.x, player.y - extractZone.y) < extractZone.r) {
    extractNow('抵达撤离点');
  }
}

function drawMinimap() {
  const mw = miniCanvas.width;
  const mh = miniCanvas.height;
  const sx = mw / W;
  const sy = mh / H;
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, mw, mh);
  mctx.drawImage(getTerrainSnapshot(mode === 'field' ? 'field' : 'camp', state.night), 0, 0, mw, mh);

  if (mode === 'camp') {
    for (const f of FACILITIES) {
      mctx.fillStyle = f.id === 'deploy' ? '#de3a31' : '#fffdf8';
      mctx.strokeStyle = '#1d3152';
      mctx.lineWidth = 1;
      mctx.fillRect(Math.round(f.x * sx - 2.5), Math.round(f.y * sy - 2.5), 5, 5);
      mctx.strokeRect(Math.round(f.x * sx - 2.5), Math.round(f.y * sy - 2.5), 5, 5);
    }
  } else {
    mctx.fillStyle = '#ffe052';
    mctx.beginPath();
    mctx.arc(extractZone.x * sx, extractZone.y * sy, 5, 0, Math.PI * 2);
    mctx.fill();
    for (const p of pickups) {
      if (p.opened) continue;
      mctx.fillStyle = p.key === 'chest' ? '#ff9d2e' : '#ff6b9d';
      mctx.fillRect(Math.round(p.x * sx - 2), Math.round(p.y * sy - 2), 4, 4);
    }
    for (const m of wildMons) {
      if (!m.alive) continue;
      mctx.fillStyle = '#ef4444';
      mctx.fillRect(Math.round(m.x * sx - 2), Math.round(m.y * sy - 2), 4, 4);
    }
  }
  if (cam.viewW < W - 2) {
    mctx.strokeStyle = 'rgba(255,255,255,0.92)';
    mctx.lineWidth = 1.5;
    mctx.strokeRect(cam.x * sx + 0.5, cam.y * sy + 0.5, cam.viewW * sx - 1, cam.viewH * sy - 1);
  }
  mctx.fillStyle = '#ffffff';
  mctx.strokeStyle = '#1d3152';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(player.x * sx, player.y * sy, 3.6, 0, Math.PI * 2);
  mctx.fill();
  mctx.stroke();
}

function drawEnemyHpBar(cx, bottomY, hp, maxHp) {
  const pct = Math.max(0, Math.min(1, maxHp > 0 ? hp / maxHp : 0));
  const bw = Math.max(16, Math.min(28, Math.round(30 / cam.scale)));
  const bh = 4;
  const bx = Math.round(cx - bw / 2);
  const by = Math.max(4, Math.round(bottomY - bh));
  ctx.fillStyle = '#1d3152';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#2d3a4f';
  ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
  const fw = Math.round((bw - 2) * pct);
  if (fw > 0) {
    ctx.fillStyle = pct > 0.5 ? '#4bd865' : pct > 0.25 ? '#f5c644' : '#ef4c43';
    ctx.fillRect(bx + 1, by + 1, fw, bh - 2);
  }
}

function drawPlayerSprite() {
  const h = hero();
  if (!h) return;
  const spriteSize = Math.max(16, Math.min(32, Math.round(29 / cam.scale)));
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 1, Math.round(spriteSize * 0.48), Math.max(3, Math.round(spriteSize * 0.18)), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const drawn = drawWalk(ctx, h.id, player.x, player.y, spriteSize, player.walkDir, player.moving ? player.walkTime : 0);
  if (!drawn) drawMon(ctx, h.id, player.x, player.y, spriteSize, false, worldTime);
}

function render() {
  updateCamera();
  ctx.imageSmoothingEnabled = false;
  drawWorld(ctx, mode, worldTime, state.night);

  if (moveTarget) {
    const r = 6 + Math.sin(worldTime * 8) * 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,248,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moveTarget.x, moveTarget.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (mode === 'camp') {
    syncCampPins();
  } else {
    const pulse = 0.55 + Math.sin(worldTime * 4) * 0.2;
    ctx.save();
    ctx.strokeStyle = `rgba(255,224,82,${pulse})`;
    ctx.fillStyle = 'rgba(255,224,82,0.2)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(extractZone.x, extractZone.y, extractZone.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1d3152';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('撤离点', extractZone.x, extractZone.y + 4);
    ctx.restore();

    for (const p of pickups) {
      if (p.opened && p.key === 'potion') continue;
      const key = p.opened ? 'chest-open' : p.key;
      const sz = 28;
      if (!drawTile(ctx, key, Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz) && !p.opened) {
        ctx.fillStyle = p.key === 'chest' ? '#d98a2b' : '#d93f32';
        ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
      }
    }
    const wildSize = Math.max(16, Math.min(32, Math.round(29 / cam.scale)));
    for (const m of wildMons) {
      if (!m.alive) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 1, Math.round(wildSize * 0.46), Math.max(3, Math.round(wildSize * 0.18)), 0, 0, Math.PI * 2);
      ctx.fill();
      const dir = Math.hypot(m.vx, m.vy) > 0.01 ? vecToDir(m.vx, m.vy) : 'down';
      const ok = drawWalk(ctx, m.id, m.x, m.y, wildSize, dir, worldTime + m.phase);
      if (!ok) drawMon(ctx, m.id, m.x, m.y, wildSize, false, worldTime + m.phase);
      drawEnemyHpBar(m.x, m.y - wildSize - 3, m.hp, m.maxHp);
    }
  }
  drawPlayerSprite();
  drawMinimap();
}

let hudTick = 0;
function loop(now) {
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;
  update(dt);
  render();
  hudTick += dt;
  if (mode === 'field' && hudTick >= 0.25) {
    hudTick = 0;
    syncHud();
  }
  requestAnimationFrame(loop);
}

function bindEvents() {
  $('btn-camp-time').addEventListener('click', toggleDayNight);
  $('btn-field-time').addEventListener('click', toggleDayNight);
  $('btn-camp-music').addEventListener('click', toggleMusic);
  $('btn-field-music').addEventListener('click', toggleMusic);
  $('btn-camp-credits')?.addEventListener('click', () => openDrawer('credits'));
  $('btn-camp-credits-q')?.addEventListener('click', () => openDrawer('credits'));
  $('btn-field-credits')?.addEventListener('click', () => openDrawer('credits'));
  $('btn-deploy').addEventListener('click', () => openDrawer('map'));
  $('btn-field-bag').addEventListener('click', () => openDrawer('bag'));
  $('btn-extract').addEventListener('click', () => extractNow('主动撤离'));

  $('btn-map-close').addEventListener('click', closeDrawer);
  $('btn-map-time').addEventListener('click', () => {
    toggleDayNight();
    renderDropMapCanvas(true);
    updateDropMapFooter();
  });
  $('btn-map-zin').addEventListener('click', () => setDropMapZoom(1.25));
  $('btn-map-zout').addEventListener('click', () => setDropMapZoom(0.8));
  $('btn-map-fit').addEventListener('click', setDropMapFit);
  $('btn-drop-confirm').addEventListener('click', () => enterField(dropMapState.selected || DROPS[0]));

  canvas.addEventListener('pointerdown', (e) => {
    if (inBattle || dropMapOpen || drawerOpen) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = screenToWorld(e.clientX, e.clientY);
    moveTarget = {
      x: Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, pt.x)),
      y: Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, pt.y)),
    };
  });

  for (const el of document.querySelectorAll('[data-open]')) {
    el.addEventListener('click', () => handleFacility(el.dataset.open));
  }

  const doInteract = () => {
    if (inBattle) return;
    if (mode === 'camp') {
      const f = nearestFacility();
      if (f) handleFacility(f.id);
    } else if (drawerOpen === 'bag') {
      closeDrawer();
    } else {
      openDrawer('bag');
    }
  };
  $('btn-touch-act').addEventListener('click', doInteract);

  const updateJoy = (clientX, clientY) => {
    const rect = joystickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(18, rect.width * 0.31);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const nx = d > 0 ? dx / d : 0;
    const ny = d > 0 ? dy / d : 0;
    joyKnobEl.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
    const mag = clamped / maxR;
    joyVec.x = mag > 0.12 ? nx * mag : 0;
    joyVec.y = mag > 0.12 ? ny * mag : 0;
  };
  joystickEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyPointerId = e.pointerId;
    joystickEl.classList.add('is-active');
    safeCapture(joystickEl, e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joystickEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });
  const endJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoystick();
  };
  joystickEl.addEventListener('pointerup', endJoy);
  joystickEl.addEventListener('pointercancel', endJoy);

  dropMapViewport.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.dm-pin, .dm-zoom-tools')) return;
    dropMapState.pointerId = e.pointerId;
    dropMapState.startX = e.clientX;
    dropMapState.startY = e.clientY;
    dropMapState.startPanX = dropMapState.panX;
    dropMapState.startPanY = dropMapState.panY;
    dropMapState.moved = false;
    dropMapViewport.classList.add('is-dragging');
    safeCapture(dropMapViewport, e.pointerId);
  });
  dropMapViewport.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dropMapState.pointerId) return;
    const dx = e.clientX - dropMapState.startX;
    const dy = e.clientY - dropMapState.startY;
    if (Math.hypot(dx, dy) > 6) dropMapState.moved = true;
    dropMapState.panX = dropMapState.startPanX + dx;
    dropMapState.panY = dropMapState.startPanY + dy;
    syncDropMapView();
  });
  const endMapDrag = (e) => {
    if (e.pointerId !== dropMapState.pointerId) return;
    dropMapViewport.classList.remove('is-dragging');
    dropMapState.pointerId = null;
    if (!dropMapState.moved) selectDropAtClient(e.clientX, e.clientY);
  };
  dropMapViewport.addEventListener('pointerup', endMapDrag);
  dropMapViewport.addEventListener('pointercancel', () => {
    dropMapViewport.classList.remove('is-dragging');
    dropMapState.pointerId = null;
  });

  window.addEventListener('resize', () => {
    updateCamera();
    if (mode === 'camp') syncCampPins();
    if (dropMapOpen) {
      if (dropMapState.fitMode) setDropMapFit();
      else {
        const { vpW, vpH } = getDropMapViewportSize();
        const cover = Math.max(vpW / W, vpH / H);
        if (dropMapState.scale < cover) dropMapState.scale = cover;
        syncDropMapView();
      }
    }
  });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (dropMapOpen) {
      if (e.code === 'Escape') closeDrawer();
      if (e.code === 'Enter') enterField(dropMapState.selected || DROPS[0]);
      return;
    }
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') doInteract();
    if (e.code === 'KeyB' && mode === 'field') {
      if (drawerOpen === 'bag') closeDrawer();
      else openDrawer('bag');
    }
    if (e.code === 'Escape' && drawerOpen) closeDrawer();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    resetJoystick();
  });
}

updateCamera();
buildCampPins();
bindEvents();
syncHud();
requestAnimationFrame(loop);
