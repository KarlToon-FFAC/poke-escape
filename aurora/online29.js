import './online29.css';

const PLAY_SLOT_KEY = 'poke-escape-aurora-play-slot-v1';
const LOCAL_CLOUD_BACKUP_KEY = 'poke-escape-aurora-r29-local-backup-v1';
const LOCAL_NICK_HINT_KEY = 'poke-escape-aurora-r29-nick-v1';

const PLAY_SLOT_RE = /^[a-zA-Z0-9_-]{16,128}$/;
const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
const EVENT_TYPE_RE = /^[a-zA-Z0-9_.:-]{1,32}$/;
const RESERVED_EVENT_TYPES = new Set(['join', 'leave', 'host']);
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
const INVISIBLE_ONLY_RE = /^[\p{Cf}\p{Z}]+$/u;
const FORBIDDEN_SECRET_KEYS = new Set(['playSlot', 'play_slot', 'X-Play-Slot', 'x-play-slot', 'auth_id', 'authId']);

const MAX_NAME_LEN = 20;
const MAX_SAVE_BYTES = 256 * 1024;
const MAX_STATE_BYTES = 4 * 1024 - 64;
const MAX_EVENT_DATA_BYTES = 2 * 1024 - 64;
const MAX_EVENTS_PER_SYNC = 20;
const MAX_PENDING_EVENTS = 60;
const FETCH_TIMEOUT_MS = 10000;
const SYNC_INTERVAL_MS = 1000;
const FAST_SYNC_DELAY_MS = 120;
const MAX_SYNC_BACKOFF_MS = 4000;

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function utf8Bytes(str) {
  if (textEncoder) return textEncoder.encode(str).byteLength;
  return str.length * 3;
}

function isPlainObject(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function cloneDeep(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(cloneDeep);
  const out = {};
  for (const [k, val] of Object.entries(v)) out[k] = cloneDeep(val);
  return out;
}

function stripSensitiveKeys(obj) {
  if (!isPlainObject(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_SECRET_KEYS.has(k)) continue;
    out[k] = cloneDeep(v);
  }
  return out;
}

function generateUuidV4() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  let hex = '';
  for (let i = 0; i < 16; i += 1) hex += bytes[i].toString(16).padStart(2, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function storageGet(key) {
  try {
    return hooks.storage?.getItem?.(key) ?? null;
  } catch {
    return null;
  }
}

function storageSet(key, val) {
  try {
    hooks.storage?.setItem?.(key, val);
    return true;
  } catch {
    return false;
  }
}

function getOrCreatePlaySlot() {
  const existing = storageGet(PLAY_SLOT_KEY);
  if (typeof existing === 'string' && PLAY_SLOT_RE.test(existing.trim())) {
    return existing.trim();
  }
  const created = generateUuidV4();
  storageSet(PLAY_SLOT_KEY, created);
  return created;
}

export function validateNickname(raw) {
  if (typeof raw !== 'string') return { ok: false, error: '请输入有效昵称' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: '昵称不能为空' };
  if (CONTROL_CHARS_RE.test(trimmed) || INVISIBLE_ONLY_RE.test(trimmed)) {
    return { ok: false, error: '昵称包含不支持的字符' };
  }
  if (Array.from(trimmed).length > MAX_NAME_LEN) {
    return { ok: false, error: `昵称不能超过 ${MAX_NAME_LEN} 个字符` };
  }
  return { ok: true, name: trimmed };
}

export function normalizeRoomCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : null;
}

function clonePlayers(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && typeof p.pid === 'string')
    .map((p) => ({
      pid: p.pid,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : '训练家',
      state: isPlainObject(p.state) ? cloneDeep(p.state) : null,
    }));
}

function isValidAvgLevel(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function normalizeTierRankStrict(raw) {
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  return null;
}

function getOwnRoomPlayer() {
  if (!pid || !Array.isArray(roomPlayers)) return null;
  return roomPlayers.find((p) => p && p.pid === pid) || null;
}

function getOwnRoomStateBase() {
  if (isPlainObject(pendingState)) return cloneDeep(pendingState);
  const own = getOwnRoomPlayer();
  if (own && isPlainObject(own.state)) return cloneDeep(own.state);
  return {};
}

function mergeStateObjects(base, patch) {
  const out = isPlainObject(base) ? cloneDeep(base) : {};
  const cleaned = stripSensitiveKeys(patch);
  if (!isPlainObject(cleaned)) return out;
  for (const [k, v] of Object.entries(cleaned)) {
    if (v === undefined) continue;
    out[k] = v;
  }
  return out;
}

function readHookAvgLevel() {
  try {
    const val = hooks.getLocalAvgLevel?.();
    return isValidAvgLevel(val) ? val : null;
  } catch {
    return null;
  }
}

function effectiveLocalAvgLevel() {
  const fromHook = readHookAvgLevel();
  if (fromHook !== null) {
    localAvgLevel = fromHook;
    return fromHook;
  }
  return localAvgLevel;
}

function defaultHooks() {
  return {
    fetchImpl: null,
    storage: defaultStorage(),
    getLocalSave: () => null,
    getLocalSaveRaw: () => null,
    getLocalAvgLevel: () => null,
    onLoadServerSave: null,
    canUpload: () => true,
    canTrade: () => true,
    onStatusChange: null,
    onToast: null,
    onRoomMessage: null,
    onConflict: null,
    syncIntervalMs: SYNC_INTERVAL_MS,
    fastSyncDelayMs: FAST_SYNC_DELAY_MS,
    timeoutMs: FETCH_TIMEOUT_MS,
  };
}

let hooks = defaultHooks();

// Internal identity / cloud save state (playSlot is NEVER exposed on `online` or UI)
let playSlot = null;
let pid = null;
let nick = '';
let signedIn = false;
let offlineMode = false;
let serverRev = 0;
let cloudStatus = 'idle'; // idle | checking | needs-nick | syncing | synced | conflict | error | offline
let cloudError = '';
let lastSyncAt = 0;
let lastUploadedJson = null;
let localDirty = false;
let saveInFlight = false;
let queuedSave = null;
let conflictLocked = false;
let conflictLocalSave = null;
let conflictServerPreview = null; // { save, rev, name }
let lastFailedSave = null;
let localReady = false;
let localPhase = 'camp';
let localAvgLevel = null;
let localTierRank = 1;

// Internal room state
let roomCode = null;
let roomHost = null;
let roomPlayers = [];
let roomSeq = 0;
let lastDispatchedSeq = 0;
let roomEpoch = 0;
let roomStatus = 'idle'; // idle | creating | joining | connected | reconnecting | leaving
let roomError = '';
let syncErrorCount = 0;
let syncTimer = null;
let syncTimerDueAt = 0;
let roomOpChain = Promise.resolve();
let pendingState = null;
let dirtyState = false;
let stateVersion = 0;
let pendingEvents = [];

const subscribers = new Set();

function emitStatus() {
  try {
    hooks.onStatusChange?.(getOnlineSnapshot());
  } catch {
    // ignore listener error
  }
}

function toast(msg, ms = 2200) {
  try {
    hooks.onToast?.(msg, ms);
  } catch {
    // ignore toast error
  }
}

function notifySubscribers(events = []) {
  const payload = {
    players: clonePlayers(roomPlayers),
    events: Array.isArray(events) ? events.map(cloneDeep) : [],
    host: roomHost,
    code: roomCode,
  };
  for (const fn of [...subscribers]) {
    try {
      fn(payload);
    } catch {
      // keep other subscribers alive
    }
  }
}

function ensureSlot() {
  if (!playSlot) playSlot = getOrCreatePlaySlot();
  return playSlot;
}

function clearSyncTimer() {
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
    syncTimerDueAt = 0;
  }
}

