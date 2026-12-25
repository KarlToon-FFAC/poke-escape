import { describe, expect, it } from 'vitest';
import { BOSS_KEY_BY_SPECIES, CUIYE_LEAF_BAY } from '../../core/types';
import { PMD_SPECIES, parsePmdAnimXml, vectorToPmdDirection } from '../assets/pmdRegistry';
import { BUILDABLE_RECT, canPlaceHideoutItem } from '../maps/hideoutMapData';
import { generateRaidMap } from '../maps/raidMapGenerator';
import { createDefaultHideoutState } from '../state/gameStore';
import { HIDEOUT_CATALOG } from '../state/hideoutCatalog';

describe('PMD SpriteCollab registry & AnimData.xml parser', () => {
  it('registers all 42 MVP Gen 1 species (+4 legacy = 46) including Abra line & 4 Legendary Bosses', () => {
    expect(PMD_SPECIES.length).toBe(46);
    expect(PMD_SPECIES.some((s) => s.dexId === 63)).toBe(true);
    expect(PMD_SPECIES.some((s) => s.dexId === 64)).toBe(true);
    expect(PMD_SPECIES.some((s) => s.dexId === 65)).toBe(true);
    const bossIds = PMD_SPECIES.filter((s) => s.isBoss).map((s) => s.dexId);
    expect(bossIds).toEqual([144, 145, 146, 150]);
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
