import {
  ITEMS_BY_ID,
  POKEMON_TYPE_CN,
  calcCatchProbability,
  getMove,
  getTypeEffectiveness,
  type BattleCombatant,
  type BattleLogEntry,
  type PokemonInstance,
} from '../../core';
import { getItemDefSafe, getSpeciesSafe } from '../../game/state/coreAdapter';
import type { BattlePostSummary } from '../../game/state/gameStore';
import {
  countPerfectIvs,
  getBattleItemSpriteUrl,
  getEffectivenessBadge,
} from './battleAssets';
import { playUiSelect } from './battleAudio';


/** PokeMMO-style pastel-to-rich elemental capsule palette (top, bottom, luminous border). */
const PM_MOVE_PALETTE: Readonly<Record<string, { top: string; bottom: string; border: string }>> = {
  Normal: { top: '#efe8d4', bottom: '#d9cfb0', border: '#f6f0df' },
  Fire: { top: '#f39a7c', bottom: '#e0604a', border: '#ffc2ad' },
  Water: { top: '#8fc3f0', bottom: '#4f8fd6', border: '#bfe0fb' },
  Grass: { top: '#a9d98a', bottom: '#6fb356', border: '#d2f0bd' },
  Electric: { top: '#f7e07a', bottom: '#e6bf3a', border: '#fff1ad' },
  Ice: { top: '#bfe9ee', bottom: '#86cdd6', border: '#e2f8fa' },
  Fighting: { top: '#e08a7e', bottom: '#c0504a', border: '#f6b8ae' },
  Poison: { top: '#c79ad0', bottom: '#9a5aa6', border: '#e6c6ec' },
  Ground: { top: '#f0bd97', bottom: '#e0a072', border: '#f9dcc4' },
  Flying: { top: '#b6e0f2', bottom: '#8fcce8', border: '#dcf2fb' },
  Psychic: { top: '#f2a6c2', bottom: '#e0709a', border: '#fbd0e0' },
  Bug: { top: '#c6d67a', bottom: '#9ab04a', border: '#e4eeb0' },
  Rock: { top: '#e6dcae', bottom: '#d8c88e', border: '#f4eecf' },
  Ghost: { top: '#a896c8', bottom: '#7a62a4', border: '#d0c2e6' },
  Dragon: { top: '#9a8ee0', bottom: '#6a5cc8', border: '#c6bef2' },
  Steel: { top: '#cfd6dc', bottom: '#a3adb6', border: '#e8edf0' },
  Dark: { top: '#8a7f78', bottom: '#5e554f', border: '#b8ada6' },
  Fairy: { top: '#f6c6dc', bottom: '#e89cbe', border: '#fde2ee' },
};

export type CommandView = 'root' | 'fight' | 'bag' | 'party';

export interface BattleCommandDeckProps {
  view: CommandView;
  onChangeView: (view: CommandView) => void;
  isBusy: boolean;
  isBoss: boolean;
  encounterName: string;
  activeMon: PokemonInstance | null;
  party: PokemonInstance[];
  activeSlotIndex: number;
  selectedEnemy: BattleCombatant | null;
  itemCounts: Map<string, number>;
  recentLogs: BattleLogEntry[];
  narrationOverride: string | null;
  turn?: number;
  postSummary: BattlePostSummary | null;
  onUseMove: (moveId: string) => void;
  onThrowBall: (itemId: string) => void;
  onUseItem: (itemId: string) => void;
  onSwitchMon: (slotIndex: number) => void;
  onEscape: () => void;
  onCloseSummary: () => void;
}

const BALL_ORDER = [
  'poke_ball',
  'great_ball',
  'ultra_ball',
  'heavy_ball',
  'timer_ball',
  'master_ball',
] as const;

const MEDICINE_ORDER = [
  'oran_berry',
  'potion',
  'super_potion',
  'full_restore',
  'antidote',
  'paralyze_heal',
] as const;

