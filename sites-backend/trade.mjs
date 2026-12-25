const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
const TRADE_ID_RE = /^tr_[0-9a-f]{24}$/;
const PID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

const ALLOWED_TRADE_ITEMS = new Set([
  'ball',
  'great',
  'potion',
  'herb',
  'berry',
  'gem',
  'relic',
]);

const TRADE_TTL_MS = 5 * 60 * 1000;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ITEM_QTY = 999;
const MAX_SAVE_BYTES = 256 * 1024;
const MAX_EVENTS_RETAIN = 300;
const MAX_PROPOSE_ATTEMPTS = 4;

const encoder = new TextEncoder();

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: JSON_HEADERS,
  });
}

function errorResponse(message, status) {
  return jsonResponse({ error: message }, status);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function utf8Bytes(str) {
  return encoder.encode(str).byteLength;
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : null;
}

function normalizeTradeId(raw) {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  if (typeof raw !== 'string') return { error: '交易编号格式无效' };
  const trimmed = raw.trim();
  if (!TRADE_ID_RE.test(trimmed)) return { error: '交易编号格式无效' };
  return { value: trimmed };
}

function normalizePid(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return PID_RE.test(trimmed) ? trimmed : null;
}

function generateTradeId() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `tr_${hex}`;
}

function normalizeBundle(raw, label) {
  if (raw === undefined || raw === null) return { value: {} };
  if (!isPlainObject(raw)) {
    return { error: `${label}必须是对象` };
  }
  const out = {};
  const entries = Object.entries(raw);
  for (let i = 0; i < entries.length; i += 1) {
    const [itemId, qty] = entries[i];
    if (!ALLOWED_TRADE_ITEMS.has(itemId)) {
      return { error: `${label}包含不允许交易的物资` };
    }
    if (typeof qty !== 'number' || !Number.isSafeInteger(qty) || qty < 0 || qty > MAX_ITEM_QTY) {
      return { error: `${label}数量必须是 0 到 ${MAX_ITEM_QTY} 的整数` };
    }
    if (qty > 0) {
      out[itemId] = qty;
    }
  }
  const sorted = {};
  const keys = Object.keys(out).sort();
  for (let i = 0; i < keys.length; i += 1) {
    sorted[keys[i]] = out[keys[i]];
  }
  return { value: sorted };
}

function isEmptyBundle(bundle) {
  return Object.keys(bundle).length === 0;
}

function safeJsonParseObject(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return null;
  try {
    const parsed = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function formatTrade(row, statusOverride = null) {
  if (!row) return null;
  const give = safeJsonParseObject(row.give_json) || {};
  const want = safeJsonParseObject(row.want_json) || {};
  return {
    id: row.id,
    from: row.from_pid,
    to: row.to_pid,
    give,
    want,
    status: statusOverride || row.status,
  };
}

function stmt(db, sql, ...params) {
  const prepared = db.prepare(sql);
  return params.length > 0 ? prepared.bind(...params) : prepared;
}

async function runBatch(db, statements) {
  if (typeof db.batch === 'function') {
    return db.batch(statements);
  }
  const results = [];
  for (const s of statements) {
    if (typeof s.all === 'function') {
      results.push(await s.all());
    } else {
      results.push(await s.run());
    }
  }
  return results;
}

function isConstraintError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('CHECK') ||
    msg.includes('UNIQUE') ||
    msg.includes('PRIMARY KEY') ||
    msg.includes('constraint failed')
  );
}

function parsePlayerSave(row, whoLabel) {
  if (!row || typeof row.save_json !== 'string' || row.save_json.length === 0) {
    return { error: `${whoLabel}云存档尚未同步，无法交易`, status: 409 };
  }
  const save = safeJsonParseObject(row.save_json);
  if (!save) {
    return { error: `${whoLabel}云存档数据异常，无法交易`, status: 409 };
  }
  if (save.stash !== undefined && !isPlainObject(save.stash)) {
    return { error: `${whoLabel}仓库数据异常，无法交易`, status: 409 };
  }
  const rev = Number(row.rev);
  if (!Number.isSafeInteger(rev) || rev < 0 || rev >= Number.MAX_SAFE_INTEGER) {
    return { error: `${whoLabel}存档版本号异常，无法交易`, status: 409 };
  }
  return { save, rev, rawJson: row.save_json };
}

