import Phaser from 'phaser';
import { PMD_SPECIES, pmdSheetKey, registerPmdAnimations } from './assets/pmdRegistry';
import { gameStore, type ActiveSceneId } from './state/gameStore';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#102418');

    const title = this.add
      .text(width / 2, height / 2 - 22, '宝可梦搜打撤：翠叶林湾', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#f4f1de',
      })
      .setOrigin(0.5);

    const status = this.add
      .text(width / 2, height / 2 + 22, '正在加载像素瓦片与宝可梦精灵...', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#b7e4c7',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(width / 2, height / 2 + 4, 200, 8, 0x1b3a28).setStrokeStyle(1, 0x52b788);
    const barFill = this.add.rectangle(width / 2 - 98, height / 2 + 4, 0, 4, 0x74c69d).setOrigin(0, 0.5);

    this.load.on('progress', (v: number) => {
      barFill.width = Math.round(196 * v);
      status.setText(`正在加载像素素材... ${Math.round(v * 100)}%`);
    });

    this.load.on('complete', () => {
      title.destroy();
      status.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Tilesets (loaded as spritesheets so we can use them both in Tilemaps and as individual Sprites!)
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

    // 15 Gen 1 PMD SpriteCollab species (including 4 Legendary Bosses)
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

    this.scene.start('hideout');
  }

  private registerTrainerAnims(): void {
    // character.png is 17 cols x 8 rows of 16x32 frames (272x256)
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

    // Merchant NPCs (64x128 -> 4 cols x 4 rows of 16x32)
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
