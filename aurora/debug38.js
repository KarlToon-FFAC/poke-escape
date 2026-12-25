// PE-045 Single-player debug sandbox (R38Debug).
// Purely in-memory: NO storage persistence, NO network calls, NO permission bypass.
import './debug38.css';

const MASK_ID = 'd38-mask';
const BADGE_ID = 'd38-badge';

let stateRef = null;
let canEnterFn = null;
let onChangeFn = null;
let toastFn = null;

let activeFlag = false;
let invincibleFlag = false;
let oneHitFlag = false;
let isOpenFlag = false;
let backupSnapshot = null;

let maskEl = null;
let bodyEl = null;
let statusPillEl = null;
let badgeEl = null;
let badgeTxtEl = null;
let keyListenerBound = false;

function hasDom() {
  return typeof document !== 'undefined' && Boolean(document.body);
}

function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  if (Array.isArray(value)) {
    const out = [];
    seen.set(value, out);
    for (let i = 0; i < value.length; i++) {
      out[i] = deepClone(value[i], seen);
    }
    return out;
  }
  if (value instanceof Map) {
    const out = new Map();
    seen.set(value, out);
    for (const [k, v] of value.entries()) {
      out.set(deepClone(k, seen), deepClone(v, seen));
    }
    return out;
  }
  if (value instanceof Set) {
    const out = new Set();
    seen.set(value, out);
    for (const v of value.values()) {
      out.add(deepClone(v, seen));
    }
    return out;
  }
  const proto = Object.getPrototypeOf(value);
  const out = proto === null ? Object.create(null) : {};
  seen.set(value, out);
  for (const key of Object.keys(value)) {
    out[key] = deepClone(value[key], seen);
  }
  return out;
}

function replaceObjectInPlace(target, source) {
  for (const key of Object.keys(target)) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) {
      delete target[key];
    }
  }
  for (const key of Object.keys(source)) {
    target[key] = source[key];
  }
}

function notifyToast(message) {
  if (typeof toastFn !== 'function' || !message) return;
  try {
    toastFn(String(message));
  } catch {
    // ignore toast callback errors
  }
}

function checkCanToggle() {
  if (typeof canEnterFn !== 'function') return false;
  try {
    return Boolean(canEnterFn());
  } catch {
    return false;
  }
}

function formatBadgeText() {
  if (!activeFlag) return '';
  const flags = [];
  if (invincibleFlag) flags.push('无敌');
  if (oneHitFlag) flags.push('一击必杀');
  return `调试沙盒 · 不保存 / 不联网${flags.length ? ` · ${flags.join('/')}` : ''}`;
}

function emitChange() {
  syncBadge();
  if (isOpenFlag) renderPanel();
  if (typeof onChangeFn === 'function') {
    try {
      onChangeFn();
    } catch {
      // ignore listener errors
    }
  }
}

function ensureBadge() {
  if (!hasDom()) return null;
  if (badgeEl && badgeEl.isConnected) return badgeEl;
  const existing = document.getElementById(BADGE_ID);
  if (existing) {
    badgeEl = existing;
    badgeTxtEl = existing.querySelector('.d38-badge-txt');
    return badgeEl;
  }
  const el = document.createElement('div');
  el.id = BADGE_ID;
  el.hidden = true;
  el.setAttribute('data-debug-badge', '1');
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  const dot = document.createElement('span');
  dot.className = 'd38-badge-dot';
  const txt = document.createElement('span');
  txt.className = 'd38-badge-txt';
  el.append(dot, txt);
  document.body.appendChild(el);
  badgeEl = el;
  badgeTxtEl = txt;
  return badgeEl;
}

function syncBadge() {
  if (!hasDom()) return;
  if (!activeFlag) {
    if (badgeEl) badgeEl.hidden = true;
    return;
  }
  const el = ensureBadge();
  if (!el) return;
  el.hidden = false;
  if (badgeTxtEl) badgeTxtEl.textContent = formatBadgeText();
}

function makeEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function closeModal() {
  isOpenFlag = false;
  if (maskEl) maskEl.hidden = true;
  if (keyListenerBound && typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeyDown, true);
    keyListenerBound = false;
  }
}

function onKeyDown(ev) {
  if (!isOpenFlag) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    ev.stopPropagation();
    closeModal();
  }
}

function ensureModal() {
  if (!hasDom()) return null;
  if (maskEl && maskEl.isConnected) return maskEl;
  const mask = makeEl('div', 'd38-mask');
  mask.id = MASK_ID;
  mask.hidden = true;
  mask.setAttribute('data-debug-modal', '1');
  mask.setAttribute('role', 'dialog');
  mask.setAttribute('aria-modal', 'true');
  mask.setAttribute('aria-label', '调试菜单（单机沙盒）');

  const dialog = makeEl('div', 'd38-dialog');
  const head = makeEl('div', 'd38-head');
  const titleWrap = makeEl('div', 'd38-title-wrap');
  const title = makeEl('h2', 'd38-title', '调试菜单 · 沙盒');
  const pill = makeEl('span', 'd38-pill', '未开启');
  titleWrap.append(title, pill);

  const closeBtn = makeEl('button', 'd38-close', '关闭');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', () => closeModal());
  head.append(titleWrap, closeBtn);

  const body = makeEl('div', 'd38-body');
  const foot = makeEl('div', 'd38-foot');
  foot.append(
    makeEl('span', '', '仅单人家园可开关 · 刷新自动恢复正常'),
    makeEl('span', '', 'PE-045'),
  );

  dialog.append(head, body, foot);
  mask.appendChild(dialog);
  mask.addEventListener('click', (ev) => {
    if (ev.target === mask) closeModal();
  });

  document.body.appendChild(mask);
  maskEl = mask;
  bodyEl = body;
  statusPillEl = pill;
  return maskEl;
}

function makeRow({ title, sub, btnText, btnCls = '', disabled = false, wide = false, onClick }) {
  const row = makeEl('div', `d38-row${wide ? ' is-wide' : ''}`);
  const info = makeEl('div', 'd38-row-info');
  info.append(makeEl('div', 'd38-row-title', title), makeEl('div', 'd38-row-sub', sub));
  const btn = makeEl('button', `d38-btn${btnCls ? ` ${btnCls}` : ''}`, btnText);
  btn.type = 'button';
  btn.disabled = Boolean(disabled);
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    onClick?.();
  });
  row.append(info, btn);
  return row;
}

