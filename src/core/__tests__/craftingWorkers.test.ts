import { describe, expect, it } from 'vitest';
import type { HideoutState, PokemonInstance, SixStats } from '../types';
import { WORKSHOP_RECIPES_BY_ID, getBaseStatTotal, getSpecies } from '../data';
import { createInitialHideoutState, removeBuilding, unlockBuilding } from '../hideout';
import {
  CRAFTING_BONUS_CAPS,
  assignWorkerToFacility,
  canCraftRecipe,
  craftRecipeWithWorkers,
  evaluateCraftingBonus,
  getAssignedWorkerIds,
  getFacilityWorkerCapacity,
  isPokemonAssignedAsWorker,
  listWorkerGatedRecipes,
  unassignWorkerFromFacility,
  validateSquadForRaid,
  type CraftingState,
} from '../crafting';

function ivs(v: number | Partial<SixStats>): SixStats {
  if (typeof v === 'number') return { hp: v, atk: v, def: v, spa: v, spd: v, spe: v };
  return { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15, ...v };
}

function mon(instanceId: string, dexId: number, iv: number | Partial<SixStats>): PokemonInstance {
  return {
    instanceId,
    dexId,
    level: 30,
    exp: 0,
    ivs: ivs(iv),
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    nature: 'Hardy',
    isShiny: false,
    isAlpha: false,
    currentHp: 50,
    maxHp: 50,
    statusCondition: 'none',
    moves: [],
    heldItemId: null,
    caughtWithBall: null,
    caughtInCurrentRun: false,
  };
}

function hideoutWith(facilities: Partial<Record<string, number>>): HideoutState {
  const state = createInitialHideoutState();
  for (const [id, level] of Object.entries(facilities)) {
    unlockBuilding(state, id as never);
    state.placements.push({ buildingId: id as never, tileX: 10, tileY: 10, level: level ?? 1 });
  }
  return state;
}

function stashOf(entries: Record<string, number>) {
  return Object.entries(entries).map(([itemId, quantity], i) => ({
    uid: `s${i}`,
    itemId,
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    rotated: false,
    quantity,
    safePocketForbidden: false,
  }));
}

