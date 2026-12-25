import Phaser from 'phaser';
import { ATMOSPHERE_META, type AtmosphereMode } from './atmosphereConfig';

export {
  ATMOSPHERE_META,
  computeResponsiveCameraZoom,
  loadSavedAtmosphere,
  nextAtmosphereMode,
  saveAtmosphere,
  type AtmosphereMode,
} from './atmosphereConfig';

export interface GlowLightSpec {
  x: number;
  y: number;
  radius: number;
  color: number;
  baseAlpha?: number;
  pulseSpeed?: number;
}

interface GlowEntry {
  sprite: Phaser.GameObjects.Image;
  baseScale: number;
  baseAlpha: number;
  pulseSpeed: number;
  phase: number;
}

interface FireflyParticle {
  sprite: Phaser.GameObjects.Image;
  ox: number;
  oy: number;
  phase: number;
  speedX: number;
  speedY: number;
}

const GLOW_TEX_KEY = '__soft_radial_glow_128';

function ensureGlowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW_TEX_KEY)) return;
  const size = 128;
  const canvasTex = scene.textures.createCanvas(GLOW_TEX_KEY, size, size);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  grad.addColorStop(0.28, 'rgba(255, 224, 145, 0.72)');
  grad.addColorStop(0.62, 'rgba(255, 185, 85, 0.24)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  canvasTex.refresh();
}

export class AtmosphereController {
  private scene: Phaser.Scene;
  private mode: AtmosphereMode;
  private tintRect: Phaser.GameObjects.Rectangle;
  private glows: GlowEntry[] = [];
  private fireflies: FireflyParticle[] = [];
  private worldW: number;
  private worldH: number;

  constructor(scene: Phaser.Scene, worldW: number, worldH: number, initialMode: AtmosphereMode) {
    this.scene = scene;
    this.worldW = worldW;
    this.worldH = worldH;
    this.mode = initialMode;
    ensureGlowTexture(scene);

    this.tintRect = scene.add
      .rectangle(worldW / 2, worldH / 2, worldW + 256, worldH + 256, 0x0b1a36, 0)
      .setDepth(9150);

    this.spawnFireflies(22);
    this.applyMode(initialMode);
  }

  public setLights(specs: readonly GlowLightSpec[]): void {
    for (const g of this.glows) g.sprite.destroy();
    this.glows = [];
    const cfg = ATMOSPHERE_META[this.mode];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i]!;
      const baseScale = (s.radius * 2) / 128;
      const baseAlpha = s.baseAlpha ?? 0.68;
      const spr = this.scene.add
        .image(s.x, s.y, GLOW_TEX_KEY)
        .setTint(s.color)
        .setScale(baseScale)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(baseAlpha * cfg.glowMultiplier)
        .setDepth(9220);
      this.glows.push({
        sprite: spr,
        baseScale,
        baseAlpha,
        pulseSpeed: s.pulseSpeed ?? 0.0028,
        phase: i * 1.17,
      });
    }
  }

  public applyMode(mode: AtmosphereMode): void {
    this.mode = mode;
    const cfg = ATMOSPHERE_META[mode];
    this.tintRect.setFillStyle(cfg.tintColor, cfg.tintAlpha);
    this.tintRect.setVisible(cfg.tintAlpha > 0);
    for (const f of this.fireflies) {
      f.sprite.setVisible(cfg.fireflies);
    }
  }

  private spawnFireflies(count: number): void {
    for (let i = 0; i < count; i++) {
      const ox = Math.random() * this.worldW;
      const oy = Math.random() * this.worldH;
      const spr = this.scene.add
        .image(ox, oy, GLOW_TEX_KEY)
        .setTint(0xfde68a)
        .setScale(0.11 + Math.random() * 0.08)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(9260);
      this.fireflies.push({
        sprite: spr,
        ox,
        oy,
        phase: Math.random() * Math.PI * 2,
        speedX: (Math.random() - 0.5) * 8,
        speedY: (Math.random() - 0.5) * 6,
      });
    }
  }

  public update(time: number, delta: number): void {
    const cfg = ATMOSPHERE_META[this.mode];
    for (const g of this.glows) {
      const pulse = 1 + Math.sin(time * g.pulseSpeed + g.phase) * 0.07;
      g.sprite.setScale(g.baseScale * pulse);
      g.sprite.setAlpha(
        Math.min(1, g.baseAlpha * cfg.glowMultiplier * (0.92 + Math.sin(time * g.pulseSpeed + g.phase) * 0.08)),
      );
    }

    if (cfg.fireflies) {
      const dt = delta / 1000;
      const cam = this.scene.cameras.main;
      const view = cam.worldView;
      const pad = 40;
      for (const f of this.fireflies) {
        f.ox += f.speedX * dt;
        f.oy += f.speedY * dt;
        if (f.ox < view.x - pad) f.ox = view.right + pad * 0.5;
        if (f.ox > view.right + pad) f.ox = view.x - pad * 0.5;
        if (f.oy < view.y - pad) f.oy = view.bottom + pad * 0.5;
        if (f.oy > view.bottom + pad) f.oy = view.y - pad * 0.5;

        const driftX = Math.sin(time * 0.0016 + f.phase) * 6;
        const driftY = Math.cos(time * 0.002 + f.phase) * 5;
        f.sprite.setPosition(f.ox + driftX, f.oy + driftY);
        const twinkle = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.0042 + f.phase * 2));
        f.sprite.setAlpha(twinkle * (this.mode === 'night' ? 0.95 : 0.6));
      }
    }
  }

  public destroy(): void {
    this.tintRect.destroy();
    for (const g of this.glows) g.sprite.destroy();
    for (const f of this.fireflies) f.sprite.destroy();
    this.glows = [];
    this.fireflies = [];
  }
}
