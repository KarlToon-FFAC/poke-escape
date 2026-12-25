const SLOT_HEADER = 'x-play-slot';
const SLOT_HASH_PREFIX = 'poke-escape-slot-v1:';
const NIL_UUID = '00000000-0000-0000-0000-000000000000';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_NAME_LEN = 20;
const MAX_PROFILE_BODY_BYTES = 4096;
const MAX_SAVE_BYTES = 256 * 1024;
const MAX_SAVE_BODY_BYTES = 288 * 1024;
const MAX_JSON_DEPTH = 24;
const PID_RETRY_LIMIT = 3;

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
const INVISIBLE_ONLY_RE = /^[\p{Cf}\p{Z}]+$/u;
const PID_UNIQUE_ERR_RE = /UNIQUE constraint failed:\s*players\.pid/i;

const encoder = new TextEncoder();

function jsonResponse(body, status = 200, extraHeaders = null) {
  const headers = new Headers(extraHeaders || undefined);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

function errorResponse(message, status, extraHeaders = null) {
  return jsonResponse({ error: message }, status, extraHeaders);
}

function isPlainObject(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function getPlaySlot(request) {
  const raw = request.headers.get(SLOT_HEADER);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!UUID_RE.test(trimmed)) return null;
  const normalized = trimmed.toLowerCase();
  if (normalized === NIL_UUID) return null;
  return normalized;
}

async function hashPlaySlot(slot) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(SLOT_HASH_PREFIX + slot));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function isNamedPlayer(row) {
  return Boolean(row && typeof row.name === 'string' && row.name.trim().length > 0);
}

function isSameOriginAllowed(request, url, { allowNoneFetchSite = false } = {}) {
  const origin = request.headers.get('origin');
  if (origin !== null) {
    if (origin === 'null') return false;
    try {
      if (new URL(origin).origin !== url.origin) return false;
    } catch {
      return false;
    }
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite !== null) {
    const normalized = fetchSite.trim().toLowerCase();
    if (normalized === 'same-origin') return true;
    if (allowNoneFetchSite && normalized === 'none') return true;
    return false;
  }
  return true;
}

function isJsonContentType(request) {
  const raw = request.headers.get('content-type');
  if (!raw) return false;
  const mediaType = raw.split(';', 1)[0].trim().toLowerCase();
  return mediaType === 'application/json';
}

function exceedsMaxDepth(root, maxDepth) {
  const stack = [{ value: root, depth: 0 }];
  while (stack.length > 0) {
    const { value, depth } = stack.pop();
    if (depth > maxDepth) return true;
    if (value && typeof value === 'object') {
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i += 1) {
          const item = value[i];
          if (item && typeof item === 'object') {
            stack.push({ value: item, depth: depth + 1 });
          }
        }
      } else {
        const keys = Object.keys(value);
        for (let i = 0; i < keys.length; i += 1) {
          const item = value[keys[i]];
          if (item && typeof item === 'object') {
            stack.push({ value: item, depth: depth + 1 });
          }
        }
      }
    }
  }
  return false;
}

async function readJsonBody(request, maxBytes) {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const trimmedLen = contentLengthHeader.trim();
    if (/^\d+$/.test(trimmedLen)) {
      const declared = Number(trimmedLen);
      if (declared > maxBytes) {
        return { error: errorResponse('请求体过大', 413) };
      }
    }
  }

  if (!request.body) {
    return { error: errorResponse('请求体不能为空', 400) };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { error: errorResponse('请求体过大', 413) };
      }
      chunks.push(value);
    }
  } catch {
    return { error: errorResponse('读取请求体失败', 400) };
  }

  if (total === 0) {
    return { error: errorResponse('请求体不能为空', 400) };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    merged.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }

  let parsed;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
    parsed = JSON.parse(text);
  } catch {
    return { error: errorResponse('JSON 格式无效', 400) };
  }

  if (!isPlainObject(parsed)) {
    return { error: errorResponse('请求参数无效', 400) };
  }

  if (exceedsMaxDepth(parsed, MAX_JSON_DEPTH)) {
    return { error: errorResponse('请求数据层级过深', 400) };
  }

  return { data: parsed };
}

function generatePublicPid() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `p_${hex}`;
}

