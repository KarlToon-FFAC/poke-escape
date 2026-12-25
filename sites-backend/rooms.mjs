import { handleTrade } from './trade.mjs';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
const EVENT_TYPE_RE = /^[a-zA-Z0-9_.:-]{1,32}$/;
const RESERVED_EVENT_TYPES = new Set(['join', 'leave', 'host']);

const MAX_PLAYERS = 4;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_CREATE_ATTEMPTS = 8;
const MAX_BODY_BYTES = 32 * 1024;
const MAX_STATE_BYTES = 4 * 1024;
const MAX_EVENTS_PER_SYNC = 20;
const MAX_EVENT_DATA_BYTES = 2 * 1024;
const MAX_EVENTS_RETURN = 100;
const MAX_EVENTS_RETAIN = 300;
const MAX_NAME_LEN = 24;

const encoder = new TextEncoder();

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(payload, status = 200, extraHeaders = null) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: extraHeaders ? { ...JSON_HEADERS, ...extraHeaders } : JSON_HEADERS,
  });
}

function errorResponse(message, status, extraHeaders = null) {
  return jsonResponse({ error: message }, status, extraHeaders);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizeName(raw) {
  if (typeof raw !== 'string') return '训练家';
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return '训练家';
  return Array.from(cleaned).slice(0, MAX_NAME_LEN).join('');
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!ROOM_CODE_RE.test(code)) return null;
  return code;
}

function generateRoomCode() {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] & 31];
  }
  return code;
}

function utf8Bytes(str) {
  return encoder.encode(str).byteLength;
}

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function serializeBounded(value, maxBytes, label) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    return { error: `${label}无法序列化为 JSON`, status: 400 };
  }
  if (text === undefined) {
    return { error: `${label}无法序列化为 JSON`, status: 400 };
  }
  if (utf8Bytes(text) > maxBytes) {
    return { error: `${label}过大`, status: 413 };
  }
  return { text };
}

function parseSince(raw) {
  if (raw === undefined || raw === null) return { value: 0, provided: false };
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) {
    return { error: 'since 参数无效' };
  }
  return { value: raw, provided: true };
}

function parseEvents(raw) {
  if (raw === undefined || raw === null) return { value: [] };
  if (!Array.isArray(raw)) {
    return { error: 'events 必须是数组', status: 400 };
  }
  if (raw.length > MAX_EVENTS_PER_SYNC) {
    return { error: `单次 events 最多 ${MAX_EVENTS_PER_SYNC} 条`, status: 400 };
  }
  const out = [];
  for (const item of raw) {
    if (!isPlainObject(item)) {
      return { error: '事件项必须是对象', status: 400 };
    }
    if (typeof item.type !== 'string' || !EVENT_TYPE_RE.test(item.type)) {
      return { error: '事件 type 无效', status: 400 };
    }
    if (RESERVED_EVENT_TYPES.has(item.type)) {
      return { error: '事件 type 为系统保留字', status: 400 };
    }
    if (item.data === undefined || item.data === null) {
      out.push({ type: item.type, dataJson: null });
      continue;
    }
    const serialized = serializeBounded(item.data, MAX_EVENT_DATA_BYTES, '事件数据');
    if (serialized.error) {
      return serialized;
    }
    out.push({ type: item.type, dataJson: serialized.text });
  }
  return { value: out };
}

function parseState(raw) {
  if (raw === undefined) return { provided: false, json: null };
  if (raw === null) return { provided: true, json: null };
  if (!isPlainObject(raw)) {
    return { error: 'state 必须是对象或 null', status: 400 };
  }
  const serialized = serializeBounded(raw, MAX_STATE_BYTES, '状态快照');
  if (serialized.error) {
    return serialized;
  }
  return { provided: true, json: serialized.text };
}

function checkSameOrigin(request) {
  let reqOrigin;
  try {
    reqOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite.toLowerCase() === 'cross-site') {
    return false;
  }
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === reqOrigin;
  } catch {
    return false;
  }
}

async function readJsonBody(request) {
  const contentType = request.headers.get('content-type');
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    return { error: '仅支持 JSON 请求', status: 415 };
  }
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return { error: '请求体过大', status: 413 };
    }
  }

  let text = '';
  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel error
        }
        return { error: '请求体过大', status: 413 };
      }
      chunks.push(value);
    }
    if (total > 0) {
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      text = new TextDecoder().decode(merged);
    }
  } else {
    text = await request.text();
    if (utf8Bytes(text) > MAX_BODY_BYTES) {
      return { error: '请求体过大', status: 413 };
    }
  }

  if (text.trim().length === 0) {
    return { data: {} };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: '请求 JSON 格式无效', status: 400 };
  }
  if (!isPlainObject(parsed)) {
    return { error: '请求体必须是 JSON 对象', status: 400 };
  }
  return { data: parsed };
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

