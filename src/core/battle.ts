import {
  COMMAND_COUNTDOWN_MS,
  ENGAGE_RADIUS_PX,
  type BallKind,
  type BattleAction,
  type BattleEncounterState,
  type BossSpeciesId,
  type CoopScale,
  type EncounterType,
  type GridItemPlacement,
  type InventoryGrid,
  type LostPokeCase,
  type PatrolSpawn,
  type PokemonInstance,
  type PokemonType,
  type SixStats,
} from './types';
import {
  getItemDef,
  getMove,
  getSpecies,
  getTypeEffectiveness,
  type CoreBossKeyItemId,
} from './data';
import {
  ALL_31_IVS,
  calcCatchProbability,
  calcDamage,
  calcStats,
  createSeededRng,
  generateWildPokemon,
  makeBossStats,
} from './stats';

// ============================================================
// Boss Keycard / Seal Key Requirements & Inventory Validation
// ============================================================

export type BossTargetId =
  | BossSpeciesId
  | 'ancient_hall'
  | 'articuno'
  | 'zapdos'
  | 'moltres'
  | 'mewtwo';

export const BOSS_KEY_ALIASES: Readonly<Record<CoreBossKeyItemId, readonly string[]>> = {
  key_ancient_hall: ['key_ancient_hall'],
  key_articuno_seal: ['key_articuno_seal', 'key_frost_seal'],
  key_zapdos_seal: ['key_zapdos_seal', 'key_thunder_seal'],
  key_moltres_seal: ['key_moltres_seal', 'key_flame_seal'],
  key_mewtwo_gene: ['key_mewtwo_gene', 'key_mewtwo_card'],
};

export const BOSS_KEY_REQUIREMENTS: Readonly<Record<BossTargetId, CoreBossKeyItemId>> = {
  ancient_hall: 'key_ancient_hall',
  144: 'key_articuno_seal',
  articuno: 'key_articuno_seal',
  145: 'key_zapdos_seal',
  zapdos: 'key_zapdos_seal',
  146: 'key_moltres_seal',
  moltres: 'key_moltres_seal',
  150: 'key_mewtwo_gene',
  mewtwo: 'key_mewtwo_gene',
};

export interface BossKeySourceSlot {
  container: 'bag' | 'safePocket';
  uid: string;
}

export interface BossChallengeCheckResult {
  ok: boolean;
  requiredKeyId: CoreBossKeyItemId;
  sourceSlot?: BossKeySourceSlot;
  reason?: string;
}

/**
 * Checks whether a player's inventory (main backpack OR safe pocket) holds
 * at least 1 required Boss Keycard / Seal Key for the specified Boss.
 */
export function canChallengeBoss(
  inventory: InventoryGrid,
  bossId: BossTargetId,
): BossChallengeCheckResult {
  const requiredKeyId = BOSS_KEY_REQUIREMENTS[bossId];
  const acceptedIds = BOSS_KEY_ALIASES[requiredKeyId];
  const bagSlot = inventory.items.find((it) => acceptedIds.includes(it.itemId) && it.quantity >= 1);
  if (bagSlot) {
    return {
      ok: true,
      requiredKeyId,
      sourceSlot: { container: 'bag', uid: bagSlot.uid },
    };
  }

  const safeSlot = inventory.safePocket.items.find(
    (it) => acceptedIds.includes(it.itemId) && it.quantity >= 1,
  );
  if (safeSlot) {
    return {
      ok: true,
      requiredKeyId,
      sourceSlot: { container: 'safePocket', uid: safeSlot.uid },
    };
  }

  const keyDef = getItemDef(requiredKeyId);
  return {
    ok: false,
    requiredKeyId,
    reason: `缺少挑战信物「${keyDef.name}」（${requiredKeyId}），请先在地图搜刮或前往工坊合成。`,
  };
}

/**
 * Consumes 1 required Boss Keycard from the initiator's inventory
 * (prefers main backpack first, then safe pocket).
 */
export function consumeBossKey(
  inventory: InventoryGrid,
  bossId: BossTargetId,
): { consumed: boolean; requiredKeyId: CoreBossKeyItemId; from?: 'bag' | 'safePocket'; reason?: string } {
  const check = canChallengeBoss(inventory, bossId);
  if (!check.ok || !check.sourceSlot) {
    return { consumed: false, requiredKeyId: check.requiredKeyId, reason: check.reason };
  }

  const list =
    check.sourceSlot.container === 'bag' ? inventory.items : inventory.safePocket.items;
  const idx = list.findIndex((it) => it.uid === check.sourceSlot!.uid);
  if (idx === -1) {
    return { consumed: false, requiredKeyId: check.requiredKeyId, reason: 'KEY_SLOT_NOT_FOUND' };
  }

  const slot = list[idx]!;
  if (slot.quantity > 1) {
    slot.quantity -= 1;
  } else {
    list.splice(idx, 1);
  }
  return { consumed: true, requiredKeyId: check.requiredKeyId, from: check.sourceSlot.container };
}

// ============================================================
// Normal Escape Formula (GAME_DESIGN.md §2.5)
// ============================================================

export function calcNormalEscapeProbability(
  playerSpe: number,
  maxEnemySpe: number,
  attempt = 1,
): number {
  const safeEnemySpe = Math.max(1, maxEnemySpe);
  const raw = 0.45 + 0.35 * (playerSpe / safeEnemySpe - 1.0) + 0.2 * Math.max(0, attempt - 1);
  return Math.max(0.15, Math.min(0.95, raw));
}

// ============================================================
// Battle State Machine Types
// ============================================================

export interface PlayerBattleInput {
  playerId: string;
  x: number;
  y: number;
  party: PokemonInstance[];
  inventory?: InventoryGrid;
}

