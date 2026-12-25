// Multi-layer turn-based battle UI controller for aurora/ (R28D / PE-025).
import { getMonMeta, preloadMon } from './mon.js';
import { CATEGORY_INFO, STATUS_INFO, TYPE_INFO } from './battleData.js';
import {
  applyItemToAlly,
  calcCatchRate,
  calcDamage,
  calcFleeRate,
  clamp,
  consumeBagItem,
  canUseItemOnTarget,
  createBattleState,
  effBadge,
  ensureMoves,
  getAvailableBagGroups,
  getEnemyRole,
  getEscapeMode,
  getMonStats,
  getMonTypes,
  getMoveTargetHint,
  getStruggleMove,
  getTurnOrder,
  getTypeEff,
  hasAnyPp,
  hpColor,
  resolveMoveTargetMode,
  resolveSlot,
} from './battleCore.js';
import { ensureBattleStyle } from './battleStyle.js';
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
import { debug38 } from './debug38.js';

export function resolveDebugBattleHit({
  isHero = false,
  res = null,
  defenderHp = 0,
  isStatus = false,
  invincible = false,
  oneHit = false,
  eligible = false,
} = {}) {
  const baseDmg = Number.isFinite(res?.dmg) ? res.dmg : 0;
  if (!eligible) {
    return { blocked: false, dmg: baseDmg, oneHitKo: false, blockStatus: false };
  }
  if (isStatus) {
    if (!isHero && invincible) {
      return { blocked: true, dmg: 0, oneHitKo: false, blockStatus: true };
    }
    return { blocked: false, dmg: 0, oneHitKo: false, blockStatus: false };
  }
  if (!isHero && invincible) {
    return { blocked: true, dmg: 0, oneHitKo: false, blockStatus: true };
  }
  if (isHero && oneHit && !res?.missed && (res?.eff ?? 0) > 0 && defenderHp > 0) {
    return {
      blocked: false,
      dmg: Math.max(baseDmg, Math.round(defenderHp)),
      oneHitKo: true,
      blockStatus: false,
    };
  }
  return { blocked: false, dmg: baseDmg, oneHitKo: false, blockStatus: false };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let activeCleanup = null;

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
  if (ico) return makeImg(ico, 'pb-status-ico', STATUS_INFO[status]?.label || status);
  const info = STATUS_INFO[status];
  if (!info) return null;
  const span = makeEl('span', 'pb-status-pill', info.short);
  span.style.background = info.color;
  return span;
}

function makeTypeTag(type) {
  const info = TYPE_INFO[type] || TYPE_INFO.normal;
  const span = makeEl('span', 'pb-type', info.short);
  span.style.background = info.color;
  return span;
}

function createHud(role, extraCls = '') {
  const wrap = makeEl('div', `pb-hud ${role}${extraCls ? ` ${extraCls}` : ''}`);
  const card = makeEl('div', 'pb-card');
  const row = makeEl('div', 'pb-row');
  const nameWrap = makeEl('div', 'pb-name-wrap');
  const nEl = makeEl('span', 'pb-name', '');
  const stSlot = makeEl('span', 'pb-st-slot');
  nameWrap.append(nEl, stSlot);
  const lvEl = makeEl('span', 'pb-lv', '');
  row.append(nameWrap, lvEl);
  const track = makeEl('div', 'pb-hptrack');
  const dly = makeEl('div', 'pb-hpdly');
  const fill = makeEl('div', 'pb-hpfill');
  track.append(dly, fill);
  const foot = makeEl('div', 'pb-hud-foot');
  const dots = makeEl('div', 'pb-dots');
  const num = makeEl('div', 'pb-hpnum', '');
  foot.append(dots, num);
  card.append(row, track, foot);
  wrap.appendChild(card);

  const update = (mon, teamSummary = null, activeIdx = 0) => {
    if (!mon) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    nEl.textContent = mon.name;
    lvEl.textContent = `Lv.${mon.level}`;
    stSlot.innerHTML = '';
    const sb = makeStatusBadge(mon.status);
    if (sb) stSlot.appendChild(sb);
    const maxHp = Math.max(1, mon.maxHp);
    const cur = clamp(Math.round(mon.hp), 0, maxHp);
    const r = cur / maxHp;
    fill.style.width = `${(r * 100).toFixed(1)}%`;
    fill.style.background = hpColor(r);
    dly.style.width = `${(r * 100).toFixed(1)}%`;
    num.textContent = `${cur}/${maxHp}`;
    dots.innerHTML = '';
    if (Array.isArray(teamSummary) && teamSummary.length > 1) {
      const slots = Math.max(teamSummary.length, 6);
      for (let i = 0; i < Math.min(6, slots); i++) {
        const d = makeEl('span', 'pb-dot');
        if (i >= teamSummary.length) d.classList.add('empty');
        else if (teamSummary[i].hp <= 0) d.classList.add('faint');
        if (i === activeIdx) d.classList.add('active');
        dots.appendChild(d);
      }
    }
  };
  return { wrap, update };
}

function monIconSrc(mon) {
  const meta = getMonMeta(resolveSlot(mon?.id));
  return meta?.icon || '';
}

function enemyPrefix(em) {
  const role = getEnemyRole(em);
  if (role === 'alpha' || role === 'boss' || role === 'legendary') return '头目';
  if (role === 'elite') return '精英';
  if (role === 'rocket') return '火箭队';
  if (role === 'trainer') return '训练家';
  if (getEscapeMode(em) === 'locked') return '挑战者';
  return '野生的';
}

function prewarmBattleSprites(state) {
  for (const m of state.team) preloadMon(resolveSlot(m?.id));
  for (const e of state.enemies) preloadMon(resolveSlot(e?.id));
}

