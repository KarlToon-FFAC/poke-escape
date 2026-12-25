import { battleSpriteRelPath } from './battle/battleAssets';
import { useEffect, useState } from 'preact/hooks';
import {
  getAudioSettings,
  playSfx,
  setBgmVolume,
  setSfxVolume,
  subscribeAudioSettings,
  toggleBgm,
  toggleSfx,
  type AudioSettings,
} from '../audio/audioManager';
import {
  MERCHANTS_CATALOG,
  POKEMON_TYPE_CN,
  WORKSHOP_RECIPES,
  calcHideoutComfort,
  calcStats,
  countItemInPlacements,
  countPerfectIVs,
  evaluateCraftingBonus,
  getActivePerfectTraits,
  getAssignedWorkerIds,
  getFacilityLevel,
  getFacilityWorkerCapacity,
  getMerchantTrustLevel,
  getWorkerFacility,
  type HideoutFacilityId,
  type HideoutMerchantId,
  type PokemonInstance,
  type StatKey,
  getMove,
  isPokemonAssignedAsWorker,
} from '../core';
import {
  WORKER_FACILITY_LABELS,
  getItemDefSafe,
  getSpeciesSafe,
  type WorkerFacilityId,
} from '../game/state/coreAdapter';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';
import { HIDEOUT_CATALOG_BY_ID } from '../game/state/hideoutCatalog';

