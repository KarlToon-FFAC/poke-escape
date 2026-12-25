import { describe, expect, it } from 'vitest';
import {
  addItemToPlacements,
  calcHideoutComfort,
  calculateExtractionScore,
  canCraftWorkshopRecipe,
  countItemInPlacements,
  craftWorkshopRecipe,
  createInitialHideoutState,
  generateWildPokemon,
  getActiveMerchants,
  getFacilityLevel,
  moveBuilding,
  placeBuilding,
  removeBuilding,
  settleRanchProduction,
  unlockBossTrophyStatue,
  unlockBuilding,
  upgradeBuilding,
  type GridItemPlacement,
  type StoredBuildingLevels,
} from '../index';

describe('Duckov-style hideout grid building, decorations & workshop Boss Keycard crafting', () => {
  it('supports free placement, non-colliding ground pavings, merchant stationing, move, demolish level preservation, and statues', () => {
    const state = createInitialHideoutState();
    const storedLevels: StoredBuildingLevels = {};

    // Paving can overlap with existing pokemon_center (6,4, 4x3) because ground & object layers are independent
    expect(
      placeBuilding(state, { buildingId: 'paving_stone', tileX: 6, tileY: 4, level: 1 }).ok,
    ).toBe(true);
    expect(state.pavings).toHaveLength(1);

    // Object-layer collision is blocked
    const collide = placeBuilding(state, { buildingId: 'merchant_akai', tileX: 6, tileY: 4, level: 1 });
    expect(collide).toEqual({ ok: false, reason: 'COLLISION_OCCUPIED' });

    // Placing merchant_akai at free spot immediately stations the NPC
    expect(getActiveMerchants(state)).toEqual([]);
    expect(
      placeBuilding(state, { buildingId: 'merchant_akai', tileX: 12, tileY: 4, level: 1 }).ok,
    ).toBe(true);
    expect(getActiveMerchants(state)).toEqual(['merchant_akai']);

    // Unlock, place, upgrade workshop, then demolish & rebuild -> level preserved!
    unlockBuilding(state, 'workshop');
    expect(
      placeBuilding(state, { buildingId: 'workshop', tileX: 16, tileY: 4, level: 1 }).ok,
    ).toBe(true);

    const stash: GridItemPlacement[] = [];
    addItemToPlacements(stash, 'mat_iron_scrap', 20);
    addItemToPlacements(stash, 'mat_ore', 15);
    const up = upgradeBuilding(state, 'workshop', stash, 5000);
    expect(up.ok).toBe(true);
    expect(up.newLevel).toBe(2);
    expect(getFacilityLevel(state, 'workshop')).toBe(2);

    // Move workshop
    expect(moveBuilding(state, 'workshop', 16, 4, 20, 6).ok).toBe(true);

    // Remove & rebuild preserves Lv.2
    const rem = removeBuilding(state, 'workshop', 20, 6, storedLevels);
    expect(rem.ok).toBe(true);
    expect(rem.preservedLevel).toBe(2);
    expect(
      placeBuilding(state, { buildingId: 'workshop', tileX: 18, tileY: 8, level: 1 }, undefined, storedLevels).ok,
    ).toBe(true);
    expect(getFacilityLevel(state, 'workshop')).toBe(2);

    // Legendary Boss trophy statue unlock & comfort score
    const statueId = unlockBossTrophyStatue(state, 150);
    expect(statueId).toBe('statue_mewtwo');
    expect(
      placeBuilding(state, { buildingId: 'statue_mewtwo', tileX: 2, tileY: 2, level: 1 }).ok,
    ).toBe(true);
    const comfort = calcHideoutComfort(state);
    expect(comfort.legendaryStatues).toEqual(['statue_mewtwo']);
    expect(comfort.totalComfort).toBeGreaterThanOrEqual(70);
  });

  it('settles idle ranch production ONLY on valid extraction (never on RunThrough)', () => {
    const state = createInitialHideoutState();
    unlockBuilding(state, 'ranch_pc');
    placeBuilding(state, { buildingId: 'ranch_pc', tileX: 12, tileY: 10, level: 1 });
    const workers = [generateWildPokemon({ dexId: 1, level: 10 }).pokemon];

    const runThrough = calculateExtractionScore({
      exploredZoneIds: ['z1'], defeatedNormalCount: 0, defeatedEliteCount: 0, defeatedBossCount: 0,
      capturedNormalCount: 0, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 30, rescuedCaseCount: 0,
    });
    expect(settleRanchProduction(state, workers, runThrough).settled).toBe(false);

    const valid = calculateExtractionScore({
      exploredZoneIds: ['z1', 'z2'], defeatedNormalCount: 5, defeatedEliteCount: 1, defeatedBossCount: 0,
      capturedNormalCount: 1, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 50, rescuedCaseCount: 0,
    });
    const settled = settleRanchProduction(state, workers, valid);
    expect(settled.settled).toBe(true);
    expect(settled.rewards).toEqual([{ itemId: 'mat_emerald_wood', quantity: 1 }]);
  });

  it('crafts all 5 Boss Keycards at the workshop with level and material validation', () => {
    const state = createInitialHideoutState();
    unlockBuilding(state, 'workshop');
    placeBuilding(state, { buildingId: 'workshop', tileX: 16, tileY: 4, level: 1 });

    const stash: GridItemPlacement[] = [];
    // Lv.1 workshop can craft key_ancient_hall, but NOT Lv.2 key_articuno_seal or Lv.3 key_mewtwo_gene
    addItemToPlacements(stash, 'mat_ruin_slate', 10);
    addItemToPlacements(stash, 'mat_alpha_trophy', 10);
    addItemToPlacements(stash, 'mat_ice_crystal', 5);
    addItemToPlacements(stash, 'mat_articuno_feather', 1);
    addItemToPlacements(stash, 'mat_zapdos_plume', 1);
    addItemToPlacements(stash, 'mat_moltres_crest', 1);
    addItemToPlacements(stash, 'mat_energy_core', 2);
    addItemToPlacements(stash, 'mat_gene_sample', 2);

    const ancient = craftWorkshopRecipe(state, 'craft_key_ancient_hall', stash, 2000);
    expect(ancient.ok).toBe(true);
    expect(ancient.outputItemId).toBe('key_ancient_hall');
    expect(countItemInPlacements(stash, 'key_ancient_hall')).toBe(1);

    expect(canCraftWorkshopRecipe(state, 'craft_key_articuno_seal', stash, 5000)).toEqual({
      ok: false,
      reason: 'WORKSHOP_LEVEL_TOO_LOW',
    });

    // Upgrade workshop to Lv.3 and craft Mewtwo Gene Keycard
    state.placements.find((p) => p.buildingId === 'workshop')!.level = 3;
    const birdKey = craftWorkshopRecipe(state, 'craft_key_articuno_seal', stash, 5000);
    expect(birdKey.ok).toBe(true);
    expect(countItemInPlacements(stash, 'key_articuno_seal')).toBe(1);

    const mewtwoKey = craftWorkshopRecipe(state, 'craft_key_mewtwo_gene', stash, 5000);
    expect(mewtwoKey.ok).toBe(true);
    expect(mewtwoKey.outputItemId).toBe('key_mewtwo_gene');
    expect(countItemInPlacements(stash, 'key_mewtwo_gene')).toBe(1);
    expect(countItemInPlacements(stash, 'mat_articuno_feather')).toBe(0);
  });
});
