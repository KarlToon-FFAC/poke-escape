import { drawMon } from './mon.js';
import meadowBgUrl from './freeart/meadow.png';

const meadowImg = typeof Image !== 'undefined' ? new Image() : null;
if (meadowImg) meadowImg.src = meadowBgUrl;

const TYPE_INFO = {
  fire: { label: '火', color: '#e85d35', dark: '#a33219' },
  water: { label: '水', color: '#3b82d6', dark: '#1e4f91' },
  grass: { label: '草', color: '#4caf50', dark: '#297030' },
  normal: { label: '普', color: '#9aa0a6', dark: '#5e646a' },
  flying: { label: '飞', color: '#7ea6e0', dark: '#466ba6' },
  poison: { label: '毒', color: '#9c52b8', dark: '#642c7a' },
  dark: { label: '恶', color: '#6b5c58', dark: '#3d3230' },
  psychic: { label: '超', color: '#e05c8d', dark: '#962e56' },
};

const EFF_CHART = {
  fire: { grass: 2, fire: 0.5, water: 0.5 },
  water: { fire: 2, water: 0.5, grass: 0.5 },
  grass: { water: 2, grass: 0.5, fire: 0.5, flying: 0.5, poison: 0.5 },
  flying: { grass: 2 },
  poison: { grass: 2, poison: 0.5 },
  normal: {},
  dark: { psychic: 2 },
  psychic: { poison: 2, dark: 0.5 },
};

const MON_SPECS = [
  {
    name: '小火龙',
    types: ['fire'],
    moves: [
      { name: '火花', type: 'fire', power: 40, pp: 25 },
      { name: '火焰轮', type: 'fire', power: 60, pp: 15 },
      { name: '咬住', type: 'dark', power: 50, pp: 20 },
      { name: '撞击', type: 'normal', power: 35, pp: 30 },
    ],
  },
  {
    name: '杰尼龟',
    types: ['water'],
    moves: [
      { name: '水枪', type: 'water', power: 40, pp: 25 },
      { name: '泡沫光线', type: 'water', power: 62, pp: 15 },
      { name: '念力', type: 'psychic', power: 48, pp: 20 },
      { name: '拍击', type: 'normal', power: 35, pp: 30 },
    ],
  },
  {
    name: '妙蛙种子',
    types: ['grass', 'poison'],
    moves: [
      { name: '藤鞭', type: 'grass', power: 45, pp: 25 },
      { name: '飞叶快刀', type: 'grass', power: 58, pp: 18 },
      { name: '毒粉击', type: 'poison', power: 46, pp: 20 },
      { name: '撞击', type: 'normal', power: 35, pp: 30 },
    ],
  },
  {
    name: '波波',
    types: ['normal', 'flying'],
    moves: [
      { name: '起风', type: 'flying', power: 42, pp: 25 },
      { name: '翅膀攻击', type: 'flying', power: 60, pp: 15 },
      { name: '电光一闪', type: 'normal', power: 40, pp: 28 },
      { name: '撞击', type: 'normal', power: 35, pp: 30 },
    ],
  },
];

const slotOf = (id) => (((Number.isFinite(id) ? Math.floor(id) : 0) % 4) + 4) % 4;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getEff = (moveType, targetId) => {
  const row = EFF_CHART[moveType] || {};
  return MON_SPECS[slotOf(targetId)].types.reduce((m, t) => m * (row[t] ?? 1), 1);
};
const hpColor = (r) => (r > 0.5 ? '#48d16a' : r > 0.22 ? '#f6c53b' : '#ef4c43');
const STYLE_ID = 'pe-aurora-battle-style';

function effLabel(eff) {
  if (eff >= 2) return { text: '×2 克制', cls: 'super' };
  if (eff > 0 && eff < 1) return { text: '×0.5 微弱', cls: 'weak' };
  return null;
}