function readStashQty(save, itemId) {
  const stash = save.stash;
  if (!stash || stash[itemId] === undefined) return { qty: 0 };
  const val = stash[itemId];
  if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < 0) {
    return { error: '仓库数据异常，无法交易' };
  }
  return { qty: val };
}

function validateAndBuildNextSave(save, outgoing, incoming, whoLabel) {
  const nextStash = isPlainObject(save.stash) ? { ...save.stash } : {};

  // Validate all outgoing items exist with sufficient safe-integer stock.
  for (const [itemId, qty] of Object.entries(outgoing)) {
    const cur = readStashQty(save, itemId);
    if (cur.error) return { error: `${whoLabel}${cur.error}`, status: 409 };
    if (cur.qty < qty) {
      return { error: `${whoLabel}仓库物资不足，无法完成交易`, status: 409 };
    }
    nextStash[itemId] = cur.qty - qty;
  }

  // Apply incoming items with safe-integer overflow protection.
  for (const [itemId, qty] of Object.entries(incoming)) {
    const baseVal = nextStash[itemId] === undefined ? 0 : nextStash[itemId];
    if (typeof baseVal !== 'number' || !Number.isSafeInteger(baseVal) || baseVal < 0) {
      return { error: `${whoLabel}仓库数据异常，无法交易`, status: 409 };
    }
    if (baseVal > Number.MAX_SAFE_INTEGER - qty) {
      return { error: `${whoLabel}仓库物资数量超出上限`, status: 409 };
    }
    nextStash[itemId] = baseVal + qty;
  }

  const nextSave = { ...save, stash: nextStash };
  let nextJson;
  try {
    nextJson = JSON.stringify(nextSave);
  } catch {
    return { error: `${whoLabel}存档序列化失败`, status: 500 };
  }
  if (utf8Bytes(nextJson) > MAX_SAVE_BYTES) {
    return { error: `${whoLabel}交易后存档超过大小上限`, status: 413 };
  }
  return { nextJson };
}

function validateStashHasOutgoing(save, outgoing, whoLabel) {
  for (const [itemId, qty] of Object.entries(outgoing)) {
    const cur = readStashQty(save, itemId);
    if (cur.error) return { error: `${whoLabel}${cur.error}`, status: 409 };
    if (cur.qty < qty) {
      return { error: `${whoLabel}仓库物资不足，无法发起交易`, status: 409 };
    }
  }
  return { ok: true };
}

async function checkRoomAndMember(db, code, pid, now) {
  const room = await stmt(db, 'SELECT code, expires_at FROM rooms WHERE code = ?1', code).first();
  if (!room || Number(room.expires_at) <= now) {
    return { error: errorResponse('房间不存在或已过期', 404) };
  }
  const member = await stmt(
    db,
    'SELECT pid FROM room_players WHERE code = ?1 AND pid = ?2',
    code,
    pid
  ).first();
  if (!member) {
    return { error: errorResponse('你不在该房间中', 403) };
  }
  return { ok: true };
}

async function expirePendingInRoom(db, code, now) {
  await stmt(
    db,
    "UPDATE room_trades SET status = 'cancelled', cancel_reason = 'expired', updated_at = ?2 WHERE code = ?1 AND status = 'pending' AND expires_at <= ?2",
    code,
    now
  ).run();
}

async function cancelPendingTrade(db, tradeId, reason, now) {
  await stmt(
    db,
    "UPDATE room_trades SET status = 'cancelled', cancel_reason = ?2, updated_at = ?3 WHERE id = ?1 AND status = 'pending'",
    tradeId,
    reason,
    now
  ).run();
}

async function emitTradeEventBestEffort(db, code, actorPid, tradePayload, now) {
  const expiresAt = now + ROOM_TTL_MS;
  const dataJson = JSON.stringify(tradePayload);
  try {
    await runBatch(db, [
      stmt(
        db,
        'UPDATE rooms SET seq = seq + 1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2',
        code,
        now,
        expiresAt
      ),
      stmt(
        db,
        "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'trade', ?3, ?4 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?4",
        code,
        actorPid,
        dataJson,
        now
      ),
      stmt(
        db,
        'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
        code,
        MAX_EVENTS_RETAIN
      ),
    ]);
  } catch {
    // Notification event must not mask completed trade outcome.
  }
}

