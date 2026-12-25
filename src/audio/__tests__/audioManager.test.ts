// Minimal ambient declarations so tsc --noEmit passes without @types/node
interface NodeFsLike {
  existsSync(path: string): boolean;
  statSync(path: string): { size: number };
}
interface NodePathLike {
  resolve(...paths: string[]): string;
}
const nodeFsModule = 'node:fs';
const nodePathModule = 'node:path';
const getProcessCwd = (): string =>
  (globalThis as unknown as { process?: { cwd?: () => string } }).process?.cwd?.() ?? '.';

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  BGM_ASSETS,
  SFX_ASSETS,
  audioManager,
  getAudioSettings,
  getCurrentBgmTrack,
  playBgm,
  playFanfare,
  playSfx,
  pushBattleBgm,
  resolveAudioUrl,
  restorePreviousBgm,
  setBgmEnabled,
  setBgmVolume,
  setSfxEnabled,
  setSfxVolume,
  stopBgm,
  subscribeAudioSettings,
  toggleBgm,
  toggleSfx,
  unlockAudio,
  type BgmTrackId,
  type SfxId,
} from '../audioManager';

describe('audioManager real-asset catalog & settings', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    audioManager._resetForTests();
  });

  it('every BgmTrackId resolves to an existing non-empty MP3 file on disk', async () => {
    const fs = (await import(/* @vite-ignore */ nodeFsModule)) as NodeFsLike;
    const path = (await import(/* @vite-ignore */ nodePathModule)) as NodePathLike;
    const publicRoot = path.resolve(getProcessCwd(), 'public');
    const ids = Object.keys(BGM_ASSETS) as BgmTrackId[];
    expect(ids).toEqual(['hideout', 'raid', 'battle_wild', 'battle_boss']);

    for (const id of ids) {
      const rel = BGM_ASSETS[id];
      expect(rel.endsWith('.mp3')).toBe(true);
      const abs = path.resolve(publicRoot, rel);
      expect(fs.existsSync(abs), `Missing BGM file: ${abs}`).toBe(true);
      expect(fs.statSync(abs).size, `Empty BGM file: ${abs}`).toBeGreaterThan(10_000);
      expect(resolveAudioUrl(rel)).toContain(rel);
    }
  });

  it('every SfxId resolves to an existing non-empty MP3 file on disk', async () => {
    const fs = (await import(/* @vite-ignore */ nodeFsModule)) as NodeFsLike;
    const path = (await import(/* @vite-ignore */ nodePathModule)) as NodePathLike;
    const publicRoot = path.resolve(getProcessCwd(), 'public');
    const ids = Object.keys(SFX_ASSETS) as SfxId[];
    expect(ids.length).toBe(33);

    for (const id of ids) {
      const rel = SFX_ASSETS[id];
      expect(rel.endsWith('.mp3')).toBe(true);
      const abs = path.resolve(publicRoot, rel);
      expect(fs.existsSync(abs), `Missing SFX file: ${abs}`).toBe(true);
      expect(fs.statSync(abs).size, `Empty SFX file: ${abs}`).toBeGreaterThan(300);
      expect(resolveAudioUrl(rel)).toContain(rel);
    }
  });

  it('clamps volumes, persists independent BGM/SFX toggles to localStorage, and notifies subscribers', () => {
    const updates: ReturnType<typeof getAudioSettings>[] = [];
    const unsubscribe = subscribeAudioSettings((s) => updates.push(s));

    setBgmVolume(1.8);
    expect(getAudioSettings().bgmVolume).toBe(1);

    setBgmVolume(-0.5);
    expect(getAudioSettings().bgmVolume).toBe(0);

    setSfxVolume(0.62);
    expect(getAudioSettings().sfxVolume).toBeCloseTo(0.62, 5);

    setBgmEnabled(false);
    expect(getAudioSettings().bgmEnabled).toBe(false);
    expect(getAudioSettings().sfxEnabled).toBe(true);

    setSfxEnabled(false);
    expect(getAudioSettings().sfxEnabled).toBe(false);

    expect(toggleBgm()).toBe(true);
    expect(toggleSfx()).toBe(true);

    const saved = JSON.parse(
      window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY) ?? '{}',
    ) as ReturnType<typeof getAudioSettings>;
    expect(saved.bgmEnabled).toBe(true);
    expect(saved.sfxEnabled).toBe(true);
    expect(saved.bgmVolume).toBe(0);
    expect(saved.sfxVolume).toBeCloseTo(0.62, 5);
    expect(updates.length).toBeGreaterThanOrEqual(6);

    unsubscribe();
  });

  it('runs playBgm, pushBattleBgm/restorePreviousBgm, playSfx, playFanfare, and unlockAudio cleanly in headless Node', () => {
    expect(() => unlockAudio()).not.toThrow();
    expect(() => playBgm('raid', { fadeMs: 0 })).not.toThrow();
    expect(getCurrentBgmTrack()).toBe('raid');

    expect(() => pushBattleBgm(false, 0)).not.toThrow();
    expect(getCurrentBgmTrack()).toBe('battle_wild');

    expect(() => pushBattleBgm(true, 0)).not.toThrow();
    expect(getCurrentBgmTrack()).toBe('battle_boss');

    expect(() => restorePreviousBgm(0)).not.toThrow();
    expect(getCurrentBgmTrack()).toBe('raid');

    expect(() => playSfx('ui_confirm')).not.toThrow();
    expect(() => playSfx('hit_super', { volume: 1.1, rate: 1.05 })).not.toThrow();
    expect(() => playFanfare('victory_fanfare', { duckBgm: true })).not.toThrow();
    expect(() => stopBgm(0)).not.toThrow();
    expect(getCurrentBgmTrack()).toBeNull();
  });
});
