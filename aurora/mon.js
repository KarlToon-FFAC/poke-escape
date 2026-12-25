// 宝可梦渲染与名称入口（PE-008 / PE-005R 补齐）
// 保留原有 drawMon / drawIcon / names / dexIds / icons 接口，
// 槽位 0=小火龙(4)、1=杰尼龟(7)、2=妙蛙种子(1)、3=波波(16)，
// 并通过 ./roster/index.js 完整映射全部 46 只宝可梦的正/背战斗图、小图标与 8 向行走图（0 降级）。
import {
  PMD_DIRECTIONS,
  ROSTER,
  ROSTER_BY_DEX,
  ROSTER_COUNT,
  ROSTER_STATS,
  getRosterEntry,
  getRosterEntryByDex,
  resolveRosterSlot,
} from './roster/index.js';

export {
  PMD_DIRECTIONS,
  ROSTER,
  ROSTER_BY_DEX,
  ROSTER_COUNT,
  ROSTER_STATS,
  getRosterEntry,
  getRosterEntryByDex,
};

export const names = Object.freeze(ROSTER.map((mon) => mon.name));
export const dexIds = Object.freeze(ROSTER.map((mon) => mon.dexId));
export const icons = Object.freeze(ROSTER.map((mon) => mon.icon));

const imgCache = new Map();
let probeCanvas = null;
let probeCtx = null;

function getProbeCtx(w, h) {
  if (typeof document === 'undefined') return null;
  if (!probeCanvas) {
    probeCanvas = document.createElement('canvas');
    probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!probeCtx) return null;
  if (probeCanvas.width !== w) probeCanvas.width = w;
  if (probeCanvas.height !== h) probeCanvas.height = h;
  return probeCtx;
}

function getFrameKey(frame) {
  if (!frame) return 'full';
  return `${frame.col}x${frame.row}:${frame.frameWidth}x${frame.frameHeight}`;
}

