import { useEffect, useState } from 'preact/hooks';
import {
  COMMAND_COUNTDOWN_MS,
  ITEMS_BY_ID,
  POKEMON_TYPE_CN,
  calcCatchProbability,
  getMove,
  getTypeEffectiveness,
  type BattleCombatant,
  type PokemonType,
  type StatusCondition,
} from '../core';
import {
  getBattleSpriteUrls,
  getItemDefSafe,
  getSpeciesSafe,
} from '../game/state/coreAdapter';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';

type CmdTab = 'fight' | 'ball' | 'item' | 'switch';

const TYPE_COLORS: Record<PokemonType, string> = {
  Normal: '#a8a77a',
  Fire: '#ee8130',
  Water: '#6390f0',
  Grass: '#7ac74c',
  Electric: '#f7d02c',
  Ice: '#96d9d6',
  Fighting: '#c22e28',
  Poison: '#a33ea1',
  Ground: '#e2bf65',
  Flying: '#a98ff3',
  Psychic: '#f95587',
  Bug: '#a6b91a',
  Rock: '#b6a136',
  Ghost: '#735797',
  Dragon: '#6f35fc',
};

const STATUS_BADGE: Record<StatusCondition, { text: string; bg: string } | null> = {
  none: null,
  poison: { text: '中毒', bg: '#9333ea' },
  paralysis: { text: '麻痹', bg: '#ca8a04' },
  burn: { text: '灼伤', bg: '#dc2626' },
  sleep: { text: '睡眠', bg: '#475569' },
  freeze: { text: '冰冻', bg: '#0284c7' },
};

function hpBarColor(ratio: number): string {
  if (ratio > 0.5) return '#22c55e';
  if (ratio > 0.2) return '#eab308';
  return '#ef4444';
}

function PokemonSprite({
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
  const urls = getBattleSpriteUrls(dexId, side, isShiny);
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setStage(0);
  }, [dexId, side, isShiny]);

  const src = stage === 0 ? urls.animated : stage === 1 ? urls.staticPng : urls.localFallback;
  return (
    <img
      src={src}
      alt={alt}
      class={className ?? 'battle-sprite-img'}
      onError={() => {
        if (stage < 2) setStage((s) => (s + 1) as 0 | 1 | 2);
      }}
    />
  );
}

