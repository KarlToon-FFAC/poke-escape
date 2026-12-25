import { describe, expect, it } from 'vitest';
import {
  ALL_31_IVS,
  calcCatchProbability,
  calcDamage,
  calcInitialFertility,
  calcStats,
  countHighIVs,
  countPerfectIVs,
  createSeededRng,
  generateWildPokemon,
  getActivePerfectTraits,
  getBaseStatTotal,
  getSpecies,
  ivMultiplier,
  makeBossStats,
  simulateBossBenchmark,
  SPECIES_LIST,
  type BossBenchmarkMember,
  type SixStats,
} from '../index';

function uniform(v: number): SixStats {
  return { hp: v, atk: v, def: v, spa: v, spd: v, spe: v };
}

describe('Gen 1 roster & core stats formulas (aligned with verify_numbers.py)', () => {
  it('verifies all 39 Gen 1 species tiers, BST bounds, and base fertility', () => {
    expect(SPECIES_LIST).toHaveLength(39);
    const counts = { Low: 0, Mid: 0, High: 0, Legendary: 0 };
    for (const sp of SPECIES_LIST) {
      counts[sp.tier] += 1;
      const bst = getBaseStatTotal(sp.baseStats);
      if (sp.tier === 'Low') {
        expect(bst).toBeLessThanOrEqual(425);
        expect(sp.baseFertility).toBe(4);
      } else if (sp.tier === 'Mid') {
        expect(bst).toBeGreaterThanOrEqual(426);
        expect(bst).toBeLessThanOrEqual(505);
        expect(sp.baseFertility).toBe(3);
      } else if (sp.tier === 'High') {
        expect(bst).toBeGreaterThanOrEqual(510);
        expect(sp.baseFertility).toBe(2);
      } else {
        expect(bst).toBeGreaterThanOrEqual(580);
        expect(sp.baseFertility).toBe(0);
      }
    }
    expect(counts).toEqual({ Low: 18, Mid: 10, High: 7, Legendary: 4 });
  });

  it('matches IV multiplier breakpoints and unlocks 6 Perfect Traits at IV=31', () => {
    expect(ivMultiplier(0)).toBe(0.82);
    expect(ivMultiplier(8)).toBe(0.884);
    expect(ivMultiplier(15)).toBe(0.94);
    expect(ivMultiplier(16)).toBe(0.95);
    expect(ivMultiplier(25)).toBe(1.07);
    expect(ivMultiplier(26)).toBe(1.09);
    expect(ivMultiplier(30)).toBe(1.18);
    expect(ivMultiplier(31)).toBe(1.25);
    expect(getActivePerfectTraits(ALL_31_IVS)).toHaveLength(6);
    expect(getActivePerfectTraits(uniform(30))).toHaveLength(0);
  });

  it('proves 6V common Pokémon surpass Low-IV rare Pokémon while 6V rare Pokémon hold endgame ceiling', () => {
    const butterfree6v = calcStats(getSpecies(12).baseStats, ALL_31_IVS, 50);
    const raticate6v = calcStats(getSpecies(20).baseStats, ALL_31_IVS, 50);
    const dragoniteLow = calcStats(getSpecies(149).baseStats, uniform(8), 50);
    const dragonite6v = calcStats(getSpecies(149).baseStats, ALL_31_IVS, 50);
    const snorlax6v = calcStats(getSpecies(143).baseStats, ALL_31_IVS, 50);

    // Exact totals from GAME_DESIGN.md §3.2 & verify_numbers.py
    expect(butterfree6v.total).toBe(622);
    expect(raticate6v.total).toBe(633);
    expect(dragoniteLow.total).toBe(511);
    expect(snorlax6v.total).toBe(704);
    expect(dragonite6v.total).toBe(743);

    expect(raticate6v.total).toBeGreaterThan(dragoniteLow.total);
    expect(butterfree6v.total).toBeGreaterThan(dragoniteLow.total);
    expect(dragonite6v.total).toBeGreaterThan(raticate6v.total);

    // Damage sample: 6V Raticate vs Low-IV Dragonite
    const dmgToLowD = calcDamage({
      level: 50,
      power: 80,
      atk: raticate6v.stats.atk,
      targetDef: dragoniteLow.stats.def,
      stab: 1.5,
      typeEff: 1.0,
      atk31: true,
      def31: false,
    });
    expect(dmgToLowD).toBeGreaterThanOrEqual(81);
    expect(dmgToLowD).toBeLessThanOrEqual(88);
  });

  it('matches Legendary Boss stat templates and hard-gate benchmarks from verify_numbers.py', () => {
    const zapdosBoss = makeBossStats(getSpecies(145).baseStats, 52, 3.2, 1.15, 1);
    const articunoBoss = makeBossStats(getSpecies(144).baseStats, 52, 3.2, 1.15, 1);
    const moltresBoss = makeBossStats(getSpecies(146).baseStats, 52, 3.2, 1.15, 1);
    const mewtwoBoss = makeBossStats(getSpecies(150).baseStats, 55, 3.8, 1.2, 1);

    expect(articunoBoss).toEqual({ hp: 560, atk: 125, def: 135, spa: 132, spd: 151, spe: 109 });
    expect(zapdosBoss).toEqual({ hp: 560, atk: 128, def: 125, spa: 151, spd: 128, spe: 118 });
    expect(moltresBoss).toEqual({ hp: 560, atk: 135, def: 128, spa: 151, spd: 125, spe: 112 });
    expect(mewtwoBoss).toEqual({ hp: 737, atk: 156, def: 141, spa: 187, spd: 141, spe: 142 });

    const evAtk: SixStats = { hp: 252, atk: 252, def: 0, spa: 0, spd: 0, spe: 0 };
    const evSpa: SixStats = { hp: 252, atk: 0, def: 0, spa: 252, spd: 0, spe: 0 };
    const evHalf: SixStats = { hp: 128, atk: 128, def: 0, spa: 0, spd: 0, spe: 0 };

    const workerTeam: BossBenchmarkMember[] = [
      { name: '6V拉达', stats: calcStats(getSpecies(20).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 80, moveCategory: 'phys', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.0 },
      { name: '6V巴大蝶', stats: calcStats(getSpecies(12).baseStats, ALL_31_IVS, 50, evSpa).stats, is31V: true, movePower: 90, moveCategory: 'spa', stab: 1.5, effVsBoss: 0.5, bossEffVsMon: 2.0, itemDmgMult: 1.0 },
      { name: '6V大针蜂', stats: calcStats(getSpecies(15).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 80, moveCategory: 'phys', stab: 1.5, effVsBoss: 0.5, bossEffVsMon: 1.0, itemDmgMult: 1.0 },
    ];
    const lowVPseudoTeam: BossBenchmarkMember[] = [
      { name: '低V快龙', stats: calcStats(getSpecies(149).baseStats, uniform(8), 50, evHalf).stats, is31V: false, movePower: 90, moveCategory: 'phys', stab: 1.0, effVsBoss: 2.0, bossEffVsMon: 1.0, itemDmgMult: 1.0 },
      { name: '低V卡比兽', stats: calcStats(getSpecies(143).baseStats, uniform(8), 50, evHalf).stats, is31V: false, movePower: 85, moveCategory: 'phys', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.0 },
      { name: '低V风速狗', stats: calcStats(getSpecies(59).baseStats, uniform(8), 50, evHalf).stats, is31V: false, movePower: 90, moveCategory: 'spa', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.0 },
    ];
    const endgameZapdosTeam: BossBenchmarkMember[] = [
      { name: '6V隆隆岩', stats: calcStats(getSpecies(76).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 100, moveCategory: 'phys', stab: 1.5, effVsBoss: 2.0, bossEffVsMon: 0.25, itemDmgMult: 1.2 },
      { name: '6V卡比兽', stats: calcStats(getSpecies(143).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 100, moveCategory: 'phys', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
      { name: '6V快龙', stats: calcStats(getSpecies(149).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 90, moveCategory: 'phys', stab: 1.0, effVsBoss: 2.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
    ];

    const resWorker = simulateBossBenchmark(workerTeam, 52, zapdosBoss, 110, 180);
    const resLowV = simulateBossBenchmark(lowVPseudoTeam, 52, zapdosBoss, 110, 180);
    const resEndgame = simulateBossBenchmark(endgameZapdosTeam, 52, zapdosBoss, 110, 180);

    expect(resWorker.victory).toBe(false);
    expect(resWorker.bossRemainingHp).toBe(308);
    expect(resLowV.victory).toBe(false);
    expect(resLowV.bossRemainingHp).toBe(342);
    expect(resEndgame.victory).toBe(true);
    expect(resEndgame.shieldsBroken).toBe(2);
    expect(resEndgame.survivors).toBe(3);

    // Mewtwo Hidden Boss hard-gate check
    const endgameMewtwoTeam: BossBenchmarkMember[] = [
      { name: '6V卡比兽', stats: calcStats(getSpecies(143).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 100, moveCategory: 'phys', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
      { name: '6V快龙', stats: calcStats(getSpecies(149).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 110, moveCategory: 'phys', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
      { name: '6V拉普拉斯', stats: calcStats(getSpecies(131).baseStats, ALL_31_IVS, 50, evSpa).stats, is31V: true, movePower: 90, moveCategory: 'spa', stab: 1.5, effVsBoss: 1.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
      { name: '6V风速狗', stats: calcStats(getSpecies(59).baseStats, ALL_31_IVS, 50, evAtk).stats, is31V: true, movePower: 80, moveCategory: 'phys', stab: 1.0, effVsBoss: 2.0, bossEffVsMon: 1.0, itemDmgMult: 1.2 },
    ];
    const resMewtwo = simulateBossBenchmark(endgameMewtwoTeam, 55, mewtwoBoss, 100, 240, true);
    expect(resMewtwo.victory).toBe(true);
    expect(resMewtwo.turns).toBe(11);
    expect(resMewtwo.shieldsBroken).toBe(2);
    expect(resMewtwo.survivors).toBe(1);
  });

  it('matches Legendary capture probability samples and shiny high-IV guarantees', () => {
    const birdUnbroken = calcCatchProbability({
      baseCatchRate: 15, currentHp: 10, maxHp: 100, ballMult: 2.0, status: 'sleep', isLegendaryBoss: true, shieldBroken: false,
    });
    const birdBroken = calcCatchProbability({
      baseCatchRate: 15, currentHp: 10, maxHp: 100, ballMult: 2.0, status: 'sleep', isLegendaryBoss: true, shieldBroken: true,
    });
    const mewtwoBroken = calcCatchProbability({
      baseCatchRate: 10, currentHp: 10, maxHp: 100, ballMult: 2.5, status: 'sleep', isLegendaryBoss: true, shieldBroken: true,
    });
    expect((birdUnbroken * 100).toFixed(1)).toBe('11.0');
    expect((birdBroken * 100).toFixed(1)).toBe('54.9');
    expect((mewtwoBroken * 100).toFixed(1)).toBe('45.8');

    const shiny = generateWildPokemon({
      dexId: 25, level: 20, forceShiny: true, rng: createSeededRng(42),
    });
    expect(shiny.pokemon.isShiny).toBe(true);
    expect(countHighIVs(shiny.pokemon.ivs, 28)).toBeGreaterThanOrEqual(4);
    expect(countPerfectIVs(shiny.pokemon.ivs)).toBeGreaterThanOrEqual(2);
    expect(Object.values(shiny.pokemon.ivs).every((v) => v >= 20)).toBe(true);
    expect(calcInitialFertility('Legendary', ALL_31_IVS, false)).toBe(0);
    expect(calcInitialFertility('Low', uniform(10), false, true)).toBe(0);
  });
});
