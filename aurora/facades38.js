/**
 * R38 district building facade registry and door-anchored renderer (PE-037).
 *
 * Assets are binary-faithful Gen-3 FRLG / Emerald raw building PNGs copied from
 * this repository's `main` branch into `aurora/frlg/districts/` (see CREDITS-frlg.md).
 * All facades render at uniform 1:1 native pixel scale (max width 112px <= 128px,
 * max height 128px <= 160px) with zero stretching, anchored strictly by:
 *   - door center X -> `b.doorX`
 *   - footline Y    -> `b.by`
 */

export const facadeURLs = Object.freeze({
  fac_pc:           new URL('./frlg/districts/frlg_pokemon_center.png', import.meta.url).href,
  fac_mart:         new URL('./frlg/districts/frlg_poke_mart.png', import.meta.url).href,
  fac_oaks_lab:     new URL('./frlg/districts/frlg_oaks_lab.png', import.meta.url).href,
  fac_birch_lab:    new URL('./frlg/districts/em_birch_lab.png', import.meta.url).href,
  fac_gym:          new URL('./frlg/districts/em_dewford_gym.png', import.meta.url).href,
  fac_plaza:        new URL('./frlg/districts/frlg_game_corner.png', import.meta.url).href,
  fac_mansion:      new URL('./frlg/districts/frlg_celadon_mansion.png', import.meta.url).href,
  fac_tower:        new URL('./frlg/districts/frlg_pokemon_tower.png', import.meta.url).href,
  fac_house_red:    new URL('./frlg/districts/frlg_pallet_house_red.png', import.meta.url).href,
  fac_house_garden: new URL('./frlg/districts/frlg_viridian_house_garden.png', import.meta.url).href,
  fac_house_purple: new URL('./frlg/districts/frlg_lavender_house_purple.png', import.meta.url).href,
  fac_lodge:        new URL('./frlg/districts/frlg_wooden_lodge.png', import.meta.url).href,
  fac_timber_r:     new URL('./frlg/districts/em_littleroot_house_player.png', import.meta.url).href,
  fac_timber_l:     new URL('./frlg/districts/em_littleroot_house_rival.png', import.meta.url).href,
  fac_cottage:      new URL('./frlg/districts/em_oldale_house_a.png', import.meta.url).href,
});

// Measured pixel geometry at native 1:1 scale (all w <= 112 <= 128, h <= 128 <= 160).
// `doorPx`: native X coordinate of the entrance door center.
// `footY`:  native Y coordinate of the bottom opaque wall/doorline resting on `b.by`.
const FACADES = Object.freeze({
  fac_pc:           Object.freeze({ w: 80,  h: 80,  doorPx: 40, footY: 80,  scale: 1 }),
  fac_mart:         Object.freeze({ w: 64,  h: 64,  doorPx: 39, footY: 64,  scale: 1 }),
  fac_oaks_lab:     Object.freeze({ w: 112, h: 80,  doorPx: 56, footY: 80,  scale: 1 }),
  fac_birch_lab:    Object.freeze({ w: 112, h: 80,  doorPx: 72, footY: 80,  scale: 1 }),
  fac_gym:          Object.freeze({ w: 96,  h: 80,  doorPx: 56, footY: 80,  scale: 1 }),
  fac_plaza:        Object.freeze({ w: 112, h: 80,  doorPx: 56, footY: 79,  scale: 1 }),
  fac_mansion:      Object.freeze({ w: 112, h: 128, doorPx: 56, footY: 128, scale: 1 }),
  fac_tower:        Object.freeze({ w: 112, h: 112, doorPx: 56, footY: 112, scale: 1 }),
  fac_house_red:    Object.freeze({ w: 80,  h: 80,  doorPx: 24, footY: 80,  scale: 1 }),
  fac_house_garden: Object.freeze({ w: 80,  h: 64,  doorPx: 24, footY: 64,  scale: 1 }),
  fac_house_purple: Object.freeze({ w: 80,  h: 64,  doorPx: 40, footY: 64,  scale: 1 }),
  fac_lodge:        Object.freeze({ w: 80,  h: 48,  doorPx: 56, footY: 48,  scale: 1 }),
  fac_timber_r:     Object.freeze({ w: 80,  h: 80,  doorPx: 56, footY: 80,  scale: 1 }),
  fac_timber_l:     Object.freeze({ w: 80,  h: 80,  doorPx: 24, footY: 80,  scale: 1 }),
  fac_cottage:      Object.freeze({ w: 64,  h: 64,  doorPx: 24, footY: 64,  scale: 1 }),
});

