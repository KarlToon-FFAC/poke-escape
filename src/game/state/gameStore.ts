import {
  ENGAGE_RADIUS_PX,
  HIDEOUT_DECOR_IDS,
  HIDEOUT_FACILITY_IDS,
  HIDEOUT_MERCHANT_IDS,
  HIDEOUT_PAVING_IDS,
  SAVE_SCHEMA_VERSION,
  type BossSpawn,
  type ExtractionScoreResult,
  type GridItemPlacement,
  type HideoutBuildingId,
  type HideoutFacilityId,
  type HideoutMerchantId,
  type HideoutPlacement,
  type HideoutState,
  type PokemonInstance,
  type SaveData,
} from '../../core/types';
import { BOSS_KEY_BY_ID, HIDEOUT_CATALOG_BY_ID, type BuildTabId } from './hideoutCatalog';

const STORAGE_KEY = 'poke_escape_save_v1';

export type ActiveSceneId = 'hideout' | 'raid';
export type BuildToolMode = 'place' | 'move' | 'demolish';

export interface LootItemEntry {
  itemId: string;
  name: string;
  quantity: number;
  score: number;
  inSafePocket?: boolean;
  isBossKey?: boolean;
}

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
  zoneName: string;
}

export interface RaidHudState {
  zoneName: string;
  exploredZones: string[];
  raidScore: number;
  lootCount: number;
  defeatedCount: number;
  capturedCount: number;
  activeBosses: { bossId: string; dexId: number; cnName: string; x: number; y: number; requiredKeyItemId: string; unlocked: boolean }[];
  extracting: { pointName: string; remainingSec: number; totalSec: number } | null;
  playerTile: { x: number; y: number };
  minimapDataUrl: string | null;
  extractionPoints: { id: string; name: string; x: number; y: number }[];
}

export interface UIStateSnapshot {
  scene: ActiveSceneId;
  save: SaveData;
  partnerDexId: number;
  credits: number;
  /** Current run bag + persistent key items */
  bagItems: LootItemEntry[];
  safePocketItems: LootItemEntry[];
  interactPrompt: string | null;
  toastMessage: string | null;
  // Hideout Build Mode
  buildMode: boolean;
  buildTab: BuildTabId;
  buildTool: BuildToolMode;
  selectedBuildingId: HideoutBuildingId;
  movingSource: HideoutPlacement | null;
  // Modals
  activeFacilityModal: HideoutFacilityId | HideoutMerchantId | null;
  activeBossGate: BossGatePrompt | null;
  activeEncounter: EncounterPreviewRequest | null;
  activeSettlement: ExtractionScoreResult | null;
  fullMapOpen: boolean;
  bagModalOpen: boolean;
  // Raid HUD
  raidHud: RaidHudState;
}

/**
 * Hook for @Owen's real battle engine to replace the preview encounter modal once src/core/ merges.
 */
export type EncounterTriggerHook = (req: EncounterPreviewRequest) => boolean;

function createDefaultStarter(dexId: number, level: number): PokemonInstance {
  return {
    instanceId: `starter_${dexId}`,
    dexId,
    level,
    exp: 0,
    ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    nature: 'Hardy',
    isShiny: false,
    isAlpha: false,
    currentHp: 35 + level * 3,
    maxHp: 35 + level * 3,
    statusCondition: 'none',
    moves: [{ moveId: 'tackle', currentPp: 35, maxPp: 35 }],
    heldItemId: null,
    caughtWithBall: 'poke',
    caughtInCurrentRun: false,
  };
}

