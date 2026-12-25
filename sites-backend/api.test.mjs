import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { handleApi } from './api.mjs';

const ORIGIN = 'https://poke-escape.example.com';
const MIGRATION_PATH = new URL('./drizzle/0001_players.sql', import.meta.url);
const API_PATH = new URL('./api.mjs', import.meta.url);
const SLOT_HASH_PREFIX = 'poke-escape-slot-v1:';

function expectedSlotHash(slot) {
  return crypto
    .createHash('sha256')
    .update(SLOT_HASH_PREFIX + slot.trim().toLowerCase())
    .digest('hex');
}

async function createMockD1() {
  const migrationSql = await fs.readFile(MIGRATION_PATH, 'utf8');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migrationSql);

  const queries = [];

  function wrapStatement(sql, bound = []) {
    return {
      bind(...params) {
        for (const p of params) {
          if (p === undefined) {
            throw new TypeError('D1_TYPE_ERROR: undefined is not supported as bound parameter');
          }
        }
        return wrapStatement(sql, params);
      },
      async first(colName) {
        queries.push({ sql, bound });
        const row = sqlite.prepare(sql).get(...bound);
        if (!row) return null;
        if (colName !== undefined) return row[colName];
        return { ...row };
      },
      async all() {
        queries.push({ sql, bound });
        const rows = sqlite.prepare(sql).all(...bound);
        return {
          success: true,
          results: rows.map((r) => ({ ...r })),
          meta: {},
        };
      },
      async run() {
        queries.push({ sql, bound });
        const info = sqlite.prepare(sql).run(...bound);
        return {
          success: true,
          meta: {
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
          },
        };
      },
      _execSync() {
        queries.push({ sql, bound });
        const trimmed = sql.trimStart();
        if (/^(SELECT|PRAGMA|WITH)\b/i.test(trimmed)) {
          const rows = sqlite.prepare(sql).all(...bound);
          return {
            success: true,
            results: rows.map((r) => ({ ...r })),
            meta: { changes: 0 },
          };
        }
        const info = sqlite.prepare(sql).run(...bound);
        return {
          success: true,
          results: [],
          meta: {
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
          },
        };
      },
    };
  }

  return {
    sqlite,
    queries,
    db: {
      prepare(sql) {
        return wrapStatement(sql);
      },
      async batch(statements) {
        sqlite.exec('BEGIN');
        try {
          const out = statements.map((s) => s._execSync());
          sqlite.exec('COMMIT');
          return out;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      },
      async exec(sql) {
        sqlite.exec(sql);
      },
    },
    close() {
      sqlite.close();
    },
  };
}

function makeRequest(pathname, { method = 'GET', slot = null, headers = {}, body } = {}) {
  const h = new Headers(headers);
  if (!h.has('origin')) h.set('origin', ORIGIN);
  if (!h.has('sec-fetch-site')) h.set('sec-fetch-site', 'same-origin');
  if (slot !== null) h.set('X-Play-Slot', slot);
  const init = { method, headers: h };
  if (body !== undefined) {
    if (typeof body === 'string') {
      if (!h.has('content-type')) h.set('content-type', 'application/json; charset=utf-8');
      init.body = body;
    } else if (body instanceof ReadableStream) {
      if (!h.has('content-type')) h.set('content-type', 'application/json; charset=utf-8');
      init.body = body;
      init.duplex = 'half';
    } else {
      if (!h.has('content-type')) h.set('content-type', 'application/json; charset=utf-8');
      init.body = JSON.stringify(body);
    }
  }
  return new Request(`${ORIGIN}${pathname}`, init);
}

function assertApiHeaders(res) {
  assert.match(res.headers.get('content-type') || '', /^application\/json\b/i);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
}

async function readJson(res) {
  assertApiHeaders(res);
  const text = await res.text();
  return { text, data: JSON.parse(text) };
}

