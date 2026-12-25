import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { roomApi } from './rooms.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_PATH = path.join(__dirname, 'drizzle', '0002_rooms.sql');
const BASE_URL = 'https://poke-escape.test';

function stripSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
}

function assertSingleStatement(sql, allowDdl = false) {
  const cleaned = stripSqlComments(sql);
  assert.ok(cleaned.length > 0, 'SQL statement must not be empty');
  const withoutTrailingSemi = cleaned.endsWith(';') ? cleaned.slice(0, -1).trim() : cleaned;
  assert.ok(
    !withoutTrailingSemi.includes(';'),
    `D1 prepare() must receive strictly one SQL statement, got: ${sql}`
  );
  if (!allowDdl) {
    assert.ok(
      !/^\s*(CREATE|ALTER|DROP|PRAGMA)\b/i.test(withoutTrailingSemi),
      `Request-time SQL must not run DDL: ${sql}`
    );
  }
}

function splitMigration(sqlText) {
  return sqlText
    .split('--> statement-breakpoint')
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
}

function createD1FromSqlite(sqlite, { strictNoDdl = true, yieldBeforeExec = false, onPrepare = null } = {}) {
  const stats = { prepares: 0, batches: 0, statements: [] };

  function makePrepared(sql) {
    assertSingleStatement(sql, !strictNoDdl);
    stats.prepares += 1;
    stats.statements.push(sql);
    if (onPrepare) onPrepare(sql);

    const execStmt = (params, mode) => {
      const compiled = sqlite.prepare(sql);
      if (mode === 'first') {
        const row = compiled.get(...params) ?? null;
        return row;
      }
      if (mode === 'all' || /^\s*SELECT\b/i.test(stripSqlComments(sql))) {
        const rows = compiled.all(...params);
        return { success: true, results: rows, meta: { changes: 0 } };
      }
      const info = compiled.run(...params);
      return {
        success: true,
        results: [],
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    };

    const wrap = (params = []) => ({
      sql,
      params,
      bind(...nextParams) {
        return wrap(nextParams);
      },
      async run() {
        if (yieldBeforeExec) await Promise.resolve();
        return execStmt(params, 'run');
      },
      async all() {
        if (yieldBeforeExec) await Promise.resolve();
        return execStmt(params, 'all');
      },
      async first() {
        if (yieldBeforeExec) await Promise.resolve();
        return execStmt(params, 'first');
      },
    });

    return wrap([]);
  }

  return {
    stats,
    prepare(sql) {
      return makePrepared(sql);
    },
    async batch(statements) {
      stats.batches += 1;
      if (yieldBeforeExec) await Promise.resolve();
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = [];
        for (const s of statements) {
          const isSelect = /^\s*SELECT\b/i.test(stripSqlComments(s.sql));
          const compiled = sqlite.prepare(s.sql);
          if (isSelect) {
            out.push({ success: true, results: compiled.all(...s.params), meta: { changes: 0 } });
          } else {
            const info = compiled.run(...s.params);
            out.push({
              success: true,
              results: [],
              meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
            });
          }
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    },
  };
}

function setupDb(opts = {}) {
  const sqlite = new DatabaseSync(':memory:');
  const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  const statements = splitMigration(migrationSql);
  assert.ok(statements.length >= 6, 'Expected room migration statements');
  for (const s of statements) {
    assertSingleStatement(s, true);
    sqlite.exec(s);
  }
  const DB = createD1FromSqlite(sqlite, opts);
  return { sqlite, DB, migrationStatements: statements };
}

async function callRoom(DB, action, player, body, opts = {}) {
  const headers = {
    'content-type': 'application/json',
    origin: BASE_URL,
    ...(opts.headers || {}),
  };
  const method = opts.method || 'POST';
  const init = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = opts.rawBody !== undefined ? opts.rawBody : JSON.stringify(body ?? {});
  }
  const req = new Request(`${BASE_URL}${action.startsWith('/') ? action : `/api/room/${action}`}`, init);
  const res = await roomApi(req, opts.env !== undefined ? opts.env : { DB }, player);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('content-type') || '', /application\/json/);
  const json = await res.json();
  return { status: res.status, json, headers: res.headers };
}

