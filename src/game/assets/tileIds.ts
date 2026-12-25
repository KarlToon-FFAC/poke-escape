/**
 * Exact 16x16 tile indices for overworld.png (40 cols) and poke_extras.png (16 cols).
 * When combined into a Phaser Tilemap with firstgid offsets, use OW_GID and EX_GID helpers.
 */

export const OW_COLS = 40;
export const EX_COLS = 16;

export const owIdx = (col: number, row: number): number => row * OW_COLS + col;
export const exIdx = (col: number, row: number): number => row * EX_COLS + col;

export const OW_TILES = {
  GRASS_0: owIdx(0, 0),
  GRASS_1: owIdx(0, 9),
  GRASS_2: owIdx(1, 9),
  GRASS_3: owIdx(0, 10),
  GRASS_4: owIdx(1, 10),
  FLOWER_0: owIdx(0, 8),
  FLOWER_1: owIdx(1, 8),
  FLOWER_2: owIdx(2, 11),
  FLOWER_3: owIdx(3, 11),

  // Water frames (animated 2.5Hz)
  WATER_F0: owIdx(0, 1),
  WATER_F1: owIdx(1, 1),
  WATER_F2: owIdx(2, 1),
  WATER_F3: owIdx(3, 1),
  DEEP_WATER_F0: owIdx(0, 2),
  DEEP_WATER_F1: owIdx(1, 2),
  DEEP_WATER_F2: owIdx(2, 2),
  DEEP_WATER_F3: owIdx(3, 2),

  // Pond / Shore 3x3 autotile
  SHORE_TL: owIdx(2, 6),
  SHORE_T: owIdx(3, 6),
  SHORE_TR: owIdx(4, 6),
  SHORE_L: owIdx(2, 7),
  SHORE_C: owIdx(3, 7),
  SHORE_R: owIdx(4, 7),
  SHORE_BL: owIdx(2, 8),
  SHORE_B: owIdx(3, 8),
  SHORE_BR: owIdx(4, 8),

  // Paths & paving
  DIRT_0: owIdx(14, 15),
  DIRT_1: owIdx(15, 15),
  DIRT_2: owIdx(14, 16),
  DIRT_3: owIdx(15, 16),
  SAND_0: owIdx(12, 17),
  SAND_1: owIdx(15, 17),
  STONE_FLOOR: owIdx(14, 12),
  STONE_TILE: owIdx(16, 12),
  RUIN_FLOOR: owIdx(23, 1),

  // Bridges
  BRIDGE_V_L: owIdx(6, 6),
  BRIDGE_V_R: owIdx(7, 6),
  BRIDGE_V_BL: owIdx(6, 7),
  BRIDGE_V_BR: owIdx(7, 7),
  BRIDGE_H_L: owIdx(8, 6),
  BRIDGE_H_M: owIdx(9, 6),
  BRIDGE_H_R: owIdx(10, 6),
  BRIDGE_H_BL: owIdx(8, 7),
  BRIDGE_H_BM: owIdx(9, 7),
  BRIDGE_H_BR: owIdx(10, 7),

  // Props
  FENCE_L: owIdx(2, 17),
  FENCE_M: owIdx(3, 17),
  FENCE_R: owIdx(4, 17),
  FENCE_V: owIdx(2, 18),
  SIGN_POST: owIdx(34, 2),
  BENCH_L: owIdx(28, 4),
  BENCH_R: owIdx(29, 4),
  BANNER_TOP: owIdx(3, 29),
  BANNER_BOT: owIdx(3, 30),
  CRATE: owIdx(30, 0),
  BARREL: owIdx(33, 0),
  RUIN_PILLAR_T: owIdx(22, 0),
  RUIN_PILLAR_M: owIdx(22, 2),
  RUIN_PILLAR_B: owIdx(22, 4),
  STUMP: owIdx(31, 4),
  BUSH: owIdx(0, 6),
} as const;

export const EX_TILES = {
  TALL_GRASS_F0: exIdx(0, 0),
  TALL_GRASS_F1: exIdx(1, 0),
  TALL_GRASS_FG_F0: exIdx(2, 0),
  TALL_GRASS_FG_F1: exIdx(3, 0),
  LEDGE_SOUTH: exIdx(4, 0),
  LEDGE_EAST: exIdx(5, 0),
  LEDGE_WEST: exIdx(6, 0),
  POKECRATE_CLOSED: exIdx(7, 0),
  POKECRATE_OPEN: exIdx(8, 0),
  SURF_POST: exIdx(9, 0),
  FLY_POST: exIdx(10, 0),
  PAVING_STONE: exIdx(11, 0),
  PAVING_WOOD: exIdx(12, 0),
  LAMP: exIdx(13, 0),
  FLOWERBED: exIdx(14, 0),
  CAMPFIRE: exIdx(15, 0),

  TREE_CANOPY_L: exIdx(0, 1),
  TREE_CANOPY_R: exIdx(1, 1),
  TREE_TRUNK_L: exIdx(0, 2),
  TREE_TRUNK_R: exIdx(1, 2),

  BERRY_CANOPY_L: exIdx(2, 1),
  BERRY_CANOPY_R: exIdx(3, 1),
  BERRY_TRUNK_L: exIdx(2, 2),
  BERRY_TRUNK_R: exIdx(3, 2),

  EXTRACT_TL: exIdx(4, 1),
  EXTRACT_TR: exIdx(5, 1),
  EXTRACT_BL: exIdx(4, 2),
  EXTRACT_BR: exIdx(5, 2),

  ALTAR_FROST_TL: exIdx(0, 3),
  ALTAR_FROST_TR: exIdx(1, 3),
  ALTAR_FROST_BL: exIdx(0, 4),
  ALTAR_FROST_BR: exIdx(1, 4),

  ALTAR_THUNDER_TL: exIdx(2, 3),
  ALTAR_THUNDER_TR: exIdx(3, 3),
  ALTAR_THUNDER_BL: exIdx(2, 4),
  ALTAR_THUNDER_BR: exIdx(3, 4),

  ALTAR_FLAME_TL: exIdx(4, 3),
  ALTAR_FLAME_TR: exIdx(5, 3),
  ALTAR_FLAME_BL: exIdx(4, 4),
  ALTAR_FLAME_BR: exIdx(5, 4),

  ALTAR_MEWTWO_TL: exIdx(6, 3),
  ALTAR_MEWTWO_TR: exIdx(7, 3),
  ALTAR_MEWTWO_BL: exIdx(6, 4),
  ALTAR_MEWTWO_BR: exIdx(7, 4),

  STATUE_ARTICUNO_T: exIdx(0, 5),
  STATUE_ARTICUNO_B: exIdx(0, 6),
  STATUE_ZAPDOS_T: exIdx(1, 5),
  STATUE_ZAPDOS_B: exIdx(1, 6),
  STATUE_MOLTRES_T: exIdx(2, 5),
  STATUE_MOLTRES_B: exIdx(2, 6),
  STATUE_MEWTWO_T: exIdx(3, 5),
  STATUE_MEWTWO_B: exIdx(3, 6),
} as const;
