// Minimal ambient declarations so tsc --noEmit passes without @types/node
interface NodeFsLike {
  existsSync(path: string): boolean;
  statSync(path: string): { size: number };
  readFileSync(path: string): Uint8Array;
  readFileSync(path: string, encoding: 'utf8'): string;
}
interface NodePathLike {
  join(...paths: string[]): string;
  resolve(...paths: string[]): string;
}
const nodeFsModule = 'node:fs';
const nodePathModule = 'node:path';
const getProcessCwd = (): string =>
  (globalThis as unknown as { process?: { cwd?: () => string } }).process?.cwd?.() ?? '.';

import { describe, expect, it } from 'vitest';
import { BOSS_KEY_BY_SPECIES, CUIYE_LEAF_BAY } from '../../core/types';
import { PMD_BY_DEX, PMD_PRELOAD_SPECIES, PMD_SPECIES, getGenerationDir, parsePmdAnimXml, pmdFootOriginY, vectorToPmdDirection } from '../assets/pmdRegistry';
import { BUILDABLE_RECT, canPlaceHideoutItem } from '../maps/hideoutMapData';
import { generateRaidMap } from '../maps/raidMapGenerator';
import { createDefaultHideoutState } from '../state/gameStore';
import { HIDEOUT_CATALOG } from '../state/hideoutCatalog';

describe('PMD SpriteCollab registry & AnimData.xml parser', () => {
  it('registers all 151 Gen 1 species (0001-0151) plus Gen 2-5 library (635 total) with Gen 1 preload cap', () => {
    expect(PMD_PRELOAD_SPECIES.length).toBe(151);
    expect(PMD_SPECIES.length).toBeGreaterThanOrEqual(635);
    expect(getGenerationDir(1)).toBe('gen1');
    expect(getGenerationDir(152)).toBe('gen2');
    expect(getGenerationDir(252)).toBe('gen3');
    expect(getGenerationDir(387)).toBe('gen4');
    expect(getGenerationDir(494)).toBe('gen5');
    expect(PMD_SPECIES.some((s) => s.dexId === 63)).toBe(true);
    expect(PMD_SPECIES.some((s) => s.dexId === 64)).toBe(true);
    expect(PMD_SPECIES.some((s) => s.dexId === 65)).toBe(true);
    const bossIds = PMD_SPECIES.filter((s) => s.isBoss).map((s) => s.dexId);
    expect(bossIds).toEqual([144, 145, 146, 150]);
  });

  it('covers every Gen 1 national dex id 1..151 exactly once, in order, with a 4-digit paddedId', () => {
    const gen1Ids = PMD_SPECIES.filter((s) => s.dexId <= 151).map((s) => s.dexId);
    expect(gen1Ids).toEqual(Array.from({ length: 151 }, (_, i) => i + 1));
    for (const sp of PMD_SPECIES) {
      expect(sp.paddedId).toBe(String(sp.dexId).padStart(4, '0'));
      expect(PMD_BY_DEX.get(sp.dexId)).toBe(sp);
    }
    // Starter lines explicitly requested by Chelsea
    for (const id of [1, 4, 5, 6, 7, 8, 9, 152, 258, 384, 448, 495]) expect(PMD_BY_DEX.has(id)).toBe(true);
    expect(PMD_BY_DEX.get(4)?.cnName).toBe('小火龙');
    expect(PMD_BY_DEX.get(7)?.cnName).toBe('杰尼龟');
  });

  it('has a valid local Walk-Anim.png + AnimData.xml in gen{1..5}/ for all registered species and a sane footOriginY in (0, 1]', async () => {
    const fs = (await import(/* @vite-ignore */ nodeFsModule)) as NodeFsLike;
    const path = (await import(/* @vite-ignore */ nodePathModule)) as NodePathLike;
    const root = path.resolve(getProcessCwd(), 'public/assets/pmd');
    for (const sp of PMD_SPECIES) {
      const genDir = getGenerationDir(sp.dexId);
      const png = path.join(root, genDir, sp.paddedId, 'Walk-Anim.png');
      const xml = path.join(root, genDir, sp.paddedId, 'AnimData.xml');
      expect(fs.existsSync(png), `${sp.paddedId}/Walk-Anim.png`).toBe(true);
      expect(fs.existsSync(xml), `${sp.paddedId}/AnimData.xml`).toBe(true);
      expect(fs.statSync(png).size).toBeGreaterThan(0);
      const bytes = fs.readFileSync(png);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      // PNG IHDR width/height must match the registered Walk frame grid
      const width = view.getUint32(16);
      const height = view.getUint32(20);
      expect(width).toBe(sp.walkFrameWidth * sp.walkFramesPerRow);
      expect(height % sp.walkFrameHeight).toBe(0);
      const parsed = parsePmdAnimXml(fs.readFileSync(xml, 'utf8'), 'Walk');
      expect(parsed?.frameWidth).toBe(sp.walkFrameWidth);
      expect(parsed?.frameHeight).toBe(sp.walkFrameHeight);
      expect(parsed?.durations.length).toBe(sp.walkFramesPerRow);

      expect(sp.footBottomRow).toBeGreaterThanOrEqual(0);
      expect(sp.footBottomRow).toBeLessThan(sp.walkFrameHeight);
      expect(sp.footOriginY).toBeGreaterThan(0);
      expect(sp.footOriginY).toBeLessThanOrEqual(1);
      expect(Math.abs(sp.footOriginY - (sp.footBottomRow + 1) / sp.walkFrameHeight)).toBeLessThanOrEqual(0.0001);
      expect(pmdFootOriginY(sp.dexId)).toBe(sp.footOriginY);
    }
  });

  it('keeps the curated grounding of the previously registered species (incl. Articuno & Moltres body bottoms)', () => {
    expect(PMD_BY_DEX.get(144)?.footBottomRow).toBe(43);
    expect(PMD_BY_DEX.get(146)?.footBottomRow).toBe(45);
    expect(PMD_BY_DEX.get(25)?.footOriginY).toBe(0.65);
    expect(PMD_BY_DEX.get(74)?.footOriginY).toBe(0.6562);
  });

  it('parses PMD AnimData.xml format for Pikachu (0025) and Mewtwo (0150)', () => {
    const pikaXml = `<AnimData><Anims><Anim><Name>Walk</Name><FrameWidth>32</FrameWidth><FrameHeight>40</FrameHeight><Durations><Duration>8</Duration><Duration>8</Duration><Duration>8</Duration><Duration>8</Duration></Durations></Anim></Anims></AnimData>`;
    const pikaWalk = parsePmdAnimXml(pikaXml, 'Walk');
    expect(pikaWalk).not.toBeNull();
    expect(pikaWalk?.frameWidth).toBe(32);
    expect(pikaWalk?.frameHeight).toBe(40);
    expect(pikaWalk?.durations.length).toBe(4);

    const mewtwoXml = `<AnimData><Anims><Anim><Name>Walk</Name><FrameWidth>48</FrameWidth><FrameHeight>56</FrameHeight><Durations><Duration>6</Duration><Duration>6</Duration><Duration>6</Duration><Duration>6</Duration><Duration>6</Duration><Duration>6</Duration></Durations></Anim></Anims></AnimData>`;
    const mewtwoWalk = parsePmdAnimXml(mewtwoXml, 'Walk');
    expect(mewtwoWalk?.frameWidth).toBe(48);
    expect(mewtwoWalk?.frameHeight).toBe(56);
    expect(mewtwoWalk?.durations.length).toBe(6);
  });

  it('maps movement vectors to 8 PMD directions', () => {
    expect(vectorToPmdDirection(0, 1)).toBe('down');
    expect(vectorToPmdDirection(1, 0)).toBe('right');
    expect(vectorToPmdDirection(-1, -1)).toBe('up-left');
  });
});

