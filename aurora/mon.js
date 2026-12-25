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

function resolveWalkCol(durations, t) {
  if (!durations || durations.length === 0) return 0;
  let totalTicks = 0;
  for (let i = 0; i < durations.length; i++) totalTicks += durations[i];
  if (!(totalTicks > 0)) return 0;
  const sec = Number.isFinite(t) ? t : 0;
  const tick = (((sec * 60) % totalTicks) + totalTicks) % totalTicks;
  let acc = 0;
  for (let i = 0; i < durations.length; i++) {
    acc += durations[i];
    if (tick < acc) return i;
  }
  return durations.length - 1;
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

function drawEntryWalk(ctx, mon, x, y, size, dir = 'down', t = 0) {
  if (!ctx || !mon || !(size > 0)) return false;
  const row = resolveDirectionRow(dir);
  const sec = Number.isFinite(t) ? t : 0;

  if (mon.walkFrame) {
    const col = resolveWalkCol(mon.walkFrame.durations, sec);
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
    const dh = Math.max(1, Math.round(size));
    const dw = Math.max(1, Math.round(size * (sw / sh)));
    const dx = Math.round(x - dw / 2);
    const dy = Math.round(y - dh);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }

  // 行走图缺失降级：复用同角色 icon，并附带轻微步频起伏与左向翻转
  const asset = getCroppedFrame(mon.walk, mon.iconFrame);
  if (!asset) return false;

  const { img, crop } = asset;
  const { sx, sy, sw, sh } = crop;
  const dh = Math.max(1, Math.round(size));
  const dw = Math.max(1, Math.round(size * (sw / sh)));
  const bob = Math.abs(Math.sin(sec * 7 + mon.slot * 0.9)) * size * 0.08;
  const flipX = row === 5 || row === 6 || row === 7;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(Math.round(x), Math.round(y - bob));
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, Math.round(-dw / 2), -dh, dw, dh);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, Math.round(x - dw / 2), Math.round(y - bob - dh), dw, dh);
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
export function drawWalk(ctx, id, x, y, size, dir = 'down', t = 0) {
  return drawEntryWalk(ctx, getRosterEntry(id), x, y, size, dir, t);
}

export function drawWalkByDex(ctx, dexId, x, y, size, dir = 'down', t = 0) {
  const mon = getRosterEntryByDex(dexId);
  return mon ? drawEntryWalk(ctx, mon, x, y, size, dir, t) : false;
}
