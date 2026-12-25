// R28B2 interior & cave layer generator for poke-escape aurora rebuild.
// Pixel coordinates, 32px grid (16x16 Gen3 metatiles at exact 2x integer scale), top-left origin, player feet at (x, y).
// Every wall, shadow, floor, rug, mat, cabinet, desk, drawer, bed, and prop comes verbatim from unmodified
// user-provided Gen3 tilesets copied from main:public/assets/maps/ (gen3-kanto-frlg & gen3-hoenn-emerald).
// Zero procedurally drawn walls, rugs, or furniture. Strictly personal non-commercial use.

const TILE = 32;
const SRC = 16;

// Explicit literal URLs so Vite bundles every sheet cleanly while Node.js runs this module natively.
const SHEET_URLS = Object.freeze({
  primary: new URL('./room-art/primary_building.png', import.meta.url).href,
  ebh: new URL('./room-art/em_brendans_mays_house.png', import.meta.url).href,
  egb: new URL('./room-art/em_generic_building.png', import.meta.url).href,
  hotel: new URL('./room-art/frlg_restaurant_hotel.png', import.meta.url).href,
  center: new URL('./room-art/secondary_pokemon_center.png', import.meta.url).href,
  mart: new URL('./room-art/secondary_mart.png', import.meta.url).href,
  lab: new URL('./room-art/secondary_lab.png', import.meta.url).href,
  school: new URL('./room-art/secondary_school.png', import.meta.url).href,
  condo: new URL('./room-art/secondary_condominiums.png', import.meta.url).href,
  silph: new URL('./room-art/secondary_silph_co.png', import.meta.url).href,
  cave: new URL('./room-art/secondary_cave.png', import.meta.url).href,
  tunnel: new URL('./room-art/secondary_rock_tunnel.png', import.meta.url).href,
});

// Exact [col, row] 16x16 metatile indices verified against aurora/room-art/*.png.
const T = Object.freeze({
  primary: Object.freeze({
    WOOD: [9, 0],
    MAT_WOOD: [3, 1],
    WALL_TOP: [11, 10],
    WALL_MAP_L: [4, 10], WALL_MAP_R: [5, 10],
    WALL_WIN: [10, 2],
    SINK_L: [1, 3], SINK_R: [2, 3],
    SHELF_GL: [3, 3], SHELF_GR: [4, 3],
    DRAWER: [0, 3],
    STOVE: [13, 3],
    CAB_L: [11, 3], CAB_R: [12, 3],
    CAB_TOP_L: [11, 10], CAB_TOP_R: [12, 10],
    CAB_BOT_L: [11, 11], CAB_BOT_R: [12, 11],
    RED_TOP: [7, 10], RED_BOT: [7, 11],
    BLUE_TOP: [6, 10], BLUE_BOT: [6, 11],
    WOOD_CAB_TOP: [14, 10], WOOD_CAB_BOT: [14, 11],
    BOX_L: [9, 9], BOX_R: [10, 9],
    PLANT_T: [7, 4], PLANT_B: [7, 5],
    // Complete 3x2 green rug + table sets baked directly on wood floor
    RUG_TBL_TL: [4, 4], RUG_TBL_TC: [5, 4], RUG_TBL_TR: [6, 4],
    RUG_TBL_BL: [4, 5], RUG_TBL_BC: [5, 5], RUG_TBL_BR: [6, 5],
    RUG_DIN_TL: [12, 4], RUG_DIN_TC: [13, 4], RUG_DIN_TR: [14, 4],
    RUG_DIN_BL: [12, 5], RUG_DIN_BC: [13, 5], RUG_DIN_BR: [14, 5],
  }),
  ebh: Object.freeze({
    FLOOR: [11, 7], FLOOR2: [11, 7],
    MAT: [2, 0], MAT_ALT: [3, 0],
    WALL: [6, 1], WALL_TOP: null,
    WALL_WIN: [14, 1], WALL_CLOCK: [7, 2], WALL_STAIR: [1, 1],
    // Complete honey-wood rugs (3x2)
    BRUG_TL: [8, 9], BRUG_TC: [9, 9], BRUG_TR: [10, 9],
    BRUG_BL: [8, 10], BRUG_BC: [9, 10], BRUG_BR: [10, 10],
    PRUG_TL: [11, 9], PRUG_TC: [12, 9], PRUG_TR: [13, 9],
    PRUG_BL: [11, 10], PRUG_BC: [12, 10], PRUG_BR: [13, 10],
    // Complete kitchen & cabinets
    FRIDGE: [8, 3], SINK: [9, 3], STOVE: [10, 3],
    CAB_T: [11, 3], CAB_B: [11, 4],
    MED_CAB: [0, 3],
    DRAWER_WOOD: [14, 4], DRAWER_SAFE: [7, 4],
    // Complete desk, tables, PC, moving boxes, bed
    PC_L: [9, 5], PC_R: [10, 5],
    DESK_TL: [0, 5], DESK_T1: [1, 5], DESK_T2: [2, 5], DESK_TR: [3, 5],
    CHAIR_P: [1, 6], CHAIR_O: [2, 6],
    TBL_YL: [0, 12], TBL_YC: [1, 12], TBL_YR: [2, 12],
    TBL_PL: [1, 2], TBL_PC: [2, 2], TBL_PR: [3, 2],
    BOX_A: [0, 7], BOX_B: [1, 7], BOX_C: [2, 7], BOX_S1: [3, 7], BOX_S2: [4, 7],
    BOX_M1: [8, 6], BOX_M2: [9, 6], BOX_M3: [10, 6],
    BED_HEAD: [8, 8], BED_FOOT: [1, 9],
    SHELF_TOY_L: [5, 6], SHELF_TOY_R: [6, 6],
  }),
  egb: Object.freeze({
    FLOOR: [3, 2], FLOOR_SHAD: [4, 2], FLOOR_ALT: [2, 2],
    MAT: [8, 0],
    WALL_PLAIN: [13, 1], WALL_WIN: [7, 1], WALL_BASE: [13, 1], WALL_TOP: null,
    // Complete rugs (3x2 peach & 2x2 blue)
    PRUG_TL: [5, 3], PRUG_TC: [6, 3], PRUG_TR: [7, 3],
    PRUG_BL: [5, 4], PRUG_BC: [6, 4], PRUG_BR: [7, 4],
    BRUG_TL: [5, 25], BRUG_TR: [6, 25],
    BRUG_BL: [5, 26], BRUG_BR: [6, 26],
    // Complete furniture on warm wood
    BOOK_L: [6, 7], BOOK_R: [7, 7],
    CAB_L: [6, 9], CAB_R: [7, 9],
    DRESSER: [1, 8], DRAWER_SM: [13, 22], DRAWER_W: [13, 27],
    FRIDGE: [0, 8],
    SINK_L: [12, 6], SINK_R: [13, 6],
    DESK_L: [4, 5], DESK_R: [5, 5],
    CHAIRS_L: [11, 2], CHAIRS_R: [12, 2],
    JARS_L: [3, 11], JARS_R: [4, 11],
    POT_BUSH: [2, 2], POT_TREE: [10, 2],
    BED_BLUE: [10, 5], BED_RED: [12, 5],
    TV: [8, 2],
    LOW_TBL_L: [9, 7], LOW_TBL_R: [10, 7],
    STOOL: [4, 4],
    DOOR_MAT_L: [8, 0], DOOR_MAT_R: [9, 0],
    DOOR_EXIT: [1, 0],
  }),
  hotel: Object.freeze({
    FLOOR: [4, 5], FLOOR_SHAD: [1, 3],
    MAT: [6, 5],
    WALL_TOP: null, WALL_BOT: [5, 3], WALL_WIN: [10, 0], WALL_WIN_R: [11, 0],
    WALL_ARCH: [1, 1],
    SOFA_T: [0, 3], SOFA_B: [0, 4],
    TBL_L: [1, 4], TBL_C: [2, 4], TBL_R: [3, 4],
    CAB_T: [6, 3], CAB_B: [6, 4],
    SINK_L: [10, 4], SINK_R: [11, 4],
    CHAIR_A: [9, 4], CHAIR_B: [13, 4],
    FRIDGE: [15, 1],
    STOVE_L: [2, 5], STOVE_R: [3, 5],
    PLANT: [9, 0],
    BOX: [8, 0],
    COUNTER_L: [1, 6], COUNTER_C: [2, 6], COUNTER_R: [3, 6],
  }),
  center: Object.freeze({
    FLOOR: [6, 4], FLOOR_SHAD: [5, 4],
    MAT: [3, 4],
    WALL_PLAIN: [8, 0], WALL_TOP: [4, 0], WALL_WIN_L: [12, 1], WALL_WIN_R: [13, 1],
    HEAL_TL: [9, 2], HEAL_T2: [10, 2], HEAL_T3: [11, 2], HEAL_T4: [12, 2], HEAL_TR: [13, 2],
    HEAL_BL: [9, 3], HEAL_B2: [10, 3], HEAL_B3: [11, 3], HEAL_B4: [12, 3], HEAL_BR: [13, 3],
    SOFA_L: [0, 4], SOFA_R: [1, 4],
    SERVER_A: [5, 6], SERVER_B: [6, 6],
    BED_RT: [13, 5], BED_RB: [13, 6], BED_BT: [14, 5], BED_BB: [14, 6],
    SHELF: [11, 4], BOOK: [13, 4], TRASH: [15, 10],
    PLANT_S: [0, 8], PLANT_T: [1, 8],
    TRAY_Y: [5, 7], TRAY_B: [13, 7],
    PRINTER: [5, 1],
    MAP: [14, 1],
  }),
  mart: Object.freeze({
    FLOOR: [1, 0], FLOOR_SHAD: [2, 0], FLOOR_CORNER: [3, 0],
    MAT: [9, 3],
    WALL: [2, 1], WALL2: [3, 1], POSTER: [14, 0],
    SHELF_L: [10, 1], SHELF_R: [11, 1],
    AISLE_L: [6, 2], AISLE_R: [7, 2],
    BOX: [8, 2],
    FRIDGE_T: [13, 1], FRIDGE_B: [13, 2],
    VEND_LT: [14, 1], VEND_LB: [14, 2], VEND_RT: [15, 1], VEND_RB: [15, 2],
    CTR_L: [0, 3], CTR_C: [1, 3], CTR_R: [2, 3], CTR_E: [3, 3],
    PLANT_S: [5, 3], PLANT_T: [6, 3],
  }),
  lab: Object.freeze({
    FLOOR: [9, 5],
    MAT: [1, 1],
    WALL_WIN_L: [8, 4], WALL_WIN_R: [9, 4],
    WALL_PLAIN: [9, 2], WALL_TOP: [8, 2],
    BLUEPRINT: [5, 1],
    // Complete blue rug strips matching lab floor
    RUG_TL: [12, 6], RUG_TC: [13, 6], RUG_TR: [14, 6],
    RUG_L: [4, 7], RUG_C: [5, 7], RUG_R: [6, 7],
    POD_T: [3, 2], POD_B: [3, 3],
    MACH_AT: [6, 2], MACH_AB: [6, 3], MACH_BT: [7, 2], MACH_BB: [7, 3],
    PC_MON: [2, 4], PC_TOW: [3, 4],
    DESK_L: [13, 8], DESK_C: [14, 8], DESK_R: [15, 8],
    DESK_WL: [13, 7], DESK_WC: [14, 7], DESK_WR: [15, 7],
    SHELF_W: [1, 8], SHELF_R: [2, 8], BOOK_W: [0, 10],
    CRATE: [11, 7], STOOL: [11, 4],
    PLANT_S: [3, 1], PLANT_T: [11, 1], PLANT2: [12, 1], TRASH: [10, 4],
    BINDER: [6, 1], FLOOR_DIAG: [0, 2],
  }),
  school: Object.freeze({
    FLOOR: [14, 1], FLOOR_SHAD: [8, 1], FLOOR_TRANS: [13, 1],
    MAT: [6, 2],
    WALL: [3, 0], WALL_WIN: [13, 0], WALL_WIN2: [14, 0],
    BOARD_TL: [11, 0], BOARD_TR: [12, 0],
    BOARD_BL: [11, 1], BOARD_BR: [12, 1],
    DESK_BL: [9, 1], DESK_BR: [10, 1],
    DESK_PL: [10, 2], DESK_PR: [11, 2],
    STOOL: [8, 0], CHAIR: [12, 2],
    BOOK: [3, 2], MAP: [9, 2], TRASH: [2, 2],
    PLANT_S: [1, 0], PLANT_T: [9, 0],
  }),
  condo: Object.freeze({
    FLOOR: [1, 0], FLOOR_SHAD: [2, 0],
    MAT: [9, 6],
    WALL: [1, 1], ART: [2, 1], PANEL: [3, 1],
    CTR_TL: [5, 1], CTR_TC: [6, 1], CTR_TR: [7, 1],
    CTR_BL: [5, 2], CTR_BC: [6, 2], CTR_BR: [7, 2],
    DRAWER: [5, 3], BOOK: [5, 7],
    PC_L: [13, 1], PC_R: [14, 1],
    SOFA_L: [0, 6], SOFA_C: [1, 6], SOFA_R: [2, 6],
    STOOL: [2, 3], PLANT_S: [8, 4], PLANT_T: [0, 5], PLANT_SHAD: [1, 5],
    TBL_TL: [13, 4], TBL_TC: [14, 4], TBL_TR: [15, 4],
    TBL_BL: [13, 5], TBL_BC: [14, 5], TBL_BR: [15, 5],
    BAR_L: [12, 11], BAR_R: [13, 11], PILLAR: [15, 11],
  }),
  silph: Object.freeze({
    FLOOR: [6, 11], FLOOR_SHAD: [5, 11],
    MAT: [1, 22],
    WALL: [1, 1], WALL_BLUE: [12, 8],
    SAFE: [5, 6],
    FILE_L: [6, 4], FILE_R: [7, 4],
    LOCK_L: [0, 19], LOCK_R: [1, 19],
    BOX_Y: [2, 17],
    CLIP_L: [7, 17], CLIP_R: [8, 17],
    SRV_A: [5, 8], SRV_B: [6, 8],
    BED_L: [10, 17], BED_R: [11, 17],
    RAIL: [8, 23],
    BIN_B: [5, 12], BIN_Y: [10, 12],
    PLANT: [5, 13], GRATE: [15, 0],
    BENCH_L: [11, 14], BENCH_R: [12, 14],
    PED_TL: [14, 18], PED_TR: [15, 18],
    PED_BL: [14, 19], PED_BR: [15, 19],
  }),
  cave: Object.freeze({
    FLOOR: [1, 0], FLOOR2: [7, 0], DIRT: [1, 5], DIRT2: [2, 5], SAND: [4, 7], WATER: [11, 4],
    WALL_FACE: [11, 0], WALL_TOP: [1, 1],
    BOULDER: [2, 0], RUBBLE: [3, 0], STAIRS: [4, 0], HOLE: [5, 0],
    LIGHT_ARCH: [9, 4], SIGN: [13, 4], ORB: [0, 4],
  }),
  tunnel: Object.freeze({
    FLOOR: [1, 0], FLOOR_P: [7, 0], SLATE: [1, 1],
    COBBLE: [1, 5], COBBLE2: [2, 5], BEAM: [4, 3],
    WALL_FACE: [11, 0], WALL_TOP: [13, 1],
    BOULDER: [2, 0], RUBBLE: [3, 0],
    STAIRS: [4, 0], HOLE: [5, 0], LADDER_CLIFF: [15, 0], SIGN: [13, 4],
  }),
});

const FALLBACK_PALETTE = Object.freeze({
  home: { bg: '#1b181c', floor: '#c9af66', wall: '#d0c8b0', accent: '#7ba672' },
  ranger: { bg: '#1a191b', floor: '#b8a052', wall: '#d4d0b4', accent: '#628db8' },
  shop: { bg: '#181d26', floor: '#6aa4ee', wall: '#b8e0b8', accent: '#3c77c4' },
  clinic: { bg: '#1d1719', floor: '#e2d8a0', wall: '#df8078', accent: '#c84b44' },
  lab: { bg: '#181d24', floor: '#e0e2ea', wall: '#c6cfd8', accent: '#487ab0' },
  farm: { bg: '#1b1815', floor: '#d4c45c', wall: '#c69e6d', accent: '#e0b06a' },
  mine: { bg: '#161b20', floor: '#73aeb5', wall: '#556870', accent: '#a89c78' },
  police: { bg: '#161c28', floor: '#5a7bb4', wall: '#89a098', accent: '#36588c' },
  school: { bg: '#1b1814', floor: '#c5b44a', wall: '#e8d7b2', accent: '#3d7c54' },
  cave: { bg: '#161313', floor: '#9c927d', wall: '#5f4944', accent: '#6eb2f2' },
});

const sheets = {};
let sheetLoadStarted = false;
let sheetVersion = 0;

function ensureSheets() {
  if (sheetLoadStarted || typeof Image === 'undefined') return;
  sheetLoadStarted = true;
  for (const [key, url] of Object.entries(SHEET_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      sheets[key] = img;
      sheetVersion += 1;
    };
    img.onerror = () => {};
    img.src = url;
  }
}

