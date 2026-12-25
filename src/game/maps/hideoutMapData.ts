import type { HideoutPlacement, HideoutState } from '../../core/types';
import { HIDEOUT_CATALOG_BY_ID } from '../state/hideoutCatalog';
import { EX_TILES, OW_TILES } from '../assets/tileIds';

export const HIDEOUT_WIDTH = 48;
export const HIDEOUT_HEIGHT = 36;
export const TILE_SIZE = 16;

/** Flat buildable meadow bounds (inclusive min, exclusive max). */
export const BUILDABLE_RECT = {
  x: 11,
  y: 8,
  w: 24,
  h: 16,
} as const;

export const HIDEOUT_SPAWN_TILE = { x: 21, y: 15 } as const;
export const DEPARTURE_PIER_TILE = { x: 39, y: 17 } as const;

export interface HideoutStaticLayers {
  width: number;
  height: number;
  ground: number[][];
  water: number[][];
  props: number[][];
  canopy: number[][];
  blocked: boolean[][];
}

function makeGrid<T>(w: number, h: number, val: T): T[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => val));
}

/**
 * Generates the static Pokemon-style Hideout camp tile layers (using overworld + poke_extras GIDs).
 * OW tiles are stored as 0-based overworld indices; EX tiles are stored with EX_OFFSET.
 */
export const EX_OFFSET = 2000;

export function buildHideoutStaticLayers(): HideoutStaticLayers {
  const ground = makeGrid(HIDEOUT_WIDTH, HIDEOUT_HEIGHT, OW_TILES.GRASS_0);
  const water = makeGrid(HIDEOUT_WIDTH, HIDEOUT_HEIGHT, -1);
  const props = makeGrid(HIDEOUT_WIDTH, HIDEOUT_HEIGHT, -1);
  const canopy = makeGrid(HIDEOUT_WIDTH, HIDEOUT_HEIGHT, -1);
  const blocked = makeGrid(HIDEOUT_WIDTH, HIDEOUT_HEIGHT, false);

  // Subtle grass & flower texture
  for (let y = 0; y < HIDEOUT_HEIGHT; y++) {
    for (let x = 0; x < HIDEOUT_WIDTH; x++) {
      const hash = (x * 73856093) ^ (y * 19349663);
      const m = Math.abs(hash) % 19;
      if (m === 0) ground[y]![x] = OW_TILES.GRASS_1;
      else if (m === 1) ground[y]![x] = OW_TILES.GRASS_2;
      else if (m === 2 && (x < BUILDABLE_RECT.x || x >= BUILDABLE_RECT.x + BUILDABLE_RECT.w || y < BUILDABLE_RECT.y || y >= BUILDABLE_RECT.y + BUILDABLE_RECT.h)) {
        ground[y]![x] = OW_TILES.FLOWER_0;
      } else if (m === 3 && y > 25 && x < 34) {
        ground[y]![x] = OW_TILES.FLOWER_2;
      }
    }
  }

  // East Coast Lake (x >= 39) where departure wooden pier extends out
  for (let y = 0; y < HIDEOUT_HEIGHT; y++) {
    for (let x = 39; x < HIDEOUT_WIDTH; x++) {
      water[y]![x] = OW_TILES.WATER_F0;
      blocked[y]![x] = true;
    }
    // Shoreline edge at x = 38
    ground[y]![38] = OW_TILES.SAND_0;
  }

  // Camp Aurora clean FRLG light-gray stone plaza & walkways connecting all buildings
  for (let y = 13; y <= 17; y++) {
    for (let x = 12; x <= 33; x++) {
      ground[y]![x] = OW_TILES.STONE_FLOOR;
    }
  }
  // North/South connecting plaza ring for lower-row buildings
  for (let y = 18; y <= 22; y++) {
    ground[y]![12] = OW_TILES.STONE_FLOOR;
    ground[y]![13] = OW_TILES.STONE_FLOOR;
    ground[y]![32] = OW_TILES.STONE_FLOOR;
    ground[y]![33] = OW_TILES.STONE_FLOOR;
  }
  for (let x = 12; x <= 33; x++) {
    ground[21]![x] = OW_TILES.STONE_FLOOR;
    ground[22]![x] = OW_TILES.STONE_FLOOR;
  }
  // Clean dirt avenue from central plaza east to departure pier
  for (let x = 33; x <= 38; x++) {
    ground[15]![x] = OW_TILES.DIRT_0;
    ground[16]![x] = OW_TILES.DIRT_1;
    ground[17]![x] = OW_TILES.DIRT_0;
  }
  // Southern scenic route path
  for (let y = 17; y <= 24; y++) {
    ground[y]![21] = OW_TILES.DIRT_0;
    ground[y]![22] = OW_TILES.DIRT_1;
  }
  // Wooden departure pier extending into water at y=16..18, x=38..42
  for (let x = 38; x <= 42; x++) {
    water[16]![x] = -1;
    water[17]![x] = -1;
    water[18]![x] = -1;
    ground[16]![x] = OW_TILES.BRIDGE_H_M;
    ground[17]![x] = OW_TILES.BRIDGE_H_BM;
    ground[18]![x] = OW_TILES.BRIDGE_H_BR;
    blocked[16]![x] = false;
    blocked[17]![x] = false;
    blocked[18]![x] = false;
  }
  // Signpost beside pier
  props[15]![37] = OW_TILES.SIGN_POST;
  blocked[15]![37] = true;

  // Spawn healing pad cobblestone circle around (22, 26)
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      ground[HIDEOUT_SPAWN_TILE.y + dy]![HIDEOUT_SPAWN_TILE.x + dx] = OW_TILES.STONE_FLOOR;
    }
  }

  // Perimeter Pokemon Route Trees (2x2 with canopy overhead)
  const placeTree = (tx: number, ty: number, berry = false): void => {
    if (tx < 0 || ty < 0 || tx + 1 >= HIDEOUT_WIDTH || ty + 1 >= HIDEOUT_HEIGHT) return;
    canopy[ty]![tx] = EX_OFFSET + (berry ? EX_TILES.BERRY_CANOPY_L : EX_TILES.TREE_CANOPY_L);
    canopy[ty]![tx + 1] = EX_OFFSET + (berry ? EX_TILES.BERRY_CANOPY_R : EX_TILES.TREE_CANOPY_R);
    props[ty + 1]![tx] = EX_OFFSET + (berry ? EX_TILES.BERRY_TRUNK_L : EX_TILES.TREE_TRUNK_L);
    props[ty + 1]![tx + 1] = EX_OFFSET + (berry ? EX_TILES.BERRY_TRUNK_R : EX_TILES.TREE_TRUNK_R);
    blocked[ty + 1]![tx] = true;
    blocked[ty + 1]![tx + 1] = true;
  };

  // Top & bottom tree rows
  for (let x = 0; x < 36; x += 2) {
    placeTree(x, 1, x % 6 === 0);
    placeTree(x, 3, false);
    placeTree(x, 31, x % 8 === 0);
    placeTree(x, 33, false);
  }
  // Left forest border
  for (let y = 5; y < 31; y += 2) {
    placeTree(1, y, y % 6 === 1);
    placeTree(3, y, false);
    placeTree(5, y, y % 8 === 5);
  }
  // Scenic corner trees near shore
  placeTree(35, 5, true);
  placeTree(35, 9, false);
  placeTree(35, 29, true);

  // Decorative wooden fence framing the north & west of the buildable meadow
  for (let x: number = BUILDABLE_RECT.x; x < BUILDABLE_RECT.x + BUILDABLE_RECT.w; x++) {
    if (x !== 22 && x !== 23) {
      props[BUILDABLE_RECT.y - 1]![x] = OW_TILES.FENCE_M;
      blocked[BUILDABLE_RECT.y - 1]![x] = true;
    }
  }
  for (let y = BUILDABLE_RECT.y; y < BUILDABLE_RECT.y + BUILDABLE_RECT.h; y++) {
    props[y]![BUILDABLE_RECT.x - 1] = OW_TILES.FENCE_V;
    blocked[y]![BUILDABLE_RECT.x - 1] = true;
  }

  // Border clamp
  for (let x = 0; x < HIDEOUT_WIDTH; x++) {
    blocked[0]![x] = true;
    blocked[HIDEOUT_HEIGHT - 1]![x] = true;
  }
  for (let y = 0; y < HIDEOUT_HEIGHT; y++) {
    blocked[y]![0] = true;
    blocked[y]![HIDEOUT_WIDTH - 1] = true;
  }

  return { width: HIDEOUT_WIDTH, height: HIDEOUT_HEIGHT, ground, water, props, canopy, blocked };
}

