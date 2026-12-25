import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { handleApi } from './api.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = [
  path.join(__dirname, 'drizzle', '0001_players.sql'),
  path.join(__dirname, 'drizzle', '0002_rooms.sql'),
  path.join(__dirname, 'drizzle', '0003_trade.sql'),
];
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

function createD1FromSqlite(sqlite, { strictNoDdl = true, yieldBeforeExec = false } = {}) {
  const stats = { prepares: 0, batches: 0, rollbacks: 0 };

  function makePrepared(sql) {
    assertSingleStatement(sql, !strictNoDdl);
    stats.prepares += 1;

    const execStmt = (params, mode) => {
      const compiled = sqlite.prepare(sql);
      if (mode === 'first') {
        return compiled.get(...params) ?? null;
      }
      if (mode === 'all' || /^\s*SELECT\b/i.test(stripSqlComments(sql))) {
        return { success: true, results: compiled.all(...params), meta: { changes: 0 } };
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
        stats.rollbacks += 1;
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

function setupFullDb(opts = {}) {
  const sqlite = new DatabaseSync(':memory:');
  const allStatements = [];
  for (const migPath of MIGRATIONS) {
    const text = fs.readFileSync(migPath, 'utf8');
    if (migPath.endsWith('0003_trade.sql')) {
      assert.ok(text.includes('--> statement-breakpoint'));
    }
    const stmts = splitMigration(text);
    for (const s of stmts) {
      assertSingleStatement(s, true);
      sqlite.exec(s);
      allStatements.push(s);
    }
  }
  const DB = createD1FromSqlite(sqlite, opts);
  return { sqlite, DB, allStatements };
}

async function apiCall(DB, pathname, slot, { method = 'POST', body = undefined } = {}) {
  const headers = {
    origin: BASE_URL,
    'sec-fetch-site': 'same-origin',
  };
  if (slot) headers['x-play-slot'] = slot;
  const init = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body ?? {});
  }
  const req = new Request(`${BASE_URL}${pathname}`, init);
  const res = await handleApi(req, { DB });
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('content-type') || '', /application\/json/);
  const json = await res.json();
  return { status: res.status, json };
}

async function setupPlayer(DB, slot, name, save) {
  const prof = await apiCall(DB, '/api/profile', slot, { body: { name } });
  assert.equal(prof.status, 200);
  if (save !== null) {
    const saved = await apiCall(DB, '/api/save', slot, { body: { save, rev: 0 } });
    assert.equal(saved.status, 200);
    return { slot, pid: prof.json.pid, name: prof.json.name, rev: saved.json.rev };
  }
  return { slot, pid: prof.json.pid, name: prof.json.name, rev: 0 };
}

function makeSave(stash, extra = {}) {
  return {
    gold: 120,
    night: false,
    stash: { ball: 0, great: 0, potion: 0, herb: 0, berry: 0, gem: 0, relic: 0, scroll: 1, ...stash },
    bag: { ball: 1 },
    team: [{ id: 0, name: '小火龙', level: 5, hp: 50, maxHp: 50 }],
    ...extra,
  };
}

const SLOT_A = '11111111-1111-4111-8111-111111111111';
const SLOT_B = '22222222-2222-4222-8222-222222222222';
const SLOT_C = '33333333-3333-4333-8333-333333333333';

test('0003_trade.sql migration uses statement-breakpoint, single statements, and is idempotent', () => {
  const { sqlite } = setupFullDb();
  const tradeSql = fs.readFileSync(MIGRATIONS[2], 'utf8');
  for (const s of splitMigration(tradeSql)) {
    sqlite.exec(s);
  }
  const tables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((r) => r.name);
  assert.deepEqual(tables, ['players', 'room_events', 'room_players', 'room_trades', 'rooms', 'trade_settlements']);
  sqlite.close();
});

test('two-way trade end-to-end via handleApi: propose -> status -> accept, atomic rev bump, old save rejected, no secret leak', async () => {
  const { sqlite, DB } = setupFullDb();
  const a = await setupPlayer(DB, SLOT_A, '甲', makeSave({ ball: 6, gem: 1, scroll: 2 }, { gold: 500 }));
  const b = await setupPlayer(DB, SLOT_B, '乙', makeSave({ ball: 1, gem: 3, relic: 1, scroll: 1 }, { gold: 300 }));

  const created = await apiCall(DB, '/api/room/create', a.slot, { body: {} });
  assert.equal(created.status, 200);
  const code = created.json.code;
  assert.equal((await apiCall(DB, '/api/room/join', b.slot, { body: { code } })).status, 200);

  // Initially status returns { trade: null }.
  const emptyStatus = await apiCall(DB, '/api/room/trade', a.slot, { body: { code, action: 'status' } });
  assert.equal(emptyStatus.status, 200);
  assert.deepEqual(emptyStatus.json, { trade: null });

  // A proposes 2 ball + 0 great (zero normalized out) for 1 gem.
  const prop = await apiCall(DB, '/api/room/trade', a.slot, {
    body: {
      code,
      action: 'propose',
      to: b.pid,
      give: { ball: 2, great: 0 },
      want: { gem: 1 },
    },
  });
  assert.equal(prop.status, 200);
  const t = prop.json.trade;
  assert.ok(t && /^tr_[0-9a-f]{24}$/.test(t.id));
  assert.deepEqual(t, {
    id: t.id,
    from: a.pid,
    to: b.pid,
    give: { ball: 2 },
    want: { gem: 1 },
    status: 'pending',
  });
  assert.ok(!JSON.stringify(prop.json).includes(SLOT_A));
  assert.ok(!JSON.stringify(prop.json).includes(SLOT_B));

  // Both A and B see the pending trade via status without tradeId.
  const statusA = await apiCall(DB, '/api/room/trade', a.slot, { body: { code, action: 'status' } });
  const statusB = await apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'status' } });
  assert.deepEqual(statusA.json, { trade: t });
  assert.deepEqual(statusB.json, { trade: t });

  // Proposing a second trade while pending is blocked (must cancel to re-price).
  const dupProp = await apiCall(DB, '/api/room/trade', a.slot, {
    body: { code, action: 'propose', to: b.pid, give: { ball: 1 }, want: {} },
  });
  assert.equal(dupProp.status, 409);

  // Initiator cannot accept their own trade.
  const selfAccept = await apiCall(DB, '/api/room/trade', a.slot, {
    body: { code, action: 'accept', tradeId: t.id },
  });
  assert.equal(selfAccept.status, 403);

  // Recipient accepts -> atomic settlement updates both stashes & bumps both revs, preserves unrelated fields.
  const accepted = await apiCall(DB, '/api/room/trade', b.slot, {
    body: { code, action: 'accept', tradeId: t.id },
  });
  assert.equal(accepted.status, 200);
  assert.deepEqual(accepted.json, { trade: { ...t, status: 'done' } });

  const meA = await apiCall(DB, '/api/me', a.slot, { method: 'GET' });
  const meB = await apiCall(DB, '/api/me', b.slot, { method: 'GET' });
  assert.equal(meA.json.rev, a.rev + 1);
  assert.equal(meB.json.rev, b.rev + 1);
  assert.equal(meA.json.save.gold, 500);
  assert.equal(meB.json.save.gold, 300);
  assert.equal(meA.json.save.stash.scroll, 2);
  assert.equal(meB.json.save.stash.scroll, 1);
  assert.equal(meA.json.save.stash.ball, 4);
  assert.equal(meA.json.save.stash.gem, 2);
  assert.equal(meB.json.save.stash.ball, 3);
  assert.equal(meB.json.save.stash.gem, 2);

  // Pre-trade save upload with old rev MUST fail with 409 so trade cannot be overwritten.
  const staleUpload = await apiCall(DB, '/api/save', a.slot, {
    body: { save: makeSave({ ball: 6, gem: 1 }), rev: a.rev },
  });
  assert.equal(staleUpload.status, 409);

  // Idempotent replay of accept returns done without deducting again.
  const replay = await apiCall(DB, '/api/room/trade', b.slot, {
    body: { code, action: 'accept', tradeId: t.id },
  });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.json, { trade: { ...t, status: 'done' } });
  const meAAfter = await apiCall(DB, '/api/me', a.slot, { method: 'GET' });
  const meBAfter = await apiCall(DB, '/api/me', b.slot, { method: 'GET' });
  assert.equal(meAAfter.json.rev, a.rev + 1);
  assert.equal(meBAfter.json.rev, b.rev + 1);
  assert.equal(meAAfter.json.save.stash.ball, 4);
  assert.equal(meBAfter.json.save.stash.ball, 3);

  // Cannot cancel completed trade.
  const lateCancel = await apiCall(DB, '/api/room/trade', a.slot, {
    body: { code, action: 'cancel', tradeId: t.id },
  });
  assert.equal(lateCancel.status, 409);

  // Room event stream contains ordered trade events.
  const sync = await apiCall(DB, '/api/room/sync', a.slot, { body: { code, since: 0 } });
  const tradeEvents = sync.json.events.filter((e) => e.type === 'trade');
  assert.deepEqual(
    tradeEvents.map((e) => e.data.status),
    ['pending', 'done']
  );

  sqlite.close();
});

