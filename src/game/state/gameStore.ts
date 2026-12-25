import {
  ATMOSPHERE_META,
  loadSavedAtmosphere,
  nextAtmosphereMode,
  saveAtmosphere,
  type AtmosphereMode,
} from '../visuals/atmosphereConfig';
import { sfx } from '../audio/sfx';
import { playFanfare, playSfx } from '../../audio/audioManager';
import {
  BOSS_KEY_ALIASES,
  BOSS_KEY_REQUIREMENTS,
  ENGAGE_RADIUS_PX,
  HIDEOUT_DECOR_IDS,
  HIDEOUT_FACILITY_IDS,
  HIDEOUT_MERCHANT_IDS,
  HIDEOUT_PAVING_IDS,
  MERCHANTS_CATALOG,
  SAVE_SCHEMA_VERSION,
  addItemToPlacements,
  assignWorkerToFacility,
  buyFromMerchant,
  calcStats,
  calculateExtractionScore,
  canChallengeBoss,
  canCraftRecipe,
  claimBankruptcyRescue,
  countItemInPlacements,
  craftRecipeWithWorkers,
  createBattleEncounter,
  createLostPokeCase,
  getAssignedWorkerIds,
  isProductionFacility,
  loadGameData,
  releaseFacilityWorkers,
  resolveTurn,
  saveGameData,
  sellToMerchant,
  settleRanchProduction,
  submitBattleAction,
  unassignWorkerFromFacility,
  unlockBossTrophyStatue,
  upgradeBuilding,
  validateSquadForRaid,
  type BattleSession,
  type BossSpawn,
  type CanCraftRecipeResult,
  type CraftingState,
  type ExtractionScoreResult,
  type GridItemPlacement,
  type HideoutBuildingId,
  type HideoutFacilityId,
  type HideoutMerchantId,
  type HideoutPlacement,
  type HideoutState,
  type PokemonInstance,
  type RescueChoiceDexId,
  type SaveData,
  type StatKey,
} from '../../core';
import {
  bossDexIdToTargetId,
  buildInventoryGrid,
  createPlacement,
  createStarterPcCompanions,
  createStarterPokemon,
  getItemDefSafe,
  getSpeciesSafe,
  grantBattleExp,
  healPartyFull,
  normalizeCoreDexId,
  normalizeCoreItemId,
  rollBattleVictoryLoot,
  sanitizePokemonInstance,
  type ExpGainSummary,
  type WorkerFacilityId,
} from './coreAdapter';
import { canPlaceHideoutItem } from '../maps/hideoutMapData';
import { HIDEOUT_CATALOG, HIDEOUT_CATALOG_BY_ID, type BuildTabId } from './hideoutCatalog';

const META_STORAGE_KEY = 'poke_escape_meta_v1';
const LOCAL_PLAYER_ID = 'player_local';

export type ActiveSceneId = 'hideout' | 'raid';
export type BuildToolMode = 'place' | 'move' | 'demolish';

export interface EncounterPreviewRequest {
  entityId: string;
  dexId: number;
  cnName: string;
  level: number;
  isElite: boolean;
  isBoss: boolean;
  zoneName: string;
  anchor: { x: number; y: number };
  engageRadiusPx: number;
  bossId?: string;
}

export interface BossGatePrompt {
  boss: BossSpawn;
  bossName: string;
  altarName: string;
  requiredKeyItemId: string;
  requiredKeyName: string;
  heldInBag: number;
  heldInSafePocket: number;
  canEnter: boolean;
  zoneName: string;
}

export interface BattlePostSummary {
  outcome: 'victory' | 'captured' | 'escaped' | 'wiped_out';
  title: string;
  details: string[];
  expSummary?: ExpGainSummary;
  lootDrops?: Array<{ itemId: string; name: string; quantity: number }>;
  capturedNames?: string[];
  lostItemsCount?: number;
  savedSafePocketCount?: number;
}

export interface RaidHudState {
  zoneName: string;
  exploredZones: string[];
  raidScore: number;
  lootCount: number;
  defeatedNormalCount: number;
  defeatedEliteCount: number;
  defeatedBossCount: number;
  defeatedCount: number;
  capturedCount: number;
  capturedScore: number;
  activeBosses: {
    bossId: string;
    dexId: number;
    cnName: string;
    x: number;
    y: number;
    requiredKeyItemId: string;
    unlocked: boolean;
  }[];
  extracting: { pointName: string; remainingSec: number; totalSec: number } | null;
  playerTile: { x: number; y: number };
  minimapDataUrl: string | null;
  extractionPoints: { id: string; name: string; x: number; y: number }[];
}

export interface PersistentMeta {
  credits: number;
  merchantTrust: Record<HideoutMerchantId, number>;
  coopSimPlayers: 1 | 2 | 3 | 4;
  lastRescueAtMs: number | null;
}

export interface UIStateSnapshot {
  scene: ActiveSceneId;
  bootLoaded: boolean;
  bootProgress: number;
  bootStatusText: string;
  save: SaveData;
  partnerDexId: number;
  credits: number;
  merchantTrust: Record<HideoutMerchantId, number>;
  coopSimPlayers: 1 | 2 | 3 | 4;
  bagItems: GridItemPlacement[];
  safePocketItems: GridItemPlacement[];
  interactPrompt: string | null;
  toastMessage: string | null;
  // Hideout Build Mode
  buildMode: boolean;
  buildTab: BuildTabId;
  buildTool: BuildToolMode;
  selectedBuildingId: HideoutBuildingId;
  movingSource: HideoutPlacement | null;
  // Modals & Overlays
  activeFacilityModal: HideoutFacilityId | HideoutMerchantId | null;
  activeBossGate: BossGatePrompt | null;
  activeEncounter: EncounterPreviewRequest | null;
  activeBattle: BattleSession | null;
  battleSelectedEnemyId: string | null;
  battlePostSummary: BattlePostSummary | null;
  activeSettlement: ExtractionScoreResult | null;
  lastRanchProductionMsg: string | null;
  fullMapOpen: boolean;
  bagModalOpen: boolean;
  settingsOpen: boolean;
  atmosphere: AtmosphereMode;
  sfxEnabled: boolean;
  // Raid HUD
  raidHud: RaidHudState;
}

export function createDefaultHideoutState(): HideoutState {
  return {
    placements: [
      { buildingId: 'pokemon_center', tileX: 14, tileY: 11, level: 1 },
      { buildingId: 'locker', tileX: 19, tileY: 11, level: 1 },
      { buildingId: 'workshop', tileX: 24, tileY: 11, level: 1 },
      { buildingId: 'ranch_pc', tileX: 29, tileY: 11, level: 1 },
      { buildingId: 'merchant_akai', tileX: 14, tileY: 17, level: 1 },
      { buildingId: 'merchant_mei', tileX: 25, tileY: 17, level: 1 },
      { buildingId: 'decor_campfire', tileX: 20, tileY: 17, level: 1 },
      { buildingId: 'decor_lamp', tileX: 17, tileY: 15, level: 1 },
      { buildingId: 'decor_flowerbed', tileX: 23, tileY: 15, level: 1 },
    ],
    pavings: [
      { buildingId: 'paving_stone', tileX: 15, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 16, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 17, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 18, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 19, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 20, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 21, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 22, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 23, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 24, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 25, tileY: 14, level: 1 },
      { buildingId: 'paving_wood', tileX: 20, tileY: 15, level: 1 },
      { buildingId: 'paving_wood', tileX: 20, tileY: 16, level: 1 },
    ],
    unlockedBuildingIds: [
      ...HIDEOUT_FACILITY_IDS,
      ...HIDEOUT_MERCHANT_IDS,
      ...HIDEOUT_PAVING_IDS,
      ...HIDEOUT_DECOR_IDS,
    ],
    facilityWorkers: {},
  };
}