function calcDamage(attacker, defender, move) {
  const atkLv = Math.max(1, Number(attacker.level) || 1);
  const eff = getEff(move.type, defender.id);
  const stab = MON_SPECS[slotOf(attacker.id)].types.includes(move.type) ? 1.25 : 1;
  const rand = 0.88 + Math.random() * 0.24;
  const base = ((atkLv * 0.9 + 6) * move.power) / 36;
  const dmg = Math.max(2, Math.round(base * stab * eff * rand));
  return { dmg, eff };
}

function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.pb-ov{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#0f172a;color:#fff;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.pb-stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden}
.pb-cvs{width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.pb-hud{position:absolute;z-index:3;pointer-events:none;width:min(52vw,224px)}
.pb-hud.enemy{top:max(10px,env(safe-area-inset-top));left:8px}
.pb-hud.hero{bottom:10px;right:8px}
.pb-card{transform:skewX(-12deg);background:linear-gradient(180deg,rgba(48,45,58,.93),rgba(25,24,33,.95));border:2px solid #b8c2cc;border-radius:5px;padding:5px 10px 6px;color:#f5f7f2;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 3px 0 rgba(10,12,18,.6)}
.pb-card>*{transform:skewX(12deg)}
.pb-row{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin-bottom:3px}
.pb-name{font-weight:800;font-size:clamp(12px,3.4vw,15px);letter-spacing:.4px;white-space:nowrap;text-shadow:0 1px 0 rgba(0,0,0,.6)}
.pb-lv{font-weight:800;font-size:11px;color:#ffe28a}
.pb-hptrack{height:9px;background:#191c22;border:1.5px solid #9aa4ad;border-radius:99px;overflow:hidden;position:relative;transform:skewX(-12deg)}
.pb-hpdly{position:absolute;inset:0 auto 0 0;background:#ffdf7e;transition:width .42s ease-out .12s}
.pb-hpfill{position:absolute;inset:0 auto 0 0;background:#48d16a;transition:width .22s ease-out,background .22s ease}
.pb-hpnum{margin-top:2px;text-align:right;font-size:11px;font-weight:800;font-variant-numeric:tabular-nums;color:#dbe4de}
.pb-dock{flex:0 0 auto;background:linear-gradient(180deg,#231321,#140c18);border:4px solid #7d1f36;border-top-color:#a8334f;border-bottom-color:#3f0d1b;box-shadow:inset 0 0 0 1.5px rgba(244,200,104,.35);padding:clamp(7px,1.2vh,11px) 9px max(clamp(9px,1.4vh,13px),env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:clamp(6px,1vh,9px)}
.pb-msg{background:rgba(14,10,18,.9);border:2px solid #8a3549;border-radius:6px;padding:6px 10px;font-size:clamp(12px,3.3vw,14px);font-weight:700;min-height:clamp(46px,7.6vh,66px);display:flex;align-items:center;line-height:1.25;color:#f7f3ea}
.pb-grid{display:grid;grid-template-columns:1fr 1fr;gap:clamp(6px,1vh,8px)}
.pb-btn{border:2px solid rgba(255,255,255,.24);border-bottom-width:3px;border-radius:8px;padding:7px 9px;color:#fff;cursor:pointer;font-family:inherit;text-align:left;min-height:clamp(58px,9.2vh,80px);display:flex;flex-direction:column;justify-content:center;gap:3px;transition:transform .07s ease,filter .12s ease}
.pb-btn:active:not(:disabled){transform:translateY(2px);filter:brightness(1.08)}
.pb-btn:disabled{opacity:.42;cursor:not-allowed;filter:grayscale(.45)}
.pb-mtop{display:flex;align-items:center;justify-content:space-between;gap:4px}
.pb-mname{font-size:clamp(13px,3.6vw,15px);font-weight:800;text-shadow:0 1px 0 rgba(0,0,0,.45)}
.pb-badge{font-size:10px;font-weight:900;padding:1px 5px;border-radius:4px;white-space:nowrap;background:rgba(0,0,0,.38)}
.pb-badge.super{background:#ffe066;color:#4a2600}
.pb-badge.weak{background:#2d3442;color:#cbd5e1}
.pb-mbot{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700;opacity:.94}
.pb-acts{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.pb-act{border:2px solid rgba(255,255,255,.24);border-bottom-width:3px;border-radius:8px;padding:8px 10px;font-family:inherit;font-size:clamp(13px,3.5vw,14px);font-weight:800;color:#fff;cursor:pointer;min-height:clamp(44px,6.4vh,56px);letter-spacing:.8px}
.pb-act.catch{background:linear-gradient(180deg,#dc453a,#9f1f26);border-color:#ffd0c8 #681016 #681016}
.pb-act.flee{background:linear-gradient(180deg,#4c6075,#2c3b4c);border-color:#b8cbdc #1a2430 #1a2430}
.pb-act:active:not(:disabled){transform:translateY(2px)}
.pb-act:disabled{opacity:.42;cursor:not-allowed}
@media (orientation:landscape) and (max-height:520px){
.pb-hud{width:min(35vw,244px)}
.pb-hud.enemy{left:14px;top:8px}
.pb-hud.hero{right:14px;bottom:8px}
.pb-dock{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);grid-template-areas:'grid msg' 'grid acts';gap:5px 8px;padding:6px 10px max(7px,env(safe-area-inset-bottom))}
.pb-grid{grid-area:grid;gap:5px}
.pb-msg{grid-area:msg;min-height:44px;font-size:12px;padding:4px 8px}
.pb-acts{grid-area:acts;gap:5px}
.pb-btn{min-height:44px;padding:4px 8px;gap:1px}
.pb-act{min-height:44px;padding:4px 8px}
}
.pb-flash{position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0;z-index:4;transition:opacity .08s linear}
.pb-ov.shake .pb-stage{animation:pbShake .26s ease}
@keyframes pbShake{0%,100%{transform:translate(0,0)}22%{transform:translate(-6px,3px)}50%{transform:translate(6px,-2px)}78%{transform:translate(-3px,2px)}}
`;
  document.head.appendChild(style);
}

function drawEllipsePad(ctx, cx, cy, rx, ry, night) {
  const dirt = night ? '#2e2620' : '#7a5937';
  const rim = night ? '#1b3529' : '#2e6334';
  const mid = night ? '#29553e' : '#58a843';
  const top = night ? '#3c7751' : '#85cc59';
  const hi = night ? '#579a6a' : '#b2e47c';
  const soil = night ? '#3d332a' : '#a88c66';
  ctx.fillStyle = 'rgba(10,20,14,0.34)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 5, rx + 5, ry + 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dirt;
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, rx + 2, ry + 1.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx + 2, ry + 1, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.35, 2, cx, cy, rx * 1.05);
  g.addColorStop(0, hi); g.addColorStop(0.45, top); g.addColorStop(1, mid);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, cy - 1, rx - 1, ry - 1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = soil;
  ctx.globalAlpha = night ? 0.28 : 0.42;
  ctx.beginPath(); ctx.ellipse(cx + 1, cy - 1, rx * 0.56, ry * 0.44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4.5) * Math.PI * 0.9;
    const gx = Math.round(cx + Math.sin(a) * rx * 0.82);
    const gy = Math.round(cy + Math.cos(a) * ry * 0.62 - 2);
    ctx.fillStyle = rim; ctx.fillRect(gx, gy, 2, 2);
    ctx.fillStyle = hi; ctx.fillRect(gx + 1, gy - 1, 1, 2);
  }
  for (let i = -2; i <= 2; i++) {
    const px = Math.round(cx + i * rx * 0.26);
    const py = Math.round(cy + ((i * i) % 3) - 1);
    ctx.fillStyle = night ? '#594b3e' : '#cbb48a';
    ctx.fillRect(px, py, 2, 1);
  }
}

function drawContactShadow(ctx, x, y, size, fx) {
  if (fx.alpha <= 0.05 || fx.scale <= 0.1) return;
  const rx = Math.max(8, size * 0.36 * fx.scale);
  const ry = Math.max(3, size * 0.085 * fx.scale);
  const sx = Math.round(x + fx.ox);
  const sy = Math.round(y - 1);
  ctx.save();
  ctx.globalAlpha = clamp(fx.alpha, 0, 1);
  ctx.fillStyle = 'rgba(6,14,10,0.22)';
  ctx.beginPath(); ctx.ellipse(sx, sy, rx * 1.2, ry * 1.25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(6,14,10,0.42)';
  ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.84, ry * 0.88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBackdrop(ctx, w, h, t, night) {
  if (meadowImg && meadowImg.complete && meadowImg.naturalWidth > 0) {
    const iw = meadowImg.naturalWidth;
    const ih = meadowImg.naturalHeight;
    const cover = Math.max(w / iw, h / ih);
    const dw = iw * cover;
    const dh = ih * cover;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.36;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(meadowImg, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, night ? '#111b33' : '#7ac2e0');
    g.addColorStop(0.36, night ? '#1e354f' : '#c8e4b8');
    g.addColorStop(1, night ? '#193529' : '#c4c74a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (night) {
    const ng = ctx.createLinearGradient(0, 0, 0, h);
    ng.addColorStop(0, 'rgba(10,18,44,0.62)');
    ng.addColorStop(0.45, 'rgba(16,32,52,0.52)');
    ng.addColorStop(1, 'rgba(10,24,20,0.48)');
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, w, h);
  } else {
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(20,45,70,0.08)');
    vg.addColorStop(0.35, 'rgba(255,255,235,0.06)');
    vg.addColorStop(1, 'rgba(28,48,20,0.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawGroundAndAtmosphere(ctx, w, h, t, night) {
  const gy = Math.floor(h * 0.42);
  const count = night ? 14 : 8;
  for (let i = 0; i < count; i++) {
    const px = ((i * 53 + Math.sin(t * 0.6 + i) * 8) % w + w) % w;
    const py = night
      ? gy + Math.sin(t * 1.5 + i * 2.1) * 16 + (i % 4) * (h * 0.12)
      : gy + ((i * 29 + t * 6) % Math.max(24, h - gy - 12));
    if (night) {
      const a = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + i * 1.9));
      ctx.fillStyle = `rgba(255,244,150,${a.toFixed(2)})`;
      ctx.fillRect(px | 0, py | 0, 2, 2);
    } else {
      ctx.fillStyle = 'rgba(255,252,215,0.42)';
      ctx.fillRect(px | 0, py | 0, 2, 2);
    }
  }
}

function drawBall(ctx, x, y, r, rot, flash) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rot);
  ctx.fillStyle = '#18181b';
  ctx.beginPath(); ctx.arc(0, 0, r + 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#fff6b0' : '#e43f35';
  ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fill();
  ctx.fillStyle = flash ? '#fffbe0' : '#f8fafc';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-r, -1.2, r * 2, 2.4);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#ffe066' : '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawActor(ctx, id, x, y, size, back, t, fx) {
  if (fx.scale <= 0.02 || fx.alpha <= 0.02) return;
  const hitBlink = fx.hit > 0 && Math.floor(fx.hit * 24) % 2 === 0;
  const jx = fx.shake > 0 ? Math.sin(t * 95) * fx.shake : 0;
  ctx.save();
  ctx.globalAlpha = clamp(fx.alpha, 0, 1);
  if (fx.hit > 0 && hitBlink) ctx.filter = 'brightness(2.8) saturate(0.2)';
  ctx.translate(Math.round(x + fx.ox + jx), Math.round(y + fx.oy));
  if (fx.scale !== 1) ctx.scale(fx.scale, fx.scale);
  drawMon(ctx, id, 0, 0, size, back, t);
  ctx.restore();
}

function drawFx(ctx, particles, floats) {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillRect(Math.round(p.x - p.s / 2), Math.round(p.y - p.s / 2), p.s, p.s);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px "PingFang SC","Microsoft YaHei",monospace';
  for (let i = 0; i < floats.length; i++) {
    const f = floats[i];
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  ctx.globalAlpha = 1;
}

let activeCleanup = null;

function createHud(role, name, level, maxHp, hp) {
  const wrap = document.createElement('div');
  wrap.className = `pb-hud ${role}`;
  const card = document.createElement('div');
  card.className = 'pb-card';
  const row = document.createElement('div');
  row.className = 'pb-row';
  const nEl = document.createElement('span');
  nEl.className = 'pb-name';
  nEl.textContent = name;
  const lvEl = document.createElement('span');
  lvEl.className = 'pb-lv';
  lvEl.textContent = `Lv.${level}`;
  row.append(nEl, lvEl);
  const track = document.createElement('div');
  track.className = 'pb-hptrack';
  const dly = document.createElement('div');
  dly.className = 'pb-hpdly';
  const fill = document.createElement('div');
  fill.className = 'pb-hpfill';
  track.append(dly, fill);
  const num = document.createElement('div');
  num.className = 'pb-hpnum';
  card.append(row, track, num);
  wrap.appendChild(card);
  const update = (cur) => {
    const r = clamp(cur / Math.max(1, maxHp), 0, 1);
    fill.style.width = `${(r * 100).toFixed(1)}%`;
    fill.style.background = hpColor(r);
    dly.style.width = `${(r * 100).toFixed(1)}%`;
    num.textContent = `${Math.max(0, Math.round(cur))}/${maxHp}`;
  };
  update(hp);
  return { wrap, update };
}

export function startBattle({ hero, enemy, night = false, onEnd } = {}) {
  if (activeCleanup) activeCleanup();
  ensureStyle();
  const hSlot = slotOf(hero?.id), eSlot = slotOf(enemy?.id);
  const hMax = Math.max(1, Math.round(Number(hero?.maxHp) || 40));
  const eMax = Math.max(1, Math.round(Number(enemy?.maxHp) || 32));
  const H = {
    id: hSlot, name: hero?.name || MON_SPECS[hSlot].name,
    level: Math.max(1, Math.round(Number(hero?.level) || 5)),
    maxHp: hMax, hp: clamp(Math.round(Number(hero?.hp ?? hMax)), 1, hMax),
    moves: MON_SPECS[hSlot].moves.map((m) => ({ ...m, maxPp: m.pp })),
  };
  const E = {
    id: eSlot, name: enemy?.name || MON_SPECS[eSlot].name,
    level: Math.max(1, Math.round(Number(enemy?.level) || 4)),
    maxHp: eMax, hp: clamp(Math.round(Number(enemy?.hp ?? eMax)), 1, eMax),
    moves: MON_SPECS[eSlot].moves.map((m) => ({ ...m, maxPp: m.pp })),
  };
  const ov = document.createElement('div');
  ov.className = 'pb-ov';
  const stage = document.createElement('div');
  stage.className = 'pb-stage';
  const cvs = document.createElement('canvas');
  cvs.className = 'pb-cvs';
  const ctx = cvs.getContext('2d');
  const flash = document.createElement('div');
  flash.className = 'pb-flash';
  const eHud = createHud('enemy', E.name, E.level, E.maxHp, E.hp);
  const hHud = createHud('hero', H.name, H.level, H.maxHp, H.hp);
  stage.append(cvs, eHud.wrap, hHud.wrap, flash);
  const dock = document.createElement('div');
  dock.className = 'pb-dock';
  const msg = document.createElement('div');
  msg.className = 'pb-msg';
  const grid = document.createElement('div');
  grid.className = 'pb-grid';
  const acts = document.createElement('div');
  acts.className = 'pb-acts';
  dock.append(msg, grid, acts);
  ov.append(stage, dock);
  document.body.appendChild(ov);

  let ended = false, busy = false, rafId = 0, lastT = performance.now(), tSec = 0;
  let W = 320, Hpx = 200;
  const hFx = { ox: 0, oy: 0, hit: 0, shake: 0, scale: 1, alpha: 1 };
  const eFx = { ox: 0, oy: 0, hit: 0, shake: 0, scale: 1, alpha: 1 };
  const ball = { active: false, x: 0, y: 0, r: 7, rot: 0, flash: false };
  const particles = [], floats = [];
  const moveBtns = [];
  const pos = () => ({
    hx: W * 0.24, hy: Hpx * 0.85,
    hSize: Math.max(28, Math.round(Math.min(Hpx * 0.29, W * 0.31))),
    ex: W * 0.72, ey: Hpx * 0.50,
    eSize: Math.max(22, Math.round(Math.min(Hpx * 0.22, W * 0.225))),
  });
  const resize = () => {
    const rect = stage.getBoundingClientRect();
    const rw = Math.max(160, rect.width || window.innerWidth);
    const rh = Math.max(120, rect.height || window.innerHeight * 0.6);
    const pxScale = rw < 520
      ? Math.max(1.25, Math.min(1.85, rw / 260))
      : Math.max(1.5, Math.min(2.4, rw / 420));
    W = Math.max(180, Math.round(rw / pxScale));
    Hpx = Math.max(140, Math.round(rh / pxScale));
    cvs.width = W; cvs.height = Hpx;
  };
  const burst = (x, y, color, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = 28 + Math.random() * 68;
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 16,
        color, s: 2 + (Math.random() > 0.5 ? 2 : 1), life: 0.45 + Math.random() * 0.25, maxLife: 0.7,
      });
    }
  };
  const popText = (x, y, text, color = '#fff') => {
    floats.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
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
    lastT = now; tSec += dt;
    hFx.hit = Math.max(0, hFx.hit - dt); eFx.hit = Math.max(0, eFx.hit - dt);
    hFx.shake = Math.max(0, hFx.shake - dt * 22); eFx.shake = Math.max(0, eFx.shake - dt * 22);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.life -= dt; f.y -= 22 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      drawBackdrop(ctx, W, Hpx, tSec, !!night);
      drawGroundAndAtmosphere(ctx, W, Hpx, tSec, !!night);
      const { hx, hy, hSize, ex, ey, eSize } = pos();
      drawEllipsePad(ctx, ex, ey + 1, Math.round(eSize * 0.62), Math.round(eSize * 0.19), !!night);
      drawEllipsePad(ctx, hx, hy + 2, Math.round(hSize * 0.62), Math.round(hSize * 0.2), !!night);
      drawContactShadow(ctx, ex, ey, eSize, eFx);
      drawContactShadow(ctx, hx, hy, hSize, hFx);
      drawActor(ctx, E.id, ex, ey, eSize, false, tSec, eFx);
      drawActor(ctx, H.id, hx, hy, hSize, true, tSec, hFx);
      if (ball.active) drawBall(ctx, ball.x, ball.y, ball.r, ball.rot, ball.flash);
      drawFx(ctx, particles, floats);
    }
    rafId = requestAnimationFrame(render);
  };

  const setMsg = (txt) => { msg.textContent = txt; };
  let catchBtn = null, fleeBtn = null;
  const setLocked = (v) => {
    busy = v;
    for (let i = 0; i < moveBtns.length; i++) {
      moveBtns[i].disabled = v || H.moves[i].pp <= 0;
    }
    if (catchBtn) catchBtn.disabled = v;
    if (fleeBtn) fleeBtn.disabled = v;
  };
  const onKey = (ev) => {
    if (ended || busy) return;
    const k = ev.key;
    if (k >= '1' && k <= '4') onMove(Number(k) - 1);
    else if (k === 'c' || k === 'C') onCatch();
    else if (k === 'Escape' || k === 'f' || k === 'F') onFlee();
  };
  const cleanup = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKey);
    ov.remove();
    if (activeCleanup === cleanup) activeCleanup = null;
  };
  activeCleanup = cleanup;
  const finish = (result) => {
    if (ended) return;
    const remHp = clamp(Math.round(H.hp), 0, H.maxHp);
    cleanup();
    if (typeof onEnd === 'function') onEnd(result, remHp);
  };
  const animateLunge = async (fx, dx, dy) => {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      if (ended) return;
      const p = Math.sin((i / steps) * Math.PI);
      fx.ox = dx * p; fx.oy = dy * p;
      await sleep(24);
    }
    fx.ox = 0; fx.oy = 0;
  };
  const enemyTurn = async () => {
    if (ended || E.hp <= 0) return;
    const avail = E.moves.filter((m) => m.pp > 0);
    const mv = avail.length ? avail[Math.floor(Math.random() * avail.length)] : E.moves[0];
    if (mv.pp > 0) mv.pp--;
    const info = TYPE_INFO[mv.type] || TYPE_INFO.normal;
    setMsg(`野生的${E.name}使用了「${mv.name}」！`);
    const { hx, hy, hSize } = pos();
    await animateLunge(eFx, -18, 8);
    if (ended) return;
    const { dmg, eff } = calcDamage(E, H, mv);
    H.hp = Math.max(0, H.hp - dmg);
    hFx.hit = 0.36; hFx.shake = 5;
    pulseStage(eff >= 2);
    burst(hx, hy - hSize * 0.45, info.color, eff >= 2 ? 20 : 13);
    popText(hx, hy - hSize * 0.72, `-${dmg}`, eff >= 2 ? '#ffe066' : '#ff9482');
    hHud.update(H.hp);
    const note = eff >= 2 ? ' 效果拔群！' : eff < 1 ? ' 效果不太理想…' : '';
    setMsg(`${E.name}的「${mv.name}」造成 ${dmg} 点伤害！${note}`);
    await sleep(620);
    if (ended) return;
    if (H.hp <= 0) {
      hFx.oy = 16; hFx.alpha = 0.25;
      setMsg(`${H.name}失去了战斗能力！`);
      await sleep(750);
      finish('lose');
    }
  };

  const onMove = async (idx) => {
    if (ended || busy) return;
    const mv = H.moves[idx];
    if (!mv || mv.pp <= 0) return;
    setLocked(true);
    mv.pp--;
    const ppEl = moveBtns[idx]?.querySelector('.pb-pp');
    if (ppEl) ppEl.textContent = `PP ${mv.pp}/${mv.maxPp}`;
    const info = TYPE_INFO[mv.type] || TYPE_INFO.normal;
    setMsg(`${H.name}使用了「${mv.name}」！`);
    const { ex, ey, eSize } = pos();
    await animateLunge(hFx, 18, -8);
    if (ended) return;
    const { dmg, eff } = calcDamage(H, E, mv);
    E.hp = Math.max(0, E.hp - dmg);
    eFx.hit = 0.36; eFx.shake = 5;
    pulseStage(eff >= 2);
    burst(ex, ey - eSize * 0.45, info.color, eff >= 2 ? 22 : 14);
    popText(ex, ey - eSize * 0.76, `-${dmg}`, eff >= 2 ? '#ffe066' : '#ffffff');
    eHud.update(E.hp);
    const note = eff >= 2 ? ' 效果拔群！' : eff < 1 ? ' 效果不太理想…' : '';
    setMsg(`命中！造成 ${dmg} 点伤害！${note}`);
    await sleep(620);
    if (ended) return;
    if (E.hp <= 0) {
      eFx.oy = 14; eFx.alpha = 0.2;
      setMsg(`野生的${E.name}倒下了！胜利！`);
      await sleep(760);
      return finish('win');
    }
    await enemyTurn();
    if (!ended) setLocked(false);
  };
  const onCatch = async () => {
    if (ended || busy) return;
    setLocked(true);
    setMsg(`投出了精灵球！`);
    const { hx, hy, ex, ey, eSize } = pos();
    ball.active = true; ball.flash = false; ball.r = 7;
    for (let i = 1; i <= 14; i++) {
      if (ended) return;
      const p = i / 14;
      ball.x = hx + 18 + (ex - hx - 18) * p;
      ball.y = hy - 34 + (ey - eSize * 0.38 - (hy - 34)) * p - Math.sin(p * Math.PI) * 44;
      ball.rot = p * Math.PI * 3;
      await sleep(22);
    }
    eFx.scale = 0.08; eFx.alpha = 0; ball.flash = true;
    burst(ex, ey - eSize * 0.38, '#ffe066', 16);
    await sleep(160);
    ball.flash = false;
    const rate = clamp(0.28 + (1 - E.hp / E.maxHp) * 0.62 + (H.level - E.level) * 0.03, 0.2, 0.92);
    const caught = Math.random() < rate;
    const shakes = caught ? 3 : 1 + Math.floor(Math.random() * 2);
    for (let s = 0; s < shakes; s++) {
      if (ended) return;
      for (const ang of [-0.55, 0.55, -0.35, 0]) {
        ball.rot = ang; await sleep(75);
      }
      await sleep(240);
    }
    if (caught) {
      ball.flash = true;
      burst(ex, ey - eSize * 0.38, '#ffe066', 20);
      setMsg(`太好了！成功捕获了${E.name}！`);
      await sleep(780);
      return finish('caught');
    }
    ball.active = false; eFx.scale = 1; eFx.alpha = 1;
    burst(ex, ey - eSize * 0.38, '#ffffff', 12);
    setMsg(`可惜！${E.name}挣脱了精灵球！`);
    await sleep(560);
    await enemyTurn();
    if (!ended) setLocked(false);
  };

  const onFlee = async () => {
    if (ended || busy) return;
    setLocked(true);
    const rate = clamp(0.76 + (H.level - E.level) * 0.06, 0.52, 0.95);
    if (Math.random() < rate) {
      setMsg('成功逃脱了！');
      for (let i = 1; i <= 8; i++) {
        if (ended) return;
        hFx.ox = -i * 6; hFx.alpha = 1 - i * 0.1;
        await sleep(28);
      }
      await sleep(260);
      return finish('flee');
    }
    setMsg('没能逃掉！');
    await sleep(520);
    await enemyTurn();
    if (!ended) setLocked(false);
  };
  H.moves.forEach((mv, idx) => {
    const info = TYPE_INFO[mv.type] || TYPE_INFO.normal;
    const eff = effLabel(getEff(mv.type, E.id));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pb-btn';
    btn.style.background = `linear-gradient(180deg, ${info.color}, ${info.dark})`;
    btn.style.borderColor = `rgba(255,255,255,.32) rgba(0,0,0,.35) ${info.dark}`;
    const top = document.createElement('div');
    top.className = 'pb-mtop';
    const nm = document.createElement('span');
    nm.className = 'pb-mname';
    nm.textContent = mv.name;
    top.appendChild(nm);
    if (eff) {
      const bd = document.createElement('span');
      bd.className = `pb-badge ${eff.cls}`;
      bd.textContent = eff.text;
      top.appendChild(bd);
    }
    const bot = document.createElement('div');
    bot.className = 'pb-mbot';
    const tp = document.createElement('span');
    tp.textContent = `${info.label}系 · 威${mv.power}`;
    const pp = document.createElement('span');
    pp.className = 'pb-pp';
    pp.textContent = `PP ${mv.pp}/${mv.maxPp}`;
    bot.append(tp, pp);
    btn.append(top, bot);
    btn.addEventListener('click', () => onMove(idx));
    moveBtns.push(btn);
    grid.appendChild(btn);
  });
  catchBtn = document.createElement('button');
  catchBtn.type = 'button';
  catchBtn.className = 'pb-act catch';
  catchBtn.textContent = '捕获 · 精灵球';
  catchBtn.addEventListener('click', onCatch);
  fleeBtn = document.createElement('button');
  fleeBtn.type = 'button';
  fleeBtn.className = 'pb-act flee';
  fleeBtn.textContent = '逃跑';
  fleeBtn.addEventListener('click', onFlee);
  acts.append(catchBtn, fleeBtn);
  setMsg(`野生的 ${E.name}（Lv.${E.level}）出现了！`);
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', onKey);
  rafId = requestAnimationFrame(render);
}