test('one-way gift, whitelist enforcement, empty/self/stock/room-isolation checks', async () => {
  const { sqlite, DB } = setupFullDb();
  const a = await setupPlayer(DB, SLOT_A, '甲', makeSave({ herb: 2, berry: 3, potion: 4, relic: 1, scroll: 2 }));
  const b = await setupPlayer(DB, SLOT_B, '乙', makeSave({}));
  const c = await setupPlayer(DB, SLOT_C, '丙', makeSave({ ball: 5 }));

  const r1 = await apiCall(DB, '/api/room/create', a.slot, { body: {} });
  const code = r1.json.code;
  await apiCall(DB, '/api/room/join', b.slot, { body: { code } });

  // Disallowed items (scroll, key, ballbox, unknown) rejected.
  for (const badItem of ['scroll', 'key', 'ballbox', 'gold', '__proto__']) {
    const res = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { [badItem]: 1 }, want: {} },
    });
    assert.equal(res.status, 400, `Expected 400 for disallowed item ${badItem}`);
  }

  // Invalid quantities rejected.
  for (const badQty of [-1, 1.5, '2', 1000, null]) {
    const res = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { herb: badQty }, want: {} },
    });
    assert.equal(res.status, 400);
  }

  // Both empty rejected (including all zeros).
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { herb: 0 }, want: {} },
    })).status,
    400
  );

  // Self trade rejected.
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: a.pid, give: { herb: 1 }, want: {} },
    })).status,
    400
  );

  // Target not in room rejected.
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: c.pid, give: { herb: 1 }, want: {} },
    })).status,
    403
  );

  // Insufficient stock rejected (initiator and recipient).
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { herb: 9 }, want: {} },
    })).status,
    409
  );
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { herb: 1 }, want: { relic: 1 } },
    })).status,
    409
  );

  // One-way gift succeeds cleanly (want omitted -> {}).
  const gift = await apiCall(DB, '/api/room/trade', a.slot, {
    body: { code, action: 'propose', to: b.pid, give: { herb: 2, berry: 1, potion: 1, relic: 1 } },
  });
  assert.equal(gift.status, 200);
  assert.deepEqual(gift.json.trade.want, {});

  // Third player C (even after joining room) cannot read, accept, or cancel A<->B trade.
  await apiCall(DB, '/api/room/join', c.slot, { body: { code } });
  const tid = gift.json.trade.id;
  assert.equal((await apiCall(DB, '/api/room/trade', c.slot, { body: { code, action: 'status', tradeId: tid } })).status, 403);
  assert.equal((await apiCall(DB, '/api/room/trade', c.slot, { body: { code, action: 'accept', tradeId: tid } })).status, 403);
  assert.equal((await apiCall(DB, '/api/room/trade', c.slot, { body: { code, action: 'cancel', tradeId: tid } })).status, 403);

  // Wrong room code cannot access trade (non-member gets 403; even after joining otherRoom gets 404).
  const otherRoom = await apiCall(DB, '/api/room/create', c.slot, { body: {} });
  assert.equal(
    (await apiCall(DB, '/api/room/trade', b.slot, { body: { code: otherRoom.json.code, action: 'status', tradeId: tid } })).status,
    403
  );
  await apiCall(DB, '/api/room/join', b.slot, { body: { code: otherRoom.json.code } });
  assert.equal(
    (await apiCall(DB, '/api/room/trade', b.slot, { body: { code: otherRoom.json.code, action: 'status', tradeId: tid } })).status,
    404
  );

  const acceptGift = await apiCall(DB, '/api/room/trade', b.slot, {
    body: { code, action: 'accept', tradeId: tid },
  });
  assert.equal(acceptGift.status, 200);
  const meA = await apiCall(DB, '/api/me', a.slot, { method: 'GET' });
  const meB = await apiCall(DB, '/api/me', b.slot, { method: 'GET' });
  assert.equal(meA.json.save.stash.herb, 0);
  assert.equal(meA.json.save.stash.relic, 0);
  assert.equal(meB.json.save.stash.herb, 2);
  assert.equal(meB.json.save.stash.berry, 1);
  assert.equal(meB.json.save.stash.potion, 1);
  assert.equal(meB.json.save.stash.relic, 1);

  sqlite.close();
});