function scheduleSync(delayMs = hooks.syncIntervalMs) {
  if (!roomCode || roomStatus === 'leaving') return;
  const now = Date.now();
  const safeDelay = Math.max(0, Number(delayMs) || 0);
  if (syncTimer !== null && syncTimerDueAt <= now + safeDelay + 10) {
    return;
  }
  clearSyncTimer();
  const epoch = roomEpoch;
  syncTimerDueAt = now + safeDelay;
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncTimerDueAt = 0;
    if (epoch !== roomEpoch || !roomCode || roomStatus === 'leaving') return;
    runQueuedSync(epoch);
  }, safeDelay);
}

function enqueueRoomOp(fn) {
  const next = roomOpChain.then(fn, fn);
  roomOpChain = next.catch(() => {});
  return next;
}

function backupLocalSave(rawOrObj, reason) {
  if (!rawOrObj) return false;
  let saveObj = rawOrObj;
  if (typeof rawOrObj === 'string') {
    try {
      saveObj = JSON.parse(rawOrObj);
    } catch {
      return false;
    }
  }
  if (!saveObj || typeof saveObj !== 'object') return false;
  return storageSet(
    LOCAL_CLOUD_BACKUP_KEY,
    JSON.stringify({ savedAt: Date.now(), reason, save: saveObj }),
  );
}

function friendlyFetchError(err, fallback = '网络请求失败，请检查网络或稍后重试') {
  if (err?.name === 'AbortError') return '连接服务器超时，请重试或离线游玩';
  return fallback;
}