export function startBattle({
  hero,
  enemy,
  enemies,
  night = false,
  onEnd,
  team,
  bag,
  online = false,
  coop = false,
  isCoop = false,
  multiplayer = false,
  allowDebug = true,
} = {}) {
  if (activeCleanup) activeCleanup();
  ensureBattleStyle();

  const S = createBattleState({ hero, enemy, enemies, team, bag, night });
  const isMultiplayerBattle = Boolean(
    online
    || coop
    || isCoop
    || multiplayer
    || S.enemies.some((e) => e?.isCoop || e?.multiplayer),
  );
  const dbgEligible = !isMultiplayerBattle && allowDebug !== false && Boolean(debug38?.active);
  const isDbgInvincible = () => dbgEligible && Boolean(debug38?.active && debug38?.invincible);
  const isDbgOneHit = () => dbgEligible && Boolean(debug38?.active && debug38?.oneHit);
  prewarmBattleSprites(S);

  const ov = makeEl('div', 'pb-ov');
  const stage = makeEl('div', 'pb-stage');
  const cvs = makeEl('canvas', 'pb-cvs');
  const ctx = cvs.getContext('2d');
  const flash = makeEl('div', 'pb-flash');
  const isMultiEnemy = S.enemies.length > 1;
  const eHuds = S.enemies.map((_, i) =>
    createHud('enemy', isMultiEnemy ? `multi slot-${i}` : ''),
  );
  const hHud = createHud('hero');
  stage.append(cvs, ...eHuds.map((h) => h.wrap), hHud.wrap, flash);
  if (dbgEligible) {
    const dbgBadge = makeEl('div', 'd38-battle-badge');
    dbgBadge.setAttribute('data-debug-battle-badge', '1');
    dbgBadge.append(
      makeEl('span', 'd38-badge-dot'),
      makeEl('span', '', debug38.badgeText?.() || '调试沙盒 · 不保存 / 不联网'),
    );
    stage.append(dbgBadge);
  }

  const dock = makeEl('div', 'pb-dock');
  const msg = makeEl('div', 'pb-msg');
  const panel = makeEl('div', 'pb-panel');
  dock.append(msg, panel);
  ov.append(stage, dock);
  document.body.appendChild(ov);

  let ended = false;
  let busy = false;
  let rafId = 0;
  let lastT = performance.now();
  let tSec = 0;
  let W = 320;
  let Hpx = 200;
  let ro = null;
  let orientTimer = 0;
  let showMoveDetail = false;
  let currentKeyActions = [];

  const mkFx = () => ({ ox: 0, oy: 0, hit: 0, shake: 0, scale: 1, alpha: 1 });
  const hFx = mkFx();
  const eFxList = S.enemies.map(() => mkFx());
  const ball = { active: false, x: 0, y: 0, r: 7, rot: 0, flash: false };
  const particles = [];
  const floats = [];

  const syncHuds = () => {
    hHud.update(S.active(), S.team, S.activeIdx);
    S.enemies.forEach((em, i) => {
      eHuds[i].update(em.hp > 0 ? em : (i === 0 && !isMultiEnemy ? em : null));
    });
  };

  const heroPos = () => ({
    hx: W * 0.24,
    hy: Hpx * 0.85,
    hSize: Math.max(28, Math.round(Math.min(Hpx * 0.30, W * 0.31))),
  });
  const enemyPos = (idx = 0) => {
    if (!isMultiEnemy) {
      return {
        ex: W * 0.72,
        ey: Hpx * 0.50,
        eSize: Math.max(22, Math.round(Math.min(Hpx * 0.23, W * 0.23))),
      };
    }
    const count = S.enemies.length;
    const span = count <= 2 ? [0.58, 0.82] : [0.46, 0.88];
    const ratio = count === 1 ? 0.72 : span[0] + ((span[1] - span[0]) * idx) / (count - 1);
    return {
      ex: W * ratio,
      ey: Hpx * (idx % 2 === 0 ? 0.46 : 0.56),
      eSize: Math.max(20, Math.round(Math.min(Hpx * 0.19, W * 0.18))),
    };
  };

  const resize = () => {
    const rect = stage.getBoundingClientRect();
    const rw = Math.round(rect.width || window.innerWidth);
    const rh = Math.round(rect.height || window.innerHeight * 0.47);
    if (rw < 40 || rh < 40) return;
    const pxScale = rw < 520
      ? Math.max(1.25, Math.min(1.85, rw / 260))
      : Math.max(1.5, Math.min(2.4, rw / 420));
    const nW = Math.max(180, Math.round(rw / pxScale));
    const nH = Math.max(140, Math.round(rh / pxScale));
    if (nW !== W || nH !== Hpx || cvs.width !== nW || cvs.height !== nH) {
      W = nW;
      Hpx = nH;
      cvs.width = W;
      cvs.height = Hpx;
    }
  };
  const onOrient = () => {
    // Only adjust stage canvas size; never touch menuStack or selections.
    resize();
    clearTimeout(orientTimer);
    orientTimer = setTimeout(resize, 120);
    requestAnimationFrame(resize);
  };

  const burst = (x, y, color, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 28 + Math.random() * 68;
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 16,
        color, s: 2 + (Math.random() > 0.5 ? 2 : 1),
        life: 0.45 + Math.random() * 0.25, maxLife: 0.7,
      });
    }
  };
  const popText = (x, y, text, color = '#fff') => {
    floats.push({ x, y, text, color, life: 0.92, maxLife: 0.92 });
  };
  const pulseStage = (isFlash) => {
    ov.classList.remove('shake');
    void ov.offsetWidth;
    ov.classList.add('shake');
    if (isFlash) {
      flash.style.opacity = '0.55';
      setTimeout(() => { if (!ended) flash.style.opacity = '0'; }, 90);
    }
  };

  const render = (now) => {
    if (ended) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    tSec += dt;
    hFx.hit = Math.max(0, hFx.hit - dt);
    hFx.shake = Math.max(0, hFx.shake - dt * 22);
    for (const fx of eFxList) {
      fx.hit = Math.max(0, fx.hit - dt);
      fx.shake = Math.max(0, fx.shake - dt * 22);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life -= dt;
      f.y -= 22 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(ctx, W, Hpx, !!night);
      drawAtmosphere(ctx, W, Hpx, tSec, !!night);
      const { hx, hy, hSize } = heroPos();
      S.enemies.forEach((em, idx) => {
        const { ex, ey, eSize } = enemyPos(idx);
        drawEllipsePad(ctx, ex, ey + 1, Math.round(eSize * 0.62), Math.round(eSize * 0.19), !!night);
        if (em.hp > 0 || eFxList[idx].alpha > 0.05) {
          drawContactShadow(ctx, ex, ey, eSize, eFxList[idx]);
          drawActor(ctx, resolveSlot(em.id), ex, ey, eSize, false, tSec + idx * 0.7, eFxList[idx]);
        }
      });
      drawEllipsePad(ctx, hx, hy + 2, Math.round(hSize * 0.62), Math.round(hSize * 0.2), !!night);
      drawContactShadow(ctx, hx, hy, hSize, hFx);
      const act = S.active();
      if (act) drawActor(ctx, resolveSlot(act.id), hx, hy, hSize, true, tSec, hFx);
      if (ball.active) drawBall(ctx, ball.x, ball.y, ball.r, ball.rot, ball.flash);
      drawFx(ctx, particles, floats);
    }
    rafId = requestAnimationFrame(render);
  };

  const setMsg = (txt) => { msg.textContent = txt; };
  const setLocked = (v) => {
    busy = v;
    for (const el of panel.querySelectorAll('button')) {
      if (v) el.disabled = true;
    }
    if (!v) renderMenu();
  };

  const cleanup = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(rafId);
    clearTimeout(orientTimer);
    if (ro) { ro.disconnect(); ro = null; }
    window.removeEventListener('resize', resize);
    window.removeEventListener('orientationchange', onOrient);
    window.removeEventListener('keydown', onKey);
    ov.remove();
    if (activeCleanup === cleanup) activeCleanup = null;
  };
  activeCleanup = cleanup;

  const finish = (result) => {
    if (ended) return;
    const finalResult = S.isTeamWiped() && result !== 'lose' ? 'lose' : result;
    const act = S.active();
    S.syncHeroArg();
    const remHp = act ? clamp(Math.round(act.hp), 0, act.maxHp) : 0;
    cleanup();
    if (typeof onEnd === 'function') onEnd(finalResult, remHp, act);
  };

  const animateLunge = async (fx, dx, dy) => {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      if (ended) return;
      const p = Math.sin((i / steps) * Math.PI);
      fx.ox = dx * p;
      fx.oy = dy * p;
      await sleep(22);
    }
    fx.ox = 0;
    fx.oy = 0;
  };

  const checkStatusBeforeAct = async (mon, isHero) => {
    const st = mon.status;
    if (!st || st === 'none') return true;
    if (st === 'sleep') {
      if (Math.random() < 0.35) {
        mon.status = 'none';
        syncHuds();
        setMsg(`${mon.name}醒过来了！`);
        await sleep(420);
        return true;
      }
      setMsg(`${mon.name}正在呼呼大睡，无法行动！`);
      await sleep(500);
      return false;
    }
    if (st === 'freeze') {
      if (Math.random() < 0.25) {
        mon.status = 'none';
        syncHuds();
        setMsg(`${mon.name}解冻了！`);
        await sleep(420);
        return true;
      }
      setMsg(`${mon.name}冻住了，无法行动！`);
      await sleep(500);
      return false;
    }
    if (st === 'paralysis' && Math.random() < 0.25) {
      setMsg(`${mon.name}因麻痹身体无法动弹！`);
      await sleep(480);
      return false;
    }
    return Boolean(isHero || true);
  };

  const applyEndTurnStatus = async () => {
    const act = S.active();
    const actors = [
      { mon: act, fx: hFx, pos: () => { const p = heroPos(); return { x: p.hx, y: p.hy, sz: p.hSize }; }, isHero: true },
      ...S.aliveEnemies().map(({ mon, idx }) => ({
        mon, fx: eFxList[idx],
        pos: () => { const p = enemyPos(idx); return { x: p.ex, y: p.ey, sz: p.eSize }; },
        isHero: false,
      })),
    ];
    for (const a of actors) {
      if (ended || !a.mon || a.mon.hp <= 0) continue;
      if (a.mon.status !== 'burn' && a.mon.status !== 'poison') continue;
      const { x, y, sz } = a.pos();
      const label = a.mon.status === 'burn' ? '灼伤' : '中毒';
      if (a.isHero && isDbgInvincible()) {
        popText(x, y - sz * 0.72, '无敌', '#ffe066');
        setMsg(`无敌生效！${a.mon.name}免疫了${label}伤害！`);
        await sleep(400);
        continue;
      }
      const chip = Math.max(1, Math.round(a.mon.maxHp / 16));
      a.mon.hp = Math.max(0, a.mon.hp - chip);
      const col = a.mon.status === 'burn' ? '#f97316' : '#a855f7';
      a.fx.hit = 0.25;
      burst(x, y - sz * 0.45, col, 8);
      popText(x, y - sz * 0.72, `-${chip}`, col);
      syncHuds();
      setMsg(`${a.mon.name}受到${label}伤害 -${chip}！`);
      await sleep(440);
      if (a.mon.hp <= 0) {
        a.fx.oy = 14;
        a.fx.alpha = 0.2;
        setMsg(`${a.mon.name}失去了战斗能力！`);
        await sleep(580);
      }
    }
  };

  const settleAfterExchange = async () => {
    if (ended) return false;
    S.syncHeroArg();
    const out = S.checkOutcome();
    if (out === 'win') {
      setMsg('对手全部倒下了！战斗胜利！');
      await sleep(680);
      finish('win');
      return true;
    }
    if (out === 'lose') {
      setMsg('队伍已无可以战斗的宝可梦…');
      await sleep(760);
      finish('lose');
      return true;
    }
    if (out === 'force-switch') {
      S.forcedSwitch = true;
      S.resetMenu('force-switch');
      setMsg(`${S.active().name}倒下了！请选择接替出战的宝可梦！`);
      setLocked(false);
      return true;
    }
    S.turn += 1;
    S.resetMenu('root');
    setLocked(false);
    return false;
  };

  const executeSingleAttack = async (attacker, defender, mv, { isHero, eIdx = 0, skipPre = false }) => {
    if (ended || !attacker || attacker.hp <= 0 || !defender || defender.hp <= 0) return;
    if (!skipPre) {
      const canAct = await checkStatusBeforeAct(attacker, isHero);
      if (ended || !canAct) return;
    }

    const info = TYPE_INFO[mv.type] || TYPE_INFO.normal;
    if (!skipPre) setMsg(`${isHero ? '' : '野生的'}${attacker.name}使用了「${mv.name}」！`);
    const atkFx = isHero ? hFx : eFxList[eIdx];
    const defFx = isHero ? eFxList[eIdx] : hFx;
    const dPos = isHero ? enemyPos(eIdx) : heroPos();
    const tx = isHero ? dPos.ex : dPos.hx;
    const ty = isHero ? dPos.ey : dPos.hy;
    const tSz = isHero ? dPos.eSize : dPos.hSize;

    if (!skipPre) {
      await animateLunge(atkFx, isHero ? 18 : -18, isHero ? -8 : 8);
      if (ended) return;
    }

    if (mv.category === 'status') {
      const stPolicy = resolveDebugBattleHit({
        isHero,
        defenderHp: defender.hp,
        isStatus: true,
        invincible: isDbgInvincible(),
        eligible: dbgEligible,
      });
      if (stPolicy.blockStatus) {
        popText(tx, ty - tSz * 0.72, '无敌', '#ffe066');
        setMsg(`无敌生效！${defender.name}免疫了异常状态！`);
        await sleep(480);
        return;
      }
      if (mv.statusEffect && Math.random() * 100 <= mv.accuracy) {
        if (defender.status && defender.status !== 'none') {
          setMsg(`${defender.name}已经处于异常状态了！`);
        } else {
          defender.status = mv.statusEffect;
          syncHuds();
          burst(tx, ty - tSz * 0.45, STATUS_INFO[mv.statusEffect]?.color || '#fff', 14);
          setMsg(`${defender.name}陷入了${STATUS_INFO[mv.statusEffect]?.label || ''}状态！`);
        }
      } else {
        setMsg('但是没有产生效果！');
      }
      await sleep(560);
      return;
    }

    const res = calcDamage(attacker, defender, mv, {
      atkStages: isHero ? S.heroStages : S.enemyStages[eIdx],
      defStages: isHero ? S.enemyStages[eIdx] : S.heroStages,
    });
    if (res.missed) {
      popText(tx, ty - tSz * 0.72, '未命中', '#e2e8f0');
      setMsg(`但是没有命中${defender.name}！`);
      await sleep(500);
      return;
    }
    if (res.eff === 0) {
      popText(tx, ty - tSz * 0.72, '无效', '#cbd5e1');
      setMsg(`对${defender.name}似乎没有效果…`);
      await sleep(500);
      return;
    }
    const hitPolicy = resolveDebugBattleHit({
      isHero,
      res,
      defenderHp: defender.hp,
      isStatus: false,
      invincible: isDbgInvincible(),
      oneHit: isDbgOneHit(),
      eligible: dbgEligible,
    });
    if (hitPolicy.blocked) {
      popText(tx, ty - tSz * 0.72, '无敌', '#ffe066');
      setMsg(`无敌生效！${defender.name}免疫了此次伤害！`);
      await sleep(480);
      return;
    }
    const prevDefHp = defender.hp;
    const appliedDmg = hitPolicy.dmg;
    defender.hp = Math.max(0, defender.hp - appliedDmg);
    const actualLost = Math.max(0, prevDefHp - defender.hp);
    defFx.hit = 0.36;
    defFx.shake = 5;
    pulseStage(res.eff >= 2 || res.crit || hitPolicy.oneHitKo);
    burst(tx, ty - tSz * 0.45, info.color, res.eff >= 2 || hitPolicy.oneHitKo ? 22 : 14);
    popText(tx, ty - tSz * 0.76, `-${appliedDmg}`, res.eff >= 2 || res.crit || hitPolicy.oneHitKo ? '#ffe066' : '#ffffff');
    syncHuds();

    const notes = [];
    if (hitPolicy.oneHitKo) notes.push('一击必杀！');
    if (res.crit) notes.push('击中要害！');
    if (res.eff >= 2) notes.push('效果拔群！');
    else if (res.eff < 1) notes.push('效果不太理想…');
    if (mv.falseSwipe && defender.hp === 1) notes.push('手下留情！');
    setMsg(`造成 ${appliedDmg} 点伤害！${notes.join(' ')}`);
    await sleep(560);
    if (ended) return;

    if (mv.drainRatio > 0 && actualLost > 0 && attacker.hp < attacker.maxHp) {
      const heal = Math.max(1, Math.round(actualLost * mv.drainRatio));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      const aP = isHero ? heroPos() : enemyPos(eIdx);
      popText(isHero ? aP.hx : aP.ex, (isHero ? aP.hy : aP.ey) - (isHero ? aP.hSize : aP.eSize) * 0.7, `+${heal}`, '#6ee7b7');
      syncHuds();
      setMsg(`${attacker.name}吸取了 ${heal} 点体力！`);
      await sleep(420);
    }
    if (mv.recoilRatio > 0 && actualLost > 0 && attacker.hp > 0) {
      if (isHero && isDbgInvincible()) {
        const aP = heroPos();
        popText(aP.hx, aP.hy - aP.hSize * 0.72, '无敌', '#ffe066');
        setMsg(`无敌生效！${attacker.name}免疫了反伤！`);
        await sleep(400);
      } else {
        const recoilBase = hitPolicy.oneHitKo ? actualLost : appliedDmg;
        const rec = Math.max(1, Math.round(recoilBase * mv.recoilRatio));
        attacker.hp = Math.max(0, attacker.hp - rec);
        atkFx.hit = 0.25;
        syncHuds();
        setMsg(`${attacker.name}受到了 ${rec} 点反伤！`);
        await sleep(420);
      }
    }
    if (defender.hp > 0 && mv.statusEffect && (!defender.status || defender.status === 'none') && Math.random() < mv.statusChance) {
      defender.status = mv.statusEffect;
      syncHuds();
      setMsg(`${defender.name}陷入了${STATUS_INFO[mv.statusEffect]?.label || ''}状态！`);
      await sleep(460);
    }
    if (defender.hp <= 0) {
      defFx.oy = 14;
      defFx.alpha = 0.2;
      setMsg(`${isHero ? '野生的' : ''}${defender.name}倒下了！`);
      await sleep(580);
    }
    if (attacker.hp <= 0) {
      atkFx.oy = 14;
      atkFx.alpha = 0.2;
      setMsg(`${attacker.name}倒下了！`);
      await sleep(560);
    }
  };

  const executeHeroMove = async (mv, targetIndices) => {
    const act = S.active();
    if (mv.isAoe && targetIndices.length > 1) {
      const canAct = await checkStatusBeforeAct(act, true);
      if (ended || !canAct) return;
      setMsg(`${act.name}使用了范围招式「${mv.name}」！`);
      await animateLunge(hFx, 16, -6);
      for (const eIdx of targetIndices) {
        if (ended || act.hp <= 0) break;
        const em = S.enemies[eIdx];
        if (!em || em.hp <= 0) continue;
        await executeSingleAttack(act, em, mv, { isHero: true, eIdx, skipPre: true });
      }
      return;
    }
    const eIdx = targetIndices[0] ?? S.primaryEnemy().idx;
    await executeSingleAttack(act, S.enemies[eIdx], mv, { isHero: true, eIdx });
  };

  const pickEnemyMove = (em) => {
    const moves = ensureMoves(em);
    const avail = moves.filter((m) => m.pp > 0);
    return avail.length ? avail[Math.floor(Math.random() * avail.length)] : getStruggleMove();
  };

  const runEnemyTurn = async () => {
    const alive = S.aliveEnemies();
    if (alive.length === 0 || S.active().hp <= 0) return;
    const attackerEntry = alive[0];
    const em = attackerEntry.mon;
    const mv = pickEnemyMove(em);
    if (!mv.isStruggle && mv.pp > 0) mv.pp -= 1;
    await executeSingleAttack(em, S.active(), mv, { isHero: false, eIdx: attackerEntry.idx });
  };

  const onCommitMove = async (moveIdx, targetIndices) => {
    if (ended || busy || S.isTeamWiped()) return;
    const act = S.active();
    const isStruggle = moveIdx === 'struggle';
    const mv = isStruggle ? getStruggleMove() : ensureMoves(act)[moveIdx];
    if (!mv || (!isStruggle && mv.pp <= 0)) {
      setMsg('该招式 PP 已耗尽！');
      return;
    }
    setLocked(true);
    if (!isStruggle) mv.pp -= 1;

    const firstAlive = S.aliveEnemies()[0];
    if (!firstAlive) return settleAfterExchange();
    const eMove = pickEnemyMove(firstAlive.mon);
    const order = getTurnOrder(act, mv, S.heroStages, firstAlive.mon, eMove, S.enemyStages[firstAlive.idx]);

    if (order === 'A') {
      await executeHeroMove(mv, targetIndices);
      if (!ended && S.aliveEnemies().length > 0 && act.hp > 0) {
        const nextE = S.aliveEnemies()[0];
        if (nextE.idx === firstAlive.idx) {
          if (!eMove.isStruggle && eMove.pp > 0) eMove.pp -= 1;
          await executeSingleAttack(nextE.mon, act, eMove, { isHero: false, eIdx: nextE.idx });
        } else {
          await runEnemyTurn();
        }
      }
    } else {
      if (!eMove.isStruggle && eMove.pp > 0) eMove.pp -= 1;
      await executeSingleAttack(firstAlive.mon, act, eMove, { isHero: false, eIdx: firstAlive.idx });
      if (!ended && act.hp > 0 && S.aliveEnemies().length > 0) {
        const validTargets = targetIndices.filter((idx) => S.enemies[idx]?.hp > 0);
        const finalTargets = validTargets.length ? validTargets : [S.aliveEnemies()[0].idx];
        await executeHeroMove(mv, finalTargets);
      }
    }
    if (!ended) await applyEndTurnStatus();
    await settleAfterExchange();
  };

  const onThrowBall = async (item, targetIdx) => {
    if (ended || busy || S.isTeamWiped()) return;
    const target = S.enemies[targetIdx];
    const check = canUseItemOnTarget(item, target, { isEnemy: true, bag: S.bag, itemKey: item.key, teamWiped: S.isTeamWiped() });
    if (!check.ok) {
      setMsg(check.reason || '无法使用精灵球');
      return;
    }
    setLocked(true);
    if (!consumeBagItem(S.bag, item.key, item.virtual)) {
      setMsg('精灵球库存不足！');
      setLocked(false);
      return;
    }

    setMsg(`投出了${item.name}！`);
    const { hx, hy } = heroPos();
    const { ex, ey, eSize } = enemyPos(targetIdx);
    const eFx = eFxList[targetIdx];
    ball.active = true;
    ball.flash = false;
    ball.r = 7;
    for (let i = 1; i <= 14; i++) {
      if (ended) return;
      const p = i / 14;
      ball.x = hx + 18 + (ex - hx - 18) * p;
      ball.y = hy - 34 + (ey - eSize * 0.38 - (hy - 34)) * p - Math.sin(p * Math.PI) * 44;
      ball.rot = p * Math.PI * 3;
      await sleep(22);
    }
    eFx.scale = 0.08;
    eFx.alpha = 0;
    ball.flash = true;
    burst(ex, ey - eSize * 0.38, '#ffe066', 16);
    await sleep(160);
    ball.flash = false;

    const rate = calcCatchRate(item, target, S.active(), S.turn);
    const caught = item.guaranteed ? true : Math.random() < rate;
    const shakes = caught ? 3 : 1 + Math.floor(Math.random() * 2);
    for (let s = 0; s < shakes; s++) {
      if (ended) return;
      for (const ang of [-0.55, 0.55, -0.35, 0]) {
        ball.rot = ang;
        await sleep(75);
      }
      await sleep(220);
    }
    if (caught) {
      ball.flash = true;
      burst(ex, ey - eSize * 0.38, '#ffe066', 20);
      // Preserve residual HP on caught enemy reference (never reset or zero it out).
      target.hp = Math.max(1, Math.round(target.hp));
      S.syncHeroArg();
      setMsg(`太好了！成功捕获了${target.name}（残血 ${target.hp}/${target.maxHp}）！`);
      await sleep(740);
      return finish('caught');
    }
    ball.active = false;
    eFx.scale = 1;
    eFx.alpha = 1;
    burst(ex, ey - eSize * 0.38, '#ffffff', 12);
    setMsg(`可惜！${target.name}挣脱了${item.name}！`);
    await sleep(520);
    await runEnemyTurn();
    if (!ended) await applyEndTurnStatus();
    await settleAfterExchange();
  };

  const onUseAllyItem = async (item, allyIdx, moveIdx = null) => {
    if (ended || busy || S.isTeamWiped()) return;
    const target = S.team[allyIdx];
    const check = canUseItemOnTarget(item, target, {
      isEnemy: false, isActive: allyIdx === S.activeIdx, bag: S.bag, itemKey: item.key, moveIdx, teamWiped: S.isTeamWiped(),
    });
    if (!check.ok) {
      setMsg(check.reason || '当前无法使用该道具');
      return;
    }
    setLocked(true);
    if (!consumeBagItem(S.bag, item.key, item.virtual)) {
      setMsg('道具库存不足！');
      setLocked(false);
      return;
    }
    const text = applyItemToAlly(item, target, {
      moveIdx,
      stages: allyIdx === S.activeIdx ? S.heroStages : null,
    });
    syncHuds();
    if (allyIdx === S.activeIdx) {
      const { hx, hy, hSize } = heroPos();
      burst(hx, hy - hSize * 0.45, '#6ee7b7', 14);
    }
    setMsg(text);
    await sleep(600);
    if (!ended) await runEnemyTurn();
    if (!ended) await applyEndTurnStatus();
    await settleAfterExchange();
  };

  const onUseFleeItem = async (item) => {
    if (ended || busy || S.isTeamWiped() || S.forcedSwitch) return;
    const check = canUseItemOnTarget(item, null, {
      bag: S.bag,
      itemKey: item.key,
      teamWiped: S.isTeamWiped(),
      enemy: S.escapeEnemies(),
    });
    if (!check.ok) {
      setMsg(check.reason || '无法使用');
      return;
    }
    setLocked(true);
    if (!consumeBagItem(S.bag, item.key, item.virtual)) {
      setMsg('道具库存不足！');
      setLocked(false);
      return;
    }
    setMsg(`使用了${item.name}！成功脱离战斗！`);
    for (let i = 1; i <= 8; i++) {
      if (ended) return;
      hFx.ox = -i * 6;
      hFx.alpha = 1 - i * 0.1;
      await sleep(26);
    }
    await sleep(200);
    return finish('flee');
  };

  const onFlee = async () => {
    if (ended || busy || S.forcedSwitch || S.isTeamWiped()) return;
    const mode = S.escapeMode();
    if (mode === 'locked') {
      setMsg(S.fleeBlockReason() || '主动挑战锁定，禁止逃跑、投降、捕获或任何道具脱战！');
      return;
    }
    if (S.isFleeBlocked()) {
      const reason = S.fleeBlockReason() || '当前战斗不可常规逃跑，请使用烟雾弹或逃脱按键！';
      const escItems = S.getEscapeItems();
      setMsg(reason);
      if (escItems.length > 0 && S.topMenu().layer !== 'bag-items') {
        S.pushMenu({ layer: 'bag-items', groupId: 'tactical', groupLabel: '战术' });
        renderMenu();
      }
      return;
    }
    setLocked(true);
    S.fleeAttempts += 1;
    const rate = calcFleeRate(S.active(), S.primaryEnemy().mon, S.fleeAttempts);
    if (Math.random() < rate) {
      setMsg('成功逃脱了！');
      for (let i = 1; i <= 8; i++) {
        if (ended) return;
        hFx.ox = -i * 6;
        hFx.alpha = 1 - i * 0.1;
        await sleep(26);
      }
      await sleep(220);
      return finish('flee');
    }
    setMsg('没能逃掉！');
    await sleep(500);
    await runEnemyTurn();
    if (!ended) await applyEndTurnStatus();
    await settleAfterExchange();
  };

  const onSwitchMon = async (idx, forced = false) => {
    if (ended || busy || S.isTeamWiped()) return;
    const prevName = S.active().name;
    const res = S.switchTo(idx, { forced });
    if (!res.ok) {
      setMsg(res.reason || '无法替换');
      return;
    }
    hFx.ox = 0;
    hFx.oy = 0;
    hFx.alpha = 1;
    hFx.scale = 1;
    syncHuds();
    if (forced) {
      setMsg(`去吧！${res.mon.name}接替出战！`);
      renderMenu();
      return;
    }
    setLocked(true);
    setMsg(`回来吧${prevName}！去吧，${res.mon.name}！`);
    await sleep(560);
    if (!ended) await runEnemyTurn();
    if (!ended) await applyEndTurnStatus();
    await settleAfterExchange();
  };

  const addBackBtn = (label = '返回', extra = null) => {
    const nav = makeEl('div', 'pb-nav');
    if (extra) nav.appendChild(extra);
    if (!S.forcedSwitch) {
      const back = makeEl('button', 'pb-nav-btn compact', label);
      back.type = 'button';
      back.addEventListener('click', () => {
        if (busy) return;
        if (S.popMenu()) renderMenu();
      });
      nav.appendChild(back);
    }
    panel.appendChild(nav);
  };

  const renderRoot = () => {
    const grid = makeEl('div', 'pb-grid pb-root-grid');
    const mode = S.escapeMode();
    const escItems = S.getEscapeItems();
    const fleeSub = mode === 'locked'
      ? '锁定挑战 · 禁逃禁投降'
      : mode === 'smoke_only'
        ? (escItems.length ? '禁逃 · 可用烟雾弹' : '禁逃 · 需烟雾弹')
        : mode === 'no_flee'
          ? (escItems.length ? `禁逃 · 可用${escItems[0].name}` : '常规禁逃 · 需烟雾弹')
          : '尝试脱离战斗';
    const items = [
      { cls: 'fight', label: '战斗', sub: '四招 / PP / 目标', ico: BATTLE_UI_ICONS.fight, fn: () => { S.pushMenu({ layer: 'moves' }); renderMenu(); } },
      { cls: 'bag', label: '背包', sub: '球 / 药 / 战术', ico: BATTLE_UI_ICONS.bag, fn: () => { S.pushMenu({ layer: 'bag-cats' }); renderMenu(); } },
      { cls: 'team', label: '宝可梦', sub: `队伍 ${S.team.filter((m) => m.hp > 0).length}/${S.team.length}`, ico: BATTLE_UI_ICONS.team, fn: () => { S.pushMenu({ layer: 'team' }); renderMenu(); } },
      { cls: 'flee', label: '逃跑', sub: fleeSub, ico: BATTLE_UI_ICONS.flee, fn: onFlee },
    ];
    items.forEach((it) => {
      const btn = makeEl('button', `pb-root-btn ${it.cls}`);
      btn.type = 'button';
      btn.disabled = busy;
      const ico = makeImg(it.ico, 'pb-ico');
      if (ico) btn.appendChild(ico);
      const tx = makeEl('span', '', it.label);
      const sm = makeEl('small', '', it.sub);
      btn.append(tx, sm);
      btn.addEventListener('click', () => { if (!busy) it.fn(); });
      grid.appendChild(btn);
      currentKeyActions.push(it.fn);
    });
    panel.appendChild(grid);
  };

  const renderMoves = () => {
    const act = S.active();
    const moves = ensureMoves(act);
    const aliveEnemies = S.aliveEnemies();
    const primary = aliveEnemies[0]?.mon || S.enemies[0];
    const anyPp = hasAnyPp(act);
    const grid = makeEl('div', 'pb-grid');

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
      const mode = resolveMoveTargetMode(mv, aliveEnemies.map((e) => e.mon), []);
      if (!mode.needsSelect) {
        const targetIdx = aliveEnemies[0]?.idx ?? 0;
        onCommitMove(idx, [targetIdx]);
      } else {
        S.pushMenu({ layer: 'target', moveIdx: idx, mode });
        renderMenu();
      }
    };

    if (!anyPp) {
      const btn = makeEl('button', 'pb-btn is-struggle');
      btn.type = 'button';
      btn.style.gridColumn = 'span 2';
      btn.disabled = busy;
      btn.append(
        makeEl('div', 'pb-mname', '挣扎（全部 PP 已耗尽）'),
        makeEl('div', 'pb-mbot', '威力 45 · 自身承受少量反伤'),
      );
      btn.addEventListener('click', () => pickMove('struggle'));
      grid.appendChild(btn);
      currentKeyActions.push(() => pickMove('struggle'));
    } else {
      for (let i = 0; i < 4; i++) {
        const mv = moves[i];
        if (!mv) {
          const empty = makeEl('button', 'pb-btn is-empty', '—');
          empty.type = 'button';
          empty.disabled = true;
          grid.appendChild(empty);
          currentKeyActions.push(null);
          continue;
        }
        const eff = !isMultiEnemy ? effBadge(getTypeEff(mv.type, primary)) : null;
        const cat = CATEGORY_INFO[mv.category] || CATEGORY_INFO.physical;
        const btn = makeEl('button', `pb-btn${showMoveDetail && S.moveDetailIdx === i ? ' is-selected' : ''}`);
        btn.type = 'button';
        btn.disabled = busy || mv.pp <= 0;
        const top = makeEl('div', 'pb-mtop');
        top.appendChild(makeEl('span', 'pb-mname', mv.name));
        if (eff) top.appendChild(makeEl('span', `pb-badge ${eff.cls}`, eff.text));
        else if (mv.isAoe) top.appendChild(makeEl('span', 'pb-badge warn', '群攻'));
        const bot = makeEl('div', 'pb-mbot');
        const meta = makeEl('span', 'pb-mmeta');
        meta.append(makeTypeTag(mv.type), makeEl('span', '', `${cat.short}·${mv.power || '变化'}`));
        const ppCls = mv.pp <= 0 ? 'pb-pp zero' : mv.pp / mv.maxPp <= 0.25 ? 'pb-pp low' : 'pb-pp';
        bot.append(meta, makeEl('span', ppCls, `PP ${mv.pp}/${mv.maxPp}`));
        btn.append(top, bot);
        btn.addEventListener('click', () => { if (!busy) pickMove(i); });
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
        const box = makeEl('div', 'pb-detail-box');
        const top = makeEl('div', 'pb-detail-top');
        top.append(
          makeEl('span', '', `${mv.name} · ${cat.label} · 命中 ${mv.accuracy}% · 优先度 ${mv.priority >= 0 ? `+${mv.priority}` : mv.priority}`),
          makeEl('span', 'pb-badge ok', getMoveTargetHint(mv)),
        );
        const go = makeEl('button', 'pb-nav-btn primary compact', '出招');
        go.type = 'button';
        go.disabled = busy || mv.pp <= 0;
        go.addEventListener('click', () => {
          if (busy || mv.pp <= 0) return;
          const prev = showMoveDetail;
          showMoveDetail = false;
          pickMove(idx);
          if (!busy && prev) showMoveDetail = true;
        });
        top.appendChild(go);
        box.append(top, makeEl('div', 'pb-detail-desc', mv.desc || '无额外效果。'));
        panel.appendChild(box);
      }
    }

    const detailBtn = makeEl('button', `pb-nav-btn${showMoveDetail ? ' is-on' : ''}`, showMoveDetail ? '关闭详情' : '招式详情');
    detailBtn.type = 'button';
    detailBtn.disabled = busy || !anyPp;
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
    const alive = S.aliveEnemies();
    const head = makeEl('div', `pb-subhead${top.mode?.friendlyFire ? ' warn' : ''}`);
    head.appendChild(makeEl('strong', '', top.mode?.mode === 'aoe' ? `范围确认：${mv.name}` : `选择目标：${mv.name}`));
    if (top.mode?.friendlyFire) head.appendChild(makeEl('span', 'pb-badge warn', '可能误伤队友'));
    panel.appendChild(head);

    const scroll = makeEl('div', 'pb-scroll');
    if (top.mode?.mode === 'aoe') {
      const names = alive.map((e) => `${e.mon.name}(Lv.${e.mon.level})`).join('、');
      const card = makeEl('button', `pb-rowbtn${top.mode.friendlyFire ? ' aoe-warn' : ''}`);
      card.type = 'button';
      card.disabled = busy;
      const info = makeEl('div', 'pb-row-info');
      info.append(
        makeEl('div', 'pb-row-title', `覆盖目标：${names}`),
        makeEl('div', 'pb-row-sub', top.mode.friendlyFire ? '注意：此范围招式会波及同场队友' : '覆盖敌方全体目标'),
      );
      card.append(info, makeEl('span', 'pb-badge super', '确认释放'));
      card.addEventListener('click', () => onCommitMove(top.moveIdx, alive.map((e) => e.idx)));
      scroll.appendChild(card);
      currentKeyActions.push(() => onCommitMove(top.moveIdx, alive.map((e) => e.idx)));
    } else {
      alive.forEach((entry) => {
        const em = entry.mon;
        const eff = effBadge(getTypeEff(mv.type, em));
        const btn = makeEl('button', 'pb-rowbtn');
        btn.type = 'button';
        btn.disabled = busy;
        const left = makeEl('div', 'pb-row-left');
        const ico = makeImg(monIconSrc(em), 'pb-mon-ico');
        if (ico) left.appendChild(ico);
        const info = makeEl('div', 'pb-row-info');
        const t = makeEl('div', 'pb-row-title', `${em.name} Lv.${em.level}`);
        if (eff) t.appendChild(makeEl('span', `pb-badge ${eff.cls}`, eff.text));
        const bar = makeEl('div', 'pb-mini-hp');
        const barFill = makeEl('i');
        barFill.style.width = `${clamp((em.hp / em.maxHp) * 100, 0, 100)}%`;
        barFill.style.background = hpColor(em.hp / em.maxHp);
        bar.appendChild(barFill);
        info.append(t, bar);
        left.appendChild(info);
        btn.append(left, makeEl('div', 'pb-row-right', `${em.hp}/${em.maxHp}`));
        btn.addEventListener('click', () => onCommitMove(top.moveIdx, [entry.idx]));
        scroll.appendChild(btn);
        currentKeyActions.push(() => onCommitMove(top.moveIdx, [entry.idx]));
      });
    }
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagCats = () => {
    const groups = getAvailableBagGroups(S.bag, { legacyBallFallback: S.legacyBallFallback });
    const captureBlocked = S.isCaptureBlocked();
    const grid = makeEl('div', 'pb-cat-grid');
    groups.forEach((g) => {
      const total = g.items.reduce((s, it) => s + (Number.isFinite(it.qty) ? it.qty : 1), 0);
      const isCapBlocked = g.id === 'capture' && captureBlocked;
      const btn = makeEl('button', 'pb-cat-btn');
      btn.type = 'button';
      btn.disabled = busy || g.items.length === 0 || isCapBlocked;
      const ico = makeImg(BATTLE_UI_ICONS[g.id], 'pb-ico sm');
      if (ico) btn.appendChild(ico);
      const countText = isCapBlocked ? '禁捕' : (g.items.some((it) => it.virtual) ? '备用' : `${total} 件`);
      btn.append(makeEl('strong', '', g.label), makeEl('small', '', g.items.length || isCapBlocked ? countText : '空'));
      const open = () => {
        if (isCapBlocked) { setMsg(S.captureBlockReason() || '当前战斗不可捕获！'); return; }
        if (g.items.length === 0) return;
        S.pushMenu({ layer: 'bag-items', groupId: g.id, groupLabel: g.label });
        renderMenu();
      };
      btn.addEventListener('click', () => { if (!busy) open(); });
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
    const head = makeEl('div', 'pb-subhead');
    head.appendChild(makeEl('strong', '', `背包 · ${top.groupLabel}`));
    head.appendChild(makeEl('span', '', S.bag ? '真实库存' : '演示模式'));
    panel.appendChild(head);

    const scroll = makeEl('div', 'pb-scroll');
    if (items.length === 0) {
      scroll.appendChild(makeEl('div', 'pb-empty', '该分组暂无可用道具'));
    } else {
      const escEnemies = S.escapeEnemies();
      items.forEach((item) => {
        let blockReason = '';
        if (item.usableInBattle === false) {
          blockReason = '不可在战斗中使用';
        } else if (item.group === 'capture') {
          const capCheck = canUseItemOnTarget(item, S.primaryEnemy().mon, {
            isEnemy: true, bag: S.bag, itemKey: item.key, teamWiped: S.isTeamWiped(),
          });
          if (!capCheck.ok) blockReason = capCheck.reason || '当前不可捕获';
        } else if (item.forceFlee) {
          const escCheck = canUseItemOnTarget(item, null, {
            bag: S.bag, itemKey: item.key, teamWiped: S.isTeamWiped(), enemy: escEnemies,
          });
          if (!escCheck.ok) blockReason = escCheck.reason || '当前不可脱战';
        }
        const usableFlag = !blockReason;
        const btn = makeEl('button', 'pb-rowbtn');
        btn.type = 'button';
        btn.disabled = busy || !usableFlag;
        const left = makeEl('div', 'pb-row-left');
        const ico = makeImg(battleItemIconUrl(item.iconKey), 'pb-ico');
        if (ico) left.appendChild(ico);
        const info = makeEl('div', 'pb-row-info');
        const subDesc = blockReason ? `${item.desc ? `${item.desc} · ` : ''}${blockReason}` : (item.desc || '');
        info.append(makeEl('div', 'pb-row-title', item.name), makeEl('div', 'pb-row-sub', subDesc));
        left.appendChild(info);
        const right = makeEl('div', 'pb-row-right', item.virtual ? '备用' : `×${item.qty}`);
        btn.append(left, right);
        const onPick = () => {
          if (!usableFlag) { setMsg(blockReason || '该道具不可在战斗中使用'); return; }
          if (item.group === 'capture') {
            const alive = S.aliveEnemies();
            if (alive.length === 1) onThrowBall(item, alive[0].idx);
            else { S.pushMenu({ layer: 'bag-target', mode: 'enemy', item }); renderMenu(); }
          } else if (item.forceFlee) {
            onUseFleeItem(item);
          } else if (item.buff) {
            onUseAllyItem(item, S.activeIdx);
          } else if (item.target === 'ally-move') {
            if (S.team.length === 1) S.pushMenu({ layer: 'bag-move', allyIdx: S.activeIdx, item });
            else S.pushMenu({ layer: 'bag-target', mode: 'ally-move', item });
            renderMenu();
          } else if (S.team.length === 1) {
            onUseAllyItem(item, S.activeIdx);
          } else {
            S.pushMenu({ layer: 'bag-target', mode: 'ally', item });
            renderMenu();
          }
        };
        btn.addEventListener('click', () => { if (!busy) onPick(); });
        scroll.appendChild(btn);
        currentKeyActions.push(usableFlag ? onPick : null);
      });
    }
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagTarget = (top) => {
    const item = top.item;
    const head = makeEl('div', 'pb-subhead');
    head.appendChild(makeEl('strong', '', `选择对象：${item.name}`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'pb-scroll');

    if (top.mode === 'enemy') {
      S.aliveEnemies().forEach((entry) => {
        const em = entry.mon;
        const btn = makeEl('button', 'pb-rowbtn');
        btn.type = 'button';
        btn.disabled = busy;
        const left = makeEl('div', 'pb-row-left');
        const ico = makeImg(monIconSrc(em), 'pb-mon-ico');
        if (ico) left.appendChild(ico);
        const info = makeEl('div', 'pb-row-info');
        info.append(makeEl('div', 'pb-row-title', `${em.name} Lv.${em.level}`), makeEl('div', 'pb-row-sub', `HP ${em.hp}/${em.maxHp}`));
        left.appendChild(info);
        btn.append(left, makeEl('span', 'pb-badge super', '投球'));
        btn.addEventListener('click', () => onThrowBall(item, entry.idx));
        scroll.appendChild(btn);
        currentKeyActions.push(() => onThrowBall(item, entry.idx));
      });
    } else {
      S.team.forEach((m, idx) => {
        const check = canUseItemOnTarget(item, m, {
          isEnemy: false, isActive: idx === S.activeIdx, bag: S.bag, itemKey: item.key,
        });
        const btn = makeEl('button', `pb-rowbtn${m.hp <= 0 ? ' is-faint' : idx === S.activeIdx ? ' is-active' : ''}`);
        btn.type = 'button';
        btn.disabled = busy || !check.ok;
        const left = makeEl('div', 'pb-row-left');
        const ico = makeImg(monIconSrc(m), 'pb-mon-ico');
        if (ico) left.appendChild(ico);
        const info = makeEl('div', 'pb-row-info');
        const t = makeEl('div', 'pb-row-title', `${m.name} Lv.${m.level}`);
        const sb = makeStatusBadge(m.status);
        if (sb) t.appendChild(sb);
        info.append(t, makeEl('div', 'pb-row-sub', `HP ${m.hp}/${m.maxHp}${check.ok ? '' : ` · ${check.reason}`}`));
        left.appendChild(info);
        btn.append(left, makeEl('span', `pb-badge ${check.ok ? 'ok' : 'weak'}`, check.ok ? '使用' : '不可'));
        const onPick = () => {
          if (top.mode === 'ally-move') {
            S.pushMenu({ layer: 'bag-move', allyIdx: idx, item });
            renderMenu();
          } else {
            onUseAllyItem(item, idx);
          }
        };
        btn.addEventListener('click', () => { if (!busy && check.ok) onPick(); });
        scroll.appendChild(btn);
        currentKeyActions.push(check.ok ? onPick : null);
      });
    }
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderBagMove = (top) => {
    const mon = S.team[top.allyIdx];
    const moves = ensureMoves(mon);
    const head = makeEl('div', 'pb-subhead');
    head.appendChild(makeEl('strong', '', `选择恢复招式：${mon.name}`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'pb-scroll');
    moves.forEach((mv, idx) => {
      const ok = mv.pp < mv.maxPp;
      const btn = makeEl('button', 'pb-rowbtn');
      btn.type = 'button';
      btn.disabled = busy || !ok;
      const info = makeEl('div', 'pb-row-info');
      info.append(makeEl('div', 'pb-row-title', mv.name), makeEl('div', 'pb-row-sub', `PP ${mv.pp}/${mv.maxPp}${ok ? '' : ' · 已满'}`));
      btn.append(info, makeTypeTag(mv.type));
      btn.addEventListener('click', () => { if (!busy && ok) onUseAllyItem(top.item, top.allyIdx, idx); });
      scroll.appendChild(btn);
      currentKeyActions.push(ok ? () => onUseAllyItem(top.item, top.allyIdx, idx) : null);
    });
    panel.appendChild(scroll);
    addBackBtn('返回');
  };

  const renderTeam = (forced = false) => {
    const head = makeEl('div', `pb-subhead${forced ? ' warn' : ''}`);
    head.appendChild(makeEl('strong', '', forced ? '强制换人：请选择接替出战的宝可梦' : `选择宝可梦（${S.team.length}/6）`));
    panel.appendChild(head);
    const scroll = makeEl('div', 'pb-scroll');
    const grid = makeEl('div', 'pb-team-grid');

    S.team.forEach((m, idx) => {
      const isActive = idx === S.activeIdx;
      const fainted = m.hp <= 0;
      const row = makeEl('button', `pb-rowbtn${fainted ? ' is-faint' : isActive ? ' is-active' : ''}`);
      row.type = 'button';
      row.disabled = busy || (forced && (isActive || fainted));
      const left = makeEl('div', 'pb-row-left');
      const ico = makeImg(monIconSrc(m), 'pb-mon-ico');
      if (ico) left.appendChild(ico);
      const info = makeEl('div', 'pb-row-info');
      const title = makeEl('div', 'pb-row-title', `${m.name} Lv.${m.level}`);
      if (isActive) title.appendChild(makeEl('span', 'pb-badge ok', '出战'));
      else if (fainted) title.appendChild(makeEl('span', 'pb-badge immune', '濒死'));
      const sb = makeStatusBadge(m.status);
      if (sb) title.appendChild(sb);
      const bar = makeEl('div', 'pb-mini-hp');
      const bf = makeEl('i');
      bf.style.width = `${clamp((m.hp / m.maxHp) * 100, 0, 100)}%`;
      bf.style.background = hpColor(m.hp / m.maxHp);
      bar.appendChild(bf);
      info.append(title, bar);
      left.appendChild(info);
      const right = makeEl('div', 'pb-row-right', `${m.hp}/${m.maxHp}`);
      row.append(left, right);
      const onTap = () => {
        if (forced) {
          onSwitchMon(idx, true);
        } else {
          S.pushMenu({ layer: 'team-detail', memberIdx: idx });
          renderMenu();
        }
      };
      row.addEventListener('click', () => { if (!busy) onTap(); });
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
    const scroll = makeEl('div', 'pb-scroll');
    const card = makeEl('div', 'pb-detail-box');
    const head = makeEl('div', 'pb-detail-top');
    const nameGrp = makeEl('span', '', `${m.name} Lv.${m.level} · HP ${m.hp}/${m.maxHp}`);
    const typeGrp = makeEl('span', 'pb-mmeta');
    types.forEach((t) => typeGrp.appendChild(makeTypeTag(t)));
    const sb = makeStatusBadge(m.status);
    if (sb) typeGrp.appendChild(sb);
    head.append(nameGrp, typeGrp);

    const statGrid = makeEl('div', 'pb-detail-stats');
    [
      ['物攻', stats.atk], ['物防', stats.def], ['速度', stats.spe],
      ['特攻', stats.spa], ['特防', stats.spd], ['体力', stats.hp],
    ].forEach(([lbl, val]) => {
      const ch = makeEl('div', 'pb-stat-chip');
      ch.append(makeEl('span', '', lbl), document.createTextNode(String(val)));
      statGrid.appendChild(ch);
    });

    const mGrid = makeEl('div', 'pb-detail-moves');
    ensureMoves(m).forEach((mv) => {
      const d = makeEl('div', 'pb-dmove');
      const mt = makeEl('div', 'pb-mtop');
      mt.append(makeEl('span', '', mv.name), makeTypeTag(mv.type));
      d.append(mt, makeEl('span', '', `PP ${mv.pp}/${mv.maxPp} · 威${mv.power || '-'}`));
      mGrid.appendChild(d);
    });
    card.append(head, statGrid, mGrid);
    scroll.appendChild(card);
    panel.appendChild(scroll);

    const swBtn = makeEl('button', 'pb-nav-btn danger', isActive ? '已在场上' : fainted ? '无法出战' : '换上出战');
    swBtn.type = 'button';
    swBtn.disabled = busy || isActive || fainted;
    swBtn.addEventListener('click', () => {
      if (!busy && !isActive && !fainted) onSwitchMon(idx, false);
    });
    addBackBtn('返回', swBtn);
  };

  const renderMenu = () => {
    panel.innerHTML = '';
    currentKeyActions = [];
    const top = S.topMenu();
    if (top.layer === 'root') renderRoot();
    else if (top.layer === 'moves') renderMoves();
    else if (top.layer === 'target') renderTarget(top);
    else if (top.layer === 'bag-cats') renderBagCats();
    else if (top.layer === 'bag-items') renderBagItems(top);
    else if (top.layer === 'bag-target') renderBagTarget(top);
    else if (top.layer === 'bag-move') renderBagMove(top);
    else if (top.layer === 'team') renderTeam(false);
    else if (top.layer === 'team-detail') renderTeamDetail(top);
    else if (top.layer === 'force-switch') renderTeam(true);
    else renderRoot();
  };

  const onKey = (ev) => {
    if (ended || busy || S.isTeamWiped()) return;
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

  syncHuds();
  const initialWiped = S.checkOutcome() === 'lose';
  if (initialWiped) {
    busy = true;
    setMsg('队伍已无可以战斗的宝可梦！');
    setTimeout(() => finish('lose'), 350);
  } else {
    const firstE = S.primaryEnemy().mon;
    const intro = isMultiEnemy
      ? `遭遇了 ${S.enemies.map((e) => `${enemyPrefix(e)}${e.name}(Lv.${e.level})`).join('、')}！`
      : `${enemyPrefix(firstE)}${firstE.name}（Lv.${firstE.level}）出现了！`;
    setMsg(intro);
    renderMenu();
  }

  resize();
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(resize);
    ro.observe(stage);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', onOrient);
  if (!initialWiped) window.addEventListener('keydown', onKey);
  rafId = requestAnimationFrame(render);
}
