import Phaser from 'phaser';
import {
  ENGAGE_RADIUS_PX,
  type BossSpawn,
  type ExtractionPoint,
  type LootPoint,
} from '../core/types';
import {
  PMD_BY_DEX,
  TRAINER_FOOT_ORIGIN_Y,
  pmdAnimKey,
  pmdSheetKey,
  vectorToPmdDirection,
} from './assets/pmdRegistry';
import { EX_TILES, OW_TILES } from './assets/tileIds';
import { consumeVirtualInteract, virtualInput } from './controls/inputState';
import { EX_OFFSET, TILE_SIZE } from './maps/hideoutMapData';
import {
  generateRaidMap,
  getZoneAtTile,
  type LedgeDir,
  type RaidMapData,
  type ShortcutNode,
} from './maps/raidMapGenerator';
import { gameStore } from './state/gameStore';
import { playBgm, playSfx } from '../audio/audioManager';
import {
  AtmosphereController,
  computeResponsiveCameraZoom,
  type GlowLightSpec,
} from './visuals/atmosphere';
import {
  buildCameraProjection,
  worldLabelsBridge,
  type WorldLabelItem,
} from './worldLabels';
import {
  getItemDefSafe,
  rollLootCrateDrops,
  rollTallGrassEncounter,
} from './state/coreAdapter';

interface ActivePatrolEntity {
  id: string;
  dexId: number;
  cnName: string;
  level: number;
  isElite: boolean;
  isBoss: boolean;
  bossData?: BossSpawn;
  unlockedBoss?: boolean;
  defeated: boolean;
  homeX: number;
  homeY: number;
  sprite: Phaser.GameObjects.Sprite;
  /** Ground shadow centred on the entity's feet anchor (bosses keep it fixed on the ground while hovering). */
  shadow: Phaser.GameObjects.Ellipse;
  vx: number;
  vy: number;
  aiTimer: number;
  lowFreqTimer: number;
}

export class RaidScene extends Phaser.Scene {
  private mapData!: RaidMapData;
  private waterLayer!: Phaser.Tilemaps.TilemapLayer;
  private propsLayer!: Phaser.Tilemaps.TilemapLayer;
  private waterFrame = 0;
  private waterTimer = 0;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerDir: 'down' | 'up' | 'left' | 'right' = 'down';
  private grassFgOverlay!: Phaser.GameObjects.Sprite;
  private grassSwayFrame = 0;
  private grassSwayTimer = 0;
  private lastGrassTileX = -1;
  private lastGrassTileY = -1;
  private atmosphereCtrl!: AtmosphereController;
  private unsubStore: (() => void) | null = null;
  private onWindowResize: (() => void) | null = null;

  // Ledge jump / shortcut glide state
  private hopping = false;
  private hopElapsed = 0;
  private hopDuration = 340;
  private hopStart = { x: 0, y: 0 };
  private hopEnd = { x: 0, y: 0 };
  private hopHeight = 14;

  private entities: ActivePatrolEntity[] = [];
  private openedLootIds = new Set<string>();
  private exploredZoneIds = new Set<string>();

  // Extraction channel
  private activeExtractPoint: ExtractionPoint | null = null;
  private extractElapsedMs = 0;
  private lastExtractTickSec = -1;
  private extractRing!: Phaser.GameObjects.Graphics;

  private hudSyncTimer = 0;
  private encounterCooldownMs = 0;
  private tallGrassStepMs = 0;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    M: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super('raid');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#84d49c');
    playBgm('raid');
    this.lastExtractTickSec = -1;
    this.entities = [];
    this.openedLootIds.clear();
    this.exploredZoneIds.clear();
    this.hopping = false;
    this.activeExtractPoint = null;
    this.extractElapsedMs = 0;
    this.encounterCooldownMs = 0;
    this.tallGrassStepMs = 0;
    this.lastGrassTileX = -1;
    this.lastGrassTileY = -1;
    this.cameras.main.setBackgroundColor('#0e1a14');
    gameStore.bindRaidEntityDefeated((entityId) => {
      const ent = this.entities.find((e) => e.id === entityId);
      if (ent) {
        ent.defeated = true;
        ent.sprite.setVisible(false);
        ent.shadow.setVisible(false);
      }
      this.encounterCooldownMs = 1800;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameStore.bindRaidEntityDefeated(null);
    });

    this.mapData = generateRaidMap(Date.now());
    this.buildSixLayerTilemap();

    // Bake static 160x120 minimap to offscreen canvas ONCE (zero second Tilemap camera!)
    const minimapDataUrl = this.bakeStaticMinimap();

    // Spawn player at Coast Bay Pier
    const sx = this.mapData.spawnTile.x * TILE_SIZE + 8;
    const sy = this.mapData.spawnTile.y * TILE_SIZE + 8;
    this.playerShadow = this.add.ellipse(sx, sy, 10, 5, 0x0b1610, 0.45).setDepth(sy - 1);
    this.player = this.add.sprite(sx, sy, 'trainer', 0).setOrigin(0.5, TRAINER_FOOT_ORIGIN_Y).setDepth(sy);
    this.player.play('trainer_idle_down');