describe('facility worker assignment', () => {
  it('capacity scales with level only for production facilities', () => {
    expect(getFacilityWorkerCapacity('workshop', 1)).toBe(1);
    expect(getFacilityWorkerCapacity('workshop', 2)).toBe(2);
    expect(getFacilityWorkerCapacity('ranch_pc', 3)).toBe(3);
    expect(getFacilityWorkerCapacity('training_ground', 5)).toBe(3);
    expect(getFacilityWorkerCapacity('workshop', 0)).toBe(0);
    expect(getFacilityWorkerCapacity('locker', 3)).toBe(0);
    expect(getFacilityWorkerCapacity('pokemon_center', 3)).toBe(0);
  });

  it('assigns, enforces capacity, blocks duplicates across facilities, and unassigns', () => {
    const state = hideoutWith({ workshop: 1, ranch_pc: 2 });
    expect(assignWorkerToFacility(state, 'workshop', 'a').ok).toBe(true);
    const full = assignWorkerToFacility(state, 'workshop', 'b');
    expect(full.ok).toBe(false);
    expect(full.reason).toBe('CAPACITY_FULL');
    expect(full.message).toContain('派驻位已满');

    const dup = assignWorkerToFacility(state, 'ranch_pc', 'a');
    expect(dup.reason).toBe('ASSIGNED_ELSEWHERE');
    expect(dup.message).toContain('工坊');

    expect(assignWorkerToFacility(state, 'ranch_pc', 'b').ok).toBe(true);
    expect(assignWorkerToFacility(state, 'ranch_pc', 'c').ok).toBe(true);
    expect(getAssignedWorkerIds(state)).toEqual(['a', 'b', 'c']);
    expect(getAssignedWorkerIds(state, 'ranch_pc')).toEqual(['b', 'c']);
    expect(state.placements.find((p) => p.buildingId === 'workshop')!.assignedWorkerIds).toEqual(['a']);
    expect(isPokemonAssignedAsWorker(state, 'c')).toBe(true);

    expect(unassignWorkerFromFacility(state, 'workshop', 'a').ok).toBe(true);
    expect(isPokemonAssignedAsWorker(state, 'a')).toBe(false);
    expect(state.placements.find((p) => p.buildingId === 'workshop')!.assignedWorkerIds).toBeUndefined();
    expect(unassignWorkerFromFacility(state, 'workshop', 'a').ok).toBe(false);
  });

  it('rejects non-production or unbuilt facilities with Chinese reasons', () => {
    const state = hideoutWith({ locker: 1 });
    const r1 = assignWorkerToFacility(state, 'locker', 'a');
    expect(r1.reason).toBe('NOT_PRODUCTION_FACILITY');
    const r2 = assignWorkerToFacility(state, 'workshop', 'a');
    expect(r2.reason).toBe('FACILITY_NOT_BUILT');
    expect(r2.message).toContain('尚未建造');
  });

  it('reads legacy placement-only assignedWorkerIds and survives JSON round trip', () => {
    const state = hideoutWith({ workshop: 2 });
    state.placements.find((p) => p.buildingId === 'workshop')!.assignedWorkerIds = ['legacy'];
    expect(getAssignedWorkerIds(state, 'workshop')).toEqual(['legacy']);
    expect(isPokemonAssignedAsWorker(state, 'legacy')).toBe(true);
    expect(assignWorkerToFacility(state, 'workshop', 'new').ok).toBe(true);
    const restored = JSON.parse(JSON.stringify(state)) as HideoutState;
    expect(getAssignedWorkerIds(restored, 'workshop')).toEqual(['legacy', 'new']);
    // Legacy save without any worker fields stays valid.
    const legacy = JSON.parse(JSON.stringify(createInitialHideoutState())) as HideoutState;
    expect(getAssignedWorkerIds(legacy)).toEqual([]);
  });

  it('releases workers when the facility is demolished', () => {
    const state = hideoutWith({ workshop: 1 });
    assignWorkerToFacility(state, 'workshop', 'a');
    const p = state.placements.find((x) => x.buildingId === 'workshop')!;
    expect(removeBuilding(state, 'workshop', p.tileX, p.tileY).ok).toBe(true);
    expect(isPokemonAssignedAsWorker(state, 'a')).toBe(false);
  });

  it('blocks raid deployment of assigned workers (派驻期间不随队出征)', () => {
    const state = hideoutWith({ training_ground: 1 });
    assignWorkerToFacility(state, 'training_ground', 'worker1');
    const bad = validateSquadForRaid(state, ['worker1', 'fighter']);
    expect(bad.ok).toBe(false);
    expect(bad.blockedPokemonIds).toEqual(['worker1']);
    expect(bad.reasons[0]).toContain('派驻期间不能随队出征');
    expect(validateSquadForRaid(state, ['fighter']).ok).toBe(true);
  });
});

