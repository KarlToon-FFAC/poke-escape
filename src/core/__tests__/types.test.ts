import { describe, expect, it } from 'vitest';
import {
  COMMAND_COUNTDOWN_MS,
  ENGAGE_RADIUS_PX,
  HIDEOUT_DECOR_IDS,
  HIDEOUT_FACILITY_IDS,
  HIDEOUT_MERCHANT_IDS,
  HIDEOUT_PAVING_IDS,
  SAVE_SCHEMA_VERSION,
  type HideoutBuildingFootprint,
  type HideoutPlacement,
  type HideoutState,
  type SaveData,
} from '../types';

describe('shared core contracts', () => {
  it('locks encounter constants used by the battle state machine', () => {
    expect(ENGAGE_RADIUS_PX).toBe(96);
    expect(COMMAND_COUNTDOWN_MS).toBe(20_000);
  });

  it('persists hideout grid placements, pavings, and unlocks in SaveData', () => {
    const facility: HideoutPlacement = {
      buildingId: 'pokemon_center',
      tileX: 4,
      tileY: 6,
      level: 1,
    };
    const paving: HideoutPlacement = {
      buildingId: 'paving_stone',
      tileX: 5,
      tileY: 6,
      level: 1,
    };
    const statue: HideoutPlacement = {
      buildingId: 'statue_mewtwo',
      tileX: 8,
      tileY: 3,
      level: 1,
    };
    const footprint: HideoutBuildingFootprint = {
      buildingId: 'paving_wood',
      category: 'paving',
      widthTiles: 1,
      heightTiles: 1,
      doorOffsetX: 0,
      doorOffsetY: 0,
      layer: 'ground',
      walkable: true,
      collides: false,
    };
    const hideout: HideoutState = {
      placements: [facility, statue],
      pavings: [paving],
      unlockedBuildingIds: ['pokemon_center', 'merchant_akai', 'paving_stone', 'statue_articuno'],
    };
    const save: SaveData = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      updatedAt: 0,
      profileId: 'local',
      checksum: 'test',
      payload: {
        stash: [],
        party: [],
        pcBox: [],
        hideout,
        pokedexSeen: [],
        pokedexCaught: [],
        extractionScoreBest: 0,
        settings: { volume: 1, touchScale: 1, fastBattleAnim: false },
      },
    };

    expect(HIDEOUT_FACILITY_IDS).toHaveLength(6);
    expect(HIDEOUT_MERCHANT_IDS).toHaveLength(4);
    expect(HIDEOUT_PAVING_IDS).toEqual(['paving_stone', 'paving_wood']);
    expect(HIDEOUT_DECOR_IDS).toHaveLength(10);
    expect(footprint.layer).toBe('ground');
    expect(footprint.walkable).toBe(true);
    expect(save.payload.hideout.placements.map((p) => p.buildingId)).toContain('pokemon_center');
    expect(save.payload.hideout.pavings[0]?.buildingId).toBe('paving_stone');
  });
});
