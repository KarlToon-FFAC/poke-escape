import { useEffect, useState } from 'preact/hooks';
import type { BattleCombatant, PokemonInstance } from '../../core';
import { getSpeciesSafe } from '../../game/state/coreAdapter';
import { getLocalizedBattleSpriteSources, resolveBattleAssetUrl, type BattleArenaConfig } from './battleAssets';
import {
  BattleVfxLayer,
  getEnemySlotAnchor,
  type ActiveCaptureVfx,
  type ActiveHealVfx,
  type ActiveShieldVfx,
  type ActiveSkillVfx,
} from './BattleVfxLayer';

function AnimatedBattleSprite({
  dexId,
  side,
  isShiny,
  alt,
  className,
}: {
  dexId: number;
  side: 'front' | 'back';
  isShiny?: boolean;
  alt: string;
  className?: string;
}) {
  // Local battle-sprites first (animated GIF → static PNG), remote PokeAPI only as emergency fallback.
  const sources = getLocalizedBattleSpriteSources(dexId, side, isShiny);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [dexId, side, isShiny]);

  const src = sources[Math.min(stage, sources.length - 1)];
  return (
    <img
      src={src}
      alt={alt}
      class={className ?? 'battle-mon-sprite'}
      onError={() => {
        if (stage < sources.length - 1) setStage((s) => s + 1);
      }}
    />
  );
}

const AMBIENT_MOTES = [
  { left: '12%', top: '24%', delay: '0s', dur: '5.2s', size: 4 },
  { left: '28%', top: '18%', delay: '1.1s', dur: '6.1s', size: 3 },
  { left: '46%', top: '28%', delay: '2.3s', dur: '5.7s', size: 4 },
  { left: '66%', top: '16%', delay: '0.6s', dur: '6.6s', size: 3 },
  { left: '84%', top: '26%', delay: '1.8s', dur: '5.4s', size: 4 },
  { left: '20%', top: '52%', delay: '2.9s', dur: '6.3s', size: 3 },
  { left: '78%', top: '56%', delay: '0.9s', dur: '5.9s', size: 4 },
] as const;

export interface BattleArenaProps {
  arena: BattleArenaConfig;
  enemies: BattleCombatant[];
  selectedEnemyId: string | null;
  onSelectEnemy: (entityId: string) => void;
  playerMon: PokemonInstance | null;
  playerAttackerLunge: boolean;
  playerHitFlash: boolean;
  enemyHitEntityId: string | null;
  enemyLungeEntityId: string | null;
  shakeLevel: 0 | 1 | 2;
  skillVfx: ActiveSkillVfx | null;
  captureVfx: ActiveCaptureVfx | null;
  shieldVfx: ActiveShieldVfx | null;
  healVfx: ActiveHealVfx | null;
  children?: preact.ComponentChildren;
}

