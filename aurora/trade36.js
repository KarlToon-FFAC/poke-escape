// PE-036 营地同房队友交易模块（白名单 state.stash、双向报价/赠送/索取、交割后重拉云档与 rev）

export const TRADE_WHITELIST = Object.freeze([
  'ball',
  'great',
  'potion',
  'herb',
  'berry',
  'gem',
  'relic',
]);

export const TRADE_WHITELIST_SET = new Set(TRADE_WHITELIST);
const MAX_ITEM_QTY = 999;

function isPlainObject(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

export function normalizeTradeBundle(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const itemId of TRADE_WHITELIST) {
    const val = Number(raw[itemId]);
    if (!Number.isFinite(val)) continue;
    const qty = Math.floor(val);
    if (qty > 0) {
      out[itemId] = Math.min(MAX_ITEM_QTY, qty);
    }
  }
  return out;
}

export function isEmptyTradeBundle(bundle) {
  if (!isPlainObject(bundle)) return true;
  for (const itemId of TRADE_WHITELIST) {
    if ((Number(bundle[itemId]) || 0) > 0) return false;
  }
  return true;
}

export function summarizeTradeBundle(bundle, items = {}, emptyText = '无') {
  const clean = normalizeTradeBundle(bundle);
  const parts = [];
  for (const itemId of TRADE_WHITELIST) {
    const qty = clean[itemId] || 0;
    if (qty <= 0) continue;
    const label = items?.[itemId]?.name || itemId;
    parts.push(`${label}×${qty}`);
  }
  return parts.length > 0 ? parts.join('、') : emptyText;
}

export function validateTradeDraft({ toPid, give, want, myStash, myPid, players }) {
  if (!toPid || typeof toPid !== 'string') {
    return { ok: false, error: '请选择同房队友' };
  }
  if (myPid && toPid === myPid) {
    return { ok: false, error: '不能与自己交易' };
  }
  if (!Array.isArray(players) || !players.some((p) => p && p.pid === toPid)) {
    return { ok: false, error: '该队友已不在房间中' };
  }

  const checkRawKeys = (raw, label) => {
    if (!isPlainObject(raw)) return null;
    for (const [k, v] of Object.entries(raw)) {
      const n = Number(v);
      if (!n) continue;
      if (!TRADE_WHITELIST_SET.has(k)) {
        return `${label}包含不支持交易的物资`;
      }
      if (!Number.isSafeInteger(n) || n < 0 || n > MAX_ITEM_QTY) {
        return `${label}数量必须是 0 到 ${MAX_ITEM_QTY} 的整数`;
      }
    }
    return null;
  };
  const badGive = checkRawKeys(give, '给出物资');
  if (badGive) return { ok: false, error: badGive };
  const badWant = checkRawKeys(want, '期望物资');
  if (badWant) return { ok: false, error: badWant };

  const cleanGive = normalizeTradeBundle(give);
  const cleanWant = normalizeTradeBundle(want);
  if (isEmptyTradeBundle(cleanGive) && isEmptyTradeBundle(cleanWant)) {
    return { ok: false, error: '请至少选择一项给出或期望物资' };
  }

  for (const [itemId, qty] of Object.entries(cleanGive)) {
    const owned = Math.max(0, Math.floor(Number(myStash?.[itemId]) || 0));
    if (qty > owned) {
      return { ok: false, error: `仓库库存不足（需要 ${qty}，当前 ${owned}）` };
    }
  }

  return { ok: true, give: cleanGive, want: cleanWant };
}

function getTeammateLabel(targetPid, players) {
  const list = Array.isArray(players) ? players : [];
  const p = list.find((it) => it && it.pid === targetPid);
  const baseName = (typeof p?.name === 'string' && p.name.trim()) ? p.name.trim() : '队友';
  const dupCount = list.filter((it) => it && (it.name || '').trim() === baseName).length;
  if (dupCount > 1 && typeof targetPid === 'string') {
    return `${baseName}(${targetPid.slice(-4)})`;
  }
  return baseName;
}