function WorkerAssignmentPanel({
  st,
  facilityId,
}: {
  st: UIStateSnapshot;
  facilityId: WorkerFacilityId;
}) {
  const hideout = st.save.payload.hideout;
  const level = getFacilityLevel(hideout, facilityId);
  const cap = getFacilityWorkerCapacity(facilityId, level);
  const assignedIds = getAssignedWorkerIds(hideout, facilityId);
  const allMons = [...st.save.payload.pcBox, ...st.save.payload.party];
  const partyIdSet = new Set(st.save.payload.party.map((m) => m.instanceId));
  const label = WORKER_FACILITY_LABELS[facilityId];

  return (
    <div class="worker-panel">
      <div class="worker-panel-head">
        <strong>🐾 {label.title}（帕鲁式派驻）</strong>
        <span class="badge-pill">
          驻场槽位 {assignedIds.length}/{cap}（Lv.{level}）
        </span>
      </div>
      <div class="worker-hint">
        派驻后的宝可梦会在藏身处对应建筑门口巡逻干活！注意：出征队伍中的宝可梦若被派驻，出征前需先撤回。
      </div>
      <div class="worker-grid">
        {allMons.map((mon) => {
          const sp = getSpeciesSafe(mon.dexId);
          const vCount = countPerfectIVs(mon.ivs);
          const curFac = getWorkerFacility(hideout, mon.instanceId);
          const isHere = curFac === facilityId;
          const isOther = curFac !== null && curFac !== facilityId;
          const inParty = partyIdSet.has(mon.instanceId);

          return (
            <div key={mon.instanceId} class={`worker-card ${isHere ? 'assigned' : ''}`}>
              <div class="worker-card-info">
                <strong>
                  {mon.nickname || sp.cnName} <small>Lv.{mon.level}</small>
                </strong>
                <div class="worker-tags">
                  <span class="mini-tag">{sp.types.map((t) => POKEMON_TYPE_CN[t]).join('/')}</span>
                  <span class="mini-tag iv">{vCount}V</span>
                  {inParty && <span class="mini-tag warn">在出征队</span>}
                  {isHere && <span class="mini-tag ok">{label.bubble}</span>}
                  {isOther && <span class="mini-tag">驻场他处</span>}
                </div>
              </div>
              {isHere ? (
                <button
                  class="btn-sm danger"
                  onClick={() => gameStore.unassignWorker(facilityId, mon.instanceId)}
                >
                  撤回
                </button>
              ) : (
                <button
                  class="btn-sm primary"
                  disabled={assignedIds.length >= cap || isOther}
                  onClick={() => gameStore.assignWorker(facilityId, mon.instanceId)}
                >
                  派驻
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


const PC_ICON_URL = (dexId: number) =>
  `${import.meta.env.BASE_URL ?? './'}assets/battle-sprites/${battleSpriteRelPath(dexId, 'icon', 'png')}`;
const PC_SPRITE_URL = (dexId: number) =>
  `${import.meta.env.BASE_URL ?? './'}assets/battle-sprites/${battleSpriteRelPath(dexId, 'front-static', 'png')}`;

function RanchPcBoxView({ st }: { st: UIStateSnapshot }) {
  const party = st.save.payload.party;
  const pcBox = st.save.payload.pcBox;
  const hideout = st.save.payload.hideout;

  const [selected, setSelected] = useState<{ source: 'party' | 'pc'; idx: number }>({
    source: 'party',
    idx: 0,
  });

  const activeMon =
    selected.source === 'party'
      ? party[selected.idx] ?? party[0]
      : pcBox[selected.idx] ?? party[0];
  const activeSource: 'party' | 'pc' =
    selected.source === 'pc' && pcBox[selected.idx] ? 'pc' : 'party';
  const activeIdx =
    activeSource === 'pc'
      ? selected.idx
      : Math.min(selected.idx, Math.max(0, party.length - 1));

  const sp = activeMon ? getSpeciesSafe(activeMon.dexId) : null;
  const activeStats = activeMon && sp ? calcStats(sp.baseStats, activeMon.ivs, activeMon.level, activeMon.evs, activeMon.nature).stats : null;
  const statRows: Array<{ label: string; val: number; iv: number; max: number; color: string }> =
    activeMon && activeStats
      ? [
          { label: 'HP', val: activeStats.hp, iv: activeMon.ivs.hp, max: 220, color: '#22c55e' },
          { label: '攻击', val: activeStats.atk, iv: activeMon.ivs.atk, max: 180, color: '#f97316' },
          { label: '防御', val: activeStats.def, iv: activeMon.ivs.def, max: 180, color: '#eab308' },
          { label: '特攻', val: activeStats.spa, iv: activeMon.ivs.spa, max: 180, color: '#3b82f6' },
          { label: '特防', val: activeStats.spd, iv: activeMon.ivs.spd, max: 180, color: '#14b8a6' },
          { label: '速度', val: activeStats.spe, iv: activeMon.ivs.spe, max: 180, color: '#ec4899' },
        ]
      : [];

  const totalBoxSlots = Math.max(18, Math.ceil((pcBox.length + 1) / 6) * 6);

  return (
    <div class="section-stack">
      {/* 1. Party Strip (6 slots) */}
      <div class="pc-section-box">
        <div class="pc-section-head">
          <span>🎒 出战队伍 ({party.length}/6)</span>
          <span class="sub-muted">点击查看能力与招式</span>
        </div>
        <div class="pc-party-grid">
          {party.map((mon, idx) => {
            const mSp = getSpeciesSafe(mon.dexId);
            const ratio = Math.max(0, Math.min(1, mon.currentHp / Math.max(1, mon.maxHp)));
            const isSel = activeSource === 'party' && activeIdx === idx;
            return (
              <button
                key={mon.instanceId}
                class={`pc-party-chip ${isSel ? 'selected' : ''}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  setSelected({ source: 'party', idx });
                }}
              >
                <img class="pc-mon-icon" src={PC_ICON_URL(mon.dexId)} alt={mSp.cnName} />
                <div class="pc-party-meta">
                  <div class="pc-party-name">
                    {idx === 0 && <span class="lead-badge">首发</span>}
                    {mon.nickname || mSp.cnName}
                  </div>
                  <div class="pc-party-sub">Lv.{mon.level} · {countPerfectIVs(mon.ivs)}V</div>
                  <div class="pc-hp-track">
                    <div class="pc-hp-fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Classic Grass-Texture Pokémon Box Grid (6 cols, 1:1 poke-ex Ref 3) */}
      <div class="pc-grass-box">
        <div class="pc-grass-header">
          <span>🌿 牧场盒子 · 翠叶草原 ({pcBox.length})</span>
          <span class="pc-grass-hint">🛠️=正在设施打工</span>
        </div>
        <div class="pc-grass-grid">
          {Array.from({ length: totalBoxSlots }).map((_, idx) => {
            const mon = pcBox[idx];
            if (!mon) {
              return <div key={idx} class="pc-grass-cell empty" />;
            }
            const mSp = getSpeciesSafe(mon.dexId);
            const working = isPokemonAssignedAsWorker(hideout, mon.instanceId);
            const isSel = activeSource === 'pc' && activeIdx === idx;
            return (
              <button
                key={mon.instanceId}
                class={`pc-grass-cell ${isSel ? 'selected' : ''}`}
                title={`${mon.nickname || mSp.cnName} Lv.${mon.level}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  setSelected({ source: 'pc', idx });
                }}
              >
                <img class="pc-mon-icon" src={PC_ICON_URL(mon.dexId)} alt={mSp.cnName} />
                <span class="pc-cell-lv">L{mon.level}</span>
                {working && <span class="pc-cell-work">🛠️</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Selected Pokémon Detail Card (Sprite + 6-Stat Bars + IVs + 2x2 Moves) */}
      {activeMon && sp && (
        <div class="pc-detail-card">
          <div class="pc-detail-top">
            <div class="pc-detail-portrait-wrap">
              <img class="pc-detail-portrait" src={PC_SPRITE_URL(activeMon.dexId)} alt={sp.cnName} />
            </div>
            <div class="pc-detail-info">
              <div class="pc-detail-title">
                <strong>{activeMon.nickname || sp.cnName}</strong>
                <span class="pc-lv-pill">Lv.{activeMon.level}</span>
                <span class="pc-iv-pill">{countPerfectIVs(activeMon.ivs)}V</span>
              </div>
              <div class="pc-type-row">
                {sp.types.map((t) => (
                  <span key={t} class="pc-type-badge">{POKEMON_TYPE_CN[t]}</span>
                ))}
                <span class="sub-muted">HP {activeMon.currentHp}/{activeMon.maxHp}</span>
              </div>
              <div class="pc-detail-actions">
                {activeSource === 'party' ? (
                  <>
                    {activeIdx > 0 && (
                      <button
                        class="btn-sm primary"
                        onClick={() => {
                          playSfx('ui_confirm');
                          gameStore.setLeadPokemon(activeIdx);
                          setSelected({ source: 'party', idx: 0 });
                        }}
                      >
                        ⭐ 设为首发
                      </button>
                    )}
                    <button
                      class="btn-sm"
                      disabled={party.length <= 1}
                      onClick={() => {
                        playSfx('bag_move');
                        gameStore.movePokemonToPc(activeIdx);
                        setSelected({ source: 'party', idx: 0 });
                      }}
                    >
                      📦 存入牧场
                    </button>
                  </>
                ) : (
                  <button
                    class="btn-sm primary"
                    disabled={party.length >= 6}
                    onClick={() => {
                      playSfx('bag_move');
                      gameStore.movePokemonToParty(activeIdx);
                      setSelected({ source: 'party', idx: Math.min(5, party.length) });
                    }}
                  >
                    ⚔️ 加入队伍
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 6-Stat Horizontal Bars */}
          <div class="pc-stats-list">
            {statRows.map((row) => (
              <div key={row.label} class="pc-stat-row">
                <span class="pc-stat-label">{row.label}</span>
                <div class="pc-stat-track">
                  <div
                    class="pc-stat-fill"
                    style={{
                      width: `${Math.min(100, Math.round((row.val / row.max) * 100))}%`,
                      background: row.color,
                    }}
                  />
                </div>
                <span class="pc-stat-val">{row.val}</span>
                <span class="pc-stat-iv">IV {row.iv}</span>
              </div>
            ))}
          </div>

          {/* 2x2 Move Cards */}
          <div class="pc-moves-grid">
            {activeMon.moves.filter((s): s is NonNullable<typeof s> => Boolean(s)).map((slot) => {
              const mv = getMove(slot.moveId);
              return (
                <div key={slot.moveId} class="pc-move-card">
                  <div class="pc-move-head">
                    <strong>{mv?.cnName ?? slot.moveId}</strong>
                    <span class="pc-move-type">{mv ? POKEMON_TYPE_CN[mv.type as keyof typeof POKEMON_TYPE_CN] : ''}</span>
                  </div>
                  <div class="pc-move-meta">
                    <span>威力 {mv?.power ?? '—'}</span>
                    <span>PP {slot.currentPp}/{slot.maxPp}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <WorkerAssignmentPanel st={st} facilityId="ranch_pc" />
      <div class="action-row">
        <button class="btn-secondary" onClick={() => gameStore.upgradeHideoutFacility('ranch_pc')}>
          ⬆️ 升级牧场电脑（解锁更多派驻槽位）
        </button>
      </div>
    </div>
  );
}

export function FacilityOrMerchantModal({ st }: { st: UIStateSnapshot }) {
  const modalId = st.activeFacilityModal;
  const [lockerTab, setLockerTab] = useState<'stash' | 'bag' | 'safePocket'>('stash');
  const [merchantTab, setMerchantTab] = useState<'buy' | 'sell'>('buy');
  const [selectedTrainId, setSelectedTrainId] = useState<string>(
    st.save.payload.party[0]?.instanceId ?? '',
  );

  if (!modalId) return null;

  const meta = HIDEOUT_CATALOG_BY_ID.get(modalId);
  const hideout = st.save.payload.hideout;
  const stash = st.save.payload.stash;
  const isMerchant = modalId.startsWith('merchant_');

  return (
    <div class="modal-backdrop" onClick={() => gameStore.openFacilityModal(null)}>
      <div class="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <div>
            <h3>{meta?.npcName ? `${meta.npcName} · ${meta.name}` : meta?.name ?? modalId}</h3>
            <div class="modal-sub">
              💰 金币：{st.credits} G {!isMerchant && `· 设施等级 Lv.${getFacilityLevel(hideout, modalId as HideoutFacilityId)}`}
            </div>
          </div>
          <button class="btn-close" onClick={() => gameStore.openFacilityModal(null)}>
            ✕
          </button>
        </div>

        <div class="modal-body">
          {/* 1. Pokémon Center */}
          {modalId === 'pokemon_center' && (
            <div class="section-stack">
              <p class="desc-text">免费恢复出战队伍所有宝可梦的 HP、异常状态与招式 PP。</p>
              <div class="party-list">
                {st.save.payload.party.map((mon) => {
                  const sp = getSpeciesSafe(mon.dexId);
                  return (
                    <div key={mon.instanceId} class="row-item">
                      <div>
                        <strong>
                          {mon.nickname || sp.cnName} Lv.{mon.level}
                        </strong>
                        <span class="sub-muted">
                          {' '}
                          · HP {mon.currentHp}/{mon.maxHp} · {mon.statusCondition === 'none' ? '健康' : mon.statusCondition}
                        </span>
                      </div>
                      <span class="mini-tag iv">{countPerfectIVs(mon.ivs)}V</span>
                    </div>
                  );
                })}
              </div>
              <div class="action-row">
                <button class="btn-primary" onClick={() => gameStore.healAtPokemonCenter()}>
                  ❤️ 全队满血 & PP 恢复
                </button>
                <button class="btn-secondary" onClick={() => gameStore.upgradeHideoutFacility('pokemon_center')}>
                  ⬆️ 升级设施
                </button>
                <button class="btn-secondary" onClick={() => gameStore.claimRescueStarter(16)}>
                  🆘 破产救助包
                </button>
              </div>
            </div>
          )}

          {/* 2. Ranch PC (1:1 poke-ex.lozumi.com Grass Box + Party + 6-Stat & 2x2 Moves) */}
          {modalId === 'ranch_pc' && <RanchPcBoxView st={st} />}

          {/* 3. Workshop (Palworld-Style Real Worker Crafting!) */}
          {modalId === 'workshop' && (
            <div class="section-stack">
              <WorkerAssignmentPanel st={st} facilityId="workshop" />

              <div class="action-row">
                <button class="btn-secondary" onClick={() => gameStore.upgradeHideoutFacility('workshop')}>
                  ⬆️ 升级工坊（当前 Lv.{getFacilityLevel(hideout, 'workshop')}，Lv.2/3 解锁神兽封印卡与更多派驻槽）
                </button>
              </div>

              <div class="recipes-list">
                {WORKSHOP_RECIPES.map((recipe) => {
                  const check = gameStore.checkRecipeCraftable(recipe.recipeId);
                  const workers = gameStore.getFacilityWorkers('workshop');
                  const bonus = evaluateCraftingBonus(recipe, workers);
                  const outDef = getItemDefSafe(recipe.outputItemId);
                  const hasGateFail = check.unmetWorkerRequirements.length > 0;

                  return (
                    <div key={recipe.recipeId} class={`recipe-card ${hasGateFail ? 'gated' : ''}`}>
                      <div class="recipe-top">
                        <div>
                          <strong>
                            {outDef.name} ×{recipe.outputQuantity}
                          </strong>
                          <span class="mini-tag">需工坊 Lv.{recipe.requiredWorkshopLevel}</span>
                          {bonus.workerCount > 0 && (
                            <span class="mini-tag ok">
                              品质：{bonus.qualityLabel} · 省料 {Math.round(bonus.materialSaveRate * 100)}% · 暴击 +1:{Math.round(bonus.extraYieldCritChance * 100)}%
                            </span>
                          )}
                        </div>
                        <button
                          class="btn-sm primary"
                          disabled={!check.ok}
                          onClick={() => gameStore.craftRecipeWithAssignedWorkers(recipe.recipeId)}
                        >
                          制作 ({recipe.goldCost} G)
                        </button>
                      </div>
                      <div class="recipe-desc">{recipe.description}</div>
                      <div class="recipe-mats">
                        {recipe.materials.map((m) => {
                          const owned = countItemInPlacements(stash, m.itemId);
                          const enough = owned >= m.quantity;
                          return (
                            <span key={m.itemId} class={`mat-chip ${enough ? 'ok' : 'lack'}`}>
                              {getItemDefSafe(m.itemId).name} {owned}/{m.quantity}
                            </span>
                          );
                        })}
                      </div>
                      {recipe.workerRequirement && (
                        <div class={`worker-gate-box ${hasGateFail ? 'fail' : 'pass'}`}>
                          {hasGateFail
                            ? `⚠️ 宝可梦助手门槛未满足：${check.unmetWorkerRequirements.join('；')}`
                            : `✅ 助手门槛已满足（${bonus.breakdown[0] ?? '已激活属性共鸣'}）`}
                        </div>
                      )}
                      {!check.ok && !hasGateFail && check.messages.length > 0 && (
                        <div class="recipe-err">{check.messages[0]}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Locker (Stash <-> Raid Bag <-> Safe Pocket) */}
          {modalId === 'locker' && (
            <div class="section-stack">
              <div class="sub-tabs">
                <button class={`sub-tab ${lockerTab === 'stash' ? 'active' : ''}`} onClick={() => setLockerTab('stash')}>
                  📦 藏身处仓库 ({stash.length})
                </button>
                <button class={`sub-tab ${lockerTab === 'bag' ? 'active' : ''}`} onClick={() => setLockerTab('bag')}>
                  🎒 出征背包 ({st.bagItems.length})
                </button>
                <button
                  class={`sub-tab ${lockerTab === 'safePocket' ? 'active' : ''}`}
                  onClick={() => setLockerTab('safePocket')}
                >
                  🔒 安全口袋 ({st.safePocketItems.length})
                </button>
              </div>
              <div class="items-scroll">
                {(lockerTab === 'stash' ? stash : lockerTab === 'bag' ? st.bagItems : st.safePocketItems).map((it) => {
                  const def = getItemDefSafe(it.itemId);
                  return (
                    <div key={it.uid} class="row-item">
                      <div>
                        <strong>
                          {def.name} ×{it.quantity}
                        </strong>
                        <span class="sub-muted"> · 积分 {def.score}</span>
                        {def.safePocketForbidden && <span class="mini-tag warn">禁入安全袋</span>}
                      </div>
                      <div class="btn-group">
                        {lockerTab !== 'stash' && (
                          <button class="btn-sm" onClick={() => gameStore.transferItem(lockerTab, 'stash', it.itemId, 1)}>
                            存仓库
                          </button>
                        )}
                        {lockerTab !== 'bag' && (
                          <button class="btn-sm primary" onClick={() => gameStore.transferItem(lockerTab, 'bag', it.itemId, 1)}>
                            带出征
                          </button>
                        )}
                        {lockerTab !== 'safePocket' && !def.safePocketForbidden && (
                          <button class="btn-sm" onClick={() => gameStore.transferItem(lockerTab, 'safePocket', it.itemId, 1)}>
                            入安全袋
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Training Ground */}
          {modalId === 'training_ground' && (
            <div class="section-stack">
              <div class="party-picker-row">
                {st.save.payload.party.map((mon) => {
                  const sp = getSpeciesSafe(mon.dexId);
                  return (
                    <button
                      key={mon.instanceId}
                      class={`chip-btn ${selectedTrainId === mon.instanceId ? 'active' : ''}`}
                      onClick={() => setSelectedTrainId(mon.instanceId)}
                    >
                      {mon.nickname || sp.cnName} Lv.{mon.level}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const mon: PokemonInstance | undefined =
                  st.save.payload.party.find((m) => m.instanceId === selectedTrainId) ?? st.save.payload.party[0];
                if (!mon) return null;
                const sp = getSpeciesSafe(mon.dexId);
                const { stats } = calcStats(sp.baseStats, mon.ivs, mon.level, mon.evs, mon.nature);
                const traits = getActivePerfectTraits(mon.ivs);
                const statKeys: Array<{ key: StatKey; label: string }> = [
                  { key: 'hp', label: 'HP' },
                  { key: 'atk', label: '物攻' },
                  { key: 'def', label: '物防' },
                  { key: 'spa', label: '特攻' },
                  { key: 'spd', label: '特防' },
                  { key: 'spe', label: '速度' },
                ];
                return (
                  <div class="train-box">
                    <div class="train-stats-grid">
                      {statKeys.map(({ key, label }) => (
                        <div key={key} class="stat-train-card">
                          <div>
                            <strong>{label}</strong>: {stats[key]} <small>(IV:{mon.ivs[key]} / EV:{mon.evs[key]})</small>
                          </div>
                          <button
                            class="btn-sm primary"
                            onClick={() => gameStore.trainPartyPokemon(mon.instanceId, key)}
                          >
                            特训 450G
                          </button>
                        </div>
                      ))}
                    </div>
                    {traits.length > 0 && (
                      <div class="traits-box">
                        ✨ 已激活 31-IV 满个体特性：{traits.map((t) => `${t.cnName}(${t.summary})`).join(' · ')}
                      </div>
                    )}
                  </div>
                );
              })()}
              <WorkerAssignmentPanel st={st} facilityId="training_ground" />
            </div>
          )}

          {/* 6. Intel Desk */}
          {modalId === 'intel_desk' && (
            <div class="section-stack">
              {(() => {
                const comfort = calcHideoutComfort(hideout);
                return (
                  <div class="info-banner">
                    🏡 藏身处舒适度：<strong>{comfort.totalComfort}</strong>（装饰 {comfort.decorCount} · 铺路 {comfort.pavingCount} · 传说雕像 {comfort.legendaryStatues.length}）· 历史最高撤离积分：<strong>{st.save.payload.extractionScoreBest}</strong>
                  </div>
                );
              })()}
              <div class="info-banner">
                <strong>🎮 方案 A 兽群缩放模拟（当前 {st.coopSimPlayers} 人小队 → {st.coopSimPlayers}v{st.coopSimPlayers}）</strong>
                <div class="btn-group" style={{ marginTop: '6px' }}>
                  {([1, 2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      class={`btn-sm ${st.coopSimPlayers === n ? 'primary' : ''}`}
                      onClick={() => gameStore.setCoopSimPlayers(n)}
                    >
                      {n}人 ({n}v{n})
                    </button>
                  ))}
                </div>
              </div>
              <div class="intel-list">
                <div class="row-item"><strong>1. 海岸湾码头 / 翠叶林道 (Lv.5–12)</strong><span>低危 · 适合搜刮木材/铁片/基础球</span></div>
                <div class="row-item"><strong>2. 高草草甸 / 清溪木桥区 (Lv.13–22)</strong><span>中危 · 冲浪捷径、高概率出产遗迹石板</span></div>
                <div class="row-item"><strong>3. 断崖高地 / 古老遗迹区 (Lv.23–35)</strong><span>高危 · 凯西/勇基拉/胡地出没、四神兽封印祭坛</span></div>
                <div class="row-item"><strong>👑 传说神兽房卡</strong><span>急冻鸟(冰羽封印石) / 闪电鸟(雷鸣密匙) / 火焰鸟(炽炎纹章) / 超梦(基因密钥)</span></div>
              </div>
            </div>
          )}

          {/* 7. 4 Merchants */}
          {isMerchant && (
            <div class="section-stack">
              {(() => {
                const mId = modalId as HideoutMerchantId;
                const cfg = MERCHANTS_CATALOG[mId];
                const trustPts = st.merchantTrust[mId] ?? 0;
                const trustLv = getMerchantTrustLevel(trustPts);
                return (
                  <>
                    <div class="info-banner">
                      🤝 <strong>{cfg.cnName}</strong>（{cfg.role}）· 信任度 Lv.{trustLv}（{trustPts} pts）
                    </div>
                    <div class="sub-tabs">
                      <button class={`sub-tab ${merchantTab === 'buy' ? 'active' : ''}`} onClick={() => setMerchantTab('buy')}>
                        🛒 购买商品
                      </button>
                      <button class={`sub-tab ${merchantTab === 'sell' ? 'active' : ''}`} onClick={() => setMerchantTab('sell')}>
                        💰 出售仓库战利品
                      </button>
                    </div>
                    {merchantTab === 'buy' ? (
                      <div class="items-scroll">
                        {cfg.stock.map((entry) => {
                          const def = getItemDefSafe(entry.itemId);
                          const locked = trustLv < entry.requiredTrustLevel;
                          return (
                            <div key={entry.itemId} class="row-item">
                              <div>
                                <strong>{def.name}</strong>
                                <span class="sub-muted"> · {def.description.slice(0, 26)}</span>
                                {locked && <span class="mini-tag warn">需信任 Lv.{entry.requiredTrustLevel}</span>}
                              </div>
                              <button
                                class="btn-sm primary"
                                disabled={locked || def.buyPrice === null || st.credits < def.buyPrice}
                                onClick={() => gameStore.buyMerchantItem(mId, entry.itemId, 1)}
                              >
                                {def.buyPrice !== null ? `买 ${def.buyPrice}G` : '以物易物'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div class="items-scroll">
                        {stash.filter((it) => getItemDefSafe(it.itemId).sellPrice > 0).map((it) => {
                          const def = getItemDefSafe(it.itemId);
                          return (
                            <div key={it.uid} class="row-item">
                              <div>
                                <strong>
                                  {def.name} ×{it.quantity}
                                </strong>
                                <span class="sub-muted"> · 单价 {def.sellPrice} G</span>
                              </div>
                              <button
                                class="btn-sm primary"
                                onClick={() => gameStore.sellStashItem(mId, it.itemId, 1)}
                              >
                                卖1个 (+{def.sellPrice}G)
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({ st }: { st: UIStateSnapshot }) {
  const [importText, setImportText] = useState('');
  const [audio, setAudio] = useState<AudioSettings>(() => getAudioSettings());

  useEffect(() => {
    return subscribeAudioSettings((next) => setAudio(next));
  }, []);

  if (!st.settingsOpen) return null;

  const handleCopyExport = () => {
    playSfx('ui_confirm');
    const json = gameStore.exportSaveJson();
    setImportText(json);
    navigator.clipboard?.writeText(json).catch(() => {});
    gameStore.showToast('存档 JSON 已生成（并已尝试复制到剪贴板）');
  };

  return (
    <div class="modal-backdrop" onClick={() => { playSfx('ui_cancel'); gameStore.toggleSettings(false); }}>
      <div class="modal-card" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h3>⚙️ 音频与存档设置</h3>
          <button class="btn-close" onClick={() => { playSfx('ui_cancel'); gameStore.toggleSettings(false); }}>
            ✕
          </button>
        </div>
        <div class="modal-body section-stack">
          {/* BGM Toggle & Volume Slider */}
          <div class="col-box">
            <div class="row-item">
              <div>
                <strong>🎵 背景音乐 (BGM)</strong>
                <div class="sub-muted">藏身处、翠叶林湾与战斗 CC0 真实配乐</div>
              </div>
              <button
                class={`hud-btn ${audio.bgmEnabled ? 'active' : ''}`}
                onClick={() => toggleBgm()}
              >
                {audio.bgmEnabled ? '🔊 开启' : '🔇 静音'}
              </button>
            </div>
            <label class="audio-slider-row">
              <span>音乐音量</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.bgmVolume * 100)}
                onInput={(e) => setBgmVolume(Number((e.currentTarget as HTMLInputElement).value) / 100)}
              />
              <strong>{Math.round(audio.bgmVolume * 100)}%</strong>
            </label>
          </div>

          {/* SFX Toggle & Volume Slider */}
          <div class="col-box">
            <div class="row-item">
              <div>
                <strong>🔊 游戏音效 (SFX)</strong>
                <div class="sub-muted">踩高草、跳崖、开箱、建造、交易与战斗音效</div>
              </div>
              <button
                class={`hud-btn ${audio.sfxEnabled ? 'active' : ''}`}
                onClick={() => {
                  const enabled = toggleSfx();
                  gameStore.setSfxEnabled(enabled);
                  if (enabled) playSfx('ui_confirm');
                }}
              >
                {audio.sfxEnabled ? '🔊 开启' : '🔇 静音'}
              </button>
            </div>
            <label class="audio-slider-row">
              <span>音效音量</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.sfxVolume * 100)}
                onInput={(e) => setSfxVolume(Number((e.currentTarget as HTMLInputElement).value) / 100)}
              />
              <strong>{Math.round(audio.sfxVolume * 100)}%</strong>
            </label>
          </div>

          <div class="action-row">
            <button class="btn-primary" onClick={handleCopyExport}>
              📤 导出存档
            </button>
            <button
              class="btn-secondary"
              disabled={!importText.trim()}
              onClick={() => {
                playSfx('ui_confirm');
                gameStore.importSaveJson(importText);
              }}
            >
              📥 导入 JSON
            </button>
            <button
              class="btn-danger"
              onClick={() => {
                if (window.confirm('确定要重置当前本地存档吗？')) {
                  playSfx('ui_cancel');
                  gameStore.resetSaveData();
                }
              }}
            >
              🗑️ 重置
            </button>
          </div>
          <textarea
            class="save-textarea"
            rows={6}
            placeholder="点击「导出存档」查看当前存档，或粘贴备份 JSON 后点击「导入」..."
            value={importText}
            onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
          />
        </div>
      </div>
    </div>
  );
}
