// Unified open-license (CC0 1.0) tile entry for aurora/open/.
// Uses Vite static ES imports so assets inline/emit cleanly across dev and production builds.
// Source & license mapping: see ./SOURCES.md and ./LICENSE-CC0.txt.

import treeUrl from './tiles/tree.png';
import flowerUrl from './tiles/flower.png';
import chestUrl from './tiles/chest.png';
import potionUrl from './tiles/potion.png';
import treeAutumnUrl from './tiles/tree-autumn.png';
import bushUrl from './tiles/bush.png';
import grassUrl from './tiles/grass.png';
import sproutUrl from './tiles/sprout.png';
import mushroomUrl from './tiles/mushroom.png';
import signUrl from './tiles/sign.png';
import chestOpenUrl from './tiles/chest-open.png';
import crateUrl from './tiles/crate.png';
import barrelUrl from './tiles/barrel.png';
import potionGreenUrl from './tiles/potion-green.png';
import potionBlueUrl from './tiles/potion-blue.png';

const TILE_URLS = Object.freeze({
  tree: treeUrl,
  flower: flowerUrl,
  chest: chestUrl,
  potion: potionUrl,
  'tree-autumn': treeAutumnUrl,
  bush: bushUrl,
  grass: grassUrl,
  sprout: sproutUrl,
  mushroom: mushroomUrl,
  sign: signUrl,
  'chest-open': chestOpenUrl,
  crate: crateUrl,
  barrel: barrelUrl,
  'potion-green': potionGreenUrl,
  'potion-blue': potionBlueUrl,
});

export const TILE_KEYS = Object.freeze(Object.keys(TILE_URLS));

const tileCache = new Map();

function getOrLoadImage(key) {
  if (!Object.prototype.hasOwnProperty.call(TILE_URLS, key)) {
    return null;
  }
  const existing = tileCache.get(key);
  if (existing) {
    return existing;
  }
  if (typeof Image === 'undefined') {
    return null;
  }
  const img = new Image();
  img.decoding = 'async';
  img.src = TILE_URLS[key];
  tileCache.set(key, img);
  return img;
}

if (typeof Image !== 'undefined') {
  for (const key of TILE_KEYS) {
    getOrLoadImage(key);
  }
}

/**
 * Draw a curated CC0 pixel tile as a top-left-anchored square (x, y, size, size).
 * Returns true if the tile was drawn, or false if the key is unknown, arguments are invalid,
 * or the image is not yet loaded/ready.
 *
 * @param {CanvasRenderingContext2D | null | undefined} ctx
 * @param {string} key
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @returns {boolean}
 */
export function drawTile(ctx, key, x, y, size) {
  if (
    !ctx ||
    typeof ctx.drawImage !== 'function' ||
    typeof key !== 'string' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(size) ||
    size <= 0
  ) {
    return false;
  }

  const img = getOrLoadImage(key);
  if (!img || !img.complete || img.naturalWidth === 0) {
    return false;
  }

  const hasSmoothingFlag = 'imageSmoothingEnabled' in ctx;
  const prevSmoothing = hasSmoothingFlag ? ctx.imageSmoothingEnabled : undefined;
  try {
    if (hasSmoothingFlag) {
      ctx.imageSmoothingEnabled = false;
    }
    ctx.drawImage(img, x, y, size, size);
    return true;
  } finally {
    if (hasSmoothingFlag) {
      ctx.imageSmoothingEnabled = prevSmoothing;
    }
  }
}