export interface BattleCombatant {
  entityId: string;
  ownerPlayerId: string | null;
  pokemon: PokemonInstance;
  stats: SixStats;
  hp31Used: boolean;
  isLeader: boolean;
  isLegendaryBoss: boolean;
  bossShieldRemaining: number;
  bossShieldThresholds: number[];
  bossShieldMaxPoints: number;
  bossShieldsBroken: number;
  capturedByPlayerId: string | null;
  fainted: boolean;
}

export interface BattlePlayerSlot {
  playerId: string;
  party: PokemonInstance[];
  activeSlotIndex: number;
  activeStats: SixStats;
  hp31UsedByInstanceId: Record<string, boolean>;
  escapeAttempts: number;
  escaped: boolean;
  wipedOut: boolean;
  inventory?: InventoryGrid;
}

export interface BattleLogEntry {
  turn: number;
  code: string;
  actorId: string;
  targetId?: string;
  detail: string;
  value?: number;
}

export interface BattleSession {
  state: BattleEncounterState;
  players: Record<string, BattlePlayerSlot>;
  enemies: Record<string, BattleCombatant>;
  pendingActions: Record<string, BattleAction>;
  capturedByPlayerId: Record<string, PokemonInstance[]>;
  refundedBalls: Array<{ playerId: string; itemId: string; turn: number }>;
  lootByPlayerId: Record<string, Array<{ itemId: string; quantity: number }>>;
  lostCases: LostPokeCase[];
  consumedBossKey?: { initiatorPlayerId: string; keyId: CoreBossKeyItemId; from: 'bag' | 'safePocket' };
  logs: BattleLogEntry[];
  rng: () => number;
}

export interface CreateBattleEncounterOptions {
  battleId: string;
  encounterType: EncounterType;
  anchor: { x: number; y: number };
  initiatorPlayerId: string;
  allPlayers: PlayerBattleInput[];
  primaryEnemyDexId: number;
  primaryEnemyLevel: number;
  nearbyPatrolSpawns?: PatrolSpawn[];
  bossTargetId?: BossTargetId;
  engageRadiusPx?: number;
  encounterSeed?: number;
  nowMs?: number;
}

// Type-complementary leader pool for 3v3 / 4v4 wild encounters (anti-mono-type)
const COMPLEMENTARY_LEADERS: Readonly<Partial<Record<PokemonType, number[]>>> = {
  Grass: [76, 94, 59, 68], // Golem, Gengar, Arcanine, Machamp
  Bug: [76, 59, 94],
  Poison: [76, 94, 55],
  Water: [26, 45, 76],
  Flying: [26, 76, 59],
  Normal: [68, 94, 76],
  Electric: [76, 59, 45],
  Fire: [55, 76, 62],
  Rock: [45, 55, 68],
  Ground: [55, 45, 131],
  Fighting: [94, 18, 123],
  Ghost: [59, 68, 26],
};