export function BattleArena({
  arena,
  enemies,
  selectedEnemyId,
  onSelectEnemy,
  playerMon,
  playerAttackerLunge,
  playerHitFlash,
  enemyHitEntityId,
  enemyLungeEntityId,
  shakeLevel,
  skillVfx,
  captureVfx,
  shieldVfx,
  healVfx,
  children,
}: BattleArenaProps) {
  const bgUrl = resolveBattleAssetUrl(arena.file);
  const playerSp = playerMon ? getSpeciesSafe(playerMon.dexId) : null;

  const shakeClass =
    shakeLevel === 2 ? 'arena-shake-heavy' : shakeLevel === 1 ? 'arena-shake-light' : '';

  return (
    <div class={`battle-arena-viewport pm-stage ${arena.atmosphereClass} ${shakeClass}`}>
      {/* Real Pokémon Showdown pixel-art biome backdrop */}
      <img
        src={bgUrl}
        alt={arena.label}
        class="battle-arena-bg-img"
        draggable={false}
      />

      {/* Subtle sky-to-horizon atmosphere (kept bright, no dark tint) */}
      <div class="battle-arena-grading pm-atmosphere" aria-hidden="true" />

      {/* Gentle ambient light motes */}
      <div class="battle-motes-layer" aria-hidden="true">
        {AMBIENT_MOTES.map((m, i) => (
          <span
            key={i}
            class="battle-mote"
            style={{
              left: m.left,
              top: m.top,
              width: m.size + 'px',
              height: m.size + 'px',
              background: arena.moteColor,
              boxShadow: '0 0 8px 2px ' + arena.moteGlow,
              animationDelay: m.delay,
              animationDuration: m.dur,
            }}
          />
        ))}
      </div>

      {/* PokeMMO-style 3D elliptical battle platforms */}
      <div
        class={'pm-platform pm-platform-enemy pm-platform-' + arena.id + (enemies.length >= 3 ? ' wide' : '')}
        aria-hidden="true"
      >
        <span class="pm-platform-shadow" />
        <span class="pm-platform-rim" />
        <span class="pm-platform-top" />
      </div>
      <div class={'pm-platform pm-platform-player pm-platform-' + arena.id} aria-hidden="true">
        <span class="pm-platform-shadow" />
        <span class="pm-platform-rim" />
        <span class="pm-platform-top" />
      </div>

      {/* Enemy Team Formation (Top-Right, supports 1v1 ~ 4v4 clickable target selection) */}
      <div class="battle-enemies-stage">
        {enemies.map((en, idx) => {
          const sp = getSpeciesSafe(en.pokemon.dexId);
          const pos = getEnemySlotAnchor(idx, enemies.length);
          const isSelected = selectedEnemyId === en.entityId;
          const isDead = en.fainted || Boolean(en.capturedByPlayerId);
          const isHiddenByBall =
            captureVfx !== null &&
            captureVfx.targetEnemyIndex === idx &&
            (captureVfx.stage === 'wobble' || (captureVfx.stage === 'result' && captureVfx.caught));
          const isHit = enemyHitEntityId === en.entityId;
          const isLunging = enemyLungeEntityId === en.entityId;

          return (
            <button
              key={en.entityId}
              type="button"
              class={`arena-enemy-slot ${isSelected ? 'targeted' : ''} ${isDead ? 'fainted' : ''} ${en.isLegendaryBoss ? 'boss-slot' : ''} ${en.pokemon.isAlpha || en.isLegendaryBoss || en.isLeader ? 'pm-alpha-aura' : ''} ${isHit ? 'mon-hit-flash' : ''} ${isLunging ? 'mon-enemy-lunge' : ''} ${isHiddenByBall ? 'mon-in-ball' : ''}`}
              style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
              onClick={() => !isDead && onSelectEnemy(en.entityId)}
              title={`锁定目标：${sp.cnName} Lv.${en.pokemon.level}`}
            >
              {/* Crisp golden target reticle when selected in multi-enemy or active battle */}
              {isSelected && !isDead && (
                <span class="arena-target-reticle pm-target-marker" aria-hidden="true">
                  ▼
                </span>
              )}

              {/* Boss elemental shield barrier ring */}
              {en.isLegendaryBoss && en.bossShieldRemaining > 0 && !isDead && (
                <span class="arena-boss-shield-ring" aria-hidden="true" />
              )}

              {/* Soft elliptical contact shadow on the terrain pad */}
              <span class="arena-ground-shadow enemy-shadow" aria-hidden="true" />

              <AnimatedBattleSprite
                dexId={en.pokemon.dexId}
                side="front"
                isShiny={en.pokemon.isShiny}
                alt={sp.cnName}
                className={`battle-mon-sprite enemy-mon-sprite ${en.isLegendaryBoss ? 'boss-mon-sprite' : ''} ${en.pokemon.isAlpha || en.isLegendaryBoss || en.isLeader ? 'pm-alpha-sprite' : ''}`}
              />
            </button>
          );
        })}
      </div>

      {/* Player Active Pokémon (Bottom-Left, back animated sprite) */}
      {playerMon && playerSp && (
        <div
          class={`arena-player-slot ${playerAttackerLunge ? 'mon-player-lunge' : ''} ${playerHitFlash ? 'mon-hit-flash' : ''} ${playerMon.currentHp <= 0 ? 'fainted' : ''}`}
        >
          <span class="arena-ground-shadow player-shadow" aria-hidden="true" />
          <AnimatedBattleSprite
            dexId={playerMon.dexId}
            side="back"
            isShiny={playerMon.isShiny}
            alt={playerMon.nickname || playerSp.cnName}
            className="battle-mon-sprite player-mon-sprite"
          />
        </div>
      )}

      {/* Skill, Shield, Heal & Poké Ball Capture VFX Overlay */}
      <BattleVfxLayer
        skillVfx={skillVfx}
        captureVfx={captureVfx}
        shieldVfx={shieldVfx}
        healVfx={healVfx}
      />

      {/* HUD Nameplates Overlay (slotted cleanly so they never overlap sprites) */}
      {children}
    </div>
  );
}
