import { getMonMeta, names } from './mon.js';
import { itemUrl, playCue, playScene } from './media.js';
import { isRaid28Active, isRaid28InProgress, openRaid28Map } from './raid28.js';
import { TIERS, canEnter, getTier, teamAverage } from './tiers33.js';
import {
  bootOnline,
  configureOnline,
  copyRoomCode,
  createRoom,
  enterOfflineMode,
  flushCloudSaveIfNeeded,
  getLocalRoomReady,
  getOnlineSnapshot,
  getRoomTierRank,
  isRoomHost,
  joinRoom,
  leaveRoom,
  normalizeRoomCode,
  online,
  pullCloudSaveAfterTrade,
  queueCloudSave,
  refreshCloudSave,
  requestRoomTrade,
  resolveSaveConflict,
  retryOnlineConnect,
  setLocalRoomPhase,
  setRoomReady,
  setRoomTierRank,
  submitNickname,
  syncRoomAvgLevel,
  validateNickname,
} from './online29.js';
import { createTradeController, renderTradeDrawer } from './trade36.js';

const home32Modules = import.meta.glob('./home32.js', { eager: true });
const home32Mod = home32Modules['./home32.js'] || null;
const openHomeFn = typeof home32Mod?.openHome === 'function' ? home32Mod.openHome : null;

const debug38Modules = import.meta.glob('./debug38.js', { eager: true });
const debug38Mod = debug38Modules['./debug38.js'] || null;
const debug38Obj = debug38Mod?.debug38 || null;
const setupDebugFn = typeof debug38Mod?.setupDebug === 'function' ? debug38Mod.setupDebug : null;

function isDebugActive() {
  return Boolean(debug38Obj?.active);
}

function isDebugModalOpen() {
  if (debug38Obj?.isOpen) return true;
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('#d38-mask:not([hidden]), .d38-mask:not([hidden]), [data-debug-modal]:not([hidden])'));
}
import icoCoin from './latest/ui-icons/ui/coin.png';
import icoHeal from './latest/ui-icons/ui/heal.png';
import icoShop from './latest/ui-icons/ui/money-bag.png';
import icoStash from './latest/ui-icons/ui/chest.png';
import icoTeam from './latest/ui-icons/ui/star.png';
import icoCraft from './latest/ui-icons/ui/key.png';
import icoTime from './latest/ui-icons/ui/hourglass.png';
import icoDeploy from './latest/ui-icons/ui/compass.png';
import icoCredits from './latest/ui-icons/ui/shield.png';
import icoBag from './latest/ui-icons/ui/backpack.png';

const UI_ICONS = Object.freeze({
  coin: icoCoin,
  heal: icoHeal,
  shop: icoShop,
  stash: icoStash,
  team: icoTeam,
  sell: icoCoin,
  craft: icoCraft,
  time: icoTime,
  deploy: icoDeploy,
  credits: icoCredits,
  bag: icoBag,
});

function uiIconHtml(key, size = 14) {
  const url = UI_ICONS[key];
  if (!url) return '';
  return `<img class="ui-ico" src="${url}" alt="" width="${size}" height="${size}" />`;
}

function hydrateUiIcons() {
  for (const img of document.querySelectorAll('img[data-ui-ico]')) {
    const url = UI_ICONS[img.dataset.uiIco];
    if (url) img.src = url;
  }
}

const LEGACY_SAVE_KEY = 'poke-escape-aurora-v1';
const LEGACY_BACKUP_KEY = 'poke-escape-aurora-v1-backup';
const SAVE_KEY = 'poke-escape-aurora-r28-v1';
const RAID_GUARD_KEY = 'poke-escape-aurora-r28-guard-v1';
const RESCUE_COOLDOWN_MS = 30 * 60 * 1000;
const RESCUE_SPECIES = Object.freeze([
  { slot: 10, dexId: 19, name: '小拉达' },
  { slot: 3, dexId: 16, name: '波波' },
  { slot: 5, dexId: 10, name: '绿毛虫' },
]);
let interruptedRaidNotice = false;

const ITEMS = {
  ball: { name: '精灵球', price: 25, sell: 10, desc: '战斗捕获野怪' },
  great: { name: '超级球', price: 55, sell: 24, desc: '更高捕获率' },
  potion: { name: '伤药', price: 20, sell: 8, desc: '回复 24 HP', heal: 24 },
  herb: { name: '草药', price: 32, sell: 14, desc: '回复 40 HP', heal: 40 },
  berry: { name: '树果', price: 0, sell: 18, desc: '回复 14 HP', heal: 14 },
  gem: { name: '星辉矿', price: 0, sell: 45, desc: '高价战利品' },
  relic: { name: '林湾遗物', price: 0, sell: 80, desc: '稀有战利品' },
};

function makeMon(id, level = 5) {
  const maxHp = 28 + level * 4 + (id === 0 ? 4 : id === 2 ? 6 : 2);
  return { id, name: names[id] || `精灵${id}`, level, hp: maxHp, maxHp };
}

function defaultState() {
  return {
    gold: 120,
    night: false,
    stash: { ball: 6, great: 2, potion: 4, herb: 1, berry: 2, gem: 0, relic: 0 },
    bag: { ball: 4, great: 1, potion: 2, herb: 0, berry: 0, gem: 0, relic: 0 },
    team: [makeMon(0, 5), makeMon(2, 4)],
    box: [],
    activeIdx: 0,
    lastRescueAt: 0,
    lastRescueGiftAt: 0,
    stats: { runs: 0, wins: 0, caught: 0, extracted: 0, validExtracts: 0, advExtracts: 0, masterExtracts: 0, rescues: 0 },
  };
}

function backupLegacySave() {
  try {
    const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacy && !localStorage.getItem(LEGACY_BACKUP_KEY)) {
      localStorage.setItem(LEGACY_BACKUP_KEY, legacy);
    }
    return legacy;
  } catch {
    return null;
  }
}

function cloneJsonValue(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(cloneJsonValue);
  const out = {};
  for (const [k, val] of Object.entries(v)) {
    if (val === undefined) continue;
    out[k] = cloneJsonValue(val);
  }
  return out;
}

function stripRemovedItemsFromMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return map;
  if (!Object.prototype.hasOwnProperty.call(map, 'scroll')) return map;
  const copy = { ...map };
  delete copy.scroll;
  return copy;
}

function stripRemovedItemsFromSave(saveObj) {
  if (!saveObj || typeof saveObj !== 'object' || Array.isArray(saveObj)) return saveObj;
  const bag = stripRemovedItemsFromMap(saveObj.bag);
  const stash = stripRemovedItemsFromMap(saveObj.stash);
  if (bag === saveObj.bag && stash === saveObj.stash) return saveObj;
  return { ...saveObj, bag, stash };
}

function normalizeItemMap(raw, fallback) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const out = { ...fallback };
    delete out.scroll;
    return out;
  }
  const out = {};
  for (const k of Object.keys(fallback)) {
    if (k === 'scroll') continue;
    out[k] = 0;
  }
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'scroll') continue;
    if (Number.isFinite(v)) out[k] = Math.max(0, Math.floor(v));
  }
  return out;
}

function normalizeMonEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const mon = cloneJsonValue(raw);
  const level = Number.isFinite(mon.level) ? Math.max(1, Math.floor(mon.level)) : 5;
  const id = Number.isFinite(mon.id) ? Math.max(0, Math.floor(mon.id)) : 0;
  const maxHp = Number.isFinite(mon.maxHp) && mon.maxHp > 0 ? Math.round(mon.maxHp) : (28 + level * 4);
  const hp = Number.isFinite(mon.hp) ? Math.max(0, Math.min(maxHp, Math.round(mon.hp))) : maxHp;
  mon.id = id;
  mon.level = level;
  mon.maxHp = maxHp;
  mon.hp = hp;
  if (!mon.name || typeof mon.name !== 'string') mon.name = names[id] || `精灵${id}`;
  if (mon.isRescuePokemon || mon.rescued) {
    mon.isRescuePokemon = true;
    mon.rescued = true;
    mon.unsellable = true;
    mon.noTrade = true;
    mon.noBreed = true;
    mon.fertility = 0;
  }
  return mon;
}

function normalizeMonList(rawList, fallbackList) {
  if (!Array.isArray(rawList)) return fallbackList.map((m) => cloneJsonValue(m));
  return rawList.map(normalizeMonEntry).filter(Boolean);
}

function normalizeStats(raw, fallback) {
  const out = { ...fallback };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (Number.isFinite(v)) out[k] = Math.max(0, Math.floor(v));
    }
  }
  return out;
}

function normalizeStateObj(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return d;
  const team = normalizeMonList(s.team, d.team);
  const box = normalizeMonList(s.box, []);
  const rawIdx = Number.isInteger(s.activeIdx) ? Math.max(0, s.activeIdx) : 0;
  const out = {
    gold: Number.isFinite(s.gold) ? Math.max(0, Math.floor(s.gold)) : d.gold,
    night: Boolean(s.night),
    stash: normalizeItemMap(s.stash, d.stash),
    bag: normalizeItemMap(s.bag, d.bag),
    team,
    box,
    activeIdx: team.length > 0 && rawIdx < team.length ? rawIdx : 0,
    lastRescueAt: Number.isFinite(s.lastRescueAt) ? Math.max(0, s.lastRescueAt) : 0,
    lastRescueGiftAt: Number.isFinite(s.lastRescueGiftAt) ? Math.max(0, s.lastRescueGiftAt) : 0,
    stats: normalizeStats(s.stats, d.stats),
  };
  if (s.home32 !== undefined && s.home32 !== null && typeof s.home32 === 'object' && !Array.isArray(s.home32)) {
    out.home32 = cloneJsonValue(s.home32);
  }
  if (Array.isArray(s.badges)) {
    out.badges = cloneJsonValue(s.badges);
  }
  if (Array.isArray(s.badgeRecords)) {
    out.badgeRecords = cloneJsonValue(s.badgeRecords);
  }
  return out;
}

function loadState() {
  const legacyRaw = backupLegacySave();
  try {
    const guardRaw = localStorage.getItem(RAID_GUARD_KEY);
    if (guardRaw) {
      const guard = JSON.parse(guardRaw);
      localStorage.removeItem(RAID_GUARD_KEY);
      if (guard && guard.active && guard.preCamp) {
        const restored = normalizeStateObj(guard.preCamp);
        localStorage.setItem(SAVE_KEY, JSON.stringify(restored));
        interruptedRaidNotice = true;
        return restored;
      }
    }
    const raw = localStorage.getItem(SAVE_KEY) || legacyRaw;
    if (!raw) return defaultState();
    return normalizeStateObj(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

const state = loadState();
if (state.team.length > 0 && state.activeIdx >= state.team.length) state.activeIdx = 0;

function getLocalCampSaveRaw() {
  try {
    return localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
  } catch {
    return null;
  }
}

function applyServerCampSave(serverSave) {
  if (isDebugActive() || isRaid28InProgress()) return state;
  const normalized = normalizeStateObj(serverSave);
  if (normalized.team.length > 0 && normalized.activeIdx >= normalized.team.length) {
    normalized.activeIdx = 0;
  }
  let prevJson = '';
  let nextJson = '';
  try {
    prevJson = JSON.stringify(state);
    nextJson = JSON.stringify(normalized);
  } catch {
    prevJson = 'a';
    nextJson = 'b';
  }
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, normalized);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
  syncCampAvgLevel();
  syncHud();
  if (!isRaid28Active() && !isRaid28InProgress() && !inBattle) {
    if (prevJson !== nextJson) reopenPrimaryHome();
    else ensurePrimaryHome();
  }
  if (drawerOpen && drawerOpen !== 'online') renderDrawer();
  else if (drawerOpen === 'online') updateOnlineDrawerInPlace();
  return state;
}

function commitCampSave(snapshot = state, cloudOpts = undefined) {
  if (isDebugActive()) return;
  let toSave = snapshot;
  if (snapshot && typeof snapshot === 'object' && snapshot !== state) {
    const patch = {};
    if (
      !Object.prototype.hasOwnProperty.call(snapshot, 'home32') &&
      state.home32 !== undefined &&
      state.home32 !== null &&
      typeof state.home32 === 'object' &&
      !Array.isArray(state.home32)
    ) {
      patch.home32 = cloneJsonValue(state.home32);
    }
    if (!Object.prototype.hasOwnProperty.call(snapshot, 'badges') && Array.isArray(state.badges)) {
      patch.badges = cloneJsonValue(state.badges);
    }
    if (!Object.prototype.hasOwnProperty.call(snapshot, 'badgeRecords') && Array.isArray(state.badgeRecords)) {
      patch.badgeRecords = cloneJsonValue(state.badgeRecords);
    }
    if (Object.keys(patch).length > 0) {
      toSave = { ...snapshot, ...patch };
    }
  }
  toSave = stripRemovedItemsFromSave(toSave);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
  } catch {
    // ignore storage quota errors
  }
  if (!isRaid28InProgress()) {
    syncCampAvgLevel();
    queueCloudSave(toSave, cloudOpts);
  }
}

function saveState() {
  // Never overwrite formal save in debug sandbox or mid-raid!
  if (isDebugActive() || isRaid28InProgress()) return;
  commitCampSave(state);
}

const $ = (id) => document.getElementById(id);
const stageEl = $('stage');
const homeFallbackEl = $('home-fallback');
const homeFbDescEl = $('home-fb-desc');
const homeFbRescueEl = $('home-fb-rescue');
const cloudChipEl = $('cloud-status-chip');
const debugBannerEl = $('debug-mode-banner');
const debugBannerTxtEl = $('debug-banner-txt');
const drawerMaskEl = $('drawer-mask');
const toastEl = $('toast');
const drawerEl = $('drawer');

let musicOn = false;
let mode = 'camp';
let drawerOpen = null;
let inBattle = false;
let toastTimer = null;
let homeSession = null;
let isMountingHome = false;
let pendingHomeMountSave = false;
let lastDebugActive = isDebugActive();

function hero() {
  return state.team[state.activeIdx] || state.team[0];
}

function isHomeBuildingPlaced(buildingId) {
  const placements = state.home32?.placements;
  if (!Array.isArray(placements)) return false;
  return placements.some((p) => p && p.buildingId === buildingId);
}

function isHomeInputBlocked() {
  if (inBattle || isRaid28Active() || isRaid28InProgress()) return true;
  if (drawerOpen) return true;
  if (isOnlineModalOpen()) return true;
  if (isDebugModalOpen()) return true;
  return false;
}

function showToast(msg, ms = 1800) {
  if (!toastEl) return;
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
  return 'camp';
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
    return `<img class="item-icon" src="${url}" alt="${name}" width="${size}" height="${size}" />`;
  }
  return '';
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
  refreshPrimaryHome();
  showToast(state.night ? '已切换至夜晚' : '已切换至白天');
}