function formatSnapshot(code, roomRow, playerRows, eventRows, sinceProvided, latestWindow) {
  const players = (playerRows || []).map((row) => ({
    pid: row.pid,
    name: row.name,
    state: row.state_json == null ? null : safeJsonParse(row.state_json),
  }));
  const orderedEventRows = latestWindow ? [...(eventRows || [])].reverse() : (eventRows || []);
  const events = orderedEventRows.map((row) => ({
    seq: Number(row.seq),
    pid: row.pid,
    type: row.type,
    data: row.data_json == null ? null : safeJsonParse(row.data_json),
  }));
  const roomSeq = Number(roomRow?.seq ?? 0);
  let outSeq = roomSeq;
  if (events.length > 0) {
    const lastEventSeq = events[events.length - 1].seq;
    if (!latestWindow && events.length === MAX_EVENTS_RETURN && lastEventSeq < roomSeq) {
      outSeq = lastEventSeq;
    } else if (lastEventSeq > outSeq) {
      outSeq = lastEventSeq;
    }
  }
  return {
    code,
    host: roomRow?.host_pid ?? null,
    players,
    events,
    seq: outSeq,
  };
}

function isUniqueConstraintError(err) {
  const msg = String(err?.message || err || '');
  return msg.includes('UNIQUE') || msg.includes('PRIMARY KEY') || msg.includes('constraint failed');
}

function buildSnapshotSelectStatements(db, code, since, useLatestWindow) {
  const roomSelect = stmt(
    db,
    'SELECT code, host_pid, seq, expires_at FROM rooms WHERE code = ?1',
    code
  );
  const playersSelect = stmt(
    db,
    'SELECT pid, name, state_json FROM room_players WHERE code = ?1 ORDER BY join_order ASC, joined_at ASC, pid ASC',
    code
  );
  const eventsSelect = useLatestWindow
    ? stmt(
        db,
        'SELECT seq, pid, type, data_json FROM room_events WHERE code = ?1 ORDER BY seq DESC LIMIT ?2',
        code,
        MAX_EVENTS_RETURN
      )
    : stmt(
        db,
        'SELECT seq, pid, type, data_json FROM room_events WHERE code = ?1 AND seq > ?2 ORDER BY seq ASC LIMIT ?3',
        code,
        since,
        MAX_EVENTS_RETURN
      );
  return [roomSelect, playersSelect, eventsSelect];
}

async function cleanupExpiredRooms(db, now) {
  await runBatch(db, [
    stmt(db, 'DELETE FROM room_players WHERE code IN (SELECT code FROM rooms WHERE expires_at <= ?1)', now),
    stmt(db, 'DELETE FROM room_events WHERE code IN (SELECT code FROM rooms WHERE expires_at <= ?1)', now),
    stmt(db, 'DELETE FROM rooms WHERE expires_at <= ?1', now),
  ]);
}

async function classifyMissingOrDenied(db, code, now) {
  const room = await stmt(db, 'SELECT code, expires_at FROM rooms WHERE code = ?1', code).first();
  if (!room || Number(room.expires_at) <= now) {
    return errorResponse('房间不存在或已过期', 404);
  }
  return errorResponse('你不在该房间中', 403);
}

async function handleCreate(db, player, now) {
  const expiresAt = now + ROOM_TTL_MS;
  try {
    await cleanupExpiredRooms(db, now);
  } catch {
    // Opportunistic cleanup failure must not block room creation.
  }

  for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt++) {
    const code = generateRoomCode();
    try {
      const results = await runBatch(db, [
        stmt(
          db,
          'INSERT INTO rooms (code, host_pid, seq, created_at, updated_at, expires_at) VALUES (?1, ?2, 0, ?3, ?3, ?4)',
          code,
          player.pid,
          now,
          expiresAt
        ),
        stmt(
          db,
          'INSERT INTO room_players (code, pid, name, state_json, joined_at, last_seen, join_order) VALUES (?1, ?2, ?3, NULL, ?4, ?4, 1)',
          code,
          player.pid,
          player.name,
          now
        ),
      ]);
      if ((results[0]?.meta?.changes ?? 0) === 1) {
        return jsonResponse({
          code,
          host: player.pid,
          players: [{ pid: player.pid, name: player.name, state: null }],
          events: [],
          seq: 0,
        });
      }
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        continue;
      }
      throw err;
    }
  }
  return errorResponse('生成房间码失败，请重试', 503);
}