function hashId(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function nightAmount(night) {
  if (typeof night === 'number' && Number.isFinite(night)) {
    return Math.max(0, Math.min(1, night));
  }
  return night ? 1 : 0;
}

function ref(sheet, tile) {
  return { s: sheet, c: tile[0], r: tile[1] };
}

class RoomBuilder {
  constructor(scopeKey, kind, cols, rows, zoneLabel) {
    this.scopeKey = scopeKey;
    this.kind = kind;
    this.cols = cols;
    this.rows = rows;
    this.w = cols * TILE;
    this.h = rows * TILE;
    this.defaultZone = zoneLabel;
    this.zones = [];
    this.floor = new Array(cols * rows).fill(null);
    this.decals = [];
    this.props = [];
    this.blocked = new Uint8Array(cols * rows);
    this.mapKind = new Uint8Array(cols * rows); // 0=floor,1=wall,2=solid prop,3=water,4=rug,5=exit
    this.returns = [];
    this.containers = [];
    this.balls = [];
    this.lights = [];
    this.wallShadow = false; // subtle translucent contact shadow right under real north wall baseboard
    this.spawn = { x: Math.floor(cols / 2) * TILE + 16, y: (rows - 3) * TILE + 16 };
    this._cIdx = 0;
    this._bIdx = 0;
    this._solidRects = [];
  }

  idx(tx, ty) {
    return ty * this.cols + tx;
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows;
  }

  addZone(tx0, ty0, tx1, ty1, name) {
    this.zones.push({ x0: tx0, y0: ty0, x1: tx1, y1: ty1, name });
  }

  fillFloor(sheet, tile) {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        this.floor[this.idx(x, y)] = ref(sheet, tile);
      }
    }
  }

  fillFloorRect(tx0, ty0, tx1, ty1, sheet, tile) {
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        if (this.inBounds(x, y)) this.floor[this.idx(x, y)] = ref(sheet, tile);
      }
    }
  }

  // Paint authentic pre-shaded floor tiles along the west wall / under north wall.
  shadeWestEdge(tx, ty0, ty1, sheet, shadTile, transTile = null) {
    for (let y = ty0; y <= ty1; y++) {
      if (this.inBounds(tx, y) && !this.blocked[this.idx(tx, y)]) {
        this.floor[this.idx(tx, y)] = ref(sheet, shadTile);
      }
      if (transTile && this.inBounds(tx + 1, y) && !this.blocked[this.idx(tx + 1, y)]) {
        this.floor[this.idx(tx + 1, y)] = ref(sheet, transTile);
      }
    }
  }

  shadeNorthEdge(tx0, tx1, ty, sheet, shadTile) {
    for (let x = tx0; x <= tx1; x++) {
      if (this.inBounds(x, ty) && !this.blocked[this.idx(x, ty)]) {
        this.floor[this.idx(x, ty)] = ref(sheet, shadTile);
      }
    }
  }

  blockRect(tx0, ty0, tx1, ty1, mk = 1) {
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        if (!this.inBounds(x, y)) continue;
        const i = this.idx(x, y);
        this.blocked[i] = 1;
        this.mapKind[i] = mk;
      }
    }
  }

  carveRect(tx0, ty0, tx1, ty1, sheet = null, tile = null) {
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        if (!this.inBounds(x, y)) continue;
        const i = this.idx(x, y);
        this.blocked[i] = 0;
        this.mapKind[i] = 0;
        if (sheet && tile) this.floor[i] = ref(sheet, tile);
      }
    }
  }

  putDecal(tx, ty, sheet, tile, mk = 4) {
    if (!this.inBounds(tx, ty)) return;
    this.decals.push({ tx, ty, r: ref(sheet, tile) });
    if (mk && !this.blocked[this.idx(tx, ty)]) {
      this.mapKind[this.idx(tx, ty)] = mk;
    }
  }

  putTileGrid(tx, ty, sheet, rowsOfTiles, mk = 4) {
    for (let dy = 0; dy < rowsOfTiles.length; dy++) {
      for (let dx = 0; dx < rowsOfTiles[dy].length; dx++) {
        const tile = rowsOfTiles[dy][dx];
        if (!tile) continue;
        this.putDecal(tx + dx, ty + dy, sheet, tile, mk);
      }
    }
  }

  paintBox(tx0, ty0, tx1, ty1, sheet, tile, solid = true, mk = 1) {
    for (let y = ty0; y <= ty1; y++) {
      for (let x = tx0; x <= tx1; x++) {
        if (!this.inBounds(x, y)) continue;
        this.props.push({ tx: x, ty: y, r: ref(sheet, tile) });
        const i = this.idx(x, y);
        if (solid) {
          this.blocked[i] = 1;
          this.mapKind[i] = mk;
        }
      }
    }
  }

  // Real unmodified Gen3 north wall (row 0 = top/header, row 1 = baseboard) + clean dark void outer rim.
  buildGen3Room(wallSheet, wallTopTile, wallBotTile, shadowOnNorth = true) {
    this.wallShadow = shadowOnNorth;
    this.blockRect(0, 0, this.cols - 1, 1, 1);
    this.blockRect(0, this.rows - 1, this.cols - 1, this.rows - 1, 1);
    this.blockRect(0, 2, 0, this.rows - 2, 1);
    this.blockRect(this.cols - 1, 2, this.cols - 1, this.rows - 2, 1);
    // Clear floor entries on outer void rim so bakeStaticCanvas leaves clean GBA dark void outside walls.
    for (let x = 0; x < this.cols; x++) {
      this.floor[this.idx(x, 0)] = null;
      this.floor[this.idx(x, this.rows - 1)] = null;
    }
    for (let y = 0; y < this.rows; y++) {
      this.floor[this.idx(0, y)] = null;
      this.floor[this.idx(this.cols - 1, y)] = null;
    }
    // Real Gen3 north wall tiles inside [1..cols-2] (when wallTopTile is null, leave clean solid ceiling band matching pal.wall)
    for (let x = 1; x < this.cols - 1; x++) {
      if (wallTopTile) this.props.push({ tx: x, ty: 0, r: ref(wallSheet, wallTopTile) });
      if (wallBotTile) this.props.push({ tx: x, ty: 1, r: ref(wallSheet, wallBotTile) });
    }
    this._fillNorthCap = !wallTopTile;
  }

  putWallDeco(tx, ty, sheet, tile) {
    if (!this.inBounds(tx, ty)) return;
    this.props.push({ tx, ty, r: ref(sheet, tile) });
  }

  addProp(tx, ty, rowsOfTiles, opts = {}) {
    const th = rowsOfTiles.length;
    const tw = rowsOfTiles[0].length;
    const solid = opts.solid !== false;
    const mk = opts.mapKind != null ? opts.mapKind : (solid ? 2 : 4);
    for (let dy = 0; dy < th; dy++) {
      for (let dx = 0; dx < tw; dx++) {
        const cell = rowsOfTiles[dy][dx];
        const px = tx + dx;
        const py = ty + dy;
        if (!this.inBounds(px, py)) continue;
        if (cell) this.props.push({ tx: px, ty: py, r: ref(cell[0], cell[1]) });
        if (solid && (!opts.solidRows || opts.solidRows.includes(dy))) {
          const i = this.idx(px, py);
          this.blocked[i] = 1;
          this.mapKind[i] = mk;
        }
      }
    }
    if (solid) {
      this._solidRects.push({ tx, ty, tw, th, type: opts.container?.type || 'prop' });
    }
    if (opts.container) {
      this._cIdx += 1;
      const c = opts.container;
      const cx = (tx + tw / 2) * TILE;
      const cy = (ty + (opts.interactRow != null ? opts.interactRow : th - 1) + 0.5) * TILE;
      const item = {
        id: `${this.scopeKey}:c:${this._cIdx}`,
        x: Math.round(cx),
        y: Math.round(cy),
        name: c.name,
        type: c.type,
        kind: this.kind,
        seconds: c.seconds ?? 2.0,
        noise: c.noise ?? 0.25,
      };
      if (c.locked) item.locked = true;
      this.containers.push(item);
    }
  }

  addLight(tx, ty, r = 100, color = 'rgba(255,224,150,0.28)') {
    this.lights.push({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, r, color });
  }

  addReturn(tx, ty, doorId, name, matSheet = null, matTile = null, setSpawn = false) {
    if (matSheet && matTile) this.putDecal(tx, ty, matSheet, matTile, 5);
    else if (this.inBounds(tx, ty)) this.mapKind[this.idx(tx, ty)] = 5;
    this.blocked[this.idx(tx, ty)] = 0;
    const rx = tx * TILE + 16;
    const ry = ty * TILE + 16;
    this.returns.push({
      id: `${this.scopeKey}:r:${doorId}`,
      doorId,
      x: rx,
      y: ry,
      name,
    });
    if (setSpawn) {
      const sy = ty - 1;
      if (this.inBounds(tx, sy) && !this.blocked[this.idx(tx, sy)]) {
        this.spawn = { x: rx, y: sy * TILE + 16 };
      } else {
        this.spawn = { x: rx, y: ry };
      }
    }
  }

  addBall(tx, ty, name = '遗落精灵球') {
    if (!this.inBounds(tx, ty) || this.blocked[this.idx(tx, ty)]) return;
    this._bIdx += 1;
    this.balls.push({
      id: `${this.scopeKey}:b:${this._bIdx}`,
      x: tx * TILE + 16,
      y: ty * TILE + 16,
      name,
    });
  }

  bakeStaticCanvas() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    const pal = FALLBACK_PALETTE[this.kind] || FALLBACK_PALETTE.home;
    g.fillStyle = pal.bg;
    g.fillRect(0, 0, this.w, this.h);

    const drawRef = (dx, dy, r) => {
      const img = sheets[r.s];
      if (!img) return false;
      g.drawImage(img, r.c * SRC, r.r * SRC, SRC, SRC, dx, dy, TILE, TILE);
      return true;
    };

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const f = this.floor[this.idx(x, y)];
        if (!f) continue; // dark GBA void outside room walls
        if (!drawRef(x * TILE, y * TILE, f)) {
          g.fillStyle = this.blocked[this.idx(x, y)] ? pal.wall : pal.floor;
          g.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }
    if (this._fillNorthCap) {
      g.fillStyle = pal.wall;
      g.fillRect(TILE, 0, this.w - TILE * 2, TILE);
    }
    for (const d of this.decals) {
      drawRef(d.tx * TILE, d.ty * TILE, d.r);
    }
    for (const p of this.props) {
      drawRef(p.tx * TILE, p.ty * TILE, p.r);
    }
    // Subtle translucent wall-to-floor contact shadow directly under north wall baseboard (pure lighting, no shapes).
    if (this.wallShadow && typeof g.createLinearGradient === 'function') {
      const sh = g.createLinearGradient(0, TILE * 2, 0, TILE * 2 + 12);
      sh.addColorStop(0, 'rgba(20,16,12,0.28)');
      sh.addColorStop(1, 'rgba(20,16,12,0)');
      g.fillStyle = sh;
      g.fillRect(TILE, TILE * 2, this.w - TILE * 2, 12);
    }
    return c;
  }

  build() {
    const room = this;
    const pal = FALLBACK_PALETTE[this.kind] || FALLBACK_PALETTE.home;
    let cachedCanvas = null;
    let cachedVer = -1;

    function canWalk(x, y /* , team */) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      if (x < 0 || y < 0 || x >= room.w || y >= room.h) return false;
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      return room.blocked[ty * room.cols + tx] === 0;
    }

    function grass() {
      return false;
    }

    function zone(x, y) {
      const tx = Math.floor((x ?? room.spawn.x) / TILE);
      const ty = Math.floor((y ?? room.spawn.y) / TILE);
      for (const z of room.zones) {
        if (tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) return z.name;
      }
      return room.defaultZone;
    }

    function drawFallback(ctx, vx0, vy0, vx1, vy1) {
      const tx0 = Math.max(0, Math.floor(vx0 / TILE));
      const ty0 = Math.max(0, Math.floor(vy0 / TILE));
      const tx1 = Math.min(room.cols - 1, Math.ceil(vx1 / TILE));
      const ty1 = Math.min(room.rows - 1, Math.ceil(vy1 / TILE));
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const mk = room.mapKind[ty * room.cols + tx];
          if (mk === 1) ctx.fillStyle = pal.wall;
          else if (mk === 3) ctx.fillStyle = '#3d7ec4';
          else if (mk === 4) ctx.fillStyle = pal.accent;
          else if (mk === 5) ctx.fillStyle = '#c84b44';
          else ctx.fillStyle = pal.floor;
          ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        }
      }
      for (const sr of room._solidRects) {
        ctx.fillStyle = '#5a4638';
        ctx.fillRect(sr.tx * TILE + 2, sr.ty * TILE + 2, sr.tw * TILE - 4, sr.th * TILE - 4);
      }
    }

    function draw(ctx, view, t = 0, night = false) {
      if (!ctx) return;
      ensureSheets();
      const vx = view && Number.isFinite(view.x) ? view.x : 0;
      const vy = view && Number.isFinite(view.y) ? view.y : 0;
      const vw = view && Number.isFinite(view.w) ? view.w : room.w;
      const vh = view && Number.isFinite(view.h) ? view.h : room.h;
      const time = Number.isFinite(t) ? t : 0;
      const nightAmt = nightAmount(night);

      ctx.save();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(vx - 8, vy - 8, vw + 16, vh + 16);

      if (typeof document !== 'undefined') {
        if (!cachedCanvas || cachedVer !== sheetVersion) {
          cachedCanvas = room.bakeStaticCanvas();
          cachedVer = sheetVersion;
        }
      }

      if (cachedCanvas) {
        const sx = Math.max(0, Math.floor(vx));
        const sy = Math.max(0, Math.floor(vy));
        const ex = Math.min(room.w, Math.ceil(vx + vw));
        const ey = Math.min(room.h, Math.ceil(vy + vh));
        if (ex > sx && ey > sy) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(cachedCanvas, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
        }
      } else {
        drawFallback(ctx, vx, vy, vx + vw, vy + vh);
      }

      // Subtle animated glow on exit mats/cave light holes so exits read clearly.
      const exitPulse = 0.14 + 0.08 * Math.sin(time * 2.8);
      for (const ret of room.returns) {
        const r = room.kind === 'cave' ? 46 : 30;
        const g = ctx.createRadialGradient(ret.x, ret.y, 2, ret.x, ret.y, r);
        if (room.kind === 'cave') {
          g.addColorStop(0, `rgba(210,242,255,${(exitPulse + 0.1).toFixed(3)})`);
          g.addColorStop(1, 'rgba(210,242,255,0)');
        } else {
          g.addColorStop(0, `rgba(255,214,130,${exitPulse.toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,214,130,0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ret.x, ret.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      const darkness = room.kind === 'cave'
        ? (0.18 + 0.24 * nightAmt)
        : (0.28 * nightAmt);
      if (darkness > 0.01) {
        ctx.fillStyle = room.kind === 'cave'
          ? `rgba(10,14,28,${darkness.toFixed(3)})`
          : `rgba(16,24,48,${darkness.toFixed(3)})`;
        ctx.fillRect(0, 0, room.w, room.h);
      }
      if (room.lights.length > 0 && (nightAmt > 0.05 || room.kind === 'cave')) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const l of room.lights) {
          const g = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
          g.addColorStop(0, l.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    function map(ctx, mw, mh) {
      if (!ctx || !mw || !mh) return;
      ctx.save();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, mw, mh);
      const sx = mw / room.cols;
      const sy = mh / room.rows;
      for (let y = 0; y < room.rows; y++) {
        for (let x = 0; x < room.cols; x++) {
          const mk = room.mapKind[y * room.cols + x];
          if (mk === 1) ctx.fillStyle = '#3b373e';
          else if (mk === 2) ctx.fillStyle = '#7c624d';
          else if (mk === 3) ctx.fillStyle = '#3a7cc4';
          else if (mk === 4) ctx.fillStyle = pal.accent;
          else if (mk === 5) ctx.fillStyle = '#ef6a58';
          else ctx.fillStyle = pal.floor;
          ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
        }
      }
      ctx.fillStyle = '#ffd166';
      for (const c of room.containers) {
        const cx = (c.x / room.w) * mw;
        const cy = (c.y / room.h) * mh;
        ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      }
      ctx.fillStyle = '#5ee6ff';
      for (const ret of room.returns) {
        const rx = (ret.x / room.w) * mw;
        const ry = (ret.y / room.h) * mh;
        ctx.fillRect(rx - 2.5, ry - 2.5, 5, 5);
      }
      ctx.restore();
    }

    function drawForeground(ctx, vx, vy, vw, vh, actors) {
      if (!ctx || !Array.isArray(actors) || actors.length === 0) return;
      ensureSheets();
      const camX = Number.isFinite(vx) ? Math.round(vx) : 0;
      const camY = Number.isFinite(vy) ? Math.round(vy) : 0;
      const viewW = Number.isFinite(vw) && vw > 0 ? vw : room.w;
      const viewH = Number.isFinite(vh) && vh > 0 ? vh : room.h;
      ctx.save();
      if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
        const ax = Math.round(a.x);
        const ay = Math.round(a.y);
        if (ax + 24 < camX || ax - 24 > camX + viewW || ay + 16 < camY || ay - 40 > camY + viewH) continue;
        const ty = Math.floor(ay / TILE) + 1;
        if (ty < 3 || ty >= room.rows - 1) continue;
        const propTopY = ty * TILE;
        if (ay < propTopY - 10 || ay >= propTopY + 2) continue;
        const tx0 = Math.max(1, Math.floor((ax - 14) / TILE));
        const tx1 = Math.min(room.cols - 2, Math.floor((ax + 14) / TILE));
        for (let tx = tx0; tx <= tx1; tx++) {
          if (room.mapKind[ty * room.cols + tx] !== 2) continue;
          const cx0 = Math.max(ax - 14, tx * TILE) - camX;
          const cx1 = Math.min(ax + 14, (tx + 1) * TILE) - camX;
          const cy0 = propTopY - camY;
          const cy1 = Math.min(propTopY + 10, ay + 6) - camY;
          if (cx1 <= cx0 || cy1 <= cy0) continue;
          for (let pi = 0; pi < room.props.length; pi++) {
            const p = room.props[pi];
            if (p.tx !== tx || p.ty !== ty) continue;
            const img = sheets[p.r.s];
            if (!img) continue;
            ctx.save();
            if (typeof ctx.beginPath === 'function' && typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
              ctx.beginPath();
              ctx.rect(cx0, cy0, cx1 - cx0, cy1 - cy0);
              ctx.clip();
            }
            ctx.drawImage(img, p.r.c * SRC, p.r.r * SRC, SRC, SRC, tx * TILE - camX, ty * TILE - camY, TILE, TILE);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    return {
      w: room.w,
      h: room.h,
      draw,
      drawForeground,
      canWalk,
      grass,
      zone,
      map,
      spawn: { x: room.spawn.x, y: room.spawn.y },
      returns: room.returns,
      containers: room.containers,
      balls: room.balls,
      guards: [],
      exits: [],
    };
  }
}

// ---------- Room Builders (100% pure single-tileset interiors + real walls/rugs/shadows) ----------

function buildHome(door, scopeKey) {
  const variant = hashId(door?.id) % 4;

  // Variant 0: Emerald generic building (warm oak wood, peach rug, full 2-row cabinets/bookshelf/dresser)
  if (variant === 0) {
    const e = T.egb;
    const b = new RoomBuilder(scopeKey, 'home', 14, 11, '民居室内');
    b.fillFloor('egb', e.FLOOR);
    b.buildGen3Room('egb', e.WALL_TOP, e.WALL_PLAIN, true);
    b.putWallDeco(3, 1, 'egb', e.WALL_WIN);
    b.putWallDeco(10, 1, 'egb', e.WALL_WIN);
    b.shadeNorthEdge(1, 12, 2, 'egb', e.FLOOR_SHAD);
    b.putTileGrid(5, 5, 'egb', [
      [e.PRUG_TL, e.PRUG_TC, e.PRUG_TR],
      [e.PRUG_BL, e.PRUG_BC, e.PRUG_BR],
    ]);

    // Kitchen & pantry west (complete matching wood floor backing)
    b.addProp(1, 2, [[['egb', e.FRIDGE]]], { container: { type: 'fridge', name: '旧冰箱', seconds: 1.6, noise: 0.2 } });
    b.addProp(2, 2, [[['egb', e.SINK_L], ['egb', e.SINK_R]]]);
    b.addProp(4, 2, [[['egb', e.CAB_L], ['egb', e.CAB_R]]], { container: { type: 'cabinet', name: '碗碟柜', seconds: 1.8, noise: 0.25 } });
    // Study & bedroom east
    b.addProp(9, 2, [[['egb', e.BOOK_L], ['egb', e.BOOK_R]]], { container: { type: 'file', name: '旧书架', seconds: 2.0, noise: 0.15 } });
    b.addProp(11, 2, [[['egb', e.TV]]]);
    b.addProp(12, 2, [[['egb', e.DRESSER]]], { container: { type: 'drawer', name: '衣橱抽屉', seconds: 1.6, noise: 0.15 } });
    // Sitting / desk / storage (all matching warm wood floor, zero green carpet / black edge cutouts)
    b.addProp(1, 5, [[['egb', e.DESK_L], ['egb', e.DESK_R]]], { container: { type: 'desk', name: '木质书桌', seconds: 1.8, noise: 0.2 } });
    b.addProp(11, 5, [[['egb', e.CHAIRS_L], ['egb', e.CHAIRS_R]]]);
    b.addProp(10, 8, [[['egb', e.CAB_L], ['egb', e.CAB_R]]], { container: { type: 'tool', name: '木质储物柜', seconds: 1.9, noise: 0.25 } });
    b.addProp(1, 8, [[['egb', e.POT_BUSH]]]);
    b.addProp(11, 7, [[['egb', e.DESK_L], ['egb', e.DESK_R]]], { container: { type: 'computer', name: '记事台', seconds: 2.0, noise: 0.2 } });
    b.addProp(2, 9, [[['egb', e.DRESSER]]], { container: { type: 'trash', name: '杂物矮柜', seconds: 1.4, noise: 0.15 } });

    b.addBall(3, 7, '角落精灵球');
    b.addLight(6, 5, 165, 'rgba(255,220,145,0.28)');
    b.addReturn(6, 9, door.id, '返回室外', 'egb', e.DOOR_MAT_L, true);
    return b.build();
  }

  // Variant 1: Emerald Brendan/May house (honey wood, pink rug, complete kitchen/PC/boxes/drawer)
  if (variant === 1) {
    const h = T.ebh;
    const b = new RoomBuilder(scopeKey, 'home', 14, 11, '民居客厅');
    b.fillFloor('ebh', h.FLOOR);
    b.buildGen3Room('ebh', h.WALL_TOP, h.WALL, true);
    b.putWallDeco(3, 1, 'ebh', h.WALL_WIN);
    b.putWallDeco(7, 1, 'ebh', h.WALL_CLOCK);
    b.putWallDeco(11, 1, 'ebh', h.WALL_WIN);
    b.putTileGrid(8, 6, 'ebh', [
      [h.PRUG_TL, h.PRUG_TC, h.PRUG_TR],
      [h.PRUG_BL, h.PRUG_BC, h.PRUG_BR],
    ]);

    b.addProp(1, 2, [[['ebh', h.FRIDGE]]], { container: { type: 'fridge', name: '保鲜冰箱', seconds: 1.6, noise: 0.2 } });
    b.addProp(2, 2, [[['ebh', h.SINK], ['ebh', h.STOVE]]]);
    b.addProp(4, 1, [[['ebh', h.CAB_T]], [['ebh', h.CAB_B]]], {
      solidRows: [1],
      container: { type: 'cabinet', name: '玻璃碗柜', seconds: 1.8, noise: 0.25 },
    });
    b.addProp(9, 1, [[['ebh', h.PC_L], ['ebh', h.PC_R]]], {
      solidRows: [0],
      interactRow: 0,
      container: { type: 'computer', name: '家用电脑', seconds: 2.2, noise: 0.2 },
    });
    b.addProp(12, 2, [[['ebh', h.DRAWER_WOOD]]], { container: { type: 'drawer', name: '五斗抽屉', seconds: 1.6, noise: 0.2 } });
    b.addProp(8, 6, [[['ebh', h.TBL_YL], ['ebh', h.TBL_YC], ['ebh', h.TBL_YR]]], {
      container: { type: 'desk', name: '家庭餐桌', seconds: 1.7, noise: 0.2 },
    });
    b.addProp(1, 8, [[['ebh', h.BOX_A], ['ebh', h.BOX_B]]], { container: { type: 'tool', name: '木质储物箱', seconds: 2.0, noise: 0.3 } });
    b.addProp(11, 8, [[['ebh', h.BOX_S1], ['ebh', h.BOX_S2]]], { container: { type: 'file', name: '旧书纸箱', seconds: 1.8, noise: 0.2 } });
    b.addProp(12, 4, [[['ebh', h.DRAWER_SAFE]]], { container: { type: 'med', name: '家用医药柜', seconds: 1.9, noise: 0.2 } });
    b.addProp(3, 9, [[['ebh', h.BOX_C]]], { container: { type: 'trash', name: '纸屑箱', seconds: 1.2, noise: 0.1 } });

    b.addBall(11, 4, '窗边精灵球');
    b.addLight(7, 5, 165, 'rgba(255,214,140,0.28)');
    b.addReturn(6, 9, door.id, '返回室外', 'ebh', h.MAT, true);
    return b.build();
  }

  // Variant 2: FRLG restaurant/hotel parlor suite (cream-dot floor, complete sofa, table w/ meal, sink/cabinet)
  if (variant === 2) {
    const o = T.hotel;
    const b = new RoomBuilder(scopeKey, 'home', 14, 11, '旅舍套房');
    b.fillFloor('hotel', o.FLOOR);
    b.buildGen3Room('hotel', o.WALL_TOP, o.WALL_BOT, true);
    b.putWallDeco(3, 1, 'hotel', o.WALL_WIN);
    b.putWallDeco(4, 1, 'hotel', o.WALL_WIN_R);
    b.putWallDeco(9, 1, 'hotel', o.WALL_WIN);
    b.putWallDeco(10, 1, 'hotel', o.WALL_WIN_R);
    b.shadeNorthEdge(1, 12, 2, 'hotel', o.FLOOR_SHAD);

    b.addProp(1, 2, [[['hotel', o.SOFA_T]], [['hotel', o.SOFA_B]]]);
    b.addProp(3, 3, [[['hotel', o.TBL_L], ['hotel', o.TBL_C], ['hotel', o.TBL_R]]], {
      container: { type: 'desk', name: '茶几餐桌', seconds: 1.8, noise: 0.2 },
    });
    b.addProp(7, 1, [[['hotel', o.CAB_T]], [['hotel', o.CAB_B]]], {
      solidRows: [1],
      container: { type: 'cabinet', name: '餐具玻璃柜', seconds: 1.9, noise: 0.25 },
    });
    b.addProp(9, 2, [[['hotel', o.SINK_L], ['hotel', o.SINK_R]]]);
    b.addProp(11, 2, [[['hotel', o.FRIDGE]]], { container: { type: 'fridge', name: '冷饮冰箱', seconds: 1.7, noise: 0.2 } });
    b.addProp(12, 2, [[['hotel', o.PLANT]]]);
    b.addProp(1, 6, [[['hotel', o.COUNTER_L], ['hotel', o.COUNTER_C], ['hotel', o.COUNTER_R]]], {
      container: { type: 'drawer', name: '吧台储物柜', seconds: 1.8, noise: 0.2 },
    });
    b.putWallDeco(7, 1, 'hotel', o.BOX);
    b.addProp(10, 6, [[['hotel', o.CHAIR_A]]]);
    b.addProp(12, 6, [[['hotel', o.CHAIR_B]]]);
    b.addProp(10, 8, [[['hotel', o.COUNTER_L], ['hotel', o.COUNTER_R]]], { container: { type: 'tool', name: '客房行李柜', seconds: 2.0, noise: 0.3 } });
    b.addProp(1, 9, [[['hotel', o.STOVE_L], ['hotel', o.STOVE_R]]], { container: { type: 'med', name: '厨房备品柜', seconds: 1.8, noise: 0.2 } });
    b.addProp(9, 9, [[['hotel', o.COUNTER_L], ['hotel', o.COUNTER_R]]], { container: { type: 'safe', name: '套房寄存柜', seconds: 3.0, noise: 0.45, locked: true } });

    b.addBall(11, 5, '窗边精灵球');
    b.addLight(6, 5, 165, 'rgba(255,222,165,0.28)');
    b.addReturn(6, 9, door.id, '返回室外', 'hotel', o.MAT, true);
    return b.build();
  }

  // Variant 3: Pure FRLG primary_building wood interior (complete 3x2 green rug table sets, matching wall cabinets)
  const p = T.primary;
  const b = new RoomBuilder(scopeKey, 'home', 15, 11, '民居大屋');
  b.fillFloor('primary', p.WOOD);
  b.buildGen3Room('primary', p.WALL_TOP, p.WALL_TOP, true);
  b.putWallDeco(3, 1, 'primary', p.WALL_WIN);
  b.putWallDeco(7, 1, 'primary', p.WALL_MAP_L);
  b.putWallDeco(8, 1, 'primary', p.WALL_MAP_R);
  b.putWallDeco(12, 1, 'primary', p.WALL_WIN);

  // Kitchen + cabinets seamlessly anchored against north wall (row 1 cap + row 2 body!)
  b.addProp(1, 2, [[['primary', p.SINK_L], ['primary', p.SINK_R]]]);
  b.addProp(3, 2, [[['primary', p.SHELF_GL], ['primary', p.SHELF_GR]]], { container: { type: 'cabinet', name: '碗碟厨柜', seconds: 1.8, noise: 0.25 } });
  b.addProp(5, 2, [[['primary', p.DRAWER]]], { container: { type: 'drawer', name: '床头抽屉', seconds: 1.5, noise: 0.15 } });
  b.addProp(9, 1, [[['primary', p.CAB_TOP_L], ['primary', p.CAB_TOP_R]], [['primary', p.CAB_BOT_L], ['primary', p.CAB_BOT_R]]], {
    solidRows: [1],
    container: { type: 'cabinet', name: '木制立柜', seconds: 1.9, noise: 0.25 },
  });
  b.addProp(11, 1, [[['primary', p.CAB_TOP_L], ['primary', p.CAB_TOP_R]], [['primary', p.CAB_BOT_L], ['primary', p.CAB_BOT_R]]], {
    solidRows: [1],
    container: { type: 'fridge', name: '双门冷藏柜', seconds: 1.8, noise: 0.2 },
  });
  b.addProp(13, 1, [[['primary', p.WOOD_CAB_TOP]], [['primary', p.WOOD_CAB_BOT]]], {
    solidRows: [1],
    container: { type: 'med', name: '家庭药柜', seconds: 1.8, noise: 0.2 },
  });

  // Complete FRLG 3x2 green rug + table sets baked directly on matching wood floor
  b.addProp(2, 5, [
    [['primary', p.RUG_TBL_TL], ['primary', p.RUG_TBL_TC], ['primary', p.RUG_TBL_TR]],
    [['primary', p.RUG_TBL_BL], ['primary', p.RUG_TBL_BC], ['primary', p.RUG_TBL_BR]],
  ], { container: { type: 'desk', name: '客厅圆桌', seconds: 1.8, noise: 0.2 } });
  b.addProp(10, 5, [
    [['primary', p.RUG_DIN_TL], ['primary', p.RUG_DIN_TC], ['primary', p.RUG_DIN_TR]],
    [['primary', p.RUG_DIN_BL], ['primary', p.RUG_DIN_BC], ['primary', p.RUG_DIN_BR]],
  ], { container: { type: 'file', name: '阅读餐桌', seconds: 1.8, noise: 0.15 } });

  b.addProp(1, 8, [[['primary', p.BOX_L], ['primary', p.BOX_R]]], { container: { type: 'tool', name: '杂物木箱', seconds: 2.0, noise: 0.3 } });
  b.addProp(13, 7, [[['primary', p.PLANT_T]], [['primary', p.PLANT_B]]]);
  b.addProp(11, 9, [[['primary', p.BOX_R]]], { container: { type: 'trash', name: '收纳纸箱', seconds: 1.4, noise: 0.15 } });

  b.addBall(8, 5, '大厅精灵球');
  b.addLight(7, 5, 170, 'rgba(255,220,145,0.28)');
  b.addReturn(7, 9, door.id, '返回室外', 'primary', p.MAT_WOOD, true);
  return b.build();
}

// Ranger cabin (翠叶护林屋 / 清溪护林站): 100% pure Emerald honey-wood cabin (zero cross-floor stickers!)
function buildRanger(door, scopeKey) {
  const h = T.ebh;
  const b = new RoomBuilder(scopeKey, 'ranger', 15, 11, '护林员小屋');
  b.addZone(1, 2, 7, 9, '巡护指挥区');
  b.addZone(8, 2, 13, 9, '补给休憩区');
  b.fillFloor('ebh', h.FLOOR);
  b.buildGen3Room('ebh', h.WALL_TOP, h.WALL, true);
  b.putWallDeco(3, 1, 'ebh', h.WALL_WIN);
  b.putWallDeco(7, 1, 'ebh', h.WALL_CLOCK);
  b.putWallDeco(12, 1, 'ebh', h.WALL_WIN);

  // Authentic Emerald 3x2 woven rugs baked directly onto matching honey-wood planks
  b.putTileGrid(2, 5, 'ebh', [
    [h.BRUG_TL, h.BRUG_TC, h.BRUG_TR],
    [h.BRUG_BL, h.BRUG_BC, h.BRUG_BR],
  ]);
  b.putTileGrid(9, 5, 'ebh', [
    [h.PRUG_TL, h.PRUG_TC, h.PRUG_TR],
    [h.PRUG_BL, h.PRUG_BC, h.PRUG_BR],
  ]);

  // West command desk, twin-monitor radio console, fridge, cabinet
  b.addProp(1, 2, [[['ebh', h.FRIDGE]]], { container: { type: 'fridge', name: '行军冷藏柜', seconds: 1.7, noise: 0.2 } });
  b.addProp(2, 2, [[['ebh', h.SINK], ['ebh', h.STOVE]]]);
  b.addProp(4, 1, [[['ebh', h.CAB_T]], [['ebh', h.CAB_B]]], {
    solidRows: [1],
    container: { type: 'cabinet', name: '装备储物柜', seconds: 2.0, noise: 0.25 },
  });
  b.addProp(5, 2, [[['ebh', h.MED_CAB]]], { container: { type: 'med', name: '野外急救柜', seconds: 1.9, noise: 0.2 } });
  // Blue rug table set sits natively right inside the blue rug (matching baked blue rug backing!)
  b.addProp(2, 5, [[['ebh', h.TBL_PL], ['ebh', h.TBL_PC], ['ebh', h.TBL_PR]]], {
    container: { type: 'desk', name: '地形调度桌', seconds: 1.9, noise: 0.2 },
  });
  b.addProp(1, 8, [[['ebh', h.DRAWER_WOOD]]], { container: { type: 'drawer', name: '值班抽屉', seconds: 1.6, noise: 0.2 } });
  b.addProp(3, 9, [[['ebh', h.BOX_C]]], { container: { type: 'trash', name: '杂物废箱', seconds: 1.2, noise: 0.1 } });

  // East radio console, safe, moving supply crates, archive boxes, bunk bed
  b.addProp(8, 1, [[['ebh', h.PC_L], ['ebh', h.PC_R]]], {
    solidRows: [0],
    interactRow: 0,
    container: { type: 'computer', name: '巡护电台终端', seconds: 2.2, noise: 0.2 },
  });
  b.addProp(10, 2, [[['ebh', h.DRAWER_SAFE]]], { container: { type: 'safe', name: '护林保险箱', seconds: 3.0, noise: 0.45, locked: true } });
  b.addProp(11, 2, [[['ebh', h.SHELF_TOY_L], ['ebh', h.SHELF_TOY_R]]], { container: { type: 'file', name: '林区巡查档案', seconds: 2.0, noise: 0.15 } });
  b.addProp(13, 2, [[['ebh', h.BED_HEAD]], [['ebh', h.BED_FOOT]]]);
  b.addProp(9, 5, [[['ebh', h.BOX_A], ['ebh', h.BOX_B], ['ebh', h.BOX_C]]], {
    container: { type: 'tool', name: '物资补给箱', seconds: 2.1, noise: 0.3 },
  });
  b.addProp(12, 8, [[['ebh', h.BOX_M1], ['ebh', h.BOX_M2]]], { container: { type: 'tool', name: '备勤工具箱', seconds: 2.0, noise: 0.25 } });

  b.addBall(3, 7, '巡护桌旁精灵球');
  b.addBall(12, 4, '货箱旁精灵球');
  b.addLight(4, 5, 165, 'rgba(255,222,150,0.3)');
  b.addLight(10, 5, 165, 'rgba(255,214,140,0.25)');
  b.addReturn(7, 9, door.id, '返回室外', 'ebh', h.MAT, true);
  return b.build();
}

function buildShop(door, scopeKey) {
  const m = T.mart;
  const b = new RoomBuilder(scopeKey, 'shop', 16, 12, '便利商店');
  b.addZone(1, 2, 5, 9, '收银台');
  b.addZone(6, 2, 14, 9, '货架区');
  b.fillFloor('mart', m.FLOOR);
  b.buildGen3Room('mart', m.WALL2, m.WALL, true);
  b.putWallDeco(3, 1, 'mart', m.POSTER);
  b.putWallDeco(10, 1, 'mart', m.POSTER);
  // Real pre-shaded floor strip along west wall
  b.shadeWestEdge(1, 2, 10, 'mart', m.FLOOR_SHAD);

  // Back wall stock shelves, chiller & twin display racks (all 2-row complete)
  b.addProp(5, 2, [[['mart', m.SHELF_L], ['mart', m.SHELF_R]]], { container: { type: 'cabinet', name: '日用品货架', seconds: 1.8, noise: 0.2 } });
  b.addProp(8, 2, [[['mart', m.SHELF_L], ['mart', m.SHELF_R]]], { container: { type: 'med', name: '药剂货架', seconds: 1.9, noise: 0.2 } });
  b.addProp(11, 1, [[['mart', m.FRIDGE_T]], [['mart', m.FRIDGE_B]]], {
    solidRows: [1],
    container: { type: 'fridge', name: '饮料冷柜', seconds: 1.7, noise: 0.25 },
  });
  b.addProp(13, 1, [[['mart', m.VEND_LT], ['mart', m.VEND_RT]], [['mart', m.VEND_LB], ['mart', m.VEND_RB]]], {
    solidRows: [1],
    container: { type: 'fridge', name: '零食冰柜', seconds: 1.8, noise: 0.25 },
  });

  // Checkout counter west (complete full mart counter)
  b.addProp(1, 5, [[['mart', m.CTR_L], ['mart', m.CTR_C], ['mart', m.CTR_R], ['mart', m.CTR_E]]], {
    container: { type: 'desk', name: '收银柜台', seconds: 2.0, noise: 0.3 },
  });
  b.addProp(1, 2, [[['mart', m.BOX]]], { container: { type: 'safe', name: '店长钱箱', seconds: 3.0, noise: 0.5, locked: true } });
  b.addProp(3, 2, [[['mart', m.CTR_E]]], { container: { type: 'computer', name: '收银终端', seconds: 2.1, noise: 0.25 } });

  // Central double-sided aisles with 2-tile wide walkways
  b.addProp(7, 5, [[['mart', m.AISLE_L], ['mart', m.AISLE_R]]], { container: { type: 'cabinet', name: '零食展柜', seconds: 1.7, noise: 0.2 } });
  b.addProp(11, 5, [[['mart', m.AISLE_L], ['mart', m.AISLE_R]]], { container: { type: 'cabinet', name: '球类展柜', seconds: 1.8, noise: 0.2 } });
  b.addProp(7, 8, [[['mart', m.BOX]]], { container: { type: 'tool', name: '待拆纸箱', seconds: 1.9, noise: 0.3 } });
  b.addProp(12, 8, [[['mart', m.BOX]]], { container: { type: 'tool', name: '补货纸箱', seconds: 1.9, noise: 0.3 } });
  b.addProp(14, 7, [[['mart', m.PLANT_T]]]);
  b.addProp(1, 9, [[['mart', m.PLANT_T]]]);
  b.addProp(2, 9, [[['mart', m.BOX]]], { container: { type: 'file', name: '进货纸箱', seconds: 1.5, noise: 0.15 } });
  b.addProp(14, 9, [[['mart', m.BOX]]], { container: { type: 'trash', name: '包装回收箱', seconds: 1.2, noise: 0.1 } });

  b.addBall(10, 4, '货架间精灵球');
  b.addBall(2, 4, '柜台后精灵球');
  b.addLight(8, 5, 190, 'rgba(205,235,255,0.22)');
  b.addReturn(5, 10, door.id, '返回室外', 'mart', m.MAT, true);
  return b.build();
}

function buildClinic(door, scopeKey) {
  const c = T.center;
  const b = new RoomBuilder(scopeKey, 'clinic', 18, 12, '宝可梦诊所');
  b.addZone(1, 2, 5, 10, '问诊档案区');
  b.addZone(6, 2, 11, 10, '诊疗大厅');
  b.addZone(12, 2, 16, 10, '休养病房');
  b.fillFloor('center', c.FLOOR);
  b.buildGen3Room('center', c.WALL_TOP, c.WALL_PLAIN, true);
  b.putWallDeco(3, 1, 'center', c.WALL_WIN_L);
  b.putWallDeco(4, 1, 'center', c.WALL_WIN_R);
  b.putWallDeco(8, 1, 'center', c.MAP);
  b.putWallDeco(13, 1, 'center', c.WALL_WIN_L);
  b.putWallDeco(14, 1, 'center', c.WALL_WIN_R);
  // Real pre-shaded floor edge along west wall
  b.shadeWestEdge(1, 2, 10, 'center', c.FLOOR_SHAD);

  // Full 2x5 authentic Pokemon Center healing counter
  b.addProp(6, 2, [
    [['center', c.HEAL_TL], ['center', c.HEAL_T2], ['center', c.HEAL_T3], ['center', c.HEAL_T4], ['center', c.HEAL_TR]],
    [['center', c.HEAL_BL], ['center', c.HEAL_B2], ['center', c.HEAL_B3], ['center', c.HEAL_B4], ['center', c.HEAL_BR]],
  ], { container: { type: 'med', name: '诊疗台药柜', seconds: 2.0, noise: 0.2 } });

  // West records & pharmacy (100% pure center tiles!)
  b.addProp(1, 2, [[['center', c.SERVER_A], ['center', c.SERVER_B]]], { container: { type: 'computer', name: '病历电脑', seconds: 2.3, noise: 0.2 } });
  b.addProp(4, 2, [[['center', c.SHELF]]], { container: { type: 'med', name: '药品陈列柜', seconds: 1.9, noise: 0.2 } });
  b.addProp(1, 5, [[['center', c.TRAY_B]]], { container: { type: 'desk', name: '登记药盒台', seconds: 1.8, noise: 0.2 } });
  b.addProp(1, 8, [[['center', c.SERVER_A]]], { container: { type: 'safe', name: '麻醉药保险柜', seconds: 3.1, noise: 0.45, locked: true } });
  b.addProp(2, 8, [[['center', c.TRAY_B]]], { container: { type: 'fridge', name: '疫苗冷藏箱', seconds: 1.9, noise: 0.25 } });
  b.addProp(4, 9, [[['center', c.BOOK]]], { container: { type: 'file', name: '住院档案架', seconds: 1.9, noise: 0.15 } });

  // Waiting sofa, trash, plants
  b.addProp(6, 8, [[['center', c.SOFA_L], ['center', c.SOFA_R]]]);
  b.addProp(5, 10, [[['center', c.PLANT_T]]]);
  b.addProp(12, 10, [[['center', c.TRASH]]], { container: { type: 'trash', name: '医疗废品桶', seconds: 1.3, noise: 0.15 } });

  // East patient ward (complete 2-row beds + bedside trays)
  b.addProp(13, 3, [[['center', c.BED_RT]], [['center', c.BED_RB]]]);
  b.addProp(15, 3, [[['center', c.BED_BT]], [['center', c.BED_BB]]]);
  b.addProp(14, 6, [[['center', c.TRAY_Y]]], { container: { type: 'med', name: '急救托盘', seconds: 1.5, noise: 0.15 } });
  b.addProp(15, 8, [[['center', c.TRAY_B]]], { container: { type: 'drawer', name: '病床抽屉柜', seconds: 1.6, noise: 0.2 } });
  b.addProp(16, 2, [[['center', c.PLANT_T]]]);
  b.addProp(16, 10, [[['center', c.PLANT_S]]]);

  b.addBall(13, 7, '病房角落精灵球');
  b.addBall(3, 4, '药柜前精灵球');
  b.addLight(8, 5, 180, 'rgba(255,228,195,0.28)');
  b.addLight(14, 5, 150, 'rgba(255,236,210,0.24)');
  b.addReturn(9, 10, door.id, '返回室外', 'center', c.MAT, true);
  return b.build();
}

function buildLab(door, scopeKey) {
  const l = T.lab;
  const b = new RoomBuilder(scopeKey, 'lab', 18, 13, '研究所');
  b.addZone(1, 2, 7, 11, '实验分析区');
  b.addZone(8, 2, 16, 11, '样本档案区');
  b.fillFloor('lab', l.FLOOR);
  b.buildGen3Room('lab', l.WALL_TOP, l.WALL_PLAIN, true);
  b.putWallDeco(3, 1, 'lab', l.WALL_WIN_L);
  b.putWallDeco(4, 1, 'lab', l.WALL_WIN_R);
  b.putWallDeco(8, 1, 'lab', l.BLUEPRINT);
  b.putWallDeco(12, 1, 'lab', l.WALL_WIN_L);
  b.putWallDeco(13, 1, 'lab', l.WALL_WIN_R);

  // Authentic FRLG lab blue carpet (top border row + bottom border row)
  b.putTileGrid(7, 6, 'lab', [
    [l.RUG_TL, l.RUG_TC, l.RUG_TR],
    [l.RUG_L, l.RUG_C, l.RUG_R],
  ]);

  // Complete 2-row lab machines & stasis pod
  b.addProp(1, 2, [[['lab', l.MACH_AT]], [['lab', l.MACH_AB]]]);
  b.addProp(3, 2, [[['lab', l.POD_T]], [['lab', l.POD_B]]]);
  b.addProp(5, 2, [[['lab', l.MACH_AT], ['lab', l.MACH_BT]], [['lab', l.MACH_AB], ['lab', l.MACH_BB]]], {
    container: { type: 'computer', name: '分析仪主机', seconds: 2.6, noise: 0.3 },
  });
  b.addProp(1, 6, [[['lab', l.PC_MON], ['lab', l.PC_TOW]]], { container: { type: 'computer', name: '实验数据终端', seconds: 2.4, noise: 0.2 } });
  b.addProp(1, 9, [[['lab', l.SHELF_W]]], { container: { type: 'med', name: '试剂冷柜', seconds: 2.0, noise: 0.25 } });
  b.addProp(3, 9, [[['lab', l.CRATE]]], { container: { type: 'tool', name: '样本运输箱', seconds: 2.1, noise: 0.3 } });

  // East worktables, bookshelves, binder desk, vault
  b.addProp(11, 2, [[['lab', l.BOOK_W], ['lab', l.SHELF_W]]], { container: { type: 'cabinet', name: '玻璃标本柜', seconds: 2.1, noise: 0.25 } });
  b.addProp(14, 2, [[['lab', l.MACH_BT]], [['lab', l.MACH_BB]]], { container: { type: 'safe', name: '机密样本库', seconds: 3.3, noise: 0.5, locked: true } });
  b.addProp(12, 5, [[['lab', l.DESK_L], ['lab', l.DESK_C], ['lab', l.DESK_R]]], { container: { type: 'desk', name: '研究实验台', seconds: 2.0, noise: 0.2 } });
  b.addProp(12, 8, [[['lab', l.DESK_L], ['lab', l.DESK_C], ['lab', l.DESK_R]]], { container: { type: 'file', name: '文献资料台', seconds: 2.2, noise: 0.15 } });
  b.addProp(16, 4, [[['lab', l.SHELF_W]]], { container: { type: 'fridge', name: '低温样本箱', seconds: 2.0, noise: 0.25 } });
  b.addProp(15, 10, [[['lab', l.TRASH]]], { container: { type: 'trash', name: '回收箱', seconds: 1.2, noise: 0.15 } });
  b.addProp(16, 10, [[['lab', l.PLANT_T]]]);
  b.addProp(1, 11, [[['lab', l.PLANT_T]]]);
  b.addProp(5, 6, [[['lab', l.STOOL]]]);
  b.addProp(11, 6, [[['lab', l.STOOL]]]);

  b.addBall(2, 5, '培养舱旁精灵球');
  b.addBall(15, 4, '样本架旁精灵球');
  b.addLight(3, 3, 130, 'rgba(130,210,255,0.28)');
  b.addLight(9, 7, 175, 'rgba(200,235,255,0.24)');
  b.addReturn(9, 11, door.id, '返回室外', 'lab', l.MAT, true);
  return b.build();
}

// Farmstead barn: 100% pure Emerald warm-wood generic building (rugs, jars, cabinets, kitchen, dresser)
function buildFarm(door, scopeKey) {
  const e = T.egb;
  const b = new RoomBuilder(scopeKey, 'farm', 16, 12, '农舍谷仓');
  b.addZone(1, 2, 7, 10, '农舍起居间');
  b.addZone(8, 2, 14, 10, '谷仓工具区');
  b.fillFloor('egb', e.FLOOR);
  b.buildGen3Room('egb', e.WALL_TOP, e.WALL_PLAIN, true);
  b.putWallDeco(3, 1, 'egb', e.WALL_WIN);
  b.putWallDeco(12, 1, 'egb', e.WALL_WIN);
  b.shadeNorthEdge(1, 14, 2, 'egb', e.FLOOR_SHAD);
  b.putTileGrid(2, 6, 'egb', [
    [e.PRUG_TL, e.PRUG_TC, e.PRUG_TR],
    [e.PRUG_BL, e.PRUG_BC, e.PRUG_BR],
  ]);
  b.putTileGrid(10, 6, 'egb', [
    [e.BRUG_TL, e.BRUG_TR],
    [e.BRUG_BL, e.BRUG_BR],
  ]);

  b.addProp(1, 2, [[['egb', e.FRIDGE]]], { container: { type: 'fridge', name: '农家保鲜柜', seconds: 1.7, noise: 0.2 } });
  b.addProp(2, 2, [[['egb', e.SINK_L], ['egb', e.SINK_R]]]);
  b.addProp(4, 2, [[['egb', e.CAB_L], ['egb', e.CAB_R]]], { container: { type: 'cabinet', name: '粮仓碗柜', seconds: 1.9, noise: 0.25 } });
  b.addProp(2, 5, [[['egb', e.DESK_L], ['egb', e.DESK_R]]], { container: { type: 'desk', name: '农场木桌', seconds: 1.7, noise: 0.2 } });
  b.addProp(1, 8, [[['egb', e.DRESSER]]], { container: { type: 'drawer', name: '种子抽屉', seconds: 1.6, noise: 0.2 } });
  b.addProp(1, 10, [[['egb', e.STOOL]]], { container: { type: 'trash', name: '果皮桶', seconds: 1.2, noise: 0.1 } });

  b.addProp(9, 2, [[['egb', e.BOOK_L], ['egb', e.BOOK_R]]], { container: { type: 'file', name: '农事账本架', seconds: 1.9, noise: 0.15 } });
  b.addProp(11, 2, [[['egb', e.CAB_L], ['egb', e.CAB_R]]], { container: { type: 'tool', name: '农具木柜', seconds: 2.1, noise: 0.3 } });
  b.addProp(14, 2, [[['egb', e.POT_TREE]]]);
  b.addProp(9, 5, [[['egb', e.DESK_L], ['egb', e.DESK_R]]], { container: { type: 'med', name: '兽医护理台', seconds: 1.9, noise: 0.2 } });
  b.addProp(12, 5, [[['egb', e.CHAIRS_L], ['egb', e.CHAIRS_R]]]);
  b.addProp(14, 5, [[['egb', e.POT_BUSH]]]);
  b.addProp(11, 9, [[['egb', e.DESK_L], ['egb', e.DESK_R]]], { container: { type: 'tool', name: '分拣工作台', seconds: 1.9, noise: 0.25 } });
  b.addProp(14, 9, [[['egb', e.DRESSER]]], { container: { type: 'safe', name: '账房暗柜', seconds: 3.0, noise: 0.45, locked: true } });

  b.addBall(13, 8, '毯边精灵球');
  b.addBall(6, 4, '餐桌旁精灵球');
  b.addLight(4, 5, 165, 'rgba(255,218,140,0.3)');
  b.addLight(12, 5, 155, 'rgba(255,212,135,0.25)');
  b.addReturn(7, 10, door.id, '返回室外', 'egb', e.DOOR_MAT_L, true);
  return b.build();
}

// Miner shack: two zones cleanly divided by a real solid wall + wide 3-tile doorway arch (rows 6..8).
function buildMine(door, scopeKey) {
  const sp = T.silph;
  const tn = T.tunnel;
  const b = new RoomBuilder(scopeKey, 'mine', 18, 13, '矿工工棚');
  b.addZone(1, 2, 8, 11, '矿工办公区');
  b.addZone(10, 2, 16, 11, '矿石分拣区');

  // West office: pure silph_co slate-teal
  b.fillFloor('silph', sp.FLOOR);
  // East excavation bay: pure rock_tunnel stone
  b.fillFloorRect(10, 2, 16, 11, 'tunnel', tn.FLOOR);
  b.buildGen3Room('silph', sp.WALL, sp.WALL, true);
  // Replace east north wall row with stone cave cliff face
  for (let x = 10; x <= 16; x++) {
    b.putWallDeco(x, 0, 'tunnel', tn.WALL_TOP);
    b.putWallDeco(x, 1, 'tunnel', tn.WALL_FACE);
  }
  b.putWallDeco(3, 1, 'silph', sp.WALL_BLUE);
  b.putWallDeco(7, 1, 'silph', sp.WALL_BLUE);
  b.shadeWestEdge(1, 2, 11, 'silph', sp.FLOOR_SHAD);

  // Real solid vertical divider wall separating office and rock bay (doorway arch rows 6..8)
  b.paintBox(9, 2, 9, 5, 'silph', sp.WALL, true, 1);
  b.paintBox(9, 9, 9, 11, 'silph', sp.WALL, true, 1);

  // Pure silph office props west
  b.addProp(1, 2, [[['silph', sp.LOCK_L], ['silph', sp.LOCK_R]]], { container: { type: 'drawer', name: '矿工更衣柜', seconds: 1.8, noise: 0.25 } });
  b.addProp(4, 2, [[['silph', sp.SAFE]]], { container: { type: 'safe', name: '工头保险柜', seconds: 3.2, noise: 0.5, locked: true } });
  b.addProp(6, 2, [[['silph', sp.SRV_A], ['silph', sp.SRV_B]]], { container: { type: 'computer', name: '勘探终端', seconds: 2.4, noise: 0.3 } });
  b.addProp(1, 6, [[['silph', sp.FILE_L], ['silph', sp.FILE_R]]], { container: { type: 'file', name: '矿脉档案柜', seconds: 2.1, noise: 0.2 } });
  b.addProp(1, 9, [[['silph', sp.BOX_Y]]], { container: { type: 'med', name: '矿井急救箱', seconds: 1.9, noise: 0.2 } });
  b.addProp(3, 10, [[['silph', sp.BIN_B]]], { container: { type: 'trash', name: '回收桶', seconds: 1.2, noise: 0.15 } });
  b.addProp(5, 9, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '检修工具箱', seconds: 2.0, noise: 0.3 } });
  b.addProp(8, 2, [[['silph', sp.PLANT]]]);

  // Pure rock_tunnel ore bay east
  b.addProp(11, 2, [[['tunnel', tn.RUBBLE]]], { container: { type: 'tool', name: '原矿石堆', seconds: 2.3, noise: 0.45 } });
  b.addProp(13, 2, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '爆破工具箱', seconds: 2.2, noise: 0.35 } });
  b.addProp(15, 2, [[['tunnel', tn.BOULDER]]]);
  b.addProp(12, 6, [[['silph', sp.BOX_Y], ['silph', sp.BIN_Y]]], { container: { type: 'cabinet', name: '矿材货箱', seconds: 2.1, noise: 0.35 } });
  b.addProp(15, 7, [[['tunnel', tn.BOULDER]]]);
  b.addProp(13, 9, [[['tunnel', tn.RUBBLE]]], { container: { type: 'tool', name: '废渣矿堆', seconds: 2.0, noise: 0.35 } });
  b.addProp(16, 10, [[['silph', sp.BIN_B]]], { container: { type: 'trash', name: '废料桶', seconds: 1.2, noise: 0.15 } });

  b.addBall(12, 3, '矿石堆旁精灵球');
  b.addBall(14, 10, '分拣角精灵球');
  b.addLight(4, 6, 160, 'rgba(255,215,145,0.28)');
  b.addLight(13, 5, 160, 'rgba(180,220,255,0.24)');
  b.addReturn(7, 11, door.id, '返回室外', 'silph', sp.MAT, true);
  return b.build();
}

function buildPolice(door, scopeKey) {
  const co = T.condo;
  const b = new RoomBuilder(scopeKey, 'police', 18, 13, '警局大厅');
  b.addZone(1, 2, 6, 6, '警局证物室');
  b.addZone(7, 2, 16, 6, '指挥档案区');
  b.addZone(1, 7, 16, 11, '接待大厅');
  b.fillFloor('condo', co.FLOOR);
  b.buildGen3Room('condo', co.WALL, co.WALL, true);
  b.putWallDeco(3, 1, 'condo', co.PANEL);
  b.putWallDeco(8, 1, 'condo', co.ART);
  b.putWallDeco(15, 1, 'condo', co.PANEL);
  // Real pre-shaded blue tile edge along west wall
  b.shadeWestEdge(1, 2, 11, 'condo', co.FLOOR_SHAD);

  // NW barred evidence cell (wide 2-tile doorway at cols 4..5)
  b.paintBox(1, 6, 3, 6, 'condo', co.BAR_L, true, 1);
  b.paintBox(6, 2, 6, 5, 'condo', co.BAR_R, true, 1);
  b.addProp(1, 2, [[['condo', co.DRAWER]]], { container: { type: 'safe', name: '证物保险柜', seconds: 3.3, noise: 0.5, locked: true } });
  b.addProp(2, 2, [[['condo', co.DRAWER]]], { container: { type: 'drawer', name: '钥匙抽屉', seconds: 1.8, noise: 0.2 } });
  b.addProp(1, 4, [[['condo', co.BOOK]]], { container: { type: 'tool', name: '封存证物架', seconds: 2.2, noise: 0.3 } });

  // North dispatch PC & archives (100% pure condo tiles!)
  b.addProp(8, 2, [[['condo', co.DRAWER], ['condo', co.BOOK]]], { container: { type: 'computer', name: '警务档案终端', seconds: 2.4, noise: 0.25 } });
  b.addProp(11, 2, [[['condo', co.BOOK]]], { container: { type: 'file', name: '案件卷宗柜', seconds: 2.2, noise: 0.2 } });
  b.addProp(14, 2, [[['condo', co.BOOK]]], { container: { type: 'cabinet', name: '档案书柜', seconds: 2.0, noise: 0.2 } });
  b.addProp(16, 2, [[['condo', co.PLANT_T]]]);

  // Complete octagonal command table
  b.addProp(12, 5, [
    [['condo', co.TBL_TL], ['condo', co.TBL_TC], ['condo', co.TBL_TR]],
    [['condo', co.TBL_BL], ['condo', co.TBL_BC], ['condo', co.TBL_BR]],
  ], { container: { type: 'desk', name: '案件研判桌', seconds: 2.0, noise: 0.2 } });

  // Complete 2-row reception counter + blue sofa + stools
  b.addProp(3, 8, [
    [['condo', co.CTR_TL], ['condo', co.CTR_TC], ['condo', co.CTR_TR]],
    [['condo', co.CTR_BL], ['condo', co.CTR_BC], ['condo', co.CTR_BR]],
  ], { container: { type: 'desk', name: '前台接待台', seconds: 1.8, noise: 0.2 } });
  b.addProp(1, 9, [[['condo', co.STOOL]]]);
  b.addProp(12, 9, [[['condo', co.SOFA_L], ['condo', co.SOFA_C], ['condo', co.SOFA_R]]]);
  b.addProp(15, 9, [[['condo', co.DRAWER]]], { container: { type: 'med', name: '应急药箱', seconds: 1.8, noise: 0.2 } });
  b.addProp(16, 11, [[['condo', co.PLANT_S]]]);

  b.addBall(4, 3, '证物室精灵球');
  b.addBall(15, 7, '会议角精灵球');
  b.addLight(9, 6, 190, 'rgba(185,220,255,0.26)');
  b.addLight(3, 3, 120, 'rgba(255,210,130,0.24)');
  b.addReturn(8, 11, door.id, '返回室外', 'condo', co.MAT, true);
  return b.build();
}

function buildSchool(door, scopeKey) {
  const s = T.school;
  const b = new RoomBuilder(scopeKey, 'school', 16, 12, '训练家学校');
  b.fillFloor('school', s.FLOOR);
  b.buildGen3Room('school', s.WALL, s.WALL, true);
  b.putWallDeco(2, 1, 'school', s.WALL_WIN);
  b.putWallDeco(3, 1, 'school', s.WALL_WIN2);
  b.putWallDeco(13, 1, 'school', s.WALL_WIN);
  b.putWallDeco(14, 1, 'school', s.WALL_WIN2);
  b.putWallDeco(6, 0, 'school', s.BOARD_TL);
  b.putWallDeco(7, 0, 'school', s.BOARD_TR);
  b.putWallDeco(6, 1, 'school', s.BOARD_BL);
  b.putWallDeco(7, 1, 'school', s.BOARD_BR);
  b.putWallDeco(10, 1, 'school', s.MAP);
  // Real pre-shaded wood plank column + transition along west wall
  b.shadeWestEdge(1, 2, 10, 'school', s.FLOOR_SHAD, s.FLOOR_TRANS);

  // 100% pure school tiles — zero white-bg PC/fridge stickers
  b.addProp(6, 3, [[['school', s.DESK_BL], ['school', s.DESK_BR]]], { container: { type: 'desk', name: '讲台书桌', seconds: 1.9, noise: 0.2 } });
  b.addProp(1, 2, [[['school', s.BOOK]]], { container: { type: 'cabinet', name: '教材书柜', seconds: 2.0, noise: 0.15 } });
  b.addProp(11, 2, [[['school', s.BOOK]]], { container: { type: 'file', name: '教案书柜', seconds: 1.8, noise: 0.15 } });
  b.addProp(14, 2, [[['school', s.PLANT_T]]]);

  b.addProp(2, 6, [[['school', s.DESK_PL], ['school', s.DESK_PR]]], { container: { type: 'drawer', name: '前排课桌抽屉', seconds: 1.5, noise: 0.15 } });
  b.addProp(2, 8, [[['school', s.DESK_BL], ['school', s.DESK_BR]]], { container: { type: 'file', name: '笔记课桌', seconds: 1.6, noise: 0.15 } });
  b.addProp(10, 6, [[['school', s.DESK_PL], ['school', s.DESK_PR]]], { container: { type: 'drawer', name: '右侧课桌抽屉', seconds: 1.5, noise: 0.15 } });
  b.addProp(10, 8, [[['school', s.DESK_BL], ['school', s.DESK_BR]]], { container: { type: 'desk', name: '后排课桌', seconds: 1.6, noise: 0.15 } });
  b.addProp(1, 6, [[['school', s.CHAIR]]]);
  b.addProp(12, 6, [[['school', s.CHAIR]]]);
  b.addProp(14, 9, [[['school', s.TRASH]]], { container: { type: 'trash', name: '教室废纸桶', seconds: 1.2, noise: 0.1 } });
  b.addProp(1, 10, [[['school', s.PLANT_S]]]);
  b.addProp(14, 5, [[['school', s.STOOL]]], { container: { type: 'tool', name: '教具凳箱', seconds: 1.9, noise: 0.25 } });

  b.addBall(13, 7, '课桌旁精灵球');
  b.addBall(4, 3, '讲台旁精灵球');
  b.addLight(7, 5, 180, 'rgba(255,232,175,0.28)');
  b.addReturn(7, 10, door.id, '返回室外', 'school', s.MAT, true);
  return b.build();
}

// ---------- True 112x96 Interconnected Underworld (cave:underworld) ----------

const UW_COLS = 112;
const UW_ROWS = 96;
const UW_SCOPE = 'cave:underworld';

// Canonical surface-aligned cave mouth coordinates inside 112x96 underworld.
// Matches world28.js (320x320) relative compass positions so surface<->underworld navigation feels natural.
const UW_ANCHORS = Object.freeze([
  { id: 'd_cave_a1', name: '微风岩洞口', tx: 28, ty: 12, biome: 1, nx: 0.275, ny: 0.088 },
  { id: 'd_cave_c1', name: '渡口水洞口', tx: 46, ty: 10, biome: 2, nx: 0.388, ny: 0.075 },
  { id: 'd_cave_b2', name: '高地岩洞口', tx: 80, ty: 12, biome: 3, nx: 0.719, ny: 0.100 },
  { id: 'd_cave_d1', name: '湿地暗洞口', tx: 40, ty: 34, biome: 2, nx: 0.413, ny: 0.356 },
  { id: 'd_cave_a2', name: '砾石矿洞口', tx: 96, ty: 36, biome: 1, nx: 0.800, ny: 0.363 },
  { id: 'd_cave_b1', name: '坡地苔洞口', tx: 12, ty: 48, biome: 1, nx: 0.069, ny: 0.463 },
  { id: 'd_cave_d2', name: '遗迹地洞口', tx: 80, ty: 70, biome: 4, nx: 0.694, ny: 0.625 },
  { id: 'd_cave_c2', name: '清泉海洞口', tx: 66, ty: 80, biome: 2, nx: 0.606, ny: 0.700 },
]);

const UW_BIOME_MINE = 1;
const UW_BIOME_RIVER = 2;
const UW_BIOME_LAB = 3;
const UW_BIOME_RUINS = 4;
const UW_BIOME_WATER = 5;
const UW_BIOME_BRIDGE = 6;
const UW_BIOME_VAULT = 7;

const UW_MINIMAP_COLORS = Object.freeze({
  0: '#1c1820', // solid rock
  1: '#7f93a3', // mine stone
  2: '#bda87e', // river cavern sand/stone
  3: '#dce6f0', // abandoned lab floor
  4: '#5f87b8', // ruins slate-blue stone
  5: '#3588df', // underground river water
  6: '#c99754', // wooden plank bridge
  7: '#d4b464', // treasure vault accent
});

const underworldCache = new Map();

function resolveUnderworldDoors(door, allDoors) {
  const seen = new Set();
  const caveDoors = [];
  for (const d of allDoors) {
    if (!d || d.kind !== 'cave' || !d.id) continue;
    const id = String(d.id);
    if (seen.has(id)) continue;
    seen.add(id);
    caveDoors.push({ id, name: d.name ? String(d.name) : '', x: d.x, y: d.y });
  }
  if (door && door.id && !seen.has(String(door.id))) {
    caveDoors.push({ id: String(door.id), name: door.name ? String(door.name) : '', x: door.x, y: door.y });
    seen.add(String(door.id));
  }
  // If caller did not pass the full cave list, keep all canonical 8 mouths so the underworld stays complete.
  if (caveDoors.length < UW_ANCHORS.length) {
    for (const a of UW_ANCHORS) {
      if (!seen.has(a.id)) {
        caveDoors.push({ id: a.id, name: a.name, x: a.nx * 10240, y: a.ny * 10240 });
        seen.add(a.id);
      }
    }
  }

  // Assign each door to its canonical anchor by id, else nearest unused anchor by normalized surface position.
  const used = new Set();
  const assigned = [];
  const unmatched = [];
  for (const cd of caveDoors) {
    const exactIdx = UW_ANCHORS.findIndex((a) => a.id === cd.id && !used.has(a.id));
    if (exactIdx >= 0) {
      const a = UW_ANCHORS[exactIdx];
      used.add(a.id);
      assigned.push({ id: cd.id, name: cd.name || a.name, tx: a.tx, ty: a.ty, biome: a.biome });
    } else {
      unmatched.push(cd);
    }
  }
  for (const cd of unmatched) {
    const avail = UW_ANCHORS.filter((a) => !used.has(a.id));
    if (avail.length === 0) break;
    let best = avail[0];
    if (Number.isFinite(cd.x) && Number.isFinite(cd.y)) {
      const nx = cd.x / 10240;
      const ny = cd.y / 10240;
      let bestD = Infinity;
      for (const a of avail) {
        const dist = Math.hypot(a.nx - nx, a.ny - ny);
        if (dist < bestD) { bestD = dist; best = a; }
      }
    }
    used.add(best.id);
    assigned.push({ id: cd.id, name: cd.name || best.name, tx: best.tx, ty: best.ty, biome: best.biome });
  }
  return assigned;
}

function getUnderworldCore(door, allDoors) {
  const mappings = resolveUnderworldDoors(door, allDoors);
  const sig = mappings.map((m) => `${m.id}:${m.name}:${m.tx},${m.ty}`).sort().join('|');
  if (underworldCache.has(sig)) return underworldCache.get(sig);

  const cv = T.cave;
  const tn = T.tunnel;
  const lb = T.lab;
  const sp = T.silph;
  const co = T.condo;
  const pr = T.primary;

  const cols = UW_COLS;
  const rows = UW_ROWS;
  const w = cols * TILE;
  const h = rows * TILE;
  const size = cols * rows;

  const floor = new Array(size);
  const decals = new Array(size).fill(null);
  const props = new Array(size).fill(null);
  const blocked = new Uint8Array(size).fill(1);
  const biome = new Uint8Array(size); // 0=rock wall, 1..7 see UW_BIOME_*
  const zones = []; // { x0, y0, x1, y1, name }
  const returns = [];
  const containers = [];
  const balls = [];
  const guards = [];
  const exits = [];
  const lights = [];
  const spawnByDoorId = new Map();
  let cIdx = 0;
  let bIdx = 0;

  const idx = (tx, ty) => ty * cols + tx;
  const inB = (tx, ty) => tx >= 0 && ty >= 0 && tx < cols && ty < rows;

  // Base solid rock ceiling
  const rockTop = ref('cave', cv.WALL_TOP);
  const mineTop = ref('tunnel', tn.WALL_TOP);
  for (let i = 0; i < size; i++) floor[i] = rockTop;

  const floorRefFor = (b, tx, ty) => {
    if (b === UW_BIOME_MINE) return ref('tunnel', tn.FLOOR);
    if (b === UW_BIOME_RIVER) return ref('cave', cv.FLOOR);
    if (b === UW_BIOME_LAB) return ref('lab', lb.FLOOR_DIAG);
    if (b === UW_BIOME_RUINS) return ref('condo', co.FLOOR);
    if (b === UW_BIOME_WATER) return ref('cave', cv.WATER);
    if (b === UW_BIOME_BRIDGE) return ref('primary', pr.WOOD);
    if (b === UW_BIOME_VAULT) return ref('condo', co.FLOOR_SHAD);
    return rockTop;
  };

  const carve = (x0, y0, x1, y1, b) => {
    const lx0 = Math.max(2, x0);
    const ly0 = Math.max(3, y0);
    const lx1 = Math.min(cols - 3, x1);
    const ly1 = Math.min(rows - 3, y1);
    for (let y = ly0; y <= ly1; y++) {
      for (let x = lx0; x <= lx1; x++) {
        const i = idx(x, y);
        biome[i] = b;
        blocked[i] = b === UW_BIOME_WATER ? 1 : 0;
        floor[i] = floorRefFor(b, x, y);
        decals[i] = null;
        props[i] = null;
      }
    }
  };

  const addZone = (x0, y0, x1, y1, name) => zones.push({ x0, y0, x1, y1, name });
  const putDecal = (tx, ty, sheet, tile) => { if (inB(tx, ty)) decals[idx(tx, ty)] = ref(sheet, tile); };
  const putWallTile = (tx, ty, sheet, tile, solid = true) => {
    if (!inB(tx, ty)) return;
    const i = idx(tx, ty);
    props[i] = ref(sheet, tile);
    if (solid) blocked[i] = 1;
  };
  const addLight = (tx, ty, r, color) => lights.push({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, r, color });

  const addProp = (tx, ty, rowsOfTiles, opts = {}) => {
    const th = rowsOfTiles.length;
    const tw = rowsOfTiles[0].length;
    const solid = opts.solid !== false;
    for (let dy = 0; dy < th; dy++) {
      for (let dx = 0; dx < tw; dx++) {
        const cell = rowsOfTiles[dy][dx];
        const px = tx + dx;
        const py = ty + dy;
        if (!inB(px, py)) continue;
        const i = idx(px, py);
        if (cell) props[i] = ref(cell[0], cell[1]);
        if (solid && (!opts.solidRows || opts.solidRows.includes(dy))) blocked[i] = 1;
      }
    }
    if (opts.container) {
      cIdx += 1;
      const c = opts.container;
      const cx = Math.round((tx + tw / 2) * TILE);
      const cy = Math.round((ty + (opts.interactRow != null ? opts.interactRow : th - 1) + 0.5) * TILE);
      const item = {
        id: `${UW_SCOPE}:c:${cIdx}`,
        x: cx,
        y: cy,
        name: c.name,
        type: c.type,
        kind: 'cave',
        seconds: c.seconds ?? 2.0,
        noise: c.noise ?? 0.3,
      };
      if (c.locked) item.locked = true;
      containers.push(item);
    }
  };

  const addBall = (tx, ty, name) => {
    if (!inB(tx, ty) || blocked[idx(tx, ty)]) return;
    bIdx += 1;
    balls.push({ id: `${UW_SCOPE}:b:${bIdx}`, x: tx * TILE + 16, y: ty * TILE + 16, name });
  };

  const addGuard = (id, tx, ty, level, role) => {
    if (!inB(tx, ty) || blocked[idx(tx, ty)]) return;
    guards.push({ id: `${UW_SCOPE}:g:${id}`, x: tx * TILE + 16, y: ty * TILE + 16, level, role });
  };

  const addExit = (id, name, tx, ty, seconds) => {
    exits.push({ id, name, x: tx * TILE + 16, y: ty * TILE + 16, seconds });
    blocked[idx(tx, ty)] = 0;
  };

  // ==================== 1. Carve 4 Distinct Biome Chambers & Multi-Loop Network ====================

  // --- Biome 1: 废矿区 (West & North-West, slate stone) ---
  carve(22, 8, 34, 16, UW_BIOME_MINE);       // a1 微风岩洞口大厅
  carve(6, 44, 18, 54, UW_BIOME_MINE);       // b1 坡地苔洞口大厅
  carve(10, 16, 15, 44, UW_BIOME_MINE);      // NW vertical mine rail gallery
  carve(15, 10, 22, 15, UW_BIOME_MINE);      // a1 <-> NW top rail link
  carve(15, 26, 33, 30, UW_BIOME_MINE);      // NW rail shortcut toward river/hub
  carve(18, 46, 33, 50, UW_BIOME_MINE);      // b1 -> central-south mine road
  carve(10, 54, 15, 67, UW_BIOME_MINE);      // SW descending shaft
  carve(15, 62, 34, 67, UW_BIOME_MINE);      // SW ore haul road -> river dock
  // SW Ore Treasure Vault branch
  carve(14, 67, 19, 73, UW_BIOME_MINE);
  carve(8, 73, 26, 86, UW_BIOME_VAULT);
  // East mine shaft entry (a2 砾石矿洞口) connecting to Abandoned Lab & Ruins (keeps relic vault north wall sealed!)
  carve(90, 31, 103, 42, UW_BIOME_MINE);
  carve(94, 42, 98, 49, UW_BIOME_MINE);      // a2 south shaft
  carve(79, 45, 98, 49, UW_BIOME_MINE);      // turns west cleanly into Ruins/Lab corridor (barred gate stays vault's sole entrance)

  // --- Biome 2: 地下暗河 (North-Center, West Ribbon, South Great River) ---
  carve(40, 6, 54, 15, UW_BIOME_RIVER);      // c1 渡口水洞口大厅
  carve(34, 10, 40, 14, UW_BIOME_RIVER);     // a1 <-> c1 north tunnel
  carve(54, 10, 74, 14, UW_BIOME_RIVER);     // c1 <-> b2 north shortcut link
  carve(38, 15, 66, 17, UW_BIOME_RIVER);     // North riverbank path
  carve(36, 23, 66, 25, UW_BIOME_RIVER);     // South bank of north river
  carve(36, 31, 45, 39, UW_BIOME_RIVER);     // d1 湿地暗洞口大厅
  carve(38, 65, 50, 74, UW_BIOME_RIVER);     // South River Dock (uw_exit_river!)
  carve(60, 75, 72, 85, UW_BIOME_RIVER);     // c2 清泉海洞口大厅
  carve(50, 69, 60, 74, UW_BIOME_RIVER);     // Dock <-> c2 road
  carve(50, 77, 60, 81, UW_BIOME_RIVER);     // Lower south riverbank walk

  // Winding underground river water channel (solid water barrier + plank bridges!)
  carve(38, 18, 66, 22, UW_BIOME_WATER);     // North river basin
  carve(33, 22, 37, 57, UW_BIOME_WATER);     // West waterfall channel
  carve(33, 58, 74, 63, UW_BIOME_WATER);     // Great south underground river
  carve(70, 64, 74, 74, UW_BIOME_WATER);     // South-east spring feed

  // Keep d1 bank & links dry above the west ribbon
  carve(38, 25, 45, 31, UW_BIOME_RIVER);     // North bank <-> d1 dry landing
  carve(38, 39, 47, 45, UW_BIOME_RIVER);     // d1 <-> central hub spoke

  // Sturdy wooden plank bridges crossing EVERY river ribbon (walkable!)
  carve(45, 17, 49, 23, UW_BIOME_BRIDGE);    // North bridge (c1 <-> central north)
  carve(60, 17, 63, 23, UW_BIOME_BRIDGE);    // NE bridge (c1 <-> lab bypass)
  carve(31, 26, 39, 30, UW_BIOME_BRIDGE);    // NW rail shortcut bridge
  carve(31, 46, 39, 50, UW_BIOME_BRIDGE);    // b1 <-> hub west bridge
  carve(31, 63, 39, 67, UW_BIOME_BRIDGE);    // SW ore road <-> south river dock bridge
  carve(52, 56, 56, 65, UW_BIOME_BRIDGE);    // Grand south bridge (hub <-> exit_river dock)
  carve(69, 56, 73, 65, UW_BIOME_BRIDGE);    // East river bridge (ruins causeway)
  carve(69, 68, 75, 73, UW_BIOME_BRIDGE);    // SE bridge (c2 <-> ruins d2)
  carve(59, 64, 66, 68, UW_BIOME_RIVER);     // South river bank island landing

  // --- Biome 3: 废弃实验所 (North-East, white-gray grid lab) ---
  carve(74, 8, 86, 16, UW_BIOME_LAB);        // b2 高地岩洞口大厅
  carve(78, 16, 83, 20, UW_BIOME_LAB);       // b2 -> lab atrium entry
  carve(66, 20, 88, 38, UW_BIOME_LAB);       // Main abandoned lab atrium
  carve(60, 25, 66, 30, UW_BIOME_LAB);       // NE duct shortcut (north river <-> lab)
  carve(88, 34, 91, 38, UW_BIOME_LAB);       // Lab <-> a2 gravel mine shaft
  // Lab Bio-Vault branch (NE)
  carve(88, 16, 93, 21, UW_BIOME_LAB);
  carve(92, 10, 106, 24, UW_BIOME_VAULT);
  // Lab floor white-tile look inside bio-vault
  for (let y = 10; y <= 24; y++) {
    for (let x = 92; x <= 106; x++) floor[idx(x, y)] = ref('lab', lb.FLOOR_DIAG);
  }
  // Lab blue carpet centerpiece
  for (let rx = 74; rx <= 78; rx++) {
    putDecal(rx, 27, 'lab', rx === 74 ? lb.RUG_TL : (rx === 78 ? lb.RUG_TR : lb.RUG_TC));
    putDecal(rx, 28, 'lab', rx === 74 ? lb.RUG_L : (rx === 78 ? lb.RUG_R : lb.RUG_C));
  }

  // --- Biome 4: 遗迹深处 (Central Hub Crossroads + SE Deep Temple + Vault + Lift Exit) ---
  carve(46, 36, 62, 50, UW_BIOME_RUINS);     // Central Hub Crossroads (地下岔心)
  carve(52, 24, 57, 36, UW_BIOME_RUINS);     // Hub north spoke
  carve(52, 50, 57, 57, UW_BIOME_RUINS);     // Hub south spoke -> Grand south bridge
  carve(62, 41, 69, 45, UW_BIOME_RUINS);     // Hub east spoke -> ruins/lab
  carve(68, 38, 79, 53, UW_BIOME_RUINS);     // Lab south wing -> deep ruins
  carve(56, 51, 69, 55, UW_BIOME_RUINS);     // SE Sunken Causeway shortcut
  carve(68, 52, 88, 76, UW_BIOME_RUINS);     // SE Deep Ruins Hall (d2 遗迹地洞口)
  carve(72, 78, 88, 85, UW_BIOME_RUINS);     // c2 <-> SE lift lower loop road
  // East Relic Treasure Vault branch
  carve(88, 57, 92, 63, UW_BIOME_RUINS);
  carve(92, 52, 106, 68, UW_BIOME_VAULT);
  // SE Lift Extraction Chamber (uw_exit_ruin!)
  carve(88, 78, 104, 90, UW_BIOME_RUINS);
  // Bridge seam east of c2 into SE lower loop
  carve(68, 80, 74, 83, UW_BIOME_RIVER);

  // ==================== 2. Auto-place Biome-Matched Wall Faces & Vault Bars ====================
  for (let y = 1; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = idx(x, y);
      if (biome[i] !== 0) continue;
      const below = y + 1 < rows ? biome[idx(x, y + 1)] : 0;
      if (below === 0) continue;
      if (below === UW_BIOME_MINE || below === UW_BIOME_VAULT && x < 40) {
        floor[i] = mineTop;
        props[i] = ref('tunnel', tn.WALL_FACE);
      } else if (below === UW_BIOME_LAB || (below === UW_BIOME_VAULT && y < 30)) {
        floor[i] = null;
        props[i] = ref('lab', lb.WALL_PLAIN);
      } else if (below === UW_BIOME_RUINS || (below === UW_BIOME_VAULT && x >= 85)) {
        floor[i] = null;
        props[i] = ref('condo', co.WALL);
      } else {
        props[i] = ref('cave', cv.WALL_FACE);
      }
    }
  }
  // Clean dark indoor rim around lab & ruins chambers (no brown cave dirt leaking into stone rooms).
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = idx(x, y);
      if (biome[i] !== 0 || props[i]) continue;
      let built = false;
      for (let dy = -1; dy <= 1 && !built; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!inB(x + dx, y + dy)) continue;
          const nb = biome[idx(x + dx, y + dy)];
          if (nb === UW_BIOME_LAB || nb === UW_BIOME_RUINS || (nb === UW_BIOME_VAULT && x >= 85)) built = true;
        }
      }
      if (built) floor[i] = null;
    }
  }
  // Wooden mine shaft ladder supports mounted straight onto north cliff walls.
  for (const [lx, ly] of [[25, 7], [31, 7], [10, 43], [94, 30]]) {
    if (inB(lx, ly) && biome[idx(lx, ly)] === 0) putWallTile(lx, ly, 'tunnel', tn.LADDER_CLIFF, true);
  }
  // Subtle mine rock ceiling around NW & East mine shaft walls
  for (let y = 0; y < 70; y++) {
    for (let x = 0; x < 34; x++) {
      if (biome[idx(x, y)] === 0 && !props[idx(x, y)]) floor[idx(x, y)] = mineTop;
    }
  }

  // Barred vault gates (leave wide 3-4 tile open doorway arches so players enter freely)
  for (let x = 8; x <= 13; x++) putWallTile(x, 73, 'condo', co.BAR_L, true);
  for (let x = 20; x <= 26; x++) putWallTile(x, 73, 'condo', co.BAR_R, true);
  for (let y = 52; y <= 56; y++) putWallTile(92, y, 'condo', co.PILLAR, true);
  for (let y = 64; y <= 68; y++) putWallTile(92, y, 'condo', co.PILLAR, true);
  // Central hub symmetrical corner planters & complete 3x2 octagonal relic table centerpiece.
  addProp(49, 39, [[['condo', co.PLANT_T]]]);
  addProp(59, 39, [[['condo', co.PLANT_T]]]);
  addProp(49, 47, [[['condo', co.PLANT_T]]]);
  addProp(59, 47, [[['condo', co.PLANT_T]]]);
  addProp(53, 41, [
    [['condo', co.TBL_TL], ['condo', co.TBL_TC], ['condo', co.TBL_TR]],
    [['condo', co.TBL_BL], ['condo', co.TBL_BC], ['condo', co.TBL_BR]],
  ]);

  // ==================== 3. Biome-Authentic Landmarks & 26 Searchable Containers ====================

  // --- Biome 1: 废矿区 (8 containers) ---
  addProp(24, 9, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '北井工具箱', seconds: 2.0, noise: 0.3 } });
  addProp(11, 20, [[['tunnel', tn.BOULDER]]]);
  addProp(13, 28, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '轨道补给箱', seconds: 2.1, noise: 0.35 } });
  addProp(8, 46, [[['silph', sp.LOCK_L], ['silph', sp.LOCK_R]]], { container: { type: 'drawer', name: '矿工更衣柜', seconds: 1.9, noise: 0.25 } });
  addProp(12, 59, [[['tunnel', tn.RUBBLE]]], { container: { type: 'tool', name: '原矿石堆', seconds: 2.3, noise: 0.45 } });
  addProp(22, 63, [[['silph', sp.BOX_Y]]], { container: { type: 'med', name: '坑道急救箱', seconds: 1.9, noise: 0.25 } });
  addProp(92, 33, [[['silph', sp.FILE_L], ['silph', sp.FILE_R]]], { container: { type: 'file', name: '砾石矿脉志', seconds: 2.0, noise: 0.2 } });
  addProp(100, 39, [[['tunnel', tn.BOULDER]]]);
  // SW Ore Vault (locked foreman vault + rare loot)
  addProp(10, 75, [[['silph', sp.SAFE]]], { container: { type: 'safe', name: '矿主金库保险箱', seconds: 3.3, noise: 0.5, locked: true } });
  addProp(23, 75, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '精选矿石箱', seconds: 2.2, noise: 0.35 } });
  addProp(16, 80, [[['cave', cv.ORB]]]);

  // --- Biome 2: 地下暗河 (6 containers) ---
  addProp(42, 7, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '渡口防水箱', seconds: 1.9, noise: 0.25 } });
  addProp(52, 12, [[['cave', cv.SIGN]]]);
  addProp(56, 15, [[['cave', cv.BOULDER]]]);
  addProp(40, 26, [[['silph', sp.BOX_Y]]], { container: { type: 'med', name: '漂流急救包', seconds: 1.9, noise: 0.2 } });
  addProp(43, 37, [[['cave', cv.SIGN]]]);
  addProp(38, 32, [[['silph', sp.BOX_Y]]], { container: { type: 'file', name: '水文调查箱', seconds: 1.9, noise: 0.2 } });
  addProp(40, 66, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '码头缆绳箱', seconds: 2.0, noise: 0.3 } });
  addProp(62, 77, [[['cave', cv.RUBBLE]]], { container: { type: 'tool', name: '河滩贝矿堆', seconds: 2.2, noise: 0.4 } });
  addProp(70, 82, [[['silph', sp.BOX_Y]]], { container: { type: 'drawer', name: '清泉储物箱', seconds: 1.8, noise: 0.25 } });

  // --- Biome 3: 废弃实验所 (7 containers) ---
  addProp(68, 22, [[['lab', lb.MACH_AT], ['lab', lb.MACH_BT]], [['lab', lb.MACH_AB], ['lab', lb.MACH_BB]]], {
    container: { type: 'computer', name: '废弃分析主机', seconds: 2.6, noise: 0.3 },
  });
  addProp(72, 20, [[['lab', lb.MACH_AT], ['lab', lb.MACH_BT]], [['lab', lb.MACH_AB], ['lab', lb.MACH_BB]]]);
  addProp(83, 22, [[['lab', lb.PC_MON], ['lab', lb.PC_TOW]]], { container: { type: 'computer', name: '实验数据终端', seconds: 2.4, noise: 0.25 } });
  addProp(84, 32, [[['lab', lb.DESK_L], ['lab', lb.DESK_C], ['lab', lb.DESK_R]]], { container: { type: 'desk', name: '废弃实验台', seconds: 2.0, noise: 0.2 } });
  addProp(68, 34, [[['lab', lb.SHELF_W], ['lab', lb.SHELF_R]]], { container: { type: 'cabinet', name: '玻璃标本柜', seconds: 2.1, noise: 0.25 } });
  addProp(74, 35, [[['lab', lb.SHELF_W]]], { container: { type: 'fridge', name: '低温样本箱', seconds: 2.1, noise: 0.25 } });
  addProp(86, 36, [[['lab', lb.TRASH]]], { container: { type: 'trash', name: '实验回收箱', seconds: 1.3, noise: 0.15 } });
  // Lab Bio-Vault (NE)
  addProp(102, 12, [[['silph', sp.SAFE]]], { container: { type: 'safe', name: '基因机密柜', seconds: 3.4, noise: 0.5, locked: true } });
  addProp(96, 12, [[['lab', lb.MACH_AT]], [['lab', lb.MACH_AB]]]);

  // --- Biome 4: 遗迹深处 & 宝库 (5 containers) ---
  addProp(72, 55, [[['silph', sp.FILE_L], ['silph', sp.FILE_R]]], { container: { type: 'file', name: '遗迹石刻志', seconds: 2.2, noise: 0.2 } });
  addProp(85, 54, [[['silph', sp.LOCK_L], ['silph', sp.LOCK_R]]], { container: { type: 'cabinet', name: '神殿封藏柜', seconds: 2.3, noise: 0.3 } });
  addProp(75, 68, [[['cave', cv.ORB]]]);
  addProp(74, 72, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '考古补给箱', seconds: 2.0, noise: 0.3 } });
  // East Relic Treasure Vault
  addProp(98, 54, [[['silph', sp.SAFE]]], { container: { type: 'safe', name: '遗迹金库保险箱', seconds: 3.5, noise: 0.55, locked: true } });
  addProp(102, 54, [[['silph', sp.SAFE]]], { container: { type: 'safe', name: '古物封印箱', seconds: 3.5, noise: 0.55, locked: true } });
  addProp(99, 60, [[['cave', cv.ORB]]]);
  addProp(102, 65, [[['silph', sp.BOX_Y]]], { container: { type: 'tool', name: '宝库贡品箱', seconds: 2.2, noise: 0.3 } });

  // ==================== 4. Collectible Pokeballs (12 walkable spots) ====================
  addBall(26, 15, '北矿精灵球');
  addBall(12, 34, '轨道精灵球');
  addBall(16, 83, '密库精灵球');
  addBall(23, 81, '金脉精灵球');
  addBall(50, 8, '渡口精灵球');
  addBall(62, 15, '暗河精灵球');
  addBall(47, 72, '码头精灵球');
  addBall(68, 76, '清泉精灵球');
  addBall(76, 28, '实验精灵球');
  addBall(99, 17, '机密精灵球');
  addBall(96, 62, '宝库精灵球');
  addBall(101, 63, '圣物精灵球');

  // ==================== 5. 8 Surface Cave Door Returns (separated from exits & guards) ====================
  for (const m of mappings) {
    putDecal(m.tx, m.ty, m.biome === UW_BIOME_MINE ? 'tunnel' : 'cave', m.biome === UW_BIOME_MINE ? tn.STAIRS : cv.STAIRS);
    if (inB(m.tx, m.ty - 1) && biome[idx(m.tx, m.ty - 1)] === 0) {
      putWallTile(m.tx, m.ty - 1, 'cave', cv.LIGHT_ARCH, true);
    }
    blocked[idx(m.tx, m.ty)] = 0;
    returns.push({
      id: `${UW_SCOPE}:r:${m.id}`,
      doorId: m.id,
      x: m.tx * TILE + 16,
      y: m.ty * TILE + 16,
      name: `离开前往${m.name}`,
    });
    // Spawn 1 tile south inside the hall when clear, staying well inside 55px exit interact radius.
    const sy = !blocked[idx(m.tx, m.ty + 1)] ? m.ty + 1 : m.ty;
    spawnByDoorId.set(m.id, { x: m.tx * TILE + 16, y: sy * TILE + 16 });
    addLight(m.tx, m.ty, 145, 'rgba(185,228,255,0.34)');
  }

  // ==================== 6. Two Extraction Points (well separated from all 8 cave doors) ====================
  putDecal(44, 68, 'silph', sp.MAT);
  putDecal(43, 68, 'cave', cv.SAND);
  putDecal(45, 68, 'cave', cv.SAND);
  addProp(44, 66, [[['cave', cv.SIGN]]]);
  addExit('uw_exit_river', '暗河竖井撤离点', 44, 68, 15);
  addLight(44, 68, 175, 'rgba(110,255,190,0.34)');

  putDecal(96, 84, 'silph', sp.MAT);
  addProp(94, 82, [[['cave', cv.ORB]]]);
  addProp(98, 82, [[['cave', cv.ORB]]]);
  addExit('uw_exit_ruin', '遗迹升降梯撤离点', 96, 84, 12);
  addLight(96, 84, 185, 'rgba(110,255,190,0.36)');

  // ==================== 7. Twelve Guard Spawns (all walkable, >=6 tiles clear of all doors) ====================
  addGuard('mine_nw', 24, 28, 7, 'mine_patrol');
  addGuard('mine_sw', 13, 64, 8, 'mine_sentry');
  addGuard('vault_ore', 16, 77, 10, 'vault_guard');
  addGuard('river_n', 54, 16, 8, 'river_patrol');
  addGuard('hub_mid', 54, 45, 9, 'hub_sentinel');
  addGuard('river_s', 54, 60, 9, 'river_guard');
  addGuard('lab_atrium', 76, 30, 10, 'lab_patrol');
  addGuard('vault_lab', 96, 17, 12, 'vault_guard');
  addGuard('east_link', 94, 47, 10, 'shaft_sentry');
  addGuard('ruin_hall', 76, 62, 11, 'ruin_warden');
  addGuard('vault_relic', 97, 60, 13, 'vault_boss');
  addGuard('exit_lift', 92, 85, 12, 'exit_guard');

  // Atmospheric biome landmark lights
  addLight(54, 42, 190, 'rgba(255,216,145,0.28)');
  addLight(76, 28, 220, 'rgba(155,220,255,0.24)');
  addLight(99, 60, 185, 'rgba(255,215,120,0.30)');
  addLight(16, 80, 165, 'rgba(145,210,255,0.26)');

  // ==================== 7.5 Functional Prop Groupings & Floor Breakup (zero coord shift) ====================
  const reserved = new Set();
  const markRes = (px, py, pad = 0) => {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    for (let dy = -pad; dy <= pad; dy++) {
      for (let dx = -pad; dx <= pad; dx++) reserved.add(idx(tx + dx, ty + dy));
    }
  };
  for (const r of returns) markRes(r.x, r.y, 1);
  for (const ex of exits) markRes(ex.x, ex.y, 1);
  for (const g of guards) markRes(g.x, g.y, 0);
  for (const bl of balls) markRes(bl.x, bl.y, 0);
  for (const c of containers) markRes(c.x, c.y, 1);

  const canPlaceDeco = (tx, ty, tw, th, allowBiome = null) => {
    for (let dy = 0; dy < th; dy++) {
      for (let dx = 0; dx < tw; dx++) {
        const px = tx + dx, py = ty + dy;
        if (!inB(px, py)) return false;
        const i = idx(px, py);
        if (blocked[i] || props[i] || reserved.has(i)) return false;
        if (allowBiome && biome[i] !== allowBiome) return false;
      }
    }
    return true;
  };
  const decoProp = (tx, ty, rowsOfTiles, allowBiome = null) => {
    const th = rowsOfTiles.length, tw = rowsOfTiles[0].length;
    if (!canPlaceDeco(tx, ty, tw, th, allowBiome)) return;
    addProp(tx, ty, rowsOfTiles);
  };
  const decoFloor = (tx, ty, sheet, tile, matchBiome = null) => {
    if (!inB(tx, ty)) return;
    const i = idx(tx, ty);
    if (blocked[i] || props[i] || decals[i]) return;
    if (matchBiome != null && biome[i] !== matchBiome) return;
    floor[i] = ref(sheet, tile);
  };
  const decoDecal = (tx, ty, sheet, tile, matchBiome = null) => {
    if (!inB(tx, ty)) return;
    const i = idx(tx, ty);
    if (blocked[i] || props[i] || decals[i]) return;
    if (matchBiome != null && biome[i] !== matchBiome) return;
    decals[i] = ref(sheet, tile);
  };
  const tileHash = (x, y) => ((Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0);

  // --- Biome 1 (废矿区): slate cart aprons, timber/steel sills, cobble patches, cargo & rubble clusters ---
  // A1 entrance hall (22..34, 8..16) - calm stone floor, corner rubble/cargo, no floating sills or abrupt slate cross
  decoProp(23, 9, [[['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(23, 15, [[['tunnel', tn.BOULDER]]], UW_BIOME_MINE);
  decoProp(31, 9, [[['tunnel', tn.SIGN]]], UW_BIOME_MINE);
  decoProp(33, 9, [[['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(33, 15, [[['tunnel', tn.BOULDER]]], UW_BIOME_MINE);
  decoProp(32, 15, [[['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);

  // Mine rail tracks & work-bay prop clusters (b1, a2, galleries)
  for (let y = 16; y <= 66; y += 3) {
    decoFloor(12, y, 'tunnel', tn.SLATE, UW_BIOME_MINE);
    decoFloor(13, y, 'tunnel', tn.SLATE, UW_BIOME_MINE);
  }
  for (let x = 15; x <= 32; x += 2) decoFloor(x, 28, 'tunnel', tn.SLATE, UW_BIOME_MINE);
  for (let x = 18; x <= 32; x += 2) decoFloor(x, 48, 'tunnel', tn.SLATE, UW_BIOME_MINE);
  for (let x = 15; x <= 32; x += 2) decoFloor(x, 65, 'tunnel', tn.SLATE, UW_BIOME_MINE);
  decoProp(7, 49, [[['silph', sp.BOX_Y]], [['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(16, 45, [[['tunnel', tn.BOULDER]]], UW_BIOME_MINE);
  decoProp(16, 52, [[['silph', sp.RAIL]], [['silph', sp.RAIL]]], UW_BIOME_MINE);
  decoProp(91, 39, [[['silph', sp.BOX_Y], ['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(101, 33, [[['silph', sp.BIN_Y]]], UW_BIOME_MINE);
  decoProp(97, 32, [[['cave', cv.SIGN]]], UW_BIOME_MINE);
  decoProp(10, 38, [[['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(14, 22, [[['silph', sp.BOX_Y]]], UW_BIOME_MINE);
  decoProp(20, 62, [[['silph', sp.RAIL]]], UW_BIOME_MINE);
  decoProp(27, 62, [[['tunnel', tn.RUBBLE]]], UW_BIOME_MINE);
  decoProp(26, 26, [[['tunnel', tn.BOULDER]]], UW_BIOME_MINE);
  // Keep mine floor calm & cohesive (skip bordered COBBLE/COBBLE2 fragments that break up open halls).
  for (let y = 8; y < 70; y++) {
    for (let x = 6; x < 104; x++) {
      if (biome[idx(x, y)] !== UW_BIOME_MINE) continue;
      if ((tileHash(x, y) & 31) === 19) decoFloor(x, y, 'tunnel', tn.FLOOR_P, UW_BIOME_MINE);
    }
  }

  // --- Biome 2 (地下暗河): organic sand banks, dirt erosion, boulder & dock clusters ---
  for (let y = 6; y < 86; y++) {
    for (let x = 33; x < 75; x++) {
      const i = idx(x, y);
      if (biome[i] !== UW_BIOME_RIVER) continue;
      const nearWater =
        (y > 0 && biome[i - cols] === UW_BIOME_WATER) ||
        (y + 1 < rows && biome[i + cols] === UW_BIOME_WATER) ||
        (x > 0 && biome[i - 1] === UW_BIOME_WATER) ||
        (x + 1 < cols && biome[i + 1] === UW_BIOME_WATER);
      if (nearWater && (tileHash(x, y) & 3) !== 0) {
        decoFloor(x, y, 'cave', cv.SAND, UW_BIOME_RIVER);
      } else {
        const h2 = tileHash(x, y) & 15;
        if (h2 === 2) decoFloor(x, y, 'cave', cv.DIRT, UW_BIOME_RIVER);
        else if (h2 === 9) decoFloor(x, y, 'cave', cv.DIRT2, UW_BIOME_RIVER);
        else if (h2 === 13) decoFloor(x, y, 'cave', cv.FLOOR2, UW_BIOME_RIVER);
      }
    }
  }
  decoProp(41, 13, [[['cave', cv.BOULDER]]], UW_BIOME_RIVER);
  decoProp(50, 7, [[['cave', cv.RUBBLE]]], UW_BIOME_RIVER);
  decoProp(61, 11, [[['cave', cv.BOULDER]]], UW_BIOME_RIVER);
  decoProp(65, 13, [[['silph', sp.BOX_Y]]], UW_BIOME_RIVER);
  decoProp(42, 65, [[['silph', sp.RAIL]], [['silph', sp.RAIL]]], UW_BIOME_RIVER);
  decoProp(48, 66, [[['silph', sp.BOX_Y], ['silph', sp.BIN_B]]], UW_BIOME_RIVER);
  decoProp(39, 71, [[['cave', cv.BOULDER]]], UW_BIOME_RIVER);
  decoProp(48, 73, [[['cave', cv.RUBBLE]]], UW_BIOME_RIVER);
  decoProp(62, 83, [[['cave', cv.BOULDER]]], UW_BIOME_RIVER);
  decoProp(71, 76, [[['cave', cv.RUBBLE]]], UW_BIOME_RIVER);
  decoProp(37, 37, [[['cave', cv.RUBBLE]]], UW_BIOME_RIVER);
  decoProp(44, 32, [[['silph', sp.BOX_Y]]], UW_BIOME_RIVER);

  // --- Biome 3 (废弃实验所): cohesive FLOOR_DIAG + complete wall-aligned shelf pair, no lone stools/binders ---
  decoProp(74, 20, [[['lab', lb.SHELF_W], ['lab', lb.SHELF_R]]], UW_BIOME_LAB);
  decoProp(77, 20, [[['lab', lb.PLANT2]]], UW_BIOME_LAB);
  decoProp(84, 20, [[['lab', lb.PLANT2]]], UW_BIOME_LAB);
  decoProp(76, 10, [[['lab', lb.SHELF_W], ['lab', lb.SHELF_R]]], UW_BIOME_LAB);
  decoProp(84, 10, [[['lab', lb.PLANT2]]], UW_BIOME_LAB);
  // NE Bio-Vault gear
  decoProp(94, 21, [[['lab', lb.POD_T]], [['lab', lb.POD_B]]], UW_BIOME_VAULT);
  decoProp(103, 21, [[['lab', lb.TRASH]]], UW_BIOME_VAULT);

  // --- Biome 4 (遗迹深处) & Central Hub (46..62, 36..50): calm condo stone, shaded walkways, zero scattered grates/rails/dirt ---
  for (let x = 46; x <= 62; x++) {
    decoFloor(x, 42, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
    decoFloor(x, 43, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
  }
  for (let y = 36; y <= 50; y++) {
    decoFloor(54, y, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
    decoFloor(55, y, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
  }
  for (let y = 40; y <= 44; y++) {
    for (let x = 52; x <= 57; x++) decoFloor(x, y, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
  }
  decoProp(46, 36, [[['condo', co.BOOK]]], UW_BIOME_RUINS);
  decoProp(62, 36, [[['condo', co.BOOK]]], UW_BIOME_RUINS);
  decoProp(46, 49, [[['condo', co.SOFA_L], ['condo', co.SOFA_C], ['condo', co.SOFA_R]]], UW_BIOME_RUINS);
  decoProp(60, 49, [[['condo', co.SOFA_L], ['condo', co.SOFA_C], ['condo', co.SOFA_R]]], UW_BIOME_RUINS);

  // SE Deep Ruins Hall shaded cross-walkway & clean symmetrical benches
  for (let y = 52; y <= 76; y++) decoFloor(78, y, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
  for (let x = 68; x <= 88; x++) decoFloor(x, 60, 'condo', co.FLOOR_SHAD, UW_BIOME_RUINS);
  decoProp(73, 59, [[['condo', co.PLANT_T]]], UW_BIOME_RUINS);
  decoProp(82, 59, [[['condo', co.PLANT_T]]], UW_BIOME_RUINS);
  decoProp(91, 88, [[['condo', co.PLANT_T]]], UW_BIOME_RUINS);
  decoProp(101, 88, [[['condo', co.PLANT_T]]], UW_BIOME_RUINS);

  // Vault centerpieces (SW ore vault & East relic vault)
  for (const [gx, gy] of [[9, 84], [25, 84], [94, 66], [104, 66]]) {
    decoDecal(gx, gy, 'silph', sp.GRATE, UW_BIOME_VAULT);
  }
  decoProp(10, 82, [[['tunnel', tn.BOULDER], ['tunnel', tn.RUBBLE]]], UW_BIOME_VAULT);
  decoProp(23, 84, [[['silph', sp.BOX_Y]]], UW_BIOME_VAULT);
  decoProp(94, 54, [[['silph', sp.PLANT]]], UW_BIOME_VAULT);
  decoProp(104, 54, [[['silph', sp.PLANT]]], UW_BIOME_VAULT);
  decoProp(95, 58, [[['silph', sp.FILE_L], ['silph', sp.FILE_R]]], UW_BIOME_VAULT);
  decoProp(94, 64, [[['silph', sp.BIN_Y]]], UW_BIOME_VAULT);

  // ==================== 8. Zones ====================
  for (const m of mappings) {
    addZone(m.tx - 5, m.ty - 4, m.tx + 5, m.ty + 4, m.name);
  }
  addZone(8, 73, 26, 86, '废矿密库');
  addZone(92, 10, 106, 24, '机密实验库');
  addZone(92, 52, 106, 68, '遗迹金库');
  addZone(38, 65, 50, 74, '暗河竖井撤离点');
  addZone(88, 78, 104, 90, '遗迹升降梯撤离点');
  addZone(46, 36, 62, 50, '地下岔心');
  addZone(66, 20, 88, 38, '废弃实验所');
  addZone(68, 52, 88, 76, '遗迹深处');
  addZone(6, 10, 34, 68, '废矿坑道');
  addZone(90, 31, 103, 53, '砾石矿道');
  addZone(33, 6, 74, 85, '地下暗河');

  // Pre-bake compact 112x96 minimap canvas (10,752 px total; instant draw at any mw, mh)
  let miniCanvas = null;
  function getMiniCanvas() {
    if (miniCanvas || typeof document === 'undefined') return miniCanvas;
    const c = document.createElement('canvas');
    c.width = cols;
    c.height = rows;
    const g = c.getContext('2d');
    if (!g) return null;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        g.fillStyle = UW_MINIMAP_COLORS[biome[idx(x, y)]] || '#1c1820';
        g.fillRect(x, y, 1, 1);
      }
    }
    miniCanvas = c;
    return c;
  }

  function canWalk(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return blocked[idx(Math.floor(x / TILE), Math.floor(y / TILE))] === 0;
  }

  function grass() {
    return false;
  }

  function zone(x, y) {
    const tx = Math.floor((x ?? (w * 0.5)) / TILE);
    const ty = Math.floor((y ?? (h * 0.5)) / TILE);
    if (inB(tx, ty) && biome[idx(tx, ty)] === UW_BIOME_BRIDGE) return '暗河木桥';
    for (const z of zones) {
      if (tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) return z.name;
    }
    return '地下暗洞';
  }

  // Strictly viewport-culled draw: only iterates tiles overlapping view={x,y,w,h}.
  function draw(ctx, view, t = 0, night = false) {
    if (!ctx) return;
    ensureSheets();
    const vx = view && Number.isFinite(view.x) ? view.x : 0;
    const vy = view && Number.isFinite(view.y) ? view.y : 0;
    const vw = view && Number.isFinite(view.w) ? view.w : w;
    const vh = view && Number.isFinite(view.h) ? view.h : h;
    const time = Number.isFinite(t) ? t : 0;
    const nightAmt = nightAmount(night);

    const tx0 = Math.max(0, Math.floor(vx / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(vy / TILE) - 1);
    const tx1 = Math.min(cols - 1, Math.ceil((vx + vw) / TILE) + 1);
    const ty1 = Math.min(rows - 1, Math.ceil((vy + vh) / TILE) + 1);

    ctx.save();
    ctx.fillStyle = '#161313';
    ctx.fillRect(vx - 8, vy - 8, vw + 16, vh + 16);
    ctx.imageSmoothingEnabled = false;

    const blitCell = (tx, ty, r) => {
      const img = sheets[r.s];
      if (!img) return false;
      ctx.drawImage(img, r.c * SRC, r.r * SRC, SRC, SRC, tx * TILE, ty * TILE, TILE, TILE);
      return true;
    };
    const blitWater = (tx, ty, r, hasWaterNorth) => {
      const img = sheets[r.s];
      if (!img) return false;
      if (hasWaterNorth) {
        // Sample lower pure-blue band of cave.WATER so stacked river rows have zero repeated rock lips.
        ctx.drawImage(img, r.c * SRC, r.r * SRC + 8, SRC, 8, tx * TILE, ty * TILE, TILE, TILE);
      } else {
        ctx.drawImage(img, r.c * SRC, r.r * SRC, SRC, SRC, tx * TILE, ty * TILE, TILE, TILE);
      }
      return true;
    };

    for (let ty = ty0; ty <= ty1; ty++) {
      const rowOff = ty * cols;
      for (let tx = tx0; tx <= tx1; tx++) {
        const i = rowOff + tx;
        const f = floor[i];
        const b = biome[i];
        const drew = b === UW_BIOME_WATER && f
          ? blitWater(tx, ty, f, ty > 0 && biome[i - cols] === UW_BIOME_WATER)
          : (f ? blitCell(tx, ty, f) : false);
        if (!drew) {
          ctx.fillStyle = b === 0 ? '#181c26' : (UW_MINIMAP_COLORS[b] || '#161313');
          ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        }
        if ((b === UW_BIOME_LAB || b === UW_BIOME_RUINS) && ty > 0 && biome[i - cols] === 0 && typeof ctx.createLinearGradient === 'function') {
          const sh = ctx.createLinearGradient(0, ty * TILE, 0, ty * TILE + 10);
          sh.addColorStop(0, 'rgba(12,16,26,0.24)');
          sh.addColorStop(1, 'rgba(12,16,26,0)');
          ctx.fillStyle = sh;
          ctx.fillRect(tx * TILE, ty * TILE, TILE, 10);
        }
        const d = decals[i];
        if (d) blitCell(tx, ty, d);
        const p = props[i];
        if (p) blitCell(tx, ty, p);
      }
    }

    // Subtle shimmer on visible door portals & extraction points
    const pulse = 0.16 + 0.08 * Math.sin(time * 2.8);
    for (const ret of returns) {
      if (ret.x + 60 < vx || ret.x - 60 > vx + vw || ret.y + 60 < vy || ret.y - 60 > vy + vh) continue;
      const g = ctx.createRadialGradient(ret.x, ret.y, 4, ret.x, ret.y, 50);
      g.addColorStop(0, `rgba(185,232,255,${(pulse + 0.1).toFixed(3)})`);
      g.addColorStop(1, 'rgba(185,232,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ret.x, ret.y, 50, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ex of exits) {
      if (ex.x + 80 < vx || ex.x - 80 > vx + vw || ex.y + 80 < vy || ex.y - 80 > vy + vh) continue;
      const g = ctx.createRadialGradient(ex.x, ex.y, 6, ex.x, ex.y, 68);
      g.addColorStop(0, `rgba(82,245,168,${(pulse + 0.16).toFixed(3)})`);
      g.addColorStop(1, 'rgba(82,245,168,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    // Viewport-only ambient darkness + warm underground beacon pools
    const darkness = 0.16 + 0.22 * nightAmt;
    ctx.fillStyle = `rgba(10,14,26,${darkness.toFixed(3)})`;
    ctx.fillRect(vx - 4, vy - 4, vw + 8, vh + 8);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.x + l.r < vx || l.x - l.r > vx + vw || l.y + l.r < vy || l.y - l.r > vy + vh) continue;
      const g = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
      g.addColorStop(0, l.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function map(ctx, mw, mh) {
    if (!ctx || !mw || !mh) return;
    ctx.save();
    const mc = getMiniCanvas();
    if (mc) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mc, 0, 0, cols, rows, 0, 0, mw, mh);
    } else {
      ctx.fillStyle = '#1c1820';
      ctx.fillRect(0, 0, mw, mh);
      const sx = mw / cols;
      const sy = mh / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const b = biome[idx(x, y)];
          if (!b) continue;
          ctx.fillStyle = UW_MINIMAP_COLORS[b];
          ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
        }
      }
    }
    // Containers: small amber dots (locked safes crimson)
    for (const c of containers) {
      ctx.fillStyle = c.locked ? '#ff6b6b' : '#ffd166';
      ctx.fillRect((c.x / w) * mw - 1, (c.y / h) * mh - 1, 2, 2);
    }
    // Guard spawn pips: subtle dark red
    ctx.fillStyle = '#d9534f';
    for (const gd of guards) {
      ctx.fillRect((gd.x / w) * mw - 1.5, (gd.y / h) * mh - 1.5, 3, 3);
    }
    // 8 Cave door returns: bright cyan squares with dark border
    for (const ret of returns) {
      const rx = (ret.x / w) * mw;
      const ry = (ret.y / h) * mh;
      ctx.fillStyle = '#0e1b2a';
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
      ctx.fillStyle = '#52e5ff';
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }
    // 2 Extraction exits: vivid emerald-lime beacons with dark border
    for (const ex of exits) {
      const exX = (ex.x / w) * mw;
      const exY = (ex.y / h) * mh;
      ctx.fillStyle = '#0a2016';
      ctx.fillRect(exX - 3.5, exY - 3.5, 7, 7);
      ctx.fillStyle = '#3ee88b';
      ctx.fillRect(exX - 2.5, exY - 2.5, 5, 5);
    }
    ctx.restore();
  }

  function drawForeground(ctx, vx, vy, vw, vh, actors) {
    if (!ctx || !Array.isArray(actors) || actors.length === 0) return;
    ensureSheets();
    const camX = Number.isFinite(vx) ? Math.round(vx) : 0;
    const camY = Number.isFinite(vy) ? Math.round(vy) : 0;
    const viewW = Number.isFinite(vw) && vw > 0 ? vw : w;
    const viewH = Number.isFinite(vh) && vh > 0 ? vh : h;
    ctx.save();
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      if (ax + 24 < camX || ax - 24 > camX + viewW || ay + 16 < camY || ay - 40 > camY + viewH) continue;
      const ty = Math.floor(ay / TILE) + 1;
      if (ty < 0 || ty >= rows) continue;
      const propTopY = ty * TILE;
      if (ay < propTopY - 10 || ay >= propTopY + 2) continue;
      const tx0 = Math.max(0, Math.floor((ax - 14) / TILE));
      const tx1 = Math.min(cols - 1, Math.floor((ax + 14) / TILE));
      for (let tx = tx0; tx <= tx1; tx++) {
        const k = idx(tx, ty);
        const p = props[k];
        if (!p || !blocked[k]) continue;
        const img = sheets[p.s];
        if (!img) continue;
        const cx0 = Math.max(ax - 14, tx * TILE) - camX;
        const cx1 = Math.min(ax + 14, (tx + 1) * TILE) - camX;
        const cy0 = propTopY - camY;
        const cy1 = Math.min(propTopY + 10, ay + 6) - camY;
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        ctx.save();
        if (typeof ctx.beginPath === 'function' && typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
          ctx.beginPath();
          ctx.rect(cx0, cy0, cx1 - cx0, cy1 - cy0);
          ctx.clip();
        }
        ctx.drawImage(img, p.c * SRC, p.r * SRC, SRC, SRC, tx * TILE - camX, ty * TILE - camY, TILE, TILE);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const core = {
    scopeKey: UW_SCOPE,
    w, h,
    draw, drawForeground, canWalk, grass, zone, map,
    returns, containers, balls, guards, exits,
    spawnByDoorId,
  };
  underworldCache.set(sig, core);
  return core;
}

function buildUnderworld(door, doors) {
  const core = getUnderworldCore(door, doors);
  const sp = core.spawnByDoorId.get(door.id) || { x: core.returns[0].x, y: core.returns[0].y };
  return {
    scopeKey: core.scopeKey,
    w: core.w,
    h: core.h,
    draw: core.draw,
    drawForeground: core.drawForeground,
    canWalk: core.canWalk,
    grass: core.grass,
    zone: core.zone,
    map: core.map,
    spawn: { x: sp.x, y: sp.y },
    returns: core.returns,
    containers: core.containers,
    balls: core.balls,
    guards: core.guards,
    exits: core.exits,
  };
}

export function makeInterior(door, doors = []) {
  const safeDoor = door && typeof door === 'object' ? door : { id: 'room_default', kind: 'home', name: '民居' };
  const doorId = String(safeDoor.id || safeDoor.kind || 'room_default');
  const kind = String(safeDoor.kind || 'home');
  const allDoors = Array.isArray(doors) ? doors : [];

  if (kind === 'cave') {
    return buildUnderworld({ ...safeDoor, id: doorId }, allDoors);
  }

  const scopeKey = `${kind}:${doorId}`;
  const d = { ...safeDoor, id: doorId };
  switch (kind) {
    case 'ranger': return buildRanger(d, scopeKey);
    case 'shop': return buildShop(d, scopeKey);
    case 'clinic': return buildClinic(d, scopeKey);
    case 'lab': return buildLab(d, scopeKey);
    case 'farm': return buildFarm(d, scopeKey);
    case 'mine': return buildMine(d, scopeKey);
    case 'police': return buildPolice(d, scopeKey);
    case 'school': return buildSchool(d, scopeKey);
    case 'home':
    default: return buildHome(d, scopeKey);
  }
}