function normalizeName(rawName) {
  if (typeof rawName !== 'string') {
    return { error: '昵称格式无效' };
  }
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { error: '昵称不能为空' };
  }
  if (CONTROL_CHARS_RE.test(trimmed) || INVISIBLE_ONLY_RE.test(trimmed)) {
    return { error: '昵称包含不支持的字符' };
  }
  const len = Array.from(trimmed).length;
  if (len > MAX_NAME_LEN) {
    return { error: `昵称不能超过 ${MAX_NAME_LEN} 个字符` };
  }
  return { name: trimmed };
}

async function selectPlayer(db, slotHash) {
  return db
    .prepare('SELECT pid, name, save_json, rev FROM players WHERE slot_hash = ?')
    .bind(slotHash)
    .first();
}

async function upsertProfile(db, slotHash, name) {
  const now = Date.now();
  for (let attempt = 0; attempt < PID_RETRY_LIMIT; attempt += 1) {
    const pid = generatePublicPid();
    try {
      await db
        .prepare(
          'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, ?, ?) ON CONFLICT(slot_hash) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at',
        )
        .bind(slotHash, pid, name, now, now)
        .run();
      break;
    } catch (err) {
      const msg = String(err?.message || err);
      if (PID_UNIQUE_ERR_RE.test(msg) && attempt < PID_RETRY_LIMIT - 1) {
        continue;
      }
      throw err;
    }
  }

  const row = await selectPlayer(db, slotHash);
  if (!row) {
    throw new Error('player_upsert_failed');
  }
  return row;
}

function stripSlotHeader(request) {
  const headers = new Headers(request.headers);
  headers.delete(SLOT_HEADER);
  const init = { method: request.method, headers };
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null) {
    init.body = request.body;
    init.duplex = 'half';
  }
  return new Request(request.url, init);
}