async function handleJoin(db, player, body, now) {
  const code = normalizeCode(body.code);
  if (!code) {
    return errorResponse('房间码必须是 6 位字母或数字', 400);
  }
  const sinceParsed = parseSince(body.since);
  if (sinceParsed.error) {
    return errorResponse(sinceParsed.error, 400);
  }
  const expiresAt = now + ROOM_TTL_MS;
  const joinDataJson = JSON.stringify({ name: player.name });
  const useLatestWindow = !sinceParsed.provided;
  const snapshotStmts = buildSnapshotSelectStatements(db, code, sinceParsed.value, useLatestWindow);

  const statements = [
    // 0: Reconnecting existing member refreshes name and last_seen without duplicating join event.
    stmt(
      db,
      'UPDATE room_players SET name = ?1, last_seen = ?2 WHERE code = ?3 AND pid = ?4 AND EXISTS (SELECT 1 FROM rooms WHERE code = ?3 AND expires_at > ?2)',
      player.name,
      now,
      code,
      player.pid
    ),
    // 1: Reserve seq for a brand-new join only when room exists, is not expired, and has < 4 members.
    stmt(
      db,
      'UPDATE rooms SET seq = seq + 1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2 AND (SELECT COUNT(*) FROM room_players WHERE code = ?1) < ?5 AND NOT EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?4)',
      code,
      now,
      expiresAt,
      player.pid,
      MAX_PLAYERS
    ),
    // 2: Emit ordered join event right before inserting the new player row.
    stmt(
      db,
      "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'join', ?3, ?4 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?4 AND (SELECT COUNT(*) FROM room_players WHERE code = ?1) < ?5 AND NOT EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?2)",
      code,
      player.pid,
      joinDataJson,
      now,
      MAX_PLAYERS
    ),
    // 3: Insert new member atomically under the 4-player cap.
    stmt(
      db,
      'INSERT INTO room_players (code, pid, name, state_json, joined_at, last_seen, join_order) SELECT ?1, ?2, ?3, NULL, ?4, ?4, COALESCE((SELECT MAX(join_order) FROM room_players WHERE code = ?1), 0) + 1 WHERE EXISTS (SELECT 1 FROM rooms WHERE code = ?1 AND expires_at > ?4) AND (SELECT COUNT(*) FROM room_players WHERE code = ?1) < ?5 AND NOT EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?2)',
      code,
      player.pid,
      player.name,
      now,
      MAX_PLAYERS
    ),
    // 4: Refresh room TTL on reconnect.
    stmt(
      db,
      'UPDATE rooms SET updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?4)',
      code,
      now,
      expiresAt,
      player.pid
    ),
    // 5: Prune old events past retention window.
    stmt(
      db,
      'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
      code,
      MAX_EVENTS_RETAIN
    ),
    // 6, 7, 8: Consistent snapshot reads in the same transaction.
    ...snapshotStmts,
  ];

  const results = await runBatch(db, statements);
  const reconnected = (results[0]?.meta?.changes ?? 0) === 1;
  const joined = (results[3]?.meta?.changes ?? 0) === 1;

  if (!reconnected && !joined) {
    const room = await stmt(db, 'SELECT code, expires_at FROM rooms WHERE code = ?1', code).first();
    if (!room || Number(room.expires_at) <= now) {
      return errorResponse('房间不存在或已过期', 404);
    }
    return errorResponse(`房间已满（最多${MAX_PLAYERS}人）`, 409);
  }

  const roomRow = results[6]?.results?.[0];
  const playerRows = results[7]?.results || [];
  const eventRows = results[8]?.results || [];
  return jsonResponse(
    formatSnapshot(code, roomRow, playerRows, eventRows, sinceParsed.provided, useLatestWindow)
  );
}

