import { useEffect, useState } from 'preact/hooks';
import type { BattleCombatant, PokemonInstance, StatusCondition } from '../../core';
import { getSpeciesSafe } from '../../game/state/coreAdapter';
import { countPerfectIvs, getLocalizedPartyIconSources } from './battleAssets';

const STATUS_META: Readonly<Record<StatusCondition, { text: string; bg: string } | null>> = {
  none: null,
  poison: { text: '毒', bg: '#8b459c' },
  paralysis: { text: '麻', bg: '#b88f1e' },
  burn: { text: '灼', bg: '#bf3e34' },
  sleep: { text: '眠', bg: '#586778' },
  freeze: { text: '冻', bg: '#3d8aa8' },
};

/** PokeMMO HP colours: bright green > 50%, yellow 20–50%, red < 20%. */
export function pokemmoHpColor(ratio: number): string {
  if (ratio > 0.5) return '#39b953';
  if (ratio >= 0.2) return '#eab308';
  return '#ef4444';
}

function clampRatio(cur: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(1, cur / max));
}

/**
 * Local Gen 7 party menu mini-icon (public/assets/battle-sprites/icon) with fallback to the
 * local static front sprite, then remote PokeAPI as an emergency fallback.
 */
function PartyMiniSprite({
  dexId,
  name,
  fainted,
  active,
  selected,
  onClick,
}: {
  dexId: number;
  name: string;
  fainted: boolean;
  active?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const sources = getLocalizedPartyIconSources(dexId);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    setStage(0);
  }, [dexId]);
  const cls = `pm-mini ${fainted ? 'fainted' : ''} ${active ? 'active' : ''} ${selected ? 'selected' : ''}`;
  const img = (
    <img
      src={sources[Math.min(stage, sources.length - 1)]}
      alt={name}
      class="pm-mini-img"
      draggable={false}
      onError={() => {
        if (stage < sources.length - 1) setStage((s) => s + 1);
      }}
    />
  );
  if (onClick) {
    return (
      <button type="button" class={cls} onClick={onClick} title={name} disabled={fainted}>
        {img}
      </button>
    );
  }
  return (
    <span class={cls} title={name}>
      {img}
    </span>
  );
}

function HpTrack({ ratio, side }: { ratio: number; side: 'enemy' | 'player' }) {
  return (
    <div class={`pm-hp-track pm-hp-track-${side}`}>
      <div class="pm-hp-track-inner">
        <div
          class="pm-hp-fill"
          style={{ width: `${Math.round(ratio * 1000) / 10}%`, background: pokemmoHpColor(ratio) }}
        />
      </div>
    </div>
  );
}

function LabelRow({
  name,
  level,
  shiny,
  perfectIvs,
  status,
  boss,
  leader,
  captured,
  side,
}: {
  name: string;
  level: number;
  shiny: boolean;
  perfectIvs: number;
  status: { text: string; bg: string } | null;
  boss?: boolean;
  leader?: boolean;
  captured?: boolean;
  side: 'enemy' | 'player';
}) {
  return (
    <div class={`pm-label-row pm-label-${side}`}>
      <span class="pm-name">
        {boss ? '👑 ' : leader ? '★ ' : ''}
        {name}
      </span>
      <span class="pm-lv">Lv. {level}</span>
      {shiny && (
        <span class="pm-tag pm-tag-shiny" title="闪光">
          ✨
        </span>
      )}
      {perfectIvs > 0 && <span class="pm-tag pm-tag-iv">{perfectIvs}V</span>}
      {status && (
        <span class="pm-tag pm-tag-status" style={{ background: status.bg }}>
          {status.text}
        </span>
      )}
      {captured && <span class="pm-tag pm-tag-caught">已收服</span>}
    </div>
  );
}

export interface BattleHudCardsProps {
  enemies: BattleCombatant[];
  selectedEnemy: BattleCombatant | null;
  onSelectEnemy: (entityId: string) => void;
  playerMon: PokemonInstance | null;
  party: PokemonInstance[];
  activeSlotIndex: number;
}