describe('evaluateCraftingBonus', () => {
  const plain = WORKSHOP_RECIPES_BY_ID['craft_poke_ball']!;
  const ice = WORKSHOP_RECIPES_BY_ID['craft_key_articuno_seal']!;

  it('shows a dramatic low-IV vs 6V progression and respects caps', () => {
    const low = evaluateCraftingBonus(plain, [mon('l', 20, 8)]);
    const mid = evaluateCraftingBonus(plain, [mon('m', 20, 20)]);
    const six = evaluateCraftingBonus(plain, [mon('s', 20, 31)]);
    expect(low.materialSaveRate).toBeLessThan(mid.materialSaveRate);
    expect(mid.materialSaveRate).toBeLessThan(six.materialSaveRate);
    expect(low.extraYieldCritChance).toBeLessThan(six.extraYieldCritChance);
    expect(six.extraYieldCritChance - low.extraYieldCritChance).toBeGreaterThan(0.2);
    expect(low.speedMultiplier).toBeLessThan(six.speedMultiplier);
    expect(low.qualityBonus).toBe('standard');
    expect(six.qualityBonus).toBe('legendary');
    expect(six.materialSaveRate).toBeLessThanOrEqual(CRAFTING_BONUS_CAPS.materialSaveRate);
    expect(six.materialSaveRate).toBeGreaterThanOrEqual(0.25);
    expect(six.breakdown.some((l) => l.includes('材料节省率'))).toBe(true);
    const none = evaluateCraftingBonus(plain, []);
    expect(none.materialSaveRate).toBe(0);
    expect(none.speedMultiplier).toBe(1);
  });

  it('caps material save at 0.35 and extra yield at 0.40 even with many perfect workers', () => {
    const workers = [mon('a', 131, 31), mon('b', 131, 31), mon('c', 131, 31), mon('d', 131, 31)];
    const b = evaluateCraftingBonus(ice, workers);
    expect(b.materialSaveRate).toBeLessThanOrEqual(0.35);
    expect(b.extraYieldCritChance).toBeLessThanOrEqual(0.4);
    expect(b.speedMultiplier).toBeLessThanOrEqual(2.2);
  });

  it('rewards individual 31V specialties', () => {
    const baseIv = { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 };
    const base = evaluateCraftingBonus(plain, [mon('b', 20, baseIv)]);
    const def = evaluateCraftingBonus(plain, [mon('d', 20, { ...baseIv, def: 31 })]);
    const spd = evaluateCraftingBonus(plain, [mon('e', 20, { ...baseIv, spd: 31 })]);
    const spa = evaluateCraftingBonus(plain, [mon('f', 20, { ...baseIv, spa: 31 })]);
    const atk = evaluateCraftingBonus(plain, [mon('g', 20, { ...baseIv, atk: 31 })]);
    const spe = evaluateCraftingBonus(plain, [mon('h', 20, { ...baseIv, spe: 31 })]);
    expect(def.materialSaveRate).toBeGreaterThan(base.materialSaveRate);
    expect(spd.materialSaveRate).toBeGreaterThan(base.materialSaveRate);
    expect(spa.extraYieldCritChance).toBeGreaterThan(atk.extraYieldCritChance - 0.02);
    expect(spa.extraYieldCritChance).toBeGreaterThan(base.extraYieldCritChance);
    expect(atk.extraYieldCritChance).toBeGreaterThan(base.extraYieldCritChance);
    expect(spe.speedMultiplier).toBeGreaterThan(base.speedMultiplier);
  });

  it('applies type affinity bonus for matching workers', () => {
    const lapras = evaluateCraftingBonus(ice, [mon('l', 131, 25)]); // Water/Ice
    const rattata = evaluateCraftingBonus(ice, [mon('r', 20, 25)]);
    expect(lapras.matchedTypeBonus).toBe(true);
    expect(rattata.matchedTypeBonus).toBe(false);
    expect(lapras.extraYieldCritChance).toBeGreaterThan(rattata.extraYieldCritChance);
    expect(lapras.breakdown.some((l) => l.includes('属性契合加成已生效'))).toBe(true);
  });
});

