import Phaser from 'phaser';
import { PMD_PRELOAD_SPECIES, getGenerationDir, pmdSheetKey, registerPmdAnimations } from './assets/pmdRegistry';
import { gameStore, type ActiveSceneId } from './state/gameStore';

const BASE = import.meta.env.BASE_URL ?? './';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#73cda4');
    gameStore.setBootProgress(0.05, '正在加载 GBA 火红/叶绿 像素图集...');

    this.load.on('progress', (v: number) => {
      gameStore.setBootProgress(v, `正在加载本地像素素材... ${Math.round(v * 100)}%`);
    });

    this.load.on('complete', () => {
      gameStore.setBootProgress(1, '准备进入营地 Aurora...');
    });

    // Authentic GBA FireRed/LeafGreen (pret/pokefirered) local tilesets & 64x64 buildings
    this.load.spritesheet('overworld', `${BASE}assets/frlg/overworld.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('poke_extras', `${BASE}assets/frlg/poke_extras.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('hideout_buildings', `${BASE}assets/frlg/hideout_buildings.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });

    // Trainer & 4 Merchant NPCs (16x32 per frame, local)
    this.load.spritesheet('trainer', `${BASE}assets/sprites/trainer.png`, { frameWidth: 16, frameHeight: 32 });
    for (const m of ['merchant_akai', 'merchant_mei', 'merchant_tieshan', 'merchant_lin']) {
      this.load.spritesheet(m, `${BASE}assets/sprites/${m}.png`, { frameWidth: 16, frameHeight: 32 });
    }

    // Preload Gen 1 PMD SpriteCollab species (0001-0151) active in live Kanto maps; Gen 2-5 stay ready in public/assets/pmd/gen2..gen5/
    for (const sp of PMD_PRELOAD_SPECIES) {
      const genDir = getGenerationDir(sp.dexId);
      this.load.text(`pmd_xml_${sp.dexId}`, `${BASE}assets/pmd/${genDir}/${sp.paddedId}/AnimData.xml`);
      this.load.spritesheet(pmdSheetKey(sp.dexId), `${BASE}assets/pmd/${genDir}/${sp.paddedId}/Walk-Anim.png`, {
        frameWidth: sp.walkFrameWidth,
        frameHeight: sp.walkFrameHeight,
      });
    }
  }

  create(): void {
    this.registerTrainerAnims();
    registerPmdAnimations(this);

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
