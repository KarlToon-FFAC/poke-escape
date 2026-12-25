import {
  SPECIAL_VFX_SHEETS,
  getBattleItemSpriteUrl,
  getElementalVfx,
  resolveBattleAssetUrl,
} from './battleAssets';

export interface ActiveSkillVfx {
  id: number;
  side: 'player-to-enemy' | 'enemy-to-player';
  targetEnemyIndex: number;
  enemyCount: number;
  moveType: string;
  damage: number | null;
  effectiveness: 'super' | 'neutral' | 'resist' | 'immune' | 'status';
  isCrit?: boolean;
  calloutText?: string;
}

export interface ActiveCaptureVfx {
  id: number;
  ballItemId: string;
  targetEnemyIndex: number;
  enemyCount: number;
  wobbles: 1 | 2 | 3;
  caught: boolean;
  stage: 'throw' | 'absorb' | 'wobble' | 'result';
}

export interface ActiveShieldVfx {
  id: number;
  kind: 'deploy' | 'break';
  targetEnemyIndex: number;
  enemyCount: number;
  bannerText: string;
}

export interface ActiveHealVfx {
  id: number;
  amountText: string;
}

export interface BattleVfxLayerProps {
  skillVfx: ActiveSkillVfx | null;
  captureVfx: ActiveCaptureVfx | null;
  shieldVfx: ActiveShieldVfx | null;
  healVfx: ActiveHealVfx | null;
}

/**
 * Computes consistent percentage coordinates on the battle arena for enemy slot i of N
 * (top-right staggered formation) and player active Pokémon (bottom-left).
 */
export function getEnemySlotAnchor(index: number, count: number): { xPct: number; yPct: number } {
  const safeCount = Math.max(1, count);
  if (safeCount === 1) return { xPct: 67, yPct: 40 };
  if (safeCount === 2) {
    return index === 0 ? { xPct: 60, yPct: 39 } : { xPct: 74, yPct: 41 };
  }
  if (safeCount === 3) {
    return [
      { xPct: 56, yPct: 39 },
      { xPct: 67, yPct: 42 },
      { xPct: 78, yPct: 39 },
    ][index] ?? { xPct: 67, yPct: 40 };
  }
  return [
    { xPct: 54, yPct: 38 },
    { xPct: 63, yPct: 42 },
    { xPct: 72, yPct: 38 },
    { xPct: 81, yPct: 42 },
  ][index] ?? { xPct: 67, yPct: 40 };
}

export const PLAYER_ANCHOR = { xPct: 27, yPct: 73 } as const;