test('0001_players.sql stores only 64-char slot_hash and enforces constraints', async () => {
  const mock = await createMockD1();
  try {
    const h1 = expectedSlotHash(crypto.randomUUID());
    const h2 = expectedSlotHash(crypto.randomUUID());
    const h3 = expectedSlotHash(crypto.randomUUID());
    const h4 = expectedSlotHash(crypto.randomUUID());

    mock.sqlite
      .prepare(
        'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, 1, 1)',
      )
      .run(h1, 'p_dup', '甲');

    // Raw UUID (length 36) rejected by CHECK (length(slot_hash) = 64)
    assert.throws(() => {
      mock.sqlite
        .prepare(
          'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, 1, 1)',
        )
        .run(crypto.randomUUID(), 'p_raw', 'Raw');
    }, /CHECK/i);

    assert.throws(() => {
      mock.sqlite
        .prepare(
          'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, 1, 1)',
        )
        .run(h2, 'p_dup', '乙');
    }, /UNIQUE/i);

    assert.throws(() => {
      mock.sqlite
        .prepare(
          'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, -1, 1, 1)',
        )
        .run(h3, 'p_neg', '丙');
    }, /CHECK/i);

    assert.throws(() => {
      mock.sqlite
        .prepare(
          'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, 1, 1)',
        )
        .run(h4, '', '丁');
    }, /CHECK/i);
  } finally {
    mock.close();
  }
});

test('GET /api/me returns signedIn:false for missing/invalid/unnamed slot and ignores platform user header', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    for (const slot of [
      null,
      '',
      '   ',
      'not-a-uuid',
      '00000000-0000-0000-0000-000000000000',
      '550e8400-e29b-41d4-a716-446655440000-extra',
    ]) {
      const res = await handleApi(
        makeRequest('/api/me', {
          slot,
          headers: { 'oai-authenticated-user-id': 'ignored-platform-user' },
        }),
        env,
      );
      assert.equal(res.status, 200);
      assert.deepEqual((await readJson(res)).data, { signedIn: false });
    }

    // Valid UUID that has not set a nickname yet still returns signedIn:false without creating DB row
    const unnamedSlot = crypto.randomUUID();
    const unnamedRes = await handleApi(makeRequest('/api/me', { slot: unnamedSlot }), env);
    assert.equal(unnamedRes.status, 200);
    assert.deepEqual((await readJson(unnamedRes)).data, { signedIn: false });
    assert.equal(mock.sqlite.prepare('SELECT COUNT(*) AS c FROM players').get().c, 0);

    // Pre-existing unnamed row (empty name) also returns signedIn:false
    const emptyNameSlot = crypto.randomUUID();
    mock.sqlite
      .prepare(
        "INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, '', NULL, 0, 1, 1)",
      )
      .run(expectedSlotHash(emptyNameSlot), 'p_000000000000000000000001');
    const emptyNameRes = await handleApi(makeRequest('/api/me', { slot: emptyNameSlot }), env);
    assert.equal(emptyNameRes.status, 200);
    assert.deepEqual((await readJson(emptyNameRes)).data, { signedIn: false });

    // Control-char header defense-in-depth
    const ctrlHeaders = new Map([
      ['origin', ORIGIN],
      ['sec-fetch-site', 'same-origin'],
      ['x-play-slot', `${unnamedSlot}\n`],
    ]);
    const ctrlRes = await handleApi(
      {
        method: 'GET',
        url: `${ORIGIN}/api/me`,
        headers: { get: (k) => ctrlHeaders.get(k.toLowerCase()) ?? null },
      },
      env,
    );
    assert.equal(ctrlRes.status, 200);
    assert.deepEqual((await readJson(ctrlRes)).data, { signedIn: false });

    // Named profile via POST /api/profile flips GET /api/me to signedIn:true
    const profileRes = await handleApi(
      makeRequest('/api/profile', { method: 'POST', slot: unnamedSlot, body: { name: '小茂' } }),
      env,
    );
    assert.equal(profileRes.status, 200);
    const { text: pText, data: pData } = await readJson(profileRes);
    const slotHash = expectedSlotHash(unnamedSlot);
    assert.equal(pText.includes(unnamedSlot), false);
    assert.equal(pText.includes(slotHash), false);
    assert.equal(pData.signedIn, true);
    assert.match(pData.pid, /^p_[0-9a-f]{24}$/);
    assert.equal(pData.name, '小茂');
    assert.deepEqual(Object.keys(pData).sort(), ['name', 'pid', 'signedIn']);

    // Repeat GET /api/me with uppercase UUID normalizes to the same slot_hash
    const meRes = await handleApi(
      makeRequest('/api/me?slot=spoofed&pid=p_spoofed', { slot: unnamedSlot.toUpperCase() }),
      env,
    );
    assert.equal(meRes.status, 200);
    const { text: mText, data: mData } = await readJson(meRes);
    assert.equal(mText.includes(unnamedSlot), false);
    assert.equal(mText.includes(unnamedSlot.toUpperCase()), false);
    assert.equal(mText.includes(slotHash), false);
    assert.deepEqual(mData, {
      signedIn: true,
      pid: pData.pid,
      name: '小茂',
      save: null,
      rev: 0,
    });

    // Verify DB stores hashed key only, never raw UUID
    const stored = mock.sqlite
      .prepare('SELECT slot_hash FROM players WHERE pid = ?')
      .get(pData.pid);
    assert.equal(stored.slot_hash, slotHash);
    assert.notEqual(stored.slot_hash, unnamedSlot);

    const topNavRes = await handleApi(
      makeRequest('/api/me', {
        slot: unnamedSlot,
        headers: { 'sec-fetch-site': 'none', origin: ORIGIN },
      }),
      env,
    );
    assert.equal(topNavRes.status, 200);

    const badMethod = await handleApi(
      makeRequest('/api/me', { method: 'POST', slot: unnamedSlot }),
      env,
    );
    assert.equal(badMethod.status, 405);
    assert.equal(badMethod.headers.get('allow'), 'GET');
    assert.match((await readJson(badMethod)).data.error, /[\u4e00-\u9fff]/);
  } finally {
    mock.close();
  }
});

