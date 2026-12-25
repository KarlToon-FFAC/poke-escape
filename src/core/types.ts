/**
 * Shared domain contracts for Poké Escape.
 * This module must stay free of Phaser, DOM, and Preact imports.
 */

export const ENGAGE_RADIUS_PX = 96;
export const COMMAND_COUNTDOWN_MS = 20_000;
export const SAVE_SCHEMA_VERSION = 1 as const;

export const CUIYE_LEAF_BAY = {
  mapId: 'emerald_leaf_bay',
  name: '翠叶林湾',
  /** GAME_DESIGN.md §4.1: 160 × 120 tiles. */
  widthTiles: 160,
  heightTiles: 120,
  tileSizePx: 16,
} as const;

export type PokemonType =
  | 'Normal' | 'Fire' | 'Water' | 'Grass' | 'Electric' | 'Ice'
  | 'Fighting' | 'Poison' | 'Ground' | 'Flying' | 'Psychic' | 'Bug'
  | 'Rock' | 'Ghost' | 'Dragon';

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type SixStats = Record<StatKey, number>;
export type StatusCondition = 'none' | 'poison' | 'paralysis' | 'burn' | 'sleep' | 'freeze';
export type BallKind = 'poke' | 'great' | 'ultra' | 'master' | 'heavy' | 'timer';

export interface MoveSlot {
  moveId: string;
  currentPp: number;
  maxPp: number;
  /** Optional realtime cooldown in milliseconds. Turn-based battles primarily use PP. */
  cooldownMs?: number;
}

export interface SpeciesConfig {
  dexId: number;
  cnName: string;
  types: [PokemonType] | [PokemonType, PokemonType];
  baseStats: SixStats;
  baseCatchRate: number;
}

export interface PokemonInstance {
  instanceId: string;
  dexId: number;
  nickname?: string;
  level: number;
  exp: number;
  ivs: SixStats;
  evs: SixStats;
  nature: string;
  isShiny: boolean;
  isAlpha: boolean;
  currentHp: number;
  maxHp: number;
  statusCondition: StatusCondition;
  moves: [MoveSlot?, MoveSlot?, MoveSlot?, MoveSlot?];
  heldItemId: string | null;
  caughtWithBall: BallKind | null;
  caughtInCurrentRun: boolean;
}

export type ItemCategory = 'ball' | 'medicine' | 'loot' | 'material' | 'key' | 'captured_ball' | 'lost_case';

export interface ItemDef {
  itemId: string;
  name: string;
  category: ItemCategory;
  width: number;
  height: number;
  safePocketForbidden: boolean;
  score: number;
}

export interface GridItemPlacement {
  uid: string;
  itemId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
  quantity: number;
  safePocketForbidden: boolean;
  payload?: {
    capturedPokemon?: PokemonInstance;
    lostPokeCaseId?: string;
  };
}

export interface SafePocket {
  width: number;
  height: number;
  items: GridItemPlacement[];
}

export interface InventoryGrid {
  width: number;
  height: number;
  items: GridItemPlacement[];
  safePocket: SafePocket;
}

export interface LostPokeCase {
  caseId: string;
  ownerPlayerId: string;
  droppedAt: { x: number; y: number; timestampMs: number };
  carriedByPlayerId: string | null;
  gridSize: { w: 2; h: 2 };
  partySnapshot: PokemonInstance[];
  droppedItems: GridItemPlacement[];
}

export type HideoutFacilityId =
  | 'pokemon_center'
  | 'ranch_pc'
  | 'workshop'
  | 'training_ground'
  | 'locker'
  | 'intel_desk';

export type HideoutMerchantId =
  | 'merchant_akai'
  | 'merchant_mei'
  | 'merchant_tieshan'
  | 'merchant_lin';

export type HideoutPavingId = 'paving_stone' | 'paving_wood';

export type HideoutDecorId =
  | 'decor_flowerbed'
  | 'decor_fence'
  | 'decor_lamp'
  | 'decor_campfire'
  | 'decor_bench'
  | 'decor_banner'
  | 'statue_articuno'
  | 'statue_zapdos'
  | 'statue_moltres'
  | 'statue_mewtwo';

