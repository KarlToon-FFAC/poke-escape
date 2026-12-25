import { describe, expect, it } from 'vitest';
import {
  ALL_31_IVS,
  calcNormalEscapeProbability,
  canChallengeBoss,
  COMMAND_COUNTDOWN_MS,
  createBattleEncounter,
  createLostPokeCase,
  createSeededRng,
  ENGAGE_RADIUS_PX,
  generateWildPokemon,
  pickupLostPokeCase,
  rescueLostPokeCaseOnExtract,
  resolveTurn,
  submitBattleAction,
  tryJoinBattle,
  type GridItemPlacement,
  type InventoryGrid,
} from '../index';

function makeInventory(
  bagItems: Array<{ itemId: string; qty?: number }> = [],
  safeItems: Array<{ itemId: string; qty?: number }> = [],
): InventoryGrid {
  return {
    width: 6,
    height: 8,
    items: bagItems.map((b, i) => ({
      uid: `bag_${b.itemId}_${i}`,
      itemId: b.itemId,
      x: i,
      y: 0,
      w: 1,
      h: 1,
      rotated: false,
      quantity: b.qty ?? 1,
      safePocketForbidden: false,
    })),
    safePocket: {
      width: 2,
      height: 1,
      items: safeItems.map((s, i) => ({
        uid: `safe_${s.itemId}_${i}`,
        itemId: s.itemId,
        x: i,
        y: 0,
        w: 1,
        h: 1,
        rotated: false,
        quantity: s.qty ?? 1,
        safePocketForbidden: false,
      })),
    },
  };
}

function makeMon(dexId: number, level = 30, ivs = ALL_31_IVS) {
  return generateWildPokemon({ dexId, level, forcedIvs: ivs, rng: createSeededRng(dexId * 100 + level) }).pokemon;
}

