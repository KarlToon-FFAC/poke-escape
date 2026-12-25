import Phaser from 'phaser';
import { render } from 'preact';
import { BootScene } from './game/BootScene';
import { HideoutScene } from './game/HideoutScene';
import { RaidScene } from './game/RaidScene';
import { App } from './ui/App';
import './ui/styles.css';

const appEl = document.getElementById('app');
const initW = Math.max(320, appEl?.clientWidth || Math.min(window.innerWidth, 460));
const initH = Math.max(480, appEl?.clientHeight || window.innerHeight);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: initW,
  height: initH,
  backgroundColor: '#84d49c',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  scene: [BootScene, HideoutScene, RaidScene],
});

const uiRoot = document.getElementById('ui-root');
if (uiRoot) {
  render(<App />, uiRoot);
}

void game;