async function handleSync(db, player, body, now) {
  const code = normalizeCode(body.code);
  if (!code) {
    return errorResponse('房间码必须是 6 位字母或数字', 400);
  }
  const sinceParsed = parseSince(body.since);
  if (sinceParsed.error) {
    return errorResponse(sinceParsed.error, 400);
  }
  const stateParsed = parseState(body.state);
  if (stateParsed.error) {
    return errorResponse(stateParsed.error, stateParsed.status);
  }
  const eventsParsed = parseEvents(body.events);
  if (eventsParsed.error) {
    return errorResponse(eventsParsed.error, eventsParsed.status);
  }

  const events = eventsParsed.value;
  const expiresAt = now + ROOM_TTL_MS;
  const statements = [];

  // 0: Refresh member presence (and state snapshot only when provided).
  if (stateParsed.provided) {
    statements.push(
      stmt(
        db,
        'UPDATE room_players SET name = ?1, state_json = ?2, last_seen = ?3 WHERE code = ?4 AND pid = ?5 AND EXISTS (SELECT 1 FROM rooms WHERE code = ?4 AND expires_at > ?3)',
        player.name,
        stateParsed.json,
        now,
        code,
        player.pid
      )
    );
  } else {
    statements.push(
      stmt(
        db,
        'UPDATE room_players SET name = ?1, last_seen = ?2 WHERE code = ?3 AND pid = ?4 AND EXISTS (SELECT 1 FROM rooms WHERE code = ?3 AND expires_at > ?2)',
        player.name,
        now,
        code,
        player.pid
      )
    );
  }

  // 1: Advance seq atomically by events.length and refresh room TTL (members only).
  statements.push(
    stmt(
      db,
      'UPDATE rooms SET seq = seq + ?1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?4 AND expires_at > ?2 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?4 AND pid = ?5)',
      events.length,
      now,
      expiresAt,
      code,
      player.pid
    )
  );

  // 2..2+events.length-1: Insert events into the atomically reserved contiguous seq range.
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const offset = events.length - 1 - i;
    statements.push(
      stmt(
        db,
        'INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq - ?2, ?3, ?4, ?5, ?6 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?6 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?3)',
        code,
        offset,
        player.pid,
        ev.type,
        ev.dataJson,
        now
      )
    );
  }

  // Optional prune when new events are appended.
  if (events.length > 0) {
    statements.push(
      stmt(
        db,
        'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
        code,
        MAX_EVENTS_RETAIN
      )
    );
  }

  const snapOffset = statements.length;
  statements.push(...buildSnapshotSelectStatements(db, code, sinceParsed.value, false));

  const results = await runBatch(db, statements);
  const memberUpdated = (results[0]?.meta?.changes ?? 0) === 1;
  const roomUpdated = (results[1]?.meta?.changes ?? 0) === 1;

  if (!memberUpdated || !roomUpdated) {
    return classifyMissingOrDenied(db, code, now);
  }

  const roomRow = results[snapOffset]?.results?.[0];
  const playerRows = results[snapOffset + 1]?.results || [];
  const eventRows = results[snapOffset + 2]?.results || [];
  return jsonResponse(
    formatSnapshot(code, roomRow, playerRows, eventRows, sinceParsed.provided, false)
  );
}