export function createDefaultHideoutState(): HideoutState {
  return {
    placements: [
      { buildingId: 'pokemon_center', tileX: 14, tileY: 11, level: 1 },
      { buildingId: 'locker', tileX: 19, tileY: 11, level: 1 },
      { buildingId: 'workshop', tileX: 24, tileY: 11, level: 1 },
      { buildingId: 'merchant_akai', tileX: 14, tileY: 17, level: 1 },
      { buildingId: 'decor_campfire', tileX: 20, tileY: 17, level: 1 },
      { buildingId: 'decor_lamp', tileX: 17, tileY: 15, level: 1 },
      { buildingId: 'decor_flowerbed', tileX: 13, tileY: 14, level: 1 },
    ],
    pavings: [
      { buildingId: 'paving_stone', tileX: 15, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 15, tileY: 15, level: 1 },
      { buildingId: 'paving_stone', tileX: 16, tileY: 15, level: 1 },
      { buildingId: 'paving_stone', tileX: 17, tileY: 16, level: 1 },
      { buildingId: 'paving_stone', tileX: 18, tileY: 15, level: 1 },
      { buildingId: 'paving_stone', tileX: 19, tileY: 15, level: 1 },
      { buildingId: 'paving_stone', tileX: 20, tileY: 14, level: 1 },
      { buildingId: 'paving_stone', tileX: 20, tileY: 15, level: 1 },
      { buildingId: 'paving_wood', tileX: 25, tileY: 14, level: 1 },
      { buildingId: 'paving_wood', tileX: 25, tileY: 15, level: 1 },
    ],
    unlockedBuildingIds: [
      ...HIDEOUT_FACILITY_IDS,
      ...HIDEOUT_MERCHANT_IDS,
      ...HIDEOUT_PAVING_IDS,
      ...HIDEOUT_DECOR_IDS,
    ],
  };
}

function createInitialSave(): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    updatedAt: Date.now(),
    profileId: 'local_trainer',
    checksum: 'v1',
    payload: {
      stash: [
        {
          uid: 'init_poke_ball',
          itemId: 'poke_ball',
          x: 0,
          y: 0,
          w: 1,
          h: 1,
          rotated: false,
          quantity: 10,
          safePocketForbidden: false,
        },
      ],
      party: [
        createDefaultStarter(25, 12),
        createDefaultStarter(1, 10),
        createDefaultStarter(4, 10),
        createDefaultStarter(7, 10),
      ],
      pcBox: [createDefaultStarter(133, 8)],
      hideout: createDefaultHideoutState(),
      pokedexSeen: [1, 4, 7, 25, 133],
      pokedexCaught: [1, 4, 7, 25, 133],
      extractionScoreBest: 0,
      settings: { volume: 0.8, touchScale: 1, fastBattleAnim: false },
    },
  };
}

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as SaveData;
    if (parsed?.schemaVersion !== SAVE_SCHEMA_VERSION || !parsed?.payload?.hideout) {
      return createInitialSave();
    }
    return parsed;
  } catch {
    return createInitialSave();
  }
}

class GameStore {
  private listeners = new Set<() => void>();
  private sceneSwitchHandler: ((target: ActiveSceneId) => void) | null = null;
  private hideoutRefreshHandler: (() => void) | null = null;
  private encounterResolveHandler: ((outcome: 'victory' | 'capture' | 'retreat', req: EncounterPreviewRequest) => void) | null = null;
  private bossUnlockHandler: ((bossId: string) => void) | null = null;
  public onEncounterTrigger: EncounterTriggerHook | null = null;
  private toastTimer: number | null = null;

  public state: UIStateSnapshot;