async function handlePropose(db, player, code, body, now) {
  const toPid = normalizePid(body.to);
  if (!toPid) {
    return errorResponse('请选择有效的交易对象', 400);
  }
  if (toPid === player.pid) {
    return errorResponse('不能与自己交易', 400);
  }

  const giveParsed = normalizeBundle(body.give, '给出物资');
  if (giveParsed.error) return errorResponse(giveParsed.error, 400);
  const wantParsed = normalizeBundle(body.want, '期望物资');
  if (wantParsed.error) return errorResponse(wantParsed.error, 400);

  const give = giveParsed.value;
  const want = wantParsed.value;
  if (isEmptyBundle(give) && isEmptyBundle(want)) {
    return errorResponse('交易双方物资不能都为空', 400);
  }

  const roomCheck = await checkRoomAndMember(db, code, player.pid, now);
  if (roomCheck.error) return roomCheck.error;

  const targetMember = await stmt(
    db,
    'SELECT pid FROM room_players WHERE code = ?1 AND pid = ?2',
    code,
    toPid
  ).first();
  if (!targetMember) {
    return errorResponse('对方不在当前房间中', 403);
  }

  await expirePendingInRoom(db, code, now);

  const [fromRow, toRow] = await Promise.all([
    stmt(db, 'SELECT pid, save_json, rev FROM players WHERE pid = ?1', player.pid).first(),
    stmt(db, 'SELECT pid, save_json, rev FROM players WHERE pid = ?1', toPid).first(),
  ]);

  const fromSave = parsePlayerSave(fromRow, '你的');
  if (fromSave.error) return errorResponse(fromSave.error, fromSave.status);
  const toSave = parsePlayerSave(toRow, '对方');
  if (toSave.error) return errorResponse(toSave.error, toSave.status);

  const fromStockCheck = validateStashHasOutgoing(fromSave.save, give, '你的');
  if (fromStockCheck.error) return errorResponse(fromStockCheck.error, fromStockCheck.status);
  const toStockCheck = validateStashHasOutgoing(toSave.save, want, '对方');
  if (toStockCheck.error) return errorResponse(toStockCheck.error, toStockCheck.status);

  // Verify the prospective post-trade saves fit within the size cap up front.
  const fromPreview = validateAndBuildNextSave(fromSave.save, give, want, '你的');
  if (fromPreview.error) return errorResponse(fromPreview.error, fromPreview.status);
  const toPreview = validateAndBuildNextSave(toSave.save, want, give, '对方');
  if (toPreview.error) return errorResponse(toPreview.error, toPreview.status);

  const giveJson = JSON.stringify(give);
  const wantJson = JSON.stringify(want);
  const expiresAt = now + TRADE_TTL_MS;
  const roomExpiresAt = now + ROOM_TTL_MS;

  for (let attempt = 0; attempt < MAX_PROPOSE_ATTEMPTS; attempt += 1) {
    const tradeId = generateTradeId();
    const eventJson = JSON.stringify({
      id: tradeId,
      from: player.pid,
      to: toPid,
      status: 'pending',
    });

    try {
      const results = await runBatch(db, [
        // 0: Clear any expired pending trades in this room so partial unique indexes stay fresh.
        stmt(
          db,
          "UPDATE room_trades SET status = 'cancelled', cancel_reason = 'expired', updated_at = ?2 WHERE code = ?1 AND status = 'pending' AND expires_at <= ?2",
          code,
          now
        ),
        // 1: Atomically create pending trade only if room/members/revs match and neither participant has an active pending trade.
        stmt(
          db,
          "INSERT INTO room_trades (id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, cancel_reason, created_at, updated_at, expires_at, settled_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'pending', NULL, ?9, ?9, ?10, NULL WHERE ?3 <> ?4 AND EXISTS (SELECT 1 FROM rooms WHERE code = ?2 AND expires_at > ?9) AND EXISTS (SELECT 1 FROM room_players WHERE code = ?2 AND pid = ?3) AND EXISTS (SELECT 1 FROM room_players WHERE code = ?2 AND pid = ?4) AND EXISTS (SELECT 1 FROM players WHERE pid = ?3 AND rev = ?7) AND EXISTS (SELECT 1 FROM players WHERE pid = ?4 AND rev = ?8) AND NOT EXISTS (SELECT 1 FROM room_trades WHERE code = ?2 AND status = 'pending' AND (from_pid = ?3 OR to_pid = ?3 OR from_pid = ?4 OR to_pid = ?4))",
          tradeId,
          code,
          player.pid,
          toPid,
          giveJson,
          wantJson,
          fromSave.rev,
          toSave.rev,
          now,
          expiresAt
        ),
        // 2: Emit ordered trade notification only when insert succeeded.
        stmt(
          db,
          "UPDATE rooms SET seq = seq + 1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2 AND EXISTS (SELECT 1 FROM room_trades WHERE id = ?4 AND status = 'pending')",
          code,
          now,
          roomExpiresAt,
          tradeId
        ),
        stmt(
          db,
          "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'trade', ?3, ?4 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?4 AND EXISTS (SELECT 1 FROM room_trades WHERE id = ?5 AND status = 'pending')",
          code,
          player.pid,
          eventJson,
          now,
          tradeId
        ),
        stmt(
          db,
          'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
          code,
          MAX_EVENTS_RETAIN
        ),
      ]);

      if ((results[1]?.meta?.changes ?? 0) === 1) {
        return jsonResponse({
          trade: {
            id: tradeId,
            from: player.pid,
            to: toPid,
            give,
            want,
            status: 'pending',
          },
        });
      }

      // Classify why atomic insert matched 0 rows.
      const recheckRoom = await checkRoomAndMember(db, code, player.pid, now);
      if (recheckRoom.error) return recheckRoom.error;
      const recheckTarget = await stmt(
        db,
        'SELECT pid FROM room_players WHERE code = ?1 AND pid = ?2',
        code,
        toPid
      ).first();
      if (!recheckTarget) {
        return errorResponse('对方不在当前房间中', 403);
      }
      const conflict = await stmt(
        db,
        "SELECT id FROM room_trades WHERE code = ?1 AND status = 'pending' AND expires_at > ?2 AND (from_pid = ?3 OR to_pid = ?3 OR from_pid = ?4 OR to_pid = ?4) LIMIT 1",
        code,
        now,
        player.pid,
        toPid
      ).first();
      if (conflict) {
        return errorResponse('已有待处理交易，请先取消后再修改报价', 409);
      }
      return errorResponse('存档版本已变化，请刷新后重新发起交易', 409);
    } catch (err) {
      if (isConstraintError(err)) {
        const existingConflict = await stmt(
          db,
          "SELECT id FROM room_trades WHERE code = ?1 AND status = 'pending' AND expires_at > ?2 AND (from_pid = ?3 OR to_pid = ?3 OR from_pid = ?4 OR to_pid = ?4) LIMIT 1",
          code,
          now,
          player.pid,
          toPid
        ).first();
        if (existingConflict) {
          return errorResponse('已有待处理交易，请先取消后再修改报价', 409);
        }
        continue;
      }
      throw err;
    }
  }

  return errorResponse('创建交易失败，请重试', 503);
}