describe('Hideout catalog & grid build validation', () => {
  it('contains 6 facilities, 4 merchants, 2 pavings, and 10 decorations', () => {
    expect(HIDEOUT_CATALOG.filter((c) => c.category === 'facility')).toHaveLength(6);
    expect(HIDEOUT_CATALOG.filter((c) => c.category === 'merchant')).toHaveLength(4);
    expect(HIDEOUT_CATALOG.filter((c) => c.category === 'paving')).toHaveLength(2);
    expect(HIDEOUT_CATALOG.filter((c) => c.category === 'decor')).toHaveLength(10);
  });

  it('validates buildable bounds, overlap rejection, and non-colliding pavings', () => {
    const hideout = createDefaultHideoutState();
    // Outside buildable rect -> rejected
    expect(canPlaceHideoutItem(hideout, 'decor_lamp', 2, 2)).toBe(false);
    // Overlapping default pokemon_center at (14, 11) 3x3 -> rejected for decor
    expect(canPlaceHideoutItem(hideout, 'decor_lamp', 15, 12)).toBe(false);
    // Paving can be placed freely inside buildable rect
    expect(canPlaceHideoutItem(hideout, 'paving_stone', BUILDABLE_RECT.x, BUILDABLE_RECT.y)).toBe(true);
    // Empty corner inside buildable rect -> accepted
    expect(canPlaceHideoutItem(hideout, 'statue_mewtwo', BUILDABLE_RECT.x + 1, BUILDABLE_RECT.y + 1)).toBe(true);
  });
});

describe('RaidScene 160x120 Emerald Leaf Bay generator', () => {
  it('builds a 6-layer 160x120 map with ledges, tall grass, 3 extractions, and 2 keyed Bosses', () => {
    const map = generateRaidMap(123456);
    expect(map.width).toBe(CUIYE_LEAF_BAY.widthTiles);
    expect(map.height).toBe(CUIYE_LEAF_BAY.heightTiles);
    expect(map.ground.length).toBe(120);
    expect(map.ground[0]?.length).toBe(160);

    expect(map.extractionPoints).toHaveLength(3);
    expect(map.lootPoints.length).toBeGreaterThanOrEqual(20);
    expect(map.patrolSpawns.length).toBeGreaterThanOrEqual(18);
    expect(map.bossSpawns).toHaveLength(2);

    for (const boss of map.bossSpawns) {
      expect(boss.requiredKeyItemId).toBe(BOSS_KEY_BY_SPECIES[boss.dexId]);
    }

    // Verify ledges, tall grass, and overhead canopies are populated
    const ledgeCount = map.ledgeDir.flat().filter(Boolean).length;
    const grassCount = map.isTallGrass.flat().filter(Boolean).length;
    const canopyCount = map.canopy.flat().filter((v) => v >= 0).length;
    expect(ledgeCount).toBeGreaterThan(30);
    expect(grassCount).toBeGreaterThan(300);
    expect(canopyCount).toBeGreaterThan(100);
  });
});