test('concurrent accept replay, cancel-to-reprice, expiry, stale rev, and leave abort', async () => {
  const { sqlite, DB } = setupFullDb({ yieldBeforeExec: true });
  const realNow = Date.now;
  let fakeNow = 1_700_100_000_000;
  Date.now = () => fakeNow;

  try {
    const a = await setupPlayer(DB, SLOT_A, '甲', makeSave({ ball: 10, gem: 2 }));
    const b = await setupPlayer(DB, SLOT_B, '乙', makeSave({ great: 5, gem: 2 }));

    const created = await apiCall(DB, '/api/room/create', a.slot, { body: {} });
    const code = created.json.code;
    await apiCall(DB, '/api/room/join', b.slot, { body: { code } });

    // 1. Concurrent double accept settles strictly once (idempotent, zero double deduction).
    const p1 = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { ball: 3 }, want: { great: 2 } },
    });
    const t1 = p1.json.trade.id;
    const [acc1, acc2] = await Promise.all([
      apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'accept', tradeId: t1 } }),
      apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'accept', tradeId: t1 } }),
    ]);
    assert.equal(acc1.status, 200);
    assert.equal(acc2.status, 200);
    assert.equal(acc1.json.trade.status, 'done');
    assert.equal(acc2.json.trade.status, 'done');

    let meA = await apiCall(DB, '/api/me', a.slot, { method: 'GET' });
    let meB = await apiCall(DB, '/api/me', b.slot, { method: 'GET' });
    assert.equal(meA.json.rev, a.rev + 1);
    assert.equal(meB.json.rev, b.rev + 1);
    assert.equal(meA.json.save.stash.ball, 7);
    assert.equal(meA.json.save.stash.great, 2);
    assert.equal(meB.json.save.stash.ball, 3);
    assert.equal(meB.json.save.stash.great, 3);

    // 2. Cancel then re-propose new price (idempotent double cancel).
    const p2 = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { ball: 2 }, want: { gem: 1 } },
    });
    const t2 = p2.json.trade.id;
    const c1 = await apiCall(DB, '/api/room/trade', a.slot, { body: { code, action: 'cancel', tradeId: t2 } });
    const c2 = await apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'cancel', tradeId: t2 } });
    assert.equal(c1.status, 200);
    assert.equal(c2.status, 200);
    assert.equal(c1.json.trade.status, 'cancelled');
    assert.equal(c2.json.trade.status, 'cancelled');
    assert.equal((await apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'accept', tradeId: t2 } })).status, 409);

    // 3. Expiry cancels pending trade and frees slot for a new proposal.
    const p3 = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { ball: 1 }, want: {} },
    });
    const t3 = p3.json.trade.id;
    fakeNow += 5 * 60 * 1000 + 1;
    const expAccept = await apiCall(DB, '/api/room/trade', b.slot, {
      body: { code, action: 'accept', tradeId: t3 },
    });
    assert.equal(expAccept.status, 409);
    const expStatus = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'status', tradeId: t3 },
    });
    assert.equal(expStatus.json.trade.status, 'cancelled');
    assert.equal((await apiCall(DB, '/api/room/trade', a.slot, { body: { code, action: 'status' } })).json.trade, null);

    // 4. Stale save rev between propose and accept cancels cleanly without mutation.
    const p4 = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { ball: 2 }, want: { gem: 1 } },
    });
    const t4 = p4.json.trade.id;
    // A uploads a newer save (spending balls) before B accepts.
    const newSaveA = await apiCall(DB, '/api/save', a.slot, {
      body: { save: makeSave({ ball: 0, gem: 2 }), rev: meA.json.rev },
    });
    assert.equal(newSaveA.status, 200);
    const staleAcc = await apiCall(DB, '/api/room/trade', b.slot, {
      body: { code, action: 'accept', tradeId: t4 },
    });
    assert.equal(staleAcc.status, 409);
    meB = await apiCall(DB, '/api/me', b.slot, { method: 'GET' });
    assert.equal(meB.json.save.stash.gem, 2);
    assert.equal(meB.json.rev, b.rev + 1);

    // 5. Initiator leaving room blocks settlement and cancels trade.
    const p5 = await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { gem: 1 }, want: { gem: 1 } },
    });
    const t5 = p5.json.trade.id;
    assert.equal((await apiCall(DB, '/api/room/leave', a.slot, { body: { code } })).status, 200);
    const leftAcc = await apiCall(DB, '/api/room/trade', b.slot, {
      body: { code, action: 'accept', tradeId: t5 },
    });
    assert.equal(leftAcc.status, 409);
    assert.equal(
      (await apiCall(DB, '/api/room/trade', b.slot, { body: { code, action: 'status', tradeId: t5 } })).json.trade.status,
      'cancelled'
    );
  } finally {
    Date.now = realNow;
    sqlite.close();
  }
});