async function handleStatus(db, player, code, body, now) {
  const roomCheck = await checkRoomAndMember(db, code, player.pid, now);
  if (roomCheck.error) return roomCheck.error;

  const idParsed = normalizeTradeId(body.tradeId);
  if (idParsed.error) return errorResponse(idParsed.error, 400);

  await expirePendingInRoom(db, code, now);

  if (idParsed.value) {
    const row = await stmt(
      db,
      'SELECT id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, expires_at FROM room_trades WHERE id = ?1 AND code = ?2',
      idParsed.value,
      code
    ).first();
    if (!row) {
      return errorResponse('交易不存在', 404);
    }
    if (row.from_pid !== player.pid && row.to_pid !== player.pid) {
      return errorResponse('你不是该笔交易的参与方', 403);
    }
    const status = row.status === 'pending' && Number(row.expires_at) <= now ? 'cancelled' : row.status;
    return jsonResponse({ trade: formatTrade(row, status) });
  }

  const pendingRow = await stmt(
    db,
    "SELECT id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, expires_at FROM room_trades WHERE code = ?1 AND status = 'pending' AND expires_at > ?2 AND (from_pid = ?3 OR to_pid = ?3) ORDER BY created_at DESC LIMIT 1",
    code,
    now,
    player.pid
  ).first();

  return jsonResponse({ trade: pendingRow ? formatTrade(pendingRow) : null });
}

