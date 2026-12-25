// Canvas rendering helpers for the aurora battle stage (backdrop, pads, shadows, actors, ball, VFX).
import { drawMon } from './mon.js';
import meadowBgUrl from './freeart/meadow.png';
import { clamp } from './battleCore.js';

const meadowImg = typeof Image !== 'undefined' ? new Image() : null;
if (meadowImg) meadowImg.src = meadowBgUrl;

export function drawEllipsePad(ctx, cx, cy, rx, ry, night) {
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

export function drawContactShadow(ctx, x, y, size, fx) {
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

export function drawBackdrop(ctx, w, h, night) {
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
  const ov = ctx.createLinearGradient(0, 0, 0, h);
  if (night) {
    ov.addColorStop(0, 'rgba(10,18,44,0.62)');
    ov.addColorStop(0.45, 'rgba(16,32,52,0.52)');
    ov.addColorStop(1, 'rgba(10,24,20,0.48)');
  } else {
    ov.addColorStop(0, 'rgba(20,45,70,0.08)');
    ov.addColorStop(0.35, 'rgba(255,255,235,0.06)');
    ov.addColorStop(1, 'rgba(28,48,20,0.16)');
  }
  ctx.fillStyle = ov;
  ctx.fillRect(0, 0, w, h);
}

export function drawAtmosphere(ctx, w, h, t, night) {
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
    } else {
      ctx.fillStyle = 'rgba(255,252,215,0.42)';
    }
    ctx.fillRect(px | 0, py | 0, 2, 2);
  }
}

export function drawBall(ctx, x, y, r, rot, flash) {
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

export function drawActor(ctx, id, x, y, size, back, t, fx) {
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

export function drawFx(ctx, particles, floats) {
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