function addItem(target, key, delta) {
  target[key] = Math.max(0, (target[key] || 0) + delta);
}

function syncDebugBanner() {
  if (!debugBannerEl) return;
  const active = isDebugActive();
  const hasExternalBadge = typeof document !== 'undefined' && Boolean(document.getElementById('d38-badge'));
  debugBannerEl.hidden = !active || hasExternalBadge;
  if (!active || hasExternalBadge) return;
  const flags = [];
  if (debug38Obj?.invincible) flags.push('无敌');
  if (debug38Obj?.oneHit) flags.push('一击必杀');
  if (debugBannerTxtEl) {
    debugBannerTxtEl.textContent = `调试沙盒 · 不保存 / 不联网${flags.length ? ` · ${flags.join('/')}` : ''}`;
  }
}

function syncFallbackUI() {
  if (!homeFallbackEl) return;
  const showFallback = !openHomeFn && !isRaid28Active() && !isRaid28InProgress() && !inBattle;
  homeFallbackEl.hidden = !showFallback;
  if (!showFallback) return;
  const h = hero();
  const teamAlive = hasAliveTeamMon();
  if (homeFbDescEl) {
    homeFbDescEl.textContent = '家园画布模块暂未就绪，已禁用旧版固定大厅；仍可直达以下功能。';
  }
  if (homeFbRescueEl) {
    homeFbRescueEl.hidden = teamAlive;
    homeFbRescueEl.textContent = !h
      ? '当前无可用精灵（0/0）· 点击进入紧急救助台'
      : `出战队伍全部濒死（${h.name} 0/${h.maxHp}）· 点击免费恢复或救助`;
  }
}

function closePrimaryHome() {
  if (homeSession) {
    const prev = homeSession;
    homeSession = null;
    try {
      prev.close?.(false);
    } catch {
      // ignore close errors
    }
  }
  if (homeFallbackEl) homeFallbackEl.hidden = true;
}

function refreshPrimaryHome() {
  syncDebugBanner();
  if (isRaid28Active() || isRaid28InProgress() || inBattle) return;
  if (homeSession && typeof homeSession.refresh === 'function') {
    try {
      homeSession.refresh();
    } catch {
      // ignore refresh error
    }
  }
  syncFallbackUI();
}

function handleHomeSave() {
  if (isDebugActive()) {
    syncHud();
    return;
  }
  if (isRaid28InProgress()) return;
  if (isMountingHome) {
    pendingHomeMountSave = true;
    return;
  }
  commitCampSave(state);
  syncHud();
}

function ensurePrimaryHome({ forceReopen = false } = {}) {
  if (isRaid28Active() || isRaid28InProgress() || inBattle) return null;
  if (isMountingHome) return homeSession;
  if (homeSession && !forceReopen) {
    refreshPrimaryHome();
    return homeSession;
  }
  if (forceReopen && homeSession) {
    closePrimaryHome();
  }
  if (typeof openHomeFn !== 'function') {
    syncFallbackUI();
    return null;
  }
  if (homeFallbackEl) homeFallbackEl.hidden = true;
  isMountingHome = true;
  pendingHomeMountSave = false;
  let beforeJson = '';
  try {
    beforeJson = JSON.stringify(state);
  } catch {
    beforeJson = '';
  }
  try {
    const session = openHomeFn({
      state,
      save: handleHomeSave,
      toast: (msg, ms) => showToast(msg, ms),
      primary: true,
      onAction: (id) => handleHomeAction(id),
      isBlocked: () => isHomeInputBlocked(),
    });
    homeSession = session || null;
  } finally {
    isMountingHome = false;
  }
  if (pendingHomeMountSave && !isDebugActive() && !isRaid28InProgress()) {
    pendingHomeMountSave = false;
    let afterJson = '';
    try {
      afterJson = JSON.stringify(state);
    } catch {
      afterJson = beforeJson;
    }
    if (afterJson !== beforeJson) {
      queueMicrotask(() => {
        if (!isDebugActive() && !isRaid28InProgress()) {
          commitCampSave(state);
          syncHud();
        }
      });
    }
  }
  syncDebugBanner();
  return homeSession;
}

function reopenPrimaryHome() {
  return ensurePrimaryHome({ forceReopen: true });
}

function handleHomeAction(id) {
  if (inBattle || isRaid28Active() || isRaid28InProgress()) return;
  if (id === 'go' || id === 'deploy' || id === 'map') {
    launchRaid28();
    return;
  }
  if (id === 'online') {
    if (isDebugActive()) {
      showToast('调试沙盒为纯单机模式，已隔离联机与交易（退出调试后恢复）', 2600);
      return;
    }
    openDrawer('online');
    return;
  }
  if (id === 'trade') {
    if (isDebugActive()) {
      showToast('调试沙盒为纯单机模式，已隔离队友交易', 2600);
      return;
    }
    openTradeWith('');
    return;
  }
  if (id === 'team') {
    openDrawer('team');
    return;
  }
  if (id === 'stash') {
    openDrawer('stash');
    return;
  }
  if (id === 'bag') {
    openDrawer('bag');
    return;
  }
  if (id === 'options') {
    openDrawer('options');
    return;
  }
  if (id === 'rescue') {
    if (!hasAliveTeamMon()) openDrawer('rescue');
    else openDrawer('team');
    return;
  }
  if (id === 'debug') {
    openDebugMenu();
    return;
  }
  if (id === 'time') {
    toggleDayNight();
    return;
  }
  if (id === 'music') {
    toggleMusic();
    return;
  }
  if (id === 'credits') {
    openDrawer('credits');
    return;
  }
  if (id === 'shop') {
    if (!isHomeBuildingPlaced('merchant_akai')) {
      showToast('请先在家园建造「护林员·阿凯（补给棚）」后再使用商店', 2600);
      return;
    }
    openDrawer('shop');
    return;
  }
  if (id === 'sell') {
    if (!isHomeBuildingPlaced('merchant_mei')) {
      showToast('请先在家园建造「古董收藏家·梅姨」后再使用收购', 2600);
      return;
    }
    openDrawer('sell');
    return;
  }
  if (id === 'craft') {
    if (!isHomeBuildingPlaced('workshop')) {
      showToast('请先在家园建造「精灵球与战术工坊」后再使用合成', 2600);
      return;
    }
    openDrawer('craft');
    return;
  }
  if (id === 'heal') {
    const rs = getRescueStatus();
    if (!isHomeBuildingPlaced('pokemon_center')) {
      if (rs.teamAlive === 0) {
        showToast('治疗站尚未建造，已为你打开紧急救助台');
        openDrawer('rescue');
      } else {
        showToast('请先在家园建造「宝可梦治疗站」后再使用治疗服务', 2600);
      }
      return;
    }
    if (rs.needsFreeRescueMon) {
      showToast('当前无可出战精灵（派驻宠已受保护），已打开紧急救助台');
      openDrawer('rescue');
      return;
    }
    const res = recoverOrHealRoster();
    if (res.ok) {
      if (res.retrievedMon) {
        showToast(`已取回备用精灵「${res.retrievedMon.name}」并恢复全员满血（派驻宠受保护）`);
      } else {
        showToast(res.stationedCount > 0 ? '全队与待命箱已恢复满血（派驻宠已受保护）' : '全队与待命箱精灵已恢复满血');
      }
      openDrawer('heal', res);
      return;
    }
    openDrawer('rescue');
  }
}

function openDebugMenu() {
  if (!setupDebugFn || !debug38Obj || typeof debug38Obj.open !== 'function') {
    showToast('调试模块（debug38.js）尚未就绪', 2400);
    return;
  }
  if (!isDebugActive() && online.code) {
    showToast('请先退出联机房间后再开启调试沙盒', 2600);
    return;
  }
  if (!isDebugActive() && isTradeLocked()) {
    showToast('请先完成或取消当前交易后再开启调试沙盒', 2600);
    return;
  }
  closeDrawer();
  debug38Obj.open();
}

function handleDebugChange() {
  const active = isDebugActive();
  const toggled = active !== lastDebugActive;
  lastDebugActive = active;
  if (active && (drawerOpen === 'online' || drawerOpen === 'trade')) {
    closeDrawer();
  }
  syncDebugBanner();
  syncOnlineChrome();
  syncHud();
  if (toggled) {
    if (!isRaid28Active() && !isRaid28InProgress() && !inBattle) {
      reopenPrimaryHome();
    }
  } else {
    refreshPrimaryHome();
  }
  if (drawerOpen === 'options') renderDrawer();
}

let rescueInFlight = false;

function syncHud() {
  if (stageEl) stageEl.dataset.mode = 'home';
  syncDebugBanner();
  syncFallbackUI();
  if (homeSession && typeof homeSession.refresh === 'function' && !isMountingHome && !isRaid28Active() && !isRaid28InProgress() && !inBattle) {
    // Only lightweight refresh when HUD state changes
    try {
      homeSession.refresh();
    } catch {
      // ignore
    }
  }
}

function useBagItem(key) {
  if ((state.bag[key] || 0) <= 0) return;
  const info = ITEMS[key];
  if (!info) return;
  if (info.heal) {
    const h = hero();
    if (!h) return showToast('当前无可用精灵');
    if (h.hp >= h.maxHp) return showToast('当前体力已满');
    addItem(state.bag, key, -1);
    h.hp = Math.min(h.maxHp, h.hp + info.heal);
    playCue('pick');
    saveState();
    syncHud();
    showToast(`${h.name} 回复了 ${info.heal} HP`);
    if (drawerOpen === 'bag') renderDrawer();
  }
}

function enterField() {
  launchRaid28();
}

function getMonKeySafe(mon) {
  if (!mon || typeof mon !== 'object') return '';
  return mon.instanceId || mon.uid || '';
}

function getStationedWorkerKeys(s = state) {
  const keys = new Set();
  const fw = s?.home32?.facilityWorkers;
  if (!fw || typeof fw !== 'object' || Array.isArray(fw)) return keys;
  for (const list of Object.values(fw)) {
    if (!Array.isArray(list)) continue;
    for (const k of list) {
      if (typeof k === 'string' && k) keys.add(k);
    }
  }
  return keys;
}

function isMonStationed(mon, workerKeys = getStationedWorkerKeys()) {
  const key = getMonKeySafe(mon);
  return Boolean(key && workerKeys.has(key));
}

function getFreeBoxIndices(s = state) {
  const workerKeys = getStationedWorkerKeys(s);
  const free = [];
  for (let i = 0; i < s.box.length; i++) {
    const m = s.box[i];
    if (m && !isMonStationed(m, workerKeys)) free.push(i);
  }
  return free;
}

function hasAliveTeamMon(s = state) {
  return s.team.some((m) => m && m.hp > 0);
}

function totalAliveMons() {
  return state.team.filter((m) => m && m.hp > 0).length + state.box.filter((m) => m && m.hp > 0).length;
}

function healMonToFull(m) {
  if (!m || typeof m !== 'object') return;
  const lv = Number.isFinite(m.level) ? Math.max(1, Math.floor(m.level)) : 5;
  if (!Number.isFinite(m.maxHp) || m.maxHp <= 0) m.maxHp = 28 + lv * 4;
  m.hp = Math.round(m.maxHp);
}

function getRescueStatus() {
  const alive = totalAliveMons();
  const teamCount = state.team.length;
  const teamAlive = state.team.filter((m) => m && m.hp > 0).length;
  const freeBoxIndices = getFreeBoxIndices(state);
  const stationedBoxCount = Math.max(0, state.box.length - freeBoxIndices.length);
  const lastGiftAt = Math.max(state.lastRescueGiftAt || 0, state.lastRescueAt || 0);
  const cooldownLeftMs = Math.max(0, RESCUE_COOLDOWN_MS - (Date.now() - lastGiftAt));
  const goldOk = (state.gold || 0) < 500;
  const giftEligible = goldOk && cooldownLeftMs <= 0;
  const canRecover = teamCount > 0 || freeBoxIndices.length > 0;
  const needsFreeRescueMon = teamCount === 0 && freeBoxIndices.length === 0;
  // 新救助宠可反复免费保底，不受 30 分钟冷却、金币、剩余物资限制；赠物单独保留原冷却与金币限制
  const exemptLimits = teamCount === 0 || teamAlive === 0;
  return {
    alive,
    teamCount,
    teamAlive,
    freeBoxIndices,
    stationedBoxCount,
    canRecover,
    needsFreeRescueMon,
    exemptLimits,
    goldOk,
    cooldownLeftMs,
    cooldownMin: Math.ceil(cooldownLeftMs / 60000),
    giftGoldOk: goldOk,
    giftCooldownLeftMs: cooldownLeftMs,
    giftCooldownMin: Math.ceil(cooldownLeftMs / 60000),
    giftEligible,
    eligible: teamAlive === 0 && (canRecover || needsFreeRescueMon),
  };
}

function forceCloudSaveAfterRescue(reason = 'rescue') {
  if (isDebugActive()) {
    showToast('调试沙盒模式：已在沙盒内完成恢复/救助（不会写入正式存档或云端）', 2600);
    return;
  }
  commitCampSave(state, { force: true, reason });
  if (isRaid28InProgress()) return;
  const snap = getOnlineSnapshot();
  if (!snap || snap.offlineMode || snap.cloudStatus === 'needs-nick') return;
  if (snap.conflictLocked) {
    showToast('已在本机完成救助，但云存档存在冲突，请处理后再同步', 3400);
    return;
  }
  flushCloudSaveIfNeeded().then((res) => {
    if (res && !res.ok && !isRaid28InProgress()) {
      showToast(`已在本机保存救助结果，云同步待重试（${res.error || '网络异常'}）`, 3000);
    }
  }).catch(() => {
    if (!isRaid28InProgress()) {
      showToast('已在本机保存救助结果，云同步待重试', 2800);
    }
  });
}

