import {
  POKEMON_TYPE_CN,
  type BattleCombatant,
  type PokemonInstance,
  type StatusCondition,
} from '../../core';
import { getSpeciesSafe } from '../../game/state/coreAdapter';
import { BATTLE_TYPE_COLORS, countPerfectIvs } from './battleAssets';

const STATUS_META: Readonly<Record<StatusCondition, { text: string; bg: string } | null>> = {
  none: null,
  poison: { text: '毒', bg: '#8b459c' },
  paralysis: { text: '麻', bg: '#b88f1e' },
  burn: { text: '灼', bg: '#bf3e34' },
  sleep: { text: '眠', bg: '#586778' },
  freeze: { text: '冻', bg: '#3d8aa8' },
};

function hpBarColor(ratio: number): string {
  if (ratio > 0.5) return '#3eb867';
  if (ratio > 0.2) return '#dfad33';
  return '#d64545';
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
  const playerHpRatio =
    playerMon && playerMon.maxHp > 0 ? Math.max(0, Math.min(1, playerMon.currentHp / playerMon.maxHp)) : 0;
  const playerPerfectIvs = playerMon ? countPerfectIvs(playerMon.ivs) : 0;
  const playerExpPct = playerMon ? Math.max(6, Math.min(100, (playerMon.exp % 100) || 18)) : 0;
  const playerStatus = playerMon ? STATUS_META[playerMon.statusCondition] : null;

  // Show focused enemy nameplate prominently; if multi-enemy, also show compact switcher chips
  const focusEnemy = selectedEnemy ?? enemies[0] ?? null;
  const focusSp = focusEnemy ? getSpeciesSafe(focusEnemy.pokemon.dexId) : null;
  const focusHpRatio =
    focusEnemy && focusEnemy.pokemon.maxHp > 0
      ? Math.max(0, Math.min(1, focusEnemy.pokemon.currentHp / focusEnemy.pokemon.maxHp))
      : 0;
  const focusPerfectIvs = focusEnemy ? countPerfectIvs(focusEnemy.pokemon.ivs) : 0;
  const focusStatus = focusEnemy ? STATUS_META[focusEnemy.pokemon.statusCondition] : null;

  // Boss 2-segment shield calculation (thresholds [0.7, 0.35] => 2 total phases)
  const bossTotalPhases = focusEnemy?.isLegendaryBoss ? 2 : 0;
  const bossShieldPct =
    focusEnemy && focusEnemy.bossShieldMaxPoints > 0
      ? Math.max(0, Math.min(100, (focusEnemy.bossShieldRemaining / focusEnemy.bossShieldMaxPoints) * 100))
      : 0;

  return (
    <div class="battle-hud-overlay">
      {/* Top-Left: Enemy NDS Chamfered Nameplate */}
      {focusEnemy && focusSp && (
        <div class="nds-hud-enemy-wrap">
          <div class={`nds-nameplate enemy-plate ${focusEnemy.isLegendaryBoss ? 'boss-plate' : ''}`}>
            <div class="nds-plate-head">
              <div class="nds-name-cluster">
                <span class="nds-name-text">
                  {focusEnemy.isLegendaryBoss ? '👑 ' : focusEnemy.isLeader ? '★ ' : ''}
                  {focusSp.cnName}
                </span>
                {focusEnemy.pokemon.isShiny && <span class="nds-shiny-tag">✨闪光</span>}
                {focusPerfectIvs > 0 && <span class="nds-iv-tag">{focusPerfectIvs}V</span>}
              </div>
              <span class="nds-lv-text">Lv.{focusEnemy.pokemon.level}</span>
            </div>

            <div class="nds-meta-row">
              <div class="nds-type-list">
                {focusSp.types.map((t) => (
                  <span key={t} class="nds-type-chip" style={{ background: BATTLE_TYPE_COLORS[t] }}>
                    {POKEMON_TYPE_CN[t]}
                  </span>
                ))}
                {focusStatus && (
                  <span class="nds-status-chip" style={{ background: focusStatus.bg }}>
                    {focusStatus.text}
                  </span>
                )}
                {focusEnemy.capturedByPlayerId && (
                  <span class="nds-status-chip caught-chip">已收服</span>
                )}
              </div>
              <span class="nds-hp-mini-num">
                {focusEnemy.pokemon.currentHp}/{focusEnemy.pokemon.maxHp}
              </span>
            </div>

            <div class="nds-hp-shell">
              <span class="nds-hp-label">HP</span>
              <div class="nds-hp-track">
                <div
                  class="nds-hp-fill"
                  style={{
                    width: `${Math.round(focusHpRatio * 100)}%`,
                    background: hpBarColor(focusHpRatio),
                  }}
                />
              </div>
            </div>

            {/* Boss 2-Segment Elemental Shield Bar */}
            {focusEnemy.isLegendaryBoss && (
              <div class="nds-boss-shield-row">
                <span class="nds-shield-label">
                  🛡️ 护盾 {focusEnemy.bossShieldRemaining > 0 ? `${focusEnemy.bossShieldRemaining}/${focusEnemy.bossShieldMaxPoints}` : `已破 ${focusEnemy.bossShieldsBroken}/${bossTotalPhases}`}
                </span>
                <div class="nds-shield-segments">
                  <div class="nds-shield-seg">
                    <div
                      class="nds-shield-seg-fill"
                      style={{
                        width:
                          focusEnemy.bossShieldRemaining > 0
                            ? `${Math.min(100, bossShieldPct * 2)}%`
                            : focusEnemy.bossShieldsBroken >= 1
                              ? '0%'
                              : '100%',
                      }}
                    />
                  </div>
                  <div class="nds-shield-seg">
                    <div
                      class="nds-shield-seg-fill"
                      style={{
                        width:
                          focusEnemy.bossShieldRemaining > 0
                            ? `${Math.max(0, (bossShieldPct - 50) * 2)}%`
                            : focusEnemy.bossShieldsBroken >= 2
                              ? '0%'
                              : '100%',
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Multi-Enemy Quick Target Switcher Pills (for 2v2 ~ 4v4 encounters) */}
          {enemies.length > 1 && (
            <div class="nds-multi-enemy-strip">
              {enemies.map((en) => {
                const sp = getSpeciesSafe(en.pokemon.dexId);
                const dead = en.fainted || Boolean(en.capturedByPlayerId);
                const isSel = focusEnemy.entityId === en.entityId;
                const ratio = en.pokemon.maxHp > 0 ? en.pokemon.currentHp / en.pokemon.maxHp : 0;
                return (
                  <button
                    key={en.entityId}
                    type="button"
                    disabled={dead}
                    class={`nds-enemy-pill ${isSel ? 'active' : ''} ${dead ? 'dead' : ''}`}
                    onClick={() => onSelectEnemy(en.entityId)}
                  >
                    <span class="pill-name">{sp.cnName}</span>
                    <span class="pill-hp-bar">
                      <span
                        class="pill-hp-fill"
                        style={{
                          width: `${Math.round(ratio * 100)}%`,
                          background: hpBarColor(ratio),
                        }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Right: Player NDS Chamfered Nameplate */}
      {playerMon && playerSp && (
        <div class="nds-hud-player-wrap">
          <div class="nds-nameplate player-plate">
            <div class="nds-plate-head">
              <div class="nds-name-cluster">
                <span class="nds-name-text">{playerMon.nickname || playerSp.cnName}</span>
                {playerMon.isShiny && <span class="nds-shiny-tag">✨闪光</span>}
                {playerPerfectIvs > 0 && <span class="nds-iv-tag">{playerPerfectIvs}V</span>}
              </div>
              <span class="nds-lv-text">Lv.{playerMon.level}</span>
            </div>

            <div class="nds-meta-row">
              <div class="nds-type-list">
                {playerSp.types.map((t) => (
                  <span key={t} class="nds-type-chip" style={{ background: BATTLE_TYPE_COLORS[t] }}>
                    {POKEMON_TYPE_CN[t]}
                  </span>
                ))}
                {playerStatus && (
                  <span class="nds-status-chip" style={{ background: playerStatus.bg }}>
                    {playerStatus.text}
                  </span>
                )}
              </div>
              <span class="nds-party-dots" title="出战队伍状态">
                {party.map((m, idx) => (
                  <span
                    key={m.instanceId}
                    class={`nds-party-dot ${m.currentHp > 0 ? 'alive' : 'fainted'} ${idx === activeSlotIndex ? 'active' : ''}`}
                  />
                ))}
              </span>
            </div>

            <div class="nds-hp-shell">
              <span class="nds-hp-label">HP</span>
              <div class="nds-hp-track">
                <div
                  class="nds-hp-fill"
                  style={{
                    width: `${Math.round(playerHpRatio * 100)}%`,
                    background: hpBarColor(playerHpRatio),
                  }}
                />
              </div>
            </div>

            <div class="nds-player-foot">
              <div class="nds-exp-wrap">
                <span class="nds-exp-label">EXP</span>
                <div class="nds-exp-track">
                  <div class="nds-exp-fill" style={{ width: `${playerExpPct}%` }} />
                </div>
              </div>
              <span class="nds-hp-num">
                {playerMon.currentHp} / {playerMon.maxHp}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
