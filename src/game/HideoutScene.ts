import Phaser from 'phaser';
import { isProductionFacility } from '../core';
import type { HideoutFacilityId, HideoutMerchantId } from '../core/types';
import {
  WORKER_FACILITY_LABELS,
  getSpeciesSafe,
  resolvePmdSpriteDexId,
  type WorkerFacilityId,
} from './state/coreAdapter';
import {
  PMD_BY_DEX,
  pmdAnimKey,
  pmdSheetKey,
  vectorToPmdDirection,
} from './assets/pmdRegistry';
import { OW_TILES } from './assets/tileIds';
import { consumeVirtualInteract, virtualInput } from './controls/inputState';
import {
  BUILDABLE_RECT,
  DEPARTURE_PIER_TILE,
  EX_OFFSET,
  HIDEOUT_HEIGHT,
  HIDEOUT_SPAWN_TILE,
  HIDEOUT_WIDTH,
  TILE_SIZE,
  buildHideoutStaticLayers,
  canPlaceHideoutItem,
  type HideoutStaticLayers,
} from './maps/hideoutMapData';
import { gameStore } from './state/gameStore';
import { HIDEOUT_CATALOG_BY_ID } from './state/hideoutCatalog';

interface CampWorkerActor {
  facilityId: WorkerFacilityId;
  dexId: number;
  pmdDexId: number;
  homeX: number;
  homeY: number;
  sprite: Phaser.GameObjects.Sprite;
  bubble: Phaser.GameObjects.Text;
  vx: number;
  vy: number;
  timer: number;
}

interface DoorInteractable {
  kind: 'facility' | 'merchant' | 'depart';
  id: string;
  label: string;
  worldX: number;
  worldY: number;
}

export class HideoutScene extends Phaser.Scene {
  private staticMap!: HideoutStaticLayers;
  private waterLayer!: Phaser.Tilemaps.TilemapLayer;
  private waterFrame = 0;
  private waterTimer = 0;

  private player!: Phaser.GameObjects.Sprite;
  private playerDir: 'down' | 'up' | 'left' | 'right' = 'down';
  private partner!: Phaser.GameObjects.Sprite;
  private partnerHistory: { x: number; y: number }[] = [];

  private dynamicGroup!: Phaser.GameObjects.Group;
  private dynamicBlocked: boolean[][] = [];
  private interactables: DoorInteractable[] = [];
  private campWorkers: CampWorkerActor[] = [];
  private nearestInteractable: DoorInteractable | null = null;

