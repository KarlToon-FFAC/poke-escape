import {
  getAudioSettings,
  playFanfare,
  playSfx,
  setSfxEnabled,
  type SfxId,
} from '../../audio/audioManager';
import type { ElementalVfxConfig } from './battleAssets';

const MOVE_PITCH_MAP: Record<ElementalVfxConfig['soundProfile'], number> = {
  fire: 0.95,
  water: 1.08,
  grass: 1.04,
  electric: 1.24,
  ice: 1.18,
  psychic: 1.12,
  ghost: 0.86,
  poison: 0.92,
  rock: 0.78,
  wind: 1.15,
  impact: 1.0,
  dragon: 0.88,
};

export function isBattleAudioMuted(): boolean {
  return !getAudioSettings().sfxEnabled;
}

export function setBattleAudioMuted(muted: boolean): void {
  setSfxEnabled(!muted);
}

export function playUiSelect(): void {
  playSfx('ui_confirm', { volume: 0.85 });
}

export function playUiCancel(): void {
  playSfx('ui_cancel', { volume: 0.85 });
}

export function playMoveLaunch(profile: ElementalVfxConfig['soundProfile']): void {
  const rate = MOVE_PITCH_MAP[profile] ?? 1.0;
  playSfx('move_launch', { volume: 0.9, rate });
}

export function playHit(
  effectiveness: 'super' | 'neutral' | 'resist' | 'immune',
  isCrit = false,
): void {
  if (isCrit) {
    playSfx('hit_crit', { volume: 1.0 });
    return;
  }
  const map: Record<typeof effectiveness, SfxId> = {
    super: 'hit_super',
    neutral: 'hit_normal',
    resist: 'hit_resist',
    immune: 'hit_resist',
  };
  playSfx(map[effectiveness], {
    volume: effectiveness === 'immune' ? 0.65 : 1.0,
    rate: effectiveness === 'immune' ? 0.8 : 1.0,
  });
}

export function playBallThrow(): void {
  playSfx('ball_throw', { volume: 0.95 });
}

export function playBallWobble(): void {
  playSfx('ball_wobble', { volume: 0.9 });
}

export function playCaptureSuccess(): void {
  playFanfare('capture_success', { duckBgm: true, volume: 1.0 });
}

export function playCaptureFail(): void {
  playSfx('capture_fail', { volume: 0.95 });
}

export function playShieldDeploy(): void {
  playSfx('shield_deploy', { volume: 1.0 });
}

export function playShieldBreak(): void {
  playSfx('shield_break', { volume: 1.05 });
}

export function playHeal(): void {
  playFanfare('heal_chime', { duckBgm: false, volume: 0.9 });
}

export function playFlee(): void {
  playSfx('flee', { volume: 0.95 });
}

export function playLevelUp(): void {
  playFanfare('level_up', { duckBgm: true, volume: 1.0 });
}

export function playEncounterStinger(): void {
  playFanfare('encounter_stinger', { duckBgm: false, volume: 1.0 });
}

export function playVictoryFanfare(): void {
  playFanfare('victory_fanfare', { duckBgm: true, volume: 1.0 });
}

export function playWipeDefeat(): void {
  playFanfare('wipe_defeat', { duckBgm: true, volume: 1.0 });
}
