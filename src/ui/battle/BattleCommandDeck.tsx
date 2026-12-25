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
  BATTLE_TYPE_COLORS,
  countPerfectIvs,
  getBattleItemSpriteUrl,
  getEffectivenessBadge,
} from './battleAssets';
import { playUiSelect } from './battleAudio';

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

function categoryTag(cat: string): { text: string; cls: string } {
  if (cat === 'physical') return { text: '物理', cls: 'cat-phys' };
  if (cat === 'special') return { text: '特殊', cls: 'cat-spec' };
  return { text: '变化', cls: 'cat-stat' };
}

export function BattleCommandDeck({
  view,
  onChangeView,
  isBusy,
  isBoss,
  encounterName,
  activeMon,
  party,
  activeSlotIndex,
  selectedEnemy,
  itemCounts,
  recentLogs,
  narrationOverride,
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
  const totalBalls = ballIds.reduce((acc, id) => acc + (itemCounts.get(id) ?? 0), 0);

  const primaryLine =
    narrationOverride ??
    recentLogs[0]?.detail ??
    `遭遇了野生的 ${encounterName}！请选择接下来的行动。`;
  const secondaryLine = recentLogs.length > 1 && !narrationOverride ? recentLogs[1]?.detail : null;

  const switchView = (next: CommandView) => {
    playUiSelect();
    onChangeView(next);
  };

  if (postSummary) {
    return (
      <div class="battle-deck-shell">
        <div class="cream-dialogue-box summary-dialogue">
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
    <div class="battle-deck-shell">
      {/* High-definition Warm Cream Rounded Pixel-Bordered Dialogue Box (pokecamps.com style) */}
      <div class="cream-dialogue-box" role="status" aria-live="polite">
        <div class="dialogue-main-row">
          <span class="dialogue-diamond">◆</span>
          <p class="dialogue-primary-text">{primaryLine}</p>
        </div>
        {secondaryLine && <p class="dialogue-secondary-text">{secondaryLine}</p>}
      </div>

      {/* Bottom Command Panel */}
      <div class="nds-command-panel">
        {view === 'root' && (
          <div class="nds-root-grid">
            <button
              type="button"
              class="nds-cmd-btn cmd-fight"
              disabled={isBusy}
              onClick={() => switchView('fight')}
            >
              <span class="cmd-icon">⚔️</span>
              <span class="cmd-label">战斗</span>
              <span class="cmd-sub">招式对决</span>
            </button>

            <button
              type="button"
              class="nds-cmd-btn cmd-bag"
              disabled={isBusy}
              onClick={() => switchView('bag')}
            >
              <span class="cmd-icon">🎒</span>
              <span class="cmd-label">背包</span>
              <span class="cmd-sub">球 {totalBalls} · 道具 {medicineIds.length}</span>
            </button>

            <button
              type="button"
              class="nds-cmd-btn cmd-party"
              disabled={isBusy}
              onClick={() => switchView('party')}
            >
              <span class="cmd-icon">🔄</span>
              <span class="cmd-label">宝可梦</span>
              <span class="cmd-sub">切换出战</span>
            </button>

            <button
              type="button"
              class="nds-cmd-btn cmd-flee"
              disabled={isBusy}
              onClick={() => {
                playUiSelect();
                onEscape();
              }}
            >
              <span class="cmd-icon">🏃</span>
              <span class="cmd-label">逃跑</span>
              <span class="cmd-sub">{isBoss ? '需脱战道具' : '脱离战斗'}</span>
            </button>
          </div>
        )}

        {view === 'fight' && activeMon && (
          <div class="nds-subview-wrap">
            <div class="nds-subview-bar">
              <button
                type="button"
                class="nds-back-btn"
                disabled={isBusy}
                onClick={() => switchView('root')}
              >
                ← 指令
              </button>
              <span class="nds-subview-title">
                选择招式{selectedEnemySp ? ` · 目标：${selectedEnemySp.cnName}` : ''}
              </span>
            </div>
            <div class="nds-moves-grid">
              {activeMon.moves.map((slot, idx) => {
                if (!slot) return null;
                const move = getMove(slot.moveId);
                const eff =
                  move.category === 'status' || !selectedEnemySp
                    ? null
                    : getTypeEffectiveness(move.type, selectedEnemySp.types);
                const badge = getEffectivenessBadge(eff);
                const cat = categoryTag(move.category);
                const typeColor = BATTLE_TYPE_COLORS[move.type];

                return (
                  <button
                    key={`${slot.moveId}_${idx}`}
                    type="button"
                    class="nds-move-card"
                    disabled={isBusy || slot.currentPp <= 0}
                    style={{ '--move-accent': typeColor } as Record<string, string>}
                    onClick={() => {
                      playUiSelect();
                      onUseMove(slot.moveId);
                    }}
                  >
                    <div class="move-card-top">
                      <span class="move-card-name">{move.cnName}</span>
                      <span class="move-type-badge" style={{ background: typeColor }}>
                        {POKEMON_TYPE_CN[move.type]}
                      </span>
                    </div>
                    <div class="move-card-bottom">
                      <span class="move-stats-meta">
                        <span class={`move-cat-tag ${cat.cls}`}>{cat.text}</span>
                        <span>威 {move.power || '—'}</span>
                        <span>PP {slot.currentPp}/{slot.maxPp}</span>
                      </span>
                      <span class={`move-eff-pill eff-${badge.tier}`}>{badge.shortLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {view === 'bag' && (
          <div class="nds-subview-wrap">
            <div class="nds-subview-bar">
              <button
                type="button"
                class="nds-back-btn"
                disabled={isBusy}
                onClick={() => switchView('root')}
              >
                ← 指令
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
                class="nds-back-btn"
                disabled={isBusy}
                onClick={() => switchView('root')}
              >
                ← 指令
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