test('GET /api/me reports corrupt save_json without wiping or leaking slot/hash', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    const slot = crypto.randomUUID();
    const slotHash = expectedSlotHash(slot);
    mock.sqlite
      .prepare(
        'INSERT INTO players (slot_hash, pid, name, save_json, rev, created_at, updated_at) VALUES (?, ?, ?, ?, 2, 1, 1)',
      )
      .run(slotHash, 'p_0123456789abcdef01234567', '测试', '{broken-json');

    const res = await handleApi(makeRequest('/api/me', { slot }), env);
    assert.equal(res.status, 500);
    const { text, data } = await readJson(res);
    assert.equal(text.includes(slot), false);
    assert.equal(text.includes(slotHash), false);
    assert.match(data.error, /损坏/);

    const row = mock.sqlite
      .prepare('SELECT save_json, rev FROM players WHERE slot_hash = ?')
      .get(slotHash);
    assert.equal(row.save_json, '{broken-json');
    assert.equal(row.rev, 2);
  } finally {
    mock.close();
  }
});

test('same-origin, content-type, method, and missing DB protections', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  const slot = crypto.randomUUID();
  try {
    const noDb = await handleApi(makeRequest('/api/me'), {});
    assert.equal(noDb.status, 500);
    await readJson(noDb);

    for (const p of ['/api/unknown', '/index.html', '/api/room']) {
      const res = await handleApi(makeRequest(p), env);
      assert.equal(res.status, 404);
      await readJson(res);
    }

    for (const badOrigin of ['https://evil.example', 'null', 'not-a-url']) {
      const res = await handleApi(
        makeRequest('/api/me', { slot, headers: { origin: badOrigin } }),
        env,
      );
      assert.equal(res.status, 403);
      await readJson(res);
    }

    for (const badFetchSite of ['cross-site', 'same-site']) {
      const res = await handleApi(
        makeRequest('/api/me', { slot, headers: { 'sec-fetch-site': badFetchSite } }),
        env,
      );
      assert.equal(res.status, 403);
      await readJson(res);
    }

    const noneOnPost = await handleApi(
      makeRequest('/api/profile', {
        method: 'POST',
        slot,
        headers: { 'sec-fetch-site': 'none' },
        body: { name: '小智' },
      }),
      env,
    );
    assert.equal(noneOnPost.status, 403);
    await readJson(noneOnPost);

    const badType = await handleApi(
      makeRequest('/api/profile', {
        method: 'POST',
        slot,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: 'name=abc',
      }),
      env,
    );
    assert.equal(badType.status, 415);
    await readJson(badType);

    const badProfileMethod = await handleApi(makeRequest('/api/profile', { method: 'GET', slot }), env);
    assert.equal(badProfileMethod.status, 405);
    assert.equal(badProfileMethod.headers.get('allow'), 'POST');
    await readJson(badProfileMethod);

    const badSaveMethod = await handleApi(makeRequest('/api/save', { method: 'PUT', slot }), env);
    assert.equal(badSaveMethod.status, 405);
    assert.equal(badSaveMethod.headers.get('allow'), 'POST');
    await readJson(badSaveMethod);
  } finally {
    mock.close();
  }
});