function computeCrop(img, frame = null) {
  const imgW = img.naturalWidth;
  const imgH = img.naturalHeight;
  const ox = frame ? Math.max(0, Math.min(imgW - 1, frame.col * frame.frameWidth)) : 0;
  const oy = frame ? Math.max(0, Math.min(imgH - 1, frame.row * frame.frameHeight)) : 0;
  const cw = frame ? Math.max(1, Math.min(frame.frameWidth, imgW - ox)) : imgW;
  const ch = frame ? Math.max(1, Math.min(frame.frameHeight, imgH - oy)) : imgH;
  const fallback = { sx: ox, sy: oy, sw: cw, sh: ch };

  const pctx = getProbeCtx(cw, ch);
  if (!pctx) return fallback;

  try {
    pctx.clearRect(0, 0, cw, ch);
    pctx.imageSmoothingEnabled = false;
    pctx.drawImage(img, ox, oy, cw, ch, 0, 0, cw, ch);
    const { data } = pctx.getImageData(0, 0, cw, ch);
    let minX = cw;
    let minY = ch;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < ch; y++) {
      const row = y * cw * 4;
      for (let x = 0; x < cw; x++) {
        if (data[row + x * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return fallback;
    return { sx: ox + minX, sy: oy + minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
  } catch {
    return fallback;
  }
}

function getImgEntry(url) {
  if (!url || typeof Image === 'undefined') return null;
  let entry = imgCache.get(url);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, crops: new Map() };
    const finalize = () => {
      if (entry.loaded || entry.failed) return;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        entry.loaded = true;
      } else {
        entry.failed = true;
      }
    };
    img.onload = finalize;
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
    if (img.complete) {
      finalize();
    }
    imgCache.set(url, entry);
  } else if (!entry.loaded && !entry.failed && entry.img.complete) {
    if (entry.img.naturalWidth > 0 && entry.img.naturalHeight > 0) {
      entry.loaded = true;
    } else {
      entry.failed = true;
    }
  }
  return entry;
}

function getCroppedFrame(url, frame = null) {
  const entry = getImgEntry(url);
  if (!entry || entry.failed || !entry.loaded) return null;
  const key = getFrameKey(frame);
  let crop = entry.crops.get(key);
  if (!crop) {
    crop = computeCrop(entry.img, frame);
    entry.crops.set(key, crop);
  }
  return { img: entry.img, crop };
}

function resolveDirectionRow(dir) {
  if (typeof dir === 'number' && Number.isFinite(dir)) {
    const n = Math.floor(dir);
    return ((n % PMD_DIRECTIONS.length) + PMD_DIRECTIONS.length) % PMD_DIRECTIONS.length;
  }
  if (dir === 'front') return 0;
  if (dir === 'back') return 4;
  const idx = PMD_DIRECTIONS.indexOf(dir);
  return idx >= 0 ? idx : 0;
}

const WALK_CYCLE_PX_DEFAULT = 52; // ~1.625 tiles per full walk cycle (distance-driven gait)
const ALPHA_SCALE = 1.35;
const ALPHA_MAX_HEIGHT = 36;
const BASE_FIELD_CALLER_SIZE = 28; // matches home32.js call size so unpatched callers auto-calibrate

export const WALK_CYCLE_PX = WALK_CYCLE_PX_DEFAULT;

// Pre-measured row0 col0 opaque refH/refMaxY (from repository PMD Walk-Anim.png) + calibrated field heights (PE-042).
// Trainer (trainer38.js) stands 36-40px tall:
//   small  15-20px (knee-to-waist), medium 21-25px (waist-to-chest), large 26-29px (chest-to-shoulder),
//   alpha/boss ~1.35x capped at 36px. ShadowSize mirrors AnimData.xml <ShadowSize> (0/1/2).
const FIELD_MON_TABLE = Object.freeze({
  1:   [18, 's', 21, 26, 1, 0], // 妙蛙种子
  3:   [28, 'l', 25, 25, 2, 0], // 妙蛙花
  4:   [18, 's', 22, 21, 1, 0], // 小火龙
  7:   [17, 's', 18, 20, 1, 0], // 杰尼龟
  10:  [15, 's', 19, 21, 0, 0], // 绿毛虫
  12:  [21, 'm', 23, 28, 1, 1], // 巴大蝶 (hover)
  13:  [15, 's', 18, 24, 0, 0], // 独角虫
  15:  [23, 'm', 24, 26, 1, 1], // 大针蜂 (hover)
  16:  [16, 's', 17, 22, 0, 0], // 波波
  18:  [24, 'm', 24, 25, 1, 0], // 大比鸟
  19:  [16, 's', 22, 26, 1, 0], // 小拉达
  20:  [20, 's', 17, 29, 1, 0], // 拉达
  25:  [19, 's', 25, 24, 1, 0], // 皮卡丘
  26:  [22, 'm', 26, 29, 1, 0], // 雷丘
  43:  [16, 's', 20, 25, 0, 0], // 走路草
  45:  [22, 'm', 21, 21, 1, 0], // 霸王花
  47:  [23, 'm', 22, 23, 2, 0], // 派拉斯特
  54:  [21, 'm', 24, 25, 1, 0], // 可达鸭
  55:  [25, 'm', 28, 27, 1, 0], // 哥达鸭
  57:  [23, 'm', 23, 25, 1, 0], // 火爆猴
  58:  [21, 'm', 24, 27, 1, 0], // 卡蒂狗
  59:  [27, 'l', 29, 31, 2, 0], // 风速狗
  60:  [17, 's', 23, 25, 1, 0], // 蚊香蝌蚪
  62:  [26, 'l', 24, 25, 2, 0], // 蚊香泳士
  63:  [19, 's', 20, 25, 1, 0], // 凯西
  64:  [23, 'm', 24, 25, 1, 0], // 勇基拉
  65:  [24, 'm', 23, 25, 1, 0], // 胡地
  67:  [24, 'm', 25, 29, 1, 0], // 豪力
  68:  [27, 'l', 29, 29, 1, 0], // 怪力
  74:  [16, 's', 15, 19, 1, 0], // 小拳石
  76:  [25, 'm', 23, 25, 1, 0], // 隆隆岩
  92:  [22, 'm', 28, 33, 1, 1], // 鬼斯 (hover)
  93:  [23, 'm', 22, 29, 2, 1], // 鬼斯通 (hover)
  94:  [24, 'm', 22, 25, 2, 0], // 耿鬼
  123: [25, 'm', 26, 29, 1, 0], // 飞天螳螂
  127: [25, 'm', 25, 29, 1, 0], // 凯罗斯
  129: [18, 's', 22, 30, 1, 0], // 鲤鱼王
  130: [29, 'l', 55, 64, 2, 0], // 暴鲤龙
  131: [28, 'l', 34, 37, 2, 0], // 拉普拉斯
  133: [17, 's', 21, 29, 1, 0], // 伊布
  143: [29, 'l', 27, 29, 2, 0], // 卡比兽
  144: [27, 'l', 32, 43, 2, 1], // 急冻鸟 (hover)
  145: [27, 'l', 42, 49, 2, 1], // 闪电鸟 (hover)
  146: [28, 'l', 36, 45, 2, 1], // 火焰鸟 (hover)
  149: [29, 'l', 32, 33, 2, 0], // 快龙
  150: [27, 'l', 24, 29, 1, 0], // 超梦
});

const TIER_MAP = Object.freeze({ s: 'small', m: 'medium', l: 'large' });

function buildFieldSpec(mon) {
  const dexId = mon?.dexId ?? 0;
  const row = FIELD_MON_TABLE[dexId] || [21, 'm', 24, 24, 1, 0];
  const [fieldH, tierKey, refH, refMaxY, shadowSize, flyingFlag] = row;
  const alphaH = Math.min(ALPHA_MAX_HEIGHT, Math.round(fieldH * ALPHA_SCALE));
  const baseRx = shadowSize === 0 ? 7 : shadowSize === 2 ? 12 : 9;
  const baseRy = shadowSize === 0 ? 2.8 : shadowSize === 2 ? 4.4 : 3.4;
  return Object.freeze({
    dexId,
    tier: TIER_MAP[tierKey] || 'medium',
    fieldH,
    alphaH,
    refH,
    refMaxY,
    shadowSize,
    flying: Boolean(flyingFlag),
    shadowRx: baseRx,
    shadowRy: baseRy,
  });
}

const FIELD_SPEC_BY_DEX = Object.freeze(
  Object.fromEntries(ROSTER.map((mon) => [mon.dexId, buildFieldSpec(mon)]))
);

function getSpecForEntry(mon) {
  return (mon && FIELD_SPEC_BY_DEX[mon.dexId]) || buildFieldSpec(mon);
}

export function getFieldMonSpec(id) {
  return getSpecForEntry(getRosterEntry(id));
}

export function getFieldMonSpecByDex(dexId) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? getSpecForEntry(mon) : null;
}