function createDefaultStash(): GridItemPlacement[] {
  return [
    createPlacement('poke_ball', 8, 0),
    createPlacement('great_ball', 3, 1),
    createPlacement('potion', 5, 2),
    createPlacement('super_potion', 2, 3),
    createPlacement('mat_emerald_wood', 10, 4),
    createPlacement('mat_iron_scrap', 8, 5),
    createPlacement('mat_ore', 6, 6),
    createPlacement('mat_ruin_slate', 4, 7),
    createPlacement('mat_alpha_trophy', 2, 8),
    createPlacement('mat_ice_crystal', 3, 9),
  ];
}

function createDefaultRaidBag(): GridItemPlacement[] {
  return [
    createPlacement('poke_ball', 6, 0),
    createPlacement('great_ball', 2, 1),
    createPlacement('potion', 4, 2),
    createPlacement('oran_berry', 3, 3),
    createPlacement('smoke_bomb', 1, 4),
  ];
}

function createDefaultSave(): SaveData {
  const starter1 = createStarterPokemon(25, 14);
  const starter2 = createStarterPokemon(1, 13);
  const pcCompanions = createStarterPcCompanions();
  const hideout = createDefaultHideoutState();
  // Pre-assign Growlithe (in PC Box, so active party remains free to depart!) to Workshop
  if (pcCompanions[0]) {
    assignWorkerToFacility(hideout, 'workshop', pcCompanions[0].instanceId);
  }
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    updatedAt: Date.now(),
    profileId: 'local_trainer',
    checksum: 'init',
    payload: {
      stash: createDefaultStash(),
      party: [starter1, starter2],
      pcBox: pcCompanions,
      hideout,
      pokedexSeen: [1, 25, 58, 60],
      pokedexCaught: [1, 25, 58, 60],
      extractionScoreBest: 0,
      settings: { volume: 0.7, touchScale: 1, fastBattleAnim: false },
    },
  };
}

function createDefaultMeta(): PersistentMeta {
  return {
    credits: 3200,
    merchantTrust: {
      merchant_akai: 0,
      merchant_mei: 0,
      merchant_tieshan: 0,
      merchant_lin: 0,
    },
    coopSimPlayers: 1,
    lastRescueAtMs: null,
  };
}

function normalizeStashPlacements(items: GridItemPlacement[]): GridItemPlacement[] {
  const result: GridItemPlacement[] = [];
  for (const it of items) {
    if (!it || it.quantity <= 0) continue;
    const normId = normalizeCoreItemId(it.itemId);
    addItemToPlacements(result, normId, it.quantity);
  }
  return result;
}

function loadInitialSave(): SaveData {
  const loaded = loadGameData();
  if (loaded.ok) {
    const p = loaded.data.payload;
    const party = (p.party?.length ? p.party : [createStarterPokemon(25, 14)]).map(sanitizePokemonInstance);
    const pcBox = (p.pcBox ?? []).map(sanitizePokemonInstance);
    const stash = normalizeStashPlacements(p.stash ?? []);
    return {
      ...loaded.data,
      payload: {
        ...p,
        party,
        pcBox,
        stash,
        hideout: p.hideout ?? createDefaultHideoutState(),
        pokedexSeen: p.pokedexSeen ?? [25],
        pokedexCaught: p.pokedexCaught ?? [25],
        extractionScoreBest: p.extractionScoreBest ?? 0,
        settings: p.settings ?? { volume: 0.7, touchScale: 1, fastBattleAnim: false },
      },
    };
  }
  const fresh = createDefaultSave();
  return saveGameData({ updatedAt: fresh.updatedAt, profileId: fresh.profileId, payload: fresh.payload });
}

function loadInitialMeta(): PersistentMeta {
  const fallback = createDefaultMeta();
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistentMeta>;
    return {
      credits: typeof parsed.credits === 'number' ? parsed.credits : fallback.credits,
      merchantTrust: { ...fallback.merchantTrust, ...(parsed.merchantTrust ?? {}) },
      coopSimPlayers: parsed.coopSimPlayers ?? 1,
      lastRescueAtMs: parsed.lastRescueAtMs ?? null,
    };
  } catch {
    return fallback;
  }
}

type Listener = (state: UIStateSnapshot) => void;

class GameStore {
  private listeners = new Set<Listener>();
  private toastTimer: number | null = null;
  private onSceneSwitch: ((target: ActiveSceneId) => void) | null = null;
  private onHideoutRefresh: (() => void) | null = null;
  private onRaidEntityDefeated: ((entityId: string) => void) | null = null;
  private meta: PersistentMeta;

  public state: UIStateSnapshot;

  constructor() {
    const save = loadInitialSave();
    this.meta = loadInitialMeta();
    this.state = {
      scene: 'hideout',
      bootLoaded: false,
      bootProgress: 0,
      bootStatusText: '正在准备像素资源...',
      save,
      partnerDexId: save.payload.party[0]?.dexId ?? 25,
      credits: this.meta.credits,
      merchantTrust: { ...this.meta.merchantTrust },
      coopSimPlayers: this.meta.coopSimPlayers,
      bagItems: createDefaultRaidBag(),
      safePocketItems: [createPlacement('key_articuno_seal', 1, 0)],
      interactPrompt: null,
      toastMessage: null,
      buildMode: false,
      buildTab: 'facility',
      buildTool: 'place',
      selectedBuildingId: 'pokemon_center',
      movingSource: null,
      activeFacilityModal: null,
      activeBossGate: null,
      activeEncounter: null,
      activeBattle: null,
      battleSelectedEnemyId: null,
      battlePostSummary: null,
      activeSettlement: null,
      lastRanchProductionMsg: null,
      fullMapOpen: false,
      bagModalOpen: false,
      settingsOpen: false,
      atmosphere: loadSavedAtmosphere(),
      sfxEnabled: sfx.isEnabled(),
      raidHud: {
        zoneName: '海岸湾码头',
        exploredZones: ['coast_bay'],
        raidScore: 0,
        lootCount: 0,
        defeatedNormalCount: 0,
        defeatedEliteCount: 0,
        defeatedBossCount: 0,
        defeatedCount: 0,
        capturedCount: 0,
        capturedScore: 0,
        activeBosses: [],
        extracting: null,
        playerTile: { x: 20, y: 100 },
        minimapDataUrl: null,
        extractionPoints: [],
      },
    };
    this.persistAll();
  }

  public setBootProgress(progress: number, statusText: string): void {
    this.state.bootProgress = Math.max(0, Math.min(1, progress));
    this.state.bootStatusText = statusText;
    this.emit();
  }

