// R29V 多人合作回合制战斗模块（独立 ES module，无循环依赖，不修改单人 battle.js）。
// 按 r29Mplan.txt 契约导出 startCoopBattle(params) 与 default = { startCoopBattle }。
import './coopBattle29.css';
import { startBattle } from './battle.js';
import { getMonMeta, preloadMon } from './mon.js';
import { CATEGORY_INFO, STATUS_INFO, TYPE_INFO, getBattleItemDef } from './battleData.js';
import {
  applyItemToAlly,
  calcCatchRate,
  calcDamage,
  calcFleeRate,
  canUseItemOnTarget,
  clamp,
  consumeBagItem,
  createBattleState,
  createStages,
  effBadge,
  ensureMonFields,
  ensureMoves,
  getAvailableBagGroups,
  getEffectiveSpeed,
  getEnemyRole,
  getEscapeMode,
  getMonStats,
  getMonTypes,
  getMoveTargetHint,
  getStruggleMove,
  getTypeEff,
  hasAnyPp,
  hpColor,
  isCaptureBlocked,
  isEscapeItemAllowed,
  isFleeBlocked,
  resolveMoveTargetMode,
  resolveSlot,
} from './battleCore.js';
import {
  drawActor,
  drawAtmosphere,
  drawBackdrop,
  drawBall,
  drawContactShadow,
  drawEllipsePad,
  drawFx,
} from './battleStage.js';
import { BATTLE_UI_ICONS, STATUS_ICONS, battleItemIconUrl } from './battleIcons.js';

const DEFAULT_TURN_TIMEOUT_SEC = 25;
const HEARTBEAT_INTERVAL_MS = 6000;
const MEMBER_SILENT_MS = 15000;
const HOST_SILENT_MS = 18000;
const HOST_ESCALATE_MS = 4000;
const NO_HB_SETTLE_GRACE_MS = 6000;
const MISSING_PLAYER_GRACE_MS = 1500;
const TICK_INTERVAL_MS = 250;
const END_BANNER_MS = 900;
const CONFIRM_EXIT_MS = 3200;
const MAX_LOG_HISTORY = 14;
const MAX_EVENT_DATA_BYTES = 1900; // 低于 online29.js (1984) 与 rooms.mjs (2048)
const MAX_TURN_LOG_BYTES = 1050;
const MAX_NAME_LEN = 20;
const EVENT_TYPE_RE = /^[a-zA-Z0-9_.:-]{1,32}$/;
const RESERVED_EVENT_TYPES = new Set(['join', 'leave', 'host']);
const FORBIDDEN_SECRET_KEYS = new Set([
  'playSlot',
  'play_slot',
  'X-Play-Slot',
  'x-play-slot',
  'auth_id',
  'authId',
]);
const VALID_OUTCOMES = new Set(['win', 'caught', 'flee', 'lose']);

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
let activeCleanup = null;

function utf8Bytes(str) {
  if (typeof str !== 'string') return 0;
  if (textEncoder) return textEncoder.encode(str).byteLength;
  return unescape(encodeURIComponent(str)).length;
}

function truncateToUtf8(str, maxBytes) {
  if (typeof str !== 'string') return '';
  if (utf8Bytes(str) <= maxBytes) return str;
  const chars = Array.from(str);
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const next = out + chars[i];
    if (utf8Bytes(`${next}…`) > maxBytes) break;
    out = next;
  }
  return out ? `${out}…` : '…';
}

function shortText(raw, maxLen = MAX_NAME_LEN, fallback = '') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return fallback;
  const chars = Array.from(cleaned);
  return chars.length > maxLen ? chars.slice(0, maxLen).join('') : cleaned;
}

function stripForbiddenKeys(val) {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(stripForbiddenKeys);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (FORBIDDEN_SECRET_KEYS.has(k) || v === undefined) continue;
    out[k] = stripForbiddenKeys(v);
  }
  return out;
}

function trimTurnPayload(payload) {
  const safe = stripForbiddenKeys(payload);
  let logs = Array.isArray(safe.log)
    ? safe.log.filter((l) => typeof l === 'string' && l.trim()).map((l) => truncateToUtf8(l.trim(), 160))
    : [];
  // 先把 log 压缩到 1050 字节以内
  while (logs.length > 1 && utf8Bytes(JSON.stringify(logs)) > MAX_TURN_LOG_BYTES) {
    logs = logs.slice(1);
  }
  if (logs.length === 1 && utf8Bytes(JSON.stringify(logs)) > MAX_TURN_LOG_BYTES) {
    logs[0] = truncateToUtf8(logs[0], 300);
  }
  safe.log = logs;

  // 再保证整体 JSON 严格 <= MAX_EVENT_DATA_BYTES
  let text = JSON.stringify(safe);
  while (utf8Bytes(text) > MAX_EVENT_DATA_BYTES && safe.log.length > 0) {
    safe.log.shift();
    text = JSON.stringify(safe);
  }
  if (utf8Bytes(text) > MAX_EVENT_DATA_BYTES) {
    safe.log = [];
    text = JSON.stringify(safe);
  }
  if (utf8Bytes(text) > MAX_EVENT_DATA_BYTES && typeof safe.reason === 'string') {
    safe.reason = truncateToUtf8(safe.reason, 48);
  }
  return safe;
}

function trimGenericPayload(payload) {
  const safe = stripForbiddenKeys(payload);
  let text;
  try {
    text = JSON.stringify(safe);
  } catch {
    return null;
  }
  if (utf8Bytes(text) <= MAX_EVENT_DATA_BYTES) return safe;
  if (Array.isArray(safe.log)) return trimTurnPayload(safe);
  if (typeof safe.reason === 'string') {
    safe.reason = truncateToUtf8(safe.reason, 48);
  }
  if (safe.mon && Array.isArray(safe.mon.moves)) {
    safe.mon.moves = safe.mon.moves.slice(0, 4).map((m) => (typeof m === 'string' ? m : m?.id || 'tackle'));
  }
  text = JSON.stringify(safe);
  return utf8Bytes(text) <= MAX_EVENT_DATA_BYTES ? safe : null;
}

