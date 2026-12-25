// R29M2 联机小队同步与共斗桥接模块（<=400行，不修改 raid28/online29/coopBattle29）
import { startCoopBattle } from './coopBattle29.js';
import { ensureMonFields, ensureMoves, getMonStats, getMonTypes } from './battleCore.js';
import * as monApi from './mon.js';
import { online as defaultOnline } from './online29.js';

let TRAINER_MOD = null;
try {
  const trainerMods = import.meta.glob('./trainer38.js', { eager: true });
  TRAINER_MOD = trainerMods['./trainer38.js'] || Object.values(trainerMods)[0] || null;
} catch {
  TRAINER_MOD = null;
}

const COOP_RADIUS_PX = 256; // 8 格 * 32px
const FOLLOWER_LAG_PX = 25.6; // 0.8 格 * 32px
const TRAIL_MIN_STEP_PX = 2;
const TRAIL_MAX_LEN_PX = 160;
const WALK_SPEED_PX = 156;
const INVITE_WINDOW_MS = 4500;
const ALLY_WAIT_MS = 7000;
const STALE_MS = 15000;
const HIDE_MS = 45000;
const SYNC_MOVE_SEC = 0.25;
const SYNC_IDLE_SEC = 2.0;
const MAX_EVENT_BYTES = 1880; // 严控 < 1900 字节
const VALID_DIRS = new Set(['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left']);
const PMD_DIRS = ['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left'];
const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