describe('BG3 turn-based battle state machine & Boss Keycards', () => {
  it('enforces Plan A coop scaling (1v1 to 4v4), leader monster on 3-4P, and forbids mid-battle join', () => {
    const players = [
      { playerId: 'p1', x: 100, y: 100, party: [makeMon(25, 25)] },
      { playerId: 'p2', x: 130, y: 100, party: [makeMon(58, 25)] },
      { playerId: 'p3', x: 100, y: 150, party: [makeMon(60, 25)] },
      { playerId: 'p4', x: 500, y: 500, party: [makeMon(16, 25)] }, // outside 96px
    ];

    const session = createBattleEncounter({
      battleId: 'b_3v3',
      encounterType: 'wild',
      anchor: { x: 100, y: 100 },
      initiatorPlayerId: 'p1',
      allPlayers: players,
      primaryEnemyDexId: 43, // Oddish (Grass/Poison)
      primaryEnemyLevel: 18,
      encounterSeed: 77,
    });

    expect(session.state.engageRadiusPx).toBe(ENGAGE_RADIUS_PX);
    expect(session.state.allowMidBattleJoin).toBe(false);
    expect(session.state.participantPlayerIds).toEqual(['p1', 'p2', 'p3']);
    expect(session.state.outsidePlayerIds).toEqual(['p4']);
    expect(session.state.coopScale).toBe('3v3');
    expect(session.state.enemyEntityIds).toHaveLength(3);
    expect(session.state.leaderEnemyId).not.toBeNull();

    const joinRes = tryJoinBattle(session, 'p4');
    expect(joinRes).toEqual({ allowed: false, reason: 'MID_BATTLE_JOIN_FORBIDDEN' });
  });

  it('validates Boss Keycards in bag/safePocket and consumes 1 key ONLY from initiator in multiplayer', () => {
    const emptyInv = makeInventory();
    const miss = canChallengeBoss(emptyInv, 145);
    expect(miss.ok).toBe(false);
    expect(miss.requiredKeyId).toBe('key_zapdos_seal');

    const safeOnlyInv = makeInventory([], [{ itemId: 'key_mewtwo_gene', qty: 1 }]);
    const safeCheck = canChallengeBoss(safeOnlyInv, 150);
    expect(safeCheck.ok).toBe(true);
    expect(safeCheck.sourceSlot?.container).toBe('safePocket');

    const p1Inv = makeInventory([{ itemId: 'key_zapdos_seal', qty: 2 }]);
    const p2Inv = makeInventory([{ itemId: 'key_zapdos_seal', qty: 1 }]);

    const bossSession = createBattleEncounter({
      battleId: 'b_zapdos',
      encounterType: 'boss_alpha',
      bossTargetId: 145,
      anchor: { x: 200, y: 200 },
      initiatorPlayerId: 'p1',
      allPlayers: [
        { playerId: 'p1', x: 200, y: 200, party: [makeMon(76, 50)], inventory: p1Inv },
        { playerId: 'p2', x: 240, y: 200, party: [makeMon(143, 50)], inventory: p2Inv },
      ],
      primaryEnemyDexId: 145,
      primaryEnemyLevel: 52,
      encounterSeed: 101,
    });

    expect(bossSession.state.participantPlayerIds).toEqual(['p1', 'p2']);
    expect(bossSession.consumedBossKey).toEqual({
      initiatorPlayerId: 'p1',
      keyId: 'key_zapdos_seal',
      from: 'bag',
    });
    // Initiator lost 1 key (2 -> 1); teammate's key untouched (still 1)
    expect(p1Inv.items[0]?.quantity).toBe(1);
    expect(p2Inv.items[0]?.quantity).toBe(1);
  });

  it('resolves first-come-first-served capture by Speed, refunds slower ball, and grants independent loot', () => {
    const fastInv = makeInventory([{ itemId: 'master_ball', qty: 1 }]);
    const slowInv = makeInventory([{ itemId: 'ultra_ball', qty: 2 }]);

    const session = createBattleEncounter({
      battleId: 'b_capture',
      encounterType: 'wild',
      anchor: { x: 50, y: 50 },
      initiatorPlayerId: 'fast',
      allPlayers: [
        { playerId: 'fast', x: 50, y: 50, party: [makeMon(26, 40)], inventory: fastInv }, // Raichu Spe 110
        { playerId: 'slow', x: 60, y: 50, party: [makeMon(143, 40)], inventory: slowInv }, // Snorlax Spe 30
      ],
      primaryEnemyDexId: 19,
      primaryEnemyLevel: 10,
      encounterSeed: 55,
      nowMs: 1000,
    });

    const targetId = session.state.enemyEntityIds[0]!;
    submitBattleAction(session, {
      playerId: 'fast', type: 'throw_ball', itemId: 'master_ball', targetEnemyId: targetId, submittedAtMs: 1200,
    });
    submitBattleAction(session, {
      playerId: 'slow', type: 'throw_ball', itemId: 'ultra_ball', targetEnemyId: targetId, submittedAtMs: 1100,
    });

    resolveTurn(session, 1500);

    expect(session.capturedByPlayerId['fast']).toHaveLength(1);
    expect(session.capturedByPlayerId['fast']![0]?.caughtInCurrentRun).toBe(true);
    expect(session.capturedByPlayerId['slow']).toHaveLength(0);
    // Slower player's ball refunded and NOT consumed
    expect(session.refundedBalls).toHaveLength(1);
    expect(session.refundedBalls[0]?.playerId).toBe('slow');
    expect(slowInv.items[0]?.quantity).toBe(2);
    // Both participants received independent loot drops
    expect(session.lootByPlayerId['fast']!.length).toBeGreaterThan(0);
    expect(session.lootByPlayerId['slow']!.length).toBeGreaterThan(0);
  });

  it('blocks normal escape on Boss, allows smoke_bomb (full team) and eject_button (solo), and handles countdown timeout', () => {
    expect(calcNormalEscapeProbability(100, 100, 1)).toBeCloseTo(0.45, 4);
    expect(calcNormalEscapeProbability(70, 100, 3)).toBeCloseTo(0.745, 4);

    const p1Inv = makeInventory([{ itemId: 'key_articuno_seal', qty: 1 }, { itemId: 'smoke_bomb', qty: 1 }]);
    const p2Inv = makeInventory([{ itemId: 'eject_button', qty: 1 }]);

    const bossSession = createBattleEncounter({
      battleId: 'b_escape',
      encounterType: 'boss_alpha',
      bossTargetId: 144,
      anchor: { x: 0, y: 0 },
      initiatorPlayerId: 'p1',
      allPlayers: [
        { playerId: 'p1', x: 0, y: 0, party: [makeMon(59, 50)], inventory: p1Inv },
        { playerId: 'p2', x: 20, y: 0, party: [makeMon(143, 50)], inventory: p2Inv },
      ],
      primaryEnemyDexId: 144,
      primaryEnemyLevel: 52,
      nowMs: 10_000,
    });

    // Turn 1: p1 tries normal escape (blocked!), p2 uses eject_button (leaves solo)
    submitBattleAction(bossSession, { playerId: 'p1', type: 'escape', submittedAtMs: 11_000 });
    submitBattleAction(bossSession, { playerId: 'p2', type: 'eject_button', submittedAtMs: 11_500 });
    resolveTurn(bossSession, 12_000);

    expect(bossSession.logs.some((l) => l.code === 'ESCAPE_BLOCKED_BOSS')).toBe(true);
    expect(bossSession.players['p1']!.escaped).toBe(false);
    expect(bossSession.players['p2']!.escaped).toBe(true);
    expect(bossSession.state.phase).toBe('WAITING_COMMANDS');

    // Turn 2: p1 uses smoke_bomb -> exits Boss battle cleanly
    submitBattleAction(bossSession, { playerId: 'p1', type: 'smoke_bomb', submittedAtMs: 13_000 });
    resolveTurn(bossSession, 14_000);
    expect(bossSession.players['p1']!.escaped).toBe(true);
    expect(bossSession.state.phase).toBe('ENDED');

    // Timeout auto-default test
    const timeoutSession = createBattleEncounter({
      battleId: 'b_timeout',
      encounterType: 'wild',
      anchor: { x: 0, y: 0 },
      initiatorPlayerId: 'p1',
      allPlayers: [{ playerId: 'p1', x: 0, y: 0, party: [makeMon(25, 25)] }],
      primaryEnemyDexId: 10,
      primaryEnemyLevel: 5,
      nowMs: 1000,
    });
    resolveTurn(timeoutSession, 1000 + COMMAND_COUNTDOWN_MS + 1);
    expect(timeoutSession.logs.some((l) => l.code === 'ACTION_TIMEOUT_DEFAULT')).toBe(true);
  });

  it('drops un-pocketed Boss Keycard into LostPokeCase on wipeout, preserves safePocket, and rescues on extract', () => {
    const fallenInv = makeInventory(
      [{ itemId: 'key_moltres_seal', qty: 1 }, { itemId: 'nugget', qty: 1 }],
      [{ itemId: 'key_mewtwo_gene', qty: 1 }], // safePocket keycard!
    );
    const fallenParty = [makeMon(10, 5)];
    fallenParty[0]!.currentHp = 0;

    const lostCase = createLostPokeCase('p1', fallenParty, fallenInv, {
      x: 320, y: 240, timestampMs: 50_000,
    });

    // Main bag emptied & key_moltres_seal moved into LostPokeCase; safePocket key_mewtwo_gene preserved!
    expect(fallenInv.items).toHaveLength(0);
    expect(fallenInv.safePocket.items.map((i) => i.itemId)).toEqual(['key_mewtwo_gene']);
    expect(lostCase.droppedItems.map((i) => i.itemId)).toContain('key_moltres_seal');

    const rescuerInv = makeInventory();
    // Strictly forbidden from safe pocket
    expect(pickupLostPokeCase('p2', rescuerInv, lostCase, true)).toEqual({
      ok: false,
      reason: 'SAFE_POCKET_FORBIDDEN',
    });
    // Allowed in main bag
    expect(pickupLostPokeCase('p2', rescuerInv, lostCase, false).ok).toBe(true);
    expect(lostCase.carriedByPlayerId).toBe('p2');

    // Rescuer extracts -> owner's party & dropped keycard restored!
    const restoredParty: typeof fallenParty = [];
    const restoredStash: GridItemPlacement[] = [];
    const rescue = rescueLostPokeCaseOnExtract(lostCase, restoredParty, restoredStash);
    expect(rescue.rescuedPokemonCount).toBe(1);
    expect(rescue.rescuedItemCount).toBe(2);
    expect(restoredParty[0]!.currentHp).toBeGreaterThan(0);
    expect(restoredStash.map((i) => i.itemId)).toContain('key_moltres_seal');
  });
});