export function getFieldMonSize(id, opts = undefined) {
  const spec = getFieldMonSpec(id);
  const alpha = Boolean(opts?.alpha || opts?.boss || opts?.isAlpha);
  const height = alpha ? spec.alphaH : spec.fieldH;
  const ratio = height / Math.max(1, spec.fieldH);
  return {
    height,
    tier: spec.tier,
    shadowRx: Math.round(spec.shadowRx * ratio * 10) / 10,
    shadowRy: Math.round(spec.shadowRy * ratio * 10) / 10,
    flying: spec.flying,
    refH: spec.refH,
    alpha,
  };
}

export function getFieldMonSizeByDex(dexId, opts = undefined) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? getFieldMonSize(mon.slot, opts) : null;
}

export function drawMonShadow(ctx, x, y, idOrSpec, opts = undefined) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const spec = idOrSpec && typeof idOrSpec === 'object' && Number.isFinite(idOrSpec.shadowRx)
    ? idOrSpec
    : getFieldMonSpec(idOrSpec);
  const alpha = Boolean(opts?.alpha || opts?.boss || opts?.isAlpha);
  const ratio = alpha ? spec.alphaH / Math.max(1, spec.fieldH) : 1;
  const fx = Math.round(x);
  const fy = Math.round(y);
  const rx = Number.isFinite(opts?.rx) ? opts.rx : Math.round(spec.shadowRx * ratio * 10) / 10;
  const ry = Number.isFinite(opts?.ry) ? opts.ry : Math.round(spec.shadowRy * ratio * 10) / 10;
  const elite = Boolean(opts?.elite);

  if (typeof ctx.save === 'function') ctx.save();
  if (alpha || elite) {
    ctx.fillStyle = alpha ? 'rgba(222, 58, 49, 0.24)' : 'rgba(229, 155, 34, 0.20)';
    ctx.strokeStyle = alpha ? '#de3a31' : '#e59b22';
    ctx.lineWidth = alpha ? 1.5 : 1.2;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1, rx + 3, ry + 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(18, 28, 36, 0.14)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 1, rx + 1.5, ry + 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(18, 28, 36, 0.24)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 1, Math.max(4, rx - 1), Math.max(2, ry - 0.5), 0, 0, Math.PI * 2);
  ctx.fill();
  if (typeof ctx.restore === 'function') ctx.restore();
  return { fx, fy, rx, ry };
}