async function classifyAcceptFailure(db, tradeId, code, playerPid, now) {
  const latest = await stmt(
    db,
    'SELECT id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, expires_at FROM room_trades WHERE id = ?1 AND code = ?2',
    tradeId,
    code
  ).first();
  if (!latest) return errorResponse('交易不存在', 404);
  if (latest.to_pid !== playerPid) {
    return errorResponse(
      latest.from_pid === playerPid ? '仅交易接收方可接受' : '你不是该笔交易的参与方',
      403
    );
  }
  if (latest.status === 'done') {
    return jsonResponse({ trade: formatTrade(latest, 'done') });
  }
  if (latest.status === 'cancelled') {
    return errorResponse('交易已取消或已过期，无法接受', 409);
  }
  if (Number(latest.expires_at) <= now) {
    await cancelPendingTrade(db, tradeId, 'expired', now);
    return errorResponse('交易已过期，请重新发起', 409);
  }
  const room = await stmt(db, 'SELECT code, expires_at FROM rooms WHERE code = ?1', code).first();
  if (!room || Number(room.expires_at) <= now) {
    return errorResponse('房间不存在或已过期', 404);
  }
  const members = await stmt(
    db,
    'SELECT pid FROM room_players WHERE code = ?1 AND pid IN (?2, ?3)',
    code,
    latest.from_pid,
    latest.to_pid
  ).all();
  const memberSet = new Set((members?.results || []).map((r) => r.pid));
  if (!memberSet.has(latest.to_pid)) {
    return errorResponse('你不在该房间中', 403);
  }
  if (!memberSet.has(latest.from_pid)) {
    await cancelPendingTrade(db, tradeId, 'left_room', now);
    return errorResponse('发起人已离开房间，交易已取消', 409);
  }
  await cancelPendingTrade(db, tradeId, 'stale_rev', now);
  return errorResponse('存档版本已变化，交易已取消，请重新发起', 409);
}