async function apiRequest(path, { method = 'GET', body = undefined } = {}) {
  const fetcher = hooks.fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    return { ok: false, status: 0, networkError: true, error: '当前环境不支持网络请求' };
  }
  const slot = ensureSlot();
  const headers = {
    'X-Play-Slot': slot,
    Accept: 'application/json',
  };
  let serializedBody;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(body);
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  if (controller && hooks.timeoutMs > 0) {
    timer = setTimeout(() => controller.abort(), hooks.timeoutMs);
  }
  try {
    const res = await fetcher(path, {
      method,
      headers,
      body: serializedBody,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    let data = null;
    let text = '';
    try {
      text = await res.text();
      if (text) data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (!res.ok) {
      const serverErr = typeof data?.error === 'string' && data.error.trim()
        ? data.error.trim()
        : res.status === 404
          ? '云服务接口不可用'
          : res.status === 401
            ? '请先填写昵称'
            : res.status === 409
              ? '版本冲突'
              : res.status >= 500
                ? '云服务暂时异常，请稍后重试'
                : `请求失败（${res.status}）`;
      return { ok: false, status: res.status, data, error: serverErr, networkError: false };
    }
    if (!isPlainObject(data)) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: '云服务响应格式异常（当前可能是静态离线预览）',
        networkError: false,
      };
    }
    return { ok: true, status: res.status, data, error: '', networkError: false };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: friendlyFetchError(err),
      networkError: true,
    };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function buildCompactState(snapshot) {
  const cleaned = stripSensitiveKeys(snapshot);
  if (cleaned === null) return { ok: true, value: null };
  if (!isPlainObject(cleaned)) return { ok: false, error: '状态快照必须是对象或 null' };
  let text;
  try {
    text = JSON.stringify(cleaned);
  } catch {
    return { ok: false, error: '状态快照无法序列化' };
  }
  if (utf8Bytes(text) > MAX_STATE_BYTES) {
    return { ok: false, error: '状态快照过大' };
  }
  return { ok: true, value: cleaned };
}

function applyServerSaveFromMe(serverSave, nextRev, backupReason = 'auto-load-cloud') {
  serverRev = Number.isSafeInteger(nextRev) && nextRev >= 0 ? nextRev : 0;
  if (isPlainObject(serverSave)) {
    const localRaw = hooks.getLocalSaveRaw?.() ?? null;
    const localObj = hooks.getLocalSave?.() ?? null;
    const serverJson = JSON.stringify(serverSave);
    if (localRaw && localRaw !== serverJson) {
      backupLocalSave(localRaw, backupReason);
    } else if (!localRaw && localObj) {
      const lj = JSON.stringify(localObj);
      if (lj !== serverJson) backupLocalSave(localObj, backupReason);
    }
    if (hooks.canUpload?.()) {
      const applied = hooks.onLoadServerSave?.(cloneDeep(serverSave));
      const finalObj = applied && typeof applied === 'object' ? applied : (hooks.getLocalSave?.() ?? serverSave);
      lastUploadedJson = JSON.stringify(finalObj);
      localDirty = false;
      conflictLocked = false;
      conflictLocalSave = null;
      conflictServerPreview = null;
      lastFailedSave = null;
      cloudStatus = 'synced';
      cloudError = '';
      lastSyncAt = Date.now();
      return { loaded: true, uploadedInit: false };
    }
    // Mid-raid safety: never mutate live raid state
    cloudStatus = 'synced';
    cloudError = '';
    return { loaded: false, deferred: true, uploadedInit: false };
  }

  // Server has no save yet: preserve existing local save and queue initial upload
  lastUploadedJson = null;
  conflictLocked = false;
  conflictLocalSave = null;
  conflictServerPreview = null;
  cloudStatus = 'synced';
  cloudError = '';
  lastSyncAt = Date.now();
  const localObj = hooks.getLocalSave?.();
  if (localObj && hooks.canUpload?.()) {
    queueCloudSave(localObj, { reason: 'init', force: true });
    return { loaded: false, uploadedInit: true };
  }
  return { loaded: false, uploadedInit: false };
}

function handleRoomGone(message = '房间已解散或已过期') {
  clearSyncTimer();
  roomEpoch += 1;
  roomCode = null;
  roomHost = null;
  roomPlayers = [];
  roomSeq = 0;
  lastDispatchedSeq = 0;
  pendingEvents = [];
  pendingState = null;
  dirtyState = false;
  localReady = false;
  roomStatus = 'idle';
  roomError = message;
  syncErrorCount = 0;
  notifySubscribers([]);
  emitStatus();
  toast(message, 2600);
}

function runQueuedSync(expectedEpoch) {
  return enqueueRoomOp(async () => {
    if (expectedEpoch !== roomEpoch || !roomCode || roomStatus === 'leaving') return null;
    const code = roomCode;
    const since = roomSeq;
    const sendState = dirtyState;
    const stateVersionAtSend = stateVersion;
    const stateToSend = sendState ? (pendingState === null ? null : cloneDeep(pendingState)) : undefined;
    const batch = pendingEvents.splice(0, MAX_EVENTS_PER_SYNC);
    if (sendState) dirtyState = false;

    const body = { code, since };
    if (sendState) body.state = stateToSend;
    if (batch.length > 0) body.events = batch;

    const res = await apiRequest('/api/room/sync', { method: 'POST', body });
    if (expectedEpoch !== roomEpoch || roomCode !== code || roomStatus === 'leaving') {
      return null;
    }

    if (!res.ok) {
      if (res.status === 403 || res.status === 404) {
        handleRoomGone(res.error || '房间已解散或已过期');
        return null;
      }
      if (res.status === 400 || res.status === 413) {
        roomError = res.error || '同步数据被拒绝';
        emitStatus();
        scheduleSync(hooks.syncIntervalMs);
        return null;
      }
      // Transient failure: preserve unsent state & events for retry
      if (batch.length > 0) {
        pendingEvents = batch.concat(pendingEvents).slice(0, MAX_PENDING_EVENTS);
      }
      if (sendState && stateVersion === stateVersionAtSend) {
        dirtyState = true;
      }
      syncErrorCount += 1;
      roomStatus = 'reconnecting';
      roomError = res.error || '联机连接波动，正在重试';
      emitStatus();
      const backoff = Math.min(MAX_SYNC_BACKOFF_MS, hooks.syncIntervalMs + syncErrorCount * 600);
      scheduleSync(backoff);
      return null;
    }

    const d = res.data;
    roomHost = typeof d.host === 'string' ? d.host : roomHost;
    roomPlayers = clonePlayers(d.players);
    if (Number.isInteger(d.seq) && d.seq >= roomSeq) roomSeq = d.seq;

    const rawEvents = Array.isArray(d.events) ? d.events : [];
    const freshEvents = [];
    for (const ev of rawEvents) {
      if (!ev || typeof ev !== 'object') continue;
      if (!Number.isInteger(ev.seq)) continue;
      if (ev.seq <= lastDispatchedSeq) continue;
      freshEvents.push(ev);
    }
    freshEvents.sort((a, b) => a.seq - b.seq);
    if (freshEvents.length > 0) {
      lastDispatchedSeq = freshEvents[freshEvents.length - 1].seq;
    }

    syncErrorCount = 0;
    roomStatus = 'connected';
    roomError = '';
    if (freshEvents.length > 0) {
      notifySubscribers(freshEvents);
    } else {
      notifySubscribers([]);
    }
    emitStatus();

    const nextDelay = (pendingEvents.length > 0 || dirtyState) ? hooks.fastSyncDelayMs : hooks.syncIntervalMs;
    scheduleSync(nextDelay);
    return d;
  });
}

async function drainSaveQueue() {
  if (saveInFlight) return;
  saveInFlight = true;
  try {
    while (queuedSave) {
      if (!signedIn || offlineMode || conflictLocked || !hooks.canUpload?.()) {
        if (!hooks.canUpload?.()) {
          // Drop queued mid-raid non-settlement snapshots; caller keeps local safety
          queuedSave = null;
        }
        break;
      }
      const item = queuedSave;
      queuedSave = null;

      if (!item.opts?.force && item.json === lastUploadedJson) {
        if (cloudStatus === 'syncing') {
          cloudStatus = 'synced';
          emitStatus();
        }
        continue;
      }

      if (utf8Bytes(item.json) > MAX_SAVE_BYTES) {
        localDirty = true;
        lastFailedSave = item.save;
        cloudStatus = 'error';
        cloudError = '存档超过云端 256KB 上限，已仅保留本地';
        emitStatus();
        break;
      }

      cloudStatus = 'syncing';
      cloudError = '';
      emitStatus();

      const res = await apiRequest('/api/save', {
        method: 'POST',
        body: { save: item.save, rev: serverRev },
      });

      if (res.ok) {
        const nextRev = res.data?.rev;
        serverRev = Number.isSafeInteger(nextRev) && nextRev >= 0 ? nextRev : serverRev + 1;
        lastUploadedJson = item.json;
        localDirty = false;
        lastFailedSave = null;
        conflictLocked = false;
        conflictLocalSave = null;
        conflictServerPreview = null;
        cloudError = '';
        lastSyncAt = Date.now();
        cloudStatus = queuedSave ? 'syncing' : 'synced';
        emitStatus();
        continue;
      }

      if (res.status === 409) {
        conflictLocked = true;
        conflictLocalSave = cloneDeep(item.save);
        localDirty = true;
        queuedSave = null;
        cloudStatus = 'conflict';
        cloudError = res.error || '云存档版本冲突，请确认保留版本（不会自动覆盖）';
        emitStatus();
        const me = await apiRequest('/api/me');
        if (me.ok && me.data?.signedIn) {
          conflictServerPreview = {
            save: isPlainObject(me.data.save) ? cloneDeep(me.data.save) : null,
            rev: Number.isSafeInteger(me.data.rev) ? me.data.rev : serverRev,
            name: typeof me.data.name === 'string' ? me.data.name : nick,
          };
        }
        emitStatus();
        try {
          hooks.onConflict?.(getOnlineSnapshot());
        } catch {
          // ignore
        }
        break;
      }

      localDirty = true;
      lastFailedSave = cloneDeep(item.save);
      queuedSave = null;
      cloudStatus = 'error';
      cloudError = res.error || '云存档上传失败，本地存档已保留';
      emitStatus();
      break;
    }
  } finally {
    saveInFlight = false;
    if (queuedSave && signedIn && !offlineMode && !conflictLocked && hooks.canUpload?.()) {
      drainSaveQueue();
    }
  }
}

export function configureOnline(customHooks = {}) {
  hooks = { ...defaultHooks(), ...customHooks };
  playSlot = null;
}

export function getRoomTierRank() {
  if (roomCode && roomHost && Array.isArray(roomPlayers)) {
    if (pid && roomHost === pid) {
      const pendingRank = normalizeTierRankStrict(pendingState?.rank);
      if (pendingRank !== null) return pendingRank;
      return localTierRank;
    }
    const hostPlayer = roomPlayers.find((p) => p && p.pid === roomHost);
    const hostRank = normalizeTierRankStrict(hostPlayer?.state?.rank);
    if (hostRank !== null) return hostRank;
  }
  return localTierRank;
}

export function getOnlineSnapshot() {
  return {
    pid,
    name: nick,
    signedIn,
    offlineMode,
    rev: serverRev,
    cloudStatus,
    cloudError,
    lastSyncAt,
    localDirty,
    conflictLocked,
    conflictLocalSave: conflictLocalSave ? cloneDeep(conflictLocalSave) : null,
    conflictServerPreview: conflictServerPreview ? cloneDeep(conflictServerPreview) : null,
    nickHint: storageGet(LOCAL_NICK_HINT_KEY) || '',
    code: roomCode,
    host: roomHost,
    players: clonePlayers(roomPlayers),
    roomStatus,
    roomError,
    isHost: Boolean(roomCode && pid && roomHost === pid),
    localReady,
    localPhase,
    avgLevel: effectiveLocalAvgLevel(),
    tierRank: getRoomTierRank(),
  };
}

export function getLocalRoomReady() {
  return localReady;
}

export function isRoomHost() {
  return Boolean(roomCode && pid && roomHost === pid);
}

export async function bootOnline() {
  ensureSlot();
  offlineMode = false;
  cloudStatus = 'checking';
  cloudError = '';
  emitStatus();

  const res = await apiRequest('/api/me');
  if (!res.ok) {
    cloudStatus = 'error';
    cloudError = res.error || '无法连接云存档服务，可重试或离线游玩';
    emitStatus();
    return { ok: false, status: res.status, error: cloudError, state: getOnlineSnapshot() };
  }

  const d = res.data;
  const serverName = typeof d.name === 'string' ? d.name.trim() : '';
  if (d.signedIn === true && serverName) {
    pid = typeof d.pid === 'string' ? d.pid : null;
    nick = serverName;
    signedIn = true;
    storageSet(LOCAL_NICK_HINT_KEY, nick);
    const applyRes = applyServerSaveFromMe(d.save, d.rev);
    emitStatus();
    return { ok: true, needsNick: false, ...applyRes, state: getOnlineSnapshot() };
  }

  // First visit or nickname not set yet: require nickname input
  pid = typeof d.pid === 'string' ? d.pid : null;
  nick = '';
  signedIn = false;
  serverRev = Number.isSafeInteger(d.rev) && d.rev >= 0 ? d.rev : 0;
  cloudStatus = 'needs-nick';
  cloudError = '';
  emitStatus();
  return { ok: true, needsNick: true, state: getOnlineSnapshot() };
}

export async function retryOnlineConnect() {
  return bootOnline();
}

export function enterOfflineMode(reason = '当前为离线游玩模式，进度仅保存在本机') {
  clearSyncTimer();
  roomEpoch += 1;
  roomCode = null;
  roomHost = null;
  roomPlayers = [];
  roomSeq = 0;
  lastDispatchedSeq = 0;
  pendingEvents = [];
  pendingState = null;
  dirtyState = false;
  roomStatus = 'idle';
  roomError = '';
  localReady = false;
  offlineMode = true;
  queuedSave = null;
  cloudStatus = 'offline';
  cloudError = reason;
  notifySubscribers([]);
  emitStatus();
  return getOnlineSnapshot();
}

export async function submitNickname(rawName) {
  const checked = validateNickname(rawName);
  if (!checked.ok) {
    cloudError = checked.error;
    emitStatus();
    return { ok: false, error: checked.error };
  }

  const prevStatus = cloudStatus;
  const wasSignedIn = signedIn;
  cloudStatus = 'syncing';
  cloudError = '';
  emitStatus();

  const res = await apiRequest('/api/profile', {
    method: 'POST',
    body: { name: checked.name },
  });
  if (!res.ok) {
    cloudStatus = prevStatus === 'synced' ? 'error' : (signedIn ? 'error' : 'needs-nick');
    cloudError = res.error || '昵称保存失败，请重试或离线游玩';
    emitStatus();
    return { ok: false, error: cloudError };
  }

  const nextName = typeof res.data?.name === 'string' && res.data.name.trim()
    ? res.data.name.trim()
    : checked.name;
  pid = typeof res.data?.pid === 'string' ? res.data.pid : pid;
  nick = nextName;
  signedIn = true;
  offlineMode = false;
  storageSet(LOCAL_NICK_HINT_KEY, nick);

  if (!wasSignedIn) {
    // Pull freshest save + rev immediately after first profile binding
    const me = await apiRequest('/api/me');
    if (me.ok && me.data?.signedIn === true) {
      if (typeof me.data.pid === 'string') pid = me.data.pid;
      if (typeof me.data.name === 'string' && me.data.name.trim()) nick = me.data.name.trim();
      applyServerSaveFromMe(me.data.save, me.data.rev);
    } else if (cloudStatus === 'syncing') {
      cloudStatus = 'error';
      cloudError = me.error || '昵称已设置，但读取云存档失败，请稍后重试';
    }
  } else {
    cloudStatus = conflictLocked ? 'conflict' : (localDirty && prevStatus === 'error' ? 'error' : 'synced');
    cloudError = conflictLocked ? cloudError : '';
  }

  emitStatus();
  return { ok: true, pid, name: nick, state: getOnlineSnapshot() };
}

export function queueCloudSave(snapshot, opts = {}) {
  if (!snapshot || typeof snapshot !== 'object') return false;
  // Strict raid protection: never upload non-settlement data during an active raid
  if (!hooks.canUpload?.()) return false;
  if (!signedIn || offlineMode) {
    localDirty = true;
    emitStatus();
    return false;
  }
  const cloned = cloneDeep(snapshot);
  if (conflictLocked) {
    conflictLocalSave = cloned;
    localDirty = true;
    emitStatus();
    return false;
  }
  let json;
  try {
    json = JSON.stringify(cloned);
  } catch {
    return false;
  }
  if (!opts.force && !localDirty && json === lastUploadedJson && !saveInFlight && !queuedSave) {
    return false;
  }
  queuedSave = { save: cloned, json, opts };
  localDirty = true;
  drainSaveQueue();
  return true;
}

export async function refreshCloudSave() {
  if (!signedIn || offlineMode) return bootOnline();
  if (saveInFlight) {
    return { ok: false, error: '正在上传存档，请稍候' };
  }
  cloudStatus = 'syncing';
  cloudError = '';
  emitStatus();
  const me = await apiRequest('/api/me');
  if (!me.ok) {
    cloudStatus = conflictLocked ? 'conflict' : 'error';
    cloudError = me.error || '读取云存档失败';
    emitStatus();
    return { ok: false, error: cloudError };
  }
  if (me.data?.signedIn !== true) {
    signedIn = false;
    cloudStatus = 'needs-nick';
    emitStatus();
    return { ok: false, needsNick: true };
  }
  if (conflictLocked) {
    conflictServerPreview = {
      save: isPlainObject(me.data.save) ? cloneDeep(me.data.save) : null,
      rev: Number.isSafeInteger(me.data.rev) ? me.data.rev : serverRev,
      name: typeof me.data.name === 'string' ? me.data.name : nick,
    };
    cloudStatus = 'conflict';
    emitStatus();
    return { ok: true, conflict: true, state: getOnlineSnapshot() };
  }
  applyServerSaveFromMe(me.data.save, me.data.rev);
  emitStatus();
  return { ok: true, state: getOnlineSnapshot() };
}

function waitMs(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function flushCloudSaveIfNeeded() {
  if (!signedIn || offlineMode) {
    return { ok: false, error: '当前离线或未设置昵称，无法同步云存档' };
  }
  if (conflictLocked) {
    return { ok: false, conflict: true, error: '云存档存在冲突，请先处理冲突后再交易' };
  }
  if (!hooks.canUpload?.()) {
    return { ok: false, error: '探险局内无法同步营地云存档' };
  }
  if (!saveInFlight && localDirty) {
    const localObj = hooks.getLocalSave?.();
    if (localObj) {
      queueCloudSave(localObj, { force: true, reason: 'pre-trade' });
    }
  }
  let waited = 0;
  while ((saveInFlight || queuedSave) && waited < FETCH_TIMEOUT_MS + 1000) {
    await waitMs(40);
    waited += 40;
  }
  if (conflictLocked) {
    return { ok: false, conflict: true, error: '云存档存在冲突，请先处理冲突后再交易' };
  }
  if (cloudStatus === 'error') {
    return { ok: false, error: cloudError || '云存档同步失败，请重试后再交易' };
  }
  if (saveInFlight) {
    return { ok: false, error: '云存档正在上传，请稍候再试' };
  }
  return { ok: true, rev: serverRev };
}

export async function pullCloudSaveAfterTrade() {
  if (!signedIn || offlineMode) {
    return { ok: false, error: '当前离线，无法拉取交易后云存档' };
  }
  if (!hooks.canUpload?.()) {
    return { ok: false, deferred: true, error: '局内暂缓覆盖营地存档，返营后自动拉取' };
  }
  // Drop stale queued camp saves so an old snapshot can NEVER overwrite the settled trade.
  queuedSave = null;
  let waited = 0;
  while (saveInFlight && waited < FETCH_TIMEOUT_MS + 1000) {
    await waitMs(40);
    waited += 40;
  }
  // Drop again in case anything enqueued while waiting.
  queuedSave = null;
  cloudStatus = 'syncing';
  cloudError = '';
  emitStatus();

  const me = await apiRequest('/api/me');
  if (!me.ok) {
    cloudStatus = 'error';
    cloudError = me.error || '交易完成，但拉取最新云存档失败，请点击立即同步';
    emitStatus();
    return { ok: false, error: cloudError };
  }
  if (me.data?.signedIn !== true) {
    signedIn = false;
    cloudStatus = 'needs-nick';
    emitStatus();
    return { ok: false, needsNick: true, error: '请重新确认昵称后再同步' };
  }

  // Always prefer the authoritative server save after a completed trade (old local is backed up).
  conflictLocked = false;
  conflictLocalSave = null;
  conflictServerPreview = null;
  lastFailedSave = null;
  localDirty = false;
  applyServerSaveFromMe(me.data.save, me.data.rev, 'post-trade-sync');
  emitStatus();
  return { ok: true, rev: serverRev, state: getOnlineSnapshot() };
}

export function requestRoomTrade({ action, tradeId = undefined, to = undefined, give = undefined, want = undefined } = {}) {
  if (action !== 'propose' && action !== 'status' && action !== 'accept' && action !== 'cancel') {
    return Promise.resolve({ ok: false, status: 400, trade: null, error: '无效的交易操作' });
  }
  if (!signedIn || offlineMode) {
    return Promise.resolve({ ok: false, status: 401, trade: null, error: '请先设置昵称并连接云端' });
  }
  if (!roomCode || roomStatus === 'leaving') {
    return Promise.resolve({ ok: false, status: 400, trade: null, error: '请先加入联机房间' });
  }
  if (action !== 'status' && !hooks.canTrade?.()) {
    return Promise.resolve({ ok: false, status: 403, trade: null, error: '仅限在营地内进行队友交易' });
  }

  const code = roomCode;
  const expectedEpoch = roomEpoch;
  const payload = { code, action };
  if (typeof tradeId === 'string' && tradeId) payload.tradeId = tradeId;
  if (typeof to === 'string' && to) payload.to = to;
  if (isPlainObject(give)) payload.give = stripSensitiveKeys(give);
  if (isPlainObject(want)) payload.want = stripSensitiveKeys(want);

  return enqueueRoomOp(async () => {
    if (expectedEpoch !== roomEpoch || roomCode !== code || roomStatus === 'leaving') {
      return { ok: false, status: 409, trade: null, error: '房间已切换，请重试' };
    }
    const res = await apiRequest('/api/room/trade', { method: 'POST', body: payload });
    if (expectedEpoch !== roomEpoch || roomCode !== code || roomStatus === 'leaving') {
      return { ok: false, status: 409, trade: null, error: '房间已切换，请重试' };
    }
    if (!res.ok) {
      if (
        res.status === 404
        && typeof res.error === 'string'
        && res.error.includes('房间')
      ) {
        handleRoomGone(res.error);
      } else if (
        res.status === 403
        && typeof res.error === 'string'
        && res.error.includes('你不在该房间中')
      ) {
        handleRoomGone(res.error);
      }
      return { ok: false, status: res.status, trade: null, error: res.error || '交易请求失败' };
    }
    const trade = isPlainObject(res.data?.trade) ? cloneDeep(res.data.trade) : null;
    if (roomCode && roomStatus !== 'leaving') {
      scheduleSync(hooks.fastSyncDelayMs);
    }
    return { ok: true, status: res.status, trade, error: '' };
  });
}

export async function resolveSaveConflict(action) {
  if (action === 'offline') {
    conflictLocked = false;
    return enterOfflineMode('已保留本地存档并切换为离线游玩');
  }
  if (!signedIn) return { ok: false, error: '请先设置昵称连接云端' };
  if (!hooks.canUpload?.()) {
    return { ok: false, error: '探险局内禁止覆盖或切换云存档，请结算后再操作' };
  }

  cloudStatus = 'syncing';
  cloudError = '';
  emitStatus();

  const me = await apiRequest('/api/me');
  if (!me.ok || me.data?.signedIn !== true) {
    cloudStatus = 'conflict';
    cloudError = me.error || '无法重新拉取云端版本，请稍后再试';
    emitStatus();
    return { ok: false, error: cloudError };
  }

  const latestRev = Number.isSafeInteger(me.data.rev) && me.data.rev >= 0 ? me.data.rev : 0;
  const latestServerSave = isPlainObject(me.data.save) ? me.data.save : null;

  if (action === 'cloud') {
    const localToBackup = conflictLocalSave || hooks.getLocalSave?.();
    if (localToBackup) backupLocalSave(localToBackup, 'conflict-chose-cloud');
    conflictLocked = false;
    conflictLocalSave = null;
    conflictServerPreview = null;
    applyServerSaveFromMe(latestServerSave, latestRev);
    emitStatus();
    toast(`已加载云端最新存档（v${latestRev}），旧本地档已备份`, 2800);
    return { ok: true, action: 'cloud', state: getOnlineSnapshot() };
  }

  if (action === 'local') {
    const candidate = cloneDeep(conflictLocalSave || hooks.getLocalSave?.());
    if (!candidate) {
      cloudStatus = 'conflict';
      cloudError = '未找到可上传的本地存档';
      emitStatus();
      return { ok: false, error: cloudError };
    }
    if (latestServerSave) backupLocalSave(latestServerSave, 'conflict-before-overwrite-cloud');
    serverRev = latestRev;
    conflictLocked = false;
    conflictLocalSave = null;
    conflictServerPreview = null;
    const json = JSON.stringify(candidate);
    queuedSave = { save: candidate, json, opts: { force: true, reason: 'conflict-local-win' } };
    await drainSaveQueue();
    if (cloudStatus === 'synced') {
      toast(`已用本机存档更新云端（v${serverRev}）`, 2600);
      return { ok: true, action: 'local', state: getOnlineSnapshot() };
    }
    return { ok: false, error: cloudError || '覆盖云端失败', state: getOnlineSnapshot() };
  }

  return { ok: false, error: '未知冲突处理操作' };
}

export function createRoom() {
  if (!signedIn || offlineMode) {
    return Promise.resolve({ ok: false, error: '请先设置昵称并连接云端' });
  }
  return enqueueRoomOp(async () => {
    clearSyncTimer();
    if (roomCode) {
      const oldCode = roomCode;
      const oldSeq = roomSeq;
      roomEpoch += 1;
      await apiRequest('/api/room/leave', { method: 'POST', body: { code: oldCode, since: oldSeq } });
      roomCode = null;
      roomHost = null;
      roomPlayers = [];
      roomSeq = 0;
      lastDispatchedSeq = 0;
      pendingEvents = [];
      pendingState = null;
      dirtyState = false;
    }

    roomStatus = 'creating';
    roomError = '';
    emitStatus();

    const res = await apiRequest('/api/room/create', { method: 'POST', body: {} });
    if (!res.ok) {
      roomStatus = 'idle';
      roomError = res.error || '创建房间失败';
      emitStatus();
      return { ok: false, error: roomError };
    }

    const d = res.data;
    roomEpoch += 1;
    roomCode = d.code;
    roomHost = d.host;
    roomPlayers = clonePlayers(d.players);
    roomSeq = Number.isInteger(d.seq) ? d.seq : 0;
    lastDispatchedSeq = roomSeq;
    pendingEvents = [];
    localReady = false;
    localPhase = 'camp';
    const avgCreate = effectiveLocalAvgLevel();
    pendingState = {
      phase: 'camp',
      ready: false,
      ...(avgCreate !== null ? { avgLevel: avgCreate } : {}),
      rank: localTierRank,
    };
    dirtyState = true;
    stateVersion += 1;
    syncErrorCount = 0;
    roomStatus = 'connected';
    roomError = '';
    notifySubscribers([]);
    emitStatus();
    scheduleSync(hooks.fastSyncDelayMs);
    return { ok: true, code: roomCode, host: roomHost, players: clonePlayers(roomPlayers) };
  });
}

export function joinRoom(rawCode) {
  const code = normalizeRoomCode(rawCode);
  if (!code) {
    return Promise.resolve({ ok: false, error: '请输入 6 位字母或数字房间号' });
  }
  if (!signedIn || offlineMode) {
    return Promise.resolve({ ok: false, error: '请先设置昵称并连接云端' });
  }
  return enqueueRoomOp(async () => {
    clearSyncTimer();
    if (roomCode && roomCode !== code) {
      const oldCode = roomCode;
      const oldSeq = roomSeq;
      roomEpoch += 1;
      await apiRequest('/api/room/leave', { method: 'POST', body: { code: oldCode, since: oldSeq } });
      roomCode = null;
      roomHost = null;
      roomPlayers = [];
      roomSeq = 0;
      lastDispatchedSeq = 0;
      pendingEvents = [];
      pendingState = null;
      dirtyState = false;
    }

    roomStatus = 'joining';
    roomError = '';
    emitStatus();

    const res = await apiRequest('/api/room/join', { method: 'POST', body: { code } });
    if (!res.ok) {
      roomStatus = roomCode ? 'connected' : 'idle';
      roomError = res.error || '加入房间失败';
      emitStatus();
      return { ok: false, error: roomError };
    }

    const d = res.data;
    roomEpoch += 1;
    roomCode = d.code || code;
    roomHost = d.host;
    roomPlayers = clonePlayers(d.players);
    roomSeq = Number.isInteger(d.seq) ? d.seq : 0;
    // Ignore historical events already in the room on initial join (prevents stale `start` auto-follow)
    lastDispatchedSeq = roomSeq;
    pendingEvents = [];
    localReady = false;
    localPhase = 'camp';
    const avgJoin = effectiveLocalAvgLevel();
    pendingState = {
      phase: 'camp',
      ready: false,
      ...(avgJoin !== null ? { avgLevel: avgJoin } : {}),
    };
    dirtyState = true;
    stateVersion += 1;
    syncErrorCount = 0;
    roomStatus = 'connected';
    roomError = '';
    notifySubscribers([]);
    emitStatus();
    scheduleSync(hooks.fastSyncDelayMs);
    return { ok: true, code: roomCode, host: roomHost, players: clonePlayers(roomPlayers) };
  });
}

export function leaveRoom() {
  if (!roomCode) {
    roomStatus = 'idle';
    roomError = '';
    emitStatus();
    return Promise.resolve({ ok: true });
  }
  const code = roomCode;
  const since = roomSeq;
  clearSyncTimer();
  roomEpoch += 1;
  roomStatus = 'leaving';
  roomError = '';
  pendingEvents = [];
  pendingState = null;
  dirtyState = false;
  localReady = false;
  emitStatus();

  return enqueueRoomOp(async () => {
    await apiRequest('/api/room/leave', { method: 'POST', body: { code, since } });
    roomCode = null;
    roomHost = null;
    roomPlayers = [];
    roomSeq = 0;
    lastDispatchedSeq = 0;
    roomStatus = 'idle';
    roomError = '';
    syncErrorCount = 0;
    notifySubscribers([]);
    emitStatus();
    return { ok: true };
  });
}

export function mergeRoomState(patch) {
  if (!isPlainObject(patch)) return false;
  return online.setState(patch);
}

export function syncRoomAvgLevel(rawAvg, { force = false } = {}) {
  if (!isValidAvgLevel(rawAvg)) return false;
  const base = getOwnRoomStateBase();
  const prevInState = isValidAvgLevel(base.avgLevel) ? base.avgLevel : null;
  const changed = localAvgLevel !== rawAvg || prevInState !== rawAvg;
  localAvgLevel = rawAvg;
  if (!force && !changed) return false;
  const next = mergeStateObjects(base, { avgLevel: rawAvg });
  const built = buildCompactState(next);
  if (!built.ok) {
    roomError = built.error;
    emitStatus();
    return false;
  }
  pendingState = built.value;
  dirtyState = true;
  stateVersion += 1;
  if (roomCode && roomStatus !== 'leaving') {
    scheduleSync(hooks.fastSyncDelayMs);
  }
  return true;
}

export function setRoomTierRank(rawRank) {
  const rank = normalizeTierRankStrict(rawRank);
  if (rank === null) {
    return { ok: false, error: '无效的探险档位（需为数字 1/2/3）' };
  }
  localTierRank = rank;
  const avg = effectiveLocalAvgLevel();
  const patch = { rank, ...(avg !== null ? { avgLevel: avg } : {}) };
  if (roomCode && roomStatus !== 'leaving') {
    online.setState(patch);
  }
  emitStatus();
  return { ok: true, rank };
}

export function setRoomReady(ready, extra = null) {
  localReady = Boolean(ready);
  localPhase = 'camp';
  const avg = effectiveLocalAvgLevel();
  const patch = {
    phase: 'camp',
    ready: localReady,
    ...(avg !== null ? { avgLevel: avg } : {}),
    ...(isPlainObject(extra) ? extra : {}),
  };
  online.setState(patch);
  if (roomCode) {
    online.emit('ready', {
      ready: localReady,
      ...(avg !== null ? { avgLevel: avg } : {}),
    });
  }
  emitStatus();
}

export function setLocalRoomPhase(phase, extra = null) {
  localPhase = typeof phase === 'string' && phase ? phase : 'camp';
  if (localPhase === 'camp' && extra?.ready !== undefined) {
    localReady = Boolean(extra.ready);
  }
  const avg = effectiveLocalAvgLevel();
  const patch = {
    phase: localPhase,
    ready: localReady,
    ...(avg !== null ? { avgLevel: avg } : {}),
    ...(isPlainObject(extra) ? extra : {}),
  };
  online.setState(patch);
  emitStatus();
}

export async function copyRoomCode() {
  if (!roomCode) return { ok: false, error: '当前不在房间内' };
  const text = roomCode;
  try {
    if (globalThis.navigator?.clipboard?.writeText) {
      await globalThis.navigator.clipboard.writeText(text);
      toast(`已复制房号：${text}`);
      return { ok: true, code: text };
    }
  } catch {
    // fallback below
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand?.('copy');
      ta.remove();
      if (copied) {
        toast(`已复制房号：${text}`);
        return { ok: true, code: text };
      }
    }
  } catch {
    // ignore
  }
  toast(`房号：${text}（请手动复制）`, 3200);
  return { ok: false, code: text, error: '无法自动复制，请长按房号复制' };
}

export function resetOnlineState() {
  clearSyncTimer();
  hooks = defaultHooks();
  playSlot = null;
  pid = null;
  nick = '';
  signedIn = false;
  offlineMode = false;
  serverRev = 0;
  cloudStatus = 'idle';
  cloudError = '';
  lastSyncAt = 0;
  lastUploadedJson = null;
  localDirty = false;
  saveInFlight = false;
  queuedSave = null;
  conflictLocked = false;
  conflictLocalSave = null;
  conflictServerPreview = null;
  lastFailedSave = null;
  localReady = false;
  localPhase = 'camp';
  localAvgLevel = null;
  localTierRank = 1;
  roomCode = null;
  roomHost = null;
  roomPlayers = [];
  roomSeq = 0;
  lastDispatchedSeq = 0;
  roomEpoch += 1;
  roomStatus = 'idle';
  roomError = '';
  syncErrorCount = 0;
  roomOpChain = Promise.resolve();
  pendingState = null;
  dirtyState = false;
  stateVersion = 0;
  pendingEvents = [];
  subscribers.clear();
}

// Strict exported `online` contract per REQUIREMENTS.md R29:
// properties: pid, name, code, host, players
// methods: setState(snapshot), emit(type, data), subscribe(fn) -> unsubscribe
export const online = {
  get pid() {
    return pid;
  },
  get name() {
    return nick;
  },
  get code() {
    return roomCode;
  },
  get host() {
    return roomHost;
  },
  get players() {
    return clonePlayers(roomPlayers);
  },
  setState(snapshot) {
    if (snapshot === null) {
      pendingState = null;
      dirtyState = true;
      stateVersion += 1;
      if (roomCode && roomStatus !== 'leaving') {
        scheduleSync(hooks.fastSyncDelayMs);
      }
      return true;
    }
    if (!isPlainObject(snapshot)) {
      roomError = '状态快照必须是对象或 null';
      emitStatus();
      return false;
    }
    const merged = mergeStateObjects(getOwnRoomStateBase(), snapshot);
    const built = buildCompactState(merged);
    if (!built.ok) {
      roomError = built.error;
      emitStatus();
      return false;
    }
    pendingState = built.value;
    dirtyState = true;
    stateVersion += 1;
    if (built.value && typeof built.value.ready === 'boolean') {
      localReady = built.value.ready;
    }
    if (built.value && typeof built.value.phase === 'string') {
      localPhase = built.value.phase;
    }
    if (built.value && isValidAvgLevel(built.value.avgLevel)) {
      localAvgLevel = built.value.avgLevel;
    }
    if (built.value) {
      const nextRank = normalizeTierRankStrict(built.value.rank);
      if (nextRank !== null) localTierRank = nextRank;
    }
    if (roomCode && roomStatus !== 'leaving') {
      scheduleSync(hooks.fastSyncDelayMs);
    }
    return true;
  },
  emit(type, data = null) {
    if (typeof type !== 'string' || !EVENT_TYPE_RE.test(type) || RESERVED_EVENT_TYPES.has(type)) {
      return false;
    }
    let cleanData = null;
    if (data !== undefined && data !== null) {
      cleanData = isPlainObject(data) ? stripSensitiveKeys(data) : cloneDeep(data);
      let text;
      try {
        text = JSON.stringify(cleanData);
      } catch {
        return false;
      }
      if (utf8Bytes(text) > MAX_EVENT_DATA_BYTES) {
        return false;
      }
    }
    if (!roomCode || roomStatus === 'leaving') return false;
    if (pendingEvents.length >= MAX_PENDING_EVENTS) {
      pendingEvents.shift();
    }
    pendingEvents.push({ type, data: cleanData });
    scheduleSync(hooks.fastSyncDelayMs);
    return true;
  },
  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    subscribers.add(fn);
    return () => {
      subscribers.delete(fn);
    };
  },
};
