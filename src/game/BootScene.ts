import Phaser from 'phaser';
import { CUIYE_LEAF_BAY } from '../core/types';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#102418');
    this.add
      .text(width / 2, height / 2 - 18, '宝可梦搜打撤：翠叶林湾', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4f1de',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 12, `${CUIYE_LEAF_BAY.widthTiles}×${CUIYE_LEAF_BAY.heightTiles} · Gen 1`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#b7e4c7',
      })
      .setOrigin(0.5);
  }
}