function resolveWalkTargetHeight(spec, size, opts) {
  const alpha = Boolean(opts?.alpha || opts?.boss || opts?.isAlpha);
  if (opts?.exact === true) {
    return Math.max(1, size);
  }
  const calibrated = Math.max(12, Math.min(ALPHA_MAX_HEIGHT, Math.round(size * (spec.fieldH / BASE_FIELD_CALLER_SIZE))));
  return alpha ? Math.min(ALPHA_MAX_HEIGHT, Math.round(calibrated * ALPHA_SCALE)) : calibrated;
}

function resolveWalkCol(durations, t, opts = undefined) {
  if (!durations || durations.length === 0) return 0;
  if (opts && Number.isInteger(opts.frameIndex)) {
    return ((opts.frameIndex % durations.length) + durations.length) % durations.length;
  }
  if (opts && opts.moving === false) return 0;
  let totalTicks = 0;
  for (let i = 0; i < durations.length; i++) totalTicks += durations[i];
  if (!(totalTicks > 0)) return 0;

  let tick;
  if (opts && Number.isFinite(opts.distance)) {
    if (!(opts.distance > 0)) return 0;
    const cyclePx = Number.isFinite(opts.cyclePx) && opts.cyclePx > 0 ? opts.cyclePx : WALK_CYCLE_PX_DEFAULT;
    const frac = ((opts.distance % cyclePx) + cyclePx) % cyclePx;
    tick = (frac / cyclePx) * totalTicks;
  } else {
    const sec = Number.isFinite(t) ? t : 0;
    if (!(sec > 0)) return 0;
    tick = ((sec * 60) % totalTicks + totalTicks) % totalTicks;
  }

  let acc = 0;
  for (let i = 0; i < durations.length; i++) {
    acc += durations[i];
    if (tick < acc) return i;
  }
  return durations.length - 1;
}

export function resolveWalkPlacement(mon, crop, frame, size, x, y, opts = undefined) {
  const spec = getSpecForEntry(mon);
  const targetH = resolveWalkTargetHeight(spec, size, opts);
  const refH = Math.max(1, spec.refH || crop.sh);
  const scale = targetH / refH;
  const fw = frame ? frame.frameWidth : crop.sw;
  const frameOx = frame ? frame.col * frame.frameWidth : 0;
  const frameOy = frame ? frame.row * frame.frameHeight : 0;
  const relMinX = crop.sx - frameOx;
  const relMaxY = (crop.sy - frameOy) + crop.sh - 1;

  const dw = Math.max(1, Math.round(crop.sw * scale));
  const dh = Math.max(1, Math.round(crop.sh * scale));
  const fx = Math.round(x);
  const fy = Math.round(y);
  // Anchor horizontally on PMD frame origin (fw/2) so tails/wings never wobble the body off its shadow.
  const dx = Math.round(fx - (fw / 2 - relMinX) * scale);
  // Ground walkers sit pixel-flush on fy (0px gap). Hovering flyers lift at most 2px directly over their shadow.
  const hoverPx = spec.flying
    ? Math.max(0, Math.min(2, Math.round((spec.refMaxY - relMaxY) * scale)))
    : 0;
  const dy = fy - dh - hoverPx;
  return { fx, fy, dx, dy, dw, dh, scale, targetH, hoverPx, spec };
}