function recoverOrHealRoster() {
  if (rescueInFlight || isRaid28InProgress()) return { ok: false, reason: 'busy' };
  const freeBoxIndices = getFreeBoxIndices(state);
  const stationedBoxCount = Math.max(0, state.box.length - freeBoxIndices.length);
  if (state.team.length === 0 && freeBoxIndices.length === 0) {
    return { ok: false, reason: 'no-mon', stationedCount: stationedBoxCount };
  }
  rescueInFlight = true;
  try {
    let retrievedMon = null;
    if (state.team.length === 0 && freeBoxIndices.length > 0) {
      const aliveFreeIdx = freeBoxIndices.find((idx) => state.box[idx] && state.box[idx].hp > 0);
      const pickIdx = aliveFreeIdx !== undefined ? aliveFreeIdx : freeBoxIndices[0];
      const [moved] = state.box.splice(pickIdx, 1);
      if (moved) {
        healMonToFull(moved);
        state.team.push(moved);
        state.activeIdx = 0;
        retrievedMon = moved;
      }
    }
    for (const m of state.team) healMonToFull(m);
    for (const m of state.box) healMonToFull(m);
    if (state.team.length > 0) {
      const cur = state.team[state.activeIdx];
      if (!cur || cur.hp <= 0) {
        const ai = state.team.findIndex((m) => m && m.hp > 0);
        state.activeIdx = ai >= 0 ? ai : 0;
      }
    } else {
      state.activeIdx = 0;
    }
    syncHud();
    forceCloudSaveAfterRescue(retrievedMon ? 'rescue-retrieve' : 'rescue-heal');
    return { ok: true, retrievedMon, stationedCount: stationedBoxCount };
  } finally {
    rescueInFlight = false;
  }
}

function claimFreeRescueMon(sp) {
  if (!sp || rescueInFlight || isRaid28InProgress()) return { ok: false, reason: 'busy' };
  const freeBoxIndices = getFreeBoxIndices(state);
  // 严格幂等防双领：一旦已有出战宠或未派驻备用宠，绝不再发放救助宠
  if (state.team.length > 0) {
    showToast('队伍中已有宝可梦，无需重复领取救助宠');
    syncHud();
    if (drawerOpen === 'rescue') renderDrawer();
    return { ok: false, reason: 'already-has-team' };
  }
  if (freeBoxIndices.length > 0) {
    showToast('待命箱中有可取回的备用精灵，请先点击取回并恢复');
    if (drawerOpen === 'rescue') renderDrawer();
    return { ok: false, reason: 'has-backup' };
  }
  rescueInFlight = true;
  try {
    const mon = makeMon(sp.slot, 5);
    mon.uid = `rescue_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    mon.dexId = sp.dexId;
    mon.name = sp.name;
    mon.ivs = { hp: 8, atk: 8, def: 8, spa: 8, spd: 8, spe: 8 };
    mon.fertility = 0;
    mon.isRescuePokemon = true;
    mon.rescued = true;
    mon.unsellable = true;
    mon.noTrade = true;
    mon.noBreed = true;
    state.team.push(mon);
    state.activeIdx = 0;
    state.stats.rescues = (state.stats.rescues || 0) + 1;
    // 赠物（球×5 + 伤药×3）单独保留原 30 分钟冷却与金币 < 500 限制，防止重复刷物；不改动金币
    const now = Date.now();
    const lastGiftAt = Math.max(state.lastRescueGiftAt || 0, state.lastRescueAt || 0);
    const giftCooldownLeftMs = Math.max(0, RESCUE_COOLDOWN_MS - (now - lastGiftAt));
    const giftGoldOk = (state.gold || 0) < 500;
    const giftGranted = giftGoldOk && giftCooldownLeftMs <= 0;
    if (giftGranted) {
      addItem(state.bag, 'ball', 5);
      addItem(state.bag, 'potion', 3);
      state.lastRescueGiftAt = now;
      state.lastRescueAt = now;
    }
    syncHud();
    forceCloudSaveAfterRescue('rescue-claim');
    showToast(
      giftGranted
        ? `已免费领取基础救助伙伴「${sp.name}」（禁售/禁繁育）并附赠应急包（球×5、伤药×3），已保存并可再次出发`
        : `已免费领取基础救助伙伴「${sp.name}」（禁售/禁繁育；应急赠物冷却中或金币≥500未发放），已保存并可再次出发`,
      3000,
    );
    return { ok: true, mon, giftGranted };
  } finally {
    rescueInFlight = false;
  }
}

let drawerData = null;

function buildRaid28Host(rankOverride = undefined) {
  const rank = strictTierRank(rankOverride) ?? strictTierRank(selectedRaidRank) ?? 1;
  const debugRun = isDebugActive();
  return {
    rank,
    isDebug: debugRun,
    state,
    items: ITEMS,
    makeMon,
    saveState,
    commitCampSave,
    hideCamp() {
      closeDrawer();
      closePrimaryHome();
    },
    showCamp() {
      mode = 'camp';
      if (!isDebugActive()) syncCampAvgLevel();
      ensurePrimaryHome();
      syncHud();
      syncSceneAudio();
      syncOnlineChrome();
      if (!isDebugActive()) tradeCtrl?.onReturnToCamp?.();
    },
    onNoAliveTeam() {
      if (!hasAliveTeamMon()) openDrawer('rescue');
      else {
        showToast('出战队伍无存活精灵，请先恢复或调整队伍');
        openDrawer('team');
      }
    },
    onReturnCamp(summary) {
      if (state.team.length > 0 && state.activeIdx >= state.team.length) state.activeIdx = 0;
      if (!isDebugActive()) {
        commitCampSave(state);
        syncCampAvgLevel();
        if (online.code) {
          setLocalRoomPhase('camp', { ready: false, avgLevel: getMyAvgLevel() });
        }
      }
      ensurePrimaryHome();
      syncHud();
      syncSceneAudio();
      syncOnlineChrome();
      openDrawer('settle', summary);
      if (!isDebugActive()) tradeCtrl?.onReturnToCamp?.();
    },
    toggleNight: toggleDayNight,
    toggleMusic,
    getMusicOn: () => musicOn,
    getCreditsHtml: () => {
      const tmp = document.createElement('div');
      renderCredits(tmp);
      return tmp.innerHTML;
    },
  };
}

function proceedToRaid28Map(rawRank) {
  const debugRun = isDebugActive();
  if (!debugRun && isTradeLocked()) {
    closeTierSelectModal();
    showToast('当前有待处理或交割中的交易，请先处理交易后再出发', 2800);
    openDrawer('trade');
    return false;
  }
  const rank = strictTierRank(rawRank);
  if (rank === null) {
    showToast('请选择有效难度档位（1/2/3）');
    return false;
  }
  const tier = getTier(rank);
  const myAvg = getMyAvgLevel();
  if (!canEnter(state.team, rank)) {
    if (!debugRun) syncCampAvgLevel({ force: true });
    showToast(`我方真实均级 Lv.${formatAvgLevel(myAvg)} 无法进入「${tier.name}」（上限 Lv.${tier.maxLevel}）`, 2800);
    return false;
  }
  if (!debugRun && online.code) {
    if (!isRoomHost()) {
      showToast('当前在联机房间中，请由房主选择档位并发起出发', 2600);
      return false;
    }
    const roomCheck = evaluateTierForRoom(rank);
    if (!roomCheck.ok) {
      const msg = roomCheck.missing.length
        ? `队友 ${roomCheck.missing.map((p) => p.name).join('、')} 均级未同步，暂无法校验「${tier.name}」`
        : `队友 ${roomCheck.blocked.map((p) => `${p.name}(Lv.${formatAvgLevel(p.avg)})`).join('、')} 超出「${tier.name}」上限 Lv.${tier.maxLevel}`;
      showToast(msg, 3200);
      return false;
    }
  }
  selectedRaidRank = rank;
  if (!debugRun) {
    setRoomTierRank(rank);
    syncCampAvgLevel();
  }
  closeTierSelectModal();
  closeDrawer();
  openRaid28Map(buildRaid28Host(rank));
  return true;
}

function launchRaid28() {
  if (!isDebugActive() && isTradeLocked()) {
    showToast('当前有待处理或交割中的交易，请先处理交易后再出发', 2800);
    return openDrawer('trade');
  }
  if (!hasAliveTeamMon()) {
    showToast(
      state.team.length === 0
        ? '当前队伍为空，请先取回备用宠或免费领取救助宠'
        : '出战队伍无存活精灵，请先免费恢复队伍',
    );
    return openDrawer('rescue');
  }
  if (!isDebugActive()) syncCampAvgLevel();
  openTierSelectModal();
}

function openDrawer(type, data = null) {
  if (type === 'map') {
    launchRaid28();
    return;
  }
  if (isDebugActive() && (type === 'online' || type === 'trade')) {
    showToast('调试沙盒为纯单机模式，已隔离联机与交易（退出调试后恢复）', 2600);
    return;
  }
  if (type === 'trade' && !canTradeNow()) {
    showToast('仅限在家园内进行队友交易');
    return;
  }
  if (type === 'shop' && !isHomeBuildingPlaced('merchant_akai')) {
    showToast('请先在家园建造「护林员·阿凯（补给棚）」后再使用商店', 2600);
    return;
  }
  if (type === 'sell' && !isHomeBuildingPlaced('merchant_mei')) {
    showToast('请先在家园建造「古董收藏家·梅姨」后再使用收购', 2600);
    return;
  }
  if (type === 'craft' && !isHomeBuildingPlaced('workshop')) {
    showToast('请先在家园建造「精灵球与战术工坊」后再使用合成', 2600);
    return;
  }
  if (type === 'heal' && !data?.fromRescue && !isHomeBuildingPlaced('pokemon_center')) {
    if (!hasAliveTeamMon()) {
      showToast('治疗站尚未建造，已为你打开紧急救助台');
      return openDrawer('rescue');
    }
    showToast('请先在家园建造「宝可梦治疗站」后再使用治疗服务', 2600);
    return;
  }
  drawerOpen = type;
  drawerData = data;
  if (drawerMaskEl) drawerMaskEl.hidden = false;
  if (drawerEl) drawerEl.hidden = false;
  if (type !== 'settle') playCue('open');
  renderDrawer();
  syncHud();
}

function closeDrawer() {
  drawerOpen = null;
  drawerData = null;
  if (drawerEl) drawerEl.hidden = true;
  if (drawerMaskEl) drawerMaskEl.hidden = true;
  syncHud();
}

function renderDrawer() {
  if (!drawerOpen || !drawerEl) return;
  const titles = {
    bag: '随身背包',
    stash: '家园仓库',
    shop: '道具商店',
    sell: '物资收购',
    craft: '便携合成',
    team: '队伍管理',
    heal: '恢复中心',
    rescue: '护林员紧急救助',
    map: '选择探险落点',
    settle: '探险结算',
    credits: '素材署名与免责声明',
    options: '选项与快捷操作',
    online: '联机房间与云存档',
    trade: '同房队友交易',
  };
  let html = `<div class="drawer-head"><span>${titles[drawerOpen] || '菜单'}</span>`;
  html += `<button type="button" class="drawer-close" id="btn-drawer-close" aria-label="关闭">×</button></div>`;
  html += `<div class="drawer-body" id="drawer-body"></div>`;
  drawerEl.innerHTML = html;
  $('btn-drawer-close')?.addEventListener('click', closeDrawer);
  const body = $('drawer-body');
  if (!body) return;

  if (drawerOpen === 'bag') renderBag(body);
  else if (drawerOpen === 'stash') renderStash(body);
  else if (drawerOpen === 'shop') renderShop(body);
  else if (drawerOpen === 'sell') renderSell(body);
  else if (drawerOpen === 'craft') renderCraft(body);
  else if (drawerOpen === 'team') renderTeam(body);
  else if (drawerOpen === 'heal') renderHeal(body);
  else if (drawerOpen === 'rescue') renderRescue(body);
  else if (drawerOpen === 'settle') renderSettle(body);
  else if (drawerOpen === 'credits') renderCredits(body);
  else if (drawerOpen === 'options') renderOptions(body);
  else if (drawerOpen === 'online') renderOnline(body);
  else if (drawerOpen === 'trade') renderTrade(body);
}

function renderOptions(body) {
  const mk = (title, desc, btnText, cls, fn, disabled = false) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>${title}</strong><small>${desc}</small></div>`;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `row-btn ${cls || ''}`.trim();
    b.textContent = btnText;
    b.disabled = Boolean(disabled);
    b.addEventListener('click', fn);
    row.appendChild(b);
    body.appendChild(row);
  };
  const dbgActive = isDebugActive();
  const dbgReady = Boolean(setupDebugFn && debug38Obj && typeof debug38Obj.open === 'function');
  mk('昼夜切换', `当前：${state.night ? '夜晚（野怪+2）' : '白天'}`, '切换', '', () => {
    toggleDayNight();
    renderDrawer();
  });
  mk('背景音乐', `当前：${musicOn ? '开启' : '关闭'}`, musicOn ? '关闭' : '开启', '', () => {
    toggleMusic();
    renderDrawer();
  });
  mk('寻找探险', '选择难度档位并打开大地图选择出发点', '出发', 'danger', () => launchRaid28());
  if (dbgActive) {
    mk('联机 / 云存档', '调试沙盒模式已隔离联机、云同步与交易', '已隔离', '', () => {}, true);
  } else {
    mk('联机 / 云存档', '查看昵称、云存档同步状态或多人房间', '打开', 'ok', () => openDrawer('online'));
  }
  const dbgDesc = !dbgReady
    ? '调试模块（debug38.js）尚未就绪'
    : dbgActive
      ? '已开启单机沙盒（无敌/一击必杀/全恢复），不保存不联网'
      : (online.code
        ? '请先退出联机房间后再开启调试沙盒'
        : '默认关闭 · 基于当前进度深拷贝的单机沙盒（不影响正式存档）');
  const dbgBtn = !dbgReady ? '待接入' : (dbgActive ? '管理调试' : '打开调试');
  const dbgDisabled = !dbgReady || (!dbgActive && (Boolean(online.code) || isTradeLocked()));
  mk('调试菜单（沙盒）', dbgDesc, dbgBtn, dbgActive ? 'danger' : '', () => openDebugMenu(), dbgDisabled);
  mk('素材署名', '查看开源/同人素材署名与免责声明', '查看', '', () => openDrawer('credits'));
}