test('POST /api/profile validates slot/nickname, supports create/update, and isolates slots', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    // Missing or invalid slot rejected even if platform user header is present
    for (const badSlot of [null, 'bad-uuid', '00000000-0000-0000-0000-000000000000']) {
      const res = await handleApi(
        makeRequest('/api/profile', {
          method: 'POST',
          slot: badSlot,
          headers: { 'oai-authenticated-user-id': 'ignored-user' },
          body: { name: '游客' },
        }),
        env,
      );
      assert.equal(res.status, 401);
      await readJson(res);
    }

    const slotA = crypto.randomUUID();
    const slotB = crypto.randomUUID();

    for (const invalidBody of [
      '',
      '{bad-json',
      '[]',
      'null',
      '123',
      { name: 123 },
      { name: '' },
      { name: '   ' },
      { name: 'a\nb' },
      { name: 'a\u202eb' },
      { name: '\u200b\u00a0' },
      { name: '字'.repeat(21) },
    ]) {
      const res = await handleApi(
        makeRequest('/api/profile', { method: 'POST', slot: slotA, body: invalidBody }),
        env,
      );
      assert.equal(res.status, 400, `Expected 400 for ${JSON.stringify(invalidBody)}`);
      assert.match((await readJson(res)).data.error, /[\u4e00-\u9fff]/);
    }

    const hugeProfile = await handleApi(
      makeRequest('/api/profile', {
        method: 'POST',
        slot: slotA,
        body: { name: 'a', pad: 'x'.repeat(5000) },
      }),
      env,
    );
    assert.equal(hugeProfile.status, 413);
    await readJson(hugeProfile);

    // Stream exceeding limit without Content-Length header
    const chunk = new TextEncoder().encode(JSON.stringify({ name: 'a', pad: 'x'.repeat(4500) }));
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(chunk.slice(0, 2048));
        controller.enqueue(chunk.slice(2048));
        controller.close();
      },
    });
    const streamHuge = await handleApi(
      makeRequest('/api/profile', { method: 'POST', slot: slotA, body: stream }),
      env,
    );
    assert.equal(streamHuge.status, 413);
    await readJson(streamHuge);

    // Initial profile create ignores spoofed body fields
    const okA1 = await handleApi(
      makeRequest('/api/profile', {
        method: 'POST',
        slot: slotA,
        headers: { 'oai-authenticated-user-id': 'shared-platform-id' },
        body: {
          name: '  清溪训练家😀  ',
          slot: slotB,
          slot_hash: expectedSlotHash(slotB),
          pid: 'p_spoof',
          rev: 99,
          save: { hacked: true },
        },
      }),
      env,
    );
    assert.equal(okA1.status, 200);
    const { data: dA1 } = await readJson(okA1);
    assert.equal(dA1.signedIn, true);
    assert.equal(dA1.name, '清溪训练家😀');
    assert.match(dA1.pid, /^p_[0-9a-f]{24}$/);

    // Different slot with identical platform user header stays strictly isolated
    const okB = await handleApi(
      makeRequest('/api/profile', {
        method: 'POST',
        slot: slotB,
        headers: { 'oai-authenticated-user-id': 'shared-platform-id' },
        body: { name: '小遥' },
      }),
      env,
    );
    assert.equal(okB.status, 200);
    const { data: dB } = await readJson(okB);
    assert.equal(dB.signedIn, true);
    assert.notEqual(dB.pid, dA1.pid);

    // Update name keeps same pid and save/rev untouched
    const twenty = '宝'.repeat(19) + '🔥';
    const okA2 = await handleApi(
      makeRequest('/api/profile', { method: 'POST', slot: slotA, body: { name: twenty } }),
      env,
    );
    assert.equal(okA2.status, 200);
    const { data: dA2 } = await readJson(okA2);
    assert.equal(dA2.signedIn, true);
    assert.equal(dA2.name, twenty);
    assert.equal(dA2.pid, dA1.pid);

    const meA = (await readJson(await handleApi(makeRequest('/api/me', { slot: slotA }), env))).data;
    assert.equal(meA.signedIn, true);
    assert.equal(meA.name, twenty);
    assert.equal(meA.save, null);
    assert.equal(meA.rev, 0);
  } finally {
    mock.close();
  }
});