export function BattleOverlay({ st }: { st: UIStateSnapshot }) {
  const session = st.activeBattle;
  const req = st.activeEncounter;
  const [tab, setTab] = useState<CmdTab>('fight');
  const [remainingMs, setRemainingMs] = useState<number>(COMMAND_COUNTDOWN_MS);

  const turnNum = session?.state.turn ?? 1;
  const isEnded = session?.state.phase === 'ENDED';

  // 20s simultaneous command countdown (solo resolves immediately on click; auto-moves at 0)
  useEffect(() => {
    if (!session || isEnded) return;
    setRemainingMs(COMMAND_COUNTDOWN_MS);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, COMMAND_COUNTDOWN_MS - (Date.now() - started));
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        const slot = session.players['player_local'];
        const activeMon = slot?.party[slot.activeSlotIndex];
        const firstMove = activeMon?.moves.find((m) => m && m.currentPp > 0)?.moveId;
        gameStore.submitPlayerBattleCommand({ type: 'move', moveId: firstMove });
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [session?.state.battleId, turnNum, isEnded]);

  if (!session || !req) return null;

  const playerSlot = session.players['player_local'];
  const activeMon = playerSlot?.party[playerSlot.activeSlotIndex];
  const activeSp = activeMon ? getSpeciesSafe(activeMon.dexId) : null;

  const enemies: BattleCombatant[] = session.state.enemyEntityIds
    .map((id) => session.enemies[id])
    .filter((e): e is BattleCombatant => Boolean(e));

  const selectedEnemy =
    enemies.find((e) => e.entityId === st.battleSelectedEnemyId && !e.fainted && !e.capturedByPlayerId) ??
    enemies.find((e) => !e.fainted && !e.capturedByPlayerId) ??
    enemies[0];

  const selectedEnemySp = selectedEnemy ? getSpeciesSafe(selectedEnemy.pokemon.dexId) : null;

  // Gather available balls & items from current raid bag + safe pocket
  const allInv = [...st.bagItems, ...st.safePocketItems];
  const itemCounts = new Map<string, number>();
  for (const it of allInv) {
    itemCounts.set(it.itemId, (itemCounts.get(it.itemId) ?? 0) + it.quantity);
  }

  const ballIds = ['poke_ball', 'great_ball', 'ultra_ball', 'heavy_ball', 'timer_ball', 'master_ball'].filter(
    (id) => (itemCounts.get(id) ?? 0) > 0,
  );
  const bagItemIds = ['oran_berry', 'potion', 'super_potion', 'full_restore', 'antidote', 'paralyze_heal'].filter(
    (id) => (itemCounts.get(id) ?? 0) > 0,
  );
  const hasSmokeBomb = (itemCounts.get('smoke_bomb') ?? 0) > 0;
  const hasEjectButton = (itemCounts.get('eject_button') ?? 0) > 0;

  const countdownPct = Math.round((remainingMs / COMMAND_COUNTDOWN_MS) * 100);
  const recentLogs = session.logs.slice(-6).reverse();

  return (
    <div class="modal-backdrop battle-backdrop">
      <div class="battle-shell">
        {/* Top Header */}
        <div class="battle-topbar">
          <div class="battle-title-group">
            <span class="badge-pill">{session.state.coopScale}</span>
            <span class="battle-zone-tag">
              {req.isBoss ? '👑 传说神兽战' : req.isElite ? '⚡ 精英遭遇战' : '🌿 野外遭遇战'} · {req.zoneName}
            </span>
            <span class="battle-turn-pill">第 {session.state.turn} 回合</span>
          </div>
          {!isEnded && (
            <div class="battle-timer-wrap" title="同时选招倒计时（单机选完即刻结算）">
              <div class="battle-timer-bar">
                <div class="battle-timer-fill" style={{ width: `${countdownPct}%` }} />
              </div>
              <span class="battle-timer-sec">{Math.ceil(remainingMs / 1000)}s</span>
            </div>
          )}
        </div>

        {/* NDS Pixel Battle Stage */}
        <div class="battle-stage">
          {/* Enemies Row (supports 1v1 ~ 4v4 target click) */}
          <div class="battle-enemies-row">
            {enemies.map((en) => {
              const sp = getSpeciesSafe(en.pokemon.dexId);
              const hpRatio = en.pokemon.maxHp > 0 ? en.pokemon.currentHp / en.pokemon.maxHp : 0;
              const isSelected = selectedEnemy?.entityId === en.entityId;
              const isDead = en.fainted || Boolean(en.capturedByPlayerId);
              const stBadge = STATUS_BADGE[en.pokemon.statusCondition];
              return (
                <button
                  key={en.entityId}
                  type="button"
                  class={`enemy-card ${isSelected ? 'selected' : ''} ${isDead ? 'dead' : ''}`}
                  onClick={() => !isDead && gameStore.selectBattleTarget(en.entityId)}
                >
                  <div class="combatant-hud">
                    <div class="combatant-name-row">
                      <strong>
                        {en.isLegendaryBoss ? '👑 ' : en.isLeader ? '★ ' : ''}
                        {sp.cnName}
                      </strong>
                      <span class="lv-tag">Lv.{en.pokemon.level}</span>
                    </div>
                    <div class="type-row">
                      {sp.types.map((t) => (
                        <span key={t} class="type-pill" style={{ background: TYPE_COLORS[t] }}>
                          {POKEMON_TYPE_CN[t]}
                        </span>
                      ))}
                      {stBadge && (
                        <span class="type-pill" style={{ background: stBadge.bg }}>
                          {stBadge.text}
                        </span>
                      )}
                      {en.capturedByPlayerId && <span class="type-pill" style={{ background: '#10b981' }}>已收服</span>}
                    </div>
                    <div class="nds-hp-track">
                      <div
                        class="nds-hp-fill"
                        style={{ width: `${Math.max(0, Math.min(100, hpRatio * 100))}%`, background: hpBarColor(hpRatio) }}
                      />
                    </div>
                    <div class="hp-num">
                      HP {en.pokemon.currentHp}/{en.pokemon.maxHp}
                    </div>
                    {en.isLegendaryBoss && en.bossShieldRemaining > 0 && (
                      <div class="boss-shield-bar">
                        🛡️ 神兽护盾：{en.bossShieldRemaining}/{en.bossShieldMaxPoints}
                      </div>
                    )}
                  </div>
                  <div class="sprite-platform enemy-platform">
                    <PokemonSprite
                      dexId={en.pokemon.dexId}
                      side="front"
                      isShiny={en.pokemon.isShiny}
                      alt={sp.cnName}
                      className="battle-sprite-img enemy-sprite"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Player Active Pokémon Row */}
          {activeMon && activeSp && (
            <div class="battle-player-row">
              <div class="sprite-platform player-platform">
                <PokemonSprite
                  dexId={activeMon.dexId}
                  side="back"
                  isShiny={activeMon.isShiny}
                  alt={activeSp.cnName}
                  className="battle-sprite-img player-sprite"
                />
              </div>
              <div class="player-hud-card">
                <div class="combatant-name-row">
                  <strong>{activeMon.nickname || activeSp.cnName}</strong>
                  <span class="lv-tag">Lv.{activeMon.level}</span>
                </div>
                <div class="type-row">
                  {activeSp.types.map((t) => (
                    <span key={t} class="type-pill" style={{ background: TYPE_COLORS[t] }}>
                      {POKEMON_TYPE_CN[t]}
                    </span>
                  ))}
                  {STATUS_BADGE[activeMon.statusCondition] && (
                    <span
                      class="type-pill"
                      style={{ background: STATUS_BADGE[activeMon.statusCondition]!.bg }}
                    >
                      {STATUS_BADGE[activeMon.statusCondition]!.text}
                    </span>
                  )}
                </div>
                <div class="nds-hp-track">
                  <div
                    class="nds-hp-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, (activeMon.currentHp / Math.max(1, activeMon.maxHp)) * 100))}%`,
                      background: hpBarColor(activeMon.currentHp / Math.max(1, activeMon.maxHp)),
                    }}
                  />
                </div>
                <div class="hp-num-row">
                  <span>
                    HP {activeMon.currentHp}/{activeMon.maxHp}
                  </span>
                  <span class="party-dots">
                    {playerSlot.party.map((m, idx) => (
                      <span
                        key={m.instanceId}
                        class={`party-dot ${m.currentHp > 0 ? 'alive' : 'fainted'} ${idx === playerSlot.activeSlotIndex ? 'active' : ''}`}
                        title={`${getSpeciesSafe(m.dexId).cnName} (${m.currentHp}/${m.maxHp})`}
                      />
                    ))}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Battle Log Strip */}
        <div class="battle-log-box">
          {recentLogs.length === 0 ? (
            <div class="battle-log-line">遭遇了 {req.cnName}！请选择招式、投球或战术道具。</div>
          ) : (
            recentLogs.map((l, i) => (
              <div key={`${l.turn}_${i}`} class="battle-log-line">
                <span class="log-turn">[T{l.turn}]</span> {l.detail}
              </div>
            ))
          )}
        </div>

        {/* Post-Battle Summary OR Command Deck */}
        {st.battlePostSummary ? (
          <div class="battle-summary-card">
            <h4>{st.battlePostSummary.title}</h4>
            <ul class="summary-list">
              {st.battlePostSummary.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
            {st.battlePostSummary.lootDrops && st.battlePostSummary.lootDrops.length > 0 && (
              <div class="summary-drops">
                战利品：
                {st.battlePostSummary.lootDrops.map((d) => (
                  <span key={d.itemId} class="drop-chip">
                    {d.name} ×{d.quantity}
                  </span>
                ))}
              </div>
            )}
            <button class="btn-primary full-width" onClick={() => gameStore.closeBattleOverlay()}>
              {st.battlePostSummary.outcome === 'wiped_out' ? '返回藏身处宝可梦中心' : '继续探索翠叶林湾'}
            </button>
          </div>
        ) : (
          <div class="battle-cmd-deck">
            <div class="battle-cmd-tabs">
              <button class={`cmd-tab ${tab === 'fight' ? 'active' : ''}`} onClick={() => setTab('fight')}>
                ⚔️ 招式
              </button>
              <button class={`cmd-tab ${tab === 'ball' ? 'active' : ''}`} onClick={() => setTab('ball')}>
                🔴 投球 ({ballIds.reduce((a, id) => a + (itemCounts.get(id) ?? 0), 0)})
              </button>
              <button class={`cmd-tab ${tab === 'item' ? 'active' : ''}`} onClick={() => setTab('item')}>
                💊 道具 ({bagItemIds.length})
              </button>
              <button class={`cmd-tab ${tab === 'switch' ? 'active' : ''}`} onClick={() => setTab('switch')}>
                🔄 换宠 / 逃跑
              </button>
            </div>

            {tab === 'fight' && activeMon && (
              <div class="moves-grid">
                {activeMon.moves.map((slot, idx) => {
                  if (!slot) return null;
                  const move = getMove(slot.moveId);
                  const eff =
                    move.category === 'status' || !selectedEnemySp
                      ? null
                      : getTypeEffectiveness(move.type, selectedEnemySp.types);
                  const effLabel =
                    eff === null
                      ? '变化'
                      : eff === 0
                        ? '无效 0×'
                        : eff >= 2
                          ? `效果绝佳 ${eff}×`
                          : eff < 1
                            ? `效果不好 ${eff}×`
                            : '普通 1×';
                  const effClass =
                    eff === null
                      ? 'eff-status'
                      : eff === 0
                        ? 'eff-zero'
                        : eff >= 2
                          ? 'eff-super'
                          : eff < 1
                            ? 'eff-resist'
                            : 'eff-neutral';
                  return (
                    <button
                      key={`${slot.moveId}_${idx}`}
                      class="move-btn"
                      disabled={slot.currentPp <= 0}
                      onClick={() =>
                        gameStore.submitPlayerBattleCommand({
                          type: 'move',
                          moveId: slot.moveId,
                          targetEnemyId: selectedEnemy?.entityId,
                        })
                      }
                    >
                      <div class="move-btn-top">
                        <strong>{move.cnName}</strong>
                        <span class="type-pill" style={{ background: TYPE_COLORS[move.type] }}>
                          {POKEMON_TYPE_CN[move.type]}
                        </span>
                      </div>
                      <div class="move-btn-bottom">
                        <span>
                          威力 {move.power || '—'} · PP {slot.currentPp}/{slot.maxPp}
                        </span>
                        <span class={`eff-badge ${effClass}`}>{effLabel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'ball' && (
              <div class="battle-list-grid">
                {ballIds.length === 0 ? (
                  <div class="empty-tip">背包内已无精灵球！请回家园工坊合成或向商人购买。</div>
                ) : (
                  ballIds.map((id) => {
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
                    return (
                      <button
                        key={id}
                        class="battle-item-btn"
                        onClick={() =>
                          gameStore.submitPlayerBattleCommand({
                            type: 'throw_ball',
                            itemId: id,
                            targetEnemyId: selectedEnemy?.entityId,
                          })
                        }
                      >
                        <div>
                          <strong>{def.name}</strong> ×{count}
                        </div>
                        <span class="catch-est">
                          {selectedEnemy && selectedEnemy.bossShieldRemaining > 0
                            ? '需先破盾'
                            : `预估捕获率 ${estRate}%`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'item' && (
              <div class="battle-list-grid">
                {bagItemIds.length === 0 && !hasSmokeBomb && !hasEjectButton ? (
                  <div class="empty-tip">暂无可用回复道具或战术道具。</div>
                ) : (
                  <>
                    {bagItemIds.map((id) => {
                      const def = getItemDefSafe(id);
                      const count = itemCounts.get(id) ?? 0;
                      return (
                        <button
                          key={id}
                          class="battle-item-btn"
                          onClick={() =>
                            gameStore.submitPlayerBattleCommand({
                              type: 'use_item',
                              itemId: id,
                            })
                          }
                        >
                          <div>
                            <strong>{def.name}</strong> ×{count}
                          </div>
                          <span class="item-sub">{def.description.slice(0, 18)}</span>
                        </button>
                      );
                    })}
                    {hasSmokeBomb && (
                      <button
                        class="battle-item-btn tactical"
                        onClick={() => gameStore.submitPlayerBattleCommand({ type: 'smoke_bomb', itemId: 'smoke_bomb' })}
                      >
                        <div>
                          <strong>战术烟雾弹</strong> ×{itemCounts.get('smoke_bomb')}
                        </div>
                        <span class="item-sub">Boss 战强制全队脱战</span>
                      </button>
                    )}
                    {hasEjectButton && (
                      <button
                        class="battle-item-btn tactical"
                        onClick={() =>
                          gameStore.submitPlayerBattleCommand({ type: 'eject_button', itemId: 'eject_button' })
                        }
                      >
                        <div>
                          <strong>逃脱按键</strong> ×{itemCounts.get('eject_button')}
                        </div>
                        <span class="item-sub">单人强制脱战</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === 'switch' && playerSlot && (
              <div class="battle-switch-wrap">
                <div class="battle-list-grid">
                  {playerSlot.party.map((mon, idx) => {
                    const sp = getSpeciesSafe(mon.dexId);
                    const isCurrent = idx === playerSlot.activeSlotIndex;
                    return (
                      <button
                        key={mon.instanceId}
                        class={`battle-item-btn ${isCurrent ? 'active-slot' : ''}`}
                        disabled={isCurrent || mon.currentHp <= 0}
                        onClick={() =>
                          gameStore.submitPlayerBattleCommand({
                            type: 'switch',
                            switchToSlotIndex: idx,
                          })
                        }
                      >
                        <div>
                          <strong>
                            {mon.nickname || sp.cnName} Lv.{mon.level}
                          </strong>
                        </div>
                        <span class="item-sub">
                          HP {mon.currentHp}/{mon.maxHp}{' '}
                          {isCurrent ? '(出战中)' : mon.currentHp <= 0 ? '(濒死)' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  class="btn-danger full-width"
                  onClick={() => gameStore.submitPlayerBattleCommand({ type: 'escape' })}
                >
                  🏃 尝试逃离战斗 {req.isBoss ? '（传说 Boss 需用烟雾弹/逃脱按键）' : ''}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