// 确定性 Mulberry32 PRNG（同局种子 + 回合混合）
function hashSeed(baseSeed, salt = 0) {
  let h = (Math.floor(Number(baseSeed) || 1) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function createSeededRng(baseSeed, turn = 1, salt = 0) {
  let a = hashSeed(baseSeed, turn * 31 + salt);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeStatus(st) {
  if (typeof st !== 'string') return 'none';
  return Object.prototype.hasOwnProperty.call(STATUS_INFO, st) ? st : 'none';
}

function normalizeTypes(types) {
  if (!Array.isArray(types)) return undefined;
  const clean = types
    .filter((t) => typeof t === 'string' && Object.prototype.hasOwnProperty.call(TYPE_INFO, t))
    .slice(0, 2);
  return clean.length > 0 ? clean : undefined;
}

function sanitizeMonSnapshot(raw, fallbackName = '宝可梦') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const id = resolveSlot(src.id ?? 0);
  const level = clamp(Math.round(Number(src.level) || 5), 1, 100);
  const maxHp = clamp(Math.round(Number(src.maxHp) || 30), 1, 9999);
  const hpRaw = src.hp == null ? maxHp : Number(src.hp);
  const hp = clamp(Number.isFinite(hpRaw) ? Math.round(hpRaw) : maxHp, 0, maxHp);
  const types = normalizeTypes(src.types);
  const moves = Array.isArray(src.moves) && src.moves.length > 0
    ? src.moves.slice(0, 4).map((m) => (typeof m === 'string' ? m : (m && typeof m === 'object' ? (m.id || m) : 'tackle')))
    : undefined;
  const mon = {
    id,
    name: shortText(src.name, 16, fallbackName),
    level,
    hp,
    maxHp,
    status: normalizeStatus(src.status),
    shiny: Boolean(src.shiny),
  };
  if (types) mon.types = types;
  if (moves) mon.moves = moves;
  ensureMonFields(mon);
  if (Number.isFinite(Number(src.spe)) && Number(src.spe) > 0) {
    mon.stats = { ...getMonStats(mon), spe: clamp(Math.round(Number(src.spe)), 1, 999) };
  }
  return mon;
}

function serializeMonCompact(mon, benchAlive = false) {
  if (!mon) return null;
  const clean = ensureMonFields({ ...mon });
  const stats = getMonStats(clean);
  const out = {
    id: resolveSlot(clean.id),
    name: shortText(clean.name, 12, '宝可梦'),
    level: clamp(Math.round(Number(clean.level) || 5), 1, 100),
    hp: clamp(Math.round(Number(clean.hp) || 0), 0, Math.max(1, Math.round(Number(clean.maxHp) || 1))),
    maxHp: clamp(Math.round(Number(clean.maxHp) || 1), 1, 9999),
    types: getMonTypes(clean).slice(0, 2),
    status: normalizeStatus(clean.status),
    spe: stats.spe,
    moves: ensureMoves(clean).slice(0, 4).map((m) => m.id || 'tackle'),
    ba: benchAlive ? 1 : 0,
  };
  if (clean.shiny) out.shiny = 1;
  return out;
}

function buildEnemySnapshot(raw) {
  const src = raw && typeof raw === 'object' ? raw : { id: 1, level: 5 };
  const idx = Number.isInteger(src.idx) ? src.idx : -1;
  const rawMode = typeof src.escapeMode === 'string' ? src.escapeMode.trim().toLowerCase() : '';
  const lockBattle = Boolean(src.lockBattle === true || rawMode === 'locked');
  const escapeMode = lockBattle ? 'locked' : (rawMode === 'smoke_only' ? 'smoke_only' : (rawMode || ''));
  const mon = {
    idx,
    id: resolveSlot(src.id ?? 1),
    name: shortText(src.name, 16, ''),
    level: clamp(Math.round(Number(src.level) || 5), 1, 100),
    maxHp: Math.max(1, Math.round(Number(src.maxHp) || 40)),
    hp: src.hp == null ? Math.max(1, Math.round(Number(src.maxHp) || 40)) : Math.max(0, Math.round(Number(src.hp) || 0)),
    role: typeof src.role === 'string' ? src.role : 'wild',
    kind: typeof src.kind === 'string' ? src.kind : 'patrol',
    shiny: Boolean(src.shiny),
    status: normalizeStatus(src.status),
    lockBattle,
    escapeMode,
    noFlee: Boolean(src.noFlee || src.cantFlee || src.canFlee === false || lockBattle || escapeMode === 'smoke_only'),
    noSmoke: Boolean(src.noSmoke || lockBattle),
    noEject: Boolean(src.noEject || lockBattle || escapeMode === 'smoke_only'),
    noSurrender: Boolean(src.noSurrender || lockBattle || escapeMode === 'smoke_only'),
    noCapture: Boolean(src.noCapture || src.cantCapture || src.canCapture === false || lockBattle || escapeMode === 'smoke_only'),
    isAlpha: Boolean(src.isAlpha),
    isBoss: Boolean(src.isBoss || src.boss),
    isElite: Boolean(src.isElite || src.elite),
    isRocket: Boolean(src.isRocket || src.rocket),
    isTrainer: Boolean(src.isTrainer || src.trainer),
  };
  const types = normalizeTypes(src.types);
  if (types) mon.types = types;
  if (Array.isArray(src.moves) && src.moves.length > 0) {
    mon.moves = src.moves.slice(0, 4).map((m) => (typeof m === 'object' && m ? { ...m } : m));
  }
  ensureMonFields(mon);
  mon.hp = clamp(mon.hp, 0, mon.maxHp);
  return mon;
}

function enemyRoleLabel(em) {
  const role = getEnemyRole(em);
  if (role === 'alpha' || role === 'boss' || role === 'legendary') return '头目';
  if (role === 'elite') return '精英';
  if (role === 'rocket') return '火箭队';
  if (role === 'trainer') return '训练家';
  if (getEscapeMode(em) === 'locked') return '挑战';
  return '';
}

function enemyPrefix(em) {
  const lbl = enemyRoleLabel(em);
  return lbl || '野生的';
}

function makeEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function makeImg(src, cls, alt = '') {
  if (!src) return null;
  const img = document.createElement('img');
  img.className = cls;
  img.src = src;
  img.alt = alt;
  return img;
}

function makeStatusBadge(status) {
  if (!status || status === 'none') return null;
  const ico = STATUS_ICONS[status];
  if (ico) return makeImg(ico, 'cb29-status-ico', STATUS_INFO[status]?.label || status);
  const info = STATUS_INFO[status];
  if (!info) return null;
  const span = makeEl('span', 'cb29-status-pill', info.short);
  span.style.background = info.color;
  return span;
}

function makeTypeTag(type) {
  const info = TYPE_INFO[type] || TYPE_INFO.normal;
  const span = makeEl('span', 'cb29-type', info.short);
  span.style.background = info.color;
  return span;
}

function monIconSrc(mon) {
  const meta = getMonMeta(resolveSlot(mon?.id));
  return meta?.icon || '';
}

function createHud(role) {
  const wrap = makeEl('div', `cb29-hud ${role}`);
  const card = makeEl('div', 'cb29-card');
  const row = makeEl('div', 'cb29-hud-row');
  const nameWrap = makeEl('div', 'cb29-name-wrap');
  const roleTag = makeEl('span', 'cb29-role-tag', '');
  roleTag.hidden = true;
  const nEl = makeEl('span', 'cb29-name', '');
  const shinyEl = makeEl('span', 'cb29-shiny', '★');
  shinyEl.hidden = true;
  const stSlot = makeEl('span', 'cb29-st-slot');
  nameWrap.append(roleTag, nEl, shinyEl, stSlot);
  const lvEl = makeEl('span', 'cb29-lv', '');
  row.append(nameWrap, lvEl);
  const track = makeEl('div', 'cb29-hptrack');
  const dly = makeEl('div', 'cb29-hpdly');
  const fill = makeEl('div', 'cb29-hpfill');
  track.append(dly, fill);
  const foot = makeEl('div', 'cb29-hud-foot');
  const dots = makeEl('div', 'cb29-dots');
  const num = makeEl('div', 'cb29-hpnum', '');
  foot.append(dots, num);
  card.append(row, track, foot);
  wrap.appendChild(card);

  const update = (mon, teamSummary = null, activeIdx = 0) => {
    if (!mon) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    const rLbl = role === 'enemy' ? enemyRoleLabel(mon) : '';
    if (rLbl) {
      roleTag.textContent = rLbl;
      roleTag.hidden = false;
    } else {
      roleTag.hidden = true;
    }
    nEl.textContent = mon.name || '宝可梦';
    shinyEl.hidden = !mon.shiny;
    lvEl.textContent = `Lv.${mon.level}`;
    stSlot.textContent = '';
    const sb = makeStatusBadge(mon.status);
    if (sb) stSlot.appendChild(sb);
    const maxHp = Math.max(1, mon.maxHp);
    const cur = clamp(Math.round(mon.hp), 0, maxHp);
    const ratio = cur / maxHp;
    fill.style.width = `${(ratio * 100).toFixed(1)}%`;
    fill.style.background = hpColor(ratio);
    dly.style.width = `${(ratio * 100).toFixed(1)}%`;
    num.textContent = `${cur}/${maxHp}`;
    dots.textContent = '';
    if (Array.isArray(teamSummary) && teamSummary.length > 1) {
      const slots = Math.min(6, Math.max(teamSummary.length, 6));
      for (let i = 0; i < slots; i += 1) {
        const d = makeEl('span', 'cb29-dot');
        if (i >= teamSummary.length) d.classList.add('empty');
        else if (teamSummary[i].hp <= 0) d.classList.add('faint');
        if (i === activeIdx) d.classList.add('active');
        dots.appendChild(d);
      }
    }
  };
  return { wrap, update };
}

function checkStatusBeforeAct(mon, rng, logs) {
  const st = mon.status;
  if (!st || st === 'none') return true;
  if (st === 'sleep') {
    if (rng() < 0.35) {
      mon.status = 'none';
      logs.push(`${mon.name}醒来了！`);
      return true;
    }
    logs.push(`${mon.name}正在睡眠，无法行动。`);
    return false;
  }
  if (st === 'freeze') {
    if (rng() < 0.25) {
      mon.status = 'none';
      logs.push(`${mon.name}解冻了！`);
      return true;
    }
    logs.push(`${mon.name}冻住了，无法行动。`);
    return false;
  }
  if (st === 'paralysis' && rng() < 0.25) {
    logs.push(`${mon.name}麻痹无法动弹！`);
    return false;
  }
  return true;
}

function pickEnemyMove(enemy, rng) {
  const moves = ensureMoves(enemy);
  const avail = moves.filter((m) => m.pp > 0);
  if (avail.length === 0) return getStruggleMove();
  return avail[Math.floor(rng() * avail.length)] || avail[0];
}

function resolveAttackPair(attacker, defender, mv, { atkStages, defStages, rng, logs, dmgMult = 1, labelPrefix = '' }) {
  if (!attacker || attacker.hp <= 0 || !defender || defender.hp <= 0) return { hit: false, dmg: 0 };
  if (mv.category === 'status') {
    if (mv.statusEffect && rng() * 100 <= mv.accuracy) {
      if (defender.status && defender.status !== 'none') {
        logs.push(`${defender.name}已有异常状态。`);
      } else {
        defender.status = mv.statusEffect;
        logs.push(`${defender.name}${STATUS_INFO[mv.statusEffect]?.label || '异常'}！`);
      }
    } else {
      logs.push(`${labelPrefix}${attacker.name}「${mv.name}」无效。`);
    }
    return { hit: true, dmg: 0 };
  }

  const res = calcDamage(attacker, defender, mv, { atkStages, defStages, rng });
  if (res.missed) {
    logs.push(`${labelPrefix}${attacker.name}「${mv.name}」未命中。`);
    return { hit: false, dmg: 0 };
  }
  if (res.eff === 0) {
    logs.push(`「${mv.name}」对${defender.name}无效。`);
    return { hit: false, dmg: 0 };
  }
  let dmg = Math.max(1, Math.round(res.dmg * dmgMult));
  if (mv.falseSwipe && defender.hp > 0) {
    dmg = Math.min(dmg, Math.max(0, defender.hp - 1));
  }
  defender.hp = Math.max(0, defender.hp - dmg);
  const tag = res.crit ? '要害!' : res.eff >= 2 ? '克制!' : res.eff < 1 ? '微弱' : '';
  logs.push(`${labelPrefix}${attacker.name}「${mv.name}」-${dmg}${tag ? `(${tag})` : ''}`);

  if (mv.drainRatio > 0 && dmg > 0 && attacker.hp < attacker.maxHp) {
    const heal = Math.max(1, Math.round(dmg * mv.drainRatio));
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    logs.push(`${attacker.name}+${heal}HP`);
  }
  if (mv.recoilRatio > 0 && dmg > 0 && attacker.hp > 0) {
    const rec = Math.max(1, Math.round(dmg * mv.recoilRatio));
    attacker.hp = Math.max(0, attacker.hp - rec);
    logs.push(`${attacker.name}反伤-${rec}`);
  }
  if (defender.hp > 0 && mv.statusEffect && (!defender.status || defender.status === 'none') && rng() < mv.statusChance) {
    defender.status = mv.statusEffect;
    logs.push(`${defender.name}${STATUS_INFO[mv.statusEffect]?.label || '异常'}！`);
  }
  if (defender.hp <= 0) logs.push(`${defender.name}倒下了！`);
  if (attacker.hp <= 0) logs.push(`${attacker.name}倒下了！`);
  return { hit: true, dmg, eff: res.eff, crit: res.crit };
}

function buildHpByPid(memberOrder, memberMap) {
  const hpByPid = {};
  for (const pid of memberOrder) {
    const m = memberMap.get(pid);
    if (!m) continue;
    const hp = clamp(Math.round(m.mon.hp), 0, Math.max(1, m.mon.maxHp));
    hpByPid[pid] = {
      hp,
      maxHp: m.mon.maxHp,
      status: normalizeStatus(m.mon.status),
      alive: !m.left && hp > 0,
    };
  }
  return hpByPid;
}

function isPartyWiped(memberOrder, memberMap) {
  const activeMembers = memberOrder
    .map((pid) => memberMap.get(pid))
    .filter((m) => m && !m.left);
  if (activeMembers.length === 0) return true;
  return activeMembers.every((m) => m.mon.hp <= 0 && !m.hasBench);
}

// 主机权威单回合结算（纯逻辑，不依赖 DOM）
function settleCoopTurn({
  bid,
  turn,
  seed,
  hostPid,
  memberOrder,
  memberMap,
  enemy,
  enemyStages,
  turnActions,
  turnTimeoutSec,
  fleeAttemptsRef,
  nowMs,
}) {
  const rng = createSeededRng(seed, turn, 7);
  const logs = [];
  const applied = {};
  let outcome = null;
  let catcherPid = null;
  const fxHints = { enemyHit: 0, heroHits: {}, ballPid: null, caught: false };

  const activeMembers = memberOrder
    .map((pid) => memberMap.get(pid))
    .filter((m) => m && !m.left);

  // 1) 换人（最高优先级 +7）
  for (const m of activeMembers) {
    const entry = turnActions.get(m.pid);
    if (!entry || entry.act?.kind !== 'switch') continue;
    if (entry.mon) {
      m.mon = sanitizeMonSnapshot(entry.mon, m.mon.name);
      if (entry.mon.ba !== undefined) m.hasBench = Boolean(entry.mon.ba);
    }
    m.stages = createStages();
    applied[m.pid] = 'switch';
    logs.push(`${m.name}换上${m.mon.name}！`);
  }

  // 2) 战术撤离道具（+6，锁定战禁一切道具脱战，smoke_only 仅限战术烟雾弹）
  for (const m of activeMembers) {
    if (outcome) break;
    const entry = turnActions.get(m.pid);
    if (!entry || entry.act?.kind !== 'item') continue;
    const def = getBattleItemDef(entry.act.itemKey);
    if (!def || def.usableInBattle === false || !def.forceFlee) continue;
    if (!isEscapeItemAllowed(def, enemy, entry.act.itemKey)) {
      applied[m.pid] = 'skip';
      logs.push(`${m.name}无法使用${def.name}脱战。`);
      continue;
    }
    applied[m.pid] = 'item';
    outcome = 'flee';
    logs.push(`${m.name}使用${def.name}，全队撤离！`);
  }

  // 3) 常规逃跑尝试（+6）
  if (!outcome) {
    for (const m of activeMembers) {
      if (outcome) break;
      const entry = turnActions.get(m.pid);
      if (!entry || entry.act?.kind !== 'flee') continue;
      if (isFleeBlocked(enemy)) {
        applied[m.pid] = 'skip';
        logs.push(`${m.name}无法常规逃跑。`);
        continue;
      }
      fleeAttemptsRef.count += 1;
      const rate = calcFleeRate(m.mon, enemy, fleeAttemptsRef.count);
      applied[m.pid] = 'flee';
      if (rng() < rate) {
        outcome = 'flee';
        logs.push(`${m.name}带队成功逃脱！`);
      } else {
        logs.push(`${m.name}没能逃掉！`);
      }
    }
  }

  // 4) 回复/解状态/PP/强化道具（+6）
  if (!outcome) {
    for (const m of activeMembers) {
      const entry = turnActions.get(m.pid);
      if (!entry || entry.act?.kind !== 'item') continue;
      const def = getBattleItemDef(entry.act.itemKey);
      if (!def || def.usableInBattle === false || def.forceFlee || def.group === 'capture') continue;
      const targetSelf = entry.act.targetSelf !== false;
      if (targetSelf) {
        if (def.reviveRatio) {
          if (m.mon.hp > 0) {
            applied[m.pid] = 'skip';
            continue;
          }
          const msg = applyItemToAlly(def, m.mon, { stages: m.stages });
          applied[m.pid] = 'item';
          logs.push(`${m.name}:${msg}`);
        } else if (m.mon.hp > 0) {
          if (def.ppHeal || def.ppHealAll) {
            applied[m.pid] = 'item';
            logs.push(`${m.name}给${m.mon.name}用了${def.name}。`);
          } else {
            const msg = applyItemToAlly(def, m.mon, { stages: m.stages });
            applied[m.pid] = 'item';
            logs.push(`${m.name}:${msg}`);
          }
        } else {
          applied[m.pid] = 'skip';
        }
      } else {
        // 作用于后排队友：客户端本地应用并扣除，主机不改场上活跃精灵
        applied[m.pid] = 'item';
        logs.push(`${m.name}对后排使用了${def.name}。`);
      }
    }
  }

  // 5) 精灵球捕获（+5，在攻击前判定，避免队友打死目标浪费球；锁定/训练家战禁捕）
  if (!outcome && enemy.hp > 0) {
    for (const m of activeMembers) {
      if (outcome) break;
      const entry = turnActions.get(m.pid);
      if (!entry || entry.act?.kind !== 'item') continue;
      const def = getBattleItemDef(entry.act.itemKey);
      if (!def || def.group !== 'capture' || def.usableInBattle === false) continue;
      if (isCaptureBlocked(enemy)) {
        applied[m.pid] = 'skip';
        logs.push(`${m.name}无法捕获该对手。`);
        continue;
      }
      if (m.mon.hp <= 0) {
        applied[m.pid] = 'skip';
        continue;
      }
      applied[m.pid] = 'item';
      fxHints.ballPid = m.pid;
      const rate = calcCatchRate(def, enemy, m.mon, turn);
      const caught = def.guaranteed ? true : rng() < rate;
      if (caught) {
        // 严格保留残血快照，不归零
        enemy.hp = Math.max(1, Math.round(enemy.hp));
        outcome = 'caught';
        catcherPid = m.pid;
        fxHints.caught = true;
        logs.push(`${m.name}用${def.name}捕获了${enemy.name}！`);
      } else {
        logs.push(`${enemy.name}挣脱了${m.name}的${def.name}！`);
      }
    }
  }

  // 6) 招式按优先度 + 速度 + 种子随机排序结算
  if (!outcome && enemy.hp > 0 && !isPartyWiped(memberOrder, memberMap)) {
    const queue = [];
    for (const m of activeMembers) {
      const entry = turnActions.get(m.pid);
      if (!entry || entry.act?.kind !== 'move') continue;
      if (m.mon.hp <= 0) {
        applied[m.pid] = 'skip';
        continue;
      }
      const rawIdx = entry.act.moveIdx;
      const isStruggle = rawIdx === 'struggle' || rawIdx === -1;
      const moves = ensureMoves(m.mon);
      const mv = isStruggle
        ? getStruggleMove()
        : (Number.isInteger(rawIdx) && moves[rawIdx] ? moves[rawIdx] : null);
      if (!mv) {
        applied[m.pid] = 'skip';
        continue;
      }
      if (!isStruggle && mv.pp > 0) mv.pp -= 1;
      applied[m.pid] = 'move';
      queue.push({
        side: 'ally',
        member: m,
        mon: m.mon,
        stages: m.stages,
        mv,
        priority: Number(mv.priority) || 0,
        spe: getEffectiveSpeed(m.mon, m.stages),
        tie: rng(),
      });
    }

    const eMove = pickEnemyMove(enemy, rng);
    queue.push({
      side: 'enemy',
      mon: enemy,
      stages: enemyStages,
      mv: eMove,
      priority: Number(eMove.priority) || 0,
      spe: getEffectiveSpeed(enemy, enemyStages),
      tie: rng(),
    });

    queue.sort((a, b) => {
      if (a.priority !== b.priority) return b.priority - a.priority;
      if (Math.abs(a.spe - b.spe) > 0.001) return b.spe - a.spe;
      return b.tie - a.tie;
    });

    for (const item of queue) {
      if (outcome) break;
      if (item.mon.hp <= 0) continue;
      if (item.side === 'ally') {
        if (enemy.hp <= 0) break;
        if (!checkStatusBeforeAct(item.mon, rng, logs)) continue;
        const hitRes = resolveAttackPair(item.mon, enemy, item.mv, {
          atkStages: item.stages,
          defStages: enemyStages,
          rng,
          logs,
          labelPrefix: `${item.member.name}·`,
        });
        if (hitRes.dmg > 0) fxHints.enemyHit += hitRes.dmg;
        // 范围误伤队友（如地震/冲浪/雷鸣放电）：50% 友伤提醒已提前展示
        if (item.mv.isAoe && item.mv.friendlyFire && hitRes.hit) {
          const splashTargets = activeMembers.filter((o) => o.pid !== item.member.pid && o.mon.hp > 0);
          for (const ally of splashTargets) {
            const ffRes = resolveAttackPair(item.mon, ally.mon, item.mv, {
              atkStages: item.stages,
              defStages: ally.stages,
              rng,
              logs,
              dmgMult: 0.5,
              labelPrefix: '波及 ',
            });
            if (ffRes.dmg > 0) {
              fxHints.heroHits[ally.pid] = (fxHints.heroHits[ally.pid] || 0) + ffRes.dmg;
            }
          }
        }
      } else {
        if (!eMove.isStruggle && eMove.pp > 0) eMove.pp -= 1;
        const aliveTargets = activeMembers.filter((m) => m.mon.hp > 0);
        if (aliveTargets.length === 0) break;
        if (!checkStatusBeforeAct(enemy, rng, logs)) continue;
        if (item.mv.isAoe) {
          logs.push(`${enemy.name}释放范围「${item.mv.name}」！`);
          for (const tgt of aliveTargets) {
            const hitRes = resolveAttackPair(enemy, tgt.mon, item.mv, {
              atkStages: enemyStages,
              defStages: tgt.stages,
              rng,
              logs,
              dmgMult: aliveTargets.length > 1 ? 0.78 : 1,
            });
            if (hitRes.dmg > 0) {
              fxHints.heroHits[tgt.pid] = (fxHints.heroHits[tgt.pid] || 0) + hitRes.dmg;
            }
          }
        } else {
          const tgt = aliveTargets[Math.floor(rng() * aliveTargets.length)] || aliveTargets[0];
          const hitRes = resolveAttackPair(enemy, tgt.mon, item.mv, {
            atkStages: enemyStages,
            defStages: tgt.stages,
            rng,
            logs,
          });
          if (hitRes.dmg > 0) {
            fxHints.heroHits[tgt.pid] = (fxHints.heroHits[tgt.pid] || 0) + hitRes.dmg;
          }
        }
      }

      if (isPartyWiped(memberOrder, memberMap)) {
        outcome = 'lose';
        logs.push('全队失去战斗能力！');
      } else if (enemy.hp <= 0) {
        outcome = 'win';
        logs.push(`击败了${enemy.name}！`);
      }
    }
  }

  // 7) 回合末灼伤/中毒结算
  if (!outcome) {
    const endActors = [
      { mon: enemy, pid: null },
      ...activeMembers.map((m) => ({ mon: m.mon, pid: m.pid })),
    ];
    for (const a of endActors) {
      if (!a.mon || a.mon.hp <= 0) continue;
      if (a.mon.status !== 'burn' && a.mon.status !== 'poison') continue;
      const chip = Math.max(1, Math.round(a.mon.maxHp / 16));
      a.mon.hp = Math.max(0, a.mon.hp - chip);
      logs.push(`${a.mon.name}${a.mon.status === 'burn' ? '灼伤' : '中毒'}-${chip}`);
      if (a.pid) fxHints.heroHits[a.pid] = (fxHints.heroHits[a.pid] || 0) + chip;
      else fxHints.enemyHit += chip;
    }
    // 同归于尽时 lose 严格优先于 win
    if (isPartyWiped(memberOrder, memberMap)) {
      outcome = 'lose';
      logs.push('全队失去战斗能力！');
    } else if (enemy.hp <= 0) {
      outcome = 'win';
      logs.push(`击败了${enemy.name}！`);
    }
  }

  // 未产生动作的活跃成员记为 skip
  for (const m of activeMembers) {
    if (!applied[m.pid]) applied[m.pid] = 'skip';
  }

  if (logs.length === 0) logs.push(`第 ${turn} 回合结束。`);

  const nextTurn = outcome ? turn : turn + 1;
  const payload = trimTurnPayload({
    bid,
    turn,
    nextTurn,
    hostPid,
    enemyHp: clamp(Math.round(enemy.hp), 0, enemy.maxHp),
    enemyMaxHp: enemy.maxHp,
    enemyStatus: normalizeStatus(enemy.status),
    hpByPid: buildHpByPid(memberOrder, memberMap),
    applied,
    log: logs,
    outcome,
    catcherPid,
    turnDeadlineMs: outcome ? nowMs : nowMs + turnTimeoutSec * 1000,
    t: nowMs,
  });

  return { payload, fxHints };
}

export function startCoopBattle(params) {
  if (!params || typeof params !== 'object' || !params.enemy || !params.me?.pid) {
    return null;
  }
  if (activeCleanup) {
    try {
      activeCleanup('replaced');
    } catch {
      // ignore previous cleanup failure
    }
  }

  const bid = typeof params.bid === 'string' && params.bid.trim()
    ? params.bid.trim()
    : `cb_${Date.now()}`;
  const seed = Number.isFinite(Number(params.seed)) ? Math.floor(Number(params.seed)) : 1;
  const night = Boolean(params.night);
  const turnTimeoutSec = clamp(Math.round(Number(params.turnTimeoutSec) || DEFAULT_TURN_TIMEOUT_SEC), 8, 60);
  const me = {
    pid: String(params.me.pid),
    name: shortText(params.me.name, MAX_NAME_LEN, '训练家'),
  };
  const online = params.online && typeof params.online === 'object' ? params.online : null;
  const onActionLock = typeof params.onActionLock === 'function' ? params.onActionLock : null;
  const onEnd = typeof params.onEnd === 'function' ? params.onEnd : null;

  const enemy = buildEnemySnapshot(params.enemy);
  const enemyEscapeMode = getEscapeMode(enemy);
  const hasOnline = Boolean(params.online && typeof params.online === 'object');
  // 联机协议暂未同步 lockBattle/noExit 字段：锁战若接入联机则强制回退单人，杜绝队友绕过
  if (enemyEscapeMode === 'locked' && hasOnline && params.lockSynced !== true) {
    const soloEnemy = {
      ...enemy,
      lockBattle: true,
      escapeMode: 'locked',
      noFlee: true,
      cantFlee: true,
      canFlee: false,
      noSmoke: true,
      noEject: true,
      noSurrender: true,
      noCapture: true,
    };
    if (typeof params.onActionLock === 'function') {
      try { params.onActionLock(true); } catch { /* ignore */ }
    }
    let soloActive = true;
    startBattle({
      hero: params.hero,
      enemy: soloEnemy,
      team: params.team,
      bag: params.bag,
      night: Boolean(params.night),
      onEnd(result, hp, active) {
        soloActive = false;
        if (params.enemy && typeof params.enemy === 'object' && Number.isFinite(soloEnemy.hp)) {
          params.enemy.hp = clamp(Math.round(soloEnemy.hp), 0, enemy.maxHp);
        }
        if (typeof params.onActionLock === 'function') {
          try { params.onActionLock(false); } catch { /* ignore */ }
        }
        if (typeof params.onEnd === 'function') {
          const safeOut = result === 'win' ? 'win' : 'lose';
          params.onEnd({
            outcome: safeOut,
            enemyHp: clamp(Math.round(soloEnemy.hp), 0, enemy.maxHp),
            enemyMaxHp: enemy.maxHp,
            enemyIdx: enemy.idx,
            hp: Number.isFinite(hp) ? hp : (active?.hp ?? 0),
            active: active || params.hero,
            catcherPid: null,
            caughtMon: null,
            reason: 'locked_solo_fallback',
          });
        }
      },
    });
    return {
      soloFallback: true,
      handleEvent: () => {},
      handlePlayers: () => {},
      cancel: (reason = 'cancel') => {
        if (reason === 'dispose' || reason === 'replaced') {
          soloActive = false;
          return true;
        }
        return false;
      },
      isActive: () => soloActive,
    };
  }

  const enemyIdx = enemy.idx;
  const enemyStages = createStages();
  const fleeAttemptsRef = { count: 0 };

  const S = createBattleState({
    hero: params.hero,
    enemy,
    team: params.team,
    bag: params.bag,
    night,
  });

  // 冻结参战名单（仅名单内成员允许提交行动，严禁中途加入）
  const memberOrder = [];
  const memberMap = new Map();
  const rawMembers = Array.isArray(params.members) ? params.members : [];
  for (const raw of rawMembers) {
    if (!raw || typeof raw.pid !== 'string' || !raw.pid.trim()) continue;
    const pid = raw.pid.trim();
    if (memberMap.has(pid)) continue;
    const isMe = pid === me.pid;
    const mon = isMe
      ? sanitizeMonSnapshot(S.active(), S.active()?.name || '宝可梦')
      : sanitizeMonSnapshot(raw.mon, '宝可梦');
    memberOrder.push(pid);
    memberMap.set(pid, {
      pid,
      name: shortText(raw.name, MAX_NAME_LEN, isMe ? me.name : '队友'),
      mon,
      stages: createStages(),
      hasBench: isMe ? S.aliveBench().length > 0 : Boolean(raw.mon?.ba),
      left: false,
      online: true,
    });
  }
  if (!memberMap.has(me.pid)) {
    memberOrder.unshift(me.pid);
    memberMap.set(me.pid, {
      pid: me.pid,
      name: me.name,
      mon: sanitizeMonSnapshot(S.active(), S.active()?.name || '宝可梦'),
      stages: createStages(),
      hasBench: S.aliveBench().length > 0,
      left: false,
      online: true,
    });
  }

  let hostPid = typeof params.hostPid === 'string' && memberMap.has(params.hostPid)
    ? params.hostPid
    : (params.role === 'host' ? me.pid : memberOrder[0]);
  const isHost = () => hostPid === me.pid;

  // 预加载全部出场精灵素材
  for (const m of S.team) preloadMon(resolveSlot(m?.id));
  preloadMon(resolveSlot(enemy.id));
  for (const pid of memberOrder) {
    const m = memberMap.get(pid);
    if (m) preloadMon(resolveSlot(m.mon.id));
  }

  const startNow = Date.now();
  let currentTurn = 1;
  let turnStartAt = startNow;
  let turnDeadlineMs = startNow + turnTimeoutSec * 1000;
  let lastHostHeardAt = startNow;
  let lastHbSentAt = 0;
  let sawAnyHeartbeat = false;
  const sawHeartbeatByPid = new Set();
  const lastSeenByPid = new Map();
  const missingSinceByPid = new Map();
  for (const pid of memberOrder) lastSeenByPid.set(pid, startNow);

  const actionsByTurn = new Map();
  const appliedTurns = new Set();
  const consumedTurns = new Set();
  let pendingLocalAction = null;
  let submittedTurn = 0;
  let settled = false;
  let ended = false;
  let showMoveDetail = false;
  let logExpanded = false;
  let exitConfirming = false;
  let exitConfirmTimer = 0;
  let closeTimer = 0;
  let pendingOutcomeResult = null;
  let currentKeyActions = [];
  const logHistory = [];

  const pushLogLines = (lines) => {
    for (const ln of lines) {
      if (typeof ln !== 'string' || !ln.trim()) continue;
      logHistory.push(ln.trim());
    }
    while (logHistory.length > MAX_LOG_HISTORY) logHistory.shift();
  };

  const getTurnActions = (turn) => {
    let map = actionsByTurn.get(turn);
    if (!map) {
      map = new Map();
      actionsByTurn.set(turn, map);
    }
    return map;
  };

  const safeEmit = (type, data) => {
    if (ended || !online || typeof online.emit !== 'function') return false;
    if (typeof type !== 'string' || !EVENT_TYPE_RE.test(type) || RESERVED_EVENT_TYPES.has(type)) {
      return false;
    }
    const clean = type === 'cb_turn' ? trimTurnPayload(data) : trimGenericPayload(data);
    if (!clean) return false;
    try {
      online.emit(type, clean);
      return true;
    } catch {
      return false;
    }
  };

  const makeCaughtSnapshot = () => {
    const snap = buildEnemySnapshot({
      ...enemy,
      hp: Math.max(1, Math.round(enemy.hp)),
    });
    return {
      id: snap.id,
      name: snap.name,
      level: snap.level,
      hp: snap.hp,
      maxHp: snap.maxHp,
      status: snap.status,
      shiny: snap.shiny,
      types: getMonTypes(snap),
      moves: ensureMoves(snap).map((m) => ({ ...m })),
      role: snap.role,
    };
  };

  const buildEndResult = (outcome, { catcherPid = null, reason = '' } = {}) => {
    const safeOutcome = VALID_OUTCOMES.has(outcome) ? outcome : 'flee';
    S.syncHeroArg();
    const act = S.active();
    const remHp = act ? clamp(Math.round(act.hp), 0, act.maxHp) : 0;
    const finalEnemyHp = safeOutcome === 'caught'
      ? Math.max(1, clamp(Math.round(enemy.hp), 0, enemy.maxHp))
      : clamp(Math.round(enemy.hp), 0, enemy.maxHp);
    const isCatcher = safeOutcome === 'caught' && catcherPid === me.pid;
    return {
      outcome: safeOutcome,
      enemyHp: finalEnemyHp,
      enemyMaxHp: enemy.maxHp,
      enemyIdx,
      hp: remHp,
      active: act,
      catcherPid: safeOutcome === 'caught' ? (catcherPid || null) : null,
      caughtMon: isCatcher ? makeCaughtSnapshot() : null,
      reason: reason || safeOutcome,
    };
  };

  // --- DOM 与 Canvas 舞台 ---
  const ov = makeEl('div', 'cb29-ov');
  const stage = makeEl('div', 'cb29-stage');
  const cvs = makeEl('canvas', 'cb29-cvs');
  const ctx = typeof cvs.getContext === 'function' ? cvs.getContext('2d') : null;
  const flash = makeEl('div', 'cb29-flash');
  const eHud = createHud('enemy');
  const hHud = createHud('hero');

  const topbar = makeEl('div', 'cb29-topbar');
  const pillRow = makeEl('div', 'cb29-pill-row');
  const turnChip = makeEl('span', 'cb29-chip', 'R1');
  const timerChip = makeEl('span', 'cb29-chip is-timer', `${turnTimeoutSec}s`);
  const roleChip = makeEl('span', `cb29-chip ${isHost() ? 'is-host' : 'is-ally'}`, isHost() ? '主机' : '协战');
  const exitBtn = makeEl('button', 'cb29-exit-btn', enemyEscapeMode === 'locked' ? '锁定禁退' : (enemyEscapeMode === 'smoke_only' ? '禁常规退' : '安全撤出'));
  exitBtn.type = 'button';
  if (enemyEscapeMode === 'locked' || enemyEscapeMode === 'smoke_only') {
    exitBtn.disabled = true;
  }
  pillRow.append(turnChip, timerChip, roleChip);
  topbar.append(pillRow, exitBtn);

  const alliesBar = makeEl('div', 'cb29-allies');
  stage.append(cvs, eHud.wrap, topbar, alliesBar, hHud.wrap, flash);

  const dock = makeEl('div', 'cb29-dock');
  const msgBox = makeEl('div', 'cb29-msg');
  const msgBody = makeEl('div', 'cb29-msg-body');
  const logToggle = makeEl('button', 'cb29-log-toggle', '战报');
  logToggle.type = 'button';
  msgBox.append(msgBody, logToggle);
  const panel = makeEl('div', 'cb29-panel');
  dock.append(msgBox, panel);
  ov.append(stage, dock);
  document.body.appendChild(ov);

  if (onActionLock) {
    try { onActionLock(true); } catch { /* ignore */ }
  }

  let rafId = 0;
  let tickTimer = 0;
  let ro = null;
  let orientTimer = 0;
  let lastT = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let tSec = 0;
  let W = 320;
  let Hpx = 200;

  const mkFx = () => ({ ox: 0, oy: 0, hit: 0, shake: 0, scale: 1, alpha: 1 });
  const eFx = mkFx();
  const allyFx = new Map();
  for (const pid of memberOrder) allyFx.set(pid, mkFx());
  const ball = { active: false, x: 0, y: 0, r: 7, rot: 0, flash: false, startAt: 0, duration: 520, caught: false };
  const particles = [];
  const floats = [];

  const getEnemyPos = () => ({
    ex: W * 0.72,
    ey: Hpx * 0.54,
    eSize: clamp(Math.round(Math.min(Hpx * 0.25, W * 0.22)), 26, 62),
  });

  const getAllyLayout = () => {
    const others = memberOrder.filter((pid) => pid !== me.pid && !memberMap.get(pid)?.left);
    const list = [];
    const baseH = clamp(Math.round(Math.min(Hpx * 0.27, W * 0.24)), 28, 64);
    const slotRatios = [
      { x: 0.14, y: 0.79 },
      { x: 0.43, y: 0.80 },
      { x: 0.56, y: 0.88 },
    ];
    others.forEach((pid, i) => {
      const pos = slotRatios[i % slotRatios.length];
      list.push({
        pid,
        x: W * pos.x,
        y: Hpx * pos.y,
        size: Math.max(22, Math.round(baseH * 0.76)),
        isMe: false,
      });
    });
    list.push({
      pid: me.pid,
      x: others.length > 0 ? W * 0.27 : W * 0.25,
      y: Hpx * 0.88,
      size: baseH,
      isMe: true,
    });
    return list;
  };

  const burst = (x, y, color, count = 12) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 24 + Math.random() * 58;
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 14,
        color, s: 2 + (Math.random() > 0.5 ? 1 : 0),
        life: 0.42 + Math.random() * 0.22, maxLife: 0.64,
      });
    }
  };

  const popText = (x, y, text, color = '#fff') => {
    floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  };

  const triggerFlash = () => {
    ov.classList.remove('shake');
    void ov.offsetWidth;
    ov.classList.add('shake');
    flash.style.opacity = '0.5';
    setTimeout(() => { if (!ended) flash.style.opacity = '0'; }, 85);
  };

  const resize = () => {
    const rect = stage.getBoundingClientRect ? stage.getBoundingClientRect() : null;
    const rw = Math.round(rect?.width || (typeof window !== 'undefined' ? window.innerWidth : 360));
    const rh = Math.round(rect?.height || (typeof window !== 'undefined' ? window.innerHeight * 0.47 : 260));
    if (rw < 40 || rh < 40) return;
    const pxScale = rw < 520
      ? Math.max(1.25, Math.min(1.8, rw / 260))
      : Math.max(1.5, Math.min(2.3, rw / 420));
    const nW = Math.max(180, Math.round(rw / pxScale));
    const nH = Math.max(130, Math.round(rh / pxScale));
    if (nW !== W || nH !== Hpx || cvs.width !== nW || cvs.height !== nH) {
      W = nW;
      Hpx = nH;
      cvs.width = W;
      cvs.height = Hpx;
    }
  };

  const onOrient = () => {
    resize();
    clearTimeout(orientTimer);
    orientTimer = setTimeout(resize, 120);
  };

  const renderCanvas = (now) => {
    if (ended) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    tSec += dt;

    eFx.hit = Math.max(0, eFx.hit - dt);
    eFx.shake = Math.max(0, eFx.shake - dt * 22);
    for (const fx of allyFx.values()) {
      fx.hit = Math.max(0, fx.hit - dt);
      fx.shake = Math.max(0, fx.shake - dt * 22);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 110 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= 20 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
    if (ball.active) {
      const elapsed = Date.now() - ball.startAt;
      const p = clamp(elapsed / ball.duration, 0, 1);
      const { ex, ey, eSize } = getEnemyPos();
      ball.x = W * 0.28 + (ex - W * 0.28) * p;
      ball.y = Hpx * 0.72 + (ey - eSize * 0.38 - Hpx * 0.72) * p - Math.sin(p * Math.PI) * 38;
      ball.rot = p * Math.PI * 3;
      ball.flash = p > 0.85 && ball.caught;
      if (elapsed >= ball.duration + 380 && !ball.caught) {
        ball.active = false;
        eFx.alpha = 1;
        eFx.scale = 1;
      }
    }

    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(ctx, W, Hpx, night);
      drawAtmosphere(ctx, W, Hpx, tSec, night);
      const { ex, ey, eSize } = getEnemyPos();
      drawEllipsePad(ctx, ex, ey + 1, Math.round(eSize * 0.62), Math.round(eSize * 0.19), night);
      if (enemy.hp > 0 || eFx.alpha > 0.05) {
        drawContactShadow(ctx, ex, ey, eSize, eFx);
        drawActor(ctx, resolveSlot(enemy.id), ex, ey, eSize, false, tSec, eFx);
      }
      const layout = getAllyLayout();
      for (const slot of layout) {
        const m = memberMap.get(slot.pid);
        if (!m) continue;
        const fx = allyFx.get(slot.pid) || mkFx();
        fx.alpha = m.mon.hp > 0 ? 1 : 0.28;
        drawEllipsePad(ctx, slot.x, slot.y + 2, Math.round(slot.size * 0.56), Math.round(slot.size * 0.18), night);
        drawContactShadow(ctx, slot.x, slot.y, slot.size, fx);
        drawActor(ctx, resolveSlot(m.mon.id), slot.x, slot.y, slot.size, true, tSec + (slot.isMe ? 0 : 0.6), fx);
      }
      if (ball.active) drawBall(ctx, ball.x, ball.y, ball.r, ball.rot, ball.flash);
      drawFx(ctx, particles, floats);
    }
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(renderCanvas);
    }
  };

  const renderMsg = () => {
    msgBox.classList.toggle('expanded', logExpanded);
    logToggle.textContent = logExpanded ? '收起' : '战报';
    msgBody.textContent = '';
    const slice = logExpanded ? logHistory.slice(-8) : logHistory.slice(-1);
    if (slice.length === 0) {
      msgBody.appendChild(makeEl('div', 'cb29-log-line latest', '等待行动指令…'));
      return;
    }
    slice.forEach((line, idx) => {
      const cls = idx === slice.length - 1 ? 'cb29-log-line latest' : 'cb29-log-line';
      msgBody.appendChild(makeEl('div', cls, line));
    });
    msgBody.scrollTop = msgBody.scrollHeight;
  };

  const setMsg = (txt) => {
    pushLogLines([txt]);
    renderMsg();
  };

  const syncAlliesBar = () => {
    alliesBar.textContent = '';
    const turnActs = getTurnActions(currentTurn);
    for (const pid of memberOrder) {
      if (pid === me.pid) continue;
      const m = memberMap.get(pid);
      if (!m) continue;
      const pill = makeEl('div', `cb29-ally-pill${m.left ? ' is-left' : m.mon.hp <= 0 ? ' is-faint' : ''}`);
      const top = makeEl('div', 'cb29-ally-top');
      top.appendChild(makeEl('span', 'cb29-ally-name', `${pid === hostPid ? '★' : ''}${m.name}·${m.mon.name}`));
      let stTxt = '思考';
      let stCls = 'cb29-ally-state';
      if (m.left) {
        stTxt = '离线';
        stCls = 'cb29-ally-state left';
      } else if (m.mon.hp <= 0 && !m.hasBench) {
        stTxt = '倒下';
        stCls = 'cb29-ally-state left';
      } else if (turnActs.has(pid)) {
        stTxt = '已就绪';
        stCls = 'cb29-ally-state ready';
      }
      top.appendChild(makeEl('span', stCls, stTxt));
      const hpBar = makeEl('div', 'cb29-ally-hp');
      const fill = makeEl('i');
      const ratio = clamp(m.mon.hp / Math.max(1, m.mon.maxHp), 0, 1);
      fill.style.width = `${(ratio * 100).toFixed(1)}%`;
      fill.style.background = hpColor(ratio);
      hpBar.appendChild(fill);
      pill.append(top, hpBar);
      alliesBar.appendChild(pill);
    }
  };

  const syncHud = () => {
    const myMember = memberMap.get(me.pid);
    if (myMember && S.active()) {
      myMember.mon = sanitizeMonSnapshot(S.active(), myMember.mon?.name || '宝可梦');
      myMember.hasBench = S.aliveBench().length > 0;
    }
    eHud.update(enemy);
    hHud.update(S.active(), S.team, S.activeIdx);
    turnChip.textContent = `R${currentTurn}`;
    roleChip.textContent = isHost() ? '主机' : '协战';
    roleChip.className = `cb29-chip ${isHost() ? 'is-host' : 'is-ally'}`;
    syncAlliesBar();
  };

  const updateTimerChip = (now = Date.now()) => {
    if (settled || ended) return;
    const remSec = clamp(Math.ceil((turnDeadlineMs - now) / 1000), 0, turnTimeoutSec);
    timerChip.textContent = `${remSec}s`;
    timerChip.classList.toggle('warn', remSec <= 10 && remSec > 5);
    timerChip.classList.toggle('danger', remSec <= 5);
  };

  const isLocked = () => settled || ended || submittedTurn === currentTurn;
  const isWaitingForTurn = () => !settled && !ended && submittedTurn === currentTurn;

  const canMemberActThisTurn = (m) => {
    if (!m || m.left) return false;
    return m.mon.hp > 0 || m.hasBench;
  };

  const pickNextHost = () => {
    // 优先选择 members 顺序中最早的在线且可战成员；其次在线未离开成员；最后自己
    for (const pid of memberOrder) {
      const m = memberMap.get(pid);
      if (m && !m.left && m.online && (m.mon.hp > 0 || m.hasBench)) return pid;
    }
    for (const pid of memberOrder) {
      const m = memberMap.get(pid);
      if (m && !m.left && m.online) return pid;
    }
    return me.pid;
  };

  const triggerFxFromHints = (fxHints) => {
    if (!fxHints) return;
    const { ex, ey, eSize } = getEnemyPos();
    if (fxHints.ballPid) {
      ball.active = true;
      ball.startAt = Date.now();
      ball.caught = Boolean(fxHints.caught);
      eFx.scale = 0.2;
      eFx.alpha = 0.1;
      burst(ex, ey - eSize * 0.4, '#ffe066', 14);
    }
    if (fxHints.enemyHit > 0) {
      eFx.hit = 0.35;
      eFx.shake = 5;
      triggerFlash();
      burst(ex, ey - eSize * 0.45, '#ffe066', 14);
      popText(ex, ey - eSize * 0.72, `-${fxHints.enemyHit}`, '#ffe066');
    }
    const layout = getAllyLayout();
    for (const [pid, dmg] of Object.entries(fxHints.heroHits || {})) {
      if (!(dmg > 0)) continue;
      const fx = allyFx.get(pid);
      if (fx) {
        fx.hit = 0.35;
        fx.shake = 5;
      }
      const slot = layout.find((s) => s.pid === pid);
      if (slot) {
        burst(slot.x, slot.y - slot.size * 0.45, '#f87171', 10);
        popText(slot.x, slot.y - slot.size * 0.72, `-${dmg}`, '#ffffff');
      }
    }
  };

  const cleanup = () => {
    if (ended) return;
    ended = true;
    clearInterval(tickTimer);
    clearTimeout(orientTimer);
    clearTimeout(exitConfirmTimer);
    clearTimeout(closeTimer);
    if (typeof cancelAnimationFrame === 'function' && rafId) cancelAnimationFrame(rafId);
    if (ro && typeof ro.disconnect === 'function') { ro.disconnect(); ro = null; }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', onOrient);
      window.removeEventListener('keydown', onKey);
    }
    if (ov && typeof ov.remove === 'function') ov.remove();
    if (activeCleanup === externalCancel) activeCleanup = null;
  };

  const finishNow = (result) => {
    if (ended) return;
    pendingOutcomeResult = null;
    cleanup();
    if (onActionLock) {
      try { onActionLock(false); } catch { /* ignore */ }
    }
    if (onEnd) {
      try { onEnd(result); } catch { /* ignore */ }
    }
  };

  const externalCancel = (reason = 'cancel') => {
    if (ended) return false;
    const isTeardown = reason === 'dispose' || reason === 'replaced';
    if (!isTeardown && (enemyEscapeMode === 'locked' || (enemyEscapeMode === 'smoke_only' && !S.isTeamWiped()))) {
      setMsg(S.fleeBlockReason() || '当前挑战禁止安全撤出或投降！');
      return false;
    }
    if (isTeardown && enemyEscapeMode === 'locked') {
      pendingOutcomeResult = null;
      cleanup();
      if (onActionLock) {
        try { onActionLock(false); } catch { /* ignore */ }
      }
      return true;
    }
    const finalOutcome = S.isTeamWiped() ? 'lose' : 'flee';
    finishNow(buildEndResult(finalOutcome, { reason }));
    return true;
  };
  activeCleanup = externalCancel;

  const scheduleEndBanner = (result) => {
    if (ended || pendingOutcomeResult) return;
    settled = true;
    pendingOutcomeResult = result;
    const titleMap = {
      win: '共斗胜利！',
      caught: result.catcherPid === me.pid ? '成功捕获！' : '队友捕获成功！',
      flee: '已脱离共斗',
      lose: '全队倒下…',
    };
    const subMap = {
      win: `击败了 ${enemy.name}（Lv.${enemy.level}）`,
      caught: result.catcherPid === me.pid
        ? `${enemy.name} 残血 ${result.enemyHp}/${result.enemyMaxHp}，待处置`
        : `${memberMap.get(result.catcherPid)?.name || '队友'} 捕获了 ${enemy.name}`,
      flee: result.reason || '已安全退出战斗',
      lose: '队伍已失去战斗能力',
    };
    const banner = makeEl('div', `cb29-end-banner ${result.outcome}`);
    banner.append(
      makeEl('div', 'cb29-end-title', titleMap[result.outcome] || '战斗结束'),
      makeEl('div', 'cb29-end-sub', subMap[result.outcome] || ''),
    );
    const okBtn = makeEl('button', 'cb29-nav-btn primary', '继续');
    okBtn.type = 'button';
    okBtn.addEventListener('click', () => finishNow(result));
    banner.appendChild(okBtn);
    stage.appendChild(banner);
    renderMenu();
    closeTimer = setTimeout(() => finishNow(result), END_BANNER_MS);
  };

  const applyLocalPendingEffects = (settledTurn, appliedKind, authoritativeHpEntry) => {
    if (!pendingLocalAction || pendingLocalAction.turn !== settledTurn) {
      if (authoritativeHpEntry && S.active()) {
        S.active().hp = clamp(Math.round(authoritativeHpEntry.hp), 0, S.active().maxHp);
        S.active().status = normalizeStatus(authoritativeHpEntry.status);
      }
      return;
    }
    const pending = pendingLocalAction;
    pendingLocalAction = null;
    const alreadyConsumed = consumedTurns.has(settledTurn);

    if (appliedKind === 'switch' && Number.isInteger(pending.switchIdx)) {
      if (S.activeIdx !== pending.switchIdx) {
        S.switchTo(pending.switchIdx, { forced: false });
      }
    } else if (appliedKind === 'item' && pending.item && !alreadyConsumed) {
      consumedTurns.add(settledTurn);
      consumeBagItem(S.bag, pending.item.key, pending.item.virtual);
      if (pending.item.group !== 'capture' && !pending.item.forceFlee) {
        const tgt = S.team[pending.allyIdx];
        if (tgt) {
          applyItemToAlly(pending.item, tgt, {
            moveIdx: pending.moveIdx ?? null,
            stages: pending.allyIdx === S.activeIdx ? S.heroStages : null,
          });
        }
      }
    } else if (appliedKind === 'move' && !alreadyConsumed) {
      consumedTurns.add(settledTurn);
      if (pending.moveIdx !== 'struggle' && Number.isInteger(pending.moveIdx)) {
        const mv = ensureMoves(S.active())[pending.moveIdx];
        if (mv && mv.pp > 0) mv.pp -= 1;
      }
    }

    // 最终以权威 hpByPid 校准本端出战精灵 HP / 状态（避免双倍回血或误差）
    if (authoritativeHpEntry && S.active()) {
      S.active().hp = clamp(Math.round(authoritativeHpEntry.hp), 0, S.active().maxHp);
      S.active().status = normalizeStatus(authoritativeHpEntry.status);
    }
    S.syncHeroArg();
  };

  const applyTurnPayload = (payload, fxHints = null) => {
    if (ended || settled || !payload || typeof payload !== 'object') return false;
    const evTurn = Number(payload.turn);
    if (!Number.isInteger(evTurn) || evTurn < 1) return false;
    if (appliedTurns.has(evTurn)) return false;
    if (evTurn < currentTurn) return false;
    if (enemyEscapeMode === 'locked' && (payload.outcome === 'flee' || payload.outcome === 'caught')) return false;
    if (enemyEscapeMode === 'smoke_only' && payload.outcome === 'caught') return false;

    appliedTurns.add(evTurn);
    const prevEnemyHp = enemy.hp;
    const prevMyHp = S.active()?.hp ?? 0;

    if (typeof payload.hostPid === 'string' && memberMap.has(payload.hostPid)) {
      hostPid = payload.hostPid;
    }
    if (Number.isFinite(Number(payload.enemyMaxHp)) && Number(payload.enemyMaxHp) > 0) {
      enemy.maxHp = Math.max(1, Math.round(Number(payload.enemyMaxHp)));
    }
    if (Number.isFinite(Number(payload.enemyHp))) {
      enemy.hp = clamp(Math.round(Number(payload.enemyHp)), 0, enemy.maxHp);
    }
    if (payload.enemyStatus) {
      enemy.status = normalizeStatus(payload.enemyStatus);
    }

    // 同步全部成员快照
    const hpByPid = payload.hpByPid && typeof payload.hpByPid === 'object' ? payload.hpByPid : {};
    for (const pid of memberOrder) {
      const m = memberMap.get(pid);
      const entry = hpByPid[pid];
      if (!m || !entry || typeof entry !== 'object') continue;
      if (Number.isFinite(Number(entry.maxHp)) && Number(entry.maxHp) > 0) {
        m.mon.maxHp = Math.max(1, Math.round(Number(entry.maxHp)));
      }
      if (Number.isFinite(Number(entry.hp))) {
        m.mon.hp = clamp(Math.round(Number(entry.hp)), 0, m.mon.maxHp);
      }
      if (entry.status !== undefined) {
        m.mon.status = normalizeStatus(entry.status);
      }
    }

    const appliedKind = payload.applied && typeof payload.applied === 'object'
      ? payload.applied[me.pid]
      : null;
    if (evTurn === currentTurn) {
      applyLocalPendingEffects(evTurn, appliedKind, hpByPid[me.pid]);
    } else {
      // 跨回合补齐快照：丢弃过期挂起动作并直接同步 HP/状态
      if (pendingLocalAction && pendingLocalAction.turn <= evTurn) {
        pendingLocalAction = null;
      }
      const myEntry = hpByPid[me.pid];
      if (myEntry && S.active()) {
        S.active().hp = clamp(Math.round(myEntry.hp), 0, S.active().maxHp);
        S.active().status = normalizeStatus(myEntry.status);
        S.syncHeroArg();
      }
    }

    if (fxHints) {
      triggerFxFromHints(fxHints);
    } else {
      const derived = { enemyHit: Math.max(0, prevEnemyHp - enemy.hp), heroHits: {} };
      const myNow = S.active()?.hp ?? 0;
      if (prevMyHp > myNow) derived.heroHits[me.pid] = prevMyHp - myNow;
      if (payload.outcome === 'caught') {
        derived.ballPid = payload.catcherPid || me.pid;
        derived.caught = true;
      }
      triggerFxFromHints(derived);
    }

    if (Array.isArray(payload.log) && payload.log.length > 0) {
      pushLogLines(payload.log);
      renderMsg();
    }

    if (payload.outcome && VALID_OUTCOMES.has(payload.outcome)) {
      syncHud();
      scheduleEndBanner(buildEndResult(payload.outcome, {
        catcherPid: payload.catcherPid || null,
        reason: payload.outcome,
      }));
      return true;
    }

    const nextTurn = Number.isInteger(Number(payload.nextTurn)) && Number(payload.nextTurn) > evTurn
      ? Number(payload.nextTurn)
      : evTurn + 1;
    currentTurn = nextTurn;
    turnStartAt = Date.now();
    turnDeadlineMs = Number.isFinite(Number(payload.turnDeadlineMs)) && Number(payload.turnDeadlineMs) > turnStartAt + 2000
      ? Number(payload.turnDeadlineMs)
      : turnStartAt + turnTimeoutSec * 1000;
    lastHostHeardAt = turnStartAt;
    submittedTurn = 0;

    // 清理过期回合行动缓存
    for (const key of actionsByTurn.keys()) {
      if (key < currentTurn) actionsByTurn.delete(key);
    }

    if (S.active()?.hp <= 0 && S.aliveBench().length > 0) {
      S.forcedSwitch = true;
      S.resetMenu('force-switch');
      pushLogLines([`${S.active().name}倒下了！请选择接替出战的宝可梦。`]);
      renderMsg();
    } else if (S.isTeamWiped()) {
      S.forcedSwitch = false;
      S.resetMenu('spectate');
    } else {
      S.forcedSwitch = false;
      S.resetMenu('root');
    }

    syncHud();
    updateTimerChip(turnStartAt);
    renderMenu();
    return true;
  };

  const tryHostSettle = (now = Date.now()) => {
    if (!isHost() || settled || ended) return false;
    if (appliedTurns.has(currentTurn)) return false;
    const turnActs = getTurnActions(currentTurn);
    const deadlinePassed = now >= turnDeadlineMs;

    if (!deadlinePassed) {
      for (const pid of memberOrder) {
        const m = memberMap.get(pid);
        if (!canMemberActThisTurn(m)) continue;
        if (turnActs.has(pid)) continue;
        const silent = pid !== me.pid
          && sawHeartbeatByPid.has(pid)
          && now - (lastSeenByPid.get(pid) || startNow) > MEMBER_SILENT_MS;
        if (!silent) return false;
      }
    }

    // 所有活跃未失联成员已提交或已超时：主机执行唯一权威结算
    const { payload, fxHints } = settleCoopTurn({
      bid,
      turn: currentTurn,
      seed,
      hostPid,
      memberOrder,
      memberMap,
      enemy,
      enemyStages,
      turnActions: turnActs,
      turnTimeoutSec,
      fleeAttemptsRef,
      nowMs: now,
    });

    safeEmit('cb_turn', payload);
    if (payload.outcome && VALID_OUTCOMES.has(payload.outcome)) {
      safeEmit('cb_end', {
        bid,
        outcome: payload.outcome,
        catcherPid: payload.catcherPid || null,
        enemyHp: payload.enemyHp,
        enemyMaxHp: payload.enemyMaxHp,
        enemyIdx,
        by: me.pid,
        reason: payload.outcome,
        t: now,
      });
    }
    applyTurnPayload(payload, fxHints);
    return true;
  };

  const submitLocalAction = (actObj, { pendingMeta = null, localMonOverride = null, summary = '已提交行动' } = {}) => {
    if (ended || settled || submittedTurn === currentTurn) return false;
    const monRef = localMonOverride || S.active();
    const monSnap = serializeMonCompact(monRef, S.aliveBench().length > 0);
    const data = {
      bid,
      turn: currentTurn,
      pid: me.pid,
      act: actObj,
      mon: monSnap,
      t: Date.now(),
    };
    submittedTurn = currentTurn;
    pendingLocalAction = pendingMeta ? { ...pendingMeta, turn: currentTurn } : null;

    const turnActs = getTurnActions(currentTurn);
    turnActs.set(me.pid, { act: actObj, mon: monSnap, t: data.t });
    const myMember = memberMap.get(me.pid);
    if (myMember && monSnap) {
      myMember.mon = sanitizeMonSnapshot(monSnap, myMember.mon.name);
      myMember.hasBench = Boolean(monSnap.ba);
    }

    safeEmit('cb_act', data);
    setMsg(summary);
    syncAlliesBar();
    renderMenu();
    if (isHost()) {
      tryHostSettle(Date.now());
    }
    return true;
  };

  const onCommitMove = (moveIdx) => {
    if (isLocked() || S.isTeamWiped()) return;
    const act = S.active();
    const isStruggle = moveIdx === 'struggle';
    const mv = isStruggle ? getStruggleMove() : ensureMoves(act)[moveIdx];
    if (!mv || (!isStruggle && mv.pp <= 0)) {
      setMsg('该招式 PP 已耗尽！');
      return;
    }
    submitLocalAction(
      { kind: 'move', moveIdx: isStruggle ? -1 : moveIdx },
      {
        pendingMeta: { kind: 'move', moveIdx },
        summary: `已选择「${mv.name}」，等待回合结算…`,
      },
    );
  };

  const onPickItem = (item, allyIdx = S.activeIdx, moveIdx = null) => {
    if (isLocked() || S.isTeamWiped()) return;
    const isCapture = item.group === 'capture';
    const isFlee = Boolean(item.forceFlee);
    const target = isCapture ? enemy : isFlee ? null : S.team[allyIdx];
    const check = canUseItemOnTarget(item, target, {
      isEnemy: isCapture,
      isActive: !isCapture && !isFlee && allyIdx === S.activeIdx,
      bag: S.bag,
      itemKey: item.key,
      moveIdx,
      teamWiped: S.isTeamWiped(),
      enemy: [enemy],
    });
    if (!check.ok) {
      setMsg(check.reason || '当前无法使用该道具');
      return;
    }
    submitLocalAction(
      {
        kind: 'item',
        itemKey: item.key,
        targetSelf: !isCapture && !isFlee ? allyIdx === S.activeIdx : true,
        moveIdx: moveIdx ?? undefined,
      },
      {
        pendingMeta: { kind: 'item', item, allyIdx, moveIdx },
        summary: `已使用「${item.name}」，等待回合结算…`,
      },
    );
  };

  const onFlee = () => {
    if (isLocked() || S.forcedSwitch || S.isTeamWiped()) return;
    if (S.escapeMode() === 'locked') {
      setMsg(S.fleeBlockReason() || '主动挑战锁定，禁止逃跑、投降、捕获或任何道具脱战！');
      return;
    }
    if (S.isFleeBlocked()) {
      const reason = S.fleeBlockReason() || '当前战斗不可常规逃跑，请使用烟雾弹或逃脱按键！';
      setMsg(reason);
      const escItems = S.getEscapeItems();
      if (escItems.length > 0 && S.topMenu().layer !== 'bag-items') {
        S.pushMenu({ layer: 'bag-items', groupId: 'tactical', groupLabel: '战术' });
        renderMenu();
      }
      return;
    }
    submitLocalAction(
      { kind: 'flee' },
      { summary: '尝试带队逃跑，等待结算…' },
    );
  };

  const onSwitchMon = (idx, forced = false) => {
    if (isLocked() || S.isTeamWiped()) return;
    const target = S.team[idx];
    if (!target || idx === S.activeIdx || target.hp <= 0) {
      setMsg('无法替换该宝可梦');
      return;
    }
    if (forced) {
      const res = S.switchTo(idx, { forced: true });
      if (!res.ok) { setMsg(res.reason || '无法替换'); return; }
      syncHud();
      submitLocalAction(
        { kind: 'switch', switchIdx: idx },
        {
          pendingMeta: { kind: 'switch', switchIdx: idx },
          localMonOverride: res.mon,
          summary: `换上 ${res.mon.name}，等待结算…`,
        },
      );
      return;
    }
    submitLocalAction(
      { kind: 'switch', switchIdx: idx },
      {
        pendingMeta: { kind: 'switch', switchIdx: idx },
        localMonOverride: target,
        summary: `申请换上 ${target.name}，等待结算…`,
      },
    );
  };

  // --- 多层指令面板 ---
  const addBackBtn = (label = '返回', extra = null) => {
    const nav = makeEl('div', 'cb29-nav');
    if (extra) nav.appendChild(extra);
    if (!S.forcedSwitch) {
      const back = makeEl('button', 'cb29-nav-btn compact', label);
      back.type = 'button';
      back.addEventListener('click', () => {
        if (isLocked()) return;
        if (S.popMenu()) renderMenu();
      });
      nav.appendChild(back);
    }
    panel.appendChild(nav);
  };

  const renderWaiting = () => {
    const card = makeEl('div', 'cb29-wait-card');
    const head = makeEl('div', 'cb29-wait-head');
    head.append(
      makeEl('span', '', S.isTeamWiped() ? '观战中 · 等待队友结算' : '已提交行动 · 等待回合结算'),
      makeEl('span', 'cb29-badge coop', isHost() ? '主机结算' : '同步中'),
    );
    const list = makeEl('div', 'cb29-wait-list');
    const turnActs = getTurnActions(currentTurn);
    for (const pid of memberOrder) {
      const m = memberMap.get(pid);
      if (!m) continue;
      const ready = turnActs.has(pid);
      const cls = m.left ? 'left' : ready ? 'ready' : '';
      const row = makeEl('div', `cb29-wait-member ${cls}`);
      const statusTxt = m.left ? '已离场' : (m.mon.hp <= 0 && !m.hasBench) ? '濒死' : ready ? '✓ 就绪' : '思考中';
      row.append(makeEl('span', '', `${pid === hostPid ? '★' : ''}${m.name}`), makeEl('span', '', statusTxt));
      list.appendChild(row);
    }
    const hint = makeEl(
      'div',
      'cb29-detail-desc',
      enemyEscapeMode === 'locked'
        ? '超过 25 秒未行动者将自动跳过；锁定挑战禁止撤出或投降。'
        : enemyEscapeMode === 'smoke_only'
          ? '超过 25 秒未行动者将自动跳过；训练家战仅可用战术烟雾弹脱战。'
          : '超过 25 秒未行动者将自动跳过；如卡顿可随时点右上角「安全撤出」。',
    );
    card.append(head, list, hint);
    panel.appendChild(card);
  };

  const renderRoot = () => {
    const grid = makeEl('div', 'cb29-grid cb29-root-grid');
    const mode = S.escapeMode();
    const escItems = S.getEscapeItems();
    const fleeSub = mode === 'locked'
      ? '锁定挑战 · 禁逃禁投降'
      : mode === 'smoke_only'
        ? (escItems.length ? '禁逃 · 可用烟雾弹' : '禁逃 · 需烟雾弹')
        : mode === 'no_flee'
          ? (escItems.length ? `禁逃 · 可用${escItems[0].name}` : '常规禁逃 · 需烟雾弹')
          : '尝试带队撤离';
    const items = [
      { cls: 'fight', label: '战斗', sub: '四招 / PP / 群攻', ico: BATTLE_UI_ICONS.fight, fn: () => { S.pushMenu({ layer: 'moves' }); renderMenu(); } },
      { cls: 'bag', label: '背包', sub: '球 / 药 / 战术', ico: BATTLE_UI_ICONS.bag, fn: () => { S.pushMenu({ layer: 'bag-cats' }); renderMenu(); } },
      { cls: 'team', label: '宝可梦', sub: `队伍 ${S.team.filter((m) => m.hp > 0).length}/${S.team.length}`, ico: BATTLE_UI_ICONS.team, fn: () => { S.pushMenu({ layer: 'team' }); renderMenu(); } },
      { cls: 'flee', label: '逃跑', sub: fleeSub, ico: BATTLE_UI_ICONS.flee, fn: onFlee },
    ];
    items.forEach((it) => {
      const btn = makeEl('button', `cb29-root-btn ${it.cls}`);
      btn.type = 'button';
      btn.disabled = isLocked();
      const ico = makeImg(it.ico, 'cb29-ico');
      if (ico) btn.appendChild(ico);
      btn.append(makeEl('span', '', it.label), makeEl('small', '', it.sub));
      btn.addEventListener('click', () => { if (!isLocked()) it.fn(); });
      grid.appendChild(btn);
      currentKeyActions.push(it.fn);
    });
    panel.appendChild(grid);
  };

  const renderMoves = () => {
    const act = S.active();
    const moves = ensureMoves(act);
    const anyPp = hasAnyPp(act);
    const aliveAllies = memberOrder
      .filter((pid) => pid !== me.pid)
      .map((pid) => memberMap.get(pid))
      .filter((m) => m && !m.left && m.mon.hp > 0)
      .map((m) => m.mon);
    const grid = makeEl('div', 'cb29-grid');

    const pickMove = (idx) => {
      const mv = idx === 'struggle' ? getStruggleMove() : moves[idx];
      if (!mv || (idx !== 'struggle' && mv.pp <= 0)) {
        setMsg('该招式 PP 已耗尽！');
        return;
      }
      if (showMoveDetail && idx !== 'struggle' && S.moveDetailIdx !== idx) {
        S.moveDetailIdx = idx;
        renderMenu();
        return;
      }
      const mode = resolveMoveTargetMode(mv, [enemy], aliveAllies);
      if (mode.needsSelect) {
        S.pushMenu({ layer: 'target', moveIdx: idx, mode });
        renderMenu();
      } else {
        onCommitMove(idx);
      }
    };

    if (!anyPp) {
      const btn = makeEl('button', 'cb29-btn is-struggle');
      btn.type = 'button';
      btn.disabled = isLocked();
      btn.append(
        makeEl('div', 'cb29-mname', '挣扎（全部 PP 已耗尽）'),
        makeEl('div', 'cb29-mbot', '威力 45 · 自身承受少量反伤'),
      );
      btn.addEventListener('click', () => pickMove('struggle'));
      grid.appendChild(btn);
      currentKeyActions.push(() => pickMove('struggle'));
    } else {
      for (let i = 0; i < 4; i += 1) {
        const mv = moves[i];
        if (!mv) {
          const empty = makeEl('button', 'cb29-btn is-empty', '—');
          empty.type = 'button';
          empty.disabled = true;
          grid.appendChild(empty);
          currentKeyActions.push(null);
          continue;
        }
        const eff = effBadge(getTypeEff(mv.type, enemy));
        const cat = CATEGORY_INFO[mv.category] || CATEGORY_INFO.physical;
        const btn = makeEl('button', `cb29-btn${showMoveDetail && S.moveDetailIdx === i ? ' is-selected' : ''}`);
        btn.type = 'button';
        btn.disabled = isLocked() || mv.pp <= 0;
        const top = makeEl('div', 'cb29-mtop');
        top.appendChild(makeEl('span', 'cb29-mname', mv.name));
        if (mv.isAoe && mv.friendlyFire && aliveAllies.length > 0) {
          top.appendChild(makeEl('span', 'cb29-badge warn', '误伤队友'));
        } else if (eff) {
          top.appendChild(makeEl('span', `cb29-badge ${eff.cls}`, eff.text));
        }
        const bot = makeEl('div', 'cb29-mbot');
        const meta = makeEl('span', 'cb29-mmeta');
        meta.append(makeTypeTag(mv.type), makeEl('span', '', `${cat.short}·${mv.power || '变化'}`));
        const ppCls = mv.pp <= 0 ? 'cb29-pp zero' : mv.pp / mv.maxPp <= 0.25 ? 'cb29-pp low' : 'cb29-pp';
        bot.append(meta, makeEl('span', ppCls, `PP ${mv.pp}/${mv.maxPp}`));
        btn.append(top, bot);
        btn.addEventListener('click', () => { if (!isLocked()) pickMove(i); });
        grid.appendChild(btn);
        currentKeyActions.push(() => pickMove(i));
      }
    }
    panel.appendChild(grid);

    if (showMoveDetail && anyPp) {
      const idx = S.moveDetailIdx != null && moves[S.moveDetailIdx] ? S.moveDetailIdx : 0;
      const mv = moves[idx];
      if (mv) {
        const cat = CATEGORY_INFO[mv.category] || CATEGORY_INFO.physical;
        const box = makeEl('div', 'cb29-detail-box');
        const top = makeEl('div', 'cb29-detail-top');
        top.append(
          makeEl('span', '', `${mv.name} · ${cat.label} · 命中 ${mv.accuracy}% · 优先 ${mv.priority >= 0 ? `+${mv.priority}` : mv.priority}`),
          makeEl('span', 'cb29-badge ok', getMoveTargetHint(mv)),
        );
        const go = makeEl('button', 'cb29-nav-btn primary compact', '出招');
        go.type = 'button';
        go.disabled = isLocked() || mv.pp <= 0;
        go.addEventListener('click', () => {
          if (isLocked() || mv.pp <= 0) return;
          showMoveDetail = false;
          pickMove(idx);
        });
        top.appendChild(go);
        box.append(top, makeEl('div', 'cb29-detail-desc', mv.desc || '无额外效果。'));
        panel.appendChild(box);
      }
    }

    const detailBtn = makeEl('button', `cb29-nav-btn${showMoveDetail ? ' is-on' : ''}`, showMoveDetail ? '关闭详情' : '招式详情');
    detailBtn.type = 'button';
    detailBtn.disabled = isLocked() || !anyPp;
    detailBtn.addEventListener('click', () => {
      showMoveDetail = !showMoveDetail;
      if (showMoveDetail && S.moveDetailIdx == null) S.moveDetailIdx = 0;
      renderMenu();
    });
    addBackBtn('返回', detailBtn);
  };

  const renderTarget = (top) => {
    const act = S.active();
    const mv = top.moveIdx === 'struggle' ? getStruggleMove() : ensureMoves(act)[top.moveIdx];
    const head = makeEl('div', `cb29-subhead${top.mode?.friendlyFire ? ' warn' : ''}`);
    head.appendChild(makeEl('strong', '', `范围确认：${mv.name}`));
    if (top.mode?.friendlyFire) head.appendChild(makeEl('span', 'cb29-badge warn', '可能误伤队友'));
    panel.appendChild(head);

    const scroll = makeEl('div', 'cb29-scroll');
    const card = makeEl('button', `cb29-rowbtn${top.mode?.friendlyFire ? ' aoe-warn' : ''}`);
    card.type = 'button';
    card.disabled = isLocked();
    const info = makeEl('div', 'cb29-row-info');
    info.append(
      makeEl('div', 'cb29-row-title', `目标：${enemy.name}（Lv.${enemy.level}）`),
      makeEl('div', 'cb29-row-sub', top.mode?.friendlyFire ? '注意：此范围招式会对同场队友造成 50% 波及伤害' : '覆盖敌方全体目标'),
    );
    card.append(info, makeEl('span', 'cb29-badge super', '确认释放'));
    card.addEventListener('click', () => onCommitMove(top.moveIdx));
    scroll.appendChild(card);
    currentKeyActions.push(() => onCommitMove(top.moveIdx));
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagCats = () => {
    const groups = getAvailableBagGroups(S.bag, { legacyBallFallback: S.legacyBallFallback });
    const captureBlocked = S.isCaptureBlocked();
    const grid = makeEl('div', 'cb29-cat-grid');
    groups.forEach((g) => {
      const total = g.items.reduce((s, it) => s + (Number.isFinite(it.qty) ? it.qty : 1), 0);
      const isCapBlocked = g.id === 'capture' && captureBlocked;
      const btn = makeEl('button', 'cb29-cat-btn');
      btn.type = 'button';
      btn.disabled = isLocked() || g.items.length === 0 || isCapBlocked;
      const ico = makeImg(BATTLE_UI_ICONS[g.id], 'cb29-ico sm');
      if (ico) btn.appendChild(ico);
      const cntTxt = isCapBlocked ? '禁捕' : (g.items.some((it) => it.virtual) ? '备用' : `${total} 件`);
      btn.append(makeEl('strong', '', g.label), makeEl('small', '', g.items.length || isCapBlocked ? cntTxt : '空'));
      const open = () => {
        if (isCapBlocked) { setMsg(S.captureBlockReason() || '当前战斗不可捕获！'); return; }
        if (g.items.length === 0) return;
        S.pushMenu({ layer: 'bag-items', groupId: g.id, groupLabel: g.label });
        renderMenu();
      };
      btn.addEventListener('click', () => { if (!isLocked()) open(); });
      grid.appendChild(btn);
      currentKeyActions.push(g.items.length && !isCapBlocked ? open : null);
    });
    panel.appendChild(grid);
    addBackBtn('返回');
  };

  const renderBagItems = (top) => {
    const groups = getAvailableBagGroups(S.bag, { legacyBallFallback: S.legacyBallFallback });
    const grp = groups.find((g) => g.id === top.groupId);
    const items = grp ? grp.items : [];
    const head = makeEl('div', 'cb29-subhead');
    head.append(makeEl('strong', '', `背包 · ${top.groupLabel}`), makeEl('span', '', S.bag ? '真实库存' : '演示模式'));
    panel.appendChild(head);

    const scroll = makeEl('div', 'cb29-scroll');
    if (items.length === 0) {
      scroll.appendChild(makeEl('div', 'cb29-empty', '该分组暂无可用道具'));
    } else {
      items.forEach((item) => {
        let blockReason = '';
        if (item.usableInBattle === false) {
          blockReason = '不可在战斗中使用';
        } else if (item.group === 'capture') {
          const capCheck = canUseItemOnTarget(item, enemy, {
            isEnemy: true, bag: S.bag, itemKey: item.key, teamWiped: S.isTeamWiped(),
          });
          if (!capCheck.ok) blockReason = capCheck.reason || '当前不可捕获';
        } else if (item.forceFlee) {
          const escCheck = canUseItemOnTarget(item, null, {
            bag: S.bag, itemKey: item.key, teamWiped: S.isTeamWiped(), enemy: [enemy],
          });
          if (!escCheck.ok) blockReason = escCheck.reason || '当前不可脱战';
        }
        const usable = !blockReason;
        const btn = makeEl('button', 'cb29-rowbtn');
        btn.type = 'button';
        btn.disabled = isLocked() || !usable;
        const left = makeEl('div', 'cb29-row-left');
        const ico = makeImg(battleItemIconUrl(item.iconKey), 'cb29-ico');
        if (ico) left.appendChild(ico);
        const info = makeEl('div', 'cb29-row-info');
        const subDesc = blockReason ? `${item.desc ? `${item.desc} · ` : ''}${blockReason}` : (item.desc || '');
        info.append(makeEl('div', 'cb29-row-title', item.name), makeEl('div', 'cb29-row-sub', subDesc));
        left.appendChild(info);
        btn.append(left, makeEl('div', 'cb29-row-right', item.virtual ? '备用' : `×${item.qty}`));
        const onPick = () => {
          if (!usable) { setMsg(blockReason || '该道具不可在战斗中使用'); return; }
          if (item.group === 'capture' || item.forceFlee || item.buff) {
            onPickItem(item, S.activeIdx, null);
          } else if (item.target === 'ally-move') {
            if (S.team.length === 1) S.pushMenu({ layer: 'bag-move', allyIdx: S.activeIdx, item });
            else S.pushMenu({ layer: 'bag-target', mode: 'ally-move', item });
            renderMenu();
          } else if (S.team.length === 1) {
            onPickItem(item, S.activeIdx, null);
          } else {
            S.pushMenu({ layer: 'bag-target', mode: 'ally', item });
            renderMenu();
          }
        };
        btn.addEventListener('click', () => { if (!isLocked()) onPick(); });
        scroll.appendChild(btn);
        currentKeyActions.push(usable ? onPick : null);
      });
    }
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagTarget = (top) => {
    const item = top.item;
    const head = makeEl('div', 'cb29-subhead');
    head.appendChild(makeEl('strong', '', `选择对象：${item.name}`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'cb29-scroll');

    S.team.forEach((m, idx) => {
      const check = canUseItemOnTarget(item, m, {
        isEnemy: false, isActive: idx === S.activeIdx, bag: S.bag, itemKey: item.key,
      });
      const btn = makeEl('button', `cb29-rowbtn${m.hp <= 0 ? ' is-faint' : idx === S.activeIdx ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.disabled = isLocked() || !check.ok;
      const left = makeEl('div', 'cb29-row-left');
      const ico = makeImg(monIconSrc(m), 'cb29-mon-ico');
      if (ico) left.appendChild(ico);
      const info = makeEl('div', 'cb29-row-info');
      const t = makeEl('div', 'cb29-row-title', `${m.name} Lv.${m.level}`);
      const sb = makeStatusBadge(m.status);
      if (sb) t.appendChild(sb);
      info.append(t, makeEl('div', 'cb29-row-sub', `HP ${m.hp}/${m.maxHp}${check.ok ? '' : ` · ${check.reason}`}`));
      left.appendChild(info);
      btn.append(left, makeEl('span', `cb29-badge ${check.ok ? 'ok' : 'weak'}`, check.ok ? '使用' : '不可'));
      const onPick = () => {
        if (top.mode === 'ally-move') {
          S.pushMenu({ layer: 'bag-move', allyIdx: idx, item });
          renderMenu();
        } else {
          onPickItem(item, idx, null);
        }
      };
      btn.addEventListener('click', () => { if (!isLocked() && check.ok) onPick(); });
      scroll.appendChild(btn);
      currentKeyActions.push(check.ok ? onPick : null);
    });
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagMove = (top) => {
    const mon = S.team[top.allyIdx];
    const moves = ensureMoves(mon);
    const head = makeEl('div', 'cb29-subhead');
    head.appendChild(makeEl('strong', '', `选择恢复招式：${mon.name}`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'cb29-scroll');
    moves.forEach((mv, idx) => {
      const ok = mv.pp < mv.maxPp;
      const btn = makeEl('button', 'cb29-rowbtn');
      btn.type = 'button';
      btn.disabled = isLocked() || !ok;
      const info = makeEl('div', 'cb29-row-info');
      info.append(makeEl('div', 'cb29-row-title', mv.name), makeEl('div', 'cb29-row-sub', `PP ${mv.pp}/${mv.maxPp}${ok ? '' : ' · 已满'}`));
      btn.append(info, makeTypeTag(mv.type));
      btn.addEventListener('click', () => { if (!isLocked() && ok) onPickItem(top.item, top.allyIdx, idx); });
      scroll.appendChild(btn);
      currentKeyActions.push(ok ? () => onPickItem(top.item, top.allyIdx, idx) : null);
    });
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderTeam = (forced = false) => {
    const head = makeEl('div', `cb29-subhead${forced ? ' warn' : ''}`);
    head.appendChild(makeEl('strong', '', forced ? '强制换人：请选择接替出战的宝可梦' : `选择宝可梦（${S.team.length}/6）`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'cb29-scroll');
    const grid = makeEl('div', 'cb29-team-grid');

    S.team.forEach((m, idx) => {
      const isActive = idx === S.activeIdx;
      const fainted = m.hp <= 0;
      const row = makeEl('button', `cb29-rowbtn${fainted ? ' is-faint' : isActive ? ' is-active' : ''}`);
      row.type = 'button';
      row.disabled = isLocked() || (forced && (isActive || fainted));
      const left = makeEl('div', 'cb29-row-left');
      const ico = makeImg(monIconSrc(m), 'cb29-mon-ico');
      if (ico) left.appendChild(ico);
      const info = makeEl('div', 'cb29-row-info');
      const title = makeEl('div', 'cb29-row-title', `${m.name} Lv.${m.level}`);
      if (isActive) title.appendChild(makeEl('span', 'cb29-badge ok', '出战'));
      else if (fainted) title.appendChild(makeEl('span', 'cb29-badge immune', '濒死'));
      const sb = makeStatusBadge(m.status);
      if (sb) title.appendChild(sb);
      const bar = makeEl('div', 'cb29-mini-hp');
      const bf = makeEl('i');
      bf.style.width = `${clamp((m.hp / m.maxHp) * 100, 0, 100)}%`;
      bf.style.background = hpColor(m.hp / m.maxHp);
      bar.appendChild(bf);
      info.append(title, bar);
      left.appendChild(info);
      row.append(left, makeEl('div', 'cb29-row-right', `${m.hp}/${m.maxHp}`));
      const onTap = () => {
        if (forced) onSwitchMon(idx, true);
        else { S.pushMenu({ layer: 'team-detail', memberIdx: idx }); renderMenu(); }
      };
      row.addEventListener('click', () => { if (!isLocked()) onTap(); });
      grid.appendChild(row);
      currentKeyActions.push(row.disabled ? null : onTap);
    });
    scroll.appendChild(grid);
    panel.appendChild(scroll);
    if (!forced) addBackBtn('返回');
  };

  const renderTeamDetail = (top) => {
    const idx = top.memberIdx;
    const m = S.team[idx];
    if (!m) { S.popMenu(); return renderMenu(); }
    const isActive = idx === S.activeIdx;
    const fainted = m.hp <= 0;
    const stats = getMonStats(m);
    const types = getMonTypes(m);
    const scroll = makeEl('div', 'cb29-scroll');
    const card = makeEl('div', 'cb29-detail-box');
    const head = makeEl('div', 'cb29-detail-top');
    const typeGrp = makeEl('span', 'cb29-mmeta');
    types.forEach((t) => typeGrp.appendChild(makeTypeTag(t)));
    const sb = makeStatusBadge(m.status);
    if (sb) typeGrp.appendChild(sb);
    head.append(makeEl('span', '', `${m.name} Lv.${m.level} · HP ${m.hp}/${m.maxHp}`), typeGrp);

    const statGrid = makeEl('div', 'cb29-detail-stats');
    [['物攻', stats.atk], ['物防', stats.def], ['速度', stats.spe], ['特攻', stats.spa], ['特防', stats.spd], ['体力', stats.hp]].forEach(([lbl, val]) => {
      const ch = makeEl('div', 'cb29-stat-chip');
      ch.append(makeEl('span', '', lbl), document.createTextNode(String(val)));
      statGrid.appendChild(ch);
    });

    const mGrid = makeEl('div', 'cb29-detail-moves');
    ensureMoves(m).forEach((mv) => {
      const d = makeEl('div', 'cb29-dmove');
      const mt = makeEl('div', 'cb29-mtop');
      mt.append(makeEl('span', '', mv.name), makeTypeTag(mv.type));
      d.append(mt, makeEl('span', '', `PP ${mv.pp}/${mv.maxPp} · 威${mv.power || '-'}`));
      mGrid.appendChild(d);
    });
    card.append(head, statGrid, mGrid);
    scroll.appendChild(card);
    panel.appendChild(scroll);

    const swBtn = makeEl('button', 'cb29-nav-btn danger', isActive ? '已在场上' : fainted ? '无法出战' : '换上出战');
    swBtn.type = 'button';
    swBtn.disabled = isLocked() || isActive || fainted;
    swBtn.addEventListener('click', () => {
      if (!isLocked() && !isActive && !fainted) onSwitchMon(idx, false);
    });
    addBackBtn('返回', swBtn);
  };

  function renderMenu() {
    panel.textContent = '';
    currentKeyActions = [];
    if (settled) {
      const card = makeEl('div', 'cb29-wait-card');
      card.appendChild(makeEl('div', 'cb29-wait-head', '共斗已结束，正在返回地图…'));
      panel.appendChild(card);
      return;
    }
    if (isWaitingForTurn() || S.isTeamWiped()) {
      renderWaiting();
      return;
    }
    const top = S.topMenu();
    if (top.layer === 'moves') renderMoves();
    else if (top.layer === 'target') renderTarget(top);
    else if (top.layer === 'bag-cats') renderBagCats();
    else if (top.layer === 'bag-items') renderBagItems(top);
    else if (top.layer === 'bag-target') renderBagTarget(top);
    else if (top.layer === 'bag-move') renderBagMove(top);
    else if (top.layer === 'team') renderTeam(false);
    else if (top.layer === 'team-detail') renderTeamDetail(top);
    else if (top.layer === 'force-switch') renderTeam(true);
    else renderRoot();
  }

  const onKey = (ev) => {
    if (ended || isLocked() || S.isTeamWiped()) return;
    const k = ev.key;
    if (k >= '1' && k <= '4') {
      const fn = currentKeyActions[Number(k) - 1];
      if (typeof fn === 'function') fn();
    } else if (k === 'Escape' || k === 'Backspace') {
      if (S.popMenu()) renderMenu();
    } else if ((k === 'i' || k === 'I') && S.topMenu().layer === 'moves') {
      showMoveDetail = !showMoveDetail;
      if (showMoveDetail && S.moveDetailIdx == null) S.moveDetailIdx = 0;
      renderMenu();
    } else if ((k === 'f' || k === 'F') && S.topMenu().layer === 'root') {
      onFlee();
    }
  };

  logToggle.addEventListener('click', () => {
    logExpanded = !logExpanded;
    renderMsg();
  });

  exitBtn.addEventListener('click', () => {
    if (ended) return;
    if (enemyEscapeMode === 'locked' || (enemyEscapeMode === 'smoke_only' && !S.isTeamWiped())) {
      setMsg(S.fleeBlockReason() || '当前挑战禁止安全撤出或投降！');
      return;
    }
    if (!exitConfirming) {
      exitConfirming = true;
      exitBtn.textContent = '确认撤出?';
      exitBtn.classList.add('confirming');
      clearTimeout(exitConfirmTimer);
      exitConfirmTimer = setTimeout(() => {
        if (ended) return;
        exitConfirming = false;
        exitBtn.textContent = '安全撤出';
        exitBtn.classList.remove('confirming');
      }, CONFIRM_EXIT_MS);
      return;
    }
    safeEmit('cb_leave', { bid, pid: me.pid, reason: 'manual_exit', t: Date.now() });
    const out = S.isTeamWiped() ? 'lose' : 'flee';
    finishNow(buildEndResult(out, { reason: 'manual_exit' }));
  });

  const handleHostTakeover = (reasonText) => {
    const next = pickNextHost();
    if (next === hostPid && !memberMap.get(hostPid)?.left) return false;
    hostPid = next;
    lastHostHeardAt = Date.now();
    syncHud();
    if (isHost()) {
      setMsg(reasonText || '原主机离场，已由你接管结算！');
      tryHostSettle(Date.now());
    } else {
      setMsg(`主机已移交至 ${memberMap.get(hostPid)?.name || '队友'}`);
    }
    return true;
  };

  const handlePlayers = (players) => {
    if (ended || settled || !Array.isArray(players)) return;
    const now = Date.now();
    const onlineSet = new Set();
    for (const p of players) {
      if (p && typeof p.pid === 'string') onlineSet.add(p.pid);
    }
    for (const pid of memberOrder) {
      if (pid === me.pid) continue;
      const m = memberMap.get(pid);
      if (!m || m.left) continue;
      if (onlineSet.has(pid)) {
        m.online = true;
        missingSinceByPid.delete(pid);
      } else {
        if (!missingSinceByPid.has(pid)) {
          missingSinceByPid.set(pid, now);
        }
      }
    }
  };

  const handleEvent = (ev) => {
    if (ended || !ev || typeof ev !== 'object') return;
    const data = ev.data && typeof ev.data === 'object' ? ev.data : null;
    if (!data || data.bid !== bid) return;
    const sender = typeof ev.pid === 'string' ? ev.pid : '';
    if (!sender || !memberMap.has(sender)) return;

    const now = Date.now();
    lastSeenByPid.set(sender, now);
    const senderMember = memberMap.get(sender);
    if (senderMember) senderMember.online = true;
    missingSinceByPid.delete(sender);
    if (sender === hostPid) lastHostHeardAt = now;

    if (ev.type === 'cb_hb') {
      if (sender !== me.pid) {
        sawAnyHeartbeat = true;
        sawHeartbeatByPid.add(sender);
      }
      return;
    }

    if (ev.type === 'cb_lock') {
      if (settled || currentTurn > 1 || appliedTurns.has(1)) return;
      if (sender !== hostPid && data.hostPid !== hostPid) return;
      if (Number.isFinite(Number(data.enemyMaxHp)) && Number(data.enemyMaxHp) > 0) {
        enemy.maxHp = Math.max(1, Math.round(Number(data.enemyMaxHp)));
      }
      if (Number.isFinite(Number(data.enemyHp))) {
        enemy.hp = clamp(Math.round(Number(data.enemyHp)), 0, enemy.maxHp);
      }
      if (data.enemyStatus) enemy.status = normalizeStatus(data.enemyStatus);
      if (Number.isFinite(Number(data.turnDeadlineMs)) && Number(data.turnDeadlineMs) > now + 2000) {
        turnDeadlineMs = Number(data.turnDeadlineMs);
      }
      if (Array.isArray(data.members)) {
        for (const raw of data.members) {
          if (!raw || !memberMap.has(raw.pid) || raw.pid === me.pid) continue;
          const m = memberMap.get(raw.pid);
          if (raw.mon) m.mon = sanitizeMonSnapshot(raw.mon, m.mon.name);
        }
      }
      syncHud();
      return;
    }

    if (ev.type === 'cb_act') {
      if (settled) return;
      const evTurn = Number(data.turn);
      if (!Number.isInteger(evTurn) || evTurn < currentTurn || evTurn > currentTurn + 1) return;
      if (appliedTurns.has(evTurn)) return;
      if (sender === me.pid) return; // 自己本地已入队
      const act = data.act && typeof data.act === 'object' ? data.act : { kind: 'skip' };
      const monSnap = data.mon && typeof data.mon === 'object' ? data.mon : null;
      getTurnActions(evTurn).set(sender, { act, mon: monSnap, t: Number(data.t) || now });
      if (monSnap && senderMember && evTurn === currentTurn && act.kind !== 'switch') {
        senderMember.mon = sanitizeMonSnapshot(monSnap, senderMember.mon.name);
        if (monSnap.ba !== undefined) senderMember.hasBench = Boolean(monSnap.ba);
      }
      syncAlliesBar();
      if (isWaitingForTurn()) renderMenu();
      if (isHost() && evTurn === currentTurn) {
        tryHostSettle(now);
      }
      return;
    }

    if (ev.type === 'cb_turn') {
      if (settled) return;
      const evTurn = Number(data.turn);
      if (!Number.isInteger(evTurn) || appliedTurns.has(evTurn) || evTurn < currentTurn) return;
      const senderIdx = memberOrder.indexOf(sender);
      const hostIdx = memberOrder.indexOf(hostPid);
      const hostGone = memberMap.get(hostPid)?.left || !memberMap.get(hostPid)?.online;
      const takeoverOk = data.hostPid === sender && (hostGone || senderIdx < hostIdx || now - lastHostHeardAt > HOST_SILENT_MS);
      if (sender !== hostPid && !takeoverOk) return;
      applyTurnPayload(data, null);
      return;
    }

    if (ev.type === 'cb_leave') {
      if (sender === me.pid) return;
      if (senderMember && !senderMember.left) {
        senderMember.left = true;
        senderMember.online = false;
        setMsg(`${senderMember.name} 已离开共斗`);
      }
      syncHud();
      if (sender === hostPid && !settled) {
        handleHostTakeover('原主机已离开，由你接管结算！');
      } else if (isHost() && !settled) {
        tryHostSettle(now);
      }
      return;
    }

    if (ev.type === 'cb_end') {
      if (settled) return;
      const hostGone = memberMap.get(hostPid)?.left || !memberMap.get(hostPid)?.online;
      if (sender !== hostPid && !hostGone) return;
      const outcome = VALID_OUTCOMES.has(data.outcome) ? data.outcome : 'flee';
      if (enemyEscapeMode === 'locked' && (outcome === 'flee' || outcome === 'caught')) return;
      if (enemyEscapeMode === 'smoke_only' && outcome === 'caught') return;
      if (Number.isFinite(Number(data.enemyHp))) {
        enemy.hp = clamp(Math.round(Number(data.enemyHp)), 0, enemy.maxHp);
      }
      if (outcome === 'caught') enemy.hp = Math.max(1, Math.round(enemy.hp));
      syncHud();
      scheduleEndBanner(buildEndResult(outcome, {
        catcherPid: data.catcherPid || null,
        reason: data.reason || outcome,
      }));
    }
  };

  const onTick = () => {
    if (ended || settled) return;
    const now = Date.now();
    updateTimerChip(now);

    // 稀疏心跳（6s 一次，避免挤占 rooms.mjs 事件留存窗口）
    if (now - lastHbSentAt >= HEARTBEAT_INTERVAL_MS) {
      lastHbSentAt = now;
      safeEmit('cb_hb', { bid, pid: me.pid, turn: currentTurn, hostPid, t: now });
    }

    // 离开房间宽限期后移出待行动列表
    let membershipChanged = false;
    for (const [pid, since] of missingSinceByPid.entries()) {
      if (now - since < MISSING_PLAYER_GRACE_MS) continue;
      const m = memberMap.get(pid);
      if (m && !m.left) {
        m.left = true;
        m.online = false;
        membershipChanged = true;
        setMsg(`${m.name} 连接断开，已移出本场待行动列表`);
      }
      missingSinceByPid.delete(pid);
    }
    if (membershipChanged) {
      syncHud();
      if (memberMap.get(hostPid)?.left) {
        handleHostTakeover('原主机掉线，已由你接管结算！');
      }
    }

    // 25s 回合超时本地兜底：自动跳过（若强制换人则自动派上首个存活后排）
    if (now >= turnDeadlineMs && submittedTurn !== currentTurn) {
      if (S.forcedSwitch && S.aliveBench().length > 0) {
        const auto = S.aliveBench()[0];
        onSwitchMon(auto.idx, true);
      } else {
        submitLocalAction({ kind: 'skip' }, { summary: '回合超时，已自动跳过…' });
      }
    }

    // 主机无响应 >18s 自动移交主机权
    if (!isHost()) {
      const aliveOnline = memberOrder.filter((pid) => {
        const m = memberMap.get(pid);
        return m && !m.left && m.online;
      });
      const myRank = Math.max(0, aliveOnline.indexOf(me.pid));
      const hostSilent = sawAnyHeartbeat
        ? now - lastHostHeardAt > HOST_SILENT_MS + myRank * HOST_ESCALATE_MS
        : now > turnDeadlineMs + NO_HB_SETTLE_GRACE_MS + myRank * HOST_ESCALATE_MS
          && now - Math.max(lastHostHeardAt, turnStartAt) > HOST_SILENT_MS;
      if (hostSilent) {
        hostPid = me.pid;
        lastHostHeardAt = now;
        syncHud();
        setMsg('原主机超时无响应，已由你接管结算！');
        tryHostSettle(now);
      }
    } else {
      tryHostSettle(now);
    }
  };

  // 初始化展示
  syncHud();
  updateTimerChip(startNow);
  if (S.isTeamWiped()) {
    S.resetMenu('spectate');
    setMsg('你的队伍已失去战斗能力，观战等待队友结算…');
  } else {
    setMsg(`共斗开始！${enemyPrefix(enemy)}${enemy.name}（Lv.${enemy.level}）出现了！`);
  }
  renderMenu();

  resize();
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(resize);
    ro.observe(stage);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', onOrient);
    window.addEventListener('keydown', onKey);
  }
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(renderCanvas);
  }
  tickTimer = setInterval(onTick, TICK_INTERVAL_MS);

  return {
    handleEvent,
    handlePlayers,
    cancel: externalCancel,
    isActive: () => !ended,
  };
}

export default { startCoopBattle };
