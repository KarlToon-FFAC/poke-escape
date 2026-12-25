import {
  BOSS_KEY_BY_SPECIES,
  CUIYE_LEAF_BAY,
  type BossSpawn,
  type BossSpeciesId,
  type ExtractionPoint,
  type LootPoint,
  type MapZone,
  type PatrolSpawn,
} from '../../core/types';
import { EX_TILES, OW_TILES } from '../assets/tileIds';
import { EX_OFFSET } from './hideoutMapData';

export type LedgeDir = 'S' | 'E' | 'W';

export interface ShortcutNode {
  id: string;
  kind: 'surf' | 'fly';
  label: string;
  fromTile: { x: number; y: number };
  toTile: { x: number; y: number };
}

export interface RaidMapData {
  width: number;
  height: number;
  spawnTile: { x: number; y: number };
  zones: MapZone[];
  /** 6-layer tile data: -1 means empty */
  ground: number[][];
  water: number[][];
  ledge: number[][];
  tallGrass: number[][];
  props: number[][];
  canopy: number[][];
  /** Gameplay grids */
  blocked: boolean[][];
  ledgeDir: (LedgeDir | null)[][];
  isTallGrass: boolean[][];
  /** Entities & POIs */
  patrolSpawns: PatrolSpawn[];
  bossSpawns: BossSpawn[];
  lootPoints: LootPoint[];
  extractionPoints: ExtractionPoint[];
  shortcuts: ShortcutNode[];
}

function makeGrid<T>(w: number, h: number, val: T): T[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => val));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RAID_ZONES: readonly MapZone[] = [
  { zoneId: 'coast_bay', name: '海岸湾码头', riskTier: 1, bounds: { x: 0, y: 80, w: 55, h: 40 } },
  { zoneId: 'leafy_trail', name: '翠叶林道', riskTier: 1, bounds: { x: 55, y: 65, w: 55, h: 55 } },
  { zoneId: 'grass_meadow', name: '高草草甸', riskTier: 2, bounds: { x: 0, y: 35, w: 65, h: 45 } },
  { zoneId: 'stream_crossing', name: '清溪木桥区', riskTier: 2, bounds: { x: 110, y: 45, w: 50, h: 75 } },
  { zoneId: 'highland_ledge', name: '断崖高地', riskTier: 3, bounds: { x: 0, y: 0, w: 80, h: 35 } },
  { zoneId: 'ancient_ruins', name: '古老遗迹区', riskTier: 3, bounds: { x: 80, y: 0, w: 80, h: 45 } },
];

export function getZoneAtTile(tx: number, ty: number): MapZone {
  for (const z of RAID_ZONES) {
    if (
      tx >= z.bounds.x &&
      tx < z.bounds.x + z.bounds.w &&
      ty >= z.bounds.y &&
      ty < z.bounds.y + z.bounds.h
    ) {
      return z;
    }
  }
  return RAID_ZONES[0]!;
}

/**
 * Generates the 160x120 Emerald Leaf Bay (翠叶林湾) 6-layer tilemap.
 * Terrain is deterministic for clean route design; 1-2 Legendary Bosses randomize per run seed.
 */