  private gridOverlay!: Phaser.GameObjects.Graphics;
  private hoverGraphics!: Phaser.GameObjects.Graphics;
  private hoverGhost!: Phaser.GameObjects.Sprite;
  private hoverTile: { x: number; y: number } | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    B: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
  };
  private unsubStore: (() => void) | null = null;

  constructor() {
    super('hideout');
  }

  create(): void {
    this.staticMap = buildHideoutStaticLayers();
    this.buildTilemap();

    // Buildable meadow visual border & grid
    this.gridOverlay = this.add.graphics().setDepth(50);
    this.drawMeadowOverlay();

    // Dynamic buildings & paving container
    this.dynamicGroup = this.add.group();
    this.rebuildDynamicPlacements();

    // Departure Pier glowing indicator
    const pierX = DEPARTURE_PIER_TILE.x * TILE_SIZE + 8;
    const pierY = DEPARTURE_PIER_TILE.y * TILE_SIZE + 8;
    const pierBadge = this.add
      .text(pierX, pierY - 20, '⛵ 出征：翠叶林湾', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#fef08a',
        backgroundColor: 'rgba(16,36,24,0.82)',
        padding: { x: 3, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(9500);
    this.tweens.add({
      targets: pierBadge,
      y: pierY - 23,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Player Trainer
    const startX = HIDEOUT_SPAWN_TILE.x * TILE_SIZE + 8;
    const startY = HIDEOUT_SPAWN_TILE.y * TILE_SIZE + 8;
    this.player = this.add.sprite(startX, startY, 'trainer', 0).setOrigin(0.5, 0.78);
    this.player.play('trainer_idle_down');

    // Partner follower Pokémon (PMD SpriteCollab)
    this.partnerHistory = Array.from({ length: 18 }, () => ({ x: startX - 14, y: startY + 2 }));
    this.spawnPartnerSprite(startX - 14, startY + 2);

    // Build mode hover preview
    this.hoverGraphics = this.add.graphics().setDepth(9600);
    this.hoverGhost = this.add
      .sprite(0, 0, 'hideout_buildings', 0)
      .setAlpha(0.65)
      .setVisible(false)
      .setDepth(9590);

    // Camera
    const worldW = HIDEOUT_WIDTH * TILE_SIZE;
    const worldH = HIDEOUT_HEIGHT * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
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
      B: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.B),
      ESC: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
    };

    // Pointer input for Build Mode (works for desktop click & mobile tap)
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!gameStore.state.buildMode) return;
      this.updateHoverFromPointer(p);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!gameStore.state.buildMode) return;
      this.updateHoverFromPointer(p);
      this.handleBuildClick();
    });

    // Store bindings
    gameStore.bindHideoutRefresh(() => {
      if (!this.scene.isActive('hideout')) return;
      this.rebuildDynamicPlacements();
      this.refreshPartnerSpecies();
    });
    this.unsubStore = gameStore.subscribe(() => {
      if (!this.scene.isActive('hideout')) return;
      this.drawMeadowOverlay();
      if (!gameStore.state.buildMode) {
        this.hoverGraphics.clear();
        this.hoverGhost.setVisible(false);
      } else if (this.hoverTile) {
        this.renderBuildPreview(this.hoverTile.x, this.hoverTile.y);
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameStore.bindHideoutRefresh(null);
      this.unsubStore?.();
      this.unsubStore = null;
    });

    gameStore.setInteractPrompt(null);
  }

  private buildTilemap(): void {
    const map = this.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: HIDEOUT_WIDTH,
      height: HIDEOUT_HEIGHT,
    });
    const owSet = map.addTilesetImage('overworld', 'overworld', TILE_SIZE, TILE_SIZE, 0, 0, 1);
    const exSet = map.addTilesetImage('poke_extras', 'poke_extras', TILE_SIZE, TILE_SIZE, 0, 0, EX_OFFSET + 1);
    if (!owSet || !exSet) return;
    const sets = [owSet, exSet];

    const fillLayer = (name: string, data: number[][], depth: number): Phaser.Tilemaps.TilemapLayer => {
      const layer = map.createBlankLayer(name, sets, 0, 0)!;
      for (let y = 0; y < HIDEOUT_HEIGHT; y++) {
        for (let x = 0; x < HIDEOUT_WIDTH; x++) {
          const v = data[y]![x]!;
          if (v >= 0) layer.putTileAt(v + 1, x, y);
        }
      }
      layer.setDepth(depth);
      return layer;
    };

    fillLayer('ground', this.staticMap.ground, 0);
    this.waterLayer = fillLayer('water_anim', this.staticMap.water, 10);
    fillLayer('props_collide', this.staticMap.props, 40);
    fillLayer('canopy_overhead', this.staticMap.canopy, 9000);
  }

  private spawnPartnerSprite(x: number, y: number): void {
    const dexId = resolvePmdSpriteDexId(gameStore.state.partnerDexId);
    const sp = PMD_BY_DEX.get(dexId) ?? PMD_BY_DEX.get(25)!;
    this.partner = this.add
      .sprite(x, y, pmdSheetKey(sp.dexId), 0)
      .setScale(sp.displayScale)
      .setOrigin(0.5, 0.72);
    this.partner.play(pmdAnimKey(sp.dexId, 'down'));
  }

  private refreshPartnerSpecies(): void {
    if (!this.partner) return;
    const dexId = resolvePmdSpriteDexId(gameStore.state.partnerDexId);
    const sp = PMD_BY_DEX.get(dexId) ?? PMD_BY_DEX.get(25)!;
    this.partner.setTexture(pmdSheetKey(sp.dexId), 0);
    this.partner.setScale(sp.displayScale);
    this.partner.play(pmdAnimKey(sp.dexId, 'down'));
  }

  private drawMeadowOverlay(): void {
    this.gridOverlay.clear();
    const rx = BUILDABLE_RECT.x * TILE_SIZE;
    const ry = BUILDABLE_RECT.y * TILE_SIZE;
    const rw = BUILDABLE_RECT.w * TILE_SIZE;
    const rh = BUILDABLE_RECT.h * TILE_SIZE;

    if (gameStore.state.buildMode) {
      this.gridOverlay.fillStyle(0x74c69d, 0.08);
      this.gridOverlay.fillRect(rx, ry, rw, rh);
      this.gridOverlay.lineStyle(1, 0xd8f3dc, 0.25);
      for (let x = BUILDABLE_RECT.x; x <= BUILDABLE_RECT.x + BUILDABLE_RECT.w; x++) {
        this.gridOverlay.lineBetween(x * TILE_SIZE, ry, x * TILE_SIZE, ry + rh);
      }
      for (let y = BUILDABLE_RECT.y; y <= BUILDABLE_RECT.y + BUILDABLE_RECT.h; y++) {
        this.gridOverlay.lineBetween(rx, y * TILE_SIZE, rx + rw, y * TILE_SIZE);
      }
      this.gridOverlay.lineStyle(1.5, 0x95d5b2, 0.85);
      this.gridOverlay.strokeRect(rx, ry, rw, rh);
    } else {
      this.gridOverlay.lineStyle(1, 0xd8f3dc, 0.22);
      this.gridOverlay.strokeRect(rx, ry, rw, rh);
    }
  }

  private rebuildDynamicPlacements(): void {
    this.dynamicGroup.clear(true, true);
    this.campWorkers = [];
    this.dynamicBlocked = Array.from({ length: HIDEOUT_HEIGHT }, () =>
      Array.from({ length: HIDEOUT_WIDTH }, () => false)
    );
    this.interactables = [
      {
        kind: 'depart',
        id: 'depart_raid',
        label: '出征翠叶林湾 (160×120 大地图)',
        worldX: DEPARTURE_PIER_TILE.x * TILE_SIZE + 8,
        worldY: DEPARTURE_PIER_TILE.y * TILE_SIZE + 8,
      },
    ];

    const hideout = gameStore.state.save.payload.hideout;

    // 1. Render ground pavings (no collision)
    for (const pv of hideout.pavings) {
      const meta = HIDEOUT_CATALOG_BY_ID.get(pv.buildingId);
      if (!meta) continue;
      const spr = this.add
        .sprite(pv.tileX * TILE_SIZE + 8, pv.tileY * TILE_SIZE + 8, meta.textureKey, meta.frameIndex)
        .setDepth(20);
      this.dynamicGroup.add(spr);
    }

    // 2. Render buildings, merchant stalls, and decorations
    for (const pl of hideout.placements) {
      const meta = HIDEOUT_CATALOG_BY_ID.get(pl.buildingId);
      if (!meta) continue;

      const cx = (pl.tileX + meta.widthTiles / 2) * TILE_SIZE;
      const bottomY = (pl.tileY + meta.heightTiles) * TILE_SIZE;

      if (meta.textureKey === 'hideout_buildings') {
        const spr = this.add
          .sprite(cx, bottomY, meta.textureKey, meta.frameIndex)
          .setOrigin(0.5, 1)
          .setDepth(bottomY);
        this.dynamicGroup.add(spr);

        // Building label plate
        const tag = this.add
          .text(cx, pl.tileY * TILE_SIZE - 2, meta.name, {
            fontFamily: 'monospace',
            fontSize: '7px',
            color: '#f8fafc',
            backgroundColor: 'rgba(15,23,42,0.72)',
            padding: { x: 2, y: 1 },
          })
          .setOrigin(0.5, 1)
          .setDepth(bottomY + 5);
        this.dynamicGroup.add(tag);
      } else if (pl.buildingId.startsWith('statue_')) {
        // 16x32 statue (top + bottom frames)
        const topSpr = this.add
          .sprite(cx, bottomY - 16, meta.textureKey, meta.frameIndex)
          .setOrigin(0.5, 1)
          .setDepth(bottomY + 1);
        const botSpr = this.add
          .sprite(cx, bottomY, meta.textureKey, meta.frameIndex + 16)
          .setOrigin(0.5, 1)
          .setDepth(bottomY);
        this.dynamicGroup.add(topSpr);
        this.dynamicGroup.add(botSpr);
      } else {
        const spr = this.add
          .sprite(cx, bottomY, meta.textureKey, meta.frameIndex)
          .setOrigin(0.5, 1)
          .setDepth(bottomY);
        this.dynamicGroup.add(spr);
      }

      // Mark collision tiles
      if (meta.collides) {
        for (let dy = 0; dy < meta.heightTiles; dy++) {
          for (let dx = 0; dx < meta.widthTiles; dx++) {
            const tx = pl.tileX + dx;
            const ty = pl.tileY + dy;
            if (ty >= 0 && ty < HIDEOUT_HEIGHT && tx >= 0 && tx < HIDEOUT_WIDTH) {
              this.dynamicBlocked[ty]![tx] = true;
            }
          }
        }
      }

      // Door interaction zone & Merchant NPC sprite
      if (meta.category === 'facility' || meta.category === 'merchant') {
        const doorX = (pl.tileX + meta.doorOffsetX) * TILE_SIZE + 8;
        const doorY = (pl.tileY + meta.doorOffsetY) * TILE_SIZE + 4;

        if (meta.npcSpriteKey) {
          const npc = this.add
            .sprite(doorX, doorY - 4, meta.npcSpriteKey, 0)
            .setOrigin(0.5, 0.8)
            .setDepth(doorY);
          npc.play(`${meta.npcSpriteKey}_idle`);
          this.dynamicGroup.add(npc);
        }

        // Subtle glowing door mat indicator
        const mat = this.add
          .circle(doorX, doorY + 4, 4, Phaser.Display.Color.HexStringToColor(meta.accentColor).color, 0.45)
          .setDepth(25);
        this.dynamicGroup.add(mat);

        this.interactables.push({
          kind: meta.category,
          id: pl.buildingId,
          label: meta.npcName ? `与 ${meta.npcName} 交易` : `进入 ${meta.name}`,
          worldX: doorX,
          worldY: doorY + 4,
        });

        // Palworld-style Camp Worker Pokémon patrolling around production facilities!
        if (isProductionFacility(pl.buildingId)) {
          const fid = pl.buildingId as WorkerFacilityId;
          const workers = gameStore.getFacilityWorkers(fid);
          const badge = WORKER_FACILITY_LABELS[fid];
          workers.forEach((mon, idx) => {
            const pmdDex = resolvePmdSpriteDexId(mon.dexId);
            const pmdMeta = PMD_BY_DEX.get(pmdDex) ?? PMD_BY_DEX.get(25)!;
            const homeX = doorX + (idx - (workers.length - 1) / 2) * 20;
            const homeY = doorY + 12 + (idx % 2) * 6;
            const spr = this.add
              .sprite(homeX, homeY, pmdSheetKey(pmdMeta.dexId), 0)
              .setScale(pmdMeta.displayScale)
              .setOrigin(0.5, 0.72)
              .setDepth(homeY);
            spr.play(pmdAnimKey(pmdMeta.dexId, 'down'));
            this.dynamicGroup.add(spr);

            const spName = mon.nickname || getSpeciesSafe(mon.dexId).cnName;
            const bubble = this.add
              .text(homeX, homeY - 16, `${badge.bubble} ${spName}`, {
                fontFamily: 'monospace',
                fontSize: '7px',
                color: '#fef08a',
                backgroundColor: 'rgba(15,23,42,0.78)',
                padding: { x: 2, y: 1 },
              })
              .setOrigin(0.5, 1)
              .setDepth(homeY + 8);
            this.dynamicGroup.add(bubble);

            this.campWorkers.push({
              facilityId: fid,
              dexId: mon.dexId,
              pmdDexId: pmdMeta.dexId,
              homeX,
              homeY,
              sprite: spr,
              bubble,
              vx: 0,
              vy: 0,
              timer: 600 + idx * 500,
            });
          });
        }
      }
    }
  }

  private updateCampWorkers(delta: number): void {
    for (const w of this.campWorkers) {
      w.timer -= delta;
      if (w.timer <= 0) {
        w.timer = 1100 + Math.random() * 1700;
        if (Math.random() < 0.45) {
          w.vx = 0;
          w.vy = 0;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const spd = 16;
          w.vx = Math.cos(ang) * spd;
          w.vy = Math.sin(ang) * spd;
        }
      }
      if (Math.abs(w.vx) > 0.1 || Math.abs(w.vy) > 0.1) {
        const nx = w.sprite.x + w.vx * (delta / 1000);
        const ny = w.sprite.y + w.vy * (delta / 1000);
        if (Phaser.Math.Distance.Between(nx, ny, w.homeX, w.homeY) < 22 && !this.isBlockedWorld(nx, ny)) {
          w.sprite.x = nx;
          w.sprite.y = ny;
          w.sprite.play(pmdAnimKey(w.pmdDexId, vectorToPmdDirection(w.vx, w.vy)), true);
        } else {
          w.vx = -w.vx * 0.5;
          w.vy = -w.vy * 0.5;
        }
      }
      w.sprite.setDepth(w.sprite.y);
      const bob = Math.sin(this.time.now * 0.004 + w.homeX) * 1.4;
      w.bubble.setPosition(w.sprite.x, w.sprite.y - 16 + bob).setDepth(w.sprite.y + 8);
    }
  }

  private updateHoverFromPointer(p: Phaser.Input.Pointer): void {
    const worldPoint = this.cameras.main.getWorldPoint(p.x, p.y);
    const tx = Math.floor(worldPoint.x / TILE_SIZE);
    const ty = Math.floor(worldPoint.y / TILE_SIZE);
    this.hoverTile = { x: tx, y: ty };
    this.renderBuildPreview(tx, ty);
  }

  private renderBuildPreview(tx: number, ty: number): void {
    this.hoverGraphics.clear();
    const st = gameStore.state;
    if (!st.buildMode) {
      this.hoverGhost.setVisible(false);
      return;
    }

    if (st.buildTool === 'demolish') {
      this.hoverGhost.setVisible(false);
      this.hoverGraphics.lineStyle(1.5, 0xf87171, 0.95);
      this.hoverGraphics.fillStyle(0xef4444, 0.3);
      this.hoverGraphics.fillRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      this.hoverGraphics.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      return;
    }

    if (st.buildTool === 'move' && !st.movingSource) {
      this.hoverGhost.setVisible(false);
      this.hoverGraphics.lineStyle(1.5, 0xfacc15, 0.95);
      this.hoverGraphics.fillStyle(0xfacc15, 0.22);
      this.hoverGraphics.fillRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      this.hoverGraphics.strokeRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      return;
    }

    const targetId = st.buildTool === 'move' && st.movingSource ? st.movingSource.buildingId : st.selectedBuildingId;
    const meta = HIDEOUT_CATALOG_BY_ID.get(targetId);
    if (!meta) return;

    const legal = canPlaceHideoutItem(st.save.payload.hideout, targetId, tx, ty, st.movingSource);
    const color = legal ? 0x22c55e : 0xef4444;
    const px = tx * TILE_SIZE;
    const py = ty * TILE_SIZE;
    const pw = meta.widthTiles * TILE_SIZE;
    const ph = meta.heightTiles * TILE_SIZE;

    this.hoverGraphics.fillStyle(color, 0.28);
    this.hoverGraphics.fillRect(px, py, pw, ph);
    this.hoverGraphics.lineStyle(1.5, color, 0.95);
    this.hoverGraphics.strokeRect(px, py, pw, ph);

    this.hoverGhost
      .setTexture(meta.textureKey, meta.frameIndex)
      .setPosition(px + pw / 2, py + ph)
      .setOrigin(0.5, 1)
      .setTint(legal ? 0xd8f3dc : 0xffadad)
      .setVisible(true);
  }

  private handleBuildClick(): void {
    if (!this.hoverTile) return;
    const { x: tx, y: ty } = this.hoverTile;
    const st = gameStore.state;

    if (st.buildTool === 'demolish') {
      gameStore.removeHideoutItem(tx, ty);
      return;
    }

    if (st.buildTool === 'move') {
      if (!st.movingSource) {
        const found = st.save.payload.hideout.placements.find((p) => {
          const m = HIDEOUT_CATALOG_BY_ID.get(p.buildingId);
          const w = m?.widthTiles ?? 1;
          const h = m?.heightTiles ?? 1;
          return tx >= p.tileX && tx < p.tileX + w && ty >= p.tileY && ty < p.tileY + h;
        });
        if (found) {
          gameStore.setMovingSource(found);
          gameStore.showToast(`已选中 ${HIDEOUT_CATALOG_BY_ID.get(found.buildingId)?.name}，请点击新空位放置`);
        } else {
          gameStore.showToast('请先点击一个已放置的建筑或装饰进行移动');
        }
        return;
      }

      const src = st.movingSource;
      if (!canPlaceHideoutItem(st.save.payload.hideout, src.buildingId, tx, ty, src)) {
        gameStore.showToast('此处不可放置（超出可建造区或与其他建筑重叠）');
        return;
      }
      // Remove old and place at new
      const hideout = st.save.payload.hideout;
      hideout.placements = hideout.placements.filter(
        (p) => !(p.buildingId === src.buildingId && p.tileX === src.tileX && p.tileY === src.tileY)
      );
      gameStore.setMovingSource(null);
      gameStore.placeHideoutItem({ buildingId: src.buildingId, tileX: tx, tileY: ty, level: src.level });
      gameStore.showToast(`已移动 ${HIDEOUT_CATALOG_BY_ID.get(src.buildingId)?.name}`);
      return;
    }

    // Place tool
    const targetId = st.selectedBuildingId;
    if (!canPlaceHideoutItem(st.save.payload.hideout, targetId, tx, ty)) {
      gameStore.showToast('此处不可放置（请在绿色可建造草地区域内选择空位）');
      return;
    }
    gameStore.placeHideoutItem({ buildingId: targetId, tileX: tx, tileY: ty, level: 1 });
    gameStore.showToast(`已建造 ${HIDEOUT_CATALOG_BY_ID.get(targetId)?.name}`);
    this.renderBuildPreview(tx, ty);
  }

  private isBlockedWorld(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= HIDEOUT_WIDTH || ty >= HIDEOUT_HEIGHT) return true;
    return Boolean(this.staticMap.blocked[ty]![tx] || this.dynamicBlocked[ty]?.[tx]);
  }

  update(_time: number, delta: number): void {
    // Animate east lake water at ~2.5Hz
    this.waterTimer += delta;
    if (this.waterTimer >= 400) {
      this.waterTimer = 0;
      this.waterFrame = (this.waterFrame + 1) % 4;
      const tileId = OW_TILES.WATER_F0 + this.waterFrame + 1;
      for (let y = 0; y < HIDEOUT_HEIGHT; y++) {
        for (let x = 39; x < HIDEOUT_WIDTH; x++) {
          if (this.staticMap.water[y]![x] >= 0) {
            this.waterLayer.putTileAt(tileId, x, y);
          }
        }
      }
    }

    // Global hotkeys
    if (Phaser.Input.Keyboard.JustDown(this.keys.B)) {
      gameStore.toggleBuildMode();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
      gameStore.closeAllModals();
    }

    // Always animate Palworld camp workers around their facilities
    this.updateCampWorkers(delta);

    // Pause movement when modal open
    if (gameStore.state.activeFacilityModal || gameStore.state.bagModalOpen || gameStore.state.settingsOpen) {
      this.player.play(`trainer_idle_${this.playerDir}`, true);
      return;
    }

    // Movement input (Desktop + Mobile Virtual Joystick)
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
    if (len > 0.08) {
      const nx = dx / Math.max(1, len);
      const ny = dy / Math.max(1, len);
      const speed = 78 * (delta / 1000);
      const tryX = this.player.x + nx * speed;
      const tryY = this.player.y + ny * speed;

      // Axis-separated smooth collision
      if (!this.isBlockedWorld(tryX - 4, this.player.y) && !this.isBlockedWorld(tryX + 4, this.player.y)) {
        this.player.x = tryX;
      }
      if (!this.isBlockedWorld(this.player.x - 4, tryY) && !this.isBlockedWorld(this.player.x + 4, tryY)) {
        this.player.y = tryY;
      }

      if (Math.abs(nx) > Math.abs(ny)) {
        this.playerDir = nx > 0 ? 'right' : 'left';
      } else {
        this.playerDir = ny > 0 ? 'down' : 'up';
      }
      this.player.play(`trainer_walk_${this.playerDir}`, true);

      // Update follower partner trail
      this.partnerHistory.unshift({ x: this.player.x, y: this.player.y });
      if (this.partnerHistory.length > 18) this.partnerHistory.pop();
      const target = this.partnerHistory[this.partnerHistory.length - 1]!;
      const pdx = target.x - this.partner.x;
      const pdy = target.y - this.partner.y;
      if (Math.hypot(pdx, pdy) > 1.2) {
        this.partner.x += pdx * 0.25;
        this.partner.y += pdy * 0.25;
        const pDir = vectorToPmdDirection(pdx, pdy);
        this.partner.play(pmdAnimKey(resolvePmdSpriteDexId(gameStore.state.partnerDexId), pDir), true);
      }
    } else {
      this.player.play(`trainer_idle_${this.playerDir}`, true);
    }

    this.player.setDepth(this.player.y);
    this.partner.setDepth(this.partner.y - 0.5);

    // Check nearby interactables
    let best: DoorInteractable | null = null;
    let bestDist = 28;
    for (const item of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.worldX, item.worldY);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    this.nearestInteractable = best;
    gameStore.setInteractPrompt(
      best && !gameStore.state.buildMode ? `[E] ${best.label}` : null
    );

    const interactPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.E) ||
      Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
      consumeVirtualInteract();

    if (interactPressed && this.nearestInteractable && !gameStore.state.buildMode) {
      if (this.nearestInteractable.kind === 'depart') {
        gameStore.enterScene('raid');
      } else {
        gameStore.openFacilityModal(this.nearestInteractable.id as HideoutFacilityId | HideoutMerchantId);
      }
    }
  }
}