test('missing cloud save rejected and concurrent propose produces strictly one pending trade', async () => {
  const { sqlite, DB } = setupFullDb({ yieldBeforeExec: true });
  const a = await setupPlayer(DB, SLOT_A, '甲', makeSave({ ball: 5 }));
  const b = await setupPlayer(DB, SLOT_B, '乙', makeSave({ ball: 5 }));
  const unsaved = await setupPlayer(DB, SLOT_C, '丙', null);

  const created = await apiCall(DB, '/api/room/create', a.slot, { body: {} });
  const code = created.json.code;
  await apiCall(DB, '/api/room/join', b.slot, { body: { code } });
  await apiCall(DB, '/api/room/join', unsaved.slot, { body: { code } });

  // Unsynced cloud save cannot participate (even to receive a gift).
  assert.equal(
    (await apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: unsaved.pid, give: { ball: 1 }, want: {} },
    })).status,
    409
  );
  assert.equal(
    (await apiCall(DB, '/api/room/trade', unsaved.slot, {
      body: { code, action: 'propose', to: a.pid, give: {}, want: { ball: 1 } },
    })).status,
    409
  );

  // Concurrent opposing proposes (A->B and B->A) yield strictly 1 pending trade and 1 conflict (409).
  const [pa, pb] = await Promise.all([
    apiCall(DB, '/api/room/trade', a.slot, {
      body: { code, action: 'propose', to: b.pid, give: { ball: 1 }, want: {} },
    }),
    apiCall(DB, '/api/room/trade', b.slot, {
      body: { code, action: 'propose', to: a.pid, give: { ball: 1 }, want: {} },
    }),
  ]);
  const statuses = [pa.status, pb.status].sort();
  assert.deepEqual(statuses, [200, 409]);

  // Verify trade_settlements rollbacks never corrupted any data & DB has 1 pending row.
  const pendingCount = Number(
    sqlite.prepare("SELECT COUNT(*) AS c FROM room_trades WHERE code = ? AND status = 'pending'").get(code).c
  );
  assert.equal(pendingCount, 1);
  sqlite.close();
});