  public markBootComplete(): void {
    this.state.bootProgress = 1;
    this.state.bootLoaded = true;
    this.emit();
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  public bindSceneSwitch(cb: (target: ActiveSceneId) => void): void {
    this.onSceneSwitch = cb;
  }

  public bindSceneSwitcher(cb: (target: ActiveSceneId) => void): void {
    this.onSceneSwitch = cb;
  }

  public bindHideoutRefresh(cb: (() => void) | null): void {
    this.onHideoutRefresh = cb;
  }

  public bindRaidEntityDefeated(cb: ((entityId: string) => void) | null): void {
    this.onRaidEntityDefeated = cb;
  }

  private emit(): void {
    this.state = {
      ...this.state,
      partnerDexId: this.state.save.payload.party[0]?.dexId ?? 25,
      credits: this.meta.credits,
      merchantTrust: { ...this.meta.merchantTrust },
      coopSimPlayers: this.meta.coopSimPlayers,
    };
    for (const fn of this.listeners) {
      fn(this.state);
    }
  }

  private persistAll(): void {
    this.state.save = saveGameData({
      updatedAt: Date.now(),
      profileId: this.state.save.profileId,
      payload: this.state.save.payload,
    });
    try {
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(this.meta));
    } catch {
      // ignore restricted storage
    }
  }

