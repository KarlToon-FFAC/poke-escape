import { describe, expect, it } from 'vitest';
import {
  addItemToPlacements,
  advancePartyEggsOnExtraction,
  ALL_31_IVS,
  barterWithMerchant,
  breedPokemon,
  buyFromMerchant,
  calculateExtractionScore,
  claimBankruptcyRescue,
  claimQuestReward,
  countItemInPlacements,
  createInitialHideoutState,
  createMemoryStorage,
  createSeededRng,
  generateWildPokemon,
  loadGameData,
  MAIN_QUESTS,
  placeBuilding,
  RESCUE_COOLDOWN_MS,
  saveGameData,
  sellToMerchant,
  unlockBuilding,
  updateQuestProgress,
  type GridItemPlacement,
  type PokemonInstance,
} from '../index';

describe('Economy, 4 merchants, Temtem breeding, anti-run-through eggs, rescue & save persistence', () => {
  it('matches all 4 GAME_DESIGN.md §2.7 extraction score scenarios and enforces caps', () => {
    // Run-through: 1 zone (+40) + 2 normal chests (+30) = 70
    const runThrough = calculateExtractionScore({
      exploredZoneIds: ['z1'], defeatedNormalCount: 0, defeatedEliteCount: 0, defeatedBossCount: 0,
      capturedNormalCount: 0, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 30, rescuedCaseCount: 0,
    });
    expect(runThrough.totalScore).toBe(70);
    expect(runThrough.extractionTier).toBe('RunThrough');

    // ValidBasic: 2 zones (+80) + 4 normal (+100) + loot (+80) + 1 catch (+45) = 305
    const basic = calculateExtractionScore({
      exploredZoneIds: ['z1', 'z2'], defeatedNormalCount: 4, defeatedEliteCount: 0, defeatedBossCount: 0,
      capturedNormalCount: 1, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 80, rescuedCaseCount: 0,
    });
    expect(basic.totalScore).toBe(305);
    expect(basic.extractionTier).toBe('ValidBasic');

    // ValidHigh: 3 zones (+120) + 2 elite (+140) + 3 normal (+75) + loot (+145) + 1 highV (+90) + 1 catch (+45) = 615
    const high = calculateExtractionScore({
      exploredZoneIds: ['z1', 'z2', 'z3'], defeatedNormalCount: 3, defeatedEliteCount: 2, defeatedBossCount: 0,
      capturedNormalCount: 1, capturedRareHighIvCount: 1, capturedShinyCount: 0, lootScore: 145, rescuedCaseCount: 0,
    });
    expect(high.totalScore).toBe(615);
    expect(high.extractionTier).toBe('ValidHigh');

    // ValidMaster: 4 zones (+160) + 1 boss (+180) + 2 elite (+140) + loot (+150) + 1 shiny (+200) + 1 rescue (+250) = 1080
    const master = calculateExtractionScore({
      exploredZoneIds: ['z1', 'z2', 'z3', 'z4'], defeatedNormalCount: 0, defeatedEliteCount: 2, defeatedBossCount: 1,
      capturedNormalCount: 0, capturedRareHighIvCount: 0, capturedShinyCount: 1, lootScore: 150, rescuedCaseCount: 1,
    });
    expect(master.totalScore).toBe(1080);
    expect(master.extractionTier).toBe('ValidMaster');
  });

  it('enforces 4 merchants trust tiers, preferred sell bonus, and bans pure-gold gene purchases', () => {
    const hideout = createInitialHideoutState();
    unlockBuilding(hideout, 'merchant_mei');
    unlockBuilding(hideout, 'merchant_lin');
    placeBuilding(hideout, { buildingId: 'merchant_akai', tileX: 12, tileY: 4, level: 1 });
    placeBuilding(hideout, { buildingId: 'merchant_mei', tileX: 16, tileY: 4, level: 1 });
    placeBuilding(hideout, { buildingId: 'merchant_lin', tileX: 20, tileY: 4, level: 1 });

    const stash: GridItemPlacement[] = [];
    // Akai Lv.1 sells poke_ball, rejects great_ball (Lv.2)
    const buyOk = buyFromMerchant({
      hideoutState: hideout, merchantId: 'merchant_akai', trustPoints: 0, itemId: 'poke_ball', quantity: 2, gold: 1000, stashItems: stash,
    });
    expect(buyOk.ok).toBe(true);
    expect(buyOk.remainingGold).toBe(600);

    const buyLocked = buyFromMerchant({
      hideoutState: hideout, merchantId: 'merchant_akai', trustPoints: 0, itemId: 'great_ball', quantity: 1, gold: 1000, stashItems: stash,
    });
    expect(buyLocked.reason).toBe('TRUST_LEVEL_TOO_LOW');

    // Mei gives +20% preferred bonus on Nugget (3000 -> 3600)
    addItemToPlacements(stash, 'nugget', 1);
    const sold = sellToMerchant({
      hideoutState: hideout, merchantId: 'merchant_mei', itemId: 'nugget', quantity: 1, stashItems: stash,
    });
    expect(sold.ok).toBe(true);
    expect(sold.goldEarned).toBe(3600);

    // Strictly forbids pure-gold purchase of gene_catalyst
    const forbid = buyFromMerchant({
      hideoutState: hideout, merchantId: 'merchant_lin', trustPoints: 2000, itemId: 'gene_catalyst', quantity: 1, gold: 99999, stashItems: stash,
    });
    expect(forbid.ok).toBe(false);
    expect(forbid.reason).toBe('GOLD_PURCHASE_FORBIDDEN');

    // Dr. Lin barter works with mat_gene_sample x2
    addItemToPlacements(stash, 'mat_gene_sample', 2);
    const bartered = barterWithMerchant({
      hideoutState: hideout, merchantId: 'merchant_lin', trustPoints: 0, itemId: 'gene_catalyst', stashItems: stash,
    });
    expect(bartered.ok).toBe(true);
    expect(countItemInPlacements(stash, 'gene_catalyst')).toBe(1);
  });

  it('enforces Temtem fertility decay, blocks Legendary/rescue breeding, and anti-run-through egg hatching', () => {
    const stash: GridItemPlacement[] = [];
    addItemToPlacements(stash, 'gene_catalyst', 2);

    const father = {
      pokemon: generateWildPokemon({ dexId: 25, level: 30, forcedIvs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }, rng: createSeededRng(1) }).pokemon,
      fertility: 4,
    };
    const mother = {
      pokemon: generateWildPokemon({ dexId: 25, level: 30, forcedIvs: { hp: 22, atk: 22, def: 22, spa: 22, spd: 22, spe: 22 }, rng: createSeededRng(2) }).pokemon,
      fertility: 3,
    };

    const res = breedPokemon({ father, mother, stashItems: stash, rng: createSeededRng(9) });
    expect(res.ok).toBe(true);
    expect(father.fertility).toBe(3);
    expect(mother.fertility).toBe(2);
    expect(res.egg!.childFertility).toBe(2); // min(4, 3) - 1 = 2
    expect(res.egg!.safePocketForbidden).toBe(true);
    expect(res.egg!.requiredScore).toBe(300);
    expect(res.egg!.requiredExtractions).toBe(2);

    // Legendary cannot breed
    const mewtwo = { pokemon: generateWildPokemon({ dexId: 150, level: 55, forcedIvs: ALL_31_IVS }).pokemon, fertility: 0 };
    expect(breedPokemon({ father: mewtwo, mother, stashItems: stash }).reason).toBe('LEGENDARY_NON_BREEDABLE');

    // RunThrough (<300) does NOT advance egg
    const runThrough = calculateExtractionScore({
      exploredZoneIds: ['z1'], defeatedNormalCount: 0, defeatedEliteCount: 0, defeatedBossCount: 0,
      capturedNormalCount: 0, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 50, rescuedCaseCount: 0,
    });
    let step = advancePartyEggsOnExtraction([res.egg!], runThrough);
    expect(step.hatched).toHaveLength(0);
    expect(step.remainingEggs[0]!.completedExtractions).toBe(0);

    // Two ValidBasic (>=300) extractions hatch the Normal egg
    const valid = calculateExtractionScore({
      exploredZoneIds: ['z1', 'z2'], defeatedNormalCount: 5, defeatedEliteCount: 1, defeatedBossCount: 0,
      capturedNormalCount: 1, capturedRareHighIvCount: 0, capturedShinyCount: 0, lootScore: 50, rescuedCaseCount: 0,
    });
    step = advancePartyEggsOnExtraction(step.remainingEggs, valid);
    expect(step.hatched).toHaveLength(0);
    expect(step.remainingEggs[0]!.completedExtractions).toBe(1);

    step = advancePartyEggsOnExtraction(step.remainingEggs, valid);
    expect(step.hatched).toHaveLength(1);
    expect(step.hatched[0]!.fertility).toBe(2);
  });

  it('tracks main quests, enforces bankruptcy rescue cooldown, and validates SaveData persistence', () => {
    const stash: GridItemPlacement[] = [];
    const q04 = MAIN_QUESTS.find((q) => q.questId === 'Q04')!;
    let prog = { questId: 'Q04', currentCount: 0, completed: false, claimed: false };
    prog = updateQuestProgress(prog, q04, 1);
    const claim = claimQuestReward(prog, q04, stash);
    expect(claim.ok).toBe(true);
    expect(claim.safePocketUpgradeTo).toEqual({ width: 3, height: 1 });

    // Bankruptcy rescue
    const party: PokemonInstance[] = [];
    const rescue1 = claimBankruptcyRescue({
      choiceDexId: 19, party, pcBox: [], stashItems: stash, gold: 100, lastRescueAtMs: null, nowMs: 1_000_000,
    });
    expect(rescue1.ok).toBe(true);
    expect(rescue1.fertility).toBe(0);
    expect(rescue1.rescuePokemon?.ivs.hp).toBe(8);
    expect(countItemInPlacements(stash, 'poke_ball')).toBeGreaterThanOrEqual(5);

    // Cooldown prevents immediate second rescue even if party cleared again
    party.length = 0;
    const rescue2 = claimBankruptcyRescue({
      choiceDexId: 16, party, pcBox: [], stashItems: stash, gold: 0, lastRescueAtMs: 1_000_000, nowMs: 1_000_000 + RESCUE_COOLDOWN_MS - 1000,
    });
    expect(rescue2.ok).toBe(false);
    expect(rescue2.reason).toBe('RESCUE_COOLDOWN_ACTIVE');

    // SaveData persistence & tamper check
    const storage = createMemoryStorage();
    const saved = saveGameData(
      {
        updatedAt: 12345,
        profileId: 'chelsea_local',
        payload: {
          stash,
          party: [],
          pcBox: [],
          hideout: createInitialHideoutState(),
          pokedexSeen: [19, 25],
          pokedexCaught: [19],
          extractionScoreBest: 1080,
          settings: { volume: 0.8, touchScale: 1, fastBattleAnim: true },
        },
      },
      storage,
    );
    const loaded = loadGameData(storage);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.checksum).toBe(saved.checksum);
      expect(loaded.data.payload.extractionScoreBest).toBe(1080);
    }

    // Tamper checksum detection
    storage.setItem('poke_escape_save_v1', JSON.stringify({ ...saved, checksum: 'deadbeef' }));
    const tampered = loadGameData(storage);
    expect(tampered).toEqual({ ok: false, reason: 'CHECKSUM_MISMATCH' });
  });
});