function distancePx(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function toCoopScale(playerCount: number): CoopScale {
  if (playerCount <= 1) return '1v1';
  if (playerCount === 2) return '2v2';
  if (playerCount === 3) return '3v3';
  return '4v4';
}

function getActivePokemon(slot: BattlePlayerSlot): PokemonInstance | null {
  const mon = slot.party[slot.activeSlotIndex];
  if (mon && mon.currentHp > 0) return mon;
  const nextIdx = slot.party.findIndex((p) => p.currentHp > 0);
  if (nextIdx === -1) return null;
  slot.activeSlotIndex = nextIdx;
  const nextMon = slot.party[nextIdx]!;
  slot.activeStats = calcStats(
    getSpecies(nextMon.dexId).baseStats,
    nextMon.ivs,
    nextMon.level,
    nextMon.evs,
    nextMon.nature,
  ).stats;
  return nextMon;
}

function consumeInventoryItem(inventory: InventoryGrid | undefined, itemId: string): boolean {
  if (!inventory) return true; // allow stateless tests without inventory attached
  const searchLists = [inventory.items, inventory.safePocket.items];
  for (const list of searchLists) {
    const idx = list.findIndex((it) => it.itemId === itemId && it.quantity >= 1);
    if (idx !== -1) {
      const slot = list[idx]!;
      if (slot.quantity > 1) {
        slot.quantity -= 1;
      } else {
        list.splice(idx, 1);
      }
      return true;
    }
  }
  return false;
}


/**
 * Creates a BG3-style turn-based encounter snapshot.
 * - Locks participants within ENGAGE_RADIUS_PX (96px); strictly forbids mid-battle joins.
 * - For wild encounters, applies Plan A coop scaling (1v1 / 2v2 / 3v3 / 4v4) with leader monster for 3-4 players.
 * - For Boss encounters with bossTargetId, verifies & consumes 1 Boss Keycard from the initiator ONLY.
 */
export function createBattleEncounter(options: CreateBattleEncounterOptions): BattleSession {
  const engageRadiusPx = options.engageRadiusPx ?? ENGAGE_RADIUS_PX;
  const nowMs = options.nowMs ?? Date.now();
  const seed = options.encounterSeed ?? 1337;
  const rng = createSeededRng(seed);

  const initiator = options.allPlayers.find((p) => p.playerId === options.initiatorPlayerId);
  if (!initiator) {
    throw new Error(`Initiator player not found: ${options.initiatorPlayerId}`);
  }

  let consumedBossKey: BattleSession['consumedBossKey'];
  if (options.bossTargetId !== undefined) {
    if (!initiator.inventory) {
      throw new Error('BOSS_KEY_INVENTORY_REQUIRED');
    }
    const keyRes = consumeBossKey(initiator.inventory, options.bossTargetId);
    if (!keyRes.consumed || !keyRes.from) {
      throw new Error(keyRes.reason ?? `MISSING_BOSS_KEY:${keyRes.requiredKeyId}`);
    }
    consumedBossKey = {
      initiatorPlayerId: initiator.playerId,
      keyId: keyRes.requiredKeyId,
      from: keyRes.from,
    };
  }

  // Snapshot nearby players (BG3-style engagement lock)
  const participantPlayerIds: string[] = [];
  const outsidePlayerIds: string[] = [];
  const players: Record<string, BattlePlayerSlot> = {};

  for (const p of options.allPlayers) {
    const isInitiator = p.playerId === options.initiatorPlayerId;
    const withinRadius = distancePx(p, options.anchor) <= engageRadiusPx;
    if ((isInitiator || withinRadius) && participantPlayerIds.length < 4) {
      participantPlayerIds.push(p.playerId);
      const firstAlive = Math.max(
        0,
        p.party.findIndex((m) => m.currentHp > 0),
      );
      const activeMon = p.party[firstAlive];
      const activeStats = activeMon
        ? calcStats(
            getSpecies(activeMon.dexId).baseStats,
            activeMon.ivs,
            activeMon.level,
            activeMon.evs,
            activeMon.nature,
          ).stats
        : { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 };

      players[p.playerId] = {
        playerId: p.playerId,
        party: p.party,
        activeSlotIndex: firstAlive,
        activeStats,
        hp31UsedByInstanceId: {},
        escapeAttempts: 0,
        escaped: false,
        wipedOut: p.party.every((m) => m.currentHp <= 0),
        inventory: p.inventory,
      };
    } else {
      outsidePlayerIds.push(p.playerId);
    }
  }

  const playerCount = participantPlayerIds.length;
  const coopScale = toCoopScale(playerCount);
  const enemies: Record<string, BattleCombatant> = {};
  const enemyEntityIds: string[] = [];
  let leaderEnemyId: string | null = null;

  const primarySpecies = getSpecies(options.primaryEnemyDexId);
  const isLegendary = primarySpecies.tier === 'Legendary' && Boolean(primarySpecies.bossProfile);

  if (options.encounterType === 'boss_alpha' && isLegendary && primarySpecies.bossProfile) {
    const prof = primarySpecies.bossProfile;
    const bossLevel = options.primaryEnemyLevel || prof.defaultLevel;
    const bossStats = makeBossStats(
      primarySpecies.baseStats,
      bossLevel,
      prof.hpMult,
      prof.statPressure,
      playerCount,
    );
    const gen = generateWildPokemon({
      dexId: primarySpecies.dexId,
      level: bossLevel,
      isAlpha: true,
      isHighRiskZone: true,
      forcedIvs: ALL_31_IVS,
      rng,
    });
    gen.pokemon.maxHp = bossStats.hp;
    gen.pokemon.currentHp = bossStats.hp;
    const entityId = `boss_${primarySpecies.dexId}_0`;
    enemies[entityId] = {
      entityId,
      ownerPlayerId: null,
      pokemon: gen.pokemon,
      stats: bossStats,
      hp31Used: false,
      isLeader: true,
      isLegendaryBoss: true,
      bossShieldRemaining: 0,
      bossShieldThresholds: [0.7, 0.35],
      bossShieldMaxPoints: prof.shieldBreakPoints,
      bossShieldsBroken: 0,
      capturedByPlayerId: null,
      fainted: false,
    };
    enemyEntityIds.push(entityId);
    leaderEnemyId = entityId;
  } else {
    // Plan A Coop Scaling: N engaged players -> N enemies (1v1 / 2v2 / 3v3 / 4v4)
    const targetEnemyCount = options.encounterType === 'wild' ? playerCount : Math.max(1, playerCount);
    const spawnSpecs: Array<{ dexId: number; level: number; isAlpha: boolean; isLeader: boolean }> = [
      {
        dexId: options.primaryEnemyDexId,
        level: options.primaryEnemyLevel,
        isAlpha: options.encounterType === 'boss_alpha',
        isLeader: false,
      },
    ];

    // Priority 1: merge nearby patrol spawns inside engageRadiusPx
    if (options.nearbyPatrolSpawns) {
      for (const patrol of options.nearbyPatrolSpawns) {
        if (spawnSpecs.length >= targetEnemyCount) break;
        if (distancePx(patrol, options.anchor) <= engageRadiusPx) {
          spawnSpecs.push({
            dexId: patrol.dexId,
            level: patrol.level,
            isAlpha: patrol.isElite,
            isLeader: false,
          });
        }
      }
    }

    // Priority 2: fill up to targetEnemyCount
    while (spawnSpecs.length < targetEnemyCount) {
      const isLeaderSlot = playerCount >= 3 && spawnSpecs.length === targetEnemyCount - 1;
      let dexId = options.primaryEnemyDexId;
      if (isLeaderSlot) {
        const pool = COMPLEMENTARY_LEADERS[primarySpecies.types[0]] ?? [76, 94, 59];
        dexId = pool[Math.floor(rng() * pool.length)]!;
      }
      spawnSpecs.push({
        dexId,
        level: isLeaderSlot ? options.primaryEnemyLevel + 2 : options.primaryEnemyLevel,
        isAlpha: isLeaderSlot,
        isLeader: isLeaderSlot,
      });
    }

    // Ensure 3-4 player encounters ALWAYS have a type-complementary leader
    if (playerCount >= 3 && !spawnSpecs.some((s) => s.isLeader)) {
      const last = spawnSpecs[spawnSpecs.length - 1]!;
      const pool = COMPLEMENTARY_LEADERS[primarySpecies.types[0]] ?? [76, 94, 59];
      last.dexId = pool[Math.floor(rng() * pool.length)]!;
      last.isLeader = true;
      last.isAlpha = true;
      last.level = Math.max(last.level, options.primaryEnemyLevel + 2);
    }

    spawnSpecs.forEach((spec, idx) => {
      const gen = generateWildPokemon({
        dexId: spec.dexId,
        level: spec.level,
        isAlpha: spec.isAlpha,
        rng,
      });
      const entityId = `enemy_${spec.dexId}_${idx}`;
      enemies[entityId] = {
        entityId,
        ownerPlayerId: null,
        pokemon: gen.pokemon,
        stats: gen.stats,
        hp31Used: false,
        isLeader: spec.isLeader,
        isLegendaryBoss: false,
        bossShieldRemaining: 0,
        bossShieldThresholds: [],
        bossShieldMaxPoints: 0,
        bossShieldsBroken: 0,
        capturedByPlayerId: null,
        fainted: false,
      };
      enemyEntityIds.push(entityId);
      if (spec.isLeader) {
        leaderEnemyId = entityId;
      }
    });
  }

  const capturedByPlayerId: Record<string, PokemonInstance[]> = {};
  const lootByPlayerId: Record<string, Array<{ itemId: string; quantity: number }>> = {};
  for (const pid of participantPlayerIds) {
    capturedByPlayerId[pid] = [];
    lootByPlayerId[pid] = [];
  }

  const state: BattleEncounterState = {
    battleId: options.battleId,
    encounterType: options.encounterType,
    anchor: { ...options.anchor },
    engageRadiusPx,
    allowMidBattleJoin: false,
    playerCount,
    coopScale,
    encounterSeed: seed,
    participantPlayerIds,
    outsidePlayerIds,
    enemyEntityIds,
    leaderEnemyId,
    turn: 1,
    phase: 'WAITING_COMMANDS',
    deadlineAt: nowMs + COMMAND_COUNTDOWN_MS,
    commandCountdownMs: COMMAND_COUNTDOWN_MS,
  };

  return {
    state,
    players,
    enemies,
    pendingActions: {},
    capturedByPlayerId,
    refundedBalls: [],
    lootByPlayerId,
    lostCases: [],
    consumedBossKey,
    logs: [],
    rng,
  };
}

/**
 * Mid-battle join is strictly forbidden by design (BG3 snapshot engagement).
 */
export function tryJoinBattle(
  session: BattleSession,
  playerId: string,
): { allowed: false; reason: 'MID_BATTLE_JOIN_FORBIDDEN' | 'ALREADY_IN_BATTLE' } {
  if (session.state.participantPlayerIds.includes(playerId)) {
    return { allowed: false, reason: 'ALREADY_IN_BATTLE' };
  }
  return { allowed: false, reason: 'MID_BATTLE_JOIN_FORBIDDEN' };
}

export function submitBattleAction(
  session: BattleSession,
  action: BattleAction,
): { accepted: boolean; reason?: string } {
  if (session.state.phase === 'ENDED') {
    return { accepted: false, reason: 'BATTLE_ENDED' };
  }
  const slot = session.players[action.playerId];
  if (!slot) {
    return { accepted: false, reason: 'NOT_A_PARTICIPANT' };
  }
  if (slot.escaped || slot.wipedOut) {
    return { accepted: false, reason: 'PLAYER_INACTIVE' };
  }
  session.pendingActions[action.playerId] = action;
  return { accepted: true };
}

function getActionPriority(action: BattleAction): number {
  switch (action.type) {
    case 'smoke_bomb':
    case 'eject_button':
    case 'switch':
      return 6;
    case 'use_item':
      return 5;
    case 'throw_ball':
      return 4;
    case 'escape':
      return 3;
    case 'move': {
      if (!action.moveId) return 0;
      return getMove(action.moveId).priority;
    }
  }
}

function getAliveEnemies(session: BattleSession): BattleCombatant[] {
  return session.state.enemyEntityIds
    .map((id) => session.enemies[id]!)
    .filter((e) => !e.fainted && !e.capturedByPlayerId && e.pokemon.currentHp > 0);
}

function getActivePlayers(session: BattleSession): BattlePlayerSlot[] {
  return session.state.participantPlayerIds
    .map((id) => session.players[id]!)
    .filter((p) => !p.escaped && !p.wipedOut);
}

function rollIndependentLoot(session: BattleSession, defeatedEnemy: BattleCombatant): void {
  const sp = getSpecies(defeatedEnemy.pokemon.dexId);
  const activePlayers = getActivePlayers(session);
  for (const p of activePlayers) {
    const drops = session.lootByPlayerId[p.playerId]!;
    if (defeatedEnemy.isLegendaryBoss) {
      const featherByDex: Partial<Record<number, string>> = {
        144: 'mat_articuno_feather',
        145: 'mat_zapdos_plume',
        146: 'mat_moltres_crest',
        150: 'mat_energy_core',
      };
      const specialDrop = featherByDex[sp.dexId] ?? 'mat_alpha_trophy';
      drops.push({ itemId: specialDrop, quantity: 1 });
      drops.push({ itemId: 'mat_gene_sample', quantity: 1 });
    } else if (defeatedEnemy.pokemon.isAlpha || defeatedEnemy.isLeader) {
      drops.push({ itemId: 'mat_alpha_trophy', quantity: 1 });
      if (session.rng() < 0.35) {
        drops.push({ itemId: 'key_ancient_hall', quantity: 1 });
      }
    } else {
      drops.push({ itemId: 'mat_emerald_wood', quantity: 1 });
    }
  }
}

/**
 * Creates a LostPokeCase (2x2, safePocketForbidden) when a player wipes out.
 * All non-safePocket items from main backpack (including un-pocketed Boss Keycards) drop into the case;
 * safePocket items remain untouched on the player.
 */
export function createLostPokeCase(
  playerId: string,
  party: PokemonInstance[],
  inventory: InventoryGrid | undefined,
  droppedAt: { x: number; y: number; timestampMs: number },
): LostPokeCase {
  const droppedItems: GridItemPlacement[] = inventory ? inventory.items.map((it) => ({ ...it })) : [];
  if (inventory) {
    inventory.items = [];
  }
  const partySnapshot = party.map((mon) => ({
    ...mon,
    ivs: { ...mon.ivs },
    evs: { ...mon.evs },
    moves: [...mon.moves] as PokemonInstance['moves'],
  }));

  return {
    caseId: `lost_${playerId}_${droppedAt.timestampMs}`,
    ownerPlayerId: playerId,
    droppedAt: { ...droppedAt },
    carriedByPlayerId: null,
    gridSize: { w: 2, h: 2 },
    partySnapshot,
    droppedItems,
  };
}

/**
 * Teammate picks up a fallen ally's LostPokeCase into their main backpack (strictly forbidden from safePocket).
 */
export function pickupLostPokeCase(
  rescuerPlayerId: string,
  rescuerInventory: InventoryGrid,
  lostCase: LostPokeCase,
  intoSafePocket = false,
): { ok: boolean; reason?: string } {
  if (intoSafePocket) {
    return { ok: false, reason: 'SAFE_POCKET_FORBIDDEN' };
  }
  const placement: GridItemPlacement = {
    uid: `case_${lostCase.caseId}`,
    itemId: 'lost_poke_case',
    x: 0,
    y: 0,
    w: 2,
    h: 2,
    rotated: false,
    quantity: 1,
    safePocketForbidden: true,
    payload: { lostPokeCaseId: lostCase.caseId },
  };
  rescuerInventory.items.push(placement);
  lostCase.carriedByPlayerId = rescuerPlayerId;
  return { ok: true };
}

/**
 * When the rescuer extracts successfully carrying a LostPokeCase, restores the owner's Pokémon and dropped items.
 */
export function rescueLostPokeCaseOnExtract(
  lostCase: LostPokeCase,
  ownerParty: PokemonInstance[],
  ownerStash: GridItemPlacement[],
): { rescuedPokemonCount: number; rescuedItemCount: number } {
  const restored = lostCase.partySnapshot.map((mon) => ({
    ...mon,
    currentHp: Math.max(1, mon.currentHp),
  }));
  ownerParty.push(...restored);
  ownerStash.push(...lostCase.droppedItems);
  return {
    rescuedPokemonCount: restored.length,
    rescuedItemCount: lostCase.droppedItems.length,
  };
}

/**
 * Resolves one full turn of the simultaneous turn-based battle.
 * - If nowMs >= deadlineAt, auto-fills default move actions for timed-out players.
 * - Enforces priority order, Spe 31 tie-breakers, first-come-first-served capture with refund,
 *   normal escape vs Boss smoke_bomb / eject_button, multi-phase Boss shields, and wipeout LostPokeCase.
 */
export function resolveTurn(session: BattleSession, nowMs = Date.now()): BattleSession {
  if (session.state.phase === 'ENDED') return session;

  const activePlayers = getActivePlayers(session);
  const timedOut = nowMs >= session.state.deadlineAt;

  // Auto-fill missing actions on countdown timeout
  for (const p of activePlayers) {
    if (!session.pendingActions[p.playerId]) {
      if (!timedOut) {
        throw new Error(`WAITING_FOR_ACTION:${p.playerId}`);
      }
      const mon = getActivePokemon(p);
      const firstMove = mon?.moves.find((m) => m && m.currentPp > 0);
      const firstEnemy = getAliveEnemies(session)[0];
      session.pendingActions[p.playerId] = {
        playerId: p.playerId,
        type: 'move',
        moveId: firstMove?.moveId ?? 'tackle',
        targetEnemyId: firstEnemy?.entityId,
        submittedAtMs: nowMs,
      };
      session.logs.push({
        turn: session.state.turn,
        code: 'ACTION_TIMEOUT_DEFAULT',
        actorId: p.playerId,
        detail: '选招倒计时结束，自动执行默认招式。',
      });
    }
  }

  session.state.phase = 'RESOLVING';

  // Sort player actions by priority desc, active Speed desc, Spe31 tie-breaker, submittedAtMs asc
  const actions = activePlayers
    .map((p) => session.pendingActions[p.playerId]!)
    .sort((a, b) => {
      const pa = getActionPriority(a);
      const pb = getActionPriority(b);
      if (pb !== pa) return pb - pa;
      const slotA = session.players[a.playerId]!;
      const slotB = session.players[b.playerId]!;
      const speDiff = slotB.activeStats.spe - slotA.activeStats.spe;
      if (speDiff !== 0) return speDiff;
      const monA = getActivePokemon(slotA);
      const monB = getActivePokemon(slotB);
      const aSpe31 = monA?.ivs.spe === 31 ? 1 : 0;
      const bSpe31 = monB?.ivs.spe === 31 ? 1 : 0;
      if (bSpe31 !== aSpe31) return bSpe31 - aSpe31;
      return a.submittedAtMs - b.submittedAtMs;
    });

  let teamSmokeEscaped = false;

  for (const action of actions) {
    if (teamSmokeEscaped) break;
    const slot = session.players[action.playerId]!;
    if (slot.escaped || slot.wipedOut) continue;
    const activeMon = getActivePokemon(slot);
    if (!activeMon) continue;

    if (action.type === 'smoke_bomb') {
      const ok = consumeInventoryItem(slot.inventory, 'smoke_bomb');
      if (!ok) {
        session.logs.push({
          turn: session.state.turn,
          code: 'ITEM_MISSING',
          actorId: slot.playerId,
          detail: '背包中缺少战术烟雾弹。',
        });
        continue;
      }
      for (const ally of getActivePlayers(session)) {
        ally.escaped = true;
      }
      teamSmokeEscaped = true;
      session.logs.push({
        turn: session.state.turn,
        code: 'SMOKE_BOMB_ESCAPE',
        actorId: slot.playerId,
        detail: '战术烟雾弹生效，全队 100% 强制脱离战斗！',
      });
      break;
    }

    if (action.type === 'eject_button') {
      const ok = consumeInventoryItem(slot.inventory, 'eject_button');
      if (!ok) {
        session.logs.push({
          turn: session.state.turn,
          code: 'ITEM_MISSING',
          actorId: slot.playerId,
          detail: '背包中缺少逃脱按键。',
        });
        continue;
      }
      slot.escaped = true;
      session.logs.push({
        turn: session.state.turn,
        code: 'EJECT_BUTTON_ESCAPE',
        actorId: slot.playerId,
        detail: '逃脱按键生效，使用者单人 100% 强制脱战！',
      });
      continue;
    }

    if (action.type === 'escape') {
      if (session.state.encounterType !== 'wild') {
        session.logs.push({
          turn: session.state.turn,
          code: 'ESCAPE_BLOCKED_BOSS',
          actorId: slot.playerId,
          detail: '头目/Boss 威压锁定了退路，常规逃跑无效，必须使用烟雾弹或逃脱按键！',
        });
        continue;
      }
      slot.escapeAttempts += 1;
      const aliveEnemies = getAliveEnemies(session);
      const maxEnemySpe = aliveEnemies.reduce((m, e) => Math.max(m, e.stats.spe), 1);
      const prob = calcNormalEscapeProbability(slot.activeStats.spe, maxEnemySpe, slot.escapeAttempts);
      if (session.rng() < prob) {
        slot.escaped = true;
        session.logs.push({
          turn: session.state.turn,
          code: 'ESCAPE_SUCCESS',
          actorId: slot.playerId,
          detail: '成功脱离野生遭遇战。',
        });
      } else {
        session.logs.push({
          turn: session.state.turn,
          code: 'ESCAPE_FAILED',
          actorId: slot.playerId,
          detail: '逃跑失败！',
        });
      }
      continue;
    }

    if (action.type === 'switch') {
      const idx = action.switchToSlotIndex ?? -1;
      const next = slot.party[idx];
      if (next && next.currentHp > 0) {
        slot.activeSlotIndex = idx;
        slot.activeStats = calcStats(
          getSpecies(next.dexId).baseStats,
          next.ivs,
          next.level,
          next.evs,
          next.nature,
        ).stats;
        session.logs.push({
          turn: session.state.turn,
          code: 'SWITCH',
          actorId: slot.playerId,
          detail: `切换出战宝可梦为 ${getSpecies(next.dexId).cnName}。`,
        });
      }
      continue;
    }

    if (action.type === 'use_item' && action.itemId) {
      const itemDef = getItemDef(action.itemId);
      if (!consumeInventoryItem(slot.inventory, action.itemId)) continue;
      if (itemDef.healAmount) {
        activeMon.currentHp = Math.min(activeMon.maxHp, activeMon.currentHp + itemDef.healAmount);
      }
      if (itemDef.curesStatus) {
        if (itemDef.curesStatus === 'all' || activeMon.statusCondition === itemDef.curesStatus) {
          activeMon.statusCondition = 'none';
        }
      }
      session.logs.push({
        turn: session.state.turn,
        code: 'USE_ITEM',
        actorId: slot.playerId,
        detail: `使用了 ${itemDef.name}。`,
      });
      continue;
    }

    if (action.type === 'throw_ball') {
      const ballItemId = action.itemId ?? 'poke_ball';
      const ballDef = getItemDef(ballItemId);
      const target =
        (action.targetEnemyId ? session.enemies[action.targetEnemyId] : undefined) ??
        getAliveEnemies(session)[0];
      if (!target) continue;

      // First-come-first-served: if already caught earlier this turn, refund ball!
      if (target.capturedByPlayerId !== null || target.fainted) {
        session.refundedBalls.push({
          playerId: slot.playerId,
          itemId: ballItemId,
          turn: session.state.turn,
        });
        session.logs.push({
          turn: session.state.turn,
          code: 'CAPTURE_REFUNDED',
          actorId: slot.playerId,
          targetId: target.entityId,
          detail: '目标已被队友抢先捕获，精灵球已退回背包。',
        });
        continue;
      }

      if (!consumeInventoryItem(slot.inventory, ballItemId)) continue;
      const targetSpecies = getSpecies(target.pokemon.dexId);
      const prob = calcCatchProbability({
        baseCatchRate: targetSpecies.baseCatchRate,
        currentHp: target.pokemon.currentHp,
        maxHp: target.pokemon.maxHp,
        ballMult: ballDef.ballMultiplier ?? 1.0,
        status: target.pokemon.statusCondition,
        isAlpha: target.pokemon.isAlpha,
        isLegendaryBoss: target.isLegendaryBoss,
        shieldBroken: target.bossShieldsBroken > 0 && target.bossShieldRemaining === 0,
      });

      if (session.rng() < prob) {
        target.capturedByPlayerId = slot.playerId;
        target.pokemon.caughtWithBall = (ballDef.ballKind ?? 'poke') as BallKind;
        target.pokemon.caughtInCurrentRun = true;
        session.capturedByPlayerId[slot.playerId]!.push(target.pokemon);
        rollIndependentLoot(session, target);
        session.logs.push({
          turn: session.state.turn,
          code: 'CAPTURE_SUCCESS',
          actorId: slot.playerId,
          targetId: target.entityId,
          detail: `成功捕获 ${targetSpecies.cnName}！`,
        });
      } else {
        session.logs.push({
          turn: session.state.turn,
          code: 'CAPTURE_FAILED',
          actorId: slot.playerId,
          targetId: target.entityId,
          detail: `${targetSpecies.cnName} 挣脱了 ${ballDef.name}。`,
        });
      }
      continue;
    }

    if (action.type === 'move') {
      const moveId = action.moveId ?? activeMon.moves[0]?.moveId ?? 'tackle';
      const move = getMove(moveId);
      const target =
        (action.targetEnemyId ? session.enemies[action.targetEnemyId] : undefined) ??
        getAliveEnemies(session)[0];
      if (!target || target.fainted || target.capturedByPlayerId) continue;

      const moveSlot = activeMon.moves.find((m) => m?.moveId === moveId);
      if (moveSlot && moveSlot.currentPp > 0) {
        moveSlot.currentPp -= 1;
      }

      const attackerSp = getSpecies(activeMon.dexId);
      const defenderSp = getSpecies(target.pokemon.dexId);

      if (move.category === 'status') {
        if (move.statusEffect && target.pokemon.statusCondition === 'none') {
          let chance = move.statusChance ?? 1.0;
          if (target.pokemon.ivs.spd === 31) chance *= 0.75; // SpD31 trait
          if (session.rng() < chance) {
            target.pokemon.statusCondition = move.statusEffect;
          }
        }
        continue;
      }

      const isPhys = move.category === 'physical';
      const atkStat = isPhys ? slot.activeStats.atk : slot.activeStats.spa;
      const defStat = isPhys || move.hitsPhysicalDef ? target.stats.def : target.stats.spd;
      const stab = attackerSp.types.includes(move.type) ? 1.5 : 1.0;
      const typeEff = getTypeEffectiveness(move.type, defenderSp.types);
      const atk31 = isPhys ? activeMon.ivs.atk === 31 : activeMon.ivs.spa === 31;
      const def31 = isPhys ? target.pokemon.ivs.def === 31 : target.pokemon.ivs.spd === 31;
      const itemMult = activeMon.heldItemId === 'life_orb' ? 1.2 : 1.0;

      let dmg = calcDamage({
        level: activeMon.level,
        power: move.power,
        atk: atkStat,
        targetDef: defStat,
        stab,
        typeEff,
        atk31,
        def31,
        itemMult,
        shieldActive: target.bossShieldRemaining > 0,
      });

      if (move.falseSwipe && dmg >= target.pokemon.currentHp) {
        dmg = Math.max(0, target.pokemon.currentHp - 1);
      }

      target.pokemon.currentHp = Math.max(0, target.pokemon.currentHp - dmg);
      session.logs.push({
        turn: session.state.turn,
        code: 'PLAYER_ATTACK',
        actorId: slot.playerId,
        targetId: target.entityId,
        value: dmg,
        detail: `${attackerSp.cnName} 使用 ${move.cnName} 造成 ${dmg} 伤害。`,
      });

      // Boss shield break & threshold trigger (exact verify_numbers.py formula)
      if (target.isLegendaryBoss && target.bossShieldRemaining > 0 && dmg > 0) {
        const breakPower = Math.floor(dmg * (typeEff >= 2.0 ? 2.0 : 1.0) * 1.6);
        target.bossShieldRemaining = Math.max(0, target.bossShieldRemaining - breakPower);
        if (target.bossShieldRemaining === 0) {
          target.bossShieldsBroken += 1;
          session.logs.push({
            turn: session.state.turn,
            code: 'BOSS_SHIELD_BROKEN',
            actorId: slot.playerId,
            targetId: target.entityId,
            detail: `${defenderSp.cnName} 的护盾被击破！进入虚弱易捕获状态。`,
          });
        }
      }

      while (
        target.isLegendaryBoss &&
        target.bossShieldThresholds.length > 0 &&
        target.pokemon.currentHp > 0 &&
        target.pokemon.currentHp / target.pokemon.maxHp <= target.bossShieldThresholds[0]!
      ) {
        target.bossShieldThresholds.shift();
        target.bossShieldRemaining = target.bossShieldMaxPoints;
        session.logs.push({
          turn: session.state.turn,
          code: 'BOSS_SHIELD_TRIGGERED',
          actorId: target.entityId,
          detail: `${defenderSp.cnName} 展开阶段护盾（${target.bossShieldMaxPoints} 破盾值）！`,
        });
      }

      if (target.pokemon.currentHp <= 0) {
        target.fainted = true;
        rollIndependentLoot(session, target);
        session.logs.push({
          turn: session.state.turn,
          code: 'ENEMY_FAINTED',
          actorId: slot.playerId,
          targetId: target.entityId,
          detail: `击败了 ${defenderSp.cnName}！`,
        });
      }
    }
  }

  // Enemy turn (only if battle not ended by escape or clearing all enemies)
  const remainingEnemies = getAliveEnemies(session);
  const remainingPlayers = getActivePlayers(session);

  if (remainingEnemies.length > 0 && remainingPlayers.length > 0) {
    for (const enemy of remainingEnemies) {
      const livingAllies = getActivePlayers(session);
      if (livingAllies.length === 0) break;

      const enemySp = getSpecies(enemy.pokemon.dexId);
      const isAoeTurn = enemy.isLegendaryBoss && session.state.turn % 3 === 0;
      const moveId =
        enemy.isLegendaryBoss && enemySp.bossProfile
          ? isAoeTurn
            ? enemySp.bossProfile.aoeMoveId
            : enemySp.bossProfile.singleMoveId
          : enemy.pokemon.moves[0]?.moveId ?? 'tackle';
      const move = getMove(moveId);
      const targets =
        isAoeTurn || move.isAoe
          ? livingAllies
          : [livingAllies[Math.floor(session.rng() * livingAllies.length)]!];

      for (const pSlot of targets) {
        const pMon = getActivePokemon(pSlot);
        if (!pMon) continue;
        const pSp = getSpecies(pMon.dexId);
        const isPhys = move.category === 'physical';
        const atkStat = isPhys ? enemy.stats.atk : enemy.stats.spa;
        const defStat = isPhys || move.hitsPhysicalDef ? pSlot.activeStats.def : pSlot.activeStats.spd;
        const stab = enemySp.types.includes(move.type) ? 1.5 : 1.0;
        const typeEff = getTypeEffectiveness(move.type, pSp.types);
        const aoeScale = isAoeTurn && livingAllies.length > 1 ? 0.85 : 1.0;

        const dmg = calcDamage({
          level: enemy.pokemon.level,
          power: Math.floor(move.power * aoeScale),
          atk: atkStat,
          targetDef: defStat,
          stab,
          typeEff,
          atk31: isPhys ? enemy.pokemon.ivs.atk === 31 : enemy.pokemon.ivs.spa === 31,
          def31: isPhys ? pMon.ivs.def === 31 : pMon.ivs.spd === 31,
        });

        // HP 31 Perfect Trait: survive lethal once if >= 40% HP
        const hp31Used = Boolean(pSlot.hp31UsedByInstanceId[pMon.instanceId]);
        if (
          pMon.ivs.hp === 31 &&
          !hp31Used &&
          pMon.currentHp >= pMon.maxHp * 0.4 &&
          dmg >= pMon.currentHp
        ) {
          pMon.currentHp = 1 + Math.floor(pMon.maxHp * 0.1);
          pSlot.hp31UsedByInstanceId[pMon.instanceId] = true;
          session.logs.push({
            turn: session.state.turn,
            code: 'HP31_TRAIT_TRIGGERED',
            actorId: pSlot.playerId,
            detail: `${pSp.cnName} 触发【生机不息】锁血存活！`,
          });
        } else {
          pMon.currentHp = Math.max(0, pMon.currentHp - dmg);
        }

        if (pMon.currentHp <= 0) {
          const nextMon = getActivePokemon(pSlot);
          if (!nextMon) {
            pSlot.wipedOut = true;
            const lostCase = createLostPokeCase(pSlot.playerId, pSlot.party, pSlot.inventory, {
              x: session.state.anchor.x,
              y: session.state.anchor.y,
              timestampMs: nowMs,
            });
            session.lostCases.push(lostCase);
            session.logs.push({
              turn: session.state.turn,
              code: 'PLAYER_WIPED_OUT',
              actorId: pSlot.playerId,
              detail: '出战队伍全灭！原地掉落「迷失球盒」，队友拾取并成功撤离可救回。',
            });
          }
        }
      }
    }
  }

  session.pendingActions = {};

  const finalEnemies = getAliveEnemies(session);
  const finalPlayers = getActivePlayers(session);
  if (finalEnemies.length === 0 || finalPlayers.length === 0) {
    session.state.phase = 'ENDED';
  } else {
    session.state.turn += 1;
    session.state.phase = 'WAITING_COMMANDS';
    session.state.deadlineAt = nowMs + COMMAND_COUNTDOWN_MS;
  }

  return session;
}

/**
 * Helper to execute a deterministic solo Boss Hard-Gate benchmark simulation
 * (mirrors verify_numbers.py simulate_vs_boss for automated regression testing).
 */
export interface BossBenchmarkMember {
  name: string;
  stats: SixStats;
  is31V: boolean;
  movePower: number;
  moveCategory: 'phys' | 'spa';
  stab: number;
  effVsBoss: number;
  bossEffVsMon: number;
  itemDmgMult: number;
}

export interface BossBenchmarkResult {
  victory: boolean;
  turns: number;
  shieldsBroken: number;
  survivors: number;
  bossRemainingHp: number;
  bossMaxHp: number;
}

export function simulateBossBenchmark(
  party: BossBenchmarkMember[],
  bossLevel: number,
  bossStats: SixStats,
  bossAoePower: number,
  shieldHp: number,
  bossVsPhysDef = false,
): BossBenchmarkResult {
  let bHp = bossStats.hp;
  const bMax = bossStats.hp;
  const thresholds = [0.7, 0.35];
  let shieldRem = 0;
  let shieldsBroken = 0;

  let idx = 0;
  let curHp = party[0]!.stats.hp;
  let hp31Used = false;
  let turn = 0;

  while (bHp > 0 && idx < party.length && turn < 30) {
    turn += 1;
    const mon = party[idx]!;
    const pAtk = mon.moveCategory === 'phys' ? mon.stats.atk : mon.stats.spa;
    const bDef = mon.moveCategory === 'phys' ? bossStats.def : bossStats.spd;
    const dmgToBoss = calcDamage({
      level: 50,
      power: mon.movePower,
      atk: pAtk,
      targetDef: bDef,
      stab: mon.stab,
      typeEff: mon.effVsBoss,
      atk31: mon.is31V,
      def31: true,
      itemMult: mon.itemDmgMult,
      shieldActive: shieldRem > 0,
    });
    bHp = Math.max(0, bHp - dmgToBoss);

    if (shieldRem > 0) {
      const breakPower = Math.floor(dmgToBoss * (mon.effVsBoss >= 2.0 ? 2.0 : 1.0) * 1.6);
      shieldRem = Math.max(0, shieldRem - breakPower);
      if (shieldRem === 0) shieldsBroken += 1;
    }

    while (thresholds.length > 0 && bHp > 0 && bHp / bMax <= thresholds[0]!) {
      thresholds.shift();
      shieldRem = shieldHp;
    }

    if (bHp <= 0) break;

    const bPow = turn % 3 === 0 ? bossAoePower : 90;
    const pDef = bossVsPhysDef ? mon.stats.def : mon.stats.spd;
    const dmgToPlayer = calcDamage({
      level: bossLevel,
      power: bPow,
      atk: bossStats.spa,
      targetDef: pDef,
      stab: 1.5,
      typeEff: mon.bossEffVsMon,
      atk31: true,
      def31: mon.is31V,
    });

    if (mon.is31V && !hp31Used && curHp >= mon.stats.hp * 0.4 && dmgToPlayer >= curHp) {
      curHp = 1 + Math.floor(mon.stats.hp * 0.1);
      hp31Used = true;
    } else {
      curHp -= dmgToPlayer;
    }

    if (curHp <= 0) {
      idx += 1;
      if (idx < party.length) {
        curHp = party[idx]!.stats.hp;
        hp31Used = false;
      }
    }
  }

  return {
    victory: bHp <= 0,
    turns: turn,
    shieldsBroken,
    survivors: party.length - idx,
    bossRemainingHp: bHp,
    bossMaxHp: bMax,
  };
}
