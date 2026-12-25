import Phaser from 'phaser';
import { PMD_SPECIES, pmdSheetKey, registerPmdAnimations } from './assets/pmdRegistry';
import { gameStore, type ActiveSceneId } from './state/gameStore';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#84d49c');
    gameStore.setBootProgress(0.05, '正在加载 GBA 像素瓦片与精灵...');

    this.load.on('progress', (v: number) => {
      gameStore.setBootProgress(v, `正在加载像素素材... ${Math.round(v * 100)}%`);
    });

    this.load.on('complete', () => {
      gameStore.setBootProgress(1, '准备进入翠叶林湾营地...');
    });

    // Tilesets (loaded as spritesheets so we can use them both in Tilemaps and as individual Sprites)
    this.load.spritesheet('overworld', 'assets/tilesets/overworld.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('poke_extras', 'assets/tilesets/poke_extras.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('objects', 'assets/tilesets/objects.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('hideout_buildings', 'assets/tilesets/hideout_buildings.png', {
      frameWidth: 48,
      frameHeight: 48,
    });

    // Trainer & 4 Merchant NPCs (16x32 per frame)
    this.load.spritesheet('trainer', 'assets/sprites/trainer.png', { frameWidth: 16, frameHeight: 32 });
    for (const m of ['merchant_akai', 'merchant_mei', 'merchant_tieshan', 'merchant_lin']) {
      this.load.spritesheet(m, `assets/sprites/${m}.png`, { frameWidth: 16, frameHeight: 32 });
    }

    // 18 Gen 1 PMD SpriteCollab species (including Abra line & 4 Legendary Bosses)
    for (const sp of PMD_SPECIES) {
      this.load.text(`pmd_xml_${sp.dexId}`, `assets/pmd/${sp.paddedId}/AnimData.xml`);
      this.load.spritesheet(pmdSheetKey(sp.dexId), `assets/pmd/${sp.paddedId}/Walk-Anim.png`, {
        frameWidth: sp.walkFrameWidth,
        frameHeight: sp.walkFrameHeight,
      });
    }
  }

  create(): void {
    this.registerTrainerAnims();
    registerPmdAnimations(this);

    // Wire scene switcher
    gameStore.bindSceneSwitch((target: ActiveSceneId) => {
      if (target === 'raid') {
        if (this.scene.isActive('hideout')) this.scene.stop('hideout');
        this.scene.start('raid');
      } else {
        if (this.scene.isActive('raid')) this.scene.stop('raid');
        this.scene.start('hideout');
      }
    });

    gameStore.markBootComplete();
    this.scene.start('hideout');
  }

  private registerTrainerAnims(): void {
    const dirs: { key: string; row: number }[] = [
      { key: 'down', row: 0 },
      { key: 'right', row: 1 },
      { key: 'up', row: 2 },
      { key: 'left', row: 3 },
    ];
    for (const d of dirs) {
      const start = d.row * 17;
      if (!this.anims.exists(`trainer_walk_${d.key}`)) {
        this.anims.create({
          key: `trainer_walk_${d.key}`,
          frames: this.anims.generateFrameNumbers('trainer', { start, end: start + 3 }),
          frameRate: 8,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`trainer_idle_${d.key}`)) {
        this.anims.create({
          key: `trainer_idle_${d.key}`,
          frames: [{ key: 'trainer', frame: start }],
          frameRate: 1,
          repeat: 0,
        });
      }
    }

    for (const m of ['merchant_akai', 'merchant_mei', 'merchant_tieshan', 'merchant_lin']) {
      if (!this.anims.exists(`${m}_idle`)) {
        this.anims.create({
          key: `${m}_idle`,
          frames: this.anims.generateFrameNumbers(m, { start: 0, end: 1 }),
          frameRate: 2,
          repeat: -1,
        });
      }
    }
  }
}