    // Half-body tall grass foreground occlusion sprite
    this.grassFgOverlay = this.add
      .sprite(sx, sy, 'poke_extras', EX_TILES.TALL_GRASS_FG_F0)
      .setOrigin(0.5, 0.5)
      .setVisible(false);

    // Extraction channel ring (labels rendered crisply in Retina DOM WorldLabelsOverlay)
    this.extractRing = this.add.graphics().setDepth(9300);

    // Spawn PMD patrolling wild Pokemon & 2 randomized Legendary Bosses
    this.spawnPatrolAndBossEntities();

    // Camera with viewport culling over 160x120 world + responsive portrait pull-back
    const worldW = this.mapData.width * TILE_SIZE;
    const worldH = this.mapData.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.setZoom(computeResponsiveCameraZoom(window.innerWidth, window.innerHeight));

    this.onWindowResize = () => {
      this.cameras.main.setZoom(computeResponsiveCameraZoom(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', this.onWindowResize);

    // Day / Sunset / Warm-Night Atmosphere & Elemental Altar/Beacon Glows
    this.atmosphereCtrl = new AtmosphereController(this, worldW, worldH, gameStore.state.atmosphere);
    const raidLights: GlowLightSpec[] = [];
    for (const ep of this.mapData.extractionPoints) {
      raidLights.push({
        x: (ep.x + 1) * TILE_SIZE,
        y: (ep.y + 1) * TILE_SIZE,
        radius: 68,
        color: 0x34d399,
        baseAlpha: 0.78,
        pulseSpeed: 0.0038,
      });
    }
    for (const b of this.mapData.bossSpawns) {
      const bColor =
        b.dexId === 144 ? 0x38bdf8 : b.dexId === 145 ? 0xfacc15 : b.dexId === 146 ? 0xfb923c : 0xc084fc;
      raidLights.push({
        x: (b.x + 1) * TILE_SIZE,
        y: (b.y + 0.5) * TILE_SIZE,
        radius: 82,
        color: bColor,
        baseAlpha: 0.85,
        pulseSpeed: 0.0042,
      });
    }
    this.atmosphereCtrl.setLights(raidLights);

    this.unsubStore = gameStore.subscribe((st) => {
      if (!this.scene.isActive('raid')) return;
      this.atmosphereCtrl.applyMode(st.atmosphere);
    });

    // Keyboard
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = {
      W: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      E: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      SPACE: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      M: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.M),
      ESC: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
    };

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameStore.setInteractPrompt(null);
      this.unsubStore?.();
      this.unsubStore = null;
      if (this.onWindowResize) {
        window.removeEventListener('resize', this.onWindowResize);
        this.onWindowResize = null;
      }
      this.atmosphereCtrl.destroy();
      worldLabelsBridge.clear();
    });

    const initialZone = getZoneAtTile(this.mapData.spawnTile.x, this.mapData.spawnTile.y);
    this.exploredZoneIds.add(initialZone.zoneId);