export function BattleVfxLayer({
  skillVfx,
  captureVfx,
  shieldVfx,
  healVfx,
}: BattleVfxLayerProps) {
  const renderSkill = () => {
    if (!skillVfx) return null;
    const cfg = getElementalVfx(skillVfx.moveType);
    const enemyPos = getEnemySlotAnchor(skillVfx.targetEnemyIndex, skillVfx.enemyCount);
    const fromPos = skillVfx.side === 'player-to-enemy' ? PLAYER_ANCHOR : enemyPos;
    const toPos = skillVfx.side === 'player-to-enemy' ? enemyPos : PLAYER_ANCHOR;

    const impactUrl = resolveBattleAssetUrl(cfg.file);
    const projUrl = resolveBattleAssetUrl(cfg.projectileFile);
    const impactScale = 4; // 32px * 4 = 128px crisp pixel frame
    const projScale = 3; // 32px * 3 = 96px crisp pixel projectile

    const dmgClass =
      skillVfx.effectiveness === 'immune'
        ? 'vfx-dmg-immune'
        : skillVfx.effectiveness === 'super' || skillVfx.isCrit
          ? 'vfx-dmg-super'
          : skillVfx.effectiveness === 'resist'
            ? 'vfx-dmg-resist'
            : 'vfx-dmg-normal';

    return (
      <div key={skillVfx.id} class="battle-vfx-group">
        {/* Pixel-art projectile flying from attacker to target */}
        <div
          class="vfx-projectile-flight"
          style={{
            '--from-x': `${fromPos.xPct}%`,
            '--from-y': `${fromPos.yPct}%`,
            '--to-x': `${toPos.xPct}%`,
            '--to-y': `${toPos.yPct}%`,
          } as Record<string, string>}
        >
          <div
            class="vfx-pixel-sheet vfx-projectile-sprite"
            style={{
              width: `${32 * projScale}px`,
              height: `${32 * projScale}px`,
              backgroundImage: `url("${projUrl}")`,
              backgroundSize: `${cfg.projectileFrames * 32 * projScale}px ${32 * projScale}px`,
              filter: cfg.cssFilter,
              '--fx-frames': String(cfg.projectileFrames),
              '--fx-end-x': `-${cfg.projectileFrames * 32 * projScale}px`,
              '--fx-dur': '260ms',
            } as Record<string, string>}
          />
        </div>

        {/* Pixel-art impact animation spritesheet on target */}
        <div
          class="vfx-impact-anchor"
          style={{ left: `${toPos.xPct}%`, top: `${toPos.yPct}%` }}
        >
          <div
            class="vfx-pixel-sheet vfx-impact-sprite"
            style={{
              width: `${cfg.frameW * impactScale}px`,
              height: `${cfg.frameH * impactScale}px`,
              backgroundImage: `url("${impactUrl}")`,
              backgroundSize: `${cfg.frames * cfg.frameW * impactScale}px ${cfg.frameH * impactScale}px`,
              filter: cfg.cssFilter,
              '--fx-frames': String(cfg.frames),
              '--fx-end-x': `-${cfg.frames * cfg.frameW * impactScale}px`,
              '--fx-dur': `${cfg.durationMs}ms`,
            } as Record<string, string>}
          />
        </div>

        {/* Floating Damage Number + Effectiveness Callout */}
        {(skillVfx.damage !== null || skillVfx.calloutText) && (
          <div
            class="vfx-float-anchor"
            style={{ left: `${toPos.xPct}%`, top: `${Math.max(14, toPos.yPct - 12)}%` }}
          >
            {skillVfx.damage !== null && (
              <div class={`vfx-dmg-num ${dmgClass}`}>
                {skillVfx.damage > 0 ? `-${skillVfx.damage}` : 'MISS'}
              </div>
            )}
            {skillVfx.calloutText && (
              <div class={`vfx-callout-pill ${dmgClass}`}>{skillVfx.calloutText}</div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderCapture = () => {
    if (!captureVfx) return null;
    const targetPos = getEnemySlotAnchor(captureVfx.targetEnemyIndex, captureVfx.enemyCount);
    const ballSrc = getBattleItemSpriteUrl(captureVfx.ballItemId);
    const burst = SPECIAL_VFX_SHEETS.captureStarburst;
    const sparkle = SPECIAL_VFX_SHEETS.captureSparkle;
    const burstUrl = resolveBattleAssetUrl(burst.file);
    const sparkleUrl = resolveBattleAssetUrl(sparkle.file);

    return (
      <div key={captureVfx.id} class="battle-vfx-group">
        {/* Stage 1: Parabola throw */}
        {captureVfx.stage === 'throw' && (
          <div
            class="vfx-ball-throw-wrap"
            style={{
              '--from-x': `${PLAYER_ANCHOR.xPct}%`,
              '--from-y': `${PLAYER_ANCHOR.yPct}%`,
              '--to-x': `${targetPos.xPct}%`,
              '--to-y': `${targetPos.yPct}%`,
            } as Record<string, string>}
          >
            <img src={ballSrc} alt="精灵球" class="vfx-ball-img vfx-ball-spin" />
          </div>
        )}

        {/* Stage 2: Red absorption burst */}
        {captureVfx.stage === 'absorb' && (
          <div
            class="vfx-capture-pad"
            style={{ left: `${targetPos.xPct}%`, top: `${targetPos.yPct}%` }}
          >
            <div class="vfx-absorb-flash" />
            <img src={ballSrc} alt="精灵球" class="vfx-ball-img vfx-ball-drop" />
          </div>
        )}

        {/* Stage 3: Rhythmic 1-3 wobbles on terrain pad */}
        {captureVfx.stage === 'wobble' && (
          <div
            class="vfx-capture-pad"
            style={{ left: `${targetPos.xPct}%`, top: `${targetPos.yPct + 7}%` }}
          >
            <img
              src={ballSrc}
              alt="精灵球"
              class="vfx-ball-img vfx-ball-wobble"
              style={{ '--wobble-count': String(captureVfx.wobbles) } as Record<string, string>}
            />
          </div>
        )}

        {/* Stage 4: Result — golden pixel starburst OR pop-out escape */}
        {captureVfx.stage === 'result' && (
          <div
            class="vfx-capture-pad"
            style={{ left: `${targetPos.xPct}%`, top: `${targetPos.yPct + 7}%` }}
          >
            {captureVfx.caught ? (
              <>
                <img src={ballSrc} alt="已捕获" class="vfx-ball-img vfx-ball-locked" />
                <div
                  class="vfx-pixel-sheet vfx-capture-burst"
                  style={{
                    width: '128px',
                    height: '128px',
                    backgroundImage: `url("${burstUrl}")`,
                    backgroundSize: `${burst.frames * 128}px 128px`,
                    '--fx-frames': String(burst.frames),
                    '--fx-end-x': `-${burst.frames * 128}px`,
                    '--fx-dur': `${burst.durationMs}ms`,
                  } as Record<string, string>}
                />
                <div
                  class="vfx-pixel-sheet vfx-capture-sparkle-l"
                  style={{
                    width: '64px',
                    height: '64px',
                    backgroundImage: `url("${sparkleUrl}")`,
                    backgroundSize: `${sparkle.frames * 64}px 64px`,
                    '--fx-frames': String(sparkle.frames),
                    '--fx-end-x': `-${sparkle.frames * 64}px`,
                    '--fx-dur': `${sparkle.durationMs}ms`,
                  } as Record<string, string>}
                />
                <div
                  class="vfx-pixel-sheet vfx-capture-sparkle-r"
                  style={{
                    width: '64px',
                    height: '64px',
                    backgroundImage: `url("${sparkleUrl}")`,
                    backgroundSize: `${sparkle.frames * 64}px 64px`,
                    '--fx-frames': String(sparkle.frames),
                    '--fx-end-x': `-${sparkle.frames * 64}px`,
                    '--fx-dur': `${sparkle.durationMs}ms`,
                  } as Record<string, string>}
                />
                <div class="vfx-capture-banner caught">★ 捕获成功！</div>
              </>
            ) : (
              <>
                <div class="vfx-escape-pop" />
                <div class="vfx-capture-banner escaped">差一点！逃脱了！</div>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderShield = () => {
    if (!shieldVfx) return null;
    const pos = getEnemySlotAnchor(shieldVfx.targetEnemyIndex, shieldVfx.enemyCount);
    const sheet =
      shieldVfx.kind === 'deploy'
        ? SPECIAL_VFX_SHEETS.bossShieldDeploy
        : SPECIAL_VFX_SHEETS.bossShieldShatter;
    const url = resolveBattleAssetUrl(sheet.file);
    return (
      <div
        key={shieldVfx.id}
        class="vfx-shield-anchor"
        style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
      >
        <div
          class="vfx-pixel-sheet vfx-impact-sprite"
          style={{
            width: '144px',
            height: '144px',
            backgroundImage: `url("${url}")`,
            backgroundSize: `${sheet.frames * 144}px 144px`,
            filter:
              shieldVfx.kind === 'break'
                ? 'hue-rotate(15deg) brightness(1.25)'
                : 'hue-rotate(165deg) brightness(1.15)',
            '--fx-frames': String(sheet.frames),
            '--fx-end-x': `-${sheet.frames * 144}px`,
            '--fx-dur': `${sheet.durationMs}ms`,
          } as Record<string, string>}
        />
        <div class={`vfx-shield-banner ${shieldVfx.kind}`}>{shieldVfx.bannerText}</div>
      </div>
    );
  };

  const renderHeal = () => {
    if (!healVfx) return null;
    const sheet = SPECIAL_VFX_SHEETS.healRing;
    const url = resolveBattleAssetUrl(sheet.file);
    return (
      <div
        key={healVfx.id}
        class="vfx-impact-anchor"
        style={{ left: `${PLAYER_ANCHOR.xPct}%`, top: `${PLAYER_ANCHOR.yPct}%` }}
      >
        <div
          class="vfx-pixel-sheet vfx-impact-sprite"
          style={{
            width: '112px',
            height: '112px',
            backgroundImage: `url("${url}")`,
            backgroundSize: `${sheet.frames * 112}px 112px`,
            filter: 'hue-rotate(85deg) saturate(1.6) brightness(1.1)',
            '--fx-frames': String(sheet.frames),
            '--fx-end-x': `-${sheet.frames * 112}px`,
            '--fx-dur': `${sheet.durationMs}ms`,
          } as Record<string, string>}
        />
        <div class="vfx-dmg-num vfx-dmg-heal">{healVfx.amountText}</div>
      </div>
    );
  };

  return (
    <div class="battle-vfx-layer" aria-hidden="true">
      {renderSkill()}
      {renderCapture()}
      {renderShield()}
      {renderHeal()}
    </div>
  );
}
