import { useState } from 'preact/hooks';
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

          {/* 2. Ranch PC */}
          {modalId === 'ranch_pc' && (
            <div class="section-stack">
              <div class="two-col">
                <div class="col-box">
                  <h4>出战队伍 ({st.save.payload.party.length}/6)</h4>
                  {st.save.payload.party.map((mon, idx) => {
                    const sp = getSpeciesSafe(mon.dexId);
                    return (
                      <div key={mon.instanceId} class="row-item">
                        <div>
                          <strong>
                            {idx === 0 ? '⭐ ' : ''}
                            {mon.nickname || sp.cnName} Lv.{mon.level}
                          </strong>
                          <div class="sub-muted">
                            {sp.types.map((t) => POKEMON_TYPE_CN[t]).join('/')} · {countPerfectIVs(mon.ivs)}V
                          </div>
                        </div>
                        <div class="btn-group">
                          {idx > 0 && (
                            <button class="btn-sm" onClick={() => gameStore.setLeadPokemon(idx)}>
                              首发
                            </button>
                          )}
                          <button class="btn-sm" onClick={() => gameStore.movePokemonToPc(idx)}>
                            存牧场
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div class="col-box">
                  <h4>牧场电脑 ({st.save.payload.pcBox.length})</h4>
                  {st.save.payload.pcBox.length === 0 ? (
                    <div class="empty-tip">牧场电脑暂无宝可梦，去翠叶林湾收服吧！</div>
                  ) : (
                    st.save.payload.pcBox.map((mon, idx) => {
                      const sp = getSpeciesSafe(mon.dexId);
                      return (
                        <div key={mon.instanceId} class="row-item">
                          <div>
                            <strong>
                              {mon.nickname || sp.cnName} Lv.{mon.level}
                            </strong>
                            <div class="sub-muted">
                              {sp.types.map((t) => POKEMON_TYPE_CN[t]).join('/')} · {countPerfectIVs(mon.ivs)}V
                            </div>
                          </div>
                          <button class="btn-sm primary" onClick={() => gameStore.movePokemonToParty(idx)}>
                            入队
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              <WorkerAssignmentPanel st={st} facilityId="ranch_pc" />
              <div class="action-row">
                <button class="btn-secondary" onClick={() => gameStore.upgradeHideoutFacility('ranch_pc')}>
                  ⬆️ 升级牧场电脑（解锁更多派驻槽位）
                </button>
              </div>
            </div>
          )}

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
  if (!st.settingsOpen) return null;

  const handleCopyExport = () => {
    const json = gameStore.exportSaveJson();
    setImportText(json);
    navigator.clipboard?.writeText(json).catch(() => {});
    gameStore.showToast('存档 JSON 已生成（并已尝试复制到剪贴板）');
  };

  return (
    <div class="modal-backdrop" onClick={() => gameStore.toggleSettings(false)}>
      <div class="modal-card" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h3>⚙️ 存档管理与设置</h3>
          <button class="btn-close" onClick={() => gameStore.toggleSettings(false)}>
            ✕
          </button>
        </div>
        <div class="modal-body section-stack">
          <div class="row-item">
            <div>
              <strong>🔊 复古音效开关</strong>
              <div class="sub-muted">踩高草沙沙声、跳崖、开补给箱、遇敌与界面点击音效</div>
            </div>
            <button
              class={`hud-btn ${st.sfxEnabled ? 'active' : ''}`}
              onClick={() => gameStore.setSfxEnabled(!st.sfxEnabled)}
            >
              {st.sfxEnabled ? '🔊 已开启' : '🔇 已静音'}
            </button>
          </div>
          <div class="action-row">
            <button class="btn-primary" onClick={handleCopyExport}>
              📤 导出存档 JSON
            </button>
            <button
              class="btn-secondary"
              disabled={!importText.trim()}
              onClick={() => gameStore.importSaveJson(importText)}
            >
              📥 导入下方 JSON
            </button>
            <button
              class="btn-danger"
              onClick={() => {
                if (window.confirm('确定要重置当前本地存档吗？')) {
                  gameStore.resetSaveData();
                }
              }}
            >
              🗑️ 重置存档
            </button>
          </div>
          <textarea
            class="save-textarea"
            rows={8}
            placeholder="点击「导出存档 JSON」查看当前存档，或粘贴备份 JSON 后点击「导入」..."
            value={importText}
            onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
          />
        </div>
      </div>
    </div>
  );
}