function drawEntryMon(ctx, mon, x, y, size, back = false, t = 0) {
  if (!ctx || !mon || !(size > 0)) return false;
  const url = back ? mon.back : mon.front;
  const frame = back ? mon.backFrame : mon.frontFrame;
  const asset = getCroppedFrame(url, frame);
  if (!asset) return false;

  const { img, crop } = asset;
  const { sx, sy, sw, sh } = crop;
  const sec = Number.isFinite(t) ? t : 0;
  const wave = Math.sin(sec * 2.4 + mon.slot * 1.3);
  const scaleY = 1 + wave * 0.025;
  const scaleX = 1 - wave * 0.015;

  const baseW = size * (sw / sh);
  const dw = Math.max(1, Math.round(baseW * scaleX));
  const dh = Math.max(1, Math.round(size * scaleY));
  const dx = Math.round(x - dw / 2);
  const dy = Math.round(y - dh);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

function drawEntryIcon(ctx, mon, x, y, size) {
  if (!ctx || !mon || !(size > 0)) return false;
  const asset = getCroppedFrame(mon.icon, mon.iconFrame);
  if (!asset) return false;

  const { img, crop } = asset;
  const { sx, sy, sw, sh } = crop;
  const dh = Math.max(1, Math.round(size));
  const dw = Math.max(1, Math.round(size * (sw / sh)));
  const dx = Math.round(x - dw / 2);
  const dy = Math.round(y - dh / 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

function drawEntryWalk(ctx, mon, x, y, size, dir = 'down', t = 0, opts = undefined) {
  if (!ctx || !mon || !(size > 0)) return false;
  const row = resolveDirectionRow(dir);
  const sec = Number.isFinite(t) ? t : 0;
  const spec = getSpecForEntry(mon);

  if (mon.walkFrame) {
    const col = resolveWalkCol(mon.walkFrame.durations, sec, opts);
    const frame = {
      col,
      row,
      frameWidth: mon.walkFrame.frameWidth,
      frameHeight: mon.walkFrame.frameHeight,
    };
    const asset = getCroppedFrame(mon.walk, frame);
    if (!asset) return false;

    const { img, crop } = asset;
    const { sx, sy, sw, sh } = crop;
    const place = resolveWalkPlacement(mon, crop, frame, size, x, y, opts);

    if (opts?.shadow) {
      drawMonShadow(ctx, place.fx, place.fy, spec, opts);
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, sw, sh, place.dx, place.dy, place.dw, place.dh);
    ctx.restore();
    return true;
  }

  // 行走图缺失降级：复用同角色 icon，保持脚底锚点贴地无原地漂移
  const asset = getCroppedFrame(mon.walk, mon.iconFrame);
  if (!asset) return false;

  const { img, crop } = asset;
  const { sx, sy, sw, sh } = crop;
  const fx = Math.round(x);
  const fy = Math.round(y);
  const targetH = resolveWalkTargetHeight(spec, size, opts);
  const dh = Math.max(1, Math.round(targetH));
  const dw = Math.max(1, Math.round(targetH * (sw / sh)));
  const moving = opts ? (opts.moving !== false && (Number.isFinite(opts.distance) ? opts.distance > 0 : sec > 0)) : sec > 0;
  const bob = moving ? Math.round(Math.abs(Math.sin((Number.isFinite(opts?.distance) ? opts.distance / WALK_CYCLE_PX_DEFAULT * Math.PI : sec * 7) + mon.slot * 0.9)) * 1.5) : 0;
  const flipX = row === 5 || row === 6 || row === 7;

  if (opts?.shadow) {
    drawMonShadow(ctx, fx, fy, spec, opts);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(fx, fy - bob);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, Math.round(-dw / 2), -dh, dw, dh);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, Math.round(fx - dw / 2), fy - bob - dh, dw, dh);
  }
  ctx.restore();
  return true;
}

export function preloadMon(id) {
  if (typeof Image === 'undefined') return;
  const mon = ROSTER[resolveRosterSlot(id)];
  getImgEntry(mon.front);
  getImgEntry(mon.back);
  getImgEntry(mon.icon);
  getImgEntry(mon.walk);
}

export function preloadAllMons() {
  if (typeof Image === 'undefined') return;
  for (const mon of ROSTER) {
    getImgEntry(mon.front);
    getImgEntry(mon.back);
    getImgEntry(mon.icon);
    getImgEntry(mon.walk);
  }
}

// 仅预加载核心槽位 0..3（避免首次加载触发 46 只全量请求）；其余槽位按需懒加载
if (typeof Image !== 'undefined') {
  for (let i = 0; i < Math.min(4, ROSTER.length); i++) {
    preloadMon(i);
  }
}

export function getMonMeta(id) {
  return getRosterEntry(id);
}

export function getMonMetaByDex(dexId) {
  return getRosterEntryByDex(dexId);
}

/**
 * 在底部中心 (x, y) 按目标高度 size 绘制去透明边距后的像素精灵，并带轻微呼吸动画。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} id 槽位索引（0=小火龙4, 1=杰尼龟7, 2=妙蛙种子1, 3=波波16, 4..45=其余已映射宝可梦）
 * @param {number} x 底部中心 X
 * @param {number} y 底部中心 Y
 * @param {number} size 目标高度（像素）
 * @param {boolean} [back=false] 是否绘制背面图
 * @param {number} [t=0] 时间（秒）
 * @returns {boolean} 是否成功绘制（加载中或失败时不自绘占位图）
 */
export function drawMon(ctx, id, x, y, size, back = false, t = 0) {
  return drawEntryMon(ctx, getRosterEntry(id), x, y, size, back, t);
}

/**
 * 按全国图鉴号绘制战斗精灵；未映射图鉴号返回 false（不静默回退为其他角色）。
 */
export function drawMonByDex(ctx, dexId, x, y, size, back = false, t = 0) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? drawEntryMon(ctx, mon, x, y, size, back, t) : false;
}