export type HideoutBuildingId =
  | HideoutFacilityId
  | HideoutMerchantId
  | HideoutPavingId
  | HideoutDecorId;

export type HideoutPlaceableCategory = 'facility' | 'merchant' | 'paving' | 'decor';
export type HideoutLayer = 'ground' | 'object';

export interface HideoutBuildingFootprint {
  buildingId: HideoutBuildingId;
  category: HideoutPlaceableCategory;
  widthTiles: number;
  heightTiles: number;
  doorOffsetX: number;
  doorOffsetY: number;
  layer: HideoutLayer;
  walkable: boolean;
  collides: boolean;
}

export interface HideoutPlacement {
  buildingId: HideoutBuildingId;
  tileX: number;
  tileY: number;
  level: number;
  /**
   * Optional mirror of the Pokémon instanceIds assigned to this production facility
   * (Palworld-style worker crafting). Source of truth is HideoutState.facilityWorkers;
   * kept in sync by the worker assignment helpers. Absent on legacy saves.
   */
  assignedWorkerIds?: string[];
}

/** Production facility -> assigned worker Pokémon instanceIds. */
export type FacilityWorkerAssignments = Partial<Record<HideoutFacilityId, string[]>>;

export interface HideoutState {
  placements: HideoutPlacement[];
  pavings: HideoutPlacement[];
  unlockedBuildingIds: HideoutBuildingId[];
  /**
   * Optional Palworld-style facility worker assignments (facilityId -> Pokémon instanceIds).
   * Optional so legacy serialized saves remain valid; treated as empty when absent.
   */
  facilityWorkers?: FacilityWorkerAssignments;
}

export type HideoutInteractionKind = 'facility' | 'merchant';

export interface HideoutInteraction {
  buildingId: HideoutFacilityId | HideoutMerchantId;
  kind: HideoutInteractionKind;
  playerId: string;
}

export const HIDEOUT_FACILITY_IDS: readonly HideoutFacilityId[] = [
  'pokemon_center',
  'ranch_pc',
  'workshop',
  'training_ground',
  'locker',
  'intel_desk',
];

export const HIDEOUT_MERCHANT_IDS: readonly HideoutMerchantId[] = [
  'merchant_akai',
  'merchant_mei',
  'merchant_tieshan',
  'merchant_lin',
];

export const HIDEOUT_PAVING_IDS: readonly HideoutPavingId[] = ['paving_stone', 'paving_wood'];

export const HIDEOUT_DECOR_IDS: readonly HideoutDecorId[] = [
  'decor_flowerbed',
  'decor_fence',
  'decor_lamp',
  'decor_campfire',
  'decor_bench',
  'decor_banner',
  'statue_articuno',
  'statue_zapdos',
  'statue_moltres',
  'statue_mewtwo',
];

export type BossSpeciesId = 144 | 145 | 146 | 150;

export type BossKeyItemId =
  | 'key_frost_seal'
  | 'key_thunder_seal'
  | 'key_flame_seal'
  | 'key_mewtwo_card';

export const BOSS_KEY_BY_SPECIES: Readonly<Record<BossSpeciesId, BossKeyItemId>> = {
  144: 'key_frost_seal',
  145: 'key_thunder_seal',
  146: 'key_flame_seal',
  150: 'key_mewtwo_card',
};

export interface MapZone {
  zoneId: string;
  name: string;
  riskTier: 1 | 2 | 3;
  bounds: { x: number; y: number; w: number; h: number };
}

export interface PatrolSpawn {
  spawnId: string;
  dexId: number;
  zoneId: string;
  level: number;
  x: number;
  y: number;
  isElite: boolean;
}

export interface BossSpawn {
  bossId: string;
  dexId: BossSpeciesId;
  zoneId: string;
  x: number;
  y: number;
  /** Required Boss chamber keycard or seal key item ID (e.g. key_frost_seal). */
  requiredKeyItemId?: BossKeyItemId | string;
}