function renderBag(body) {
  body.innerHTML = `<div class="note-box">点击伤药/草药/树果可治疗队长，须前往撤离点读条撤离。</div>`;
  const grid = document.createElement('div');
  grid.className = 'inv-grid';
  for (const [k, info] of Object.entries(ITEMS)) {
    const cnt = state.bag[k] || 0;
    if (cnt === 0 && k !== 'ball' && k !== 'potion') continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot';
    btn.innerHTML = `<span class="ico">${itemIconHtml(k, 24)}</span><span>${info.name}</span><span class="cnt">×${cnt}</span>`;
    btn.addEventListener('click', () => useBagItem(k));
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
  const rs = getRescueStatus();
  body.innerHTML = `<div class="note-box">当前出战队伍（${state.team.length}/6）。未出征宠放入家园待命，团灭时保留。</div>`;
  if (rs.teamAlive === 0) {
    const rbtn = document.createElement('button');
    rbtn.type = 'button';
    rbtn.className = 'row-btn danger';
    rbtn.textContent = rs.needsFreeRescueMon
      ? '免费领取基础救助宠'
      : (rs.teamCount === 0 ? '取回备用宠并恢复' : '免费恢复全队');
    rbtn.addEventListener('click', () => openDrawer('rescue'));
    body.appendChild(rbtn);
  }
  state.team.forEach((m, idx) => {
    const isActive = idx === state.activeIdx;
    const row = document.createElement('div');
    row.className = `row-card${isActive ? ' is-selected' : ''}`;
    const tag = m.isRescuePokemon || m.rescued || m.noBreed ? ' · 救助/禁繁育/禁售' : (m.caughtInCurrentRun ? ' · 局内捕获' : '');
    row.innerHTML = `<div><strong>${isActive ? `${uiIconHtml('team', 13)} ` : ''}${m.name} Lv.${m.level}${tag}</strong><small>HP ${m.hp}/${m.maxHp}</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `row-btn${isActive ? ' selected' : ''}`;
    btn.textContent = isActive ? '队长' : '设为队长';
    btn.addEventListener('click', () => {
      state.activeIdx = idx;
      saveState();
      syncHud();
      renderDrawer();
    });
    row.appendChild(btn);
    if (state.team.length > 1) {
      const boxBtn = document.createElement('button');
      boxBtn.type = 'button';
      boxBtn.className = 'row-btn';
      boxBtn.textContent = '待命';
      boxBtn.addEventListener('click', () => {
        const [moved] = state.team.splice(idx, 1);
        state.box.push(moved);
        if (state.activeIdx >= state.team.length) state.activeIdx = 0;
        saveState();
        syncHud();
        renderDrawer();
      });
      row.appendChild(boxBtn);
    }
    body.appendChild(row);
  });
  if (state.box.length) {
    const label = document.createElement('div');
    label.className = 'note-box';
    label.textContent = `家园待命 / 未出征精灵（${state.box.length} 只，团灭保留）`;
    body.appendChild(label);
    state.box.forEach((m, idx) => {
      const row = document.createElement('div');
      row.className = 'row-card';
      row.innerHTML = `<div><strong>${m.name} Lv.${m.level}</strong><small>HP ${m.hp}/${m.maxHp}</small></div>`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'row-btn ok';
      b.disabled = state.team.length >= 6;
      b.textContent = state.team.length >= 6 ? '已满' : '出战';
      b.addEventListener('click', () => {
        if (state.team.length >= 6) return;
        const [moved] = state.box.splice(idx, 1);
        state.team.push(moved);
        saveState();
        syncHud();
        renderDrawer();
      });
      row.appendChild(b);
      body.appendChild(row);
    });
  }
}

function renderRescue(body) {
  const rs = getRescueStatus();
  if (rs.teamAlive > 0) {
    body.innerHTML = `<div class="settle-big ok">当前已有 ${rs.teamAlive} 只可出战宝可梦</div>`;
    const lead = hero();
    if (lead) {
      const tag = lead.isRescuePokemon || lead.rescued || lead.noBreed ? '（救助 · 禁售/禁繁育）' : '';
      body.innerHTML += `<div class="row-card"><strong>${lead.name} Lv.${lead.level} ${tag}</strong><span>HP ${lead.hp}/${lead.maxHp}</span></div>`;
    }
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'row-btn danger';
    go.textContent = '立即出发';
    go.addEventListener('click', () => openDrawer('map'));
    body.appendChild(go);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'row-btn ok';
    b.textContent = '返回家园';
    b.addEventListener('click', closeDrawer);
    body.appendChild(b);
    return;
  }

  if (rs.canRecover) {
    const msg = rs.teamCount === 0
      ? `队伍为空，待命箱中有 ${rs.freeBoxIndices.length} 只可取回的备用精灵。点击下方按钮将取回 1 只并恢复全员满血，并强制保存至云端。`
      : `当前出战队伍全部濒死。点击下方按钮可免费恢复全队与待命箱至满血，并强制保存至云端。`;
    body.innerHTML = `<div class="note-box">${msg}</div>`;
    if (rs.stationedBoxCount > 0) {
      body.innerHTML += `<div class="note-box">已保护家园派驻精灵 ${rs.stationedBoxCount} 只（不会被拉回出战队伍）。</div>`;
    }
    body.innerHTML += `<div class="note-box">空队/全濒死恢复不受 30 分钟冷却、金币与剩余物资限制，且不会改动金币与背包物资。</div>`;
    const recBtn = document.createElement('button');
    recBtn.type = 'button';
    recBtn.className = 'row-btn ok';
    recBtn.textContent = rs.teamCount === 0 ? '取回备用宠并恢复' : '一键免费恢复全队';
    recBtn.addEventListener('click', () => {
      if (recBtn.disabled) return;
      recBtn.disabled = true;
      const res = recoverOrHealRoster();
      if (res.ok) {
        showToast(res.retrievedMon ? `已取回「${res.retrievedMon.name}」并恢复满血，可以出发` : '全队已恢复满血，可以出发');
        openDrawer('heal', { ...res, fromRescue: true });
      } else if (res.reason === 'no-mon') {
        renderDrawer();
      } else {
        recBtn.disabled = false;
      }
    });
    body.appendChild(recBtn);
    return;
  }

  const giftNote = rs.giftEligible
    ? '应急赠物（精灵球×5 + 伤药×3）：当前符合条件（金币 &lt; 500 且冷却已满），本次将一并发放并进入 30 分钟冷却。'
    : (!rs.giftGoldOk
      ? `应急赠物（精灵球×5 + 伤药×3）：当前金币 ${state.gold} ≥ 500，本次仅发放救助宠，不发赠物。`
      : `应急赠物（精灵球×5 + 伤药×3）：冷却中（剩余约 ${rs.giftCooldownMin} 分钟），本次仅发放救助宠，不重复发赠物。`);
  body.innerHTML = `
    <div class="note-box">空队紧急救助协议：新救助宠可反复免费保底领取，不受 30 分钟冷却、金币或剩余物资限制。</div>
    <div class="note-box">救助宠固定 Lv.5、全项 IV=8、生育=0（禁繁育）、禁售/禁交易；不会重置存档或扣除金币。</div>
    <div class="note-box">${giftNote}</div>
  `;
  if (rs.stationedBoxCount > 0) {
    body.innerHTML += `<div class="note-box">家园派驻精灵 ${rs.stationedBoxCount} 只已受保护，保持原岗位不变。</div>`;
  }
  const claimBtns = [];
  for (const sp of RESCUE_SPECIES) {
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div><strong>#${String(sp.dexId).padStart(3, '0')} ${sp.name} Lv.5</strong><small>IV 全8 · 禁繁育 · 禁售</small></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-btn ok rescue-claim-btn';
    btn.textContent = '免费领取';
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      for (const cb of claimBtns) cb.disabled = true;
      const res = claimFreeRescueMon(sp);
      if (res.ok) {
        renderDrawer();
      } else if (res.reason === 'busy') {
        for (const cb of claimBtns) cb.disabled = false;
      }
    });
    claimBtns.push(btn);
    row.appendChild(btn);
    body.appendChild(row);
  }
}

function renderHeal(body) {
  const info = drawerData && typeof drawerData === 'object' ? drawerData : null;
  const heading = info?.retrievedMon
    ? `已取回「${info.retrievedMon.name}」并恢复满血`
    : '全队已恢复满血';
  body.innerHTML = `<div class="settle-big ok">${heading}</div>`;
  if (info?.stationedCount > 0) {
    body.innerHTML += `<div class="note-box">家园派驻精灵 ${info.stationedCount} 只已保留原岗位。</div>`;
  }
  for (const m of state.team) {
    body.innerHTML += `<div class="row-card"><strong>${m.name} Lv.${m.level}</strong><span>HP ${m.hp}/${m.maxHp}</span></div>`;
  }
  if (hasAliveTeamMon()) {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'row-btn danger';
    go.textContent = '立即出发';
    go.addEventListener('click', () => openDrawer('map'));
    body.appendChild(go);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn ok';
  btn.textContent = '返回家园';
  btn.addEventListener('click', closeDrawer);
  body.appendChild(btn);
}

function renderSettle(body) {
  const s = drawerData || { ok: true, reason: '撤离', gold: 0, loot: {} };
  body.innerHTML = `<div class="settle-big ${s.ok ? 'ok' : 'fail'}">${s.reason}</div>`;
  if (isDebugActive()) {
    body.innerHTML += `<div class="note-box">调试沙盒结算：本局结果仅保留在当前沙盒内，未写入正式本地或云端存档。</div>`;
  }
  if (s.mode === 'r28') {
    const mm = String(Math.floor((s.elapsed || 0) / 60)).padStart(2, '0');
    const ss = String(Math.floor((s.elapsed || 0) % 60)).padStart(2, '0');
    body.innerHTML += `<div class="row-card"><strong>搜打撤积分 / 评级</strong><span>${s.score || 0} 分 · ${s.tierLabel || ''}</span></div>`;
    body.innerHTML += `<div class="row-card"><strong>停留时长 / 危险阶段</strong><span>${mm}:${ss} · ${s.phaseName || '平静期'}</span></div>`;
    if (s.ok) {
      const lootEntries = Object.entries(s.loot || {}).filter(([, v]) => v > 0);
      if (lootEntries.length) {
        const txt = lootEntries.map(([k, v]) => `${ITEMS[k]?.name || k}×${v}`).join('，');
        body.innerHTML += `<div class="note-box">带出新增物资：${txt}</div>`;
      }
      if (s.captured?.length) {
        body.innerHTML += `<div class="note-box">新捕获伙伴：${s.captured.join('、')}</div>`;
      }
      const pNote = s.tier === 'run' ? '未满 300 分（匆匆撤离）：物资与新宠已带出，不推进进阶计数。' : '达标有效撤离：已计入有效撤离进度！';
      body.innerHTML += `<div class="note-box">${pNote}</div>`;
    } else {
      const recEntries = Object.entries(s.recovered || {}).filter(([, v]) => v > 0);
      const lostEntries = Object.entries(s.lostItems || {}).filter(([, v]) => v > 0);
      body.innerHTML += `<div class="note-box">安全口袋保住：${recEntries.length ? recEntries.map(([k, v]) => `${ITEMS[k]?.name || k}×${v}`).join('，') : '无'}</div>`;
      if (lostEntries.length) {
        body.innerHTML += `<div class="note-box">遗失非安全物资：${lostEntries.map(([k, v]) => `${ITEMS[k]?.name || k}×${v}`).join('，')}</div>`;
      }
      if (s.lostTeam?.length) {
        body.innerHTML += `<div class="note-box">失散出战宠：${s.lostTeam.join('、')}</div>`;
      }
      if (s.keptBoxCount) {
        body.innerHTML += `<div class="note-box">保留未出征宠：${s.keptBoxCount} 只${s.promotedName ? `（${s.promotedName} 已自动顶上队长）` : ''}</div>`;
      }
      if (s.needsRescue || !hasAliveTeamMon()) {
        const msg = '已无可用出战精灵，不受冷却/金币/物资限制，点击下方即可立即恢复或免费领取 1 只基础救助宠';
        body.innerHTML += `<div class="settle-big ok">${msg}</div>`;
        const rb = document.createElement('button');
        rb.type = 'button';
        rb.className = 'row-btn danger';
        rb.textContent = '前往紧急救助台';
        rb.addEventListener('click', () => openDrawer('rescue'));
        body.appendChild(rb);
      }
    }
    body.innerHTML += `<div class="note-box">累计：探险 ${state.stats.runs} · 撤离 ${state.stats.extracted}（有效 ${state.stats.validExtracts || 0} / 进阶 ${state.stats.advExtracts || 0} / 大师 ${state.stats.masterExtracts || 0}）· 胜利 ${state.stats.wins} · 捕获 ${state.stats.caught}</div>`;
  } else {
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
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn ok';
  btn.textContent = '回到家园';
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
      <div class="credits-meta">说明：aurora/latest/audio/bgm/ 与 sfx/ 收录的家园/野外/战斗背景音乐、拾取提示与胜利短曲，以及 ui-icons/status/status.png；开门音效等部分 SFX 来自 Kenney（CC0 1.0）。</div>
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

function bindEvents() {
  drawerMaskEl?.addEventListener("click", () => {
    if (drawerOpen) closeDrawer();
  });
  cloudChipEl?.addEventListener("click", (e) => {
    e.stopPropagation();
    handleOnlineShortcutClick();
  });
  homeFbRescueEl?.addEventListener("click", () => handleHomeAction("rescue"));
  for (const btn of document.querySelectorAll("[data-fb-act]")) {
    btn.addEventListener("click", () => handleHomeAction(btn.dataset.fbAct));
  }
  window.addEventListener("keydown", (e) => {
    if (isRaid28Active()) return;
    if (tierMaskEl && !tierMaskEl.hidden) {
      if (e.code === "Escape") {
        e.preventDefault();
        closeTierSelectModal();
      } else if (e.code === "Enter") {
        const confirmBtn = tierMaskEl.querySelector("#r33-tier-confirm");
        if (confirmBtn && !confirmBtn.disabled) {
          e.preventDefault();
          confirmBtn.click();
        }
      }
      return;
    }
    if (isOnlineModalOpen() || isDebugModalOpen()) return;
    if (e.target?.closest?.("input,textarea,select")) return;
    // R39: 仅保留 Escape 关闭顶层抽屉，严禁旧营地移动/互动/设施快捷键绕过
    if (e.code === "Escape" && drawerOpen) {
      e.preventDefault();
      closeDrawer();
    }
  });
}

// === R29 昵称、云存档状态、R33 三档远征与 PE-045 调试隔离 UI ===
let nickMaskEl = null;
let nickMode = 'first'; // 'first' | 'rename' | 'connect-fail'
let nickShowOffline = false;
let nickBusy = false;
let conflictMaskEl = null;
let conflictBusy = false;
let joinCodeDraft = '';
let onlineDrawerRefs = null;
let tradeCtrl = null;
let tradeDrawerBodyEl = null;
let lastTradeViewSig = '';
const handledStartKeys = new Set();

function canTradeNow() {
  return !isDebugActive() && mode === 'camp' && !isRaid28Active() && !isRaid28InProgress() && !inBattle;
}

function isTradeLocked() {
  if (!tradeCtrl) return false;
  const ts = tradeCtrl.getState?.();
  if (!ts) return false;
  return Boolean(ts.busy || (ts.activeTrade && ts.activeTrade.status === 'pending'));
}

function tradeViewSig() {
  const snap = getOnlineSnapshot();
  const mates = (snap.players || []).map((p) => `${p.pid}:${p.name}`).join(',');
  return `${snap.code || ''}|${snap.offlineMode ? 1 : 0}|${snap.conflictLocked ? 1 : 0}|${canTradeNow() ? 1 : 0}|${mates}`;
}

function renderTrade(body) {
  tradeDrawerBodyEl = body;
  lastTradeViewSig = tradeViewSig();
  if (!tradeCtrl) {
    body.innerHTML = `<div class="r29-err-box">交易模块尚未就绪，请稍候重试。</div>`;
    return;
  }
  const prevScroll = body.scrollTop;
  renderTradeDrawer(body, {
    controller: tradeCtrl,
    online,
    items: ITEMS,
    itemIconHtml,
    getStash: () => state.stash,
    escapeHtml,
    onBackToRoom: () => openDrawer('online'),
  });
  body.scrollTop = prevScroll;
}

function openTradeWith(targetPid = '') {
  if (isDebugActive()) {
    showToast('调试沙盒为纯单机模式，已隔离队友交易', 2600);
    return;
  }
  if (!canTradeNow()) {
    showToast('仅限在家园内进行队友交易');
    return;
  }
  if (!online.code) {
    showToast('请先加入联机房间');
    openDrawer('online');
    return;
  }
  if (targetPid && tradeCtrl) tradeCtrl.setDraftTo(targetPid);
  openDrawer('trade');
  tradeCtrl?.refreshStatus?.();
}

let selectedRaidRank = 1;
let tierMaskEl = null;
let tierModalRank = 1;

function strictTierRank(raw) {
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  return null;
}

function getMyAvgLevel() {
  return teamAverage(state.team);
}

function syncCampAvgLevel(opts = undefined) {
  if (isDebugActive() || isRaid28InProgress()) return false;
  return syncRoomAvgLevel(getMyAvgLevel(), opts);
}

function formatAvgLevel(avg) {
  if (typeof avg !== 'number' || !Number.isFinite(avg) || avg < 0) return '--';
  if (Number.isInteger(avg)) return String(avg);
  const s2 = avg.toFixed(2);
  const n2 = Number(s2);
  for (const t of TIERS) {
    if ((avg > t.maxLevel && n2 <= t.maxLevel) || (avg <= t.maxLevel && n2 > t.maxLevel)) {
      const s4 = avg.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
      if (Number(s4) > t.maxLevel === avg > t.maxLevel) return s4;
      return String(avg);
    }
  }
  return s2.replace(/\.?0+$/, '');
}

function formatPct(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '--';
  const pct = rate * 100;
  if (pct >= 1) return `${Number(pct.toFixed(2)).toString()}%`;
  return `${Number(pct.toFixed(3)).toString()}%`;
}

function formatShinyRate(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) return '--';
  const denom = Math.round(1 / rate);
  return `1/${denom}（${formatPct(rate)}）`;
}

function evaluateTierForRoom(rank) {
  const tier = getTier(rank);
  const myAvg = getMyAvgLevel();
  const selfOk = canEnter(state.team, rank);
  const snap = getOnlineSnapshot();
  const list = snap.code && Array.isArray(snap.players) && snap.players.length > 0
    ? snap.players
    : [{ pid: snap.pid || 'self', name: snap.name || '我方', state: { avgLevel: myAvg } }];

  const players = [];
  const blocked = [];
  const missing = [];
  for (const p of list) {
    const isMe = Boolean((snap.pid && p.pid === snap.pid) || (!snap.code && p.pid === 'self'));
    if (isMe) {
      const entry = {
        pid: p.pid,
        name: p.name || snap.name || '我方',
        isMe: true,
        avg: myAvg,
        ok: selfOk,
        missing: myAvg <= 0,
      };
      players.push(entry);
      if (!selfOk) {
        if (myAvg <= 0) missing.push(entry);
        else blocked.push(entry);
      }
      continue;
    }
    const rawAvg = p.state?.avgLevel;
    const valid = typeof rawAvg === 'number' && Number.isFinite(rawAvg) && rawAvg > 0;
    const ok = valid && rawAvg <= tier.maxLevel;
    const entry = {
      pid: p.pid,
      name: p.name || '训练家',
      isMe: false,
      avg: valid ? rawAvg : null,
      ok,
      missing: !valid,
    };
    players.push(entry);
    if (!valid) missing.push(entry);
    else if (!ok) blocked.push(entry);
  }
  return {
    ok: selfOk && blocked.length === 0 && missing.length === 0,
    selfOk,
    tier,
    players,
    blocked,
    missing,
  };
}

function pickDefaultEligibleRank() {
  const inRoom = Boolean(online.code);
  const amHost = isRoomHost();
  const check = (r) => (inRoom && amHost ? evaluateTierForRoom(r).ok : canEnter(state.team, r));
  const preferred = strictTierRank(inRoom && !amHost ? getRoomTierRank() : selectedRaidRank) ?? 1;
  if (check(preferred)) return preferred;
  for (const t of TIERS) {
    if (check(t.rank)) return t.rank;
  }
  return preferred;
}

function openCampHome() {
  if (inBattle || isRaid28Active() || isRaid28InProgress()) return;
  closeDrawer();
  closeTierSelectModal();
  ensurePrimaryHome();
}

function ensureTierModal() {
  if (tierMaskEl) return;
  tierMaskEl = document.createElement('div');
  tierMaskEl.id = 'r33-tier-mask';
  tierMaskEl.className = 'r29-modal-mask';
  tierMaskEl.hidden = true;
  tierMaskEl.innerHTML = `
    <div class="r29-modal-card r33-tier-card" role="dialog" aria-modal="true" aria-labelledby="r33-tier-title">
      <h2 class="r29-modal-title" id="r33-tier-title">选择远征难度（选落点前）</h2>
      <div class="r33-avg-bar">
        <div>
          <span>我方真实均级：</span>
          <span class="r33-avg-val" id="r33-my-avg">Lv.--</span>
        </div>
        <span class="r33-avg-sub" id="r33-avg-note">按出战队伍精确均值判定（不取整）</span>
      </div>
      <div class="r33-room-box" id="r33-room-box" hidden>
        <div class="r33-room-head">
          <span id="r33-room-title">联机队伍校验</span>
          <span class="r29-badge" id="r33-room-role">房主</span>
        </div>
        <div class="r33-room-members" id="r33-room-members"></div>
      </div>
      <div class="r33-tier-grid" id="r33-tier-grid"></div>
      <div class="r29-err-box" id="r33-tier-err" hidden></div>
      <div class="r29-modal-actions">
        <button type="button" class="r29-btn subtle" id="r33-tier-cancel">返回家园</button>
        <button type="button" class="r29-btn danger" id="r33-tier-confirm">进入选落点</button>
      </div>
    </div>
  `;
  document.body.appendChild(tierMaskEl);

  tierMaskEl.addEventListener('click', (e) => {
    if (e.target === tierMaskEl) closeTierSelectModal();
  });
  tierMaskEl.querySelector('#r33-tier-cancel').addEventListener('click', closeTierSelectModal);
  tierMaskEl.querySelector('#r33-tier-confirm').addEventListener('click', () => {
    proceedToRaid28Map(tierModalRank);
  });
}

function updateTierSelectModal() {
  if (!tierMaskEl || tierMaskEl.hidden) return;
  const myAvg = getMyAvgLevel();
  const snap = getOnlineSnapshot();
  const debugRun = isDebugActive();
  const inRoom = !debugRun && Boolean(snap.code);
  const amHost = isRoomHost();
  const hostRank = getRoomTierRank();

  tierMaskEl.querySelector('#r33-my-avg').textContent = myAvg > 0 ? `Lv.${formatAvgLevel(myAvg)}` : '无出战宠';
  const roomBox = tierMaskEl.querySelector('#r33-room-box');
  roomBox.hidden = !inRoom;

  const evals = new Map();
  for (const t of TIERS) {
    evals.set(t.rank, inRoom && amHost ? evaluateTierForRoom(t.rank) : {
      ok: canEnter(state.team, t.rank),
      selfOk: canEnter(state.team, t.rank),
      tier: t,
      players: [],
      blocked: myAvg > t.maxLevel ? [{ name: '我方', avg: myAvg, isMe: true }] : [],
      missing: myAvg <= 0 ? [{ name: '我方', isMe: true }] : [],
    });
  }

  if (inRoom && !amHost) {
    tierModalRank = strictTierRank(hostRank) ?? 1;
  } else {
    const curOk = evals.get(tierModalRank)?.ok;
    if (!curOk) {
      const fallback = TIERS.find((t) => evals.get(t.rank)?.ok);
      if (fallback) tierModalRank = fallback.rank;
    }
  }

  if (inRoom) {
    const roleBadge = tierMaskEl.querySelector('#r33-room-role');
    tierMaskEl.querySelector('#r33-room-title').textContent = `房间 ${snap.code} · 成员均级校验（${snap.players.length}/4）`;
    roleBadge.textContent = amHost ? '房主定档' : '等待房主';
    roleBadge.className = `r29-badge ${amHost ? 'host' : 'warn'}`;
    const membersEl = tierMaskEl.querySelector('#r33-room-members');
    membersEl.innerHTML = '';
    const refEval = evaluateTierForRoom(tierModalRank);
    for (const m of refEval.players) {
      const chip = document.createElement('span');
      const cls = m.missing ? 'is-missing' : (m.ok ? 'is-ok' : 'is-over');
      chip.className = `r33-member-chip ${cls}`;
      const avgTxt = m.missing ? '待同步' : `Lv.${formatAvgLevel(m.avg)}`;
      chip.textContent = `${m.isMe ? `${m.name}(我)` : m.name} · ${avgTxt}`;
      membersEl.appendChild(chip);
    }
  }

  const gridEl = tierMaskEl.querySelector('#r33-tier-grid');
  gridEl.innerHTML = '';
  for (const t of TIERS) {
    const ev = evals.get(t.rank);
    const isSelected = tierModalRank === t.rank;
    const isMemberView = inRoom && !amHost;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `r33-tier-item${isSelected ? ' is-selected' : ''}`;
    card.dataset.rank = String(t.rank);
    const disabledByCap = !ev.ok;
    card.disabled = disabledByCap;

    let badgeHtml = `<span class="r29-badge ok">可进入</span>`;
    let reasonText = `允许越级 · 上限 Lv.${t.maxLevel}`;
    if (!ev.selfOk) {
      if (myAvg <= 0) {
        badgeHtml = `<span class="r29-badge err">不可进入</span>`;
        reasonText = '当前无可出战宝可梦';
      } else {
        badgeHtml = `<span class="r29-badge err">超上限 · 禁用</span>`;
        reasonText = `我方均级 Lv.${formatAvgLevel(myAvg)} 超过上限 Lv.${t.maxLevel}`;
      }
    } else if (inRoom && amHost && ev.missing.length > 0) {
      badgeHtml = `<span class="r29-badge warn">待同步</span>`;
      reasonText = `队友均级未同步：${ev.missing.map((p) => p.name).join('、')}`;
    } else if (inRoom && amHost && ev.blocked.length > 0) {
      badgeHtml = `<span class="r29-badge err">队友超上限</span>`;
      reasonText = `超出上限：${ev.blocked.map((p) => `${p.name}(Lv.${formatAvgLevel(p.avg)})`).join('、')}`;
    } else if (isMemberView && isSelected) {
      badgeHtml = `<span class="r29-badge host">房主已选</span>`;
      reasonText = `我方均级 Lv.${formatAvgLevel(myAvg)} 满足上限 Lv.${t.maxLevel}`;
    } else if (ev.ok && myAvg < t.maxLevel - 15) {
      reasonText = `可越级挑战 · 上限 Lv.${t.maxLevel}`;
    }

    card.innerHTML = `
      <div class="r33-tier-top">
        <span class="r33-tier-name-wrap">
          <span class="r33-tier-rank">T${t.rank}</span>
          <span class="r33-tier-name">${escapeHtml(t.name)}</span>
          ${badgeHtml}
        </span>
        <span class="r33-tier-cap">均级上限 Lv.${t.maxLevel}</span>
      </div>
      <div class="r33-tier-rates">
        <span class="r33-rate-chip"><span class="r33-rate-lbl">掉落基线</span><span class="r33-rate-val">${formatPct(t.lootRate)}</span></span>
        <span class="r33-rate-chip"><span class="r33-rate-lbl">闪光基线</span><span class="r33-rate-val">${formatShinyRate(t.shinyRate)}</span></span>
        <span class="r33-rate-chip"><span class="r33-rate-lbl">稀有基线</span><span class="r33-rate-val">${formatPct(t.rareRate)}</span></span>
      </div>
      <div class="r33-tier-reason">${escapeHtml(reasonText)}</div>
    `;

    card.addEventListener('click', () => {
      if (card.disabled) return;
      if (isMemberView) {
        showToast('联机模式下由房主统一设定难度档位');
        return;
      }
      tierModalRank = t.rank;
      selectedRaidRank = t.rank;
      if (inRoom && amHost) setRoomTierRank(t.rank);
      updateTierSelectModal();
    });
    gridEl.appendChild(card);
  }

  const errEl = tierMaskEl.querySelector('#r33-tier-err');
  const confirmBtn = tierMaskEl.querySelector('#r33-tier-confirm');
  const selEval = evals.get(tierModalRank);
  if (inRoom && !amHost) {
    errEl.textContent = selEval?.ok
      ? `当前在房间 ${snap.code} 中，请等待房主选择落点出发（房主出发后将二次校验我方均级）。`
      : `当前房主档位「${getTier(tierModalRank).name}」我方不符（均级 Lv.${formatAvgLevel(myAvg)} > 上限 Lv.${getTier(tierModalRank).maxLevel}），请调整出战队伍或通知房主换档。`;
    errEl.hidden = false;
    confirmBtn.disabled = true;
    confirmBtn.textContent = '等待房主出发';
  } else if (!selEval?.ok) {
    errEl.textContent = selEval?.missing?.length
      ? '存在均级未同步的成员，待同步完成后可出发。'
      : '当前所选档位不满足全员真实均级上限，请调整档位或队伍。';
    errEl.hidden = false;
    confirmBtn.disabled = true;
    confirmBtn.textContent = '不可进入该档';
  } else {
    errEl.hidden = true;
    confirmBtn.disabled = false;
    const selTier = getTier(tierModalRank);
    confirmBtn.textContent = inRoom ? `以「${selTier.name}」联机选落点` : `以「${selTier.name}」选落点`;
  }
}

function openTierSelectModal() {
  ensureTierModal();
  if (online.code && isRoomHost()) {
    const syncedHostRank = strictTierRank(getRoomTierRank());
    if (syncedHostRank !== null) selectedRaidRank = syncedHostRank;
  }
  tierModalRank = pickDefaultEligibleRank();
  tierMaskEl.hidden = false;
  updateTierSelectModal();
}

function closeTierSelectModal() {
  if (tierMaskEl) tierMaskEl.hidden = true;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function summarizeSave(saveObj) {
  if (!saveObj || typeof saveObj !== 'object') return '暂无存档';
  const gold = Number.isFinite(saveObj.gold) ? Math.floor(saveObj.gold) : 0;
  const teamLen = Array.isArray(saveObj.team) ? saveObj.team.length : 0;
  const boxLen = Array.isArray(saveObj.box) ? saveObj.box.length : 0;
  const ext = Number.isFinite(saveObj.stats?.extracted) ? saveObj.stats.extracted : 0;
  const runs = Number.isFinite(saveObj.stats?.runs) ? saveObj.stats.runs : 0;
  return `金币 ${gold} · 队伍 ${teamLen} · 待命 ${boxLen} · 探险 ${runs} · 撤离 ${ext}`;
}

function isOnlineModalOpen() {
  return Boolean(
    (nickMaskEl && !nickMaskEl.hidden)
    || (conflictMaskEl && !conflictMaskEl.hidden)
    || (tierMaskEl && !tierMaskEl.hidden),
  );
}

function hideOnlineModals() {
  if (nickMaskEl) nickMaskEl.hidden = true;
  if (conflictMaskEl) conflictMaskEl.hidden = true;
  if (tierMaskEl) tierMaskEl.hidden = true;
}

function cloudStatusLabel(snap) {
  switch (snap.cloudStatus) {
    case 'checking': return { cls: 'is-checking', badge: 'warn', text: '云连接中…', full: '正在连接云存档…' };
    case 'needs-nick': return { cls: 'is-checking', badge: 'warn', text: '请填昵称', full: '等待填写昵称' };
    case 'syncing': return { cls: 'is-syncing', badge: 'warn', text: '云同步中…', full: `正在同步（v${snap.rev}）` };
    case 'synced': return { cls: 'is-synced', badge: 'ok', text: `${snap.name || '已同步'}·v${snap.rev}`, full: `已同步 · v${snap.rev}` };
    case 'conflict': return { cls: 'is-conflict', badge: 'err', text: '存档冲突', full: `版本冲突（暂停覆盖）` };
    case 'error': return { cls: 'is-error', badge: 'err', text: '云异常·重试', full: snap.cloudError || '云存档同步异常' };
    case 'offline': return { cls: 'is-offline', badge: '', text: '离线游玩', full: '离线游玩（仅存本机）' };
    default: return { cls: '', badge: '', text: '未连接', full: '未连接云服务' };
  }
}

function openNicknameModal({ mode: m = 'first', error = '', allowOffline = false } = {}) {
  ensureOnlineModals();
  nickMode = m;
  nickShowOffline = Boolean(allowOffline || m === 'connect-fail');
  nickBusy = false;
  const snap = getOnlineSnapshot();
  const titleEl = nickMaskEl.querySelector('#r29-nick-title');
  const descEl = nickMaskEl.querySelector('#r29-nick-desc');
  const noteEl = nickMaskEl.querySelector('#r29-nick-note');
  const inputEl = nickMaskEl.querySelector('#r29-nick-input');
  const errEl = nickMaskEl.querySelector('#r29-nick-err');
  const submitBtn = nickMaskEl.querySelector('#r29-nick-submit');
  const retryBtn = nickMaskEl.querySelector('#r29-nick-retry');
  const offBtn = nickMaskEl.querySelector('#r29-nick-offline');
  const cancelBtn = nickMaskEl.querySelector('#r29-nick-cancel');

  if (m === 'connect-fail') {
    titleEl.textContent = '无法连接云存档服务';
    descEl.textContent = '当前网络或联机服务暂不可用，你可以重试连接，或明确选择离线游玩。';
    noteEl.textContent = '离线模式会完整保留本机旧存档，随时可点击顶部「离线游玩」重试连接。';
    inputEl.hidden = true;
    submitBtn.hidden = true;
    retryBtn.hidden = false;
    offBtn.hidden = false;
    cancelBtn.hidden = true;
    errEl.textContent = error || snap.cloudError || '连接云端失败';
    errEl.hidden = false;
  } else if (m === 'rename') {
    titleEl.textContent = '修改训练家昵称';
    descEl.textContent = '最多 20 个字符，房间内队友将看到该昵称。';
    noteEl.textContent = '仅用于公开试玩身份区分，不会重置当前存档或房间。';
    inputEl.hidden = false;
    inputEl.value = snap.name || snap.nickHint || '';
    submitBtn.hidden = false;
    submitBtn.textContent = '保存昵称';
    retryBtn.hidden = true;
    offBtn.hidden = true;
    cancelBtn.hidden = false;
    errEl.textContent = error;
    errEl.hidden = !error;
  } else {
    titleEl.textContent = '首次进入 · 填写昵称';
    descEl.textContent = '只需填写一个训练家昵称即可自动加载云存档并加入多人联机，无需外部账号。';
    noteEl.textContent = '提示：本设备随机标识仅保存在本地浏览器，换设备或清除浏览器数据后暂无法找回。';
    inputEl.hidden = false;
    inputEl.value = snap.nickHint || '';
    submitBtn.hidden = false;
    submitBtn.textContent = '确认进入';
    retryBtn.hidden = !nickShowOffline;
    offBtn.hidden = !nickShowOffline;
    cancelBtn.hidden = true;
    errEl.textContent = error;
    errEl.hidden = !error;
  }

  submitBtn.disabled = false;
  retryBtn.disabled = false;
  offBtn.disabled = false;
  nickMaskEl.hidden = false;
  if (!inputEl.hidden) {
    setTimeout(() => inputEl.focus?.(), 30);
  }
}

function openConflictModal() {
  ensureOnlineModals();
  const snap = getOnlineSnapshot();
  const errEl = conflictMaskEl.querySelector('#r29-cf-err');
  const localEl = conflictMaskEl.querySelector('#r29-cf-local');
  const cloudEl = conflictMaskEl.querySelector('#r29-cf-cloud');
  const cloudRevEl = conflictMaskEl.querySelector('#r29-cf-cloud-rev');
  localEl.textContent = summarizeSave(snap.conflictLocalSave || state);
  const srv = snap.conflictServerPreview;
  cloudRevEl.textContent = srv ? `云端最新（v${srv.rev}）` : '云端最新（读取中…）';
  cloudEl.textContent = srv ? summarizeSave(srv.save) : '正在查询云端存档…';
  errEl.textContent = snap.cloudError || '检测到云端存档已被更新，系统已暂停自动上传，不会盲目覆盖。';
  errEl.hidden = false;
  conflictMaskEl.hidden = false;
}

function ensureOnlineModals() {
  if (!nickMaskEl) {
    nickMaskEl = document.createElement('div');
    nickMaskEl.id = 'r29-nick-mask';
    nickMaskEl.className = 'r29-modal-mask';
    nickMaskEl.hidden = true;
    nickMaskEl.innerHTML = `
      <form class="r29-modal-card" id="r29-nick-form" novalidate>
        <h2 class="r29-modal-title" id="r29-nick-title">首次进入 · 填写昵称</h2>
        <p class="r29-modal-desc" id="r29-nick-desc"></p>
        <input class="r29-input" id="r29-nick-input" type="text" maxlength="20" placeholder="请输入昵称（1-20字）" autocomplete="nickname" />
        <div class="r29-err-box" id="r29-nick-err" hidden></div>
        <div class="r29-modal-note" id="r29-nick-note"></div>
        <div class="r29-modal-actions">
          <button type="button" class="r29-btn subtle" id="r29-nick-cancel" hidden>取消</button>
          <button type="button" class="r29-btn subtle" id="r29-nick-offline" hidden>离线游玩</button>
          <button type="button" class="r29-btn" id="r29-nick-retry" hidden>重试连接</button>
          <button type="submit" class="r29-btn primary" id="r29-nick-submit">确认进入</button>
        </div>
      </form>
    `;
    document.body.appendChild(nickMaskEl);

    const form = nickMaskEl.querySelector('#r29-nick-form');
    const inputEl = nickMaskEl.querySelector('#r29-nick-input');
    const errEl = nickMaskEl.querySelector('#r29-nick-err');
    const submitBtn = nickMaskEl.querySelector('#r29-nick-submit');
    const retryBtn = nickMaskEl.querySelector('#r29-nick-retry');
    const offBtn = nickMaskEl.querySelector('#r29-nick-offline');
    const cancelBtn = nickMaskEl.querySelector('#r29-nick-cancel');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (nickBusy || submitBtn.hidden) return;
      const check = validateNickname(inputEl.value);
      if (!check.ok) {
        errEl.textContent = check.error;
        errEl.hidden = false;
        return;
      }
      nickBusy = true;
      submitBtn.disabled = true;
      errEl.hidden = true;
      const res = await submitNickname(check.name);
      nickBusy = false;
      submitBtn.disabled = false;
      if (!res.ok) {
        errEl.textContent = res.error || '保存昵称失败';
        errEl.hidden = false;
        if (nickMode !== 'rename') {
          retryBtn.hidden = false;
          offBtn.hidden = false;
        }
        return;
      }
      nickMaskEl.hidden = true;
      const s = res.state || getOnlineSnapshot();
      showToast(nickMode === 'rename' ? `昵称已更新为「${res.name}」` : `欢迎，${res.name}（云端 v${s.rev}）`, 2400);
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
    });

    retryBtn.addEventListener('click', async () => {
      if (nickBusy) return;
      nickBusy = true;
      retryBtn.disabled = true;
      errEl.textContent = '正在重试连接…';
      errEl.hidden = false;
      const res = await retryOnlineConnect();
      nickBusy = false;
      retryBtn.disabled = false;
      if (!res.ok) {
        errEl.textContent = res.error || '连接仍不可用，可选择离线游玩';
        errEl.hidden = false;
        offBtn.hidden = false;
        return;
      }
      if (res.needsNick) {
        openNicknameModal({ mode: 'first', allowOffline: true });
      } else {
        nickMaskEl.hidden = true;
        showToast(res.loaded ? `已同步云端存档（v${res.state.rev}）` : `已连接云端（${res.state.name}）`, 2400);
      }
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
    });

    offBtn.addEventListener('click', () => {
      enterOfflineMode('当前为离线游玩模式，本机存档已保留');
      nickMaskEl.hidden = true;
      showToast('已切换离线游玩，随时可点击顶部状态重连', 2600);
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
    });

    cancelBtn.addEventListener('click', () => {
      nickMaskEl.hidden = true;
    });
  }

  if (!conflictMaskEl) {
    conflictMaskEl = document.createElement('div');
    conflictMaskEl.id = 'r29-conflict-mask';
    conflictMaskEl.className = 'r29-modal-mask';
    conflictMaskEl.hidden = true;
    conflictMaskEl.innerHTML = `
      <div class="r29-modal-card">
        <h2 class="r29-modal-title">⚠ 云存档版本冲突</h2>
        <div class="r29-err-box" id="r29-cf-err"></div>
        <div class="r29-diff-grid">
          <div class="r29-diff-box">
            <strong>本机待上传</strong>
            <span id="r29-cf-local"></span>
          </div>
          <div class="r29-diff-box">
            <strong id="r29-cf-cloud-rev">云端最新</strong>
            <span id="r29-cf-cloud"></span>
          </div>
        </div>
        <div class="r29-modal-note">被替换的版本会自动写入本机备份键，避免进度永久丢失。</div>
        <div class="r29-modal-actions">
          <button type="button" class="r29-btn subtle" id="r29-cf-offline">暂离线保留本机</button>
          <button type="button" class="r29-btn" id="r29-cf-local-win">用本机覆盖云端</button>
          <button type="button" class="r29-btn primary" id="r29-cf-cloud-win">加载云端最新</button>
        </div>
      </div>
    `;
    document.body.appendChild(conflictMaskEl);

    const errEl = conflictMaskEl.querySelector('#r29-cf-err');
    const runAction = async (act, btn) => {
      if (conflictBusy) return;
      conflictBusy = true;
      btn.disabled = true;
      const res = await resolveSaveConflict(act);
      conflictBusy = false;
      btn.disabled = false;
      if (act === 'offline' || res?.ok) {
        conflictMaskEl.hidden = true;
      } else {
        errEl.textContent = res?.error || '处理冲突失败，请重试';
        errEl.hidden = false;
        openConflictModal();
      }
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
    };
    conflictMaskEl.querySelector('#r29-cf-cloud-win').addEventListener('click', (e) => runAction('cloud', e.currentTarget));
    conflictMaskEl.querySelector('#r29-cf-local-win').addEventListener('click', (e) => runAction('local', e.currentTarget));
    conflictMaskEl.querySelector('#r29-cf-offline').addEventListener('click', (e) => runAction('offline', e.currentTarget));
  }
}

function handleOnlineShortcutClick() {
  const snap = getOnlineSnapshot();
  if (snap.cloudStatus === 'needs-nick') {
    openNicknameModal({ mode: 'first', allowOffline: true });
    return;
  }
  if (snap.cloudStatus === 'conflict') {
    openConflictModal();
    return;
  }
  openDrawer('online');
}

function mountOnlineControls() {
  ensureOnlineModals();
  ensureTierModal();
  syncOnlineChrome();
}

function syncOnlineChrome() {
  const snap = getOnlineSnapshot();
  const meta = cloudStatusLabel(snap);
  const dbgActive = isDebugActive();
  if (cloudChipEl) {
    cloudChipEl.className = `cloud-chip ${meta.cls}`.trim();
    cloudChipEl.title = meta.full;
    const txt = cloudChipEl.querySelector('#cloud-chip-txt');
    if (txt) txt.textContent = meta.text;
    // 主家园模式下仅在需要用户注意（需填昵称/冲突/错误）或未挂载家园画布时浮出云状态胶囊，避免遮挡家园 HUD
    const needsAttention = snap.cloudStatus === 'conflict' || snap.cloudStatus === 'error' || snap.cloudStatus === 'needs-nick';
    const showFallback = !openHomeFn && !isRaid28Active() && !isRaid28InProgress() && !inBattle;
    cloudChipEl.hidden = dbgActive || isRaid28Active() || isRaid28InProgress() || inBattle || (!needsAttention && !showFallback);
  }
  if (conflictMaskEl && !conflictMaskEl.hidden && snap.conflictServerPreview) {
    const srv = snap.conflictServerPreview;
    const revEl = conflictMaskEl.querySelector('#r29-cf-cloud-rev');
    const cEl = conflictMaskEl.querySelector('#r29-cf-cloud');
    if (revEl) revEl.textContent = `云端最新（v${srv.rev}）`;
    if (cEl) cEl.textContent = summarizeSave(srv.save);
  }
  if (tierMaskEl && !tierMaskEl.hidden) {
    updateTierSelectModal();
  }
}

function renderOnline(body) {
  if (isDebugActive()) {
    body.innerHTML = `<div class="r29-err-box">调试沙盒为纯单机模式，已隔离昵称、云存档同步、多人房间与交易。退出调试后恢复正常。</div>`;
    return;
  }
  body.innerHTML = `
    <div class="r29-sec" id="r29-prof-sec">
      <div class="r29-sec-head">
        <span class="r29-sec-title" id="r29-prof-name">训练家</span>
        <span class="r29-badge" id="r29-prof-badge">未连接</span>
      </div>
      <div class="r29-meta-line" id="r29-prof-meta"></div>
      <div class="r29-err-box" id="r29-prof-err" hidden></div>
      <div class="r29-action-grid">
        <button type="button" class="r29-btn" id="r29-btn-nick">修改昵称</button>
        <button type="button" class="r29-btn primary" id="r29-btn-cloud-act">立即同步</button>
      </div>
    </div>

    <div class="r29-sec" id="r29-room-lobby">
      <div class="r29-sec-head">
        <span class="r29-sec-title">多人联机房间（最多 4 人）</span>
        <span class="r29-badge" id="r29-lobby-badge">单机家园</span>
      </div>
      <button type="button" class="r29-btn primary" id="r29-btn-create">创建房间</button>
      <div class="r29-join-row">
        <input class="r29-input is-code" id="r29-room-code-input" type="text" maxlength="6" placeholder="输入6位房号" />
        <button type="button" class="r29-btn ok" id="r29-btn-join">加入房间</button>
      </div>
      <div class="r29-err-box" id="r29-lobby-err" hidden></div>
      <button type="button" class="r29-btn subtle" id="r29-btn-solo-lobby">回到单机</button>
    </div>

    <div class="r29-sec" id="r29-room-active" hidden>
      <div class="r29-sec-head">
        <span class="r29-sec-title" id="r29-room-title">联机房间</span>
        <span class="r29-badge ok" id="r29-room-status-badge">已连接</span>
      </div>
      <div class="r29-code-card">
        <div>
          <div class="r29-code-label">房间号</div>
          <div class="r29-code-val" id="r29-room-code-val">------</div>
        </div>
        <button type="button" class="r29-btn" id="r29-btn-copy">复制房号</button>
      </div>
      <div class="r29-meta-line" id="r29-room-role-line"></div>
      <div class="r29-tier-sec" id="r29-tier-sec">
        <div class="r29-tier-head">
          <span>远征难度档位</span>
          <span id="r29-tier-summary">--</span>
        </div>
        <div class="r29-tier-pills" id="r29-tier-pills"></div>
      </div>
      <div class="r29-player-list" id="r29-player-list"></div>
      <div class="r29-err-box" id="r29-room-err" hidden></div>
      <div class="r29-action-grid">
        <button type="button" class="r29-btn danger span-2" id="r29-btn-host-go" hidden>联机出发（选落点）</button>
        <button type="button" class="r29-btn ok span-2" id="r29-btn-ready" hidden>准备出发</button>
        <button type="button" class="r29-btn span-2" id="r29-btn-trade">队友交易</button>
        <button type="button" class="r29-btn" id="r29-btn-leave">退出房间</button>
        <button type="button" class="r29-btn subtle" id="r29-btn-solo-room">回到单机</button>
      </div>
    </div>
  `;

  const q = (sel) => body.querySelector(sel);
  const refs = {
    profName: q('#r29-prof-name'),
    profBadge: q('#r29-prof-badge'),
    profMeta: q('#r29-prof-meta'),
    profErr: q('#r29-prof-err'),
    btnNick: q('#r29-btn-nick'),
    btnCloudAct: q('#r29-btn-cloud-act'),
    lobbySec: q('#r29-room-lobby'),
    lobbyBadge: q('#r29-lobby-badge'),
    btnCreate: q('#r29-btn-create'),
    codeInput: q('#r29-room-code-input'),
    btnJoin: q('#r29-btn-join'),
    lobbyErr: q('#r29-lobby-err'),
    btnSoloLobby: q('#r29-btn-solo-lobby'),
    activeSec: q('#r29-room-active'),
    roomTitle: q('#r29-room-title'),
    roomStatusBadge: q('#r29-room-status-badge'),
    roomCodeVal: q('#r29-room-code-val'),
    btnCopy: q('#r29-btn-copy'),
    roomRoleLine: q('#r29-room-role-line'),
    tierSummary: q('#r29-tier-summary'),
    tierPills: q('#r29-tier-pills'),
    playerList: q('#r29-player-list'),
    roomErr: q('#r29-room-err'),
    btnHostGo: q('#r29-btn-host-go'),
    btnReady: q('#r29-btn-ready'),
    btnTrade: q('#r29-btn-trade'),
    btnLeave: q('#r29-btn-leave'),
    btnSoloRoom: q('#r29-btn-solo-room'),
  };
  onlineDrawerRefs = refs;
  refs.codeInput.value = joinCodeDraft;

  refs.codeInput.addEventListener('input', () => {
    const cleaned = refs.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (refs.codeInput.value !== cleaned) refs.codeInput.value = cleaned;
    joinCodeDraft = cleaned;
  });
  refs.codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      refs.btnJoin.click();
    }
  });

  refs.btnNick.addEventListener('click', () => {
    const snap = getOnlineSnapshot();
    if (!snap.signedIn || snap.offlineMode) {
      openNicknameModal({ mode: 'first', allowOffline: true });
    } else {
      openNicknameModal({ mode: 'rename' });
    }
  });

  refs.btnCloudAct.addEventListener('click', async () => {
    const snap = getOnlineSnapshot();
    if (snap.cloudStatus === 'conflict') {
      openConflictModal();
      return;
    }
    if (snap.cloudStatus === 'needs-nick') {
      openNicknameModal({ mode: 'first', allowOffline: true });
      return;
    }
    if (snap.offlineMode || !snap.signedIn) {
      const res = await retryOnlineConnect();
      if (!res.ok) openNicknameModal({ mode: 'connect-fail', error: res.error, allowOffline: true });
      else if (res.needsNick) openNicknameModal({ mode: 'first', allowOffline: true });
      else showToast(`已连接云端（v${res.state.rev}）`);
      return;
    }
    if (snap.localDirty && !isRaid28InProgress()) {
      const ok = queueCloudSave(state, { force: true });
      if (!ok) await refreshCloudSave();
    } else {
      await refreshCloudSave();
    }
  });

  refs.btnCreate.addEventListener('click', async () => {
    refs.btnCreate.disabled = true;
    const res = await createRoom();
    refs.btnCreate.disabled = false;
    if (!res.ok) {
      refs.lobbyErr.textContent = res.error || '创建房间失败';
      refs.lobbyErr.hidden = false;
      return;
    }
    refs.lobbyErr.hidden = true;
    showToast(`已创建房间：${res.code}`, 2400);
    updateOnlineDrawerInPlace();
  });

  refs.btnJoin.addEventListener('click', async () => {
    const code = normalizeRoomCode(refs.codeInput.value);
    if (!code) {
      refs.lobbyErr.textContent = '请输入 6 位字母或数字房间号';
      refs.lobbyErr.hidden = false;
      return;
    }
    refs.btnJoin.disabled = true;
    const res = await joinRoom(code);
    refs.btnJoin.disabled = false;
    if (!res.ok) {
      refs.lobbyErr.textContent = res.error || '加入房间失败';
      refs.lobbyErr.hidden = false;
      return;
    }
    joinCodeDraft = '';
    refs.codeInput.value = '';
    refs.lobbyErr.hidden = true;
    showToast(`已加入房间：${res.code}`, 2200);
    updateOnlineDrawerInPlace();
  });

  refs.btnSoloLobby.addEventListener('click', closeDrawer);
  refs.btnCopy.addEventListener('click', () => copyRoomCode());
  refs.btnHostGo.addEventListener('click', () => launchRaid28());
  refs.btnReady.addEventListener('click', () => {
    const next = !getLocalRoomReady();
    if (next && isTradeLocked()) {
      showToast('当前有待处理或交割中的交易，请先处理交易后再准备出发', 2800);
      openDrawer('trade');
      return;
    }
    setRoomReady(next);
    showToast(next ? '已标记为准备出发' : '已取消准备');
    updateOnlineDrawerInPlace();
  });
  refs.btnTrade.addEventListener('click', () => openTradeWith(''));
  refs.btnLeave.addEventListener('click', async () => {
    await leaveRoom();
    showToast('已退出房间');
    updateOnlineDrawerInPlace();
  });
  refs.btnSoloRoom.addEventListener('click', async () => {
    await leaveRoom();
    showToast('已退出联机，回到单机家园');
    closeDrawer();
  });

  updateOnlineDrawerInPlace();
}

function updateOnlineDrawerInPlace() {
  const refs = onlineDrawerRefs;
  if (!refs || drawerOpen !== 'online') return;
  const snap = getOnlineSnapshot();
  const meta = cloudStatusLabel(snap);

  refs.profName.textContent = snap.name ? `训练家：${snap.name}` : '未设置昵称';
  refs.profBadge.className = `r29-badge ${meta.badge}`.trim();
  refs.profBadge.textContent = meta.full;
  const shortPid = snap.pid ? `${snap.pid.slice(0, 10)}…` : '无';
  refs.profMeta.textContent = snap.offlineMode
    ? '离线模式：进度仅保存本机，不会上传云端，可随时重连。'
    : `公开ID：${shortPid} · 云端版本：v${snap.rev} · 局内仅结算后上传`;

  if (snap.cloudError && snap.cloudStatus !== 'offline') {
    refs.profErr.textContent = snap.cloudError;
    refs.profErr.hidden = false;
  } else {
    refs.profErr.hidden = true;
  }

  refs.btnNick.disabled = snap.offlineMode && !snap.signedIn;
  refs.btnCloudAct.textContent = snap.cloudStatus === 'conflict'
    ? '处理冲突'
    : snap.cloudStatus === 'needs-nick'
      ? '填写昵称'
      : (snap.offlineMode || !snap.signedIn ? '连接云端' : '立即同步');

  const inRoom = Boolean(snap.code);
  refs.lobbySec.hidden = inRoom;
  refs.activeSec.hidden = !inRoom;

  if (!inRoom) {
    const canRoom = Boolean(snap.signedIn && !snap.offlineMode);
    refs.lobbyBadge.textContent = canRoom ? '可创建/加入' : '需先连云端';
    refs.lobbyBadge.className = `r29-badge ${canRoom ? 'ok' : 'warn'}`;
    refs.btnCreate.disabled = !canRoom || snap.roomStatus === 'creating';
    refs.btnJoin.disabled = !canRoom || snap.roomStatus === 'joining';
    refs.codeInput.disabled = !canRoom;
    if (snap.roomError) {
      refs.lobbyErr.textContent = snap.roomError;
      refs.lobbyErr.hidden = false;
    } else {
      refs.lobbyErr.hidden = true;
    }
    return;
  }

  refs.roomTitle.textContent = `联机房间 · ${snap.players.length}/4 人`;
  refs.roomCodeVal.textContent = snap.code;
  const rBadge = snap.roomStatus === 'reconnecting'
    ? { cls: 'warn', txt: '重连中…' }
    : snap.roomStatus === 'leaving'
      ? { cls: 'warn', txt: '退出中…' }
      : { cls: 'ok', txt: '约1s同步' };
  refs.roomStatusBadge.className = `r29-badge ${rBadge.cls}`;
  refs.roomStatusBadge.textContent = rBadge.txt;

  const amHost = isRoomHost();
  const activeRank = strictTierRank(amHost ? selectedRaidRank : getRoomTierRank()) ?? 1;
  if (amHost) {
    const syncedHostRank = strictTierRank(getRoomTierRank());
    if (syncedHostRank !== null) selectedRaidRank = syncedHostRank;
  }
  const activeTier = getTier(strictTierRank(amHost ? selectedRaidRank : activeRank) ?? 1);
  const myAvg = getMyAvgLevel();
  refs.roomRoleLine.textContent = amHost
    ? '你是房主：可先设定档位并校验全员均级，点击「联机出发」选择档位与落点。'
    : '等待房主选择档位与落点出发：切换「准备出发」会同步我方真实均级。';

  if (refs.tierSummary) {
    refs.tierSummary.textContent = `${activeTier.name}（上限Lv.${activeTier.maxLevel}）`;
  }
  if (refs.tierPills) {
    refs.tierPills.innerHTML = '';
    for (const t of TIERS) {
      const ev = amHost ? evaluateTierForRoom(t.rank) : { ok: canEnter(state.team, t.rank) };
      const pill = document.createElement('button');
      pill.type = 'button';
      const isSel = t.rank === activeTier.rank;
      pill.className = `r29-tier-pill${isSel ? ' is-selected' : ''}${amHost ? '' : ' is-readonly'}`;
      pill.textContent = `${t.name.replace('级', '')} ≤${t.maxLevel}`;
      if (amHost) {
        pill.disabled = !ev.ok;
        pill.title = ev.ok
          ? `掉落${formatPct(t.lootRate)} 闪光1/${Math.round(1 / t.shinyRate)} 稀有${formatPct(t.rareRate)}`
          : (ev.missing?.length ? '有队友均级未同步' : '有成员真实均级超过上限');
        pill.addEventListener('click', () => {
          if (pill.disabled) return;
          const res = setRoomTierRank(t.rank);
          if (res.ok) {
            selectedRaidRank = res.rank;
            syncCampAvgLevel();
            showToast(`房间难度已设为「${t.name}」（上限 Lv.${t.maxLevel}）`);
            updateOnlineDrawerInPlace();
          }
        });
      } else {
        pill.disabled = false;
        pill.title = `上限Lv.${t.maxLevel} · 掉落${formatPct(t.lootRate)} · 闪光1/${Math.round(1 / t.shinyRate)} · 稀有${formatPct(t.rareRate)}`;
        pill.addEventListener('click', () => {
          showToast(isSel ? `房主当前档位：${t.name}（上限 Lv.${t.maxLevel}）` : '由房主统一选择档位');
        });
      }
      refs.tierPills.appendChild(pill);
    }
  }

  refs.playerList.innerHTML = '';
  for (const p of snap.players) {
    const isMe = Boolean(snap.pid && p.pid === snap.pid);
    const isHostP = Boolean(snap.host && p.pid === snap.host);
    const phase = p.state?.phase || 'camp';
    const ready = Boolean(p.state?.ready);
    const rawAvg = isMe ? myAvg : p.state?.avgLevel;
    const validAvg = typeof rawAvg === 'number' && Number.isFinite(rawAvg) && rawAvg > 0;
    const avgOk = validAvg && rawAvg <= activeTier.maxLevel;
    const avgBadge = validAvg
      ? `<span class="r29-badge ${avgOk ? 'ok' : 'err'}">均级${formatAvgLevel(rawAvg)}</span>`
      : `<span class="r29-badge warn">均级待同步</span>`;
    const row = document.createElement('div');
    row.className = `r29-player-row${isMe ? ' is-me' : ''}`;
    const stateBadge = phase === 'raid'
      ? `<span class="r29-badge warn">探险中</span>`
      : isHostP
        ? `<span class="r29-badge host">房主</span>`
        : ready
          ? `<span class="r29-badge ok">已准备</span>`
          : `<span class="r29-badge">未准备</span>`;
    row.innerHTML = `
      <span class="r29-player-name">${escapeHtml(p.name)}${isMe ? ' <span class="r29-badge">本机</span>' : ''}${isHostP && phase === 'raid' ? ' <span class="r29-badge host">房主</span>' : ''} ${avgBadge}</span>
      <span class="r29-player-actions">${stateBadge}</span>
    `;
    if (!isMe) {
      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.className = 'r29-mini-trade-btn';
      tBtn.textContent = '交易';
      tBtn.disabled = !canTradeNow() || snap.offlineMode || snap.conflictLocked;
      tBtn.title = canTradeNow() ? `与 ${p.name} 交易` : '仅限家园内交易';
      tBtn.addEventListener('click', () => openTradeWith(p.pid));
      row.querySelector('.r29-player-actions').appendChild(tBtn);
    }
    refs.playerList.appendChild(row);
  }

  const tradeLocked = isTradeLocked();
  const hostRoomEval = amHost ? evaluateTierForRoom(activeTier.rank) : null;
  if (snap.roomError) {
    refs.roomErr.textContent = snap.roomError;
    refs.roomErr.hidden = false;
  } else if (tradeLocked) {
    refs.roomErr.textContent = '当前有待处理或交割中的交易，已锁定发车；请先完成、拒绝或取消交易。';
    refs.roomErr.hidden = false;
  } else if (amHost && hostRoomEval && !hostRoomEval.ok) {
    refs.roomErr.textContent = hostRoomEval.missing.length
      ? `待同步均级：${hostRoomEval.missing.map((p) => p.name).join('、')}`
      : `当前档位「${activeTier.name}」有成员超上限：${hostRoomEval.blocked.map((p) => `${p.name}(Lv.${formatAvgLevel(p.avg)})`).join('、')}`;
    refs.roomErr.hidden = false;
  } else if (!amHost && !canEnter(state.team, activeTier.rank)) {
    refs.roomErr.textContent = `房主当前档位「${activeTier.name}」上限 Lv.${activeTier.maxLevel}，我方真实均级 Lv.${formatAvgLevel(myAvg)} 不符。`;
    refs.roomErr.hidden = false;
  } else {
    refs.roomErr.hidden = true;
  }

  refs.btnHostGo.hidden = !amHost;
  refs.btnHostGo.disabled = amHost && tradeLocked;
  refs.btnHostGo.textContent = amHost && tradeLocked ? '交易锁定中（不可出发）' : '联机出发（选落点）';
  refs.btnReady.hidden = amHost;
  const amReady = getLocalRoomReady();
  refs.btnReady.disabled = !amHost && !amReady && tradeLocked;
  refs.btnReady.textContent = amReady ? '取消准备' : (tradeLocked ? '交易锁定中（暂不可准备）' : '准备出发');
  refs.btnReady.className = `r29-btn ${amReady ? 'subtle' : 'ok'} span-2`;
  if (refs.btnTrade) {
    const hasIn = Boolean(tradeCtrl?.hasIncoming?.());
    const hasOut = Boolean(tradeCtrl?.hasOutgoing?.());
    refs.btnTrade.disabled = !canTradeNow() || snap.offlineMode || snap.conflictLocked;
    refs.btnTrade.className = `r29-btn ${hasIn ? 'trade-alert' : ''} span-2`.trim();
    refs.btnTrade.textContent = hasIn
      ? '队友交易（收到新邀约！）'
      : hasOut
        ? '队友交易（等待对方确认）'
        : '队友交易（仓库白名单）';
  }
}

function handleRoomBroadcast({ players, events, host, code }) {
  if (isDebugActive()) return;
  tradeCtrl?.handleRoomUpdate?.({ players, events, host, code });
  if (!code) {
    syncOnlineChrome();
    if (drawerOpen === 'online') updateOnlineDrawerInPlace();
    return;
  }
  if (Array.isArray(events) && events.length > 0) {
    for (const ev of events) {
      if (!ev || ev.type !== 'start') continue;
      if (ev.pid && online.pid && ev.pid === online.pid) continue;
      const dropId = typeof ev.data?.dropId === 'string' ? ev.data.dropId : '';
      const startMs = ev.data?.startMs ?? '';
      const dedupeKey = `${code}:${ev.seq ?? ''}:${dropId}:${startMs}`;
      if (handledStartKeys.has(dedupeKey)) continue;
      // Only handle camp auto-follow; host start broadcast & in-raid sync are handled by R29M
      if (mode !== 'camp' || isRaid28Active() || isRaid28InProgress() || inBattle) continue;
      handledStartKeys.add(dedupeKey);
      if (handledStartKeys.size > 40) {
        const first = handledStartKeys.values().next().value;
        handledStartKeys.delete(first);
      }
      const rawRank = ev.data?.rank;
      const startRank = rawRank === undefined ? 1 : strictTierRank(rawRank);
      if (startRank === null) {
        showToast('房主出发指令中的难度档位无效，已拒绝跟进', 3200);
        if (getLocalRoomReady()) setRoomReady(false);
        else syncCampAvgLevel({ force: true });
        continue;
      }
      const startTier = getTier(startRank);
      const myAvg = getMyAvgLevel();
      if (!state.team.some((m) => m && m.hp > 0)) {
        showToast('房主已出发，但当前队伍无存活精灵，无法跟进', 3000);
        if (getLocalRoomReady()) setRoomReady(false);
        else syncCampAvgLevel({ force: true });
        if (!hasAliveTeamMon()) openDrawer('rescue');
        else openDrawer('team');
        continue;
      }
      if (isTradeLocked()) {
        if (getLocalRoomReady()) setRoomReady(false);
        showToast('当前有待处理或交割中的交易，已暂缓自动跟进，请先处理交易', 3400);
        continue;
      }
      if (!canEnter(state.team, startRank)) {
        if (getLocalRoomReady()) setRoomReady(false);
        else syncCampAvgLevel({ force: true });
        showToast(`房主发起「${startTier.name}」（上限 Lv.${startTier.maxLevel}），我方真实均级 Lv.${formatAvgLevel(myAvg)} 不符，已拒绝跟进`, 3600);
        continue;
      }
      selectedRaidRank = startRank;
      syncCampAvgLevel();
      hideOnlineModals();
      closeDrawer();
      showToast(`房主已出发（${startTier.name}），自动跟进探险${dropId ? `（${dropId}）` : ''}…`, 2200);
      openRaid28Map(buildRaid28Host(startRank), dropId || undefined);
      break;
    }
  }
  syncOnlineChrome();
  if (drawerOpen === 'online') updateOnlineDrawerInPlace();
}

async function initOnlineR29() {
  configureOnline({
    getLocalSave: () => (isDebugActive() ? null : state),
    getLocalSaveRaw: () => (isDebugActive() ? null : getLocalCampSaveRaw()),
    getLocalAvgLevel: () => (isDebugActive() ? null : getMyAvgLevel()),
    onLoadServerSave: applyServerCampSave,
    canUpload: () => !isDebugActive() && !isRaid28InProgress(),
    canTrade: canTradeNow,
    onStatusChange: () => {
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
      if (drawerOpen === 'trade' && tradeDrawerBodyEl) {
        const sig = tradeViewSig();
        if (sig !== lastTradeViewSig) renderTrade(tradeDrawerBodyEl);
      }
    },
    onToast: (msg, ms) => showToast(msg, ms),
    onConflict: () => {
      if (!isDebugActive()) openConflictModal();
    },
  });
  tradeCtrl = createTradeController({
    online,
    requestRoomTrade,
    flushCloudSaveIfNeeded,
    pullCloudSaveAfterTrade,
    getStash: () => state.stash,
    getItems: () => ITEMS,
    getCloudSnapshot: getOnlineSnapshot,
    canTrade: canTradeNow,
    onChange: () => {
      syncOnlineChrome();
      if (drawerOpen === 'online') updateOnlineDrawerInPlace();
      if (drawerOpen === 'trade' && tradeDrawerBodyEl) renderTrade(tradeDrawerBodyEl);
    },
    onToast: (msg, ms) => showToast(msg, ms),
    onOpenConflict: () => {
      if (!isDebugActive()) openConflictModal();
    },
  });
  syncCampAvgLevel();
  online.subscribe(handleRoomBroadcast);

  const res = await bootOnline();
  if (isDebugActive()) return;
  syncCampAvgLevel();
  if (!res.ok) {
    openNicknameModal({ mode: 'connect-fail', error: res.error, allowOffline: true });
  } else if (res.needsNick) {
    openNicknameModal({ mode: 'first', allowOffline: false });
  } else if (res.loaded) {
    showToast(`已加载云端最新存档（${res.state.name} · v${res.state.rev}）`, 2600);
  } else if (res.uploadedInit) {
    showToast(`已保留本机存档并上传云端（${res.state.name}）`, 2400);
  }
  syncOnlineChrome();
}

function initDebugPE045() {
  if (!setupDebugFn) return;
  try {
    setupDebugFn({
      state,
      canEnter: () => !inBattle && !isRaid28Active() && !isRaid28InProgress() && !online.code && !isTradeLocked(),
      onChange: () => handleDebugChange(),
      toast: (msg, ms) => showToast(msg, ms),
    });
  } catch {
    // ignore debug init error to keep primary home playable
  }
  lastDebugActive = isDebugActive();
}

hydrateUiIcons();
bindEvents();
mountOnlineControls();
initDebugPE045();
ensurePrimaryHome();
syncHud();
if (interruptedRaidNotice) {
  showToast('检测到上次探险异常中断（刷新/关闭），已恢复入场前家园存档，未撤离战利品未带出', 3800);
}
initOnlineR29();