function renderPanel() {
  if (!bodyEl || !statusPillEl) return;
  bodyEl.innerHTML = '';

  const hasState = Boolean(stateRef && typeof stateRef === 'object');
  const allowed = hasState && checkCanToggle();
  const teamLen = Array.isArray(stateRef?.team) ? stateRef.team.length : 0;

  statusPillEl.textContent = activeFlag ? '沙盒运行中' : '未开启';
  statusPillEl.className = `d38-pill${activeFlag ? ' is-on' : ''}`;

  if (!hasState) {
    bodyEl.appendChild(makeEl('div', 'd38-notice is-warn', '调试模块尚未绑定存档状态（请等待 setupDebug 初始化）。'));
  } else if (!allowed) {
    bodyEl.appendChild(makeEl(
      'div',
      'd38-notice is-warn',
      '当前不在单人家园（可能处于联机、交易、远征或战斗中），所有调试开关已锁定。',
    ));
  } else if (activeFlag) {
    bodyEl.appendChild(makeEl(
      'div',
      'd38-notice is-active',
      '单机沙盒已激活：当前操作仅修改深拷贝工作副本，不写入正式本地/云端存档，不联网；退出沙盒或刷新页面即完整恢复原存档。',
    ));
  } else {
    bodyEl.appendChild(makeEl(
      'div',
      'd38-notice',
      '默认关闭。开启后将深拷贝当前进度作为单机沙盒工作副本；期间隔离正式存档、联机与交易，无任何持久化作弊开关。',
    ));
  }

  bodyEl.appendChild(makeRow({
    wide: true,
    title: activeFlag ? '退出调试沙盒并恢复原存档' : '进入单机调试沙盒',
    sub: activeFlag
      ? '将内存中的状态原对象完整还原为进入前的深拷贝快照，并关闭全部调试开关'
      : '基于当前进度创建独立深拷贝工作副本，不改动原存档与任何嵌套对象引用',
    btnText: activeFlag ? '退出恢复' : '开启沙盒',
    btnCls: activeFlag ? 'is-danger' : 'is-primary',
    disabled: !allowed,
    onClick: () => {
      if (activeFlag) debug38.exit();
      else debug38.enter();
    },
  }));

  bodyEl.appendChild(makeRow({
    title: '无敌（invincible）',
    sub: '单人战斗免疫一切伤害，含敌方攻击、异常扣血与反伤',
    btnText: activeFlag && invincibleFlag ? '已开启' : '已关闭',
    btnCls: activeFlag && invincibleFlag ? 'is-on' : '',
    disabled: !allowed || !activeFlag,
    onClick: () => debug38.setInvincible(!invincibleFlag),
  }));

  bodyEl.appendChild(makeRow({
    title: '一击必杀（oneHit）',
    sub: '单人战斗有效伤害命中即击败对手（未命中/属性无效除外）',
    btnText: activeFlag && oneHitFlag ? '已开启' : '已关闭',
    btnCls: activeFlag && oneHitFlag ? 'is-on' : '',
    disabled: !allowed || !activeFlag,
    onClick: () => debug38.setOneHit(!oneHitFlag),
  }));

  bodyEl.appendChild(makeRow({
    wide: true,
    title: '恢复全队状态',
    sub: teamLen > 0
      ? `将当前沙盒队伍 ${teamLen} 只宝可梦恢复满 HP、清除异常状态并补满全部 PP`
      : '当前队伍为空，暂无可恢复宝可梦',
    btnText: '恢复全队',
    btnCls: 'is-primary',
    disabled: !allowed || !activeFlag || teamLen <= 0,
    onClick: () => debug38.healTeam(),
  }));
}

function enterSandbox() {
  if (activeFlag) return { ok: true, already: true };
  if (!stateRef || typeof stateRef !== 'object') {
    notifyToast('调试沙盒未绑定游戏状态');
    return { ok: false, reason: 'no_state' };
  }
  if (!checkCanToggle()) {
    notifyToast('仅单人家园内可开启调试沙盒');
    return { ok: false, reason: 'blocked' };
  }
  const snapshot = deepClone(stateRef);
  const workingCopy = deepClone(snapshot);
  backupSnapshot = snapshot;
  replaceObjectInPlace(stateRef, workingCopy);
  activeFlag = true;
  invincibleFlag = false;
  oneHitFlag = false;
  notifyToast('已进入调试沙盒（仅工作副本，不保存 / 不联网）');
  emitChange();
  return { ok: true };
}

function exitSandbox() {
  if (!activeFlag) return { ok: true, already: true };
  if (!checkCanToggle()) {
    notifyToast('仅单人家园内可退出调试沙盒');
    return { ok: false, reason: 'blocked' };
  }
  if (stateRef && typeof stateRef === 'object' && backupSnapshot) {
    replaceObjectInPlace(stateRef, deepClone(backupSnapshot));
  }
  backupSnapshot = null;
  activeFlag = false;
  invincibleFlag = false;
  oneHitFlag = false;
  notifyToast('已退出调试沙盒，已完整恢复原存档');
  emitChange();
  return { ok: true };
}

function setInvincible(next) {
  if (!activeFlag) {
    notifyToast('请先开启调试沙盒');
    return false;
  }
  if (!checkCanToggle()) {
    notifyToast('仅单人家园内可切换调试开关');
    return false;
  }
  const val = Boolean(next);
  if (invincibleFlag === val) return val;
  invincibleFlag = val;
  notifyToast(val ? '调试无敌已开启（免疫伤害/异常/反伤）' : '调试无敌已关闭');
  emitChange();
  return val;
}