export interface LootPoint {
  lootId: string;
  zoneId: string;
  x: number;
  y: number;
  itemId: string;
}

export interface ExtractionPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  channelSeconds: number;
}

export interface ExtractionScoreResult {
  exploredZoneIds: string[];
  defeatedNormalCount: number;
  defeatedEliteCount: number;
  defeatedBossCount: number;
  capturedScore: number;
  lootScore: number;
  rescuedCaseCount: number;
  totalScore: number;
  extractionTier: 'RunThrough' | 'ValidBasic' | 'ValidHigh' | 'ValidMaster';
}

export type EncounterType = 'wild' | 'elite' | 'trainer' | 'boss_alpha';
export type BattlePhase = 'WAITING_COMMANDS' | 'LOCKING' | 'RESOLVING' | 'ANIMATING' | 'ENDED';
export type CoopScale = '1v1' | '2v2' | '3v3' | '4v4';

export interface BattleAction {
  playerId: string;
  type: 'move' | 'throw_ball' | 'use_item' | 'switch' | 'escape' | 'smoke_bomb' | 'eject_button';
  moveId?: string;
  itemId?: string;
  targetEnemyId?: string;
  switchToSlotIndex?: number;
  submittedAtMs: number;
}

export interface BattleEncounterState {
  battleId: string;
  encounterType: EncounterType;
  anchor: { x: number; y: number };
  engageRadiusPx: number;
  allowMidBattleJoin: false;
  playerCount: number;
  coopScale: CoopScale;
  encounterSeed: number;
  participantPlayerIds: string[];
  outsidePlayerIds: string[];
  enemyEntityIds: string[];
  leaderEnemyId: string | null;
  turn: number;
  phase: BattlePhase;
  deadlineAt: number;
  commandCountdownMs: typeof COMMAND_COUNTDOWN_MS;
}

export interface SavePayload {
  stash: GridItemPlacement[];
  party: PokemonInstance[];
  pcBox: PokemonInstance[];
  hideout: HideoutState;
  pokedexSeen: number[];
  pokedexCaught: number[];
  extractionScoreBest: number;
  settings: { volume: number; touchScale: number; fastBattleAnim: boolean };
}

export interface SaveData {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  updatedAt: number;
  profileId: string;
  checksum: string;
  payload: SavePayload;
}

export type ClientCommand =
  | { type: 'MOVE_INPUT'; playerId: string; seq: number; dx: number; dy: number; sprint: boolean }
  | { type: 'LOOT_CLAIM'; playerId: string; containerId: string; itemId: string }
  | { type: 'TRIGGER_ENGAGE'; playerId: string; targetEntityId: string }
  | { type: 'BATTLE_CMD'; playerId: string; battleId: string; turn: number; action: BattleAction }
  | { type: 'START_EXTRACT'; playerId: string; zoneId: string }
  | { type: 'HIDEOUT_PLACE'; playerId: string; placement: HideoutPlacement }
  | { type: 'HIDEOUT_MOVE'; playerId: string; buildingId: HideoutBuildingId; tileX: number; tileY: number }
  | { type: 'HIDEOUT_REMOVE'; playerId: string; buildingId: HideoutBuildingId; tileX: number; tileY: number };

export interface WorldSnapshot {
  serverTick: number;
  players: { playerId: string; x: number; y: number }[];
}

export interface DomainEvent {
  type: string;
  atMs: number;
}

export type SessionMode =
  | 'local'
  | 'p2p-host'
  | 'p2p-client'
  | 'manual-sdp-host'
  | 'manual-sdp-client'
  | 'lan-ws-host'
  | 'lan-ws-client'
  | 'ws-client';

export interface SessionAdapter {
  readonly mode: SessionMode;
  readonly localPlayerId: string;
  sendCommand(cmd: ClientCommand): void;
  onSnapshot(cb: (snapshot: WorldSnapshot) => void): () => void;
  onEvent(cb: (event: DomainEvent) => void): () => void;
  disconnect(): Promise<void>;
}