export function createTradeController(deps = {}) {
  const {
    online,
    requestRoomTrade,
    flushCloudSaveIfNeeded,
    pullCloudSaveAfterTrade,
    getStash = () => ({}),
    getItems = () => ({}),
    getCloudSnapshot = () => ({}),
    canTrade = () => true,
    onChange = () => {},
    onToast = () => {},
    onOpenConflict = () => {},
  } = deps;

  let currentCode = null;
  let activeTrade = null; // null | { id, from, to, give, want, status }
  let busy = false;
  let error = '';
  let lastNotice = '';
  let draftTo = '';
  let draftMode = 'barter'; // barter | gift | request
  let draftGive = {};
  let draftWant = {};
  let deferredPull = false;
  let statusCheckPending = false;

  const seenTradeEvents = new Set();
  const settledTradeIds = new Set();
  const notifiedPendingIds = new Set();

  function rememberKey(set, key, max = 60) {
    set.add(key);
    if (set.size > max) {
      const oldest = set.values().next().value;
      set.delete(oldest);
    }
  }

  function emit() {
    try {
      onChange(getState());
    } catch {
      // keep UI safe
    }
  }

  function toast(msg, ms = 2400) {
    try {
      onToast(msg, ms);
    } catch {
      // ignore
    }
  }

  function getTeammates() {
    const players = Array.isArray(online?.players) ? online.players : [];
    const myPid = online?.pid || null;
    return players.filter((p) => p && typeof p.pid === 'string' && p.pid !== myPid);
  }

  function ensureDraftTarget() {
    const mates = getTeammates();
    if (!mates.length) {
      draftTo = '';
      return;
    }
    if (!mates.some((m) => m.pid === draftTo)) {
      draftTo = mates[0].pid;
    }
  }

  function hasIncoming() {
    return Boolean(
      activeTrade
      && activeTrade.status === 'pending'
      && online?.pid
      && activeTrade.to === online.pid,
    );
  }

  function hasOutgoing() {
    return Boolean(
      activeTrade
      && activeTrade.status === 'pending'
      && online?.pid
      && activeTrade.from === online.pid,
    );
  }

  function getState() {
    ensureDraftTarget();
    return {
      activeTrade: activeTrade
        ? {
          id: activeTrade.id,
          from: activeTrade.from,
          to: activeTrade.to,
          give: { ...activeTrade.give },
          want: { ...activeTrade.want },
          status: activeTrade.status,
        }
        : null,
      busy,
      error,
      lastNotice,
      draftTo,
      draftMode,
      draftGive: { ...draftGive },
      draftWant: { ...draftWant },
      pendingIncoming: hasIncoming(),
      pendingOutgoing: hasOutgoing(),
      deferredPull,
      inCamp: Boolean(canTrade?.()),
    };
  }

  function clearRoomLocal() {
    activeTrade = null;
    busy = false;
    error = '';
    lastNotice = '';
    draftTo = '';
    draftGive = {};
    draftWant = {};
    deferredPull = false;
    statusCheckPending = false;
  }

  function normalizeServerTrade(raw) {
    if (!isPlainObject(raw) || typeof raw.id !== 'string') return null;
    const status = raw.status;
    if (status !== 'pending' && status !== 'done' && status !== 'cancelled') return null;
    return {
      id: raw.id,
      from: typeof raw.from === 'string' ? raw.from : '',
      to: typeof raw.to === 'string' ? raw.to : '',
      give: normalizeTradeBundle(raw.give),
      want: normalizeTradeBundle(raw.want),
      status,
    };
  }

  async function syncAfterSettled(tradeId, tradeObj = null) {
    if (!tradeId || settledTradeIds.has(tradeId)) {
      if (deferredPull && canTrade?.()) {
        // retry pending pull if previously deferred
      } else {
        return { ok: true, skipped: true };
      }
    }
    if (!canTrade?.()) {
      deferredPull = true;
      lastNotice = '交易已完成，返营后将自动同步最新仓库与云档';
      emit();
      return { ok: false, deferred: true };
    }
    rememberKey(settledTradeIds, tradeId);
    deferredPull = false;
    const pullRes = await pullCloudSaveAfterTrade?.();
    if (pullRes?.ok) {
      const items = getItems();
      if (tradeObj) {
        const amFrom = online?.pid && tradeObj.from === online.pid;
        const outStr = summarizeTradeBundle(amFrom ? tradeObj.give : tradeObj.want, items, '无');
        const inStr = summarizeTradeBundle(amFrom ? tradeObj.want : tradeObj.give, items, '无');
        lastNotice = `交易已交割（给出：${outStr}；获得：${inStr}），已同步云档 v${pullRes.rev}`;
      } else {
        lastNotice = `交易已交割，已同步最新仓库与云档 v${pullRes.rev}`;
      }
      error = '';
      toast(`交易完成，已同步仓库与云档 v${pullRes.rev}`, 2800);
      emit();
      return { ok: true, rev: pullRes.rev };
    }
    error = pullRes?.error || '交易已交割，但重拉云档失败，请点击「立即同步」';
    lastNotice = '交易已交割，待重拉云档';
    toast(error, 3200);
    emit();
    return { ok: false, error };
  }

  function applyCloudGateError() {
    const snap = getCloudSnapshot?.() || {};
    if (snap.offlineMode || !snap.signedIn) {
      return '当前离线或未设置昵称，请先连接云端';
    }
    if (snap.conflictLocked || snap.cloudStatus === 'conflict') {
      onOpenConflict?.();
      return '云存档存在版本冲突，请先处理冲突后再交易';
    }
    return '';
  }

  async function refreshStatus(tradeId = undefined) {
    if (!online?.code) return { ok: false, error: '当前不在房间内' };
    if (statusCheckPending) return { ok: false, skipped: true };
    statusCheckPending = true;
    try {
      const res = await requestRoomTrade({ action: 'status', tradeId });
      if (!res?.ok) {
        if (!tradeId) error = res?.error || '查询交易状态失败';
        emit();
        return { ok: false, error: res?.error || '查询交易状态失败' };
      }
      const tr = normalizeServerTrade(res.trade);
      if (tr && tr.status === 'pending') {
        activeTrade = tr;
        if (tr.to === online.pid && !notifiedPendingIds.has(tr.id)) {
          rememberKey(notifiedPendingIds, tr.id);
          const fromName = getTeammateLabel(tr.from, online.players);
          toast(canTrade?.() ? `收到来自「${fromName}」的交易邀约` : `收到「${fromName}」的交易邀约，返营后可查看`, 3000);
        }
      } else if (tr && tr.status === 'done') {
        activeTrade = null;
        await syncAfterSettled(tr.id, tr);
      } else if (tr && tr.status === 'cancelled') {
        if (activeTrade && activeTrade.id === tr.id) activeTrade = null;
      } else if (!tradeId) {
        activeTrade = null;
      }
      emit();
      return { ok: true, trade: activeTrade };
    } finally {
      statusCheckPending = false;
    }
  }

  async function propose() {
    if (busy) return { ok: false, error: '操作处理中，请稍候' };
    if (!canTrade?.()) {
      error = '仅限在营地内发起交易';
      emit();
      return { ok: false, error };
    }
    if (!online?.code) {
      error = '请先加入联机房间';
      emit();
      return { ok: false, error };
    }
    const cloudErr = applyCloudGateError();
    if (cloudErr) {
      error = cloudErr;
      emit();
      return { ok: false, error };
    }
    if (activeTrade && activeTrade.status === 'pending') {
      error = '已有待处理交易，请先取消或处理后再发起';
      emit();
      return { ok: false, error };
    }

    ensureDraftTarget();
    const rawGive = draftMode === 'request' ? {} : draftGive;
    const rawWant = draftMode === 'gift' ? {} : draftWant;
    const checked = validateTradeDraft({
      toPid: draftTo,
      give: rawGive,
      want: rawWant,
      myStash: getStash(),
      myPid: online.pid,
      players: online.players,
    });
    if (!checked.ok) {
      error = checked.error;
      emit();
      return { ok: false, error };
    }

    busy = true;
    error = '';
    emit();
    try {
      // Flush local camp save before proposing so server's pinned from_rev & stash match current UI.
      const flushed = await flushCloudSaveIfNeeded?.();
      if (flushed && !flushed.ok) {
        if (flushed.conflict) onOpenConflict?.();
        error = flushed.error || '同步云存档失败，暂无法发起交易';
        return { ok: false, error };
      }

      const res = await requestRoomTrade({
        action: 'propose',
        to: draftTo,
        give: checked.give,
        want: checked.want,
      });
      if (!res?.ok) {
        error = res?.error || '发起交易失败';
        if (res?.status === 409) {
          refreshStatus();
        }
        return { ok: false, error };
      }
      const tr = normalizeServerTrade(res.trade);
      if (tr) {
        activeTrade = tr;
        draftGive = {};
        draftWant = {};
        const peerName = getTeammateLabel(tr.to, online.players);
        lastNotice = `已向「${peerName}」发送${isEmptyTradeBundle(tr.want) ? '赠送邀约' : '交易报价'}，等待对方接收`;
        toast(`已向「${peerName}」发送交易邀约`, 2400);
      }
      return { ok: true, trade: activeTrade };
    } finally {
      busy = false;
      emit();
    }
  }

  async function accept(tradeId = activeTrade?.id) {
    if (busy) return { ok: false, error: '操作处理中，请稍候' };
    if (!canTrade?.()) {
      error = '仅限在营地内接受交易';
      emit();
      return { ok: false, error };
    }
    if (!online?.code) {
      error = '请先加入联机房间';
      emit();
      return { ok: false, error };
    }
    const cloudErr = applyCloudGateError();
    if (cloudErr) {
      error = cloudErr;
      emit();
      return { ok: false, error };
    }
    if (!tradeId) {
      error = '当前没有可接受的交易';
      emit();
      return { ok: false, error };
    }
    if (activeTrade && activeTrade.id === tradeId && activeTrade.to !== online.pid) {
      error = '仅接收方可接受该交易';
      emit();
      return { ok: false, error };
    }

    busy = true;
    error = '';
    emit();
    try {
      const res = await requestRoomTrade({ action: 'accept', tradeId });
      if (!res?.ok) {
        error = res?.error || '接受交易失败';
        if (res?.status === 409) {
          await refreshStatus();
          if (canTrade?.()) {
            await pullCloudSaveAfterTrade?.();
          }
        }
        return { ok: false, error };
      }
      const tr = normalizeServerTrade(res.trade);
      activeTrade = null;
      if (tr && tr.status === 'done') {
        const pull = await syncAfterSettled(tr.id, tr);
        return { ok: pull.ok !== false, trade: tr, rev: pull.rev, error: pull.error || '' };
      }
      return { ok: true, trade: tr };
    } finally {
      busy = false;
      emit();
    }
  }

  async function cancel(tradeId = activeTrade?.id) {
    if (busy) return { ok: false, error: '操作处理中，请稍候' };
    if (!canTrade?.()) {
      error = '仅限在营地内取消或拒绝交易';
      emit();
      return { ok: false, error };
    }
    if (!online?.code) {
      error = '请先加入联机房间';
      emit();
      return { ok: false, error };
    }
    if (!tradeId) {
      error = '当前没有可取消的交易';
      emit();
      return { ok: false, error };
    }

    const wasIncoming = Boolean(activeTrade && activeTrade.id === tradeId && activeTrade.to === online.pid);
    busy = true;
    error = '';
    emit();
    try {
      const res = await requestRoomTrade({ action: 'cancel', tradeId });
      if (!res?.ok) {
        error = res?.error || (wasIncoming ? '拒绝交易失败' : '取消交易失败');
        if (res?.status === 409) await refreshStatus();
        return { ok: false, error };
      }
      const tr = normalizeServerTrade(res.trade);
      if (tr && tr.status === 'done') {
        activeTrade = null;
        await syncAfterSettled(tr.id, tr);
        return { ok: true, trade: tr };
      }
      activeTrade = null;
      lastNotice = wasIncoming ? '已拒绝该笔交易邀约' : '已取消当前报价，可重新编辑发送';
      toast(wasIncoming ? '已拒绝交易' : '已取消报价', 2200);
      return { ok: true, trade: tr };
    } finally {
      busy = false;
      emit();
    }
  }

  function handleRoomUpdate({ events, code }) {
    if (!code) {
      if (currentCode !== null) {
        currentCode = null;
        clearRoomLocal();
        emit();
      }
      return;
    }
    if (code !== currentCode) {
      currentCode = code;
      clearRoomLocal();
      emit();
      refreshStatus();
    } else {
      ensureDraftTarget();
    }

    if (!Array.isArray(events) || events.length === 0) return;
    const myPid = online?.pid;
    let shouldRefresh = false;
    let settledEvent = null;
    let settledPrevTrade = null;
    for (const ev of events) {
      if (!ev || ev.type !== 'trade') continue;
      const d = ev.data;
      if (!isPlainObject(d) || typeof d.id !== 'string') continue;
      const key = `${code}:${ev.seq ?? ''}:${d.id}:${d.status ?? ''}`;
      if (seenTradeEvents.has(key)) continue;
      rememberKey(seenTradeEvents, key);
      if (myPid && d.from !== myPid && d.to !== myPid) continue;

      if (d.status === 'pending') {
        shouldRefresh = true;
      } else if (d.status === 'done') {
        if (activeTrade && activeTrade.id === d.id) {
          settledPrevTrade = activeTrade;
        }
        activeTrade = null;
        settledEvent = d;
      } else if (d.status === 'cancelled') {
        if (!activeTrade || activeTrade.id === d.id) {
          const wasMine = activeTrade && activeTrade.from === myPid;
          activeTrade = null;
          lastNotice = wasMine ? '对方已拒绝或交易已超时取消' : '交易已取消或已过期';
          toast(lastNotice, 2500);
          emit();
        }
      }
    }

    if (settledEvent) {
      syncAfterSettled(settledEvent.id, settledPrevTrade);
    } else if (shouldRefresh) {
      refreshStatus();
    }
  }

  async function onReturnToCamp() {
    if (deferredPull && online?.code && canTrade?.()) {
      deferredPull = false;
      await pullCloudSaveAfterTrade?.();
    }
    if (online?.code && canTrade?.()) {
      await refreshStatus();
    }
  }

  return {
    getState,
    getTeammates,
    hasIncoming,
    hasOutgoing,
    setDraftTo(pid) {
      draftTo = typeof pid === 'string' ? pid : '';
      error = '';
      emit();
    },
    setDraftMode(mode) {
      if (mode === 'barter' || mode === 'gift' || mode === 'request') {
        draftMode = mode;
        error = '';
        emit();
      }
    },
    setDraftQty(side, itemId, rawQty) {
      if (!TRADE_WHITELIST_SET.has(itemId)) return;
      const n = Math.floor(Number(rawQty) || 0);
      const maxOwned = side === 'give'
        ? Math.max(0, Math.floor(Number(getStash()?.[itemId]) || 0))
        : MAX_ITEM_QTY;
      const qty = Math.max(0, Math.min(MAX_ITEM_QTY, maxOwned, n));
      const target = side === 'give' ? draftGive : draftWant;
      if (qty <= 0) delete target[itemId];
      else target[itemId] = qty;
      error = '';
      emit();
    },
    resetDraft(keepTarget = true) {
      if (!keepTarget) draftTo = '';
      draftGive = {};
      draftWant = {};
      error = '';
      emit();
    },
    refreshStatus,
    propose,
    accept,
    cancel,
    handleRoomUpdate,
    onReturnToCamp,
    getTeammateLabel: (targetPid) => getTeammateLabel(targetPid, online?.players || []),
  };
}