function wrapRoomResponse(roomRes) {
  if (!(roomRes instanceof Response)) {
    return errorResponse('联机服务响应格式错误', 502);
  }
  const rawType = roomRes.headers.get('content-type');
  if (rawType) {
    const mediaType = rawType.split(';', 1)[0].trim().toLowerCase();
    if (mediaType !== 'application/json') {
      return errorResponse('联机服务响应格式错误', 502);
    }
  }
  const headers = new Headers(roomRes.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(roomRes.body, {
    status: roomRes.status,
    statusText: roomRes.statusText,
    headers,
  });
}

async function handleMe(request, env, url) {
  if (request.method !== 'GET') {
    return errorResponse('不支持的请求方法', 405, { Allow: 'GET' });
  }
  if (!isSameOriginAllowed(request, url, { allowNoneFetchSite: true })) {
    return errorResponse('拒绝跨源请求', 403);
  }

  const slot = getPlaySlot(request);
  if (!slot) {
    return jsonResponse({ signedIn: false }, 200);
  }

  const slotHash = await hashPlaySlot(slot);
  const row = await selectPlayer(env.DB, slotHash);
  if (!isNamedPlayer(row)) {
    return jsonResponse({ signedIn: false }, 200);
  }

  let save = null;
  if (row.save_json !== null && row.save_json !== undefined) {
    try {
      save = JSON.parse(row.save_json);
    } catch {
      return errorResponse('云存档数据损坏', 500);
    }
  }

  return jsonResponse(
    {
      signedIn: true,
      pid: row.pid,
      name: row.name,
      save,
      rev: Number(row.rev),
    },
    200,
  );
}

async function handleProfile(request, env, url) {
  if (request.method !== 'POST') {
    return errorResponse('不支持的请求方法', 405, { Allow: 'POST' });
  }
  if (!isSameOriginAllowed(request, url)) {
    return errorResponse('拒绝跨源请求', 403);
  }
  if (!isJsonContentType(request)) {
    return errorResponse('仅支持 JSON 请求', 415);
  }

  const slot = getPlaySlot(request);
  if (!slot) {
    return errorResponse('缺少有效的匿名存档标识', 401);
  }

  const bodyResult = await readJsonBody(request, MAX_PROFILE_BODY_BYTES);
  if (bodyResult.error) return bodyResult.error;

  const nameResult = normalizeName(bodyResult.data.name);
  if (nameResult.error) {
    return errorResponse(nameResult.error, 400);
  }

  const slotHash = await hashPlaySlot(slot);
  const row = await upsertProfile(env.DB, slotHash, nameResult.name);

  return jsonResponse({ signedIn: true, pid: row.pid, name: row.name }, 200);
}

async function handleSave(request, env, url) {
  if (request.method !== 'POST') {
    return errorResponse('不支持的请求方法', 405, { Allow: 'POST' });
  }
  if (!isSameOriginAllowed(request, url)) {
    return errorResponse('拒绝跨源请求', 403);
  }
  if (!isJsonContentType(request)) {
    return errorResponse('仅支持 JSON 请求', 415);
  }

  const slot = getPlaySlot(request);
  if (!slot) {
    return errorResponse('缺少有效的匿名存档标识', 401);
  }

  const bodyResult = await readJsonBody(request, MAX_SAVE_BODY_BYTES);
  if (bodyResult.error) return bodyResult.error;

  const { save, rev } = bodyResult.data;
  if (!isPlainObject(save)) {
    return errorResponse('存档格式无效', 400);
  }
  if (
    typeof rev !== 'number' ||
    !Number.isSafeInteger(rev) ||
    rev < 0 ||
    rev >= Number.MAX_SAFE_INTEGER
  ) {
    return errorResponse('存档版本号无效', 400);
  }

  let saveJson;
  try {
    saveJson = JSON.stringify(save);
  } catch {
    return errorResponse('存档序列化失败', 400);
  }
  const saveBytes = encoder.encode(saveJson).byteLength;
  if (saveBytes > MAX_SAVE_BYTES) {
    return errorResponse('存档数据过大', 413);
  }

  const slotHash = await hashPlaySlot(slot);
  const existing = await selectPlayer(env.DB, slotHash);
  if (!isNamedPlayer(existing)) {
    return errorResponse('请先设置昵称后再同步云存档', 401);
  }

  const now = Date.now();
  const result = await env.DB
    .prepare(
      'UPDATE players SET save_json = ?, rev = rev + 1, updated_at = ? WHERE slot_hash = ? AND rev = ? AND length(trim(name)) > 0',
    )
    .bind(saveJson, now, slotHash, rev)
    .run();

  const changes = Number(result?.meta?.changes ?? 0);
  if (changes !== 1) {
    return errorResponse('云存档版本冲突，请先同步最新存档', 409);
  }

  return jsonResponse({ rev: rev + 1 }, 200);
}

async function handleRoom(request, env, url) {
  const isGet = request.method === 'GET';
  if (!isSameOriginAllowed(request, url, { allowNoneFetchSite: isGet })) {
    return errorResponse('拒绝跨源请求', 403);
  }
  if (!isGet && request.method !== 'HEAD' && !isJsonContentType(request)) {
    return errorResponse('仅支持 JSON 请求', 415);
  }

  const slot = getPlaySlot(request);
  if (!slot) {
    return errorResponse('缺少有效的匿名存档标识', 401);
  }

  let roomModule;
  try {
    roomModule = await import('./rooms.mjs');
  } catch (err) {
    const code = err?.code;
    const msg = String(err?.message || err);
    if (
      (code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND') &&
      msg.includes('rooms.mjs')
    ) {
      return errorResponse('联机服务暂未就绪', 503);
    }
    return errorResponse('联机服务加载失败', 500);
  }

  if (typeof roomModule?.roomApi !== 'function') {
    return errorResponse('联机服务暂未就绪', 503);
  }

  const slotHash = await hashPlaySlot(slot);
  const row = await selectPlayer(env.DB, slotHash);
  if (!isNamedPlayer(row)) {
    return errorResponse('请先设置昵称后再联机', 401);
  }

  const player = { pid: row.pid, name: row.name };
  const forwardedRequest = stripSlotHeader(request);
  const roomRes = await roomModule.roomApi(forwardedRequest, env, player);
  return wrapRoomResponse(roomRes);
}

export async function handleApi(request, env) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return errorResponse('请求地址无效', 400);
  }

  if (!url.pathname.startsWith('/api/')) {
    return errorResponse('接口不存在', 404);
  }

  if (!env || !env.DB) {
    return errorResponse('服务存储未配置', 500);
  }

  try {
    if (url.pathname === '/api/me') {
      return await handleMe(request, env, url);
    }
    if (url.pathname === '/api/profile') {
      return await handleProfile(request, env, url);
    }
    if (url.pathname === '/api/save') {
      return await handleSave(request, env, url);
    }
    if (url.pathname.startsWith('/api/room/')) {
      return await handleRoom(request, env, url);
    }
    return errorResponse('接口不存在', 404);
  } catch {
    return errorResponse('服务器内部错误', 500);
  }
}