export function generateRaidMap(runSeed = Date.now()): RaidMapData {
  const W = CUIYE_LEAF_BAY.widthTiles; // 160
  const H = CUIYE_LEAF_BAY.heightTiles; // 120
  const rand = mulberry32(runSeed);

  const ground = makeGrid(W, H, OW_TILES.GRASS_0);
  const water = makeGrid(W, H, -1);
  const ledge = makeGrid(W, H, -1);
  const tallGrass = makeGrid(W, H, -1);
  const props = makeGrid(W, H, -1);
  const canopy = makeGrid(W, H, -1);
  const blocked = makeGrid(W, H, false);
  const ledgeDir = makeGrid<LedgeDir | null>(W, H, null);
  const isTallGrass = makeGrid(W, H, false);

  // 1. Base biome ground textures
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = Math.abs((x * 374761393) ^ (y * 668265263)) % 23;
      if (y >= 96 && x < 58) {
        // Coast Bay sandy beach
        ground[y]![x] = h % 2 === 0 ? OW_TILES.SAND_0 : OW_TILES.SAND_1;
      } else if (x >= 86 && y < 40) {
        // Ancient Ruins weathered stone + mossy grass
        ground[y]![x] = h < 12 ? OW_TILES.STONE_FLOOR : h < 16 ? OW_TILES.RUIN_FLOOR : OW_TILES.GRASS_1;
      } else {
        if (h === 0 || h === 1) ground[y]![x] = OW_TILES.GRASS_1;
        else if (h === 2) ground[y]![x] = OW_TILES.GRASS_2;
        else if (h === 3) ground[y]![x] = OW_TILES.FLOWER_0;
        else if (h === 4) ground[y]![x] = OW_TILES.FLOWER_2;
      }
    }
  }

  // 2. Water bodies: SW Coast Bay + Eastern Winding Stream + Central Pond
  // SW Bay water
  for (let y = 107; y < H; y++) {
    for (let x = 0; x < 52; x++) {
      water[y]![x] = y >= 113 ? OW_TILES.DEEP_WATER_F0 : OW_TILES.WATER_F0;
      blocked[y]![x] = true;
    }
  }
  // Eastern winding river (from x~126 at y=10 down to x~118 at y=119)
  for (let y = 8; y < H; y++) {
    const center = Math.round(124 + Math.sin(y * 0.08) * 6);
    for (let dx = -3; dx <= 3; dx++) {
      const rx = center + dx;
      if (rx >= 0 && rx < W) {
        water[y]![rx] = Math.abs(dx) <= 1 ? OW_TILES.DEEP_WATER_F0 : OW_TILES.WATER_F0;
        blocked[y]![rx] = true;
      }
    }
  }
  // Central Meadow Pond (x=42..52, y=52..60)
  for (let y = 52; y <= 60; y++) {
    for (let x = 42; x <= 52; x++) {
      water[y]![x] = OW_TILES.WATER_F0;
      blocked[y]![x] = true;
    }
  }

  // 3. Main Pokemon Route Dirt Roads connecting all 6 biomes
  const paintRoad = (x1: number, y1: number, x2: number, y2: number, halfW = 1): void => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i++) {
      const cx = Math.round(x1 + ((x2 - x1) * i) / steps);
      const cy = Math.round(y1 + ((y2 - y1) * i) / steps);
      for (let dy = -halfW; dy <= halfW; dy++) {
        for (let dx = -halfW; dx <= halfW; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx > 2 && nx < W - 3 && ny > 2 && ny < H - 3 && water[ny]![nx] === -1) {
            ground[ny]![nx] = (nx + ny) % 2 === 0 ? OW_TILES.DIRT_0 : OW_TILES.DIRT_1;
          }
        }
      }
    }
  };

  // Spawn at Coast Bay pier (20, 102) -> Leafy Trail (75, 92) -> Meadow (32, 62) -> Highland (35, 22) -> Ruins (115, 24) -> Stream Crossing (140, 82)
  paintRoad(20, 102, 75, 92, 1);
  paintRoad(75, 92, 75, 48, 1);
  paintRoad(75, 62, 26, 62, 1);
  paintRoad(26, 62, 26, 22, 1);
  paintRoad(26, 22, 112, 22, 1);
  paintRoad(75, 92, 144, 92, 1);
  paintRoad(144, 92, 144, 24, 1);
  paintRoad(144, 24, 112, 22, 1);

  // 4. Wooden Bridges across the Eastern Stream (y=91..93, y=54..56, y=21..23)
  const buildHorizontalBridge = (yCenter: number): void => {
    const xCenter = Math.round(124 + Math.sin(yCenter * 0.08) * 6);
    for (let y = yCenter - 1; y <= yCenter + 1; y++) {
      for (let x = xCenter - 4; x <= xCenter + 4; x++) {
        water[y]![x] = -1;
        blocked[y]![x] = false;
        ground[y]![x] = y === yCenter ? OW_TILES.BRIDGE_H_BM : OW_TILES.BRIDGE_H_M;
      }
    }
  };
  buildHorizontalBridge(92);
  buildHorizontalBridge(55);
  buildHorizontalBridge(22);

  // Spawn pier at Coast Bay (x=18..22, y=103..108)
  for (let y = 103; y <= 108; y++) {
    for (let x = 19; x <= 21; x++) {
      water[y]![x] = -1;
      blocked[y]![x] = false;
      ground[y]![x] = OW_TILES.BRIDGE_V_L;
    }
  }

  // 5. Sweeping Tall Grass Patches (with half-body occlusion!)
  const paintTallGrassRect = (rx: number, ry: number, rw: number, rh: number): void => {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x <= 3 || x >= W - 4 || y <= 3 || y >= H - 4) continue;
        if (water[y]![x] !== -1 || blocked[y]![x]) continue;
        if (ground[y]![x] === OW_TILES.DIRT_0 || ground[y]![x] === OW_TILES.DIRT_1) continue;
        tallGrass[y]![x] = EX_OFFSET + EX_TILES.TALL_GRASS_F0;
        isTallGrass[y]![x] = true;
      }
    }
  };

  paintTallGrassRect(10, 42, 26, 16);  // West Meadow
  paintTallGrassRect(12, 68, 28, 12);  // South-West Meadow
  paintTallGrassRect(44, 72, 24, 14);  // Trailside Meadow
  paintTallGrassRect(58, 42, 14, 16);  // North Trail Grass
  paintTallGrassRect(82, 68, 24, 18);  // East Leafy Trail Grass
  paintTallGrassRect(134, 62, 18, 22); // East Bank Wild Grass
  paintTallGrassRect(12, 10, 22, 10);  // Highland Tall Grass
  paintTallGrassRect(44, 10, 26, 10);  // Highland Ridge Grass

  // 6. One-Way Ledges (Pokemon Route Ledge Jumps!)
  const paintLedgeH = (x1: number, x2: number, y: number): void => {
    for (let x = x1; x <= x2; x++) {
      if (water[y]![x] !== -1 || ground[y]![x] === OW_TILES.DIRT_0 || ground[y]![x] === OW_TILES.DIRT_1) continue;
      ledge[y]![x] = EX_OFFSET + EX_TILES.LEDGE_SOUTH;
      ledgeDir[y]![x] = 'S';
      blocked[y]![x] = true;
      tallGrass[y]![x] = -1;
      isTallGrass[y]![x] = false;
    }
  };
  const paintLedgeV = (x: number, y1: number, y2: number, dir: 'E' | 'W'): void => {
    for (let y = y1; y <= y2; y++) {
      if (water[y]![x] !== -1 || ground[y]![x] === OW_TILES.DIRT_0 || ground[y]![x] === OW_TILES.DIRT_1) continue;
      ledge[y]![x] = EX_OFFSET + (dir === 'E' ? EX_TILES.LEDGE_EAST : EX_TILES.LEDGE_WEST);
      ledgeDir[y]![x] = dir;
      blocked[y]![x] = true;
      tallGrass[y]![x] = -1;
      isTallGrass[y]![x] = false;
    }
  };

  // Highland South-facing terraced ledges
  paintLedgeH(10, 23, 28);
  paintLedgeH(29, 54, 28);
  paintLedgeH(58, 76, 32);
  // Leafy Trail shortcut ledges
  paintLedgeH(56, 70, 82);
  paintLedgeH(84, 104, 60);
  // East / West directional ledges
  paintLedgeV(66, 10, 19, 'E');
  paintLedgeV(38, 36, 46, 'W');

  // 7. Trees (2x2 with trunk in props_collide and canopy in canopy_overhead!)
  const tryPlaceTree = (tx: number, ty: number, berry = false): boolean => {
    if (tx < 1 || ty < 1 || tx + 2 >= W || ty + 2 >= H) return false;
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const x = tx + dx;
        const y = ty + dy;
        if (water[y]![x] !== -1 || blocked[y]![x] || isTallGrass[y]![x]) return false;
        if (ground[y]![x] === OW_TILES.DIRT_0 || ground[y]![x] === OW_TILES.DIRT_1) return false;
        if (canopy[y]![x] !== -1 || props[y]![x] !== -1) return false;
      }
    }
    canopy[ty]![tx] = EX_OFFSET + (berry ? EX_TILES.BERRY_CANOPY_L : EX_TILES.TREE_CANOPY_L);
    canopy[ty]![tx + 1] = EX_OFFSET + (berry ? EX_TILES.BERRY_CANOPY_R : EX_TILES.TREE_CANOPY_R);
    props[ty + 1]![tx] = EX_OFFSET + (berry ? EX_TILES.BERRY_TRUNK_L : EX_TILES.TREE_TRUNK_L);
    props[ty + 1]![tx + 1] = EX_OFFSET + (berry ? EX_TILES.BERRY_TRUNK_R : EX_TILES.TREE_TRUNK_R);
    blocked[ty + 1]![tx] = true;
    blocked[ty + 1]![tx + 1] = true;
    return true;
  };

  // Map perimeter trees
  for (let x = 0; x < W - 2; x += 2) {
    tryPlaceTree(x, 1, false);
    if (x >= 54) tryPlaceTree(x, H - 4, false);
  }
  for (let y = 3; y < H - 4; y += 2) {
    if (y < 105) tryPlaceTree(1, y, false);
    tryPlaceTree(W - 4, y, false);
  }

  // Natural tree clusters & berry trees across Leafy Trail, Meadow, and Coast
  const detRand = mulberry32(20261225);
  for (let i = 0; i < 340; i++) {
    const tx = 4 + Math.floor(detRand() * (W - 10));
    const ty = 4 + Math.floor(detRand() * (H - 10));
    // Keep ruins interior open for stone pillars
    if (tx > 88 && ty < 38) continue;
    // Keep spawn area clear
    if (Math.abs(tx - 20) < 8 && Math.abs(ty - 100) < 8) continue;
    tryPlaceTree(tx, ty, i % 9 === 0);
  }

  // 8. Ancient Ruins Stone Pillars & Route Props (Signs, Fences, Cabins)
  const placePillar = (x: number, y: number): void => {
    if (x < 2 || y < 3 || x >= W - 2 || y >= H - 2) return;
    if (water[y]![x] !== -1) return;
    canopy[y - 2]![x] = OW_TILES.RUIN_PILLAR_T;
    props[y - 1]![x] = OW_TILES.RUIN_PILLAR_M;
    props[y]![x] = OW_TILES.RUIN_PILLAR_B;
    blocked[y]![x] = true;
  };
  for (const [px, py] of [
    [94, 14], [104, 14], [94, 30], [104, 30],
    [132, 14], [142, 14], [132, 32], [142, 32],
    [114, 12], [122, 12],
  ] as const) {
    placePillar(px, py);
  }

  // Route Signposts & Fences
  for (const [sx, sy] of [
    [24, 99], [72, 89], [30, 59], [78, 45], [110, 25], [141, 88],
  ] as const) {
    props[sy]![sx] = OW_TILES.SIGN_POST;
    blocked[sy]![sx] = true;
  }
  for (let fx = 62; fx <= 70; fx++) {
    if (ground[95]![fx] !== OW_TILES.DIRT_0 && ground[95]![fx] !== OW_TILES.DIRT_1) {
      props[95]![fx] = OW_TILES.FENCE_M;
      blocked[95]![fx] = true;
    }
  }

  // 9. Surf & Fly Shortcuts
  const shortcuts: ShortcutNode[] = [
    {
      id: 'surf_east_river',
      kind: 'surf',
      label: '冲浪捷径 · 橫渡清溪',
      fromTile: { x: 115, y: 74 },
      toTile: { x: 132, y: 74 },
    },
    {
      id: 'surf_east_river_back',
      kind: 'surf',
      label: '冲浪捷径 · 返回林道',
      fromTile: { x: 132, y: 74 },
      toTile: { x: 115, y: 74 },
    },
    {
      id: 'fly_highland_cliff',
      kind: 'fly',
      label: '飞行坐骑捷径 · 飞跃断崖高地',
      fromTile: { x: 46, y: 34 },
      toTile: { x: 46, y: 20 },
    },
  ];
  for (const sc of shortcuts) {
    water[sc.fromTile.y]![sc.fromTile.x] = -1;
    blocked[sc.fromTile.y]![sc.fromTile.x] = false;
    props[sc.fromTile.y - 1]![sc.fromTile.x] =
      EX_OFFSET + (sc.kind === 'surf' ? EX_TILES.SURF_POST : EX_TILES.FLY_POST);
    blocked[sc.fromTile.y - 1]![sc.fromTile.x] = true;
  }

  // 10. Extraction Points (3 beacons with 2x2 glowing pads)
  const extractionPoints: ExtractionPoint[] = [
    { id: 'ext_coast', name: '海岸快艇码头', x: 12, y: 100, channelSeconds: 5 },
    { id: 'ext_east_bridge', name: '东岸浮桥撤离点', x: 148, y: 98, channelSeconds: 6 },
    { id: 'ext_ruins_pad', name: '北境遗迹停机坪', x: 146, y: 14, channelSeconds: 6 },
  ];
  for (const ep of extractionPoints) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        water[ep.y + dy]![ep.x + dx] = -1;
        blocked[ep.y + dy]![ep.x + dx] = false;
        props[ep.y + dy]![ep.x + dx] = -1;
        canopy[ep.y + dy]![ep.x + dx] = -1;
      }
    }
    ground[ep.y]![ep.x] = EX_OFFSET + EX_TILES.EXTRACT_TL;
    ground[ep.y]![ep.x + 1] = EX_OFFSET + EX_TILES.EXTRACT_TR;
    ground[ep.y + 1]![ep.x] = EX_OFFSET + EX_TILES.EXTRACT_BL;
    ground[ep.y + 1]![ep.x + 1] = EX_OFFSET + EX_TILES.EXTRACT_BR;
  }

  // 11. Loot Crates (24 PokéCrates across all 6 zones; high-risk zones can drop Boss Keys!)
  const lootDefs: [number, number, string][] = [
    [28, 96, 'poke_ball'], [42, 92, 'potion'], [18, 86, 'oran_berry'], [48, 100, 'great_ball'],
    [66, 98, 'great_ball'], [84, 96, 'super_potion'], [72, 76, 'star_piece'], [92, 82, 'ultra_ball'],
    [18, 56, 'great_ball'], [34, 48, 'nugget'], [54, 62, 'super_potion'], [24, 74, 'oran_berry'],
    [138, 78, 'ultra_ball'], [148, 66, 'nugget'], [136, 48, 'full_restore'], [152, 84, 'star_piece'],
    [18, 16, 'ancient_fossil'], [36, 14, 'ultra_ball'], [58, 16, 'ancient_fossil'], [70, 24, 'full_restore'],
    [98, 22, 'mat_energy_core'], [118, 18, 'ancient_fossil'], [138, 26, 'mat_energy_core'], [108, 34, 'ultra_ball'],
  ];
  const lootPoints: LootPoint[] = lootDefs.map(([x, y, itemId], idx) => {
    water[y]![x] = -1;
    blocked[y]![x] = true;
    props[y]![x] = EX_OFFSET + EX_TILES.POKECRATE_CLOSED;
    canopy[y]![x] = -1;
    const z = getZoneAtTile(x, y);
    return { lootId: `loot_${idx}`, zoneId: z.zoneId, x, y, itemId };
  });

  // 12. Wild Patrol Spawns (PMD SpriteCollab Gen 1)
  const patrolCandidates: [number, number, number, number, boolean][] = [
    [34, 98, 16, 6, false], [44, 104, 129, 5, false], [26, 90, 7, 8, false],
    [64, 90, 25, 10, false], [80, 88, 1, 10, false], [88, 76, 4, 11, false],
    [70, 66, 43, 9, false], [96, 86, 133, 12, true],
    [22, 50, 54, 14, false], [36, 54, 58, 15, false], [16, 72, 25, 14, false],
    [48, 68, 143, 22, true], [60, 50, 43, 13, false],
    [136, 86, 54, 16, false], [146, 72, 58, 18, false], [138, 56, 133, 19, true],
    [20, 20, 16, 22, false], [48, 18, 58, 25, true], [64, 24, 143, 28, true],
    [100, 26, 58, 26, false], [116, 28, 25, 27, true], [136, 20, 143, 30, true],
    // Psychic Abra / Kadabra / Alakazam line in Ruins & Highland
    [88, 36, 63, 18, false], [96, 34, 64, 24, false], [112, 20, 65, 32, true], [56, 16, 65, 31, true],
  ];
  const patrolSpawns: PatrolSpawn[] = patrolCandidates.map(([x, y, dexId, level, isElite], idx) => {
    water[y]![x] = -1;
    blocked[y]![x] = false;
    const z = getZoneAtTile(x, y);
    return { spawnId: `patrol_${idx}`, dexId, zoneId: z.zoneId, level, x, y, isElite };
  });

  // 13. Randomized Legendary Boss Spawns (1-2 per run from Articuno/Zapdos/Moltres/Mewtwo) with Seal Altars!
  const bossPool: { dexId: BossSpeciesId; x: number; y: number; zoneId: string }[] = [
    { dexId: 144, x: 22, y: 12, zoneId: 'highland_ledge' },   // Articuno
    { dexId: 145, x: 64, y: 12, zoneId: 'highland_ledge' },   // Zapdos
    { dexId: 146, x: 99, y: 16, zoneId: 'ancient_ruins' },    // Moltres
    { dexId: 150, x: 137, y: 18, zoneId: 'ancient_ruins' },   // Mewtwo
  ];
  // Shuffle pool deterministically from runSeed and pick 2 Bosses so players always have high excitement!
  const shuffled = [...bossPool].sort(() => rand() - 0.5);
  const chosenBosses = shuffled.slice(0, 2);

  const bossSpawns: BossSpawn[] = chosenBosses.map((b, i) => {
    const requiredKeyItemId = BOSS_KEY_BY_SPECIES[b.dexId];
    // Clear sanctuary around boss & place 2x2 Seal Altar right at (b.x, b.y)
    for (let dy = -2; dy <= 3; dy++) {
      for (let dx = -2; dx <= 3; dx++) {
        const nx = b.x + dx;
        const ny = b.y + dy;
        if (nx > 1 && nx < W - 2 && ny > 1 && ny < H - 2) {
          water[ny]![nx] = -1;
          blocked[ny]![nx] = false;
          props[ny]![nx] = -1;
          canopy[ny]![nx] = -1;
          tallGrass[ny]![nx] = -1;
          isTallGrass[ny]![nx] = false;
          ground[ny]![nx] = OW_TILES.STONE_FLOOR;
        }
      }
    }
    const altarTiles =
      b.dexId === 144
        ? [EX_TILES.ALTAR_FROST_TL, EX_TILES.ALTAR_FROST_TR, EX_TILES.ALTAR_FROST_BL, EX_TILES.ALTAR_FROST_BR]
        : b.dexId === 145
          ? [EX_TILES.ALTAR_THUNDER_TL, EX_TILES.ALTAR_THUNDER_TR, EX_TILES.ALTAR_THUNDER_BL, EX_TILES.ALTAR_THUNDER_BR]
          : b.dexId === 146
            ? [EX_TILES.ALTAR_FLAME_TL, EX_TILES.ALTAR_FLAME_TR, EX_TILES.ALTAR_FLAME_BL, EX_TILES.ALTAR_FLAME_BR]
            : [EX_TILES.ALTAR_MEWTWO_TL, EX_TILES.ALTAR_MEWTWO_TR, EX_TILES.ALTAR_MEWTWO_BL, EX_TILES.ALTAR_MEWTWO_BR];

    props[b.y]![b.x] = EX_OFFSET + altarTiles[0]!;
    props[b.y]![b.x + 1] = EX_OFFSET + altarTiles[1]!;
    props[b.y + 1]![b.x] = EX_OFFSET + altarTiles[2]!;
    props[b.y + 1]![b.x + 1] = EX_OFFSET + altarTiles[3]!;
    blocked[b.y]![b.x] = true;
    blocked[b.y]![b.x + 1] = true;
    blocked[b.y + 1]![b.x] = true;
    blocked[b.y + 1]![b.x + 1] = true;

    return {
      bossId: `boss_${b.dexId}_${i}`,
      dexId: b.dexId,
      zoneId: b.zoneId,
      x: b.x,
      y: b.y,
      requiredKeyItemId,
    };
  });

  // Clamp outer 1-tile map border
  for (let x = 0; x < W; x++) {
    blocked[0]![x] = true;
    blocked[H - 1]![x] = true;
  }
  for (let y = 0; y < H; y++) {
    blocked[y]![0] = true;
    blocked[y]![W - 1] = true;
  }

  return {
    width: W,
    height: H,
    spawnTile: { x: 20, y: 102 },
    zones: [...RAID_ZONES],
    ground,
    water,
    ledge,
    tallGrass,
    props,
    canopy,
    blocked,
    ledgeDir,
    isTallGrass,
    patrolSpawns,
    bossSpawns,
    lootPoints,
    extractionPoints,
    shortcuts,
  };
}
