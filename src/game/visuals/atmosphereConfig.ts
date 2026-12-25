export type AtmosphereMode = 'night' | 'sunset' | 'day';

export interface AtmosphereVisualMeta {
  id: AtmosphereMode;
  label: string;
  icon: string;
  tintColor: number;
  tintAlpha: number;
  glowMultiplier: number;
  fireflies: boolean;
}

export const ATMOSPHERE_META: Record<AtmosphereMode, AtmosphereVisualMeta> = {
  day: {
    id: 'day',
    label: '晴朗白天',
    icon: '☀️',
    tintColor: 0xffffff,
    tintAlpha: 0,
    glowMultiplier: 0,
    fireflies: false,
  },
  sunset: {
    id: 'sunset',
    label: '黄昏日落',
    icon: '🌅',
    tintColor: 0x3b1f1a,
    tintAlpha: 0.14,
    glowMultiplier: 0.35,
    fireflies: false,
  },
  night: {
    id: 'night',
    label: '暖灯静夜',
    icon: '🌙',
    tintColor: 0x101d32,
    tintAlpha: 0.28,
    glowMultiplier: 0.45,
    fireflies: true,
  },
};

export function nextAtmosphereMode(current: AtmosphereMode): AtmosphereMode {
  if (current === 'night') return 'sunset';
  if (current === 'sunset') return 'day';
  return 'night';
}

export function loadSavedAtmosphere(): AtmosphereMode {
  // Default strictly to crisp bright GBA daylight (poke-ex.lozumi.com standard)
  return 'day';
}

export function saveAtmosphere(_mode: AtmosphereMode): void {
  // Daylight-first mode; no dark override persisted
}

/**
 * Compute strict integer camera zoom for razor-sharp pixel art under Phaser.Scale.RESIZE.
 * Inside the portrait shell (320..460px wide), zoom = 2 renders every 16x16 tile as an
 * exact 32x32 CSS px block (64x64 physical px on DPR 2) with zero fractional blur.
 */
export function computeResponsiveCameraZoom(viewportW: number, _viewportH: number): number {
  if (viewportW <= 520) return 2;
  return 2;
}
