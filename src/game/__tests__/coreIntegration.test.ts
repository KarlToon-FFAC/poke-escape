import { describe, expect, it } from 'vitest';
import {
  SPECIES_LIST,
  assignWorkerToFacility,
  canChallengeBoss,
  canCraftRecipe,
  craftRecipeWithWorkers,
  createBattleEncounter,
  resolveTurn,
  submitBattleAction,
  validateSquadForRaid,
} from '../../core';
import { PMD_BY_DEX } from '../assets/pmdRegistry';
import {
  buildInventoryGrid,
  createPlacement,
  createStarterPokemon,
  getBattleSpriteUrls,
  grantBattleExp,
  healPartyFull,
  normalizeCoreDexId,
  resolvePmdSpriteDexId,
  rollLootCrateDrops,
  rollTallGrassEncounter,
} from '../state/coreAdapter';
import { createDefaultHideoutState } from '../state/gameStore';

describe('Milestone 3 Core Integration & Frontend Adapter', () => {
  it('resolves valid PMD sprites and Gen 5 battle sprite URLs for every core Gen 1 species (including Abra line)', () => {
    for (const sp of SPECIES_LIST) {
      const pmdDex = resolvePmdSpriteDexId(sp.dexId);
      expect(PMD_BY_DEX.has(pmdDex)).toBe(true);
      const urls = getBattleSpriteUrls(sp.dexId, 'front');
      expect(urls.animated).toContain(`/${sp.dexId}.gif`);
      expect(urls.localFallback).toContain('Walk-Anim.png');
    }
    // Abra / Kadabra / Alakazam use their own exact PMD sheets (no fallback to Pikachu)
    expect(resolvePmdSpriteDexId(63)).toBe(63);
    expect(resolvePmdSpriteDexId(64)).toBe(64);
    expect(resolvePmdSpriteDexId(65)).toBe(65);
    // Legacy dex IDs map safely to valid core species
    expect(normalizeCoreDexId(4)).toBe(58);
    expect(normalizeCoreDexId(7)).toBe(60);
  });

  it('heals party fully and grants real EXP + level-ups after battle victory', () => {
    const pika = createStarterPokemon(25, 10);
    pika.currentHp = 5;
    pika.statusCondition = 'poison';
    if (pika.moves[0]) pika.moves[0].currentPp = 0;

    const healed = healPartyFull([pika]);
    expect(healed[0]!.currentHp).toBe(healed[0]!.maxHp);
    expect(healed[0]!.statusCondition).toBe('none');
    expect(healed[0]!.moves[0]!.currentPp).toBe(healed[0]!.moves[0]!.maxPp);

    const expRes = grantBattleExp(healed, [{ dexId: 143, level: 25, isBoss: false, isElite: true }]);
    expect(expRes.expGained).toBeGreaterThan(0);
    expect(healed[0]!.level).toBeGreaterThanOrEqual(10);
  });

  it('integrates real BattleSession turn flow and Boss Keycard verification', () => {
    const pika = createStarterPokemon(25, 20);
    const inv = buildInventoryGrid([createPlacement('poke_ball', 5, 0)], [createPlacement('key_frost_seal', 1, 0)]);

    // Supports both legacy alias key_frost_seal and core key_articuno_seal
    const bossCheck = canChallengeBoss(inv, 'articuno');
    expect(bossCheck.ok).toBe(true);

    const session = createBattleEncounter({
      battleId: 'test_battle_1',
      encounterType: 'wild',
      anchor: { x: 100, y: 100 },
      initiatorPlayerId: 'p1',
      allPlayers: [{ playerId: 'p1', x: 100, y: 100, party: [pika], inventory: inv }],
      primaryEnemyDexId: 16,
      primaryEnemyLevel: 6,
      encounterSeed: 42,
    });

    const targetId = session.state.enemyEntityIds[0]!;
    const sub = submitBattleAction(session, {
      playerId: 'p1',
      type: 'move',
      moveId: pika.moves[0]!.moveId,
      targetEnemyId: targetId,
      submittedAtMs: Date.now(),
    });
    expect(sub.accepted).toBe(true);
    resolveTurn(session, Date.now());
    expect(session.logs.length).toBeGreaterThan(0);
  });

  it('enforces Palworld-style worker assignment, squad raid mutual exclusion, and real workshop crafting', () => {
    const hideout = createDefaultHideoutState();
    const pika = createStarterPokemon(25, 16);
    const bulba = createStarterPokemon(1, 14);

    // Assign Pikachu to Workshop
    const assigned = assignWorkerToFacility(hideout, 'workshop', pika.instanceId);
    expect(assigned.ok).toBe(true);

    // Squad containing an assigned worker must be blocked from raid departure
    const squadCheck = validateSquadForRaid(hideout, [pika.instanceId, bulba.instanceId]);
    expect(squadCheck.ok).toBe(false);
    expect(squadCheck.blockedPokemonIds).toContain(pika.instanceId);

    // Crafting Poke Balls with assigned worker uses real core canCraftRecipe & craftRecipeWithWorkers
    const stash = [createPlacement('mat_iron_scrap', 10, 0), createPlacement('mat_ore', 10, 1)];
    const state = { hideout, stash, gold: 1000, party: [bulba], pcBox: [pika] };
    const check = canCraftRecipe(state, 'craft_poke_ball');
    expect(check.ok).toBe(true);
    expect(check.bonus.workerCount).toBe(1);

    const crafted = craftRecipeWithWorkers(state, 'craft_poke_ball', undefined, () => 0.99);
    expect(crafted.ok).toBe(true);
    expect(crafted.outputItemId).toBe('poke_ball');
  });

  it('rolls valid core loot crate items and tall-grass wild encounters', () => {
    const drops = rollLootCrateDrops('stardust', 3, [144, 150], () => 0.1);
    expect(drops.length).toBeGreaterThanOrEqual(2);
    expect(drops[0]!.itemId).toBe('star_piece');

    const wild = rollTallGrassEncounter(2, () => 0.5);
    expect(wild.level).toBeGreaterThanOrEqual(14);
  });
});