    gameStore.updateRaidHud({
      zoneName: initialZone.name,
      exploredZones: [...this.exploredZoneIds],
      minimapDataUrl,
      playerTile: { ...this.mapData.spawnTile },
      extractionPoints: this.mapData.extractionPoints.map((e) => ({
        id: e.id,
        name: e.name,
        x: e.x,
        y: e.y,
      })),
    });
    this.syncBossListToHud();
    gameStore.showToast(`已抵达翠叶林湾！本次雷达侦测到 ${this.mapData.bossSpawns.length} 只神兽波动`, 3200);
  }

  private buildSixLayerTilemap(): void {
    const map = this.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: this.mapData.width,
      height: this.mapData.height,
    });
    const owSet = map.addTilesetImage('overworld', 'overworld', TILE_SIZE, TILE_SIZE, 0, 0, 1);
    const exSet = map.addTilesetImage('poke_extras', 'poke_extras', TILE_SIZE, TILE_SIZE, 0, 0, EX_OFFSET + 1);
    if (!owSet || !exSet) return;
    const sets = [owSet, exSet];

    const fill = (name: string, data: number[][], depth: number): Phaser.Tilemaps.TilemapLayer => {
      const layer = map.createBlankLayer(name, sets, 0, 0)!;
      for (let y = 0; y < this.mapData.height; y++) {
        const row = data[y]!;
        for (let x = 0; x < this.mapData.width; x++) {
          const v = row[x]!;
          if (v >= 0) layer.putTileAt(v + 1, x, y);
        }
      }
      layer.setDepth(depth);
      layer.setCullPadding(2, 2);
      return layer;
    };

    fill('ground', this.mapData.ground, 0);
    this.waterLayer = fill('water_anim', this.mapData.water, 10);
    fill('ledge_cliff', this.mapData.ledge, 20);
    fill('tall_grass', this.mapData.tallGrass, 30);
    this.propsLayer = fill('props_collide', this.mapData.props, 40);
    fill('canopy_overhead', this.mapData.canopy, 9000);
  }

  private bakeStaticMinimap(): string | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = this.mapData.width;
    canvas.height = this.mapData.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const img = ctx.createImageData(this.mapData.width, this.mapData.height);
    const d = img.data;
    for (let y = 0; y < this.mapData.height; y++) {
      for (let x = 0; x < this.mapData.width; x++) {
        const idx = (y * this.mapData.width + x) * 4;
        let r = 132, g = 212, b = 156; // GBA mint grass

        if (this.mapData.water[y]![x]! >= 0) {
          r = 72; g = 168; b = 232;
        } else if (this.mapData.ledge[y]![x]! >= 0) {
          r = 168; g = 118; b = 68;
        } else if (this.mapData.isTallGrass[y]![x]) {
          r = 34; g = 104; b = 52;
        } else if (this.mapData.canopy[y]![x]! >= 0) {
          r = 26; g = 74; b = 42;
        } else {
          const gr = this.mapData.ground[y]![x]!;
          if (gr === OW_TILES.DIRT_0 || gr === OW_TILES.DIRT_1) {
            r = 172; g = 132; b = 84;
          } else if (gr === OW_TILES.SAND_0 || gr === OW_TILES.SAND_1) {
            r = 216; g = 196; b = 136;
          } else if (gr === OW_TILES.STONE_FLOOR || gr === OW_TILES.RUIN_FLOOR) {
            r = 138; g = 144; b = 154;
          } else if (gr === OW_TILES.BRIDGE_H_M || gr === OW_TILES.BRIDGE_H_BM || gr === OW_TILES.BRIDGE_V_L) {
            r = 192; g = 142; b = 88;
          }
        }
        d[idx] = r;
        d[idx + 1] = g;
        d[idx + 2] = b;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  private spawnPatrolAndBossEntities(): void {
    // Wild patrols
    for (const p of this.mapData.patrolSpawns) {
      const sp = PMD_BY_DEX.get(p.dexId) ?? PMD_BY_DEX.get(25)!;
      const wx = p.x * TILE_SIZE + 8;
      const wy = p.y * TILE_SIZE + 8;
      const sprite = this.add
        .sprite(wx, wy, pmdSheetKey(sp.dexId), 0)
        .setScale(sp.displayScale * (p.isElite ? 1.15 : 1))
        .setOrigin(0.5, sp.footOriginY)
        .setDepth(wy);
      sprite.play(pmdAnimKey(sp.dexId, 'down'));
      const shadow = this.add.ellipse(wx, wy, 10, 4.5, 0x07100c, 0.38).setDepth(wy - 1);



      this.entities.push({
        id: p.spawnId,
        dexId: p.dexId,
        cnName: sp.cnName,
        level: p.level,
        isElite: p.isElite,
        isBoss: false,
        defeated: false,
        homeX: wx,
        homeY: wy,
        sprite,
        shadow,
        vx: 0,
        vy: 0,
        aiTimer: Math.random() * 2000,
        lowFreqTimer: 0,
      });
    }

    // Randomized Legendary Bosses hovering behind their Seal Altars
    for (const b of this.mapData.bossSpawns) {
      const sp = PMD_BY_DEX.get(b.dexId)!;
      const wx = (b.x + 1) * TILE_SIZE;
      const wy = (b.y - 0.8) * TILE_SIZE;
      const sprite = this.add
        .sprite(wx, wy, pmdSheetKey(sp.dexId), 0)
        .setScale(sp.displayScale)
        .setOrigin(0.5, sp.footOriginY)
        .setDepth(wy);
      sprite.play(pmdAnimKey(sp.dexId, 'down'));
      const shadow = this.add.ellipse(wx, wy, 22, 7, 0x07100c, 0.34).setDepth(wy - 1);



      this.entities.push({
        id: b.bossId,
        dexId: b.dexId,
        cnName: sp.cnName,
        level: 50,
        isElite: true,
        isBoss: true,
        bossData: b,
        unlockedBoss: false,
        defeated: false,
        homeX: wx,
        homeY: wy,
        sprite,
        shadow,
        vx: 0,
        vy: 0,
        aiTimer: 0,
        lowFreqTimer: 0,
      });
    }
  }

  private syncBossListToHud(): void {
    gameStore.updateRaidHud({
      activeBosses: this.entities
        .filter((e) => e.isBoss && !e.defeated && e.bossData)
        .map((e) => ({
          bossId: e.id,
          dexId: e.dexId,
          cnName: e.cnName,
          x: e.bossData!.x,
          y: e.bossData!.y,
          requiredKeyItemId: e.bossData!.requiredKeyItemId ?? 'key_frost_seal',
          unlocked: Boolean(e.unlockedBoss),
        })),
    });
  }

  private isBlockedTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.mapData.width || ty >= this.mapData.height) return true;
    return this.mapData.blocked[ty]![tx]!;
  }

  private startHop(toX: number, toY: number, height = 14, durationMs = 340): void {
    playSfx('ledge_jump');
    this.hopping = true;
    this.hopElapsed = 0;
    this.hopDuration = durationMs;
    this.hopStart = { x: this.player.x, y: this.player.y };
    this.hopEnd = { x: toX, y: toY };
    this.hopHeight = height;
  }

  private spawnLandingDust(x: number, y: number): void {
    const dust = this.add.sprite(x, y + 2, 'objects', 4 * 33 + 7).setDepth(y + 1).setScale(0.9);
    this.tweens.add({
      targets: dust,
      alpha: 0,
      scale: 1.35,
      duration: 280,
      onComplete: () => dust.destroy(),
    });
  }

  private tryLedgeJump(dirX: number, dirY: number): boolean {
    const curTx = Math.floor(this.player.x / TILE_SIZE);
    const curTy = Math.floor(this.player.y / TILE_SIZE);

    let checkTx = curTx;
    let checkTy = curTy;
    let wanted: LedgeDir | null = null;
    if (dirY > 0.5 && Math.abs(dirY) >= Math.abs(dirX)) {
      checkTy = curTy + 1;
      wanted = 'S';
    } else if (dirX > 0.5 && Math.abs(dirX) > Math.abs(dirY)) {
      checkTx = curTx + 1;
      wanted = 'E';
    } else if (dirX < -0.5 && Math.abs(dirX) > Math.abs(dirY)) {
      checkTx = curTx - 1;
      wanted = 'W';
    }
    if (!wanted) return false;
    if (checkTx < 0 || checkTy < 0 || checkTx >= this.mapData.width || checkTy >= this.mapData.height) return false;

    const ld = this.mapData.ledgeDir[checkTy]![checkTx];
    if (ld !== wanted) return false;

    const landTx = wanted === 'E' ? checkTx + 1 : wanted === 'W' ? checkTx - 1 : checkTx;
    const landTy = wanted === 'S' ? checkTy + 1 : checkTy;
    if (this.isBlockedTile(landTx, landTy)) return false;

    this.startHop(landTx * TILE_SIZE + 8, landTy * TILE_SIZE + 8, 15, 320);
    return true;
  }

  private openLootCrate(lp: LootPoint): void {
    playSfx('crate_open');
    playSfx('item_pickup');
    this.openedLootIds.add(lp.lootId);
    this.propsLayer.putTileAt(EX_OFFSET + EX_TILES.POKECRATE_OPEN + 1, lp.x, lp.y);

    const zone = getZoneAtTile(lp.x, lp.y);
    const activeBossDexIds = this.mapData.bossSpawns.map((b) => b.dexId);
    const drops = rollLootCrateDrops(lp.itemId, zone.riskTier, activeBossDexIds);

    let totalScore = 0;
    const labels: string[] = [];
    for (const d of drops) {
      const def = getItemDefSafe(d.itemId);
      gameStore.addRaidItem(d.itemId, d.quantity, d.toSafePocket);
      totalScore += def.score * d.quantity;
      labels.push(`${def.name}×${d.quantity}${d.toSafePocket ? '(安全口袋)' : ''}`);
    }

    gameStore.updateRaidHud({
      raidScore: gameStore.state.raidHud.raidScore + totalScore,
      lootCount: gameStore.state.raidHud.lootCount + 1,
    });
    gameStore.showToast(`搜刮补给箱：${labels.join(' + ')} (+${totalScore}分)`, 3400);
  }

  private updateVisibleWaterAnim(delta: number): void {
    this.waterTimer += delta;
    if (this.waterTimer < 400) return;
    this.waterTimer = 0;
    this.waterFrame = (this.waterFrame + 1) % 4;

    const cam = this.cameras.main;
    const minTx = Math.max(0, Math.floor(cam.worldView.left / TILE_SIZE) - 1);
    const maxTx = Math.min(this.mapData.width - 1, Math.ceil(cam.worldView.right / TILE_SIZE) + 1);
    const minTy = Math.max(0, Math.floor(cam.worldView.top / TILE_SIZE) - 1);
    const maxTy = Math.min(this.mapData.height - 1, Math.ceil(cam.worldView.bottom / TILE_SIZE) + 1);

    for (let y = minTy; y <= maxTy; y++) {
      for (let x = minTx; x <= maxTx; x++) {
        const base = this.mapData.water[y]![x]!;
        if (base < 0) continue;
        const isDeep = base === OW_TILES.DEEP_WATER_F0;
        const frameGid = (isDeep ? OW_TILES.DEEP_WATER_F0 : OW_TILES.WATER_F0) + this.waterFrame + 1;
        this.waterLayer.putTileAt(frameGid, x, y);
      }
    }
  }

  private updatePatrolEntities(delta: number): void {
    const camCenterX = this.cameras.main.scrollX + this.cameras.main.width / 2;
    const camCenterY = this.cameras.main.scrollY + this.cameras.main.height / 2;

    for (const ent of this.entities) {
      if (ent.defeated) continue;

      const distCam = Phaser.Math.Distance.Between(ent.sprite.x, ent.sprite.y, camCenterX, camCenterY);

      // 3-Tier Activity Culling:
      // Tier 3 (> 560px): Dormant
      if (distCam > 560) {
        if (ent.sprite.visible) {
          ent.sprite.setVisible(false);
        }
        ent.shadow.setVisible(false);
        continue;
      }

      if (!ent.sprite.visible) {
        ent.sprite.setVisible(true);
      }
      ent.shadow.setVisible(true);

      // Bosses hover majestically behind their Seal Altar
      if (ent.isBoss) {
        ent.aiTimer += delta;
        // Gentle 2.5px hover; the ground shadow stays pinned at homeY.
        ent.sprite.y = ent.homeY - 2.25 + Math.sin(ent.aiTimer * 0.004) * 0.75; // hovers 1.5-3px above its ground shadow
        ent.sprite.setDepth(ent.homeY);
        ent.shadow.setPosition(ent.homeX, ent.homeY).setDepth(ent.homeY - 1);
        continue;
      }

      // Tier 2 (280..560px): Throttled 5Hz update
      let stepDelta = delta;
      if (distCam > 280) {
        ent.lowFreqTimer += delta;
        if (ent.lowFreqTimer < 200) continue;
        stepDelta = ent.lowFreqTimer;
        ent.lowFreqTimer = 0;
      }

      // Tier 1 (<= 280px): Full 60Hz patrol AI
      ent.aiTimer -= stepDelta;
      if (ent.aiTimer <= 0) {
        ent.aiTimer = 1400 + Math.random() * 1800;
        if (Math.random() < 0.35) {
          ent.vx = 0;
          ent.vy = 0;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const spd = ent.isElite ? 30 : 22;
          ent.vx = Math.cos(ang) * spd;
          ent.vy = Math.sin(ang) * spd;
        }
      }

      if (Math.abs(ent.vx) > 0.1 || Math.abs(ent.vy) > 0.1) {
        const nx = ent.sprite.x + ent.vx * (stepDelta / 1000);
        const ny = ent.sprite.y + ent.vy * (stepDelta / 1000);
        const distHome = Phaser.Math.Distance.Between(nx, ny, ent.homeX, ent.homeY);
        const tx = Math.floor(nx / TILE_SIZE);
        const ty = Math.floor(ny / TILE_SIZE);

        if (distHome < 54 && !this.isBlockedTile(tx, ty)) {
          ent.sprite.x = nx;
          ent.sprite.y = ny;
          const dir = vectorToPmdDirection(ent.vx, ent.vy);
          ent.sprite.play(pmdAnimKey(ent.dexId, dir), true);
        } else {
          ent.vx = -ent.vx * 0.6;
          ent.vy = -ent.vy * 0.6;
        }
      }

      ent.sprite.setDepth(ent.sprite.y);
      ent.shadow.setPosition(ent.sprite.x, ent.sprite.y).setDepth(ent.sprite.y - 1);

      // Direct bump encounter check for wild patrols
      if (
        this.encounterCooldownMs <= 0 &&
        !this.hopping &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, ent.sprite.x, ent.sprite.y) < 15
      ) {
        const zone = getZoneAtTile(Math.floor(this.player.x / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE));
        gameStore.triggerEncounter({
          entityId: ent.id,
          dexId: ent.dexId,
          cnName: ent.cnName,
          level: ent.level,
          isElite: ent.isElite,
          isBoss: false,
          zoneName: zone.name,
          anchor: { x: ent.sprite.x, y: ent.sprite.y },
          engageRadiusPx: ENGAGE_RADIUS_PX,
        });
      }
    }
  }

  private triggerTallGrassRustle(tx: number, ty: number): void {
    playSfx('grass_rustle');
    const cx = tx * TILE_SIZE + 8;
    const cy = ty * TILE_SIZE + 8;

    // 1. Elastic sway / squash-and-bounce grass overlay on the stepped tile
    const rustle = this.add
      .sprite(cx, cy + 4, 'poke_extras', EX_TILES.TALL_GRASS_F1)
      .setOrigin(0.5, 0.85)
      .setDepth(cy + 3);
    this.tweens.add({
      targets: rustle,
      angle: { from: -14, to: 12 },
      scaleX: { from: 1.18, to: 0.92 },
      scaleY: { from: 0.78, to: 1.06 },
      duration: 95,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
      onComplete: () => rustle.destroy(),
    });

    // 2. Burst 4 pixel grass leaves arcing outward to both sides
    const leafColors = [0x4f9d5a, 0x6abf69, 0x3b7d47, 0x86cf78];
    const leafCount = 4;
    for (let i = 0; i < leafCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const dx = side * (6 + Math.random() * 8);
      const lift = 6 + Math.random() * 6;
      const leaf = this.add
        .rectangle(cx + side * 2, cy, 3, 2, leafColors[i % leafColors.length]!, 0.95)
        .setDepth(cy + 6)
        .setAngle(Math.random() * 60 - 30);
      this.tweens.add({
        targets: leaf,
        x: cx + dx,
        y: cy - lift,
        angle: side * (55 + Math.random() * 70),
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: leaf,
            y: cy + 3,
            alpha: 0,
            duration: 170,
            ease: 'Quad.easeIn',
            onComplete: () => leaf.destroy(),
          });
        },
      });
    }
  }

  private publishWorldLabels(time: number): void {
    const proj = buildCameraProjection(this);
    if (!proj) return;

    const labels: WorldLabelItem[] = [];
    const camView = this.cameras.main.worldView;
    const pad = 72;

    for (const ep of this.mapData.extractionPoints) {
      const ex = (ep.x + 1) * TILE_SIZE;
      const ey = (ep.y + 1) * TILE_SIZE - 18;
      if (ex < camView.x - pad || ex > camView.right + pad || ey < camView.y - pad || ey > camView.bottom + pad) continue;
      labels.push({
        id: `ep_${ep.id}`,
        kind: 'beacon',
        icon: '🚁',
        text: `撤离点：${ep.name}`,
        accentColor: '#34d399',
        worldX: ex,
        worldY: ey + Math.sin(time * 0.004) * 2,
        priority: 95,
      });
    }

    for (const sc of this.mapData.shortcuts) {
      const lx = sc.fromTile.x * TILE_SIZE + 8;
      const ly = sc.fromTile.y * TILE_SIZE - 16;
      if (lx < camView.x - pad || lx > camView.right + pad || ly < camView.y - pad || ly > camView.bottom + pad) continue;
      labels.push({
        id: `sc_${sc.fromTile.x}_${sc.fromTile.y}`,
        kind: 'npc',
        icon: sc.kind === 'surf' ? '🌊' : '🪽',
        text: sc.kind === 'surf' ? '冲浪捷径' : '飞行捷径',
        accentColor: '#38bdf8',
        worldX: lx,
        worldY: ly,
        priority: 75,
      });
    }

    for (const ent of this.entities) {
      if (ent.defeated) continue;
      const wx = ent.sprite.x;
      const wy = ent.sprite.y;
      if (wx < camView.x - pad || wx > camView.right + pad || wy < camView.y - pad || wy > camView.bottom + pad) continue;
      if (ent.isBoss) {
        labels.push({
          id: `boss_${ent.id}`,
          kind: 'boss',
          icon: '🔒',
          text: `神兽 ${ent.cnName} · 需封印钥`,
          accentColor: '#f87171',
          worldX: wx,
          worldY: wy - 24,
          priority: 98,
        });
      } else if (ent.isElite) {
        labels.push({
          id: `elite_${ent.id}`,
          kind: 'wild',
          icon: '★',
          text: `${ent.cnName} Lv.${ent.level}`,
          accentColor: '#facc15',
          worldX: wx,
          worldY: wy - 18,
          priority: 82,
        });
      }
    }

    worldLabelsBridge.publish(labels, proj);
  }

  update(time: number, delta: number): void {
    this.atmosphereCtrl.update(time, delta);
    this.publishWorldLabels(time);
    this.updateVisibleWaterAnim(delta);

    if (this.encounterCooldownMs > 0) this.encounterCooldownMs = Math.max(0, this.encounterCooldownMs - delta);

    if (Phaser.Input.Keyboard.JustDown(this.keys.M)) {
      gameStore.toggleFullMap();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
      gameStore.closeAllModals();
    }

    // Freeze action when any modal is open
    const st = gameStore.state;
    if (st.activeBattle || st.activeEncounter || st.activeBossGate || st.activeSettlement || st.fullMapOpen || st.bagModalOpen || st.settingsOpen) {
      this.player.play(`trainer_idle_${this.playerDir}`, true);
      return;
    }

    // Handle active parabolic hop (Ledge Jump / Surf / Fly Shortcut)
    if (this.hopping) {
      this.hopElapsed += delta;
      const t = Math.min(1, this.hopElapsed / this.hopDuration);
      const gx = Phaser.Math.Linear(this.hopStart.x, this.hopEnd.x, t);
      const gy = Phaser.Math.Linear(this.hopStart.y, this.hopEnd.y, t);
      const arc = Math.sin(t * Math.PI) * this.hopHeight;

      this.playerShadow.setPosition(gx, gy).setDepth(gy - 1);
      this.player.setPosition(gx, gy - arc).setDepth(gy + 10);
      this.grassFgOverlay.setVisible(false);

      if (t >= 1) {
        this.hopping = false;
        this.player.setPosition(this.hopEnd.x, this.hopEnd.y);
        this.spawnLandingDust(this.hopEnd.x, this.hopEnd.y);
      }
      return;
    }

    // Movement input
    let dx = 0;
    let dy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) dx -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) dx += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) dy -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) dy += 1;
    if (virtualInput.joyActive) {
      dx = virtualInput.joyX;
      dy = virtualInput.joyY;
    }

    const len = Math.hypot(dx, dy);
    let moved = false;
    if (len > 0.08) {
      const nx = dx / Math.max(1, len);
      const ny = dy / Math.max(1, len);
      const speed = 84 * (delta / 1000);
      const tryX = this.player.x + nx * speed;
      const tryY = this.player.y + ny * speed;

      const blockedX =
        this.isBlockedTile(Math.floor((tryX - 4) / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE)) ||
        this.isBlockedTile(Math.floor((tryX + 4) / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE));
      const blockedY =
        this.isBlockedTile(Math.floor((this.player.x - 4) / TILE_SIZE), Math.floor(tryY / TILE_SIZE)) ||
        this.isBlockedTile(Math.floor((this.player.x + 4) / TILE_SIZE), Math.floor(tryY / TILE_SIZE));

      if (!blockedX) {
        this.player.x = tryX;
        moved = true;
      }
      if (!blockedY) {
        this.player.y = tryY;
        moved = true;
      }

      // If blocked by a one-way ledge in our push direction, trigger Ledge Jump!
      if ((blockedX || blockedY) && this.tryLedgeJump(nx, ny)) {
        return;
      }

      if (Math.abs(nx) > Math.abs(ny)) {
        this.playerDir = nx > 0 ? 'right' : 'left';
      } else {
        this.playerDir = ny > 0 ? 'down' : 'up';
      }
      this.player.play(`trainer_walk_${this.playerDir}`, true);
    } else {
      this.player.play(`trainer_idle_${this.playerDir}`, true);
    }

    this.playerShadow.setPosition(this.player.x, this.player.y).setDepth(this.player.y - 1);
    this.player.setDepth(this.player.y);

    // Tall Grass Half-Body Occlusion + Sway
    const pTx = Math.floor(this.player.x / TILE_SIZE);
    const pTy = Math.floor(this.player.y / TILE_SIZE);
    const inTallGrass =
      pTy >= 0 &&
      pTy < this.mapData.height &&
      pTx >= 0 &&
      pTx < this.mapData.width &&
      this.mapData.isTallGrass[pTy]![pTx];

    if (inTallGrass) {
      if (pTx !== this.lastGrassTileX || pTy !== this.lastGrassTileY) {
        this.lastGrassTileX = pTx;
        this.lastGrassTileY = pTy;
        this.triggerTallGrassRustle(pTx, pTy);
      }
      if (moved) {
        this.grassSwayTimer += delta;
        if (this.grassSwayTimer >= 180) {
          this.grassSwayTimer = 0;
          this.grassSwayFrame = 1 - this.grassSwayFrame;
        }
        if (this.encounterCooldownMs <= 0) {
          this.tallGrassStepMs += delta;
          if (this.tallGrassStepMs >= 2600) {
            this.tallGrassStepMs = 0;
            if (Math.random() < 0.35) {
              const zone = getZoneAtTile(pTx, pTy);
              const wild = rollTallGrassEncounter(zone.riskTier);
              this.encounterCooldownMs = 3500;
              gameStore.triggerEncounter({
                entityId: `grass_${Date.now()}`,
                dexId: wild.dexId,
                cnName: wild.cnName,
                level: wild.level,
                isElite: wild.isElite,
                isBoss: false,
                zoneName: zone.name,
                anchor: { x: this.player.x, y: this.player.y },
                engageRadiusPx: ENGAGE_RADIUS_PX,
              });
            }
          }
        }
      }
      this.grassFgOverlay
        .setPosition(pTx * TILE_SIZE + 8, pTy * TILE_SIZE + 8)
        .setFrame(this.grassSwayFrame === 0 ? EX_TILES.TALL_GRASS_FG_F0 : EX_TILES.TALL_GRASS_FG_F1)
        .setDepth(this.player.depth + 2)
        .setVisible(true);
    } else {
      this.grassFgOverlay.setVisible(false);
      this.lastGrassTileX = -1;
      this.lastGrassTileY = -1;
    }

    // Update Patrol & Boss Entities (3-tier culling)
    this.updatePatrolEntities(delta);

    // Nearby Interactions: Boss Seal Altar > Loot Crate > Surf/Fly Shortcut
    let promptText: string | null = null;
    let actionFn: (() => void) | null = null;

    // 1. Boss Seal Altar check
    for (const ent of this.entities) {
      if (!ent.isBoss || ent.defeated || !ent.bossData) continue;
      const altarCx = (ent.bossData.x + 1) * TILE_SIZE;
      const altarCy = (ent.bossData.y + 1) * TILE_SIZE;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, altarCx, altarCy) < 34) {
        const zone = getZoneAtTile(ent.bossData.x, ent.bossData.y);
        promptText = `[E] 检验封印钥 · 挑战神兽 ${ent.cnName}`;
        actionFn = () => gameStore.openBossGate(ent.bossData!, ent.cnName, zone.name);
        break;
      }
    }

    // 2. Loot Crate check
    if (!actionFn) {
      for (const lp of this.mapData.lootPoints) {
        if (this.openedLootIds.has(lp.lootId)) continue;
        const lx = lp.x * TILE_SIZE + 8;
        const ly = lp.y * TILE_SIZE + 8;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, lx, ly) < 24) {
          promptText = '[E] 搜刮精灵球补给箱';
          actionFn = () => this.openLootCrate(lp);
          break;
        }
      }
    }

    // 3. Surf / Fly Shortcut check
    if (!actionFn) {
      for (const sc of this.mapData.shortcuts) {
        const sx = sc.fromTile.x * TILE_SIZE + 8;
        const sy = sc.fromTile.y * TILE_SIZE + 8;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, sx, sy) < 24) {
          promptText = `[E] 使用${sc.label}`;
          actionFn = () => this.triggerShortcut(sc);
          break;
        }
      }
    }

    gameStore.setInteractPrompt(promptText);
    const interactPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.E) ||
      Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
      consumeVirtualInteract();
    if (interactPressed && actionFn) {
      actionFn();
    }

    // Extraction Beacon Channeling
    this.updateExtractionChannel(delta);

    // Periodic HUD & Minimap player dot sync (~6Hz)
    this.hudSyncTimer += delta;
    if (this.hudSyncTimer >= 160) {
      this.hudSyncTimer = 0;
      const zone = getZoneAtTile(pTx, pTy);
      const addedZone = !this.exploredZoneIds.has(zone.zoneId);
      if (addedZone) this.exploredZoneIds.add(zone.zoneId);

      gameStore.updateRaidHud({
        zoneName: zone.name,
        exploredZones: addedZone ? [...this.exploredZoneIds] : gameStore.state.raidHud.exploredZones,
        playerTile: { x: pTx, y: pTy },
        extracting: this.activeExtractPoint
          ? {
              pointName: this.activeExtractPoint.name,
              remainingSec: Math.max(
                0,
                this.activeExtractPoint.channelSeconds - this.extractElapsedMs / 1000
              ),
              totalSec: this.activeExtractPoint.channelSeconds,
            }
          : null,
      });
    }
  }

  private triggerShortcut(sc: ShortcutNode): void {
    const toX = sc.toTile.x * TILE_SIZE + 8;
    const toY = sc.toTile.y * TILE_SIZE + 8;
    gameStore.showToast(`发动坐骑：${sc.label}！`);
    this.startHop(toX, toY, sc.kind === 'fly' ? 38 : 10, sc.kind === 'fly' ? 680 : 620);
  }

  private updateExtractionChannel(delta: number): void {
    this.extractRing.clear();
    let inside: ExtractionPoint | null = null;
    for (const ep of this.mapData.extractionPoints) {
      const ex = (ep.x + 1) * TILE_SIZE;
      const ey = (ep.y + 1) * TILE_SIZE;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, ex, ey) <= 22) {
        inside = ep;
        break;
      }
    }

    if (!inside) {
      this.activeExtractPoint = null;
      this.extractElapsedMs = 0;
      return;
    }

    if (this.activeExtractPoint?.id !== inside.id) {
      this.activeExtractPoint = inside;
      this.extractElapsedMs = 0;
      gameStore.showToast(`进入撤离点【${inside.name}】，保持站立读条撤离...`);
    }

    this.extractElapsedMs += delta;
    const curSec = Math.floor(this.extractElapsedMs / 1000);
    if (curSec !== this.lastExtractTickSec) {
      this.lastExtractTickSec = curSec;
      playSfx('extract_tick');
    }
    const totalMs = inside.channelSeconds * 1000;
    const ratio = Math.min(1, this.extractElapsedMs / totalMs);

    const ex = (inside.x + 1) * TILE_SIZE;
    const ey = (inside.y + 1) * TILE_SIZE;
    this.extractRing.lineStyle(2.5, 0x34d399, 0.95);
    this.extractRing.beginPath();
    this.extractRing.arc(ex, ey, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio, false);
    this.extractRing.strokePath();

    if (ratio >= 1) {
      this.activeExtractPoint = null;
      this.extractElapsedMs = 0;
      gameStore.completeExtraction();
    }
  }
}