export function renderTradeDrawer(container, {
  controller,
  online,
  items = {},
  itemIconHtml = () => '',
  getStash = () => ({}),
  escapeHtml = (s) => String(s ?? ''),
  onBackToRoom = () => {},
} = {}) {
  if (!container || !controller) return;
  const st = controller.getState();
  const mates = controller.getTeammates();
  const stash = getStash() || {};
  const active = st.activeTrade;
  const inRoom = Boolean(online?.code);
  const myPid = online?.pid || null;

  const renderBundleList = (bundle, emptyLabel) => {
    const clean = normalizeTradeBundle(bundle);
    const entries = Object.entries(clean);
    if (!entries.length) {
      return `<div class="tr36-bundle-empty">${escapeHtml(emptyLabel)}</div>`;
    }
    return entries.map(([k, q]) => {
      const name = items?.[k]?.name || k;
      return `<div class="tr36-bundle-item">${itemIconHtml(k, 16)}<span>${escapeHtml(name)}</span><strong>×${q}</strong></div>`;
    }).join('');
  };

  let html = `
    <div class="tr36-top-bar">
      <button type="button" class="r29-btn subtle tr36-sm-btn" id="tr36-btn-back">← 返回房间</button>
      <button type="button" class="r29-btn tr36-sm-btn" id="tr36-btn-refresh" ${!inRoom || st.busy ? 'disabled' : ''}>刷新状态</button>
    </div>
    <div class="tr36-note">仅限营地同房 · 仅仓库白名单物资（不含钥匙、球盒、未撤出物）</div>
  `;

  if (!st.inCamp) {
    html += `<div class="r29-err-box">当前不在营地，交易已锁定；请返回营地后再发起或交割。</div>`;
  } else if (!inRoom) {
    html += `<div class="r29-err-box">请先创建或加入联机房间，再与同房队友交易。</div>`;
  }

  if (st.error) {
    html += `<div class="r29-err-box">${escapeHtml(st.error)}</div>`;
  }
  if (st.lastNotice) {
    html += `<div class="tr36-notice">${escapeHtml(st.lastNotice)}</div>`;
  }

  if (active && active.status === 'pending') {
    const amTo = Boolean(myPid && active.to === myPid);
    const peerPid = amTo ? active.from : active.to;
    const peerName = controller.getTeammateLabel(peerPid);
    const myGive = amTo ? active.want : active.give;
    const myGet = amTo ? active.give : active.want;
    html += `
      <div class="r29-sec tr36-active-card ${amTo ? 'is-incoming' : ''}">
        <div class="r29-sec-head">
          <span class="r29-sec-title">${amTo ? '收到交易邀约' : '已发起报价 · 等待确认'}</span>
          <span class="r29-badge ${amTo ? 'warn' : 'ok'}">${amTo ? '待你决定' : '待对方确认'}</span>
        </div>
        <div class="tr36-peer-line">对方：<strong>${escapeHtml(peerName)}</strong></div>
        <div class="tr36-cols">
          <div class="tr36-col">
            <div class="tr36-col-hd">我给出（仓库）</div>
            ${renderBundleList(myGive, amTo ? '无（对方赠送）' : '无（向对方索取）')}
          </div>
          <div class="tr36-col is-gain">
            <div class="tr36-col-hd">我获得（仓库）</div>
            ${renderBundleList(myGet, amTo ? '无（向我索取）' : '无（赠送对方）')}
          </div>
        </div>
        <div class="r29-action-grid">
          ${amTo
            ? `<button type="button" class="r29-btn ok" id="tr36-btn-accept" ${!st.inCamp || st.busy ? 'disabled' : ''}>接受并交割</button>
               <button type="button" class="r29-btn danger" id="tr36-btn-cancel" ${!st.inCamp || st.busy ? 'disabled' : ''}>拒绝邀约</button>`
            : `<button type="button" class="r29-btn danger span-2" id="tr36-btn-cancel" ${!st.inCamp || st.busy ? 'disabled' : ''}>取消报价（改价需先取消）</button>`}
        </div>
      </div>
    `;
  } else if (inRoom) {
    html += `<div class="r29-sec" id="tr36-compose">
      <div class="r29-sec-head">
        <span class="r29-sec-title">发起新交易</span>
        <span class="r29-badge">房间 ${escapeHtml(online.code)}</span>
      </div>`;
    if (!mates.length) {
      html += `<div class="r29-meta-line">当前房间暂无其他队友，邀请队友加入房间后再发起交易。</div>`;
    } else {
      html += `<div class="tr36-mates-row">`;
      for (const m of mates) {
        const label = controller.getTeammateLabel(m.pid);
        const sel = m.pid === st.draftTo;
        html += `<button type="button" class="tr36-chip${sel ? ' is-selected' : ''}" data-tr-to="${escapeHtml(m.pid)}">${escapeHtml(label)}</button>`;
      }
      html += `</div>`;

      html += `<div class="tr36-mode-row">
        <button type="button" class="tr36-tab${st.draftMode === 'barter' ? ' is-selected' : ''}" data-tr-mode="barter">双向报价</button>
        <button type="button" class="tr36-tab${st.draftMode === 'gift' ? ' is-selected' : ''}" data-tr-mode="gift">赠送对方</button>
        <button type="button" class="tr36-tab${st.draftMode === 'request' ? ' is-selected' : ''}" data-tr-mode="request">向对方索取</button>
      </div>`;

      if (st.draftMode !== 'request') {
        html += `<div class="tr36-section-lbl">我给出（当前仓库库存）</div><div class="tr36-item-list">`;
        for (const k of TRADE_WHITELIST) {
          const owned = Math.max(0, Math.floor(Number(stash[k]) || 0));
          const qty = Math.min(owned, st.draftGive[k] || 0);
          const name = items?.[k]?.name || k;
          html += `
            <div class="tr36-item-row">
              <div class="tr36-item-info">${itemIconHtml(k, 18)}<div><strong>${escapeHtml(name)}</strong><small>库存 ${owned}</small></div></div>
              <div class="tr36-stepper">
                <button type="button" class="tr36-step" data-side="give" data-item="${k}" data-delta="-1" ${qty <= 0 || st.busy ? 'disabled' : ''}>−</button>
                <input type="number" class="tr36-qty" min="0" max="${Math.min(MAX_ITEM_QTY, owned)}" value="${qty}" data-side="give" data-item="${k}" ${owned <= 0 || st.busy ? 'disabled' : ''} />
                <button type="button" class="tr36-step" data-side="give" data-item="${k}" data-delta="1" ${qty >= owned || qty >= MAX_ITEM_QTY || st.busy ? 'disabled' : ''}>+</button>
              </div>
            </div>
          `;
        }
        html += `</div>`;
      }

      if (st.draftMode !== 'gift') {
        html += `<div class="tr36-section-lbl">我期望获得（对方仓库物资）</div><div class="tr36-item-list">`;
        for (const k of TRADE_WHITELIST) {
          const qty = st.draftWant[k] || 0;
          const name = items?.[k]?.name || k;
          html += `
            <div class="tr36-item-row">
              <div class="tr36-item-info">${itemIconHtml(k, 18)}<div><strong>${escapeHtml(name)}</strong><small>对方库存由服务端校验</small></div></div>
              <div class="tr36-stepper">
                <button type="button" class="tr36-step" data-side="want" data-item="${k}" data-delta="-1" ${qty <= 0 || st.busy ? 'disabled' : ''}>−</button>
                <input type="number" class="tr36-qty" min="0" max="${MAX_ITEM_QTY}" value="${qty}" data-side="want" data-item="${k}" ${st.busy ? 'disabled' : ''} />
                <button type="button" class="tr36-step" data-side="want" data-item="${k}" data-delta="1" ${qty >= MAX_ITEM_QTY || st.busy ? 'disabled' : ''}>+</button>
              </div>
            </div>
          `;
        }
        html += `</div>`;
      }

      const giveSum = summarizeTradeBundle(st.draftMode === 'request' ? {} : st.draftGive, items, '无');
      const wantSum = summarizeTradeBundle(st.draftMode === 'gift' ? {} : st.draftWant, items, '无');
      const peerLabel = controller.getTeammateLabel(st.draftTo);
      html += `
        <div class="tr36-preview">对象：<strong>${escapeHtml(peerLabel)}</strong> · 给出：${escapeHtml(giveSum)} · 获得：${escapeHtml(wantSum)}</div>
        <div class="r29-action-grid">
          <button type="button" class="r29-btn subtle" id="tr36-btn-clear" ${st.busy ? 'disabled' : ''}>清空</button>
          <button type="button" class="r29-btn primary" id="tr36-btn-propose" ${!st.inCamp || st.busy ? 'disabled' : ''}>${st.draftMode === 'gift' ? '确认赠送' : '发送报价'}</button>
        </div>
      `;
    }
    html += `</div>`;
  }

  container.innerHTML = html;

  container.querySelector('#tr36-btn-back')?.addEventListener('click', onBackToRoom);
  container.querySelector('#tr36-btn-refresh')?.addEventListener('click', () => controller.refreshStatus());
  container.querySelector('#tr36-btn-accept')?.addEventListener('click', () => controller.accept());
  container.querySelector('#tr36-btn-cancel')?.addEventListener('click', () => controller.cancel());
  container.querySelector('#tr36-btn-clear')?.addEventListener('click', () => controller.resetDraft(true));
  container.querySelector('#tr36-btn-propose')?.addEventListener('click', () => controller.propose());

  for (const btn of container.querySelectorAll('[data-tr-to]')) {
    btn.addEventListener('click', () => controller.setDraftTo(btn.dataset.trTo));
  }
  for (const btn of container.querySelectorAll('[data-tr-mode]')) {
    btn.addEventListener('click', () => controller.setDraftMode(btn.dataset.trMode));
  }
  for (const btn of container.querySelectorAll('.tr36-step')) {
    btn.addEventListener('click', () => {
      const side = btn.dataset.side;
      const itemId = btn.dataset.item;
      const delta = Number(btn.dataset.delta) || 0;
      const cur = (side === 'give' ? st.draftGive[itemId] : st.draftWant[itemId]) || 0;
      controller.setDraftQty(side, itemId, cur + delta);
    });
  }
  for (const inp of container.querySelectorAll('.tr36-qty')) {
    inp.addEventListener('change', () => {
      controller.setDraftQty(inp.dataset.side, inp.dataset.item, inp.value);
    });
  }
}