export function BattleCommandDeck({
  view,
  onChangeView,
  isBusy,
  encounterName,
  activeMon,
  party,
  activeSlotIndex,
  selectedEnemy,
  itemCounts,
  recentLogs,
  narrationOverride,
  turn,
  postSummary,
  onUseMove,
  onThrowBall,
  onUseItem,
  onSwitchMon,
  onEscape,
  onCloseSummary,
}: BattleCommandDeckProps) {
  const selectedEnemySp = selectedEnemy ? getSpeciesSafe(selectedEnemy.pokemon.dexId) : null;
  const ballIds = BALL_ORDER.filter((id) => (itemCounts.get(id) ?? 0) > 0);
  const medicineIds = MEDICINE_ORDER.filter((id) => (itemCounts.get(id) ?? 0) > 0);
  const hasSmokeBomb = (itemCounts.get('smoke_bomb') ?? 0) > 0;
  const hasEjectButton = (itemCounts.get('eject_button') ?? 0) > 0;

  const primaryLine =
    narrationOverride ??
    recentLogs[0]?.detail ??
    `遭遇了野生的 ${encounterName}！请选择接下来的行动。`;

  const switchView = (next: CommandView) => {
    playUiSelect();
    onChangeView(next);
  };

  // During turn execution / VFX playback: full-width translucent PokeMMO narration bar
  if (isBusy && !postSummary) {
    return (
      <div class="pm-narration-bar" role="status" aria-live="polite">
        <p class="pm-narration-text">{primaryLine}</p>
      </div>
    );
  }

  if (postSummary) {
    return (
      <div class="battle-deck-shell pm-deck pm-deck-summary">
        <div class="pm-summary-box summary-dialogue">
          <div class="summary-head-row">
            <span class="dialogue-diamond">◆</span>
            <h4 class="summary-title">{postSummary.title}</h4>
          </div>
          <ul class="summary-detail-list">
            {postSummary.details.map((d, idx) => (
              <li key={idx}>{d}</li>
            ))}
          </ul>
          {postSummary.lootDrops && postSummary.lootDrops.length > 0 && (
            <div class="summary-loot-row">
              <span class="summary-loot-label">战利品：</span>
              {postSummary.lootDrops.map((drop) => (
                <span key={drop.itemId} class="summary-loot-chip">
                  {drop.name} ×{drop.quantity}
                </span>
              ))}
            </div>
          )}
          <button type="button" class="nds-primary-action-btn" onClick={onCloseSummary}>
            {postSummary.outcome === 'wiped_out' ? '返回藏身处宝可梦中心' : '继续探索翠叶林湾'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="battle-deck-shell pm-deck">
      {/* Compact 1-line prompt strip */}
      <div class="pm-prompt-strip" role="status" aria-live="polite">
        <span class="pm-prompt-main">
          {view === 'root'
            ? '请选择 ' + (activeMon ? (activeMon.nickname || getSpeciesSafe(activeMon.dexId).cnName) : '宝可梦') + ' 的行动'
            : view === 'fight'
              ? '请选择 ' + (activeMon ? (activeMon.nickname || getSpeciesSafe(activeMon.dexId).cnName) : '宝可梦') + ' 的招式'
              : view === 'bag'
                ? '请选择要使用的道具'
                : '请选择要换上的宝可梦'}
        </span>
        {selectedEnemySp && selectedEnemy && (
          <span class="pm-prompt-target">
            ▼ 目标：{selectedEnemySp.cnName} Lv.{selectedEnemy.pokemon.level}
          </span>
        )}
        {turn !== undefined && <span class="pm-prompt-turn">回合 {turn}</span>}
      </div>
      <p class="pm-prompt-log">{primaryLine}</p>

      {/* Bottom Command Panel */}
      <div class="nds-command-panel pm-command-panel">
        {view === 'root' && (
          <div class="pm-circle-cmd-grid">
            <button
              type="button"
              class="pm-circle-cmd pm-circle-fight"
              disabled={isBusy}
              onClick={() => switchView('fight')}
            >
              <span class="pm-circle-disc" aria-hidden="true">
                <span class="pm-circle-icon">⚔️</span>
              </span>
              <span class="pm-circle-label">战斗</span>
            </button>

            <button
              type="button"
              class="pm-circle-cmd pm-circle-party"
              disabled={isBusy}
              onClick={() => switchView('party')}
            >
              <span class="pm-circle-disc" aria-hidden="true">
                <span class="pm-circle-icon">⇄</span>
              </span>
              <span class="pm-circle-label">宝可梦</span>
            </button>

            <button
              type="button"
              class="pm-circle-cmd pm-circle-bag"
              disabled={isBusy}
              onClick={() => switchView('bag')}
            >
              <span class="pm-circle-disc" aria-hidden="true">
                <span class="pm-circle-icon">🎒</span>
              </span>
              <span class="pm-circle-label">背包</span>
            </button>

            <button
              type="button"
              class="pm-circle-cmd pm-circle-flee"
              disabled={isBusy}
              onClick={() => {
                playUiSelect();
                onEscape();
              }}
            >
              <span class="pm-circle-disc" aria-hidden="true">
                <span class="pm-circle-icon">🏃</span>
              </span>
              <span class="pm-circle-label">逃跑</span>
            </button>
          </div>
        )}

        {view === 'fight' && activeMon && (
          <div class="nds-subview-wrap pm-fight-view">
            <div class="pm-moves-grid">
              {activeMon.moves.map((slot, idx) => {
                if (!slot) return null;
                const move = getMove(slot.moveId);
                const eff =
                  move.category === 'status' || !selectedEnemySp
                    ? null
                    : getTypeEffectiveness(move.type, selectedEnemySp.types);
                const badge = getEffectivenessBadge(eff);
                const palette = PM_MOVE_PALETTE[move.type] ?? PM_MOVE_PALETTE.Normal!;
                const effText =
                  badge.tier === 'status'
                    ? '状态'
                    : badge.tier === 'immune'
                      ? '没有效果'
                      : badge.tier === 'resist'
                        ? '效果不好'
                        : badge.tier === 'super' || badge.tier === 'ultra'
                          ? badge.tier === 'ultra'
                            ? '效果超绝佳'
                            : '效果绝佳'
                          : '有效果';

                return (
                  <button
                    key={slot.moveId + '_' + idx}
                    type="button"
                    class={'pm-move-capsule eff-' + badge.tier}
                    disabled={isBusy || slot.currentPp <= 0}
                    style={
                      {
                        '--mv-top': palette.top,
                        '--mv-bottom': palette.bottom,
                        '--mv-border': palette.border,
                      } as Record<string, string>
                    }
                    onClick={() => {
                      playUiSelect();
                      onUseMove(slot.moveId);
                    }}
                  >
                    <span class="pm-move-top">
                      <span class="pm-move-pp">
                        PP: {slot.currentPp} / {slot.maxPp}
                      </span>
                      <span class="pm-move-name">{move.cnName}</span>
                    </span>
                    <span class="pm-move-type">{POKEMON_TYPE_CN[move.type]}</span>
                    <span class="pm-move-eff-strip">{effText}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              class="pm-circle-back"
              disabled={isBusy}
              onClick={() => switchView('root')}
              aria-label="返回指令"
              title="返回指令"
            >
              ←
            </button>
          </div>
        )}

        {view === 'bag' && (
          <div class="nds-subview-wrap">
            <div class="nds-subview-bar">
              <button
                type="button"
                class="nds-back-btn pm-circle-back pm-circle-back-inline"
                disabled={isBusy}
                onClick={() => switchView('root')}
              >
                ←
              </button>
              <span class="nds-subview-title">精灵球与战术背包</span>
            </div>

            <div class="nds-bag-scroll">
              {ballIds.length === 0 && medicineIds.length === 0 && !hasSmokeBomb && !hasEjectButton ? (
                <div class="nds-empty-note">背包内暂无精灵球或可用战斗道具。</div>
              ) : (
                <div class="nds-bag-grid">
                  {ballIds.map((id) => {
                    const def = ITEMS_BY_ID[id] ?? getItemDefSafe(id);
                    const count = itemCounts.get(id) ?? 0;
                    const estRate =
                      selectedEnemy && selectedEnemySp
                        ? Math.round(
                            calcCatchProbability({
                              baseCatchRate: selectedEnemySp.baseCatchRate,
                              currentHp: selectedEnemy.pokemon.currentHp,
                              maxHp: selectedEnemy.pokemon.maxHp,
                              ballMult: id === 'master_ball' ? 255 : (def.ballMultiplier ?? 1),
                              status: selectedEnemy.pokemon.statusCondition,
                              isLegendaryBoss: selectedEnemy.isLegendaryBoss,
                              shieldBroken: selectedEnemy.bossShieldRemaining <= 0,
                            }) * 100,
                          )
                        : 0;
                    const shieldBlocked = Boolean(selectedEnemy && selectedEnemy.bossShieldRemaining > 0);
                    return (
                      <button
                        key={id}
                        type="button"
                        class="nds-bag-card ball-card"
                        disabled={isBusy}
                        onClick={() => {
                          playUiSelect();
                          onThrowBall(id);
                        }}
                      >
                        <img
                          src={getBattleItemSpriteUrl(id)}
                          alt={def.name}
                          class="bag-item-pixel-icon"
                        />
                        <div class="bag-card-body">
                          <div class="bag-card-title">
                            <strong>{def.name}</strong>
                            <span class="bag-qty">×{count}</span>
                          </div>
                          <span class={`bag-card-sub ${shieldBlocked ? 'warn' : 'catch'}`}>
                            {shieldBlocked ? '需先破盾再捕获' : `预估捕获率 ${estRate}%`}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {medicineIds.map((id) => {
                    const def = getItemDefSafe(id);
                    const count = itemCounts.get(id) ?? 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        class="nds-bag-card med-card"
                        disabled={isBusy}
                        onClick={() => {
                          playUiSelect();
                          onUseItem(id);
                        }}
                      >
                        <img
                          src={getBattleItemSpriteUrl(id)}
                          alt={def.name}
                          class="bag-item-pixel-icon"
                        />
                        <div class="bag-card-body">
                          <div class="bag-card-title">
                            <strong>{def.name}</strong>
                            <span class="bag-qty">×{count}</span>
                          </div>
                          <span class="bag-card-sub">
                            {def.healAmount ? `回复 ${def.healAmount} HP` : '解除异常状态'}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {hasSmokeBomb && (
                    <button
                      type="button"
                      class="nds-bag-card tactical-card"
                      disabled={isBusy}
                      onClick={() => {
                        playUiSelect();
                        onUseItem('smoke_bomb');
                      }}
                    >
                      <img
                        src={getBattleItemSpriteUrl('smoke_bomb')}
                        alt="烟雾弹"
                        class="bag-item-pixel-icon"
                      />
                      <div class="bag-card-body">
                        <div class="bag-card-title">
                          <strong>烟雾弹</strong>
                          <span class="bag-qty">×{itemCounts.get('smoke_bomb')}</span>
                        </div>
                        <span class="bag-card-sub">强行脱离 Boss 战</span>
                      </div>
                    </button>
                  )}

                  {hasEjectButton && (
                    <button
                      type="button"
                      class="nds-bag-card tactical-card"
                      disabled={isBusy}
                      onClick={() => {
                        playUiSelect();
                        onUseItem('eject_button');
                      }}
                    >
                      <img
                        src={getBattleItemSpriteUrl('eject_button')}
                        alt="逃脱按键"
                        class="bag-item-pixel-icon"
                      />
                      <div class="bag-card-body">
                        <div class="bag-card-title">
                          <strong>逃脱按键</strong>
                          <span class="bag-qty">×{itemCounts.get('eject_button')}</span>
                        </div>
                        <span class="bag-card-sub">立刻脱战撤离</span>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'party' && (
          <div class="nds-subview-wrap">
            <div class="nds-subview-bar">
              <button
                type="button"
                class="nds-back-btn pm-circle-back pm-circle-back-inline"
                disabled={isBusy}
                onClick={() => switchView('root')}
              >
                ←
              </button>
              <span class="nds-subview-title">切换出战宝可梦</span>
            </div>
            <div class="nds-party-grid">
              {party.map((mon, idx) => {
                const sp = getSpeciesSafe(mon.dexId);
                const isCurrent = idx === activeSlotIndex;
                const isFainted = mon.currentHp <= 0;
                const ratio = mon.maxHp > 0 ? mon.currentHp / mon.maxHp : 0;
                const perfectIvs = countPerfectIvs(mon.ivs);
                return (
                  <button
                    key={mon.instanceId}
                    type="button"
                    class={`nds-party-card ${isCurrent ? 'current' : ''} ${isFainted ? 'fainted' : ''}`}
                    disabled={isBusy || isCurrent || isFainted}
                    onClick={() => {
                      playUiSelect();
                      onSwitchMon(idx);
                    }}
                  >
                    <div class="party-card-head">
                      <strong>{mon.nickname || sp.cnName}</strong>
                      <span class="party-card-meta">
                        {perfectIvs > 0 && <span class="nds-iv-tag">{perfectIvs}V</span>}
                        <span>Lv.{mon.level}</span>
                      </span>
                    </div>
                    <div class="party-hp-track">
                      <div
                        class="party-hp-fill"
                        style={{
                          width: `${Math.round(ratio * 100)}%`,
                          background: ratio > 0.5 ? '#3eb867' : ratio > 0.2 ? '#dfad33' : '#d64545',
                        }}
                      />
                    </div>
                    <div class="party-card-foot">
                      <span>HP {mon.currentHp}/{mon.maxHp}</span>
                      <span>{isCurrent ? '出战中' : isFainted ? '濒死' : '点击换上'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