  public showToast(msg: string, durationMs = 2800): void {
    this.state.toastMessage = msg;
    this.emit();
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.state.toastMessage = null;
      this.toastTimer = null;
      this.emit();
    }, durationMs);
  }

  public setInteractPrompt(prompt: string | null): void {
    if (this.state.interactPrompt === prompt) return;
    this.state.interactPrompt = prompt;
    this.emit();
  }

  // ==================== Scene Transitions ====================

  public enterScene(target: ActiveSceneId): void {
    if (target === 'raid') {
      this.launchRaid();
    } else {
      this.returnToHideout(false);
    }
  }

  public launchRaid(): boolean {
    const alive = this.state.save.payload.party.some((m) => m.currentHp > 0);
    if (!alive) {
      this.showToast('队伍全部濒死！请先前往宝可梦中心恢复后再出征。', 3200);
      return false;
    }

    // Core mutual exclusion check: assigned camp workers cannot simultaneously join a raid squad!
    const squadIds = this.state.save.payload.party.map((m) => m.instanceId);
    const squadCheck = validateSquadForRaid(this.state.save.payload.hideout, squadIds);
    if (!squadCheck.ok) {
      this.showToast(`无法出征：${squadCheck.reasons[0] ?? '队伍中有正在藏身处派驻干活的宝可梦，请先撤回派驻！'}`, 4000);
      return false;
    }

    if (this.state.bagItems.length === 0) {
      for (const defaultId of ['poke_ball', 'potion']) {
        const avail = countItemInPlacements(this.state.save.payload.stash, defaultId);
        if (avail > 0) {
          this.transferItem('stash', 'bag', defaultId, Math.min(avail, 4), true);
        }
      }
    }

    this.state.scene = 'raid';
    this.state.buildMode = false;
    this.state.activeFacilityModal = null;
    this.state.activeBossGate = null;
    this.state.activeEncounter = null;
    this.state.activeBattle = null;
    this.state.battlePostSummary = null;
    this.state.activeSettlement = null;
    this.state.fullMapOpen = false;
    this.state.bagModalOpen = false;
    this.state.settingsOpen = false;
    this.state.raidHud = {
      ...this.state.raidHud,
      zoneName: '海岸湾码头',
      exploredZones: ['coast_bay'],
      raidScore: 0,
      lootCount: 0,
      defeatedNormalCount: 0,
      defeatedEliteCount: 0,
      defeatedBossCount: 0,
      defeatedCount: 0,
      capturedCount: 0,
      capturedScore: 0,
      extracting: null,
    };
    this.emit();
    this.onSceneSwitch?.('raid');
    this.showToast('已抵达【翠叶林湾】！探索搜刮、刷卡战神兽并安全撤离！', 3200);
    return true;
  }

  public returnToHideout(fromWipeout = false): void {
    this.state.scene = 'hideout';
    this.state.activeBossGate = null;
    this.state.activeEncounter = null;
    this.state.activeBattle = null;
    this.state.battlePostSummary = null;
    this.state.activeSettlement = null;
    this.state.fullMapOpen = false;
    this.state.bagModalOpen = false;
    if (fromWipeout) {
      this.state.save.payload.party = healPartyFull(this.state.save.payload.party);
      this.persistAll();
    }
    this.emit();
    this.onSceneSwitch?.('hideout');
  }

  // ==================== Hideout Grid Build Mode ====================

  public toggleBuildMode(force?: boolean): void {
    const next = force ?? !this.state.buildMode;
    this.state.buildMode = next;
    this.state.movingSource = null;
    if (next) {
      this.state.activeFacilityModal = null;
      this.state.bagModalOpen = false;
      this.state.settingsOpen = false;
    }
    this.emit();
  }

  public setBuildTab(tab: BuildTabId): void {
    this.state.buildTab = tab;
    const first = HIDEOUT_CATALOG.find((c) => c.tab === tab);
    if (first) this.state.selectedBuildingId = first.buildingId;
    this.state.buildTool = 'place';
    this.state.movingSource = null;
    this.emit();
  }

  public setBuildTool(tool: BuildToolMode): void {
    this.state.buildTool = tool;
    this.state.movingSource = null;
    this.emit();
  }

  public selectBuilding(id: HideoutBuildingId): void {
    this.state.selectedBuildingId = id;
    this.state.buildTool = 'place';
    this.state.movingSource = null;
    this.emit();
  }

  public setMovingSource(src: HideoutPlacement | null): void {
    this.state.movingSource = src;
    this.emit();
  }

  public placeHideoutItem(placement: HideoutPlacement): boolean {
    playSfx('build_place');
    const hideout = this.state.save.payload.hideout;
    const cat = HIDEOUT_CATALOG_BY_ID.get(placement.buildingId);
    if (!cat) return false;
    if (!canPlaceHideoutItem(hideout, placement.buildingId, placement.tileX, placement.tileY)) {
      this.showToast('此处无法放置（超出营地范围或与已有建筑重叠）');
      return false;
    }

    if (cat.layer === 'ground') {
      const idx = hideout.pavings.findIndex(
        (p) => p.tileX === placement.tileX && p.tileY === placement.tileY,
      );
      if (idx >= 0) hideout.pavings.splice(idx, 1);
      hideout.pavings.push({ ...placement });
    } else {
      let preservedLevel = placement.level || 1;
      let preservedWorkers: string[] | undefined;
      if (cat.category === 'facility' || cat.category === 'merchant' || placement.buildingId.startsWith('statue_')) {
        const existingIdx = hideout.placements.findIndex((p) => p.buildingId === placement.buildingId);
        if (existingIdx >= 0) {
          preservedLevel = hideout.placements[existingIdx]!.level;
          preservedWorkers = hideout.placements[existingIdx]!.assignedWorkerIds;
          hideout.placements.splice(existingIdx, 1);
        }
      }
      hideout.placements.push({
        ...placement,
        level: preservedLevel,
        ...(preservedWorkers ? { assignedWorkerIds: preservedWorkers } : {}),
      });
    }

    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    return true;
  }

  public removeHideoutItem(tileX: number, tileY: number): boolean {
    playSfx('build_demolish');
    const hideout = this.state.save.payload.hideout;
    const objIdx = hideout.placements.findIndex((p) => {
      const c = HIDEOUT_CATALOG_BY_ID.get(p.buildingId);
      const w = c?.widthTiles ?? 1;
      const h = c?.heightTiles ?? 1;
      return tileX >= p.tileX && tileX < p.tileX + w && tileY >= p.tileY && tileY < p.tileY + h;
    });
    if (objIdx >= 0) {
      const removed = hideout.placements.splice(objIdx, 1)[0]!;
      if (isProductionFacility(removed.buildingId)) {
        releaseFacilityWorkers(hideout, removed.buildingId);
      }
      this.persistAll();
      this.onHideoutRefresh?.();
      this.emit();
      this.showToast(`已拆除：${HIDEOUT_CATALOG_BY_ID.get(removed.buildingId)?.name ?? removed.buildingId}`);
      return true;
    }
    const pavIdx = hideout.pavings.findIndex((p) => p.tileX === tileX && p.tileY === tileY);
    if (pavIdx >= 0) {
      const removed = hideout.pavings.splice(pavIdx, 1)[0]!;
      this.persistAll();
      this.onHideoutRefresh?.();
      this.emit();
      this.showToast(`已移除铺路：${HIDEOUT_CATALOG_BY_ID.get(removed.buildingId)?.name ?? removed.buildingId}`);
      return true;
    }
    this.showToast('该格没有可拆除的建筑或铺路');
    return false;
  }

  // ==================== Hideout Facilities, Palworld Workers & Economy ====================

  public openFacilityModal(id: HideoutFacilityId | HideoutMerchantId | null): void {
    this.state.activeFacilityModal = id;
    if (id) {
      this.state.bagModalOpen = false;
      this.state.settingsOpen = false;
    }
    this.emit();
  }

  public getAllOwnedPokemon(): PokemonInstance[] {
    return [...this.state.save.payload.party, ...this.state.save.payload.pcBox];
  }

  public getFacilityWorkers(facilityId: WorkerFacilityId): PokemonInstance[] {
    const ids = getAssignedWorkerIds(this.state.save.payload.hideout, facilityId);
    const all = this.getAllOwnedPokemon();
    return ids
      .map((id) => all.find((p) => p.instanceId === id))
      .filter((p): p is PokemonInstance => Boolean(p));
  }

  public assignWorker(facilityId: WorkerFacilityId, pokemonId: string): boolean {
    const res = assignWorkerToFacility(this.state.save.payload.hideout, facilityId, pokemonId);
    if (!res.ok) {
      this.showToast(res.message, 3200);
      return false;
    }
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(res.message, 3000);
    return true;
  }

  public unassignWorker(facilityId: WorkerFacilityId, pokemonId: string): boolean {
    const res = unassignWorkerFromFacility(this.state.save.payload.hideout, facilityId, pokemonId);
    if (!res.ok) {
      this.showToast(res.message);
      return false;
    }
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(res.message);
    return true;
  }

  public getCraftingState(): CraftingState {
    return {
      hideout: this.state.save.payload.hideout,
      stash: this.state.save.payload.stash,
      gold: this.meta.credits,
      party: this.state.save.payload.party,
      pcBox: this.state.save.payload.pcBox,
    };
  }

  public checkRecipeCraftable(recipeId: string): CanCraftRecipeResult {
    return canCraftRecipe(this.getCraftingState(), recipeId);
  }

  public craftRecipeWithAssignedWorkers(recipeId: string): boolean {
    const res = craftRecipeWithWorkers(this.getCraftingState(), recipeId);
    if (!res.ok || !res.outputItemId) {
      const msg = res.check.messages[0] ?? '无法制作该配方';
      this.showToast(msg, 3400);
      return false;
    }
    this.meta.credits = res.remainingGold;
    this.persistAll();
    this.emit();
    const headline = res.summary.join(' · ') || `合成成功：${getItemDefSafe(res.outputItemId).name} ×${res.totalOutputQuantity}`;
    this.showToast(headline, 3800);
    return true;
  }

  public healAtPokemonCenter(): void {
    playFanfare('heal_chime');
    this.state.save.payload.party = healPartyFull(this.state.save.payload.party);
    this.persistAll();
    this.emit();
    this.showToast('宝可梦中心治疗完成！全队 HP、异常状态与招式 PP 已完全恢复。');
  }

  public claimRescueStarter(choiceDexId: RescueChoiceDexId): boolean {
    const res = claimBankruptcyRescue({
      choiceDexId,
      party: this.state.save.payload.party,
      pcBox: this.state.save.payload.pcBox,
      stashItems: this.state.save.payload.stash,
      gold: this.meta.credits,
      lastRescueAtMs: this.meta.lastRescueAtMs,
      nowMs: Date.now(),
      manualZeroMonRequest: this.state.save.payload.party.length === 0,
    });
    if (!res.ok) {
      this.showToast(`暂不符合救助条件：${res.reason}`);
      return false;
    }
    this.meta.lastRescueAtMs = Date.now();
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast('已领取护林员救助包（获赠初始宝可梦 + 补给物资）！');
    return true;
  }

  public setLeadPokemon(partyIndex: number): void {
    const party = this.state.save.payload.party;
    if (partyIndex <= 0 || partyIndex >= party.length) return;
    const [picked] = party.splice(partyIndex, 1);
    if (!picked) return;
    party.unshift(picked);
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(`已将 ${picked.nickname || getSpeciesSafe(picked.dexId).cnName} 设为首发伙伴！`);
  }

  public movePokemonToPc(partyIndex: number): void {
    const party = this.state.save.payload.party;
    if (party.length <= 1) {
      this.showToast('出战队伍至少需要保留 1 只宝可梦');
      return;
    }
    const [mon] = party.splice(partyIndex, 1);
    if (!mon) return;
    this.state.save.payload.pcBox.push(mon);
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(`已将 ${mon.nickname || getSpeciesSafe(mon.dexId).cnName} 存入牧场电脑`);
  }

  public movePokemonToParty(pcIndex: number): void {
    const party = this.state.save.payload.party;
    const pc = this.state.save.payload.pcBox;
    if (party.length >= 6) {
      this.showToast('出战队伍已满（最多 6 只），请先将 1 只移入牧场');
      return;
    }
    const [mon] = pc.splice(pcIndex, 1);
    if (!mon) return;
    party.push(mon);
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(`${mon.nickname || getSpeciesSafe(mon.dexId).cnName} 已加入出战队伍！`);
  }

  public upgradeHideoutFacility(buildingId: HideoutBuildingId): boolean {
    const res = upgradeBuilding(
      this.state.save.payload.hideout,
      buildingId,
      this.state.save.payload.stash,
      this.meta.credits,
    );
    if (!res.ok) {
      this.showToast(`升级失败：${res.reason}`);
      return false;
    }
    this.meta.credits = res.remainingGold;
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast(`${HIDEOUT_CATALOG_BY_ID.get(buildingId)?.name ?? buildingId} 已升级至 Lv.${res.newLevel}！`);
    return true;
  }

  public transferItem(
    from: 'stash' | 'bag' | 'safePocket',
    to: 'stash' | 'bag' | 'safePocket',
    itemId: string,
    quantity = 1,
    silent = false,
  ): boolean {
    if (from === to || quantity <= 0) return false;
    const def = getItemDefSafe(itemId);
    if (to === 'safePocket' && def.safePocketForbidden) {
      if (!silent) this.showToast(`【${def.name}】禁止放入安全口袋！`);
      return false;
    }

    const getList = (loc: 'stash' | 'bag' | 'safePocket'): GridItemPlacement[] =>
      loc === 'stash' ? this.state.save.payload.stash : loc === 'bag' ? this.state.bagItems : this.state.safePocketItems;

    const src = getList(from);
    const dst = getList(to);
    const avail = countItemInPlacements(src, def.itemId);
    if (avail < quantity) {
      if (!silent) this.showToast('数量不足');
      return false;
    }

    let remaining = quantity;
    for (let i = src.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = src[i]!;
      if (slot.itemId !== def.itemId) continue;
      const take = Math.min(slot.quantity, remaining);
      slot.quantity -= take;
      remaining -= take;
      if (slot.quantity <= 0) src.splice(i, 1);
    }

    addItemToPlacements(dst, def.itemId, quantity);
    this.persistAll();
    this.emit();
    if (!silent) {
      const label = to === 'stash' ? '藏身处仓库' : to === 'bag' ? '出征背包' : '安全口袋';
      sfx.playBagTransfer();
      this.showToast(`已转移 ${def.name} ×${quantity} → ${label}`);
    }
    return true;
  }

  public setAtmosphere(mode: AtmosphereMode): void {
    saveAtmosphere(mode);
    this.state.atmosphere = mode;
    sfx.playAtmosphereSwitch();
    this.emit();
    const m = ATMOSPHERE_META[mode];
    this.showToast(`营地光影已切换：${m.icon} ${m.label}`);
  }

  public cycleAtmosphere(): void {
    this.setAtmosphere(nextAtmosphereMode(this.state.atmosphere));
  }

  public setSfxEnabled(enabled: boolean): void {
    sfx.setEnabled(enabled);
    this.state.sfxEnabled = enabled;
    this.emit();
    this.showToast(enabled ? '🔊 复古音效已开启' : '🔇 复古音效已静音');
  }

  public useInventoryItem(
    location: 'stash' | 'bag' | 'safePocket',
    itemId: string,
    partyIndex = 0,
  ): boolean {
    const def = getItemDefSafe(itemId);
    const list =
      location === 'stash'
        ? this.state.save.payload.stash
        : location === 'bag'
          ? this.state.bagItems
          : this.state.safePocketItems;

    if (countItemInPlacements(list, def.itemId) <= 0) {
      this.showToast('物品数量不足');
      return false;
    }

    const party = this.state.save.payload.party;
    const target = party[partyIndex] ?? party[0];
    if (!target) {
      this.showToast('当前出战队伍为空');
      return false;
    }

    const spName = target.nickname || getSpeciesSafe(target.dexId).cnName;

    // Revive shard for fainted pokemon
    if (def.itemId === 'revive_shard') {
      const fainted = party.find((m) => m.currentHp <= 0);
      if (!fainted) {
        this.showToast('队伍中没有濒死的宝可梦');
        return false;
      }
      fainted.currentHp = Math.max(1, Math.floor(fainted.maxHp * 0.5));
      fainted.statusCondition = 'none';
      this.consumeOneFromList(list, def.itemId);
      sfx.playCrateOpen();
      this.persistAll();
      this.emit();
      this.showToast(`使用【${def.name}】复活了 ${fainted.nickname || getSpeciesSafe(fainted.dexId).cnName}！`);
      return true;
    }

    // Healing / status cure items
    if (def.healAmount || def.curesStatus) {
      const needsHeal = Boolean(def.healAmount) && target.currentHp < target.maxHp && target.currentHp > 0;
      const needsCure =
        Boolean(def.curesStatus) &&
        target.statusCondition !== 'none' &&
        (def.curesStatus === 'all' || target.statusCondition === def.curesStatus);

      if (!needsHeal && !needsCure) {
        this.showToast(`${spName} 当前状态良好，无需使用【${def.name}】`);
        return false;
      }

      if (def.healAmount && target.currentHp > 0) {
        target.currentHp = Math.min(target.maxHp, target.currentHp + def.healAmount);
      }
      if (needsCure) {
        target.statusCondition = 'none';
      }
      this.consumeOneFromList(list, def.itemId);
      sfx.playBagTransfer();
      this.persistAll();
      this.emit();
      this.showToast(`对 ${spName} 使用了【${def.name}】（HP ${target.currentHp}/${target.maxHp}）`);
      return true;
    }

    this.showToast(`【${def.name}】无法在背包中直接使用`);
    return false;
  }

  public discardInventoryItem(
    location: 'stash' | 'bag' | 'safePocket',
    itemId: string,
    quantity = 1,
  ): boolean {
    if (quantity <= 0) return false;
    const def = getItemDefSafe(itemId);
    const list =
      location === 'stash'
        ? this.state.save.payload.stash
        : location === 'bag'
          ? this.state.bagItems
          : this.state.safePocketItems;

    const avail = countItemInPlacements(list, def.itemId);
    if (avail < quantity) return false;

    let rem = quantity;
    for (let i = list.length - 1; i >= 0 && rem > 0; i--) {
      const slot = list[i]!;
      if (slot.itemId !== def.itemId) continue;
      const take = Math.min(slot.quantity, rem);
      slot.quantity -= take;
      rem -= take;
      if (slot.quantity <= 0) list.splice(i, 1);
    }

    sfx.playUiClick();
    this.persistAll();
    this.emit();
    this.showToast(`已丢弃 ${def.name} ×${quantity}`);
    return true;
  }

  private consumeOneFromList(list: GridItemPlacement[], itemId: string): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const slot = list[i]!;
      if (slot.itemId !== itemId) continue;
      slot.quantity -= 1;
      if (slot.quantity <= 0) list.splice(i, 1);
      return;
    }
  }

  public trainPartyPokemon(instanceId: string, statKey: StatKey): boolean {
    const mon = this.state.save.payload.party.find((m) => m.instanceId === instanceId);
    if (!mon) {
      this.showToast('请先选择出战队伍中的宝可梦');
      return false;
    }
    const costGold = 450;
    if (this.meta.credits < costGold) {
      this.showToast(`金币不足，特训需要 ${costGold} G`);
      return false;
    }
    const totalEvs = Object.values(mon.evs).reduce((a, b) => a + b, 0);
    if (mon.evs[statKey] >= 252 || totalEvs >= 510) {
      this.showToast('该项努力值或总努力值已达上限');
      return false;
    }
    this.meta.credits -= costGold;
    const trainers = this.getFacilityWorkers('training_ground');
    const evGain = 12 + trainers.length * 4;
    const expGain = 220 + trainers.length * 90;
    mon.evs[statKey] = Math.min(252, mon.evs[statKey] + evGain);
    mon.exp += expGain;
    while (mon.level < 100 && mon.exp >= (mon.level + 1) * (mon.level + 1) * 10) {
      mon.level += 1;
    }
    const sp = getSpeciesSafe(mon.dexId);
    const { stats } = calcStats(sp.baseStats, mon.ivs, mon.level, mon.evs, mon.nature);
    mon.maxHp = stats.hp;
    mon.currentHp = mon.maxHp;

    this.persistAll();
    this.emit();
    this.showToast(`${mon.nickname || sp.cnName} 完成特训！${statKey.toUpperCase()} EV +${evGain}，经验 +${expGain}`);
    return true;
  }

  public buyMerchantItem(merchantId: HideoutMerchantId, itemId: string, quantity = 1): boolean {
    playSfx('shop_coin');
    const trustPts = this.meta.merchantTrust[merchantId] ?? 0;
    const beforeGold = this.meta.credits;
    const res = buyFromMerchant({
      hideoutState: this.state.save.payload.hideout,
      merchantId,
      trustPoints: trustPts,
      itemId,
      quantity,
      gold: beforeGold,
      stashItems: this.state.save.payload.stash,
    });
    if (!res.ok) {
      this.showToast(`购买失败：${res.reason}`);
      return false;
    }
    const spent = Math.max(0, beforeGold - res.remainingGold);
    this.meta.credits = res.remainingGold;
    this.meta.merchantTrust[merchantId] = trustPts + res.trustGained;
    this.persistAll();
    this.emit();
    const def = getItemDefSafe(itemId);
    this.showToast(`购买成功：${def.name} ×${quantity}（-${spent} G，已入仓库）`);
    return true;
  }

  public sellStashItem(merchantId: HideoutMerchantId, itemId: string, quantity = 1): boolean {
    playSfx('shop_coin');
    const res = sellToMerchant({
      hideoutState: this.state.save.payload.hideout,
      merchantId,
      itemId,
      quantity,
      stashItems: this.state.save.payload.stash,
    });
    if (!res.ok) {
      this.showToast(`出售失败：${res.reason}`);
      return false;
    }
    this.meta.credits += res.goldEarned;
    this.meta.merchantTrust[merchantId] = (this.meta.merchantTrust[merchantId] ?? 0) + res.trustGained;
    this.persistAll();
    this.emit();
    const def = getItemDefSafe(itemId);
    this.showToast(`已向 ${MERCHANTS_CATALOG[merchantId].cnName} 出售 ${def.name} ×${quantity}（+${res.goldEarned} G）`);
    return true;
  }

  public setCoopSimPlayers(count: 1 | 2 | 3 | 4): void {
    this.meta.coopSimPlayers = count;
    this.persistAll();
    this.emit();
    this.showToast(`遭遇规模模拟已设为 ${count} 人小队（${count}v${count} 方案 A 兽群缩放）`);
  }

  // ==================== Raid Loot, Boss Keycard Gate & Real Turn-Based Battle ====================

  public addRaidItem(itemId: string, quantity: number, toSafePocket = false): void {
    const def = getItemDefSafe(itemId);
    const target = toSafePocket && !def.safePocketForbidden ? this.state.safePocketItems : this.state.bagItems;
    addItemToPlacements(target, def.itemId, quantity);
    this.emit();
  }

  public updateRaidHud(patch: Partial<RaidHudState>): void {
    this.state.raidHud = { ...this.state.raidHud, ...patch };
    this.emit();
  }

  public openBossGate(boss: BossSpawn, bossName: string, zoneName: string): void {
    const bossTargetId = bossDexIdToTargetId(boss.dexId);
    const requiredCoreKey = BOSS_KEY_REQUIREMENTS[bossTargetId];
    const inv = buildInventoryGrid(this.state.bagItems, this.state.safePocketItems);
    const check = canChallengeBoss(inv, bossTargetId);

    const aliases = new Set<string>([requiredCoreKey, ...(BOSS_KEY_ALIASES[requiredCoreKey] ?? [])]);
    const heldInBag = this.state.bagItems
      .filter((i) => aliases.has(i.itemId))
      .reduce((acc, i) => acc + i.quantity, 0);
    const heldInSafePocket = this.state.safePocketItems
      .filter((i) => aliases.has(i.itemId))
      .reduce((acc, i) => acc + i.quantity, 0);

    const altarNames: Record<number, string> = {
      144: '寒霜封印祭坛',
      145: '雷鸣圣柱祭坛',
      146: '烈焰密室封印门',
      150: '超梦基因实验室密室门',
    };

    this.state.activeBossGate = {
      boss,
      bossName,
      altarName: altarNames[boss.dexId] ?? '神兽封印祭坛',
      requiredKeyItemId: requiredCoreKey,
      requiredKeyName: getItemDefSafe(requiredCoreKey).name,
      heldInBag,
      heldInSafePocket,
      canEnter: check.ok,
      zoneName,
    };
    this.emit();
  }

  public closeBossGate(): void {
    this.state.activeBossGate = null;
    this.emit();
  }

  public confirmBossGateChallenge(): void {
    const gate = this.state.activeBossGate;
    if (!gate) return;
    if (!gate.canEnter) {
      this.showToast(`缺少【${gate.requiredKeyName}】，请通过搜刮高危补给箱或回家园工坊合成！`, 3400);
      return;
    }

    const boss = gate.boss;
    const bossName = gate.bossName;
    const zoneName = gate.zoneName;
    this.state.activeBossGate = null;

    this.triggerEncounter({
      entityId: boss.bossId,
      dexId: boss.dexId,
      cnName: bossName,
      level: boss.dexId === 150 ? 55 : 52,
      isElite: true,
      isBoss: true,
      zoneName,
      anchor: { x: boss.x * 16 + 8, y: boss.y * 16 + 8 },
      engageRadiusPx: ENGAGE_RADIUS_PX,
      bossId: boss.bossId,
    });
  }

  public triggerEncounter(req: EncounterPreviewRequest): void {
    const alive = this.state.save.payload.party.some((m) => m.currentHp > 0);
    if (!alive) {
      this.showToast('队伍已无可用宝可梦！');
      return;
    }

    const inv = buildInventoryGrid(this.state.bagItems, this.state.safePocketItems);
    const coreDex = normalizeCoreDexId(req.dexId);
    const bossTargetId = req.isBoss ? bossDexIdToTargetId(coreDex as 144 | 145 | 146 | 150) : undefined;

    const allPlayers = [
      {
        playerId: LOCAL_PLAYER_ID,
        x: req.anchor.x,
        y: req.anchor.y,
        party: this.state.save.payload.party,
        inventory: inv,
      },
    ];
    for (let i = 1; i < this.meta.coopSimPlayers; i++) {
      allPlayers.push({
        playerId: `coop_ally_${i}`,
        x: req.anchor.x + 24 * i,
        y: req.anchor.y,
        party: [createStarterPokemon(i === 1 ? 58 : i === 2 ? 60 : 143, Math.max(10, req.level))],
        inventory: buildInventoryGrid([], []),
      });
    }

    try {
      const session = createBattleEncounter({
        battleId: `battle_${Date.now()}`,
        encounterType: req.isBoss ? 'boss_alpha' : req.isElite ? 'elite' : 'wild',
        anchor: req.anchor,
        initiatorPlayerId: LOCAL_PLAYER_ID,
        allPlayers,
        primaryEnemyDexId: coreDex,
        primaryEnemyLevel: req.level,
        bossTargetId,
        engageRadiusPx: req.engageRadiusPx,
        encounterSeed: Math.floor(Math.random() * 1_000_000),
      });

      for (const eId of session.state.enemyEntityIds) {
        const dex = session.enemies[eId]?.pokemon.dexId;
        if (dex && !this.state.save.payload.pokedexSeen.includes(dex)) {
          this.state.save.payload.pokedexSeen.push(dex);
        }
      }

      if (session.consumedBossKey) {
        const keyName = getItemDefSafe(session.consumedBossKey.keyId).name;
        this.showToast(`已刷卡消耗 1 张【${keyName}】，传说神兽降临！`, 3200);
        this.state.raidHud = {
          ...this.state.raidHud,
          activeBosses: this.state.raidHud.activeBosses.map((b) =>
            b.bossId === req.bossId ? { ...b, unlocked: true } : b,
          ),
        };
      }

      this.state.activeEncounter = req;
      this.state.activeBattle = session;
      this.state.battleSelectedEnemyId = session.state.enemyEntityIds[0] ?? null;
      this.state.battlePostSummary = null;
      this.emit();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.showToast(`无法进入战斗：${message}`, 3200);
    }
  }

  public selectBattleTarget(enemyEntityId: string): void {
    this.state.battleSelectedEnemyId = enemyEntityId;
    this.emit();
  }

  public submitPlayerBattleCommand(action: {
    type: 'move' | 'throw_ball' | 'use_item' | 'switch' | 'escape' | 'smoke_bomb' | 'eject_button';
    moveId?: string;
    itemId?: string;
    targetEnemyId?: string;
    switchToSlotIndex?: number;
  }): void {
    const session = this.state.activeBattle;
    const req = this.state.activeEncounter;
    if (!session || !req || session.state.phase === 'ENDED') return;

    const aliveEnemyIds = session.state.enemyEntityIds.filter((id) => {
      const e = session.enemies[id];
      return e && !e.fainted && !e.capturedByPlayerId;
    });
    const targetEnemyId =
      action.targetEnemyId && aliveEnemyIds.includes(action.targetEnemyId)
        ? action.targetEnemyId
        : this.state.battleSelectedEnemyId && aliveEnemyIds.includes(this.state.battleSelectedEnemyId)
          ? this.state.battleSelectedEnemyId
          : aliveEnemyIds[0];

    const sub = submitBattleAction(session, {
      playerId: LOCAL_PLAYER_ID,
      type: action.type,
      moveId: action.moveId,
      itemId: action.itemId,
      targetEnemyId,
      switchToSlotIndex: action.switchToSlotIndex,
      submittedAtMs: Date.now(),
    });
    if (!sub.accepted) {
      this.showToast(`指令无效：${sub.reason ?? '请重试'}`);
      return;
    }

    for (const pid of session.state.participantPlayerIds) {
      if (pid === LOCAL_PLAYER_ID) continue;
      const allySlot = session.players[pid];
      if (!allySlot || allySlot.wipedOut || allySlot.escaped) continue;
      const allyMon = allySlot.party[allySlot.activeSlotIndex];
      const firstMove = allyMon?.moves.find((m) => m && m.currentPp > 0)?.moveId;
      submitBattleAction(session, {
        playerId: pid,
        type: 'move',
        moveId: firstMove,
        targetEnemyId: aliveEnemyIds[0],
        submittedAtMs: Date.now(),
      });
    }

    const updatedSession = resolveTurn(session, Date.now());

    const nextAlive = session.state.enemyEntityIds.filter((id) => {
      const e = session.enemies[id];
      return e && !e.fainted && !e.capturedByPlayerId;
    });
    if (!this.state.battleSelectedEnemyId || !nextAlive.includes(this.state.battleSelectedEnemyId)) {
      this.state.battleSelectedEnemyId = nextAlive[0] ?? null;
    }

    if (updatedSession.state.phase === 'ENDED') {
      this.finalizeBattle(updatedSession, req);
    }

    this.persistAll();
    this.emit();
  }

  private finalizeBattle(session: BattleSession, req: EncounterPreviewRequest): void {
    const playerSlot = session.players[LOCAL_PLAYER_ID];
    const capturedList = session.capturedByPlayerId[LOCAL_PLAYER_ID] ?? [];

    if (playerSlot?.wipedOut) {
      const lostCount = this.state.bagItems.reduce((acc, i) => acc + i.quantity, 0);
      const savedCount = this.state.safePocketItems.reduce((acc, i) => acc + i.quantity, 0);
      createLostPokeCase(
        LOCAL_PLAYER_ID,
        this.state.save.payload.party,
        buildInventoryGrid(this.state.bagItems, this.state.safePocketItems),
        { x: req.anchor.x, y: req.anchor.y, timestampMs: Date.now() },
      );
      this.state.bagItems = [];
      this.state.battlePostSummary = {
        outcome: 'wiped_out',
        title: '全员濒死 · 撤离失败！',
        details: [
          '已按搜打撤规则在原地掉落「迷失球盒」与普通背包物资。',
          `安全口袋内 ${savedCount} 件重要物品（如神兽封印卡）已安全保底带回。`,
          '护林员救援队将护送你返回藏身处宝可梦中心恢复。',
        ],
        lostItemsCount: lostCount,
        savedSafePocketCount: savedCount,
      };
      return;
    }

    if (playerSlot?.escaped) {
      this.state.battlePostSummary = {
        outcome: 'escaped',
        title: '成功脱离战斗！',
        details: ['你带着当前搜刮战利品安全撤离了遭遇点。'],
      };
      return;
    }

    const enemies = session.state.enemyEntityIds.map((id) => session.enemies[id]!);
    const defeatedEnemies = enemies.filter((e) => e.fainted || e.capturedByPlayerId);

    const capturedNames: string[] = [];
    for (const mon of capturedList) {
      const cleanMon = sanitizePokemonInstance(mon);
      const sp = getSpeciesSafe(cleanMon.dexId);
      capturedNames.push(`${sp.cnName} Lv.${cleanMon.level}`);
      if (!this.state.save.payload.pokedexCaught.includes(cleanMon.dexId)) {
        this.state.save.payload.pokedexCaught.push(cleanMon.dexId);
      }
      if (this.state.save.payload.party.length < 6) {
        this.state.save.payload.party.push(cleanMon);
      } else {
        this.state.save.payload.pcBox.push(cleanMon);
      }
    }

    const expSummary = grantBattleExp(
      this.state.save.payload.party,
      defeatedEnemies.map((e) => ({
        dexId: e.pokemon.dexId,
        level: e.pokemon.level,
        isBoss: e.isLegendaryBoss,
        isElite: e.isLeader || req.isElite,
      })),
    );

    const rawDrops = rollBattleVictoryLoot(
      defeatedEnemies.map((e) => ({
        dexId: e.pokemon.dexId,
        isBoss: e.isLegendaryBoss,
        isElite: e.isLeader || req.isElite,
      })),
    );
    const lootDrops = rawDrops.map((d) => {
      this.addRaidItem(d.itemId, d.quantity, false);
      return { itemId: d.itemId, name: getItemDefSafe(d.itemId).name, quantity: d.quantity };
    });

    const extraDetails: string[] = [];
    if (req.isBoss) {
      const statueId = unlockBossTrophyStatue(
        this.state.save.payload.hideout,
        req.dexId as 144 | 145 | 146 | 150,
      );
      extraDetails.push(`解锁藏身处荣誉雕像：${HIDEOUT_CATALOG_BY_ID.get(statueId)?.name ?? statueId}！`);
    }

    const addNormal = !req.isBoss && !req.isElite ? defeatedEnemies.length : 0;
    const addElite = !req.isBoss && req.isElite ? defeatedEnemies.length : 0;
    const addBoss = req.isBoss ? 1 : 0;
    const addCapScore = capturedList.reduce((acc, m) => acc + (m.isAlpha ? 90 : 45), 0);
    const scoreGain =
      addNormal * 12 +
      addElite * 45 +
      addBoss * 300 +
      addCapScore +
      rawDrops.reduce((acc, d) => acc + getItemDefSafe(d.itemId).score * d.quantity, 0);

    this.state.raidHud = {
      ...this.state.raidHud,
      defeatedNormalCount: this.state.raidHud.defeatedNormalCount + addNormal,
      defeatedEliteCount: this.state.raidHud.defeatedEliteCount + addElite,
      defeatedBossCount: this.state.raidHud.defeatedBossCount + addBoss,
      defeatedCount: this.state.raidHud.defeatedCount + defeatedEnemies.length,
      capturedCount: this.state.raidHud.capturedCount + capturedList.length,
      capturedScore: this.state.raidHud.capturedScore + addCapScore,
      raidScore: this.state.raidHud.raidScore + scoreGain,
    };

    this.onRaidEntityDefeated?.(req.entityId);

    this.state.battlePostSummary = {
      outcome: capturedList.length > 0 ? 'captured' : 'victory',
      title: capturedList.length > 0 ? `收服成功！获得 ${capturedNames.join('、')}` : '战斗胜利！',
      details: [
        `本次获得搜打撤积分 +${scoreGain}，全队存活宝可梦获得 ${expSummary.expGained} EXP。`,
        ...expSummary.levelUps.map((u) => `🎉 ${u.cnName} 升至 Lv.${u.toLevel}！`),
        ...extraDetails,
      ],
      expSummary,
      lootDrops,
      capturedNames,
    };
  }

  public closeBattleOverlay(): void {
    const wasWipedOut = this.state.battlePostSummary?.outcome === 'wiped_out';
    this.state.activeEncounter = null;
    this.state.activeBattle = null;
    this.state.battleSelectedEnemyId = null;
    this.state.battlePostSummary = null;
    if (wasWipedOut) {
      this.returnToHideout(true);
    } else {
      this.emit();
    }
  }

  // ==================== Real Extraction Settlement ====================

  public completeExtraction(): void {
    playFanfare('extract_success');
    const allLoot = [...this.state.bagItems, ...this.state.safePocketItems];
    const lootScore = allLoot.reduce((acc, it) => acc + getItemDefSafe(it.itemId).score * it.quantity, 0);

    const result = calculateExtractionScore({
      exploredZoneIds: this.state.raidHud.exploredZones,
      defeatedNormalCount: this.state.raidHud.defeatedNormalCount,
      defeatedEliteCount: this.state.raidHud.defeatedEliteCount,
      defeatedBossCount: this.state.raidHud.defeatedBossCount,
      capturedNormalCount: this.state.raidHud.capturedCount,
      capturedRareHighIvCount: 0,
      capturedShinyCount: 0,
      lootScore,
      rescuedCaseCount: 0,
    });

    for (const it of allLoot) {
      addItemToPlacements(this.state.save.payload.stash, it.itemId, it.quantity);
    }
    this.state.bagItems = [];
    this.state.safePocketItems = [];

    const ranchRes = settleRanchProduction(
      this.state.save.payload.hideout,
      this.state.save.payload.pcBox,
      result,
    );
    let ranchMsg: string | null = null;
    if (ranchRes.settled && ranchRes.rewards.length > 0) {
      for (const rw of ranchRes.rewards) {
        addItemToPlacements(this.state.save.payload.stash, rw.itemId, rw.quantity);
      }
      ranchMsg = `牧场打工产出：${ranchRes.rewards.map((r) => `${getItemDefSafe(r.itemId).name}×${r.quantity}`).join('、')}`;
    }

    const bonusGold = result.totalScore * 2;
    this.meta.credits += bonusGold;

    if (result.totalScore > this.state.save.payload.extractionScoreBest) {
      this.state.save.payload.extractionScoreBest = result.totalScore;
    }

    this.persistAll();
    this.state.activeSettlement = result;
    this.state.lastRanchProductionMsg = ranchMsg;
    this.emit();
    this.showToast(`撤离成功！获得 ${result.totalScore} 积分与 +${bonusGold} G，战利品已全部存入藏身处仓库！`, 3600);
  }

  // ==================== Save Export / Import / Reset ====================

  public exportSaveJson(): string {
    return JSON.stringify(
      {
        version: SAVE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        save: this.state.save,
        meta: this.meta,
        bagItems: this.state.bagItems,
        safePocketItems: this.state.safePocketItems,
      },
      null,
      2,
    );
  }

  public importSaveJson(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson) as {
        save?: SaveData;
        meta?: PersistentMeta;
        bagItems?: GridItemPlacement[];
        safePocketItems?: GridItemPlacement[];
      };
      if (!parsed.save?.payload?.party || !parsed.save?.payload?.hideout) {
        this.showToast('存档格式无效：缺少核心字段');
        return false;
      }
      this.state.save = saveGameData({
        updatedAt: Date.now(),
        profileId: parsed.save.profileId || 'imported_trainer',
        payload: {
          ...parsed.save.payload,
          party: parsed.save.payload.party.map(sanitizePokemonInstance),
          pcBox: (parsed.save.payload.pcBox ?? []).map(sanitizePokemonInstance),
          stash: normalizeStashPlacements(parsed.save.payload.stash ?? []),
        },
      });
      if (parsed.meta) {
        this.meta = { ...this.meta, ...parsed.meta };
      }
      if (Array.isArray(parsed.bagItems)) this.state.bagItems = normalizeStashPlacements(parsed.bagItems);
      if (Array.isArray(parsed.safePocketItems)) {
        this.state.safePocketItems = normalizeStashPlacements(parsed.safePocketItems);
      }
      this.persistAll();
      this.onHideoutRefresh?.();
      this.emit();
      this.showToast('存档导入成功！');
      return true;
    } catch {
      this.showToast('存档解析失败：请检查是否为合法 JSON');
      return false;
    }
  }

  public resetSaveData(): void {
    const fresh = createDefaultSave();
    this.state.save = saveGameData({
      updatedAt: fresh.updatedAt,
      profileId: fresh.profileId,
      payload: fresh.payload,
    });
    this.meta = createDefaultMeta();
    this.state.bagItems = createDefaultRaidBag();
    this.state.safePocketItems = [createPlacement('key_articuno_seal', 1, 0)];
    this.state.settingsOpen = false;
    this.persistAll();
    this.onHideoutRefresh?.();
    this.emit();
    this.showToast('已重置为初始存档！');
  }

  // ==================== UI Toggle Helpers ====================

  public toggleFullMap(force?: boolean): void {
    this.state.fullMapOpen = force ?? !this.state.fullMapOpen;
    this.emit();
  }

  public toggleBagModal(force?: boolean): void {
    const nextOpen = force ?? !this.state.bagModalOpen;
    playSfx(nextOpen ? 'bag_open' : 'ui_cancel');
    this.state.bagModalOpen = nextOpen;
    this.emit();
  }

  public toggleSettings(force?: boolean): void {
    this.state.settingsOpen = force ?? !this.state.settingsOpen;
    this.emit();
  }

  public closeAllModals(): void {
    this.state.activeFacilityModal = null;
    this.state.activeBossGate = null;
    this.state.fullMapOpen = false;
    this.state.bagModalOpen = false;
    this.state.settingsOpen = false;
    this.emit();
  }
}

export const gameStore = new GameStore();