// Explicit per-building ID mapping matching all 65 buildings in `r38base.js`.
// Side-door facades are paired with matching `doorOffX` directions so each facade
// stays centered over its 4-tile footprint and leaves clean alleys between neighbors.
const BUILDING_FACADE = Object.freeze({
  // 清溪渡口 — 西岸政务街
  d_town_clinic:       'fac_pc',
  d_town_police:       'fac_gym',
  d_town_school:       'fac_mansion',
  d_town_shop:         'fac_mart',
  d_town_lab:          'fac_oaks_lab',
  // 清溪渡口 — 西岸南街
  d_town_ranger:       'fac_house_garden',
  d_town_home_1:       'fac_timber_r',
  d_town_home_2:       'fac_timber_l',
  d_town_home_3:       'fac_house_red',
  // 清溪渡口 — 东岸北街
  d_town_farm:         'fac_house_garden',
  d_town_mine:         'fac_tower',
  d_town_home_4:       'fac_plaza',
  d_town_home_5:       'fac_timber_r',
  // 清溪渡口 — 东岸南街
  d_town_home_6:       'fac_house_red',
  d_town_home_7:       'fac_lodge',
  d_town_home_8:       'fac_house_purple',

  // 微风草坪
  d_breeze_ranger_1:   'fac_house_garden',
  d_breeze_home_1:     'fac_lodge',
  d_breeze_home_2:     'fac_cottage',
  d_breeze_farm_1:     'fac_house_garden',
  d_breeze_shop_1:     'fac_mart',

  // 青苔湿地
  d_moss_ranger_1:     'fac_cottage',
  d_moss_ranger_2:     'fac_lodge',
  d_moss_home_1:       'fac_timber_l',
  d_moss_lab_1:        'fac_birch_lab',

  // 铃兰高地
  d_bell_ranger_1:     'fac_lodge',
  d_bell_school_1:     'fac_tower',
  d_bell_home_1:       'fac_cottage',

  // 古木遗迹
  d_ruin_lab_1:        'fac_birch_lab',
  d_ruin_clinic_1:     'fac_pc',
  d_ruin_ranger_1:     'fac_tower',

  // 海角与灯塔
  d_cape_home_1:       'fac_lodge',
  d_cape_police_1:     'fac_tower',

  // 浆果梯田
  d_berry_clinic_1:    'fac_pc',
  d_berry_farm_1:      'fac_house_garden',
  d_berry_shop_2:      'fac_plaza',
  d_berry_ranger_1:    'fac_cottage',
  d_berry_school_1:    'fac_mansion',
  d_berry_shop_1:      'fac_mart',
  d_berry_farm_2:      'fac_oaks_lab',
  d_berry_home_1:      'fac_timber_r',
  d_berry_home_2:      'fac_timber_l',
  d_berry_home_3:      'fac_house_red',

  // 砾石矿镇
  d_gravel_clinic_1:   'fac_pc',
  d_gravel_mine_1:     'fac_tower',
  d_gravel_mine_2:     'fac_timber_r',
  d_gravel_mine_3:     'fac_birch_lab',
  d_gravel_police_1:   'fac_gym',
  d_gravel_shop_1:     'fac_mart',
  d_gravel_lab_1:      'fac_oaks_lab',
  d_gravel_home_1:     'fac_cottage',
  d_gravel_home_2:     'fac_house_purple',

  // 海湾港区
  d_port_home_1:       'fac_timber_r',
  d_cape_clinic_1:     'fac_pc',
  d_port_police_1:     'fac_gym',
  d_port_shop_2:       'fac_plaza',
  d_port_school_1:     'fac_mansion',
  d_port_lab_1:        'fac_birch_lab',
  d_cape_shop_1:       'fac_mart',
  d_port_home_2:       'fac_house_purple',
  d_port_home_3:       'fac_plaza',
  d_port_ranger_1:     'fac_cottage',

  // 外海群岛
  d_isle_fish_home:    'fac_cottage',
  d_isle_fish_shop:    'fac_lodge',
  d_isle_light_ranger: 'fac_tower',
});