function setOneHit(next) {
  if (!activeFlag) {
    notifyToast('请先开启调试沙盒');
    return false;
  }
  if (!checkCanToggle()) {
    notifyToast('仅单人家园内可切换调试开关');
    return false;
  }
  const val = Boolean(next);
  if (oneHitFlag === val) return val;
  oneHitFlag = val;
  notifyToast(val ? '一击必杀已开启（有效命中必杀）' : '一击必杀已关闭');
  emitChange();
  return val;
}

function healTeam() {
  if (!activeFlag) {
    notifyToast('请先开启调试沙盒');
    return { ok: false, count: 0, reason: 'inactive' };
  }
  if (!checkCanToggle()) {
    notifyToast('仅单人家园内可恢复全队');
    return { ok: false, count: 0, reason: 'blocked' };
  }
  const team = stateRef?.team;
  if (!Array.isArray(team) || team.length === 0) {
    notifyToast('当前队伍为空，无可恢复宝可梦');
    return { ok: false, count: 0, reason: 'empty' };
  }
  let count = 0;
  for (const mon of team) {
    if (!mon || typeof mon !== 'object') continue;
    const maxHp = Math.max(1, Math.round(Number(mon.maxHp) || Number(mon.hp) || 1));
    mon.maxHp = maxHp;
    mon.hp = maxHp;
    mon.status = 'none';
    if (Object.prototype.hasOwnProperty.call(mon, 'fainted')) {
      mon.fainted = false;
    }
    if (Array.isArray(mon.moves)) {
      for (const mv of mon.moves) {
        if (!mv || typeof mv !== 'object') continue;
        const maxPp = Math.max(1, Math.round(Number(mv.maxPp ?? mv.pp) || 1));
        mv.maxPp = maxPp;
        mv.pp = maxPp;
      }
    }
    count += 1;
  }
  notifyToast(`已恢复全队 ${count} 只宝可梦（仅沙盒副本）`);
  emitChange();
  return { ok: true, count };
}

function openModal() {
  if (!checkCanToggle() && !activeFlag) {
    notifyToast('仅单人家园内可开启或切换调试功能');
  }
  if (!hasDom()) return false;
  const mask = ensureModal();
  if (!mask) return false;
  isOpenFlag = true;
  renderPanel();
  mask.hidden = false;
  if (!keyListenerBound && typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, true);
    keyListenerBound = true;
  }
  return true;
}

export const debug38 = Object.freeze({
  get active() {
    return activeFlag;
  },
  get invincible() {
    return activeFlag && invincibleFlag;
  },
  get oneHit() {
    return activeFlag && oneHitFlag;
  },
  get isOpen() {
    return isOpenFlag;
  },
  open: openModal,
  close: closeModal,
  enter: enterSandbox,
  exit: exitSandbox,
  setInvincible,
  setOneHit,
  healTeam,
  canToggle: checkCanToggle,
  badgeText: formatBadgeText,
});

export function setupDebug({ state, canEnter, onChange, toast } = {}) {
  const nextState = state && typeof state === 'object' ? state : null;
  let stateSwappedWhileActive = false;
  if (activeFlag && nextState !== stateRef) {
    // Do not overwrite a newly rebound state object with an old backup snapshot.
    backupSnapshot = null;
    activeFlag = false;
    invincibleFlag = false;
    oneHitFlag = false;
    stateSwappedWhileActive = true;
  }
  stateRef = nextState;
  canEnterFn = typeof canEnter === 'function' ? canEnter : null;
  onChangeFn = typeof onChange === 'function' ? onChange : null;
  toastFn = typeof toast === 'function' ? toast : null;
  syncBadge();
  if (isOpenFlag) renderPanel();
  if (stateSwappedWhileActive && typeof onChangeFn === 'function') {
    try {
      onChangeFn();
    } catch {
      // ignore listener errors
    }
  }
  return debug38;
}