export function BattleHudCards({
  enemies,
  selectedEnemy,
  onSelectEnemy,
  playerMon,
  party,
  activeSlotIndex,
}: BattleHudCardsProps) {
  const playerSp = playerMon ? getSpeciesSafe(playerMon.dexId) : null;
  const playerHpRatio = playerMon ? clampRatio(playerMon.currentHp, playerMon.maxHp) : 0;
  const playerPerfectIvs = playerMon ? countPerfectIvs(playerMon.ivs) : 0;
  const playerExpPct = playerMon ? Math.max(0, Math.min(100, playerMon.exp % 100)) : 0;
  const playerStatus = playerMon ? STATUS_META[playerMon.statusCondition] : null;

  return (
    <div class="battle-hud-overlay pm-hud">
      {/* Top-Left: Enemy PokeMMO nameplate stack (flush left) */}
      <div class="pm-enemy-stack">
        {enemies.map((en) => {
          const sp = getSpeciesSafe(en.pokemon.dexId);
          const ratio = clampRatio(en.pokemon.currentHp, en.pokemon.maxHp);
          const isSel = selectedEnemy?.entityId === en.entityId;
          const dead = en.fainted || Boolean(en.capturedByPlayerId);
          const isBoss = en.isLegendaryBoss;
          const shieldMax = Math.max(1, en.bossShieldMaxPoints);
          const shieldPct = Math.max(0, Math.min(100, (en.bossShieldRemaining / shieldMax) * 100));
          const phases = Math.max(1, en.bossShieldThresholds?.length || 2);
          return (
            <button
              key={en.entityId}
              type="button"
              class={`pm-plate pm-plate-enemy ${isSel ? 'selected' : ''} ${dead ? 'dead' : ''} ${isBoss ? 'boss' : ''}`}
              onClick={() => !dead && onSelectEnemy(en.entityId)}
              disabled={dead}
              title={`锁定目标：${sp.cnName} Lv.${en.pokemon.level}`}
            >
              <LabelRow
                side="enemy"
                name={sp.cnName}
                level={en.pokemon.level}
                shiny={en.pokemon.isShiny}
                perfectIvs={countPerfectIvs(en.pokemon.ivs)}
                status={STATUS_META[en.pokemon.statusCondition]}
                boss={isBoss}
                leader={en.isLeader}
                captured={Boolean(en.capturedByPlayerId)}
              />
              <HpTrack ratio={ratio} side="enemy" />
              <div class="pm-under pm-under-enemy" />
              {isBoss && (
                <div class="pm-boss-shield" title="Boss 双段元素护盾">
                  <div class="pm-shield-segs">
                    <span class="pm-shield-seg">
                      <span
                        class="pm-shield-seg-fill"
                        style={{
                          width:
                            en.bossShieldRemaining > 0
                              ? `${Math.min(100, shieldPct * 2)}%`
                              : en.bossShieldsBroken >= 1
                                ? '0%'
                                : '100%',
                        }}
                      />
                    </span>
                    <span class="pm-shield-seg">
                      <span
                        class="pm-shield-seg-fill"
                        style={{
                          width:
                            en.bossShieldRemaining > 0
                              ? `${Math.max(0, (shieldPct - 50) * 2)}%`
                              : en.bossShieldsBroken >= 2
                                ? '0%'
                                : '100%',
                        }}
                      />
                    </span>
                  </div>
                  <span class="pm-shield-text">
                    {en.bossShieldRemaining > 0
                      ? `护盾 ${en.bossShieldRemaining}/${en.bossShieldMaxPoints}`
                      : `护盾已破 ${en.bossShieldsBroken}/${phases}`}
                  </span>
                </div>
              )}
            </button>
          );
        })}

        {/* Enemy encounter mini-sprite row */}
        {enemies.length > 0 && (
          <div class="pm-mini-row pm-mini-row-enemy" aria-label="敌方阵容">
            {enemies.map((en) => {
              const sp = getSpeciesSafe(en.pokemon.dexId);
              const dead = en.fainted || Boolean(en.capturedByPlayerId);
              return (
                <PartyMiniSprite
                  key={en.entityId}
                  dexId={en.pokemon.dexId}
                  name={sp.cnName}
                  fainted={dead}
                  selected={selectedEnemy?.entityId === en.entityId && enemies.length > 1}
                  onClick={() => onSelectEnemy(en.entityId)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Middle/Lower-Right: Player PokeMMO nameplate (flush right) */}
      {playerMon && playerSp && (
        <div class="pm-player-stack">
          <div class="pm-plate pm-plate-player">
            <LabelRow
              side="player"
              name={playerMon.nickname || playerSp.cnName}
              level={playerMon.level}
              shiny={playerMon.isShiny}
              perfectIvs={playerPerfectIvs}
              status={playerStatus}
            />
            <HpTrack ratio={playerHpRatio} side="player" />
            <div class="pm-under pm-under-player">
              <span class="pm-hp-num">
                {playerMon.currentHp} / {playerMon.maxHp}
              </span>
              <span class="pm-exp-track" aria-label="经验">
                <span class="pm-exp-fill" style={{ width: `${playerExpPct}%` }} />
              </span>
            </div>
          </div>

          {/* Player party mini-sprite row (up to 6) */}
          <div class="pm-mini-row pm-mini-row-player" aria-label="我方队伍">
            {party.slice(0, 6).map((m, idx) => {
              const sp = getSpeciesSafe(m.dexId);
              return (
                <PartyMiniSprite
                  key={m.instanceId}
                  dexId={m.dexId}
                  name={m.nickname || sp.cnName}
                  fainted={m.currentHp <= 0}
                  active={idx === activeSlotIndex}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
