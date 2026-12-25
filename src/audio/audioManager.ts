// Unified Real-Asset BGM & SFX Audio Engine for Poké Escape
// 100% real CC0 MP3 audio files (Pixel-boy Ninja Adventure + Kenney CC0 packs)
// Mobile-friendly (iOS Safari / Android Chrome auto-unlock), smooth BGM crossfade,
// polyphonic SFX, fanfare BGM ducking, and independent BGM/SFX localStorage controls.

export type BgmTrackId = 'hideout' | 'raid' | 'battle_wild' | 'battle_boss';

export type FanfareId =
  | 'encounter_stinger'
  | 'victory_fanfare'
  | 'extract_success'
  | 'wipe_defeat'
  | 'capture_success'
  | 'level_up'
  | 'heal_chime';

export type SfxId =
  // Stingers & Fanfares
  | 'encounter_stinger'
  | 'victory_fanfare'
  | 'extract_success'
  | 'wipe_defeat'
  // Exploration
  | 'grass_rustle'
  | 'ledge_jump'
  | 'mount_switch'
  | 'crate_open'
  | 'item_pickup'
  | 'boss_key_unlock'
  | 'extract_tick'
  // Hideout & UI
  | 'build_place'
  | 'build_demolish'
  | 'craft_complete'
  | 'shop_coin'
  | 'heal_chime'
  | 'bag_open'
  | 'bag_move'
  | 'ui_confirm'
  | 'ui_cancel'
  // Battle
  | 'move_launch'
  | 'hit_normal'
  | 'hit_super'
  | 'hit_resist'
  | 'hit_crit'
  | 'shield_deploy'
  | 'shield_break'
  | 'ball_throw'
  | 'ball_wobble'
  | 'capture_success'
  | 'capture_fail'
  | 'level_up'
  | 'flee';