// Fallback pools if North/South introduces a new building ID outside r38base.js.
const KIND_FALLBACKS = Object.freeze({
  clinic: ['fac_pc'],
  shop:   ['fac_mart', 'fac_plaza'],
  police: ['fac_gym', 'fac_tower'],
  school: ['fac_mansion', 'fac_house_purple'],
  lab:    ['fac_oaks_lab', 'fac_birch_lab'],
  ranger: ['fac_lodge', 'fac_cottage', 'fac_house_garden'],
  farm:   ['fac_house_garden', 'fac_oaks_lab'],
  mine:   ['fac_tower', 'fac_birch_lab', 'fac_timber_r'],
  home:   ['fac_house_purple', 'fac_timber_r', 'fac_timber_l', 'fac_house_red', 'fac_cottage', 'fac_lodge'],
});

// Conservative margin matching chunk actor cull expanded by +32px on all 4 sides.
const CULL_PAD_X = 96;
const CULL_PAD_TOP = 160;
const CULL_PAD_BOT = 32;
const MAX_DRAW_W = 128;

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function resolveKey(b) {
  if (typeof b.id === 'string' && Object.prototype.hasOwnProperty.call(BUILDING_FACADE, b.id)) {
    return BUILDING_FACADE[b.id];
  }
  const pool = typeof b.kind === 'string' && Object.prototype.hasOwnProperty.call(KIND_FALLBACKS, b.kind)
    ? KIND_FALLBACKS[b.kind]
    : null;
  if (!pool || pool.length === 0) return null;
  const off = Number.isFinite(b.bx) && Number.isFinite(b.doorX) ? b.doorX - b.bx : 0;
  // Filter out candidates whose side-door would push overhang beyond CULL_PAD_X.
  const fit = pool.filter((k) => {
    const f = FACADES[k];
    const left = off - f.doorPx * f.scale;
    const right = left + f.w * f.scale;
    return left >= -CULL_PAD_X && right <= CULL_PAD_X;
  });
  const list = fit.length > 0 ? fit : pool;
  return list[hashStr(String(b.id || b.name || b.kind)) % list.length];
}

/**
 * Draw a district facade replacing the legacy 64x64 hideout_buildings frame.
 * Returns `true` when drawn successfully, or `false` to fall back to the legacy sprite.
 */
export function drawFacade(ctx, b, sheets, wx0 = 0, wy0 = 0) {
  if (!ctx || !b || !sheets || typeof ctx.drawImage !== 'function') return false;
  if (!Number.isFinite(b.doorX) || !Number.isFinite(b.by)) return false;

  const key = resolveKey(b);
  if (!key) return false;

  const spec = FACADES[key];
  const img = sheets[key];
  if (!spec || !img) return false;
  if (typeof img.complete === 'boolean' && !img.complete) return false;
  if (!(img.naturalWidth > 0) || !(img.naturalHeight > 0)) return false;
  if (img.naturalWidth !== spec.w || img.naturalHeight !== spec.h) return false;

  const s = spec.scale;
  const dw = Math.round(spec.w * s);
  const dh = Math.round(spec.h * s);
  if (!(dw > 0) || dw > MAX_DRAW_W || !(dh > 0)) return false;

  const worldX = Math.round(b.doorX - spec.doorPx * s);
  const worldY = Math.round(b.by - spec.footY * s);

  if (Number.isFinite(b.bx)) {
    if (worldX < b.bx - CULL_PAD_X || worldX + dw > b.bx + CULL_PAD_X) return false;
  }
  if (worldY < b.by - CULL_PAD_TOP || worldY + dh > b.by + CULL_PAD_BOT) return false;

  const dx = worldX - (Number.isFinite(wx0) ? wx0 : 0);
  const dy = worldY - (Number.isFinite(wy0) ? wy0 : 0);

  if (typeof ctx.save === 'function') ctx.save();
  if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, dx, dy, dw, dh);
  if (typeof ctx.restore === 'function') ctx.restore();
  return true;
}