  constructor() {
    const save = loadSave();
    this.state = {
      scene: 'hideout',
      save,
      partnerDexId: save.payload.party[0]?.dexId ?? 25,
      credits: 450,
      bagItems: [
        { itemId: 'poke_ball', name: '精灵球', quantity: 8, score: 10 },
        { itemId: 'potion', name: '好伤药', quantity: 4, score: 15 },
      ],
      safePocketItems: [],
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
      activeSettlement: null,
      fullMapOpen: false,
      bagModalOpen: false,
      raidHud: {
        zoneName: '海岸湾码头',
        exploredZones: [],
        raidScore: 0,
        lootCount: 0,
        defeatedCount: 0,
        capturedCount: 0,
        activeBosses: [],
        extracting: null,
        playerTile: { x: 20, y: 100 },
        minimapDataUrl: null,
        extractionPoints: [],
      },
    };
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private persist(): void {
    try {
      this.state.save.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state.save));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  public bindSceneSwitch(handler: (target: ActiveSceneId) => void): void {
    this.sceneSwitchHandler = handler;
  }

  public bindHideoutRefresh(handler: (() => void) | null): void {
    this.hideoutRefreshHandler = handler;
  }

  public bindEncounterResolve(
    handler: ((outcome: 'victory' | 'capture' | 'retreat', req: EncounterPreviewRequest) => void) | null
  ): void {
    this.encounterResolveHandler = handler;
  }

  public bindBossUnlock(handler: ((bossId: string) => void) | null): void {
    this.bossUnlockHandler = handler;
  }

  public showToast(msg: string, durationMs = 2600): void {
    this.state.toastMessage = msg;
    this.emit();
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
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

  public enterScene(target: ActiveSceneId): void {
    this.state.scene = target;
    this.state.buildMode = false;
    this.state.movingSource = null;
    this.state.activeFacilityModal = null;
    this.state.activeBossGate = null;
    this.state.activeEncounter = null;
    this.state.fullMapOpen = false;
    this.state.bagModalOpen = false;
    if (target === 'raid') {
      this.state.raidHud = {
        ...this.state.raidHud,
        exploredZones: [],
        raidScore: 0,
        lootCount: 0,
        defeatedCount: 0,
        capturedCount: 0,
        extracting: null,
      };
    }
    this.emit();
    this.sceneSwitchHandler?.(target);
  }

  // --- Hideout Build Mode ---
  public toggleBuildMode(force?: boolean): void {
    if (this.state.scene !== 'hideout') return;
    this.state.buildMode = force ?? !this.state.buildMode;
    this.state.movingSource = null;
    if (this.state.buildMode) {
      this.state.activeFacilityModal = null;
      this.state.bagModalOpen = false;
    }
    this.emit();
  }

  public setBuildTab(tab: BuildTabId): void {
    this.state.buildTab = tab;
    this.state.buildTool = 'place';
    this.state.movingSource = null;
    const defaults: Record<BuildTabId, HideoutBuildingId> = {
      facility: 'pokemon_center',
      merchant: 'merchant_akai',
      decor_paving: 'paving_stone',
    };
    this.state.selectedBuildingId = defaults[tab];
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

  public setMovingSource(placement: HideoutPlacement | null): void {
    this.state.movingSource = placement;
    this.emit();
  }

  public placeHideoutItem(placement: HideoutPlacement): void {
    const meta = HIDEOUT_CATALOG_BY_ID.get(placement.buildingId);
    if (!meta) return;
    const hideout = this.state.save.payload.hideout;
    if (meta.layer === 'ground') {
      // Replace any paving on same tile
      hideout.pavings = hideout.pavings.filter(
        (p) => !(p.tileX === placement.tileX && p.tileY === placement.tileY)
      );
      hideout.pavings.push(placement);
    } else {
      // Unique rule for facilities & merchants: if already placed, relocate cleanly
      if (meta.category === 'facility' || meta.category === 'merchant') {
        hideout.placements = hideout.placements.filter((p) => p.buildingId !== placement.buildingId);
      }
      hideout.placements.push(placement);
    }
    this.persist();
    this.hideoutRefreshHandler?.();
    this.emit();
  }

  public removeHideoutItem(tileX: number, tileY: number): boolean {
    const hideout = this.state.save.payload.hideout;
    const idx = hideout.placements.findIndex((p) => {
      const m = HIDEOUT_CATALOG_BY_ID.get(p.buildingId);
      const w = m?.widthTiles ?? 1;
      const h = m?.heightTiles ?? 1;
      return tileX >= p.tileX && tileX < p.tileX + w && tileY >= p.tileY && tileY < p.tileY + h;
    });
    if (idx >= 0) {
      const removed = hideout.placements.splice(idx, 1)[0]!;
      this.persist();
      this.hideoutRefreshHandler?.();
      this.showToast(`已拆除 ${HIDEOUT_CATALOG_BY_ID.get(removed.buildingId)?.name ?? removed.buildingId}`);
      this.emit();
      return true;
    }
    const pIdx = hideout.pavings.findIndex((p) => p.tileX === tileX && p.tileY === tileY);
    if (pIdx >= 0) {
      hideout.pavings.splice(pIdx, 1);
      this.persist();
      this.hideoutRefreshHandler?.();
      this.showToast('已拆除铺路砖');
      this.emit();
      return true;
    }
    return false;
  }

  public openFacilityModal(id: HideoutFacilityId | HideoutMerchantId | null): void {
    this.state.activeFacilityModal = id;
    this.emit();
  }

  public healPartyFull(): void {
    for (const mon of this.state.save.payload.party) {
      mon.currentHp = mon.maxHp;
      mon.statusCondition = 'none';
    }
    this.persist();
    this.showToast('宝可梦中心：全队体力与状态已完全恢复！');
    this.emit();
  }

  public setPartnerDexId(dexId: number): void {
    this.state.partnerDexId = dexId;
    this.showToast('已切换营地跟随搭档！');
    this.hideoutRefreshHandler?.();
    this.emit();
  }

  // --- Inventory & Boss Keys ---
  public countKeyItem(itemId: string): { bag: number; safePocket: number; total: number } {
    const bag = this.state.bagItems.filter((i) => i.itemId === itemId).reduce((a, b) => a + b.quantity, 0);
    const safePocket = this.state.safePocketItems
      .filter((i) => i.itemId === itemId)
      .reduce((a, b) => a + b.quantity, 0);
    return { bag, safePocket, total: bag + safePocket };
  }

  public addBagItem(entry: LootItemEntry, preferSafePocket = false): void {
    const targetList = preferSafePocket ? this.state.safePocketItems : this.state.bagItems;
    const existing = targetList.find((i) => i.itemId === entry.itemId);
    if (existing) {
      existing.quantity += entry.quantity;
    } else {
      targetList.push({ ...entry, inSafePocket: preferSafePocket });
    }
    this.emit();
  }

  public consumeItem(itemId: string): boolean {
    for (const list of [this.state.bagItems, this.state.safePocketItems]) {
      const idx = list.findIndex((i) => i.itemId === itemId && i.quantity > 0);
      if (idx >= 0) {
        list[idx]!.quantity -= 1;
        if (list[idx]!.quantity <= 0) list.splice(idx, 1);
        this.emit();
        return true;
      }
    }
    return false;
  }

  public craftBossKey(itemId: string): void {
    const keyMeta = BOSS_KEY_BY_ID.get(itemId);
    if (!keyMeta) return;
    if (this.state.credits < keyMeta.craftScoreCost) {
      this.showToast(`营地积分不足（需要 ${keyMeta.craftScoreCost} pt）`);
      return;
    }
    this.state.credits -= keyMeta.craftScoreCost;
    this.addBagItem(
      {
        itemId: keyMeta.itemId,
        name: keyMeta.name,
        quantity: 1,
        score: 200,
        isBossKey: true,
      },
      true
    );
    this.showToast(`工坊合成成功：【${keyMeta.name}】已存入安全口袋！`);
    this.emit();
  }

  public buyMerchantItem(itemId: string, name: string, price: number, score: number): void {
    if (this.state.credits < price) {
      this.showToast(`积分不足（需要 ${price} pt）`);
      return;
    }
    this.state.credits -= price;
    this.addBagItem({ itemId, name, quantity: 1, score });
    this.showToast(`购买成功：${name} ×1`);
    this.emit();
  }

  // --- Raid HUD, Boss Gate & Encounter ---
  public updateRaidHud(patch: Partial<RaidHudState>): void {
    this.state.raidHud = { ...this.state.raidHud, ...patch };
    this.emit();
  }

  public openBossGate(boss: BossSpawn, bossName: string, zoneName: string): void {
    const keyId = boss.requiredKeyItemId ?? 'key_frost_seal';
    const keyMeta = BOSS_KEY_BY_ID.get(keyId);
    const counts = this.countKeyItem(keyId);
    this.state.activeBossGate = {
      boss,
      bossName,
      altarName: keyMeta?.altarName ?? `${bossName} 封印祭坛`,
      requiredKeyItemId: keyId,
      requiredKeyName: keyMeta?.name ?? keyId,
      heldInBag: counts.bag,
      heldInSafePocket: counts.safePocket,
      zoneName,
    };
    this.emit();
  }

  public closeBossGate(): void {
    this.state.activeBossGate = null;
    this.emit();
  }

  public confirmBossGateUnlock(): void {
    const gate = this.state.activeBossGate;
    if (!gate) return;
    if (!this.consumeItem(gate.requiredKeyItemId)) {
      this.showToast(`未持有【${gate.requiredKeyName}】，无法开启封印！`);
      return;
    }
    this.state.activeBossGate = null;
    this.bossUnlockHandler?.(gate.boss.bossId);
    this.showToast(`已消耗【${gate.requiredKeyName}】，封印解除！`);
    this.triggerEncounter({
      entityId: gate.boss.bossId,
      dexId: gate.boss.dexId,
      cnName: gate.bossName,
      level: 50,
      isElite: true,
      isBoss: true,
      zoneName: gate.zoneName,
      anchor: { x: gate.boss.x * 16, y: gate.boss.y * 16 },
      engageRadiusPx: ENGAGE_RADIUS_PX,
      bossId: gate.boss.bossId,
    });
  }

  public triggerEncounter(req: EncounterPreviewRequest): void {
    if (this.onEncounterTrigger && this.onEncounterTrigger(req)) {
      return;
    }
    this.state.activeEncounter = req;
    this.emit();
  }

  public resolveEncounter(outcome: 'victory' | 'capture' | 'retreat'): void {
    const req = this.state.activeEncounter;
    if (!req) return;
    this.state.activeEncounter = null;
    if (outcome === 'victory') {
      const gain = req.isBoss ? 600 : req.isElite ? 180 : 60;
      this.state.raidHud = {
        ...this.state.raidHud,
        raidScore: this.state.raidHud.raidScore + gain,
        defeatedCount: this.state.raidHud.defeatedCount + 1,
      };
      this.showToast(`击败 ${req.cnName}！搜打撤积分 +${gain}`);
    } else if (outcome === 'capture') {
      const gain = req.isBoss ? 900 : req.isElite ? 280 : 120;
      this.state.raidHud = {
        ...this.state.raidHud,
        raidScore: this.state.raidHud.raidScore + gain,
        capturedCount: this.state.raidHud.capturedCount + 1,
      };
      if (!this.state.save.payload.pokedexCaught.includes(req.dexId)) {
        this.state.save.payload.pokedexCaught.push(req.dexId);
      }
      this.addBagItem({
        itemId: `captured_${req.dexId}`,
        name: `捕获球：${req.cnName}`,
        quantity: 1,
        score: gain,
      });
      this.persist();
      this.showToast(`成功捕获 ${req.cnName}！积分 +${gain}`);
    } else {
      this.showToast(`已从与 ${req.cnName} 的遭遇中安全撤退`);
    }
    this.encounterResolveHandler?.(outcome, req);
    this.emit();
  }

  public completeExtraction(): void {
    const hud = this.state.raidHud;
    const lootScore = this.state.bagItems.reduce((acc, i) => acc + i.score * i.quantity, 0);
    const totalScore = hud.raidScore + lootScore;
    const tier: ExtractionScoreResult['extractionTier'] =
      totalScore >= 1200 ? 'ValidMaster' : totalScore >= 600 ? 'ValidHigh' : totalScore >= 200 ? 'ValidBasic' : 'RunThrough';

    const result: ExtractionScoreResult = {
      exploredZoneIds: [...hud.exploredZones],
      defeatedNormalCount: hud.defeatedCount,
      defeatedEliteCount: 0,
      defeatedBossCount: hud.activeBosses.filter((b) => b.unlocked).length,
      capturedScore: hud.capturedCount * 120,
      lootScore,
      rescuedCaseCount: 0,
      totalScore,
      extractionTier: tier,
    };

    this.state.credits += Math.max(100, Math.round(totalScore * 0.5));
    if (totalScore > this.state.save.payload.extractionScoreBest) {
      this.state.save.payload.extractionScoreBest = totalScore;
    }
    // Deposit non-key loot into stash summary
    const nextStash: GridItemPlacement[] = [...this.state.save.payload.stash];
    for (const item of this.state.bagItems) {
      if (item.isBossKey) continue;
      const existing = nextStash.find((s) => s.itemId === item.itemId);
      if (existing) existing.quantity += item.quantity;
    }
    this.state.save.payload.stash = nextStash;
    this.persist();

    this.state.activeSettlement = result;
    this.emit();
  }

  public closeSettlementAndReturnHideout(): void {
    this.state.activeSettlement = null;
    this.enterScene('hideout');
  }

  public toggleFullMap(force?: boolean): void {
    this.state.fullMapOpen = force ?? !this.state.fullMapOpen;
    this.emit();
  }

  public toggleBagModal(force?: boolean): void {
    this.state.bagModalOpen = force ?? !this.state.bagModalOpen;
    this.emit();
  }

  public closeAllModals(): void {
    this.state.activeFacilityModal = null;
    this.state.activeBossGate = null;
    this.state.fullMapOpen = false;
    this.state.bagModalOpen = false;
    this.state.buildMode = false;
    this.state.movingSource = null;
    this.emit();
  }
}

export const gameStore = new GameStore();