async function handleLeave(db, player, body, now) {
  const code = normalizeCode(body.code);
  if (!code) {
    return errorResponse('房间码必须是 6 位字母或数字', 400);
  }
  const sinceParsed = parseSince(body.since);
  if (sinceParsed.error) {
    return errorResponse(sinceParsed.error, 400);
  }
  const expiresAt = now + ROOM_TTL_MS;
  const leaveDataJson = JSON.stringify({ name: player.name });
  const snapshotStmts = buildSnapshotSelectStatements(db, code, sinceParsed.value, false);

  const statements = [
    // 0: Reserve seq for leave event if caller is currently a member of a live room.
    stmt(
      db,
      'UPDATE rooms SET seq = seq + 1, updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?4)',
      code,
      now,
      expiresAt,
      player.pid
    ),
    // 1: Record ordered leave event before removing the player.
    stmt(
      db,
      "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'leave', ?3, ?4 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?4 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1 AND pid = ?2)",
      code,
      player.pid,
      leaveDataJson,
      now
    ),
    // 2: Remove player from room.
    stmt(
      db,
      'DELETE FROM room_players WHERE code = ?1 AND pid = ?2 AND EXISTS (SELECT 1 FROM rooms WHERE code = ?1 AND expires_at > ?3)',
      code,
      player.pid,
      now
    ),
    // 3: If leaving player was host and others remain, transfer host to earliest-joined member.
    stmt(
      db,
      'UPDATE rooms SET seq = seq + 1, host_pid = (SELECT pid FROM room_players WHERE code = ?1 ORDER BY join_order ASC, joined_at ASC, pid ASC LIMIT 1), updated_at = ?2, expires_at = CASE WHEN expires_at < ?3 THEN ?3 ELSE expires_at END WHERE code = ?1 AND expires_at > ?2 AND host_pid = ?4 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1)',
      code,
      now,
      expiresAt,
      player.pid
    ),
    // 4: Emit host transfer event if step 3 transferred ownership.
    stmt(
      db,
      "INSERT INTO room_events (code, seq, pid, type, data_json, created_at) SELECT ?1, r.seq, ?2, 'host', json_object('host', r.host_pid), ?3 FROM rooms r WHERE r.code = ?1 AND r.expires_at > ?3 AND r.host_pid <> ?2 AND EXISTS (SELECT 1 FROM room_players WHERE code = ?1) AND r.seq = COALESCE((SELECT MAX(seq) FROM room_events WHERE code = ?1), 0) + 1",
      code,
      player.pid,
      now
    ),
    // 5: Dissolve room events when last player leaves.
    stmt(
      db,
      'DELETE FROM room_events WHERE code = ?1 AND NOT EXISTS (SELECT 1 FROM room_players WHERE code = ?1)',
      code
    ),
    // 6: Dissolve room row when last player leaves.
    stmt(
      db,
      'DELETE FROM rooms WHERE code = ?1 AND NOT EXISTS (SELECT 1 FROM room_players WHERE code = ?1)',
      code
    ),
    // 7: Prune old events if room still lives.
    stmt(
      db,
      'DELETE FROM room_events WHERE code = ?1 AND seq <= (SELECT seq - ?2 FROM rooms WHERE code = ?1)',
      code,
      MAX_EVENTS_RETAIN
    ),
    // 8, 9, 10: Consistent snapshot reads in the same transaction.
    ...snapshotStmts,
  ];

  const results = await runBatch(db, statements);
  const left = (results[2]?.meta?.changes ?? 0) === 1;
  if (!left) {
    return classifyMissingOrDenied(db, code, now);
  }

  const dissolved = (results[6]?.meta?.changes ?? 0) === 1;
  const roomRow = results[8]?.results?.[0];
  if (dissolved || !roomRow) {
    return jsonResponse({
      code,
      host: null,
      players: [],
      events: [],
      seq: 0,
    });
  }

  const playerRows = results[9]?.results || [];
  const eventRows = results[10]?.results || [];
  return jsonResponse(
    formatSnapshot(code, roomRow, playerRows, eventRows, sinceParsed.provided, false)
  );
}

export async function roomApi(request, env, player) {
  let pathname;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return errorResponse('请求地址无效', 400);
  }

  if (
    pathname !== '/api/room/create' &&
    pathname !== '/api/room/join' &&
    pathname !== '/api/room/sync' &&
    pathname !== '/api/room/leave' &&
    pathname !== '/api/room/trade'
  ) {
    return errorResponse('接口不存在', 404);
  }

  if (request.method !== 'POST') {
    return errorResponse('不支持的请求方法', 405, { Allow: 'POST' });
  }

  if (!checkSameOrigin(request)) {
    return errorResponse('禁止跨站请求', 403);
  }

  if (!player || typeof player.pid !== 'string' || player.pid.trim().length === 0) {
    return errorResponse('请先登录', 401);
  }
  const safePlayer = {
    pid: player.pid.trim(),
    name: sanitizeName(player.name),
  };

  const db = env?.DB;
  if (!db || typeof db.prepare !== 'function') {
    return errorResponse('房间数据库未配置', 500);
  }

  const parsedBody = await readJsonBody(request);
  if (parsedBody.error) {
    return errorResponse(parsedBody.error, parsedBody.status);
  }

  const now = Date.now();
  try {
    switch (pathname) {
      case '/api/room/create':
        return await handleCreate(db, safePlayer, now);
      case '/api/room/join':
        return await handleJoin(db, safePlayer, parsedBody.data, now);
      case '/api/room/sync':
        return await handleSync(db, safePlayer, parsedBody.data, now);
      case '/api/room/leave':
        return await handleLeave(db, safePlayer, parsedBody.data, now);
      case '/api/room/trade':
        return await handleTrade(db, safePlayer, parsedBody.data, now);
      default:
        return errorResponse('接口不存在', 404);
    }
  } catch (err) {
    return errorResponse('房间服务内部错误', 500);
  }
}