test('migration uses --> statement-breakpoint, single statements, and is idempotent', () => {
  const sqlText = fs.readFileSync(MIGRATION_PATH, 'utf8');
  assert.ok(sqlText.includes('--> statement-breakpoint'));
  const { sqlite, migrationStatements } = setupDb();
  // Re-running migration must succeed cleanly (idempotent IF NOT EXISTS).
  for (const s of migrationStatements) {
    sqlite.exec(s);
  }
  const tables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((r) => r.name);
  assert.deepEqual(tables, ['room_events', 'room_players', 'rooms']);
  sqlite.close();
});

test('create, auth/origin/method/input guards, no-store, no leaked trusted ID', async () => {
  const { sqlite, DB } = setupDb();
  const leakedSecretId = 'oai-secret-user-9999';
  const host = { pid: 'pub_host', name: '  小智  ', userId: leakedSecretId, 'oai-authenticated-user-id': leakedSecretId };

  // Unauthenticated
  const unauth = await callRoom(DB, 'create', null, {});
  assert.equal(unauth.status, 401);
  assert.ok(typeof unauth.json.error === 'string' && unauth.json.error.length > 0);

  // Wrong method
  const getRes = await callRoom(DB, 'create', host, null, { method: 'GET' });
  assert.equal(getRes.status, 405);

  // Unknown route
  const notFound = await callRoom(DB, '/api/room/unknown', host, {});
  assert.equal(notFound.status, 404);

  // Cross-origin blocked
  const crossOrigin = await callRoom(DB, 'create', host, {}, { headers: { origin: 'https://evil.example' } });
  assert.equal(crossOrigin.status, 403);
  const crossSite = await callRoom(DB, 'create', host, {}, { headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(crossSite.status, 403);

  // Non-JSON content-type blocked
  const wrongCt = await callRoom(DB, 'create', host, {}, { headers: { 'content-type': 'text/plain' } });
  assert.equal(wrongCt.status, 415);

  // Invalid JSON
  const badJson = await callRoom(DB, 'create', host, null, { rawBody: '{broken' });
  assert.equal(badJson.status, 400);

  // Oversized body
  const bigBody = await callRoom(DB, 'create', host, { pad: 'x'.repeat(40 * 1024) });
  assert.equal(bigBody.status, 413);

  // Missing DB
  const noDb = await callRoom(DB, 'create', host, {}, { env: {} });
  assert.equal(noDb.status, 500);

  // Valid create
  const created = await callRoom(DB, 'create', host, {});
  assert.equal(created.status, 200);
  assert.match(created.json.code, /^[A-Z0-9]{6}$/);
  assert.equal(created.json.host, 'pub_host');
  assert.deepEqual(created.json.players, [{ pid: 'pub_host', name: '小智', state: null }]);
  assert.deepEqual(created.json.events, []);
  assert.equal(created.json.seq, 0);
  assert.ok(!JSON.stringify(created.json).includes(leakedSecretId));

  // Bad code
  const badCode = await callRoom(DB, 'join', host, { code: '123' });
  assert.equal(badCode.status, 400);

  // Reserved event type rejected
  const reserved = await callRoom(DB, 'sync', host, {
    code: created.json.code,
    events: [{ type: 'host', data: { hack: true } }],
  });
  assert.equal(reserved.status, 400);

  // Oversized state rejected
  const bigState = await callRoom(DB, 'sync', host, {
    code: created.json.code,
    state: { blob: 'a'.repeat(5000) },
  });
  assert.equal(bigState.status, 413);

  // Invalid state / since
  assert.equal((await callRoom(DB, 'sync', host, { code: created.json.code, state: [1, 2] })).status, 400);
  assert.equal((await callRoom(DB, 'sync', host, { code: created.json.code, since: -1 })).status, 400);

  // Oversized event data
  const bigEv = await callRoom(DB, 'sync', host, {
    code: created.json.code,
    events: [{ type: 'chat', data: { text: 'b'.repeat(2500) } }],
  });
  assert.equal(bigEv.status, 413);

  // Ensure no DDL ever ran in any request
  assert.ok(DB.stats.prepares > 0);
  sqlite.close();
});

test('concurrent join enforces max 4 players and idempotent reconnect', async () => {
  const { sqlite, DB } = setupDb({ yieldBeforeExec: true });
  const host = { pid: 'p0', name: '房主' };
  const created = await callRoom(DB, 'create', host, {});
  const code = created.json.code;

  // 6 players race to join a room that has 3 remaining slots.
  const racers = Array.from({ length: 6 }, (_, i) => ({ pid: `p${i + 1}`, name: `玩家${i + 1}` }));
  const results = await Promise.all(racers.map((p) => callRoom(DB, 'join', p, { code })));

  const ok = results.filter((r) => r.status === 200);
  const full = results.filter((r) => r.status === 409);
  assert.equal(ok.length, 3, 'Strictly 3 joiners must succeed');
  assert.equal(full.length, 3, 'Strictly 3 joiners must get 409 full');

  const countRow = sqlite.prepare('SELECT COUNT(*) AS c FROM room_players WHERE code = ?').get(code);
  assert.equal(Number(countRow.c), 4);

  const poll = await callRoom(DB, 'sync', host, { code, since: 0 });
  assert.equal(poll.status, 200);
  assert.equal(poll.json.host, 'p0');
  assert.equal(poll.json.players.length, 4);
  assert.equal(poll.json.seq, 3);
  assert.deepEqual(
    poll.json.events.map((e) => e.seq),
    [1, 2, 3]
  );
  assert.ok(poll.json.events.every((e) => e.type === 'join'));

  // Reconnect by an existing member works even when room is 4/4 full, and does not emit duplicate join event.
  const winnerPid = poll.json.players[1].pid;
  const reconnect = await callRoom(DB, 'join', { pid: winnerPid, name: '重连改名' }, { code });
  assert.equal(reconnect.status, 200);
  assert.equal(reconnect.json.players.length, 4);
  assert.equal(reconnect.json.seq, 3);
  assert.equal(reconnect.json.players.find((p) => p.pid === winnerPid).name, '重连改名');

  // Outsider still rejected when trying to sync or leave.
  const outsider = { pid: 'outsider', name: '路人' };
  assert.equal((await callRoom(DB, 'sync', outsider, { code })).status, 403);
  assert.equal((await callRoom(DB, 'leave', outsider, { code })).status, 403);

  sqlite.close();
});

test('concurrent events stay strictly ordered, gapless, incremental, and paginated', async () => {
  const { sqlite, DB } = setupDb({ yieldBeforeExec: true });
  const players = [
    { pid: 'pA', name: '甲' },
    { pid: 'pB', name: '乙' },
    { pid: 'pC', name: '丙' },
    { pid: 'pD', name: '丁' },
  ];
  const created = await callRoom(DB, 'create', players[0], {});
  const code = created.json.code;
  for (const p of players.slice(1)) {
    const r = await callRoom(DB, 'join', p, { code });
    assert.equal(r.status, 200);
  }
  const baseSeq = 3; // 3 join events

  // Concurrent event bursts from all 4 players simultaneously.
  const syncResults = await Promise.all(
    players.map((p, idx) =>
      callRoom(DB, 'sync', p, {
        code,
        state: { x: idx * 32, y: 64 },
        since: baseSeq,
        events: Array.from({ length: 5 }, (_, k) => ({
          type: 'move',
          data: { who: p.pid, step: k },
        })),
      })
    )
  );
  assert.ok(syncResults.every((r) => r.status === 200));

  const full = await callRoom(DB, 'sync', players[0], { code, since: baseSeq });
  assert.equal(full.status, 200);
  assert.equal(full.json.events.length, 20);
  assert.equal(full.json.seq, baseSeq + 20);
  assert.deepEqual(
    full.json.events.map((e) => e.seq),
    Array.from({ length: 20 }, (_, i) => baseSeq + 1 + i)
  );

  // Within each player's batch, step order 0..4 must remain strictly preserved.
  for (const p of players) {
    const mine = full.json.events.filter((e) => e.pid === p.pid);
    assert.deepEqual(
      mine.map((e) => e.data.step),
      [0, 1, 2, 3, 4]
    );
  }

  // Omitting state preserves existing state; null clears it; pure poll returns empty incremental events.
  const purePoll = await callRoom(DB, 'sync', players[1], { code, since: full.json.seq });
  assert.equal(purePoll.status, 200);
  assert.deepEqual(purePoll.json.events, []);
  assert.equal(purePoll.json.seq, full.json.seq);
  assert.deepEqual(purePoll.json.players.find((p) => p.pid === 'pB').state, { x: 32, y: 64 });

  const cleared = await callRoom(DB, 'sync', players[1], { code, state: null, since: full.json.seq });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.players.find((p) => p.pid === 'pB').state, null);

  // Pagination: push 120 more events in chunks of 20 (6 requests), then drain from old cursor.
  for (let round = 0; round < 6; round++) {
    const r = await callRoom(DB, 'sync', players[0], {
      code,
      events: Array.from({ length: 20 }, (_, k) => ({ type: 'tick', data: { n: round * 20 + k } })),
    });
    assert.equal(r.status, 200);
  }
  const page1 = await callRoom(DB, 'sync', players[2], { code, since: full.json.seq });
  assert.equal(page1.json.events.length, 100);
  assert.equal(page1.json.seq, full.json.seq + 100);
  const page2 = await callRoom(DB, 'sync', players[2], { code, since: page1.json.seq });
  assert.equal(page2.json.events.length, 20);
  assert.equal(page2.json.seq, full.json.seq + 120);
  const drained = [...page1.json.events, ...page2.json.events];
  assert.deepEqual(
    drained.map((e) => e.data.n),
    Array.from({ length: 120 }, (_, i) => i)
  );

  // Fresh join with omitted since returns latest window capped at 100 and current seq.
  const rejoin = await callRoom(DB, 'join', players[2], { code });
  assert.equal(rejoin.status, 200);
  assert.equal(rejoin.json.events.length, 100);
  assert.equal(rejoin.json.seq, full.json.seq + 120);
  assert.equal(rejoin.json.events[0].seq, rejoin.json.seq - 99);
  assert.equal(rejoin.json.events[99].seq, rejoin.json.seq);

  sqlite.close();
});

test('leave transfers host, rejects departed member, dissolves cleanly, handles concurrent leave', async () => {
  const { sqlite, DB } = setupDb({ yieldBeforeExec: true });
  const a = { pid: 'p1', name: 'A' };
  const b = { pid: 'p2', name: 'B' };
  const c = { pid: 'p3', name: 'C' };

  const created = await callRoom(DB, 'create', a, {});
  const code = created.json.code;
  await callRoom(DB, 'join', b, { code });
  await callRoom(DB, 'join', c, { code });

  // Host A leaves -> host transfers to B, leave + host events emitted in order.
  const hostLeave = await callRoom(DB, 'leave', a, { code, since: 0 });
  assert.equal(hostLeave.status, 200);
  assert.equal(hostLeave.json.host, 'p2');
  assert.deepEqual(
    hostLeave.json.players.map((p) => p.pid),
    ['p2', 'p3']
  );
  const tailEvents = hostLeave.json.events.slice(-2);
  assert.equal(tailEvents[0].type, 'leave');
  assert.equal(tailEvents[0].pid, 'p1');
  assert.equal(tailEvents[1].type, 'host');
  assert.deepEqual(tailEvents[1].data, { host: 'p2' });
  assert.equal(tailEvents[1].seq, tailEvents[0].seq + 1);

  // Departed host can no longer sync or leave again.
  assert.equal((await callRoom(DB, 'sync', a, { code })).status, 403);
  assert.equal((await callRoom(DB, 'leave', a, { code })).status, 403);

  // B and C leave concurrently -> room fully dissolves with zero orphan rows.
  const [lb, lc] = await Promise.all([
    callRoom(DB, 'leave', b, { code }),
    callRoom(DB, 'leave', c, { code }),
  ]);
  assert.equal(lb.status, 200);
  assert.equal(lc.status, 200);
  assert.equal(Number(sqlite.prepare('SELECT COUNT(*) AS c FROM rooms WHERE code = ?').get(code).c), 0);
  assert.equal(Number(sqlite.prepare('SELECT COUNT(*) AS c FROM room_players WHERE code = ?').get(code).c), 0);
  assert.equal(Number(sqlite.prepare('SELECT COUNT(*) AS c FROM room_events WHERE code = ?').get(code).c), 0);

  // Dissolved room returns 404.
  assert.equal((await callRoom(DB, 'join', a, { code })).status, 404);
  assert.equal((await callRoom(DB, 'sync', b, { code })).status, 404);
  assert.equal((await callRoom(DB, 'leave', c, { code })).status, 404);

  sqlite.close();
});

test('room expiry, offline tolerance, room isolation, and create code collision retry', async () => {
  const { sqlite, DB } = setupDb();
  const realNow = Date.now;
  let fakeNow = 1_700_000_000_000;
  Date.now = () => fakeNow;

  try {
    const p1 = { pid: 'u1', name: '一' };
    const p2 = { pid: 'u2', name: '二' };
    const p3 = { pid: 'u3', name: '三' };

    const r1 = await callRoom(DB, 'create', p1, {});
    const r2 = await callRoom(DB, 'create', p3, {});
    assert.notEqual(r1.json.code, r2.json.code);
    await callRoom(DB, 'join', p2, { code: r1.json.code });

    // Room isolation: p3 cannot read/write r1.
    assert.equal((await callRoom(DB, 'sync', p3, { code: r1.json.code })).status, 403);

    // Offline tolerance: p2 stays quiet for 30 minutes while p1 keeps room active.
    fakeNow += 30 * 60 * 1000;
    const alive = await callRoom(DB, 'sync', p1, {
      code: r1.json.code,
      events: [{ type: 'ping', data: { ok: true } }],
    });
    assert.equal(alive.status, 200);
    assert.equal(alive.json.players.length, 2);

    const p2Back = await callRoom(DB, 'sync', p2, { code: r1.json.code, since: 1 });
    assert.equal(p2Back.status, 200);
    assert.equal(p2Back.json.events.length, 1);
    assert.equal(p2Back.json.events[0].type, 'ping');

    // Expire r1 after >2 hours idle; r1 becomes 404 and is purged on next create.
    fakeNow += 2 * 60 * 60 * 1000 + 1;
    assert.equal((await callRoom(DB, 'sync', p1, { code: r1.json.code })).status, 404);
    assert.equal((await callRoom(DB, 'join', p3, { code: r1.json.code })).status, 404);
    assert.equal((await callRoom(DB, 'leave', p1, { code: r1.json.code })).status, 404);

    // Trigger opportunistic cleanup via create.
    const r3 = await callRoom(DB, 'create', p1, {});
    assert.equal(r3.status, 200);
    assert.equal(
      Number(sqlite.prepare('SELECT COUNT(*) AS c FROM rooms WHERE code = ?').get(r1.json.code).c),
      0
    );
    assert.equal(
      Number(sqlite.prepare('SELECT COUNT(*) AS c FROM room_players WHERE code = ?').get(r1.json.code).c),
      0
    );
    assert.equal(
      Number(sqlite.prepare('SELECT COUNT(*) AS c FROM room_events WHERE code = ?').get(r1.json.code).c),
      0
    );

    // Force code collision once during create to verify retry succeeds.
    const origGetRandomValues = crypto.getRandomValues.bind(crypto);
    let calls = 0;
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const existingBytes = Array.from(r3.json.code).map((ch) => alphabet.indexOf(ch));
    crypto.getRandomValues = (arr) => {
      calls += 1;
      if (calls === 1) {
        arr.set(existingBytes);
        return arr;
      }
      arr.set([1, 2, 3, 4, 5, 6]);
      return arr;
    };
    try {
      const r4 = await callRoom(DB, 'create', p2, {});
      assert.equal(r4.status, 200);
      assert.equal(calls, 2);
      assert.notEqual(r4.json.code, r3.json.code);
    } finally {
      crypto.getRandomValues = origGetRandomValues;
    }
  } finally {
    Date.now = realNow;
    sqlite.close();
  }
});

test('non-host leave, solo dissolve, slot reuse, lowercase code, falsy event data, and event retention', async () => {
  const { sqlite, DB } = setupDb();
  const p1 = { pid: 's1', name: '甲' };
  const p2 = { pid: 's2', name: '乙' };
  const p3 = { pid: 's3', name: '丙' };
  const p4 = { pid: 's4', name: '丁' };
  const p5 = { pid: 's5', name: '戊' };

  // Empty body create without content-type header
  const bareReq = new Request(`${BASE_URL}/api/room/create`, {
    method: 'POST',
    headers: { origin: BASE_URL },
  });
  const bareRes = await roomApi(bareReq, { DB }, p1);
  assert.equal(bareRes.status, 200);
  const solo = await bareRes.json();
  // Solo host leave immediately dissolves room.
  const soloLeave = await callRoom(DB, 'leave', p1, { code: solo.code.toLowerCase() });
  assert.equal(soloLeave.status, 200);
  assert.deepEqual(soloLeave.json, { code: solo.code, host: null, players: [], events: [], seq: 0 });
  assert.equal(Number(sqlite.prepare('SELECT COUNT(*) AS c FROM rooms WHERE code = ?').get(solo.code).c), 0);

  // Fill to 4, non-host leaves (host unchanged, no host event), 5th player reuses freed slot.
  const created = await callRoom(DB, 'create', p1, {});
  const code = created.json.code;
  for (const p of [p2, p3, p4]) {
    assert.equal((await callRoom(DB, 'join', p, { code: code.toLowerCase() })).status, 200);
  }
  assert.equal((await callRoom(DB, 'join', p5, { code })).status, 409);

  const nonHostLeave = await callRoom(DB, 'leave', p2, { code, since: 0 });
  assert.equal(nonHostLeave.status, 200);
  assert.equal(nonHostLeave.json.host, 's1');
  assert.deepEqual(
    nonHostLeave.json.players.map((p) => p.pid),
    ['s1', 's3', 's4']
  );
  assert.equal(nonHostLeave.json.events[nonHostLeave.json.events.length - 1].type, 'leave');
  assert.ok(!nonHostLeave.json.events.some((e) => e.type === 'host'));

  const reused = await callRoom(DB, 'join', p5, { code });
  assert.equal(reused.status, 200);
  assert.equal(reused.json.players.length, 4);

  // Falsy event payloads preserve value accurately.
  const falsy = await callRoom(DB, 'sync', p1, {
    code,
    since: reused.json.seq,
    events: [
      { type: 'num', data: 0 },
      { type: 'bool', data: false },
      { type: 'str', data: '' },
      { type: 'nil', data: null },
    ],
  });
  assert.equal(falsy.status, 200);
  assert.deepEqual(
    falsy.json.events.map((e) => e.data),
    [0, false, '', null]
  );

  // Push >300 events to trigger retention pruning without breaking monotonic seq.
  for (let i = 0; i < 16; i++) {
    const r = await callRoom(DB, 'sync', p1, {
      code,
      events: Array.from({ length: 20 }, (_, k) => ({ type: 'bulk', data: i * 20 + k })),
    });
    assert.equal(r.status, 200);
  }
  const retainedCount = Number(
    sqlite.prepare('SELECT COUNT(*) AS c FROM room_events WHERE code = ?').get(code).c
  );
  assert.equal(retainedCount, 300);
  const maxSeqRow = sqlite.prepare('SELECT seq FROM rooms WHERE code = ?').get(code);
  const minEvRow = sqlite.prepare('SELECT MIN(seq) AS m, MAX(seq) AS x FROM room_events WHERE code = ?').get(code);
  assert.equal(Number(minEvRow.x), Number(maxSeqRow.seq));
  assert.equal(Number(minEvRow.m), Number(maxSeqRow.seq) - 299);

  // Host leaves -> transfers to p3 (join_order=3, skipping departed p2 and ahead of p4/p5), even after pruning.
  const afterPruneLeave = await callRoom(DB, 'leave', p1, { code, since: Number(maxSeqRow.seq) });
  assert.equal(afterPruneLeave.status, 200);
  assert.equal(afterPruneLeave.json.host, 's3');
  assert.deepEqual(
    afterPruneLeave.json.events.map((e) => e.type),
    ['leave', 'host']
  );
  assert.deepEqual(afterPruneLeave.json.events[1].data, { host: 's3' });

  sqlite.close();
});