test('CHECK guard rolls back entire accept batch if save changes mid-flight', async () => {
  const { sqlite, DB } = setupFullDb();
  const a = await setupPlayer(DB, SLOT_A, '甲', makeSave({ ball: 5, gem: 0 }));
  const b = await setupPlayer(DB, SLOT_B, '乙', makeSave({ ball: 0, gem: 2 }));

  const created = await apiCall(DB, '/api/room/create', a.slot, { body: {} });
  const code = created.json.code;
  await apiCall(DB, '/api/room/join', b.slot, { body: { code } });

  const prop = await apiCall(DB, '/api/room/trade', a.slot, {
    body: { code, action: 'propose', to: b.pid, give: { ball: 2 }, want: { gem: 1 } },
  });
  const tradeId = prop.json.trade.id;

  // Wrap DB.batch so right before the settlement batch commits, A's rev bumps (simulating a racing /api/save).
  const origBatch = DB.batch.bind(DB);
  let injected = false;
  DB.batch = async (stmts) => {
    if (!injected && stmts.some((s) => s.sql.includes('INSERT INTO trade_settlements'))) {
      injected = true;
      sqlite.prepare('UPDATE players SET rev = rev + 1 WHERE pid = ?').run(a.pid);
    }
    return origBatch(stmts);
  };

  const res = await apiCall(DB, '/api/room/trade', b.slot, {
    body: { code, action: 'accept', tradeId },
  });
  assert.equal(res.status, 409);
  assert.equal(injected, true);
  assert.ok(DB.stats.rollbacks >= 1, 'Expected CHECK guard rollback');

  // Verify neither player's stash changed and no settlement row persisted.
  const settled = Number(sqlite.prepare('SELECT COUNT(*) AS c FROM trade_settlements WHERE trade_id = ?').get(tradeId).c);
  assert.equal(settled, 0);
  const rowA = sqlite.prepare('SELECT save_json, rev FROM players WHERE pid = ?').get(a.pid);
  const rowB = sqlite.prepare('SELECT save_json, rev FROM players WHERE pid = ?').get(b.pid);
  assert.equal(JSON.parse(rowA.save_json).stash.ball, 5);
  assert.equal(JSON.parse(rowB.save_json).stash.gem, 2);
  assert.equal(Number(rowA.rev), a.rev + 1); // only the simulated concurrent save
  assert.equal(Number(rowB.rev), b.rev);     // untouched!

  sqlite.close();
});