/**
 * 在中心点 (x, y) 按目标高度 size 绘制去透明边距后的像素小图标（全部 46 槽位均为 user-art 40×30 PNG）。
 */
export function drawIcon(ctx, id, x, y, size) {
  return drawEntryIcon(ctx, getRosterEntry(id), x, y, size);
}

export function drawIconByDex(ctx, dexId, x, y, size) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? drawEntryIcon(ctx, mon, x, y, size) : false;
}

/**
 * 在底部中心 (x, y) 按目标高度 size 绘制大地图行走精灵。
 * 全部 46 只槽位均已接入 PMD Walk-Anim.png，按 8 方向与 AnimData 帧时长播放。
 * （注：0054 可达鸭的 Walk-Anim.png 与 Idle-Anim.png 字节相同；若后续槽位缺行走图则降级复用 icon。）
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} id 槽位索引
 * @param {number} x 底部中心 X
 * @param {number} y 底部中心 Y
 * @param {number} size 目标高度（像素）
 * @param {string|number} [dir='down'] PMD 方向名、'front'/'back' 或行号 0..7
 * @param {number} [t=0] 时间（秒）
 * @returns {boolean} 是否成功绘制
 */
export function drawWalk(ctx, id, x, y, size, dir = 'down', t = 0, opts = undefined) {
  return drawEntryWalk(ctx, getRosterEntry(id), x, y, size, dir, t, opts);
}

export function drawWalkByDex(ctx, dexId, x, y, size, dir = 'down', t = 0, opts = undefined) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? drawEntryWalk(ctx, mon, x, y, size, dir, t, opts) : false;
}