export function isInsideBuildableArea(tileX: number, tileY: number, widthTiles: number, heightTiles: number): boolean {
  return (
    tileX >= BUILDABLE_RECT.x &&
    tileY >= BUILDABLE_RECT.y &&
    tileX + widthTiles <= BUILDABLE_RECT.x + BUILDABLE_RECT.w &&
    tileY + heightTiles <= BUILDABLE_RECT.y + BUILDABLE_RECT.h
  );
}

/**
 * Checks whether a building/decor/paving can be legally placed at (tileX, tileY).
 */
export function canPlaceHideoutItem(
  hideout: HideoutState,
  buildingId: HideoutPlacement['buildingId'],
  tileX: number,
  tileY: number,
  ignorePlacement?: HideoutPlacement | null
): boolean {
  const meta = HIDEOUT_CATALOG_BY_ID.get(buildingId);
  if (!meta) return false;
  if (!isInsideBuildableArea(tileX, tileY, meta.widthTiles, meta.heightTiles)) return false;

  // Ground layer (paving) can always be placed on buildable tiles
  if (meta.layer === 'ground') return true;

  // Check overlap against existing object placements (and leave 1-tile door clearance inside map)
  for (const p of hideout.placements) {
    if (ignorePlacement && p.buildingId === ignorePlacement.buildingId && p.tileX === ignorePlacement.tileX && p.tileY === ignorePlacement.tileY) {
      continue;
    }
    // Unique facility/merchant will relocate itself
    if ((meta.category === 'facility' || meta.category === 'merchant') && p.buildingId === buildingId) {
      continue;
    }
    const pm = HIDEOUT_CATALOG_BY_ID.get(p.buildingId);
    const pw = pm?.widthTiles ?? 1;
    const ph = pm?.heightTiles ?? 1;
    const overlapX = tileX < p.tileX + pw && tileX + meta.widthTiles > p.tileX;
    const overlapY = tileY < p.tileY + ph && tileY + meta.heightTiles > p.tileY;
    if (overlapX && overlapY) return false;
  }

  return true;
}
