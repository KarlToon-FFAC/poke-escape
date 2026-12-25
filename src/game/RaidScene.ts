import Phaser from 'phaser';
import {
  ENGAGE_RADIUS_PX,
  type BossSpawn,
  type ExtractionPoint,
  type LootPoint,
} from '../core/types';
import {
  PMD_BY_DEX,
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
import { gameStore, type EncounterPreviewRequest } from './state/gameStore';
import { BOSS_KEY_CATALOG } from './state/hideoutCatalog';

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
  label?: Phaser.GameObjects.Text;
  vx: number;
  vy: number;
  aiTimer: number;
  lowFreqTimer: number;
}

const LOOT_ITEM_TABLE: Record<string, { name: string; score: number }> = {
  poke_ball: { name: '精灵球', score: 20 },
  great_ball: { name: '超级球', score: 45 },
  ultra_ball: { name: '高级球', score: 85 },
  potion: { name: '伤药', score: 25 },
  super_potion: { name: '好伤药', score: 50 },
  hyper_potion: { name: '厉害伤药', score: 90 },
  oran_berry: { name: '橙橙果', score: 20 },
  sitrus_berry: { name: '文柚果', score: 55 },
  stardust: { name: '星星沙子', score: 110 },
  nugget: { name: '金珠', score: 180 },
  rare_relic: { name: '古代遗迹碎片', score: 240 },
  ancient_core: { name: '远古能量核心', score: 340 },
};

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
  private extractRing!: Phaser.GameObjects.Graphics;

  private hudSyncTimer = 0;
  private encounterCooldownMs = 0;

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
    this.entities = [];
    this.openedLootIds.clear();
    this.exploredZoneIds.clear();
    this.hopping = false;
    this.activeExtractPoint = null;
    this.extractElapsedMs = 0;
    this.encounterCooldownMs = 0;

    this.mapData = generateRaidMap(Date.now());
    this.buildSixLayerTilemap();

    // Bake static 160x120 minimap to offscreen canvas ONCE (zero second Tilemap camera!)
    const minimapDataUrl = this.bakeStaticMinimap();

    // Spawn player at Coast Bay Pier
    const sx = this.mapData.spawnTile.x * TILE_SIZE + 8;
    const sy = this.mapData.spawnTile.y * TILE_SIZE + 8;
    this.playerShadow = this.add.ellipse(sx, sy + 2, 10, 5, 0x0b1610, 0.45).setDepth(sy - 1);
    this.player = this.add.sprite(sx, sy, 'trainer', 0).setOrigin(0.5, 0.78).setDepth(sy);
    this.player.play('trainer_idle_down');

    // Half-body tall grass foreground occlusion sprite
    this.grassFgOverlay = this.add
      .sprite(sx, sy, 'poke_extras', EX_TILES.TALL_GRASS_FG_F0)
      .setOrigin(0.5, 0.5)
      .setVisible(false);

    // Extraction beacon labels & channel ring
    for (const ep of this.mapData.extractionPoints) {
      const ex = (ep.x + 1) * TILE_SIZE;
      const ey = (ep.y + 1) * TILE_SIZE;
      this.add
        .text(ex, ey - 18, `🚁 撤离点：${ep.name}`, {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#a7f3d0',
          backgroundColor: 'rgba(10,28,20,0.78)',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5)
        .setDepth(9200);
    }
    this.extractRing = this.add.graphics().setDepth(9300);

    // Shortcut labels
    for (const sc of this.mapData.shortcuts) {
      const lx = sc.fromTile.x * TILE_SIZE + 8;
      const ly = sc.fromTile.y * TILE_SIZE - 16;
      this.add
        .text(lx, ly, sc.kind === 'surf' ? '🌊 冲浪捷径' : '🪽 飞行捷径', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#e0f2fe',
          backgroundColor: 'rgba(12,34,54,0.76)',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5)
        .setDepth(9200);
    }

    // Spawn PMD patrolling wild Pokemon & 2 randomized Legendary Bosses
    this.spawnPatrolAndBossEntities();

    // Camera with viewport culling over 160x120 world
    const worldW = this.mapData.width * TILE_SIZE;
    const worldH = this.mapData.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.setRoundPixels(true);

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

    // Wire encounter resolution & boss unlock callbacks
    gameStore.bindEncounterResolve((outcome, req: EncounterPreviewRequest) => {
      if (!this.scene.isActive('raid')) return;
      this.encounterCooldownMs = 1800;
      if (outcome === 'victory' || outcome === 'capture') {
        const ent = this.entities.find((e) => e.id === req.entityId);
        if (ent) {
          ent.defeated = true;
          ent.sprite.setVisible(false);
          ent.label?.setVisible(false);
        }
      }
    });

    gameStore.bindBossUnlock((bossId: string) => {
      const ent = this.entities.find((e) => e.id === bossId);
      if (ent) ent.unlockedBoss = true;
      this.syncBossListToHud();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameStore.bindEncounterResolve(null);
      gameStore.bindBossUnlock(null);
      gameStore.setInteractPrompt(null);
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
        let r = 68, g = 148, b = 74; // default grass

        if (this.mapData.water[y]![x]! >= 0) {
          r = 46; g = 128; b = 204;
        } else if (this.mapData.ledge[y]![x]! >= 0) {
          r = 146; g = 98; b = 56;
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
        .setOrigin(0.5, 0.72)
        .setDepth(wy);
      sprite.play(pmdAnimKey(sp.dexId, 'down'));

      const label = p.isElite
        ? this.add
            .text(wx, wy - 18, `★ ${sp.cnName} Lv.${p.level}`, {
              fontFamily: 'monospace',
              fontSize: '7px',
              color: '#fde047',
              backgroundColor: 'rgba(15,23,42,0.72)',
              padding: { x: 2, y: 1 },
            })
            .setOrigin(0.5)
            .setDepth(wy + 5)
        : undefined;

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
        label,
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
        .setOrigin(0.5, 0.7)
        .setDepth(wy);
      sprite.play(pmdAnimKey(sp.dexId, 'down'));

      const label = this.add
        .text(wx, wy - 24, `🔒 神兽 ${sp.cnName} · 需封印钥/房卡`, {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#fca5a5',
          backgroundColor: 'rgba(30,10,18,0.84)',
          padding: { x: 3, y: 1 },
        })
        .setOrigin(0.5)
        .setDepth(9250);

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
        label,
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
    this.openedLootIds.add(lp.lootId);
    this.propsLayer.putTileAt(EX_OFFSET + EX_TILES.POKECRATE_OPEN + 1, lp.x, lp.y);

    const def = LOOT_ITEM_TABLE[lp.itemId] ?? { name: '补给物资', score: 40 };
    gameStore.addBagItem({ itemId: lp.itemId, name: def.name, quantity: 1, score: def.score });
    gameStore.updateRaidHud({
      raidScore: gameStore.state.raidHud.raidScore + def.score,
      lootCount: gameStore.state.raidHud.lootCount + 1,
    });

    // High-risk zones (riskTier >= 2) have a 35% chance to drop a Boss Seal Key / Chamber Card!
    const zone = getZoneAtTile(lp.x, lp.y);
    if (zone.riskTier >= 2 && Math.random() < 0.35) {
      const activeBossKeys = this.mapData.bossSpawns
        .map((b) => BOSS_KEY_CATALOG.find((k) => k.itemId === b.requiredKeyItemId))
        .filter((k): k is NonNullable<typeof k> => Boolean(k));
      const pool = activeBossKeys.length > 0 ? activeBossKeys : [...BOSS_KEY_CATALOG];
      const dropped = pool[Math.floor(Math.random() * pool.length)]!;
      gameStore.addBagItem(
        {
          itemId: dropped.itemId,
          name: dropped.name,
          quantity: 1,
          score: 200,
          isBossKey: true,
        },
        true
      );
      gameStore.showToast(`搜刮获得 ${def.name} + 稀有掉落【${dropped.name}】(已入安全口袋)！`, 3400);
    } else {
      gameStore.showToast(`搜刮获得：${def.name} (+${def.score} 积分)`);
    }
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
          ent.label?.setVisible(false);
        }
        continue;
      }

      if (!ent.sprite.visible) {
        ent.sprite.setVisible(true);
        ent.label?.setVisible(true);
      }

      // Bosses hover majestically behind their Seal Altar
      if (ent.isBoss) {
        ent.aiTimer += delta;
        ent.sprite.y = ent.homeY + Math.sin(ent.aiTimer * 0.004) * 3;
        ent.sprite.setDepth(ent.sprite.y);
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
      ent.label?.setPosition(ent.sprite.x, ent.sprite.y - 18).setDepth(ent.sprite.y + 5);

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

  update(_time: number, delta: number): void {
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
    if (st.activeEncounter || st.activeBossGate || st.activeSettlement || st.fullMapOpen || st.bagModalOpen) {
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

      this.playerShadow.setPosition(gx, gy + 2).setDepth(gy - 1);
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

    this.playerShadow.setPosition(this.player.x, this.player.y + 2).setDepth(this.player.y - 1);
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
      if (moved) {
        this.grassSwayTimer += delta;
        if (this.grassSwayTimer >= 180) {
          this.grassSwayTimer = 0;
          this.grassSwayFrame = 1 - this.grassSwayFrame;
        }
      }
      this.grassFgOverlay
        .setPosition(pTx * TILE_SIZE + 8, pTy * TILE_SIZE + 8)
        .setFrame(this.grassSwayFrame === 0 ? EX_TILES.TALL_GRASS_FG_F0 : EX_TILES.TALL_GRASS_FG_F1)
        .setDepth(this.player.depth + 2)
        .setVisible(true);
    } else {
      this.grassFgOverlay.setVisible(false);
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