export interface AudioSettings {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

export interface PlayBgmOptions {
  fadeMs?: number;
  forceRestart?: boolean;
}

export interface PlaySfxOptions {
  volume?: number; // multiplier 0..1.5, default 1
  rate?: number; // playback rate 0.5..2, default 1
}

export interface PlayFanfareOptions {
  duckBgm?: boolean;
  volume?: number;
}

export const AUDIO_SETTINGS_STORAGE_KEY = 'poke_escape_audio_settings_v1';

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = {
  bgmEnabled: true,
  sfxEnabled: true,
  bgmVolume: 0.45,
  sfxVolume: 0.75,
};

export const BGM_ASSETS: Readonly<Record<BgmTrackId, string>> = {
  hideout: 'assets/audio/bgm/hideout.mp3',
  raid: 'assets/audio/bgm/raid.mp3',
  battle_wild: 'assets/audio/bgm/battle_wild.mp3',
  battle_boss: 'assets/audio/bgm/battle_boss.mp3',
};

export const SFX_ASSETS: Readonly<Record<SfxId, string>> = {
  // Stingers & Fanfares
  encounter_stinger: 'assets/audio/sfx/encounter_stinger.mp3',
  victory_fanfare: 'assets/audio/sfx/victory_fanfare.mp3',
  extract_success: 'assets/audio/sfx/extract_success.mp3',
  wipe_defeat: 'assets/audio/sfx/wipe_defeat.mp3',
  // Exploration
  grass_rustle: 'assets/audio/sfx/grass_rustle.mp3',
  ledge_jump: 'assets/audio/sfx/ledge_jump.mp3',
  mount_switch: 'assets/audio/sfx/mount_switch.mp3',
  crate_open: 'assets/audio/sfx/crate_open.mp3',
  item_pickup: 'assets/audio/sfx/item_pickup.mp3',
  boss_key_unlock: 'assets/audio/sfx/boss_key_unlock.mp3',
  extract_tick: 'assets/audio/sfx/extract_tick.mp3',
  // Hideout & UI
  build_place: 'assets/audio/sfx/build_place.mp3',
  build_demolish: 'assets/audio/sfx/build_demolish.mp3',
  craft_complete: 'assets/audio/sfx/craft_complete.mp3',
  shop_coin: 'assets/audio/sfx/shop_coin.mp3',
  heal_chime: 'assets/audio/sfx/heal_chime.mp3',
  bag_open: 'assets/audio/sfx/bag_open.mp3',
  bag_move: 'assets/audio/sfx/bag_move.mp3',
  ui_confirm: 'assets/audio/sfx/ui_confirm.mp3',
  ui_cancel: 'assets/audio/sfx/ui_cancel.mp3',
  // Battle
  move_launch: 'assets/audio/sfx/move_launch.mp3',
  hit_normal: 'assets/audio/sfx/hit_normal.mp3',
  hit_super: 'assets/audio/sfx/hit_super.mp3',
  hit_resist: 'assets/audio/sfx/hit_resist.mp3',
  hit_crit: 'assets/audio/sfx/hit_crit.mp3',
  shield_deploy: 'assets/audio/sfx/shield_deploy.mp3',
  shield_break: 'assets/audio/sfx/shield_break.mp3',
  ball_throw: 'assets/audio/sfx/ball_throw.mp3',
  ball_wobble: 'assets/audio/sfx/ball_wobble.mp3',
  capture_success: 'assets/audio/sfx/capture_success.mp3',
  capture_fail: 'assets/audio/sfx/capture_fail.mp3',
  level_up: 'assets/audio/sfx/level_up.mp3',
  flee: 'assets/audio/sfx/flee.mp3',
};

const FANFARE_DUCK_MS: Record<FanfareId, number> = {
  encounter_stinger: 450,
  victory_fanfare: 1200,
  extract_success: 1800,
  wipe_defeat: 2100,
  capture_success: 900,
  level_up: 800,
  heal_chime: 750,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function resolveAudioUrl(relativePath: string): string {
  const base =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanRel}`;
}

export type AudioSettingsListener = (settings: AudioSettings) => void;

class AudioManager {
  private settings: AudioSettings;
  private listeners = new Set<AudioSettingsListener>();

  // BGM state
  private currentBgmTrack: BgmTrackId | null = null;
  private currentBgmEl: HTMLAudioElement | null = null;
  private previousNonBattleBgm: BgmTrackId | null = null;
  private pendingBgmTrack: BgmTrackId | null = null;
  private activeFadeIntervals = new Set<ReturnType<typeof setInterval>>();
  private bgmDuckFactor = 1;
  private duckRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  // SFX state (Web Audio decoded buffer cache + HTMLAudio fallback)
  private audioCtx: AudioContext | null = null;
  private bufferCache = new Map<SfxId, AudioBuffer>();
  private loadingBuffers = new Map<SfxId, Promise<AudioBuffer | null>>();

  // Mobile gesture unlock state
  private unlocked = false;
  private unlockListenersBound = false;

  constructor() {
    this.settings = this.loadSettings();
    this.bindAutoUnlockListeners();
  }

  private loadSettings(): AudioSettings {
    if (typeof window === 'undefined') {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        bgmEnabled:
          typeof parsed.bgmEnabled === 'boolean'
            ? parsed.bgmEnabled
            : DEFAULT_AUDIO_SETTINGS.bgmEnabled,
        sfxEnabled:
          typeof parsed.sfxEnabled === 'boolean'
            ? parsed.sfxEnabled
            : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
        bgmVolume:
          typeof parsed.bgmVolume === 'number'
            ? clamp01(parsed.bgmVolume)
            : DEFAULT_AUDIO_SETTINGS.bgmVolume,
        sfxVolume:
          typeof parsed.sfxVolume === 'number'
            ? clamp01(parsed.sfxVolume)
            : DEFAULT_AUDIO_SETTINGS.sfxVolume,
      };
    } catch {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
  }

  private saveSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore quota / privacy mode storage errors
    }
  }

  private notifyListeners(): void {
    const snapshot = this.getAudioSettings();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  private bindAutoUnlockListeners(): void {
    if (typeof window === 'undefined' || this.unlockListenersBound) return;
    this.unlockListenersBound = true;
    const onGesture = () => {
      this.unlockAudio();
      if (this.unlocked) {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('touchstart', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
      }
    };
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('touchstart', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.audioCtx) {
      try {
        this.audioCtx = new Ctor();
      } catch {
        return null;
      }
    }
    return this.audioCtx;
  }

  private getEffectiveBgmVolume(): number {
    if (!this.settings.bgmEnabled) return 0;
    return clamp01(this.settings.bgmVolume * this.bgmDuckFactor);
  }

  private clearFadeInterval(id: ReturnType<typeof setInterval>): void {
    clearInterval(id);
    this.activeFadeIntervals.delete(id);
  }

  private fadeElementVolume(
    el: HTMLAudioElement,
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void,
  ): void {
    const target = clamp01(to);
    if (durationMs <= 16) {
      try {
        el.volume = target;
      } catch {
        // ignore in mock environments
      }
      onDone?.();
      return;
    }

    const steps = Math.max(2, Math.round(durationMs / 25));
    const stepMs = durationMs / steps;
    let step = 0;
    const start = clamp01(from);

    try {
      el.volume = start;
    } catch {
      // ignore
    }

    const intervalId = setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      const nextVol = clamp01(start + (target - start) * t);
      try {
        el.volume = nextVol;
      } catch {
        // ignore
      }
      if (t >= 1) {
        this.clearFadeInterval(intervalId);
        onDone?.();
      }
    }, stepMs);

    this.activeFadeIntervals.add(intervalId);
  }

  public unlockAudio(): void {
    this.unlocked = true;
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (this.pendingBgmTrack && this.settings.bgmEnabled) {
      const track = this.pendingBgmTrack;
      this.pendingBgmTrack = null;
      this.playBgm(track, { fadeMs: 350, forceRestart: true });
    } else if (
      this.currentBgmEl &&
      this.currentBgmTrack &&
      this.settings.bgmEnabled &&
      this.currentBgmEl.paused
    ) {
      this.currentBgmEl.volume = this.getEffectiveBgmVolume();
      this.currentBgmEl.play().catch(() => {});
    }
  }

  public getAudioSettings(): AudioSettings {
    return { ...this.settings };
  }

  public subscribeAudioSettings(listener: AudioSettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setBgmEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.settings.bgmEnabled === next) return;
    this.settings.bgmEnabled = next;
    this.saveSettings();

    if (!next) {
      if (this.currentBgmEl) {
        try {
          this.currentBgmEl.pause();
        } catch {
          // ignore
        }
      }
    } else if (this.currentBgmTrack) {
      if (this.currentBgmEl) {
        try {
          this.currentBgmEl.volume = this.getEffectiveBgmVolume();
          const p = this.currentBgmEl.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              this.pendingBgmTrack = this.currentBgmTrack;
            });
          }
        } catch {
          this.pendingBgmTrack = this.currentBgmTrack;
        }
      } else {
        this.playBgm(this.currentBgmTrack, { fadeMs: 350, forceRestart: true });
      }
    }

    this.notifyListeners();
  }

  public setSfxEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.settings.sfxEnabled === next) return;
    this.settings.sfxEnabled = next;
    this.saveSettings();
    this.notifyListeners();
  }

  public toggleBgm(): boolean {
    this.unlockAudio();
    this.setBgmEnabled(!this.settings.bgmEnabled);
    return this.settings.bgmEnabled;
  }

  public toggleSfx(): boolean {
    this.unlockAudio();
    this.setSfxEnabled(!this.settings.sfxEnabled);
    return this.settings.sfxEnabled;
  }

  public setBgmVolume(vol: number): void {
    const clamped = clamp01(vol);
    if (this.settings.bgmVolume === clamped) return;
    this.settings.bgmVolume = clamped;
    this.saveSettings();
    if (this.currentBgmEl && this.settings.bgmEnabled) {
      try {
        this.currentBgmEl.volume = this.getEffectiveBgmVolume();
      } catch {
        // ignore
      }
    }
    this.notifyListeners();
  }

  public setSfxVolume(vol: number): void {
    const clamped = clamp01(vol);
    if (this.settings.sfxVolume === clamped) return;
    this.settings.sfxVolume = clamped;
    this.saveSettings();
    this.notifyListeners();
  }

  public getCurrentBgmTrack(): BgmTrackId | null {
    return this.currentBgmTrack;
  }

  public playBgm(trackId: BgmTrackId, options: PlayBgmOptions = {}): void {
    const fadeMs = options.fadeMs ?? 500;
    const forceRestart = options.forceRestart ?? false;

    if (
      !forceRestart &&
      this.currentBgmTrack === trackId &&
      this.currentBgmEl &&
      (!this.currentBgmEl.paused || !this.settings.bgmEnabled)
    ) {
      return;
    }

    const prevEl = this.currentBgmEl;
    this.currentBgmTrack = trackId;
    this.pendingBgmTrack = null;

    if (prevEl) {
      const startVol = typeof prevEl.volume === 'number' ? prevEl.volume : this.getEffectiveBgmVolume();
      this.fadeElementVolume(prevEl, startVol, 0, fadeMs, () => {
        try {
          prevEl.pause();
          prevEl.src = '';
        } catch {
          // ignore
        }
      });
      this.currentBgmEl = null;
    }

    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return;
    }

    const url = resolveAudioUrl(BGM_ASSETS[trackId]);
    let nextEl: HTMLAudioElement;
    try {
      nextEl = new Audio(url);
      nextEl.loop = true;
      nextEl.preload = 'auto';
      nextEl.volume = 0;
    } catch {
      return;
    }

    this.currentBgmEl = nextEl;

    if (!this.settings.bgmEnabled) {
      return;
    }

    try {
      const playPromise = nextEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.currentBgmEl === nextEl) {
              this.fadeElementVolume(nextEl, 0, this.getEffectiveBgmVolume(), fadeMs);
            }
          })
          .catch(() => {
            // Mobile / browser autoplay restriction — queue for first user gesture
            if (this.currentBgmTrack === trackId) {
              this.pendingBgmTrack = trackId;
            }
          });
      } else {
        this.fadeElementVolume(nextEl, 0, this.getEffectiveBgmVolume(), fadeMs);
      }
    } catch {
      this.pendingBgmTrack = trackId;
    }
  }

  public stopBgm(fadeMs = 400): void {
    this.pendingBgmTrack = null;
    this.currentBgmTrack = null;
    const prevEl = this.currentBgmEl;
    this.currentBgmEl = null;
    if (!prevEl) return;

    const startVol = typeof prevEl.volume === 'number' ? prevEl.volume : this.getEffectiveBgmVolume();
    this.fadeElementVolume(prevEl, startVol, 0, fadeMs, () => {
      try {
        prevEl.pause();
        prevEl.src = '';
      } catch {
        // ignore
      }
    });
  }

  public pushBattleBgm(isBoss: boolean, fadeMs = 450): void {
    if (
      this.currentBgmTrack &&
      this.currentBgmTrack !== 'battle_wild' &&
      this.currentBgmTrack !== 'battle_boss'
    ) {
      this.previousNonBattleBgm = this.currentBgmTrack;
    }
    this.playBgm(isBoss ? 'battle_boss' : 'battle_wild', { fadeMs });
  }

  public restorePreviousBgm(fadeMs = 500): void {
    const prev = this.previousNonBattleBgm;
    this.previousNonBattleBgm = null;
    if (prev) {
      this.playBgm(prev, { fadeMs });
    } else {
      this.stopBgm(fadeMs);
    }
  }

  private async loadSfxBuffer(sfxId: SfxId): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(sfxId);
    if (cached) return cached;

    const existing = this.loadingBuffers.get(sfxId);
    if (existing) return existing;

    const ctx = this.getAudioContext();
    if (!ctx || typeof fetch === 'undefined') return null;

    const task = (async () => {
      try {
        const res = await fetch(resolveAudioUrl(SFX_ASSETS[sfxId]));
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.bufferCache.set(sfxId, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingBuffers.delete(sfxId);
      }
    })();

    this.loadingBuffers.set(sfxId, task);
    return task;
  }

  private playSfxViaHtmlAudio(sfxId: SfxId, volume: number, rate: number): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(resolveAudioUrl(SFX_ASSETS[sfxId]));
      el.volume = clamp01(volume);
      if (Number.isFinite(rate) && rate > 0) {
        el.playbackRate = Math.max(0.5, Math.min(2, rate));
      }
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // ignore in headless environments
    }
  }

  public playSfx(sfxId: SfxId, options: PlaySfxOptions = {}): void {
    if (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0) return;
    if (typeof window === 'undefined') return;

    const volMultiplier = options.volume ?? 1;
    const finalVolume = clamp01(this.settings.sfxVolume * volMultiplier);
    if (finalVolume <= 0) return;
    const rate = options.rate ?? 1;

    const ctx = this.getAudioContext();
    if (ctx && typeof fetch !== 'undefined') {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const cached = this.bufferCache.get(sfxId);
      if (cached) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = cached;
          src.playbackRate.value = Math.max(0.5, Math.min(2, rate));
          const gain = ctx.createGain();
          gain.gain.value = finalVolume;
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(0);
          return;
        } catch {
          // fallback below
        }
      } else {
        // Kick off buffer decode for future ultra-low-latency replays, play immediately via HTMLAudio
        void this.loadSfxBuffer(sfxId);
      }
    }

    this.playSfxViaHtmlAudio(sfxId, finalVolume, rate);
  }

  public playFanfare(id: FanfareId, options: PlayFanfareOptions = {}): void {
    const duckBgm = options.duckBgm ?? true;
    const vol = options.volume ?? 1;

    if (duckBgm && this.currentBgmEl && this.settings.bgmEnabled) {
      if (this.duckRestoreTimer) {
        clearTimeout(this.duckRestoreTimer);
        this.duckRestoreTimer = null;
      }
      const el = this.currentBgmEl;
      const fromVol = typeof el.volume === 'number' ? el.volume : this.getEffectiveBgmVolume();
      this.bgmDuckFactor = 0.22;
      this.fadeElementVolume(el, fromVol, this.getEffectiveBgmVolume(), 140);

      const duckMs = FANFARE_DUCK_MS[id] ?? 1200;
      this.duckRestoreTimer = setTimeout(() => {
        this.duckRestoreTimer = null;
        this.bgmDuckFactor = 1;
        if (this.currentBgmEl && this.settings.bgmEnabled) {
          const curr =
            typeof this.currentBgmEl.volume === 'number' ? this.currentBgmEl.volume : 0;
          this.fadeElementVolume(this.currentBgmEl, curr, this.getEffectiveBgmVolume(), 380);
        }
      }, duckMs);
    }

    this.playSfx(id, { volume: vol });
  }

  /** Reset internal state cleanly for unit tests */
  public _resetForTests(): void {
    for (const id of this.activeFadeIntervals) {
      clearInterval(id);
    }
    this.activeFadeIntervals.clear();
    if (this.duckRestoreTimer) {
      clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    this.stopBgm(0);
    this.previousNonBattleBgm = null;
    this.pendingBgmTrack = null;
    this.bgmDuckFactor = 1;
    this.listeners.clear();
    this.settings = this.loadSettings();
  }
}

export const audioManager = new AudioManager();

// Named ergonomic helpers for convenient imports across scenes & UI
export const playBgm = (trackId: BgmTrackId, options?: PlayBgmOptions) =>
  audioManager.playBgm(trackId, options);
export const stopBgm = (fadeMs?: number) => audioManager.stopBgm(fadeMs);
export const pushBattleBgm = (isBoss: boolean, fadeMs?: number) =>
  audioManager.pushBattleBgm(isBoss, fadeMs);
export const restorePreviousBgm = (fadeMs?: number) => audioManager.restorePreviousBgm(fadeMs);
export const getCurrentBgmTrack = () => audioManager.getCurrentBgmTrack();

export const playSfx = (sfxId: SfxId, options?: PlaySfxOptions) =>
  audioManager.playSfx(sfxId, options);
export const playFanfare = (id: FanfareId, options?: PlayFanfareOptions) =>
  audioManager.playFanfare(id, options);
export const unlockAudio = () => audioManager.unlockAudio();

export const getAudioSettings = () => audioManager.getAudioSettings();
export const setBgmEnabled = (enabled: boolean) => audioManager.setBgmEnabled(enabled);
export const setSfxEnabled = (enabled: boolean) => audioManager.setSfxEnabled(enabled);
export const toggleBgm = () => audioManager.toggleBgm();
export const toggleSfx = () => audioManager.toggleSfx();
export const setBgmVolume = (vol: number) => audioManager.setBgmVolume(vol);
export const setSfxVolume = (vol: number) => audioManager.setSfxVolume(vol);
export const subscribeAudioSettings = (listener: AudioSettingsListener) =>
  audioManager.subscribeAudioSettings(listener);