async function handleAccept(db, player, code, body, now) {
  const idParsed = normalizeTradeId(body.tradeId);
  if (idParsed.error || !idParsed.value) {
    return errorResponse('交易编号格式无效', 400);
  }
  const tradeId = idParsed.value;

  const row = await stmt(
    db,
    'SELECT id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, expires_at FROM room_trades WHERE id = ?1 AND code = ?2',
    tradeId,
    code
  ).first();
  if (!row) {
    return errorResponse('交易不存在', 404);
  }
  if (row.from_pid !== player.pid && row.to_pid !== player.pid) {
    return errorResponse('你不是该笔交易的参与方', 403);
  }
  if (row.to_pid !== player.pid) {
    return errorResponse('仅交易接收方可接受', 403);
  }

  // Idempotent replay: an already-settled trade returns done without touching balances/revs again.
  if (row.status === 'done') {
    return jsonResponse({ trade: formatTrade(row, 'done') });
  }
  if (row.status === 'cancelled') {
    return errorResponse('交易已取消，无法接受', 409);
  }

  if (Number(row.expires_at) <= now) {
    await cancelPendingTrade(db, tradeId, 'expired', now);
    await emitTradeEventBestEffort(
      db,
      code,
      player.pid,
      { id: tradeId, from: row.from_pid, to: row.to_pid, status: 'cancelled' },
      now
    );
    return errorResponse('交易已过期，请重新发起', 409);
  }

  const roomCheck = await checkRoomAndMember(db, code, player.pid, now);
  if (roomCheck.error) return roomCheck.error;

  const initiatorMember = await stmt(
    db,
    'SELECT pid FROM room_players WHERE code = ?1 AND pid = ?2',
    code,
    row.from_pid
  ).first();
  if (!initiatorMember) {
    await cancelPendingTrade(db, tradeId, 'left_room', now);
    await emitTradeEventBestEffort(
      db,
      code,
      player.pid,
      { id: tradeId, from: row.from_pid, to: row.to_pid, status: 'cancelled' },
      now
    );
    return errorResponse('发起人已离开房间，交易已取消', 409);
  }

  const giveParsed = normalizeBundle(safeJsonParseObject(row.give_json), '给出物资');
  const wantParsed = normalizeBundle(safeJsonParseObject(row.want_json), '期望物资');
  if (giveParsed.error || wantParsed.error || (isEmptyBundle(giveParsed.value) && isEmptyBundle(wantParsed.value))) {
    await cancelPendingTrade(db, tradeId, 'invalid_bundle', now);
    return errorResponse('交易数据异常，已取消', 409);
  }
  const give = giveParsed.value;
  const want = wantParsed.value;

  const [fromRow, toRow] = await Promise.all([
    stmt(db, 'SELECT pid, save_json, rev FROM players WHERE pid = ?1', row.from_pid).first(),
    stmt(db, 'SELECT pid, save_json, rev FROM players WHERE pid = ?1', row.to_pid).first(),
  ]);

  const fromSave = parsePlayerSave(fromRow, '对方');
  if (fromSave.error) {
    await cancelPendingTrade(db, tradeId, 'missing_save', now);
    return errorResponse(fromSave.error, fromSave.status);
  }
  const toSave = parsePlayerSave(toRow, '你的');
  if (toSave.error) {
    await cancelPendingTrade(db, tradeId, 'missing_save', now);
    return errorResponse(toSave.error, toSave.status);
  }

  const expectedFromRev = Number(row.from_rev);
  const expectedToRev = Number(row.to_rev);
  if (fromSave.rev !== expectedFromRev || toSave.rev !== expectedToRev) {
    await cancelPendingTrade(db, tradeId, 'stale_rev', now);
    await emitTradeEventBestEffort(
      db,
      code,
      player.pid,
      { id: tradeId, from: row.from_pid, to: row.to_pid, status: 'cancelled' },
      now
    );
    return errorResponse('存档版本已变化，交易已取消，请重新发起', 409);
  }

  const fromNext = validateAndBuildNextSave(fromSave.save, give, want, '对方');
  if (fromNext.error) {
    await cancelPendingTrade(db, tradeId, 'insufficient_stock', now);
    return errorResponse(fromNext.error, fromNext.status);
  }
  const toNext = validateAndBuildNextSave(toSave.save, want, give, '你的');
  if (toNext.error) {
    await cancelPendingTrade(db, tradeId, 'insufficient_stock', now);
    return errorResponse(toNext.error, toNext.status);
  }

  const roomExpiresAt = now + ROOM_TTL_MS;
  const doneEventJson = JSON.stringify({
    id: tradeId,
    from: row.from_pid,
    to: row.to_pid,
    status: 'done',
  });

  try {
    await runBatch(db, [
      // 0: Atomic guard row — CHECK (ok = 1) + PRIMARY KEY (trade_id) aborts and rolls back the entire D1 batch if ANY invariant changed.
      stmt(
        db,
        "INSERT INTO trade_settlements (trade_id, code, settled_at, ok) SELECT ?1, ?2, ?3, CASE WHEN ?4 <> ?5 AND EXISTS (SELECT 1 FROM room_trades WHERE id = ?1 AND code = ?2 AND status = 'pending' AND expires_at > ?3 AND from_pid = ?4 AND to_pid = ?5 AND from_rev = ?6 AND to_rev = ?7) AND EXISTS (SELECT 1 FROM rooms WHERE code = ?2 AND expires_at > ?3) AND EXISTS (SELECT 1 FROM room_players WHERE code = ?2 AND pid = ?4) AND EXISTS (SELECT 1 FROM room_players WHERE code = ?2 AND pid = ?5) AND EXISTS (SELECT 1 FROM players WHERE pid = ?4 AND rev = ?6 AND save_json = ?8) AND EXISTS (SELECT 1 FROM players WHERE pid = ?5 AND rev = ?7 AND save_json = ?9) THEN 1 ELSE 0 END",
        tradeId,
        code,
        now,
        row.from_pid,
        row.to_pid,
        expectedFromRev,
        expectedToRev,
        fromSave.rawJson,
        toSave.rawJson
      ),
      // 1: Update initiator save and bump rev atomically.
      stmt(
        db,
        'UPDATE players SET save_json = ?1, rev = rev + 1, updated_at = ?2 WHERE pid = ?3 AND rev = ?4',
        fromNext.nextJson,
        now,
        row.from_pid,
        expectedFromRev
      ),
      // 2: Update recipient save and bump rev atomically.
      stmt(
        db,
        'UPDATE players SET save_json = ?1, rev = rev + 1, updated_at = ?2 WHERE pid = ?3 AND rev = ?4',
        toNext.nextJson,
        now,
        row.to_pid,
        expectedToRev
      ),
      // 3: Mark trade done.
      stmt(
        db,
        "UPDATE room_trades SET status = 'done', cancel_reason = NULL, updated_at = ?2, settled_at = ?2 WHERE id = ?1 AND status = 'pending'",
        tradeId,
        now
      ),
      // 4..6: Emit ordered trade completion event to room stream.
      stmt(
        db,
        'UPDATE rooms SET seq = seq + 1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2',
        code,
        now,
        roomExpiresAt
      ),
      stmt(
        db,
        "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'trade', ?3, ?4 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?4",
        code,
        player.pid,
        doneEventJson,
        now
      ),
      stmt(
        db,
        'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
        code,
        MAX_EVENTS_RETAIN
      ),
    ]);
  } catch (err) {
    if (isConstraintError(err)) {
      return classifyAcceptFailure(db, tradeId, code, player.pid, now);
    }
    throw err;
  }

  return jsonResponse({
    trade: {
      id: tradeId,
      from: row.from_pid,
      to: row.to_pid,
      give,
      want,
      status: 'done',
    },
  });
}