const hashStr = (s) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
};
const vecToDir = (vx, vy, fb = 'down') => (Math.hypot(vx, vy) < 1e-4 ? fb : PMD_DIRS[((Math.round((Math.atan2(vx, vy) * 4) / Math.PI) % 8) + 8) % 8]);
function appendTrail(trail, x, y) {
  const last = trail[trail.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) >= TRAIL_MIN_STEP_PX) trail.push({ x, y });
  let total = 0;
  for (let i = trail.length - 1; i > 0; i--) {
    total += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
    if (total > TRAIL_MAX_LEN_PX && i > 1) { trail.splice(0, i - 1); break; }
  }
}
function sampleTrailLag(trail, lagPx) {
  if (!trail.length) return null;
  if (trail.length === 1 || lagPx <= 0) return { x: trail[0].x, y: trail[0].y };
  let rem = lagPx;
  for (let i = trail.length - 1; i > 0; i--) {
    const a = trail[i];
    const b = trail[i - 1];
    const seg = Math.hypot(a.x - b.x, a.y - b.y);
    if (seg >= rem && seg > 1e-4) {
      const k = rem / seg;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    rem -= seg;
  }
  return { x: trail[0].x, y: trail[0].y };
}
function drawFallbackFootRing(ctx, fx, fy) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 229, 138, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(fx, fy + 1, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const byteLen = (s) => (enc ? enc.encode(s).byteLength : unescape(encodeURIComponent(s)).length);
const shortStr = (v, n, fb = '') => {
  if (typeof v !== 'string') return fb;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return s ? Array.from(s).slice(0, n).join('') : fb;
};
const normDir = (d) => (VALID_DIRS.has(d) ? d : 'down');
const slotId = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
const hasBenchMon = (team, hero) => Array.isArray(team) && team.some((m) => m && m !== hero && m.hp > 0);

function compactMon(mon, hasBench = false) {
  if (!mon || typeof mon !== 'object') return null;
  const c = ensureMonFields({ ...mon });
  const maxHp = Math.max(1, Math.round(Number(c.maxHp) || 1));
  const out = {
    id: slotId(c.id), name: shortStr(c.name, 10, '宝可梦'),
    level: Math.max(1, Math.min(100, Math.round(Number(c.level) || 5))),
    hp: Math.max(0, Math.min(maxHp, Math.round(Number(c.hp ?? maxHp)))), maxHp,
    types: getMonTypes(c).slice(0, 2),
    status: typeof c.status === 'string' ? c.status : 'none',
    spe: Math.max(1, Math.round(getMonStats(c).spe || 10)),
    moves: ensureMoves(c).slice(0, 4).map((m) => m?.id || 'tackle'),
    ba: hasBench ? 1 : 0,
  };
  if (c.shiny) out.shiny = 1;
  return out;
}

function buildEnemySnap(mon, idx = -1) {
  const maxHp = Math.max(1, Math.round(Number(mon?.maxHp) || 32));
  const rawMode = typeof mon?.escapeMode === 'string' ? mon.escapeMode.trim().toLowerCase() : '';
  const lockBattle = Boolean(mon?.lockBattle === true || rawMode === 'locked');
  const escapeMode = lockBattle ? 'locked' : (rawMode === 'smoke_only' ? 'smoke_only' : (rawMode ? shortStr(rawMode, 16, '') : ''));
  const out = {
    idx: Number.isInteger(idx) ? idx : -1, id: slotId(mon?.id),
    name: shortStr(mon?.name, 12, '野生宝可梦'),
    level: Math.max(1, Math.min(100, Math.round(Number(mon?.level) || 5))),
    hp: Math.max(1, Math.min(maxHp, Math.round(Number(mon?.hp ?? maxHp)))), maxHp,
    role: shortStr(mon?.role, 12, 'patrol'),
    kind: mon?.kind === 'grass' ? 'grass' : 'patrol',
    hx: Math.round(Number(mon?.homeX ?? mon?.x) || 0),
    hy: Math.round(Number(mon?.homeY ?? mon?.y) || 0),
    status: typeof mon?.status === 'string' ? mon.status : 'none',
  };
  if (mon?.shiny) out.shiny = 1;
  if (Array.isArray(mon?.types) && mon.types.length) out.types = mon.types.slice(0, 2);
  if (lockBattle) out.lockBattle = true;
  if (escapeMode) out.escapeMode = escapeMode;
  if (mon?.noSmoke) out.noSmoke = true;
  if (mon?.noEject) out.noEject = true;
  if (mon?.noSurrender) out.noSurrender = true;
  if (mon?.noCapture || mon?.cantCapture || mon?.canCapture === false) out.noCapture = true;
  return out;
}
const isLockedEnemy = (e) => Boolean(e?.lockBattle === true || e?.escapeMode === 'locked');

export function createParty({ online = defaultOnline, seed = 1, toast = () => {}, onJoin = () => {} } = {}) {
  const net = online && typeof online === 'object' ? online : null;
  const baseSeed = Number.isFinite(Number(seed)) ? (Math.floor(Number(seed)) >>> 0) || 1 : 1;
  const notify = typeof toast === 'function' ? toast : () => {};
  const triggerJoin = typeof onJoin === 'function' ? onJoin : () => {};

  const peers = new Map();
  let curLayer = 'surface';
  let curPlayer = { x: 0, y: 0, dir: 'down', moving: false };
  let curHero = null;
  let curInBattle = false;
  let syncTimer = 0;
  let lastPushKey = '';
  let lastPushMs = 0;
  let seqNo = 0;
  let disposed = false;

  let activeBid = null;
  let coopCtrl = null;
  let pendingHost = null;
  let pendingAlly = null;
  let incomingInv = null;

  const myPid = () => (typeof net?.pid === 'string' ? net.pid : '');
  const myName = () => shortStr(net?.name, 16, '训练家');
  const inRoom = () => Boolean(net && net.code && myPid());

  function emitSafe(type, data) {
    if (!inRoom() || disposed) return false;
    try {
      if (byteLen(JSON.stringify(data ?? null)) > MAX_EVENT_BYTES) return false;
      return Boolean(net.emit(type, data));
    } catch { return false; }
  }

  function pushState(force = false) {
    if (!inRoom() || disposed || typeof net.setState !== 'function') return;
    const now = Date.now();
    const x = Math.round(Number(curPlayer?.x) || 0);
    const y = Math.round(Number(curPlayer?.y) || 0);
    const d = normDir(curPlayer?.dir);
    const mv = curPlayer?.moving ? 1 : 0;
    const bid = activeBid || pendingHost?.bid || pendingAlly?.bid || null;
    const m = curHero ? slotId(curHero.id) : 0;
    const hp = curHero ? Math.max(0, Math.round(Number(curHero.hp) || 0)) : 0;
    const mh = curHero ? Math.max(1, Math.round(Number(curHero.maxHp) || 1)) : 1;
    const lv = curHero ? Math.max(1, Math.round(Number(curHero.level) || 1)) : 1;
    const key = `${curLayer}|${x}|${y}|${d}|${mv}|${bid || ''}|${m}|${hp}|${mh}|${curInBattle ? 1 : 0}`;
    if (!force && key === lastPushKey && now - lastPushMs < SYNC_IDLE_SEC * 1000) return;
    lastPushKey = key;
    lastPushMs = now;
    syncTimer = 0;
    const tv = Number.isInteger(curPlayer?.variant) ? curPlayer.variant : 0;
    net.setState({ r: 1, l: shortStr(curLayer, 48, 'surface'), x, y, d, mv, b: bid, m, mn: curHero ? shortStr(curHero.name, 10, '') : '', hp, mh, lv, tv, t: now });
  }

  function cancelPendingAlly(msg) {
    if (!pendingAlly) return;
    const done = pendingAlly;
    pendingAlly = null;
    if (msg) notify(msg);
    done.params?.onEnd?.('flee', done.params?.hero?.hp, done.params?.hero);
  }

  function updatePeers(list) {
    const now = Date.now();
    const me = myPid();
    const seen = new Set();
    for (const p of Array.isArray(list) ? list : []) {
      if (!p || typeof p.pid !== 'string' || p.pid === me) continue;
      seen.add(p.pid);
      const st = p.state && typeof p.state === 'object' ? p.state : null;
      const rawKey = st ? JSON.stringify(st) : '';
      const layer = st?.l ? shortStr(st.l, 48, 'surface') : 'surface';
      const tx = Number.isFinite(Number(st?.x)) ? Number(st.x) : 0;
      const ty = Number.isFinite(Number(st?.y)) ? Number(st.y) : 0;
      let rec = peers.get(p.pid);
      if (!rec) {
        const d0 = normDir(st?.d);
        rec = {
          pid: p.pid, name: shortStr(p.name, 16, '队友'), layer,
          x: tx, y: ty, rx: tx, ry: ty, dir: d0, mv: 0,
          monId: 0, hasMon: false, hp: 0, mh: 1, lv: 1, bid: null, inRaid: false,
          variant: Number.isInteger(st?.tv) ? st.tv : ((hashStr(p.pid) % 3) + 1),
          walkDist: 0, walkTime: 0, animMoving: false, idleT: 0,
          trail: [{ x: tx, y: ty }],
          follower: { x: tx, y: ty, dir: d0, walkDist: 0, moving: false, idleT: 0 },
          heardAt: now, rawKey,
        };
        peers.set(p.pid, rec);
      } else {
        rec.name = shortStr(p.name, 16, rec.name);
        if (rawKey !== rec.rawKey) { rec.rawKey = rawKey; rec.heardAt = now; }
        const jump = rec.layer !== layer || Math.hypot(tx - rec.rx, ty - rec.ry) > 220;
        rec.layer = layer; rec.x = tx; rec.y = ty;
        if (jump) {
          rec.rx = tx; rec.ry = ty;
          rec.walkDist = 0; rec.walkTime = 0; rec.animMoving = false; rec.idleT = 0;
          rec.trail = [{ x: tx, y: ty }];
          rec.follower = { x: tx, y: ty, dir: normDir(st?.d), walkDist: 0, moving: false, idleT: 0 };
        }
      }
      if (st) {
        rec.inRaid = Number(st.r) === 1;
        rec.dir = normDir(st.d); rec.mv = st.mv ? 1 : 0; rec.monId = slotId(st.m);
        rec.hp = Math.max(0, Math.round(Number(st.hp) || 0));
        rec.mh = Math.max(1, Math.round(Number(st.mh) || 1));
        rec.lv = Math.max(1, Math.round(Number(st.lv) || 1));
        rec.hasMon = Boolean(st.mn || rec.hp > 0);
        if (Number.isInteger(st.tv)) rec.variant = st.tv;
        rec.bid = typeof st.b === 'string' && st.b ? st.b : null;
      } else { rec.inRaid = false; rec.hasMon = false; rec.bid = null; }
    }
    for (const pid of [...peers.keys()]) if (!seen.has(pid)) peers.delete(pid);
    coopCtrl?.handlePlayers?.(list);
    if (pendingHost) {
      for (const pid of [...pendingHost.joined.keys()]) if (pid !== me && !seen.has(pid)) pendingHost.joined.delete(pid);
      for (const pid of pendingHost.invitees) if (!seen.has(pid)) pendingHost.declined.add(pid);
    }
    if (pendingAlly && !seen.has(pendingAlly.hostPid)) cancelPendingAlly('发起方已离房，共斗已取消');
  }

  function finishCoop(params, mon, result) {
    activeBid = null;
    coopCtrl = null;
    pushState(true);
    const outcome = result?.outcome || 'flee';
    if (outcome === 'caught' && mon && Number.isFinite(Number(result.enemyHp))) {
      mon.hp = Math.max(1, Math.round(Number(result.enemyHp)));
    }
    const isCatcher = outcome === 'caught' && (!result.catcherPid || result.catcherPid === myPid());
    if (outcome === 'caught' && !isCatcher) notify('队友成功捕获了该宝可梦！');
    params?.onEnd?.(outcome === 'caught' && !isCatcher ? 'win' : outcome, result?.hp ?? params?.hero?.hp, result?.active ?? params?.hero);
  }

  function launchCoop(role, ctx) {
    activeBid = ctx.bid;
    let ended = false;
    const safeEnd = (r) => { if (!ended) { ended = true; finishCoop(ctx.params, ctx.mon, r); } };
    const ctrl = startCoopBattle({
      role, bid: ctx.bid, seed: ctx.battleSeed, layerKey: curLayer,
      me: { pid: myPid(), name: myName() }, hostPid: ctx.hostPid,
      members: ctx.members, enemy: ctx.enemySnap,
      hero: ctx.params.hero, team: ctx.params.team, bag: ctx.params.bag,
      night: Boolean(ctx.params.night), turnTimeoutSec: 25, online: net, onEnd: safeEnd,
    });
    if (!ctrl) {
      safeEnd({ outcome: 'flee', hp: ctx.params.hero?.hp, active: ctx.params.hero, enemyHp: ctx.enemySnap.hp, enemyMaxHp: ctx.enemySnap.maxHp, enemyIdx: ctx.enemySnap.idx });
      return false;
    }
    coopCtrl = ctrl;
    pushState(true);
    return true;
  }

  function lockHostBattle() {
    if (!pendingHost) return;
    const ctx = pendingHost;
    pendingHost = null;
    const now = Date.now();
    const members = [...ctx.joined.values()].filter((m) => m.pid === myPid() || (peers.has(m.pid) && now - peers.get(m.pid).heardAt <= STALE_MS));
    emitSafe('cb_lock', {
      bid: ctx.bid, hostPid: myPid(),
      members: members.map((m) => ({ pid: m.pid, name: m.name, mon: m.mon })),
      enemyHp: ctx.enemySnap.hp, enemyMaxHp: ctx.enemySnap.maxHp, enemyStatus: ctx.enemySnap.status || 'none',
      turn: 1, turnDeadlineMs: now + 25000, seed: ctx.battleSeed,
    });
    launchCoop('host', { bid: ctx.bid, hostPid: myPid(), members, enemySnap: ctx.enemySnap, battleSeed: ctx.battleSeed, params: ctx.params, mon: ctx.mon });
  }

  function handleEvent(ev) {
    if (!ev || typeof ev !== 'object' || !ev.data || typeof ev.data !== 'object' || disposed) return;
    const { type, data, pid } = ev;
    const me = myPid();
    if (coopCtrl?.isActive?.() && data.bid === activeBid) return void coopCtrl.handleEvent?.(ev);

    if (type === 'cb_inv') {
      if (!me || pid === me || curInBattle || pendingHost || pendingAlly || coopCtrl?.isActive?.()) return;
      if (!Array.isArray(data.invitees) || !data.invitees.includes(me)) return;
      if (data.hostPid !== pid || !peers.has(pid) || data.layer !== curLayer) return;
      if (Math.hypot((Number(data.x) || 0) - curPlayer.x, (Number(data.y) || 0) - curPlayer.y) > COOP_RADIUS_PX) return;
      const e = data.enemy && typeof data.enemy === 'object' ? data.enemy : null;
      if (!e || !data.bid) return;
      const monForRaid = {
        ...e, id: slotId(e.id), name: shortStr(e.name, 12, '野生宝可梦'),
        level: Math.max(1, Math.round(Number(e.level) || 5)),
        hp: Math.max(1, Math.round(Number(e.hp) || 32)),
        maxHp: Math.max(1, Math.round(Number(e.maxHp) || 32)),
        alive: true, _coopBid: String(data.bid),
      };
      const enemySnap = buildEnemySnap(monForRaid, e.idx);
      if (isLockedEnemy(enemySnap)) return; // locked 仅单人
      incomingInv = {
        bid: String(data.bid), hostPid: pid, hostName: shortStr(data.hostName, 16, peers.get(pid)?.name || '队友'),
        layer: curLayer, x: Number(data.x) || 0, y: Number(data.y) || 0,
        enemySnap,
        battleSeed: Number.isFinite(Number(data.seed)) ? Math.floor(Number(data.seed)) : baseSeed,
        deadlineMs: Number(data.deadlineMs) || (Date.now() + INVITE_WINDOW_MS),
        mon: monForRaid,
      };
      notify(`队友 ${incomingInv.hostName} 发起共斗！`);
      triggerJoin(monForRaid);
      return;
    }

    if (pendingHost && data.bid === pendingHost.bid && pendingHost.invitees.has(pid)) {
      if (type === 'cb_join' && peers.has(pid)) {
        pendingHost.joined.set(pid, { pid, name: shortStr(data.name, 16, peers.get(pid)?.name || '队友'), mon: data.mon || null });
      } else if (type === 'cb_decl') pendingHost.declined.add(pid);
      if (pendingHost.joined.size - 1 + pendingHost.declined.size >= pendingHost.invitees.size) lockHostBattle();
      return;
    }

    if (pendingAlly && data.bid === pendingAlly.bid && pid === pendingAlly.hostPid) {
      if (type === 'cb_lock') {
        const list = Array.isArray(data.members) ? data.members : [];
        if (!list.some((m) => m && m.pid === me)) return cancelPendingAlly('未进入本次共斗名单');
        const ctx = pendingAlly; pendingAlly = null;
        if (Number.isFinite(Number(data.enemyHp))) ctx.enemySnap.hp = Math.max(1, Math.round(Number(data.enemyHp)));
        if (Number.isFinite(Number(data.enemyMaxHp))) ctx.enemySnap.maxHp = Math.max(1, Math.round(Number(data.enemyMaxHp)));
        launchCoop('ally', { bid: ctx.bid, hostPid: ctx.hostPid, members: list, enemySnap: ctx.enemySnap, battleSeed: Number(data.seed) || ctx.seed, params: ctx.params, mon: ctx.mon });
      } else if (type === 'cb_end' || type === 'cb_leave') cancelPendingAlly('共斗已取消');
    }
  }

  const unsub = typeof net?.subscribe === 'function'
    ? net.subscribe((msg) => {
      if (disposed || !msg) return;
      if (Array.isArray(msg.players)) updatePeers(msg.players);
      for (const ev of Array.isArray(msg.events) ? msg.events : []) handleEvent(ev);
    })
    : () => {};
  if (Array.isArray(net?.players)) updatePeers(net.players);

  function step(dt, player, layerKey, hero, inBattle) {
    if (disposed) return;
    const stepDt = Math.max(0, Math.min(0.2, Number(dt) || 0));
    const changed = curLayer !== (layerKey || 'surface') || curInBattle !== Boolean(inBattle);
    curLayer = typeof layerKey === 'string' && layerKey ? layerKey : 'surface';
    if (player && typeof player === 'object') curPlayer = player;
    if (hero) curHero = hero;
    curInBattle = Boolean(inBattle);
    const now = Date.now();
    for (const p of peers.values()) {
      if (p.layer !== curLayer) continue;
      const prevRx = p.rx;
      const prevRy = p.ry;
      const k = Math.min(1, stepDt * 11);
      p.rx += (p.x - p.rx) * k;
      p.ry += (p.y - p.ry) * k;
      const moveDist = Math.hypot(p.rx - prevRx, p.ry - prevRy);
      if (moveDist > 0.08) {
        p.walkDist += moveDist;
        p.walkTime += moveDist / WALK_SPEED_PX;
        p.animMoving = true;
        p.idleT = 0;
        appendTrail(p.trail, p.rx, p.ry);
      } else {
        p.idleT += stepDt;
        if (p.idleT > 0.14) p.animMoving = false;
      }
      const target = sampleTrailLag(p.trail, FOLLOWER_LAG_PX);
      if (target) {
        const fDx = target.x - p.follower.x;
        const fDy = target.y - p.follower.y;
        const fDist = Math.hypot(fDx, fDy);
        if (fDist > 0.08) {
          p.follower.dir = vecToDir(fDx, fDy, p.follower.dir);
          p.follower.x = target.x;
          p.follower.y = target.y;
          p.follower.walkDist += fDist;
          p.follower.moving = true;
          p.follower.idleT = 0;
        } else {
          p.follower.idleT += stepDt;
          if (p.follower.idleT > 0.14) p.follower.moving = false;
        }
      }
    }
    if (incomingInv && now > incomingInv.deadlineMs + 1500) incomingInv = null;
    if (pendingHost && now >= pendingHost.deadlineMs) lockHostBattle();
    if (pendingAlly && now >= pendingAlly.deadlineMs) cancelPendingAlly('共斗响应超时，已返回地图');
    syncTimer += stepDt;
    if (changed || syncTimer >= SYNC_MOVE_SEC) pushState(changed);
  }

  function drawPeerTrainer(ctx, p, fx, fy, stale) {
    ctx.save();
    if (stale) ctx.globalAlpha = 0.55;
    const wt = p.animMoving ? p.walkTime : 0;
    const drawn = typeof TRAINER_MOD?.drawTrainer === 'function'
      ? Boolean(TRAINER_MOD.drawTrainer(ctx, fx, fy, p.dir, wt, p.variant))
      : false;
    if (!drawn) drawFallbackFootRing(ctx, fx, fy);
    ctx.restore();
  }

  function drawPeerFollower(ctx, p, fx, fy, stale) {
    if (!p.hasMon) return;
    const szMeta = typeof monApi.getFieldMonSize === 'function' ? monApi.getFieldMonSize(p.monId) : { height: 19 };
    ctx.save();
    if (stale) ctx.globalAlpha = 0.55;
    if (typeof monApi.drawMonShadow === 'function') monApi.drawMonShadow(ctx, fx, fy, p.monId);
    const drawn = monApi.drawWalk?.(ctx, p.monId, fx, fy, szMeta.height, p.follower.dir, p.follower.moving ? p.follower.walkDist / WALK_SPEED_PX : 0, {
      exact: true,
      distance: p.follower.walkDist,
      moving: p.follower.moving,
    });
    if (!drawn) monApi.drawMon?.(ctx, p.monId, fx, fy, szMeta.height, false, 0);
    ctx.restore();
  }

  function drawPeerOverlay(ctx, p, sx, sy, stale) {
    const tag = p.bid ? `[战]${p.name}` : p.name;
    ctx.save();
    if (stale) ctx.globalAlpha = 0.65;
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    const tw = Math.max(36, ctx.measureText(tag).width + 10);
    const bx = Math.round(sx - tw / 2); const by = Math.round(sy - 58);
    ctx.fillStyle = 'rgba(253,250,242,0.92)'; ctx.strokeStyle = p.bid ? '#d97706' : '#1d3152'; ctx.lineWidth = 1.4;
    ctx.fillRect(bx, by, tw, 15); ctx.strokeRect(bx, by, tw, 15);
    ctx.fillStyle = '#1d3152'; ctx.fillText(tag, sx, by + 11);
    const r = Math.max(0, Math.min(1, p.hp / Math.max(1, p.mh)));
    ctx.fillStyle = '#d8d2c2'; ctx.fillRect(bx + 2, by + 16, tw - 4, 3);
    ctx.fillStyle = r > 0.5 ? '#42b855' : r > 0.25 ? '#e59b22' : '#de3a31';
    ctx.fillRect(bx + 2, by + 16, (tw - 4) * r, 3);
    ctx.restore();
  }

  function getRenderEntries() {
    if (disposed || !inRoom()) return [];
    const now = Date.now();
    const entries = [];
    for (const p of peers.values()) {
      if (!p.inRaid || p.layer !== curLayer || now - p.heardAt > HIDE_MS) continue;
      const stale = now - p.heardAt > STALE_MS;
      const fx = Math.round(p.rx);
      const fy = Math.round(p.ry);
      if (p.hasMon) {
        const ffx = Math.round(p.follower.x);
        const ffy = Math.round(p.follower.y);
        entries.push({
          kind: 'peerFollower', x: ffx, y: ffy, order: 0,
          drawWorld: (ctx) => drawPeerFollower(ctx, p, ffx, ffy, stale),
        });
      }
      entries.push({
        kind: 'peer', x: fx, y: fy, order: 1,
        drawWorld: (ctx) => drawPeerTrainer(ctx, p, fx, fy, stale),
      });
    }
    return entries;
  }

  function drawOverlays(ctx, vx = 0, vy = 0) {
    if (!ctx || disposed || !inRoom()) return;
    const now = Date.now();
    const ox = Math.round(Number(vx) || 0);
    const oy = Math.round(Number(vy) || 0);
    for (const p of peers.values()) {
      if (!p.inRaid || p.layer !== curLayer || now - p.heardAt > HIDE_MS) continue;
      drawPeerOverlay(ctx, p, Math.round(p.rx) - ox, Math.round(p.ry) - oy, now - p.heardAt > STALE_MS);
    }
  }

  function draw(ctx, vx = 0, vy = 0) {
    if (!ctx || disposed || !inRoom()) return;
    const ox = Math.round(Number(vx) || 0);
    const oy = Math.round(Number(vy) || 0);
    const entries = getRenderEntries().sort((a, b) => (a.y - b.y) || (a.order - b.order));
    ctx.save();
    ctx.translate(-ox, -oy);
    for (const e of entries) e.drawWorld(ctx);
    ctx.restore();
    drawOverlays(ctx, ox, oy);
  }

  function tryBattle(mon, params) {
    if (!inRoom() || !params || disposed) return false;
    if (coopCtrl?.isActive?.() || pendingHost || pendingAlly) return true;
    const now = Date.now();
    if (incomingInv && (mon === incomingInv.mon || mon?._coopBid === incomingInv.bid)) {
      const inv = incomingInv; incomingInv = null;
      if (isLockedEnemy(inv.enemySnap) || now > inv.deadlineMs + 1500 || inv.layer !== curLayer || Math.hypot(inv.x - curPlayer.x, inv.y - curPlayer.y) > COOP_RADIUS_PX || !peers.has(inv.hostPid)) {
        notify('共斗邀请已过期或距离过远');
        return false;
      }
      if (!emitSafe('cb_join', { bid: inv.bid, pid: myPid(), name: myName(), mon: compactMon(params.hero, hasBenchMon(params.team, params.hero)), t: now })) return false;
      pendingAlly = { bid: inv.bid, hostPid: inv.hostPid, params, mon: inv.mon, enemySnap: inv.enemySnap, seed: inv.battleSeed, deadlineMs: now + ALLY_WAIT_MS };
      pushState(true);
      return true;
    }
    const nearby = [];
    for (const p of peers.values()) {
      if (!p.inRaid || p.bid || p.layer !== curLayer || now - p.heardAt > STALE_MS) continue;
      if (Math.hypot(p.x - curPlayer.x, p.y - curPlayer.y) <= COOP_RADIUS_PX) nearby.push(p);
      if (nearby.length >= 3) break;
    }
    if (!nearby.length) return false;
    const bid = `cb_${myPid().slice(0, 6)}_${now.toString(36)}_${++seqNo}`;
    const battleSeed = ((baseSeed ^ (now & 0xffff)) >>> 0) || 1;
    const idx = Number.isInteger(mon?._idx) ? mon._idx : (Number.isInteger(params?.enemyIdx) ? params.enemyIdx : -1);
    const enemySrc = params.enemy && mon && params.enemy !== mon ? { ...mon, ...params.enemy } : (params.enemy || mon);
    const enemySnap = buildEnemySnap(enemySrc, idx);
    if (isLockedEnemy(enemySnap)) return false; // locked 仅单人，不广播共斗
    const invitees = nearby.map((p) => p.pid);
    if (!emitSafe('cb_inv', { bid, hostPid: myPid(), hostName: myName(), layer: curLayer, x: Math.round(curPlayer.x), y: Math.round(curPlayer.y), invitees, enemy: enemySnap, inviteMs: INVITE_WINDOW_MS, deadlineMs: now + INVITE_WINDOW_MS, seed: battleSeed, turn: 1 })) return false;
    pendingHost = {
      bid, battleSeed, params, mon, enemySnap, invitees: new Set(invitees),
      joined: new Map([[myPid(), { pid: myPid(), name: myName(), mon: compactMon(params.hero, hasBenchMon(params.team, params.hero)) }]]),
      declined: new Set(), deadlineMs: now + INVITE_WINDOW_MS,
    };
    notify(`已邀请 ${invitees.length} 位队友共斗，等待确认…`);
    pushState(true);
    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    try { unsub(); } catch { /* ignore */ }
    if (coopCtrl?.isActive?.()) coopCtrl.cancel?.('dispose');
    coopCtrl = null; pendingHost = null; pendingAlly = null; incomingInv = null;
    if (inRoom()) try { net.setState({ r: 0, b: null, t: Date.now() }); } catch { /* ignore */ }
    peers.clear();
  }

  return { step, draw, getRenderEntries, drawOverlays, tryBattle, dispose };
}