describe('canCraftRecipe & craftRecipeWithWorkers', () => {
  const legendary: Record<string, { dexId: number; type: string }> = {
    craft_key_articuno_seal: { dexId: 131, type: '冰' },
    craft_key_zapdos_seal: { dexId: 26, type: '电' },
    craft_key_moltres_seal: { dexId: 59, type: '火' },
    craft_key_mewtwo_gene: { dexId: 65, type: '超能力' },
  };

  function fullStash() {
    return stashOf({
      mat_ice_crystal: 10, mat_thunder_crystal: 10, mat_flame_crystal: 10, mat_ruin_slate: 10,
      mat_alpha_trophy: 10, mat_articuno_feather: 3, mat_zapdos_plume: 3, mat_moltres_crest: 3,
      mat_energy_core: 6, mat_gene_sample: 10, mat_iron_scrap: 10, mat_precision_parts: 10,
      mat_ore: 10, mat_emerald_wood: 10, gene_catalyst: 0,
    });
  }

  function ctx(workers: PokemonInstance[], level = 3): CraftingState {
    const hideout = hideoutWith({ workshop: level });
    for (const w of workers) assignWorkerToFacility(hideout, 'workshop', w.instanceId);
    return { hideout, stash: fullStash(), gold: 20000, party: workers.slice(0, 6), pcBox: workers.slice(6) };
  }

  it('every worker-gated recipe is satisfiable by at least one MVP Gen 1 species', () => {
    const gated = listWorkerGatedRecipes().map((r) => r.recipeId).sort();
    expect(gated).toEqual([
      'craft_eject_button', 'craft_gene_catalyst', 'craft_gene_lock_single', 'craft_key_articuno_seal',
      'craft_key_mewtwo_gene', 'craft_key_moltres_seal', 'craft_key_zapdos_seal', 'craft_ultra_ball',
    ]);
    for (const recipe of listWorkerGatedRecipes()) {
      const candidates = [26, 59, 94, 131, 55, 149, 143, 65].map((dex, i) => mon(`c${i}`, dex, 31));
      const state = ctx(candidates);
      const res = canCraftRecipe(state, recipe.recipeId, candidates.map((c) => c.instanceId));
      expect(res.ok, `${recipe.recipeId}: ${res.unmetWorkerRequirements.join(' | ')}`).toBe(true);
    }
    expect(getBaseStatTotal(getSpecies(26).baseStats)).toBe(485);
  });

  it('legendary keycards pass with qualified workers (fallback to assigned workshop workers)', () => {
    for (const [recipeId, q] of Object.entries(legendary)) {
      const state = ctx([mon('w', q.dexId, 31)]);
      const res = canCraftRecipe(state, recipeId);
      expect(res.ok, recipeId).toBe(true);
      expect(res.matchedWorkerIds).toEqual(['w']);
    }
  });

  it('fails with clear Chinese gaps: no worker, wrong type, low BST, insufficient 31V', () => {
    for (const [recipeId, q] of Object.entries(legendary)) {
      const none = canCraftRecipe(ctx([]), recipeId);
      expect(none.ok).toBe(false);
      expect(none.unmetWorkerRequirements.join()).toContain('需要宝可梦参与制作');

      const wrongType = canCraftRecipe(ctx([mon('x', 143, 31)]), recipeId); // Snorlax Normal
      expect(wrongType.ok).toBe(false);
      expect(wrongType.unmetWorkerRequirements.join()).toContain(`属性不符：需要${q.type}系`);

      const lowIv = canCraftRecipe(ctx([mon('y', q.dexId, 10)]), recipeId);
      expect(lowIv.ok).toBe(false);
      expect(lowIv.unmetWorkerRequirements.join()).toContain('项 31V');
    }
    // Pikachu: Electric but Low tier, BST 320
    const pika = canCraftRecipe(ctx([mon('p', 25, 31)]), 'craft_key_zapdos_seal');
    expect(pika.ok).toBe(false);
    expect(pika.unmetWorkerRequirements.join()).toContain('BST 320');
    // Growlithe: Fire but Low tier
    const grow = canCraftRecipe(ctx([mon('g', 58, 31)]), 'craft_key_moltres_seal');
    expect(grow.unmetWorkerRequirements.join()).toContain('低阶');
  });

  it('Mewtwo gene key strictly requires a Psychic-type worker (Alakazam passes, Gengar/Golduck rejected)', () => {
    const threeV = { hp: 31, atk: 31, def: 31, spa: 20, spd: 20, spe: 20 };
    const alakazam = canCraftRecipe(ctx([mon('zam', 65, threeV)]), 'craft_key_mewtwo_gene');
    expect(alakazam.ok, alakazam.unmetWorkerRequirements.join(' | ')).toBe(true);
    expect(alakazam.matchedWorkerIds).toEqual(['zam']);

    const mewtwo = canCraftRecipe(ctx([mon('mew2', 150, 31)]), 'craft_key_mewtwo_gene');
    expect(mewtwo.ok).toBe(true);

    for (const dex of [94, 55]) { // Gengar / Golduck know Psychic but are not Psychic-type
      const res = canCraftRecipe(ctx([mon('g', dex, 31)]), 'craft_key_mewtwo_gene');
      expect(res.ok).toBe(false);
      expect(res.unmetWorkerRequirements.join()).toContain('属性不符：需要超能力系宝可梦');
      expect(res.unmetWorkerRequirements.join()).not.toContain('或掌握');
    }
    // Kadabra is Psychic but Low tier / BST 400 -> rejected
    const kadabra = canCraftRecipe(ctx([mon('k', 64, 31)]), 'craft_key_mewtwo_gene');
    expect(kadabra.ok).toBe(false);
    expect(kadabra.unmetWorkerRequirements.join()).toContain('BST 400');
    // Alakazam with only 2 perfect IVs -> rejected
    const twoV = canCraftRecipe(ctx([mon('z2', 65, { hp: 31, atk: 31, def: 20, spa: 20, spd: 20, spe: 20 })]), 'craft_key_mewtwo_gene');
    expect(twoV.ok).toBe(false);
    expect(twoV.unmetWorkerRequirements.join()).toContain('项 31V');
  });

  it('roster includes the Abra line with consistent BST tiers', () => {
    expect(getSpecies(63).types).toEqual(['Psychic']);
    expect(getSpecies(64).tier).toBe('Low');
    expect(getSpecies(65).tier).toBe('Mid');
    expect(getBaseStatTotal(getSpecies(63).baseStats)).toBe(310);
    expect(getBaseStatTotal(getSpecies(64).baseStats)).toBe(400);
    expect(getBaseStatTotal(getSpecies(65).baseStats)).toBe(500);
  });

  it('reports facility, gold and material gaps', () => {
    const s = ctx([mon('w', 20, 20)], 1);
    const lvl = canCraftRecipe(s, 'craft_ultra_ball');
    expect(lvl.facilityError).toBe('WORKSHOP_LEVEL_TOO_LOW');
    s.gold = 0;
    s.stash = [];
    const poor = canCraftRecipe(s, 'craft_poke_ball');
    expect(poor.missingGold).toBe(200);
    expect(poor.missingMaterials.length).toBeGreaterThan(0);
    expect(poor.messages.join()).toContain('材料不足');
    expect(canCraftRecipe(s, 'nope').facilityError).toBe('UNKNOWN_RECIPE');
  });

  it('explicit workerIds override assigned workers and unknown ids are reported', () => {
    const state = ctx([mon('a', 20, 5)]);
    state.pcBox = [mon('lapras', 131, 31)];
    expect(canCraftRecipe(state, 'craft_key_articuno_seal').ok).toBe(false);
    expect(canCraftRecipe(state, 'craft_key_articuno_seal', ['lapras']).ok).toBe(true);
    const unknown = canCraftRecipe(state, 'craft_poke_ball', ['ghost']);
    expect(unknown.unmetWorkerRequirements.join()).toContain('找不到宝可梦 ghost');
  });

  it('applies deterministic material savings and extra-yield crit', () => {
    const state = ctx([mon('lapras', 131, 31)]);
    const before = state.stash.find((s) => s.itemId === 'mat_ice_crystal')!.quantity;
    const res = craftRecipeWithWorkers(state, 'craft_key_articuno_seal', undefined, () => 0);
    expect(res.ok).toBe(true);
    expect(res.extraYieldCrit).toBe(true);
    expect(res.totalOutputQuantity).toBe(2);
    // 寒冰结晶 ×3 with ~35% save -> consumes 2
    const iceConsumed = res.consumedMaterials.find((m) => m.itemId === 'mat_ice_crystal')!;
    expect(iceConsumed.quantity).toBe(2);
    expect(state.stash.find((s) => s.itemId === 'mat_ice_crystal')!.quantity).toBe(before - 2);
    expect(res.savedMaterials.find((m) => m.itemId === 'mat_ice_crystal')!.quantity).toBe(1);
    expect(res.remainingGold).toBe(20000 - 1500);
    expect(state.stash.filter((s) => s.itemId === 'key_articuno_seal').reduce((a, b) => a + b.quantity, 0)).toBe(2);

    const state2 = ctx([]);
    const res2 = craftRecipeWithWorkers(state2, 'craft_key_articuno_seal', undefined, () => 0);
    expect(res2.ok).toBe(false);
    expect(state2.stash.find((s) => s.itemId === 'mat_ice_crystal')!.quantity).toBe(before);

    const state3 = ctx([mon('r', 20, 8)]);
    const res3 = craftRecipeWithWorkers(state3, 'craft_poke_ball', undefined, () => 0.99);
    expect(res3.ok).toBe(true);
    expect(res3.extraYieldCrit).toBe(false);
    expect(res3.totalOutputQuantity).toBe(3);
    expect(res3.consumedMaterials.find((m) => m.itemId === 'mat_iron_scrap')!.quantity).toBe(2);
  });
});
