import Phaser from 'phaser';
import { render } from 'preact';
import { BootScene } from './game/BootScene';
import { HideoutScene } from './game/HideoutScene';
import { RaidScene } from './game/RaidScene';
import { App } from './ui/App';
import './ui/styles.css';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 480,
  height: 270,
  backgroundColor: '#102418',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, HideoutScene, RaidScene],
});

const uiRoot = document.getElementById('ui-root');
if (uiRoot) {
  render(<App />, uiRoot);
}

void game;