test('POST /api/save requires named slot, enforces validation, size limit, optimistic lock, and isolation', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    // Missing slot -> 401
    const noSlot = await handleApi(
      makeRequest('/api/save', { method: 'POST', body: { save: { gold: 1 }, rev: 0 } }),
      env,
    );
    assert.equal(noSlot.status, 401);
    await readJson(noSlot);

    const slotA = crypto.randomUUID();
    const slotB = crypto.randomUUID();

    // Unnamed valid slot cannot write cloud save before /api/profile
    const unnamedSave = await handleApi(
      makeRequest('/api/save', { method: 'POST', slot: slotA, body: { save: { gold: 1 }, rev: 0 } }),
      env,
    );
    assert.equal(unnamedSave.status, 401);
    assert.match((await readJson(unnamedSave)).data.error, /昵称/);
    assert.equal(mock.sqlite.prepare('SELECT COUNT(*) AS c FROM players').get().c, 0);

    // Initialize both profiles
    await handleApi(makeRequest('/api/profile', { method: 'POST', slot: slotA, body: { name: '玩家A' } }), env);
    const profB = (
      await readJson(
        await handleApi(
          makeRequest('/api/profile', { method: 'POST', slot: slotB, body: { name: '玩家B' } }),
          env,
        ),
      )
    ).data;

    for (const invalidBody of [
      { save: null, rev: 0 },
      { save: [1, 2], rev: 0 },
      { save: 'text', rev: 0 },
      { save: { a: 1 }, rev: '0' },
      { save: { a: 1 }, rev: -1 },
      { save: { a: 1 }, rev: 0.5 },
      { save: { a: 1 }, rev: null },
      { save: { a: 1 } },
      { save: { a: 1 }, rev: Number.MAX_SAFE_INTEGER },
    ]) {
      const res = await handleApi(
        makeRequest('/api/save', { method: 'POST', slot: slotA, body: invalidBody }),
        env,
      );
      assert.equal(res.status, 400, `Expected 400 for ${JSON.stringify(invalidBody)}`);
      await readJson(res);
    }

    // Excessive nesting depth
    let deep = { leaf: 1 };
    for (let i = 0; i < 28; i += 1) deep = { n: deep };
    const deepRes = await handleApi(
      makeRequest('/api/save', { method: 'POST', slot: slotA, body: { save: deep, rev: 0 } }),
      env,
    );
    assert.equal(deepRes.status, 400);
    await readJson(deepRes);

    // Serialized save > 256 KiB but body < 288 KiB
    const overSave = await handleApi(
      makeRequest('/api/save', {
        method: 'POST',
        slot: slotA,
        body: { save: { blob: 'x'.repeat(256 * 1024) }, rev: 0 },
      }),
      env,
    );
    assert.equal(overSave.status, 413);
    await readJson(overSave);

    // Total body > 288 KiB
    const overBody = await handleApi(
      makeRequest('/api/save', {
        method: 'POST',
        slot: slotA,
        body: { save: { blob: 'x'.repeat(300 * 1024) }, rev: 0 },
      }),
      env,
    );
    assert.equal(overBody.status, 413);
    await readJson(overBody);

    // Stale rev=1 conflicts
    const stale = await handleApi(
      makeRequest('/api/save', { method: 'POST', slot: slotA, body: { save: { gold: 10 }, rev: 1 } }),
      env,
    );
    assert.equal(stale.status, 409);
    await readJson(stale);

    // First save rev=0 succeeds -> rev=1 (SQL-injection-like string stored safely)
    const note = "'; DROP TABLE players; --";
    const s1 = await handleApi(
      makeRequest('/api/save', {
        method: 'POST',
        slot: slotA,
        body: { save: { gold: 100, note, team: [{ id: 25, lv: 5 }] }, rev: 0 },
      }),
      env,
    );
    assert.equal(s1.status, 200);
    assert.deepEqual((await readJson(s1)).data, { rev: 1 });

    // Concurrent optimistic concurrency check: two writes at rev=1
    const [c1, c2] = await Promise.all([
      handleApi(
        makeRequest('/api/save', { method: 'POST', slot: slotA, body: { save: { gold: 201 }, rev: 1 } }),
        env,
      ),
      handleApi(
        makeRequest('/api/save', { method: 'POST', slot: slotA, body: { save: { gold: 202 }, rev: 1 } }),
        env,
      ),
    ]);
    assert.deepEqual([c1.status, c2.status].sort(), [200, 409]);
    const winnerRes = c1.status === 200 ? c1 : c2;
    const loserRes = c1.status === 200 ? c2 : c1;
    assert.deepEqual((await readJson(winnerRes)).data, { rev: 2 });
    assert.match((await readJson(loserRes)).data.error, /冲突/);

    // Slot B save isolated from slot A spoofing query/body
    const sB = await handleApi(
      makeRequest('/api/save', { method: 'POST', slot: slotB, body: { save: { gold: 777 }, rev: 0 } }),
      env,
    );
    assert.equal(sB.status, 200);

    const hashB = expectedSlotHash(slotB);
    const spoof = await handleApi(
      makeRequest(`/api/save?slot=${encodeURIComponent(slotB)}&pid=${profB.pid}`, {
        method: 'POST',
        slot: slotA,
        body: { save: { gold: 99999 }, rev: 2, slot: slotB, slot_hash: hashB, pid: profB.pid },
      }),
      env,
    );
    assert.equal(spoof.status, 200);

    const meA = (await readJson(await handleApi(makeRequest('/api/me', { slot: slotA }), env))).data;
    const meB = (await readJson(await handleApi(makeRequest('/api/me', { slot: slotB }), env))).data;
    assert.equal(meA.rev, 3);
    assert.equal(meA.save.gold, 99999);
    assert.equal(meB.rev, 1);
    assert.equal(meB.save.gold, 777);
    assert.notEqual(meA.pid, meB.pid);

    // Confirm parameterized SQL never interpolates raw slot, hash, or save text
    const hashA = expectedSlotHash(slotA);
    for (const q of mock.queries) {
      assert.equal(q.sql.includes(slotA), false);
      assert.equal(q.sql.includes(slotB), false);
      assert.equal(q.sql.includes(hashA), false);
      assert.equal(q.sql.includes(hashB), false);
      assert.equal(q.sql.includes(note), false);
      for (const b of q.bound) {
        if (typeof b === 'string') {
          assert.equal(b.includes(slotA), false);
          assert.equal(b.includes(slotB), false);
        }
      }
    }
  } finally {
    mock.close();
  }
});