async function handleCancel(db, player, code, body, now) {
  const idParsed = normalizeTradeId(body.tradeId);
  if (idParsed.error || !idParsed.value) {
    return errorResponse('交易编号格式无效', 400);
  }
  const tradeId = idParsed.value;

  const row = await stmt(
    db,
    'SELECT id, code, from_pid, to_pid, give_json, want_json, from_rev, to_rev, status, expires_at FROM room_trades WHERE id = ?1 AND code = ?2',
    tradeId,
    code
  ).first();
  if (!row) {
    return errorResponse('交易不存在', 404);
  }
  if (row.from_pid !== player.pid && row.to_pid !== player.pid) {
    return errorResponse('你不是该笔交易的参与方', 403);
  }
  if (row.status === 'done') {
    return errorResponse('交易已完成，无法取消', 409);
  }
  if (row.status === 'cancelled') {
    return jsonResponse({ trade: formatTrade(row, 'cancelled') });
  }

  const roomCheck = await checkRoomAndMember(db, code, player.pid, now);
  if (roomCheck.error) return roomCheck.error;

  const reason = Number(row.expires_at) <= now ? 'expired' : 'manual';
  const res = await stmt(
    db,
    "UPDATE room_trades SET status = 'cancelled', cancel_reason = ?2, updated_at = ?3 WHERE id = ?1 AND code = ?4 AND status = 'pending'",
    tradeId,
    reason,
    now,
    code
  ).run();

  if ((res?.meta?.changes ?? 0) === 1) {
    await emitTradeEventBestEffort(
      db,
      code,
      player.pid,
      { id: tradeId, from: row.from_pid, to: row.to_pid, status: 'cancelled' },
      now
    );
    return jsonResponse({ trade: formatTrade(row, 'cancelled') });
  }

  // Concurrent transition won the race — re-read authoritative outcome.
  const latest = await stmt(
    db,
    'SELECT id, code, from_pid, to_pid, give_json, want_json, status FROM room_trades WHERE id = ?1 AND code = ?2',
    tradeId,
    code
  ).first();
  if (!latest) return errorResponse('交易不存在', 404);
  if (latest.status === 'done') {
    return errorResponse('交易已完成，无法取消', 409);
  }
  return jsonResponse({ trade: formatTrade(latest, 'cancelled') });
}

export async function handleTrade(db, player, body, now) {
  if (!db || typeof db.prepare !== 'function') {
    return errorResponse('交易数据库未配置', 500);
  }
  if (!player || typeof player.pid !== 'string' || !PID_RE.test(player.pid.trim())) {
    return errorResponse('请先登录', 401);
  }
  const safePlayer = { pid: player.pid.trim() };

  const code = normalizeCode(body?.code);
  if (!code) {
    return errorResponse('房间码必须是 6 位字母或数字', 400);
  }

  const action = body?.action;
  switch (action) {
    case 'propose':
      return handlePropose(db, safePlayer, code, body, now);
    case 'status':
      return handleStatus(db, safePlayer, code, body, now);
    case 'accept':
      return handleAccept(db, safePlayer, code, body, now);
    case 'cancel':
      return handleCancel(db, safePlayer, code, body, now);
    default:
      return errorResponse('无效的交易操作', 400);
  }
}
