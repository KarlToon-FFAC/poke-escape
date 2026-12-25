export type AtmosphereMode = 'day' | 'sunset' | 'night';

const ATMOSPHERE_STORAGE_KEY = 'poke_escape_atmosphere_v1';

export const ATMOSPHERE_META: Record<
  AtmosphereMode,
  { icon: string; label: string; tintColor: number; tintAlpha: number; glowMultiplier: number; fireflies: boolean }
> = {
  day: {
    icon: '☀️',
    label: '明朗白天',
    tintColor: 0x000000,
    tintAlpha: 0,
    glowMultiplier: 0.28,
    fireflies: false,
  },
  sunset: {
    icon: '🌅',
    label: '金秋日落',
    tintColor: 0xd96b27,
    tintAlpha: 0.22,
    glowMultiplier: 0.85,
    fireflies: true,
  },
  night: {
    icon: '🌙',
    label: '暖灯静夜',
    tintColor: 0x0b1a36,
    tintAlpha: 0.44,
    glowMultiplier: 1.0,
    fireflies: true,
  },
};

export function loadSavedAtmosphere(): AtmosphereMode {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
      if (raw === 'day' || raw === 'sunset' || raw === 'night') return raw;
    }
  } catch {
    // ignore
  }
  return 'night';
}

export function saveAtmosphere(mode: AtmosphereMode): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ATMOSPHERE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore
  }
}

export function nextAtmosphereMode(cur: AtmosphereMode): AtmosphereMode {
  if (cur === 'night') return 'sunset';
  if (cur === 'sunset') return 'day';
  return 'night';
}

export function computeResponsiveCameraZoom(viewportW: number, viewportH: number): number {
  if (viewportW <= 0 || viewportH <= 0) return 1;
  const aspect = viewportW / viewportH;
  if (aspect < 0.65) return 0.68;
  if (aspect < 0.85) return 0.78;
  if (aspect < 1.1) return 0.88;
  return 1.0;
}