test('/api/room/* guards slot, profile, origin, content-type, and handles missing rooms.mjs', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'r29s2-noroom-'));
  const mock = await createMockD1();
  const env = { DB: mock.db };
  const slot = crypto.randomUUID();
  try {
    const anon = await handleApi(
      makeRequest('/api/room/create', { method: 'POST', body: {} }),
      env,
    );
    assert.equal(anon.status, 401);
    await readJson(anon);

    const cross = await handleApi(
      makeRequest('/api/room/create', {
        method: 'POST',
        slot,
        headers: { origin: 'https://evil.example' },
        body: {},
      }),
      env,
    );
    assert.equal(cross.status, 403);
    await readJson(cross);

    const badType = await handleApi(
      makeRequest('/api/room/create', {
        method: 'POST',
        slot,
        headers: { 'content-type': 'text/plain' },
        body: '{}',
      }),
      env,
    );
    assert.equal(badType.status, 415);
    await readJson(badType);

    // Missing rooms.mjs -> 503
    const apiSrc = await fs.readFile(API_PATH, 'utf8');
    await fs.writeFile(path.join(tmpDir, 'api.mjs'), apiSrc, 'utf8');
    const isolated = await import(pathToFileURL(path.join(tmpDir, 'api.mjs')).href);
    const unavailable = await isolated.handleApi(
      makeRequest('/api/room/create', { method: 'POST', slot, body: {} }),
      env,
    );
    assert.equal(unavailable.status, 503);
    assert.match((await readJson(unavailable)).data.error, /未就绪/);

    // Unnamed valid slot rejected by /api/room/* when rooms.mjs exists
    const unnamed = await handleApi(
      makeRequest('/api/room/create', { method: 'POST', slot, body: {} }),
      env,
    );
    assert.equal(unnamed.status, 401);
    assert.match((await readJson(unnamed)).data.error, /昵称/);
  } finally {
    mock.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('/api/room/* strips X-Play-Slot and passes only {pid, name} to roomApi', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'r29s2-room-'));
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    const apiSrc = await fs.readFile(API_PATH, 'utf8');
    await fs.writeFile(path.join(tmpDir, 'api.mjs'), apiSrc, 'utf8');
    await fs.writeFile(
      path.join(tmpDir, 'rooms.mjs'),
      `export async function roomApi(request, env, player) {
        const url = new URL(request.url);
        if (url.pathname === '/api/room/html') {
          return new Response('<h1>bad</h1>', { status: 200, headers: { 'content-type': 'text/html' } });
        }
        const payload = await request.json();
        return new Response(JSON.stringify({
          path: url.pathname,
          hasDb: Boolean(env && env.DB),
          sawSlotHeader: request.headers.get('x-play-slot'),
          playerKeys: Object.keys(player).sort(),
          player,
          payload,
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }\n`,
      'utf8',
    );

    const isolated = await import(pathToFileURL(path.join(tmpDir, 'api.mjs')).href);
    const slot = crypto.randomUUID();
    const slotHash = expectedSlotHash(slot);
    const profileRes = await isolated.handleApi(
      makeRequest('/api/profile', { method: 'POST', slot, body: { name: '小霞' } }),
      env,
    );
    const { data: profile } = await readJson(profileRes);

    const roomRes = await isolated.handleApi(
      makeRequest('/api/room/create', { method: 'POST', slot, body: { hello: 'world' } }),
      env,
    );
    assert.equal(roomRes.status, 200);
    const { text, data } = await readJson(roomRes);
    assert.equal(text.includes(slot), false);
    assert.equal(text.includes(slotHash), false);
    assert.equal(data.path, '/api/room/create');
    assert.equal(data.hasDb, true);
    assert.equal(data.sawSlotHeader, null);
    assert.deepEqual(data.playerKeys, ['name', 'pid']);
    assert.deepEqual(data.player, { pid: profile.pid, name: '小霞' });
    assert.deepEqual(data.payload, { hello: 'world' });

    const htmlRes = await isolated.handleApi(
      makeRequest('/api/room/html', { method: 'POST', slot, body: {} }),
      env,
    );
    assert.equal(htmlRes.status, 502);
    await readJson(htmlRes);
  } finally {
    mock.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('/api/room/create integrates with sibling rooms.mjs without exposing slot/hash', async () => {
  const mock = await createMockD1();
  const env = { DB: mock.db };
  try {
    const roomsSql = await fs.readFile(new URL('./drizzle/0002_rooms.sql', import.meta.url), 'utf8');
    mock.sqlite.exec(roomsSql);

    const slot = crypto.randomUUID();
    const slotHash = expectedSlotHash(slot);
    const prof = (
      await readJson(
        await handleApi(
          makeRequest('/api/profile', { method: 'POST', slot, body: { name: '赤红' } }),
          env,
        ),
      )
    ).data;

    const res = await handleApi(
      makeRequest('/api/room/create', { method: 'POST', slot, body: {} }),
      env,
    );
    assert.equal(res.status, 200);
    const { text, data } = await readJson(res);
    assert.equal(text.includes(slot), false);
    assert.equal(text.includes(slotHash), false);
    assert.equal(typeof data.code, 'string');
    assert.equal(data.code.length, 6);
    assert.equal(data.host, prof.pid);
    assert.equal(data.players[0].pid, prof.pid);
    assert.equal(data.players[0].name, '赤红');
  } finally {
    mock.close();
  }
});
