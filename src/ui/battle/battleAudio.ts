import { gameStore } from '../../game/state/gameStore';
import type { ElementalVfxConfig } from './battleAssets';

const MUTE_STORAGE_KEY = 'poke_escape_battle_sfx_muted';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isBattleAudioMuted(): boolean {
  const globalVol = gameStore.state.save.payload.settings?.volume ?? 0.7;
  if (globalVol <= 0) return true;
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBattleAudioMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function getGainLevel(): number {
  if (isBattleAudioMuted()) return 0;
  const globalVol = gameStore.state.save.payload.settings?.volume ?? 0.7;
  return Math.max(0, Math.min(1, globalVol)) * 0.14;
}

function playTone(opts: {
  freq: number;
  endFreq?: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  gainScale?: number;
}): void {
  const baseGain = getGainLevel();
  if (baseGain <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'square';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + opts.duration);
  }
  const peak = baseGain * (opts.gainScale ?? 1);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

function playNoiseBurst(duration: number, delay = 0, gainScale = 0.7): void {
  const baseGain = getGainLevel();
  if (baseGain <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  gain.gain.setValueAtTime(baseGain * gainScale, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export function playUiSelect(): void {
  playTone({ freq: 660, endFreq: 880, duration: 0.06, type: 'square', gainScale: 0.55 });
}

export function playMoveLaunch(profile: ElementalVfxConfig['soundProfile']): void {
  switch (profile) {
    case 'fire':
      playNoiseBurst(0.16, 0, 0.75);
      playTone({ freq: 260, endFreq: 520, duration: 0.14, type: 'sawtooth', gainScale: 0.65 });
      break;
    case 'water':
      playTone({ freq: 340, endFreq: 680, duration: 0.12, type: 'triangle', gainScale: 0.75 });
      playTone({ freq: 520, endFreq: 300, duration: 0.12, delay: 0.07, type: 'sine', gainScale: 0.6 });
      break;
    case 'electric':
      playTone({ freq: 980, endFreq: 420, duration: 0.07, type: 'sawtooth', gainScale: 0.7 });
      playTone({ freq: 1180, endFreq: 520, duration: 0.08, delay: 0.06, type: 'square', gainScale: 0.65 });
      break;
    case 'ice':
      playTone({ freq: 1040, endFreq: 1480, duration: 0.09, type: 'triangle', gainScale: 0.7 });
      playTone({ freq: 1320, endFreq: 880, duration: 0.11, delay: 0.06, type: 'sine', gainScale: 0.6 });
      break;
    case 'psychic':
    case 'ghost':
      playTone({ freq: 520, endFreq: 780, duration: 0.1, type: 'sine', gainScale: 0.7 });
      playTone({ freq: 780, endFreq: 440, duration: 0.12, delay: 0.08, type: 'triangle', gainScale: 0.65 });
      break;
    case 'rock':
      playNoiseBurst(0.14, 0, 0.85);
      playTone({ freq: 160, endFreq: 85, duration: 0.15, type: 'square', gainScale: 0.75 });
      break;
    case 'dragon':
      playTone({ freq: 220, endFreq: 440, duration: 0.14, type: 'sawtooth', gainScale: 0.75 });
      playTone({ freq: 440, endFreq: 660, duration: 0.12, delay: 0.08, type: 'square', gainScale: 0.65 });
      break;
    default:
      playTone({ freq: 420, endFreq: 260, duration: 0.1, type: 'square', gainScale: 0.6 });
      break;
  }
}

export function playHit(
  effectiveness: 'super' | 'neutral' | 'resist' | 'immune',
  isCrit = false,
): void {
  if (effectiveness === 'immune') {
    playTone({ freq: 220, endFreq: 160, duration: 0.12, type: 'triangle', gainScale: 0.5 });
    return;
  }
  if (effectiveness === 'super' || isCrit) {
    playNoiseBurst(0.12, 0, 0.85);
    playTone({ freq: 520, endFreq: 220, duration: 0.1, type: 'square', gainScale: 0.85 });
    playTone({ freq: 780, endFreq: 340, duration: 0.14, delay: 0.06, type: 'sawtooth', gainScale: 0.8 });
    return;
  }
  if (effectiveness === 'resist') {
    playTone({ freq: 240, endFreq: 150, duration: 0.12, type: 'triangle', gainScale: 0.6 });
    return;
  }
  playNoiseBurst(0.08, 0, 0.65);
  playTone({ freq: 340, endFreq: 160, duration: 0.1, type: 'square', gainScale: 0.7 });
}

export function playBallThrow(): void {
  playTone({ freq: 320, endFreq: 760, duration: 0.18, type: 'triangle', gainScale: 0.7 });
}

export function playBallWobble(): void {
  playTone({ freq: 300, endFreq: 420, duration: 0.06, type: 'square', gainScale: 0.55 });
  playTone({ freq: 420, endFreq: 280, duration: 0.06, delay: 0.055, type: 'square', gainScale: 0.45 });
}

export function playCaptureSuccess(): void {
  // Classic 4-note retro fanfare
  playTone({ freq: 523.25, duration: 0.1, delay: 0, type: 'square', gainScale: 0.75 });
  playTone({ freq: 659.25, duration: 0.1, delay: 0.1, type: 'square', gainScale: 0.75 });
  playTone({ freq: 783.99, duration: 0.1, delay: 0.2, type: 'square', gainScale: 0.8 });
  playTone({ freq: 1046.5, duration: 0.28, delay: 0.3, type: 'square', gainScale: 0.85 });
}

export function playCaptureFail(): void {
  playNoiseBurst(0.1, 0, 0.65);
  playTone({ freq: 420, endFreq: 210, duration: 0.18, type: 'sawtooth', gainScale: 0.65 });
}

export function playShieldDeploy(): void {
  playTone({ freq: 360, endFreq: 720, duration: 0.16, type: 'triangle', gainScale: 0.8 });
  playTone({ freq: 540, endFreq: 960, duration: 0.18, delay: 0.1, type: 'sine', gainScale: 0.7 });
}

export function playShieldBreak(): void {
  playNoiseBurst(0.18, 0, 0.9);
  playTone({ freq: 920, endFreq: 180, duration: 0.22, type: 'sawtooth', gainScale: 0.9 });
  playTone({ freq: 640, endFreq: 140, duration: 0.18, delay: 0.08, type: 'square', gainScale: 0.75 });
}

export function playHeal(): void {
  playTone({ freq: 520, duration: 0.08, delay: 0, type: 'triangle', gainScale: 0.65 });
  playTone({ freq: 660, duration: 0.08, delay: 0.08, type: 'triangle', gainScale: 0.65 });
  playTone({ freq: 880, duration: 0.16, delay: 0.16, type: 'sine', gainScale: 0.7 });
}

export function playFlee(): void {
  playTone({ freq: 560, endFreq: 240, duration: 0.09, delay: 0, type: 'square', gainScale: 0.6 });
  playTone({ freq: 440, endFreq: 180, duration: 0.1, delay: 0.08, type: 'square', gainScale: 0.55 });
}

export function playLevelUp(): void {
  playTone({ freq: 587.33, duration: 0.09, delay: 0, type: 'square', gainScale: 0.7 });
  playTone({ freq: 739.99, duration: 0.09, delay: 0.09, type: 'square', gainScale: 0.7 });
  playTone({ freq: 880, duration: 0.09, delay: 0.18, type: 'square', gainScale: 0.75 });
  playTone({ freq: 1174.66, duration: 0.26, delay: 0.27, type: 'square', gainScale: 0.85 });
}
