import { useEffect, useRef, useState } from 'preact/hooks';
import { CUIYE_LEAF_BAY } from '../core/types';
import { PMD_BY_DEX } from '../game/assets/pmdRegistry';
import { triggerVirtualInteract, virtualInput } from '../game/controls/inputState';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';
import {
  BOSS_KEY_CATALOG,
  HIDEOUT_CATALOG,
  HIDEOUT_CATALOG_BY_ID,
  type BuildTabId,
} from '../game/state/hideoutCatalog';

const MERCHANT_GOODS: Record<string, { itemId: string; name: string; price: number; score: number }[]> = {
  merchant_akai: [
    { itemId: 'poke_ball', name: '精灵球', price: 40, score: 20 },
    { itemId: 'great_ball', name: '超级球', price: 90, score: 45 },
    { itemId: 'ultra_ball', name: '高级球', price: 160, score: 85 },
  ],
  merchant_mei: [
    { itemId: 'potion', name: '伤药', price: 40, score: 25 },
    { itemId: 'super_potion', name: '好伤药', price: 90, score: 50 },
    { itemId: 'sitrus_berry', name: '文柚果', price: 110, score: 55 },
  ],
  merchant_tieshan: [
    { itemId: 'stardust', name: '工坊合金块', price: 120, score: 110 },
    { itemId: 'rare_relic', name: '遗迹修补片', price: 220, score: 240 },
  ],
  merchant_lin: [
    { itemId: 'nugget', name: '黑市金珠', price: 180, score: 180 },
    { itemId: 'ancient_core', name: '神秘能量核心', price: 320, score: 340 },
  ],
};

function VirtualJoystick() {
  const zoneRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pointerIdRef = useRef<number | null>(null);

  const updateFromEvent = (clientX: number, clientY: number) => {
    const el = zoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    virtualInput.joyX = dx / maxR;
    virtualInput.joyY = dy / maxR;
    virtualInput.joyActive = true;
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    virtualInput.joyX = 0;
    virtualInput.joyY = 0;
    virtualInput.joyActive = false;
  };

  return (
    <div
      ref={zoneRef}
      class="touch-joystick-zone"
      onPointerDown={(e) => {
        pointerIdRef.current = e.pointerId;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <div
        class="touch-joystick-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}

export function App() {
  const [, setTick] = useState(0);

  useEffect(() => {
    return gameStore.subscribe(() => setTick((t) => t + 1));
  }, []);

  const st: UIStateSnapshot = gameStore.state;
  const isHideout = st.scene === 'hideout';
  const tabItems = HIDEOUT_CATALOG.filter((item) => item.tab === st.buildTab);

  return (
    <>
      {/* Top HUD */}
      <div class="hud-top">
        <div class="hud-pill">
          <span class="hud-title">
            {isHideout ? '🏠 藏身处营地' : `🌿 翠叶林湾 · ${st.raidHud.zoneName}`}
          </span>
          {isHideout ? (
            <span class="hud-stat">营地积分 {st.credits} pt</span>
          ) : (
            <span class="hud-stat">
              本局积分 {st.raidHud.raidScore} · 搜刮 {st.raidHud.lootCount}
            </span>
          )}
          {isHideout ? (
            <>
              <button
                class={`hud-btn ${st.buildMode ? 'active' : ''}`}
                onClick={() => gameStore.toggleBuildMode()}
              >
                🔨 建造 [B]
              </button>
              <button class="hud-btn" onClick={() => gameStore.toggleBagModal()}>
                🎒 背包
              </button>
              <button class="hud-btn primary" onClick={() => gameStore.enterScene('raid')}>
                ⛵ 出征翠叶林湾
              </button>
            </>
          ) : (
            <>
              <button class="hud-btn" onClick={() => gameStore.toggleBagModal()}>
                🎒 背包 ({st.bagItems.length + st.safePocketItems.length})
              </button>
              <button class="hud-btn" onClick={() => gameStore.toggleFullMap()}>
                🗺️ 地图 [M]
              </button>
              <button class="hud-btn danger" onClick={() => gameStore.enterScene('hideout')}>
                ↩ 撤回营地
              </button>
            </>
          )}
        </div>

        {/* Raid Pre-baked Static Canvas Minimap */}
        {!isHideout && st.raidHud.minimapDataUrl && (
          <div
            class="minimap-box"
            title="点击展开翠叶林湾全图 [M]"
            onClick={() => gameStore.toggleFullMap(true)}
          >
            <img class="minimap-img" src={st.raidHud.minimapDataUrl} alt="翠叶林湾小地图" />
            {st.raidHud.extractionPoints.map((ep) => (
              <div
                key={ep.id}
                class="minimap-dot extract"
                style={{
                  left: `${(ep.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                  top: `${(ep.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                }}
              />
            ))}
            {st.raidHud.activeBosses.map((b) => (
              <div
                key={b.bossId}
                class="minimap-dot boss"
                style={{
                  left: `${(b.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                  top: `${(b.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                }}
              />
            ))}
            <div
              class="minimap-dot player"
              style={{
                left: `${(st.raidHud.playerTile.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                top: `${(st.raidHud.playerTile.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
              }}
            />
          </div>
        )}
      </div>

      {/* Toast */}
      {st.toastMessage && <div class="toast-banner">{st.toastMessage}</div>}

      {/* Extraction Channel Progress */}
      {!isHideout && st.raidHud.extracting && (
        <div class="extract-bar">
          <div>
            🚁 正在【{st.raidHud.extracting.pointName}】读条撤离 · 剩余{' '}
            <strong>{st.raidHud.extracting.remainingSec.toFixed(1)}s</strong>
          </div>
          <div class="extract-track">
            <div
              class="extract-fill"
              style={{
                width: `${Math.min(
                  100,
                  ((st.raidHud.extracting.totalSec - st.raidHud.extracting.remainingSec) /
                    st.raidHud.extracting.totalSec) *
                    100
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Interact Prompt Chip */}
      {st.interactPrompt && !st.buildMode && (
        <button class="interact-chip" onClick={() => triggerVirtualInteract()}>
          {st.interactPrompt}
        </button>
      )}

      {/* Hideout 3-Tab Grid Build Mode Dock */}
      {isHideout && st.buildMode && (
        <div class="build-dock">
          <div class="build-header">
            <div class="build-tabs">
              {(
                [
                  ['facility', '🏛️ 功能设施 (6)'],
                  ['merchant', '🛒 商人建筑 (4)'],
                  ['decor_paving', '🌿 装饰与铺路 (12)'],
                ] as [BuildTabId, string][]
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  class={`hud-btn ${st.buildTab === tabId ? 'active' : ''}`}
                  onClick={() => gameStore.setBuildTab(tabId)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div class="build-tools">
              <button
                class={`hud-btn ${st.buildTool === 'place' ? 'active' : ''}`}
                onClick={() => gameStore.setBuildTool('place')}
              >
                放置
              </button>
              <button
                class={`hud-btn ${st.buildTool === 'move' ? 'active' : ''}`}
                onClick={() => gameStore.setBuildTool('move')}
              >
                移动
              </button>
              <button
                class={`hud-btn danger ${st.buildTool === 'demolish' ? 'active' : ''}`}
                onClick={() => gameStore.setBuildTool('demolish')}
              >
                拆除
              </button>
              <button class="hud-btn" onClick={() => gameStore.toggleBuildMode(false)}>
                完成 [Esc]
              </button>
            </div>
          </div>

          <div class="build-items">
            {tabItems.map((item) => (
              <button
                key={item.buildingId}
                class={`build-card ${st.selectedBuildingId === item.buildingId && st.buildTool === 'place' ? 'selected' : ''}`}
                onClick={() => gameStore.selectBuilding(item.buildingId)}
              >
                <div class="build-card-name">{item.name}</div>
                <div class="build-card-sub">
                  {item.widthTiles}×{item.heightTiles} · {item.layer === 'ground' ? '无碰撞铺路' : item.shortDesc.slice(0, 10)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Touch Controls (hidden during Build Mode or Modals so taps reach the map/modal cleanly) */}
      {!st.buildMode &&
        !st.activeFacilityModal &&
        !st.activeBossGate &&
        !st.activeEncounter &&
        !st.activeSettlement &&
        !st.fullMapOpen &&
        !st.bagModalOpen && (
          <>
            <VirtualJoystick />
            <div class="touch-action-pad">
              <div class="touch-row">
                {isHideout ? (
                  <button class="touch-circle" onClick={() => gameStore.toggleBuildMode(true)}>
                    建造
                  </button>
                ) : (
                  <button class="touch-circle" onClick={() => gameStore.toggleFullMap(true)}>
                    地图
                  </button>
                )}
                <button class="touch-circle" onClick={() => gameStore.toggleBagModal(true)}>
                  背包
                </button>
              </div>
              <button
                class="touch-circle primary"
                onClick={() => triggerVirtualInteract()}
              >
                交互
              </button>
            </div>
          </>
        )}

      {/* Facility / Merchant Modal */}
      {st.activeFacilityModal && (
        <div class="modal-backdrop" onClick={() => gameStore.openFacilityModal(null)}>
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            <div class="modal-header">
              <div class="modal-title">
                {HIDEOUT_CATALOG_BY_ID.get(st.activeFacilityModal)?.name ?? st.activeFacilityModal}
              </div>
              <button class="hud-btn" onClick={() => gameStore.openFacilityModal(null)}>
                关闭
              </button>
            </div>

            {st.activeFacilityModal === 'pokemon_center' && (
              <>
                <div class="ok-box">
                  欢迎来到营地宝可梦中心！点击下方按钮即可免费恢复全队体力与异常状态。
                </div>
                <div class="modal-list">
                  {st.save.payload.party.map((mon) => (
                    <div key={mon.instanceId} class="modal-row">
                      <span>
                        {PMD_BY_DEX.get(mon.dexId)?.cnName ?? `#${mon.dexId}`} Lv.{mon.level}
                      </span>
                      <span>
                        HP {mon.currentHp}/{mon.maxHp}
                      </span>
                    </div>
                  ))}
                </div>
                <div class="modal-actions">
                  <button class="hud-btn primary" onClick={() => gameStore.healPartyFull()}>
                    ❤️ 一键全队满血恢复
                  </button>
                </div>
              </>
            )}

            {st.activeFacilityModal === 'ranch_pc' && (
              <>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  选择一只已捕获的宝可梦作为藏身处跟随搭档：
                </div>
                <div class="modal-list">
                  {[...st.save.payload.party, ...st.save.payload.pcBox].map((mon) => (
                    <div key={mon.instanceId} class="modal-row">
                      <span>
                        {PMD_BY_DEX.get(mon.dexId)?.cnName ?? `#${mon.dexId}`} Lv.{mon.level}
                      </span>
                      <button
                        class={`hud-btn ${st.partnerDexId === mon.dexId ? 'active' : ''}`}
                        onClick={() => gameStore.setPartnerDexId(mon.dexId)}
                      >
                        {st.partnerDexId === mon.dexId ? '当前搭档' : '设为跟随'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {st.activeFacilityModal === 'workshop' && (
              <>
                <div class="ok-box">
                  营地工坊可合成<strong>神兽封印钥匙 / 遗迹密室房卡</strong>（自动存入安全口袋，撤离失败也不掉落）。当前营地积分：
                  <strong>{st.credits} pt</strong>
                </div>
                <div class="modal-list">
                  {BOSS_KEY_CATALOG.map((k) => {
                    const cnt = gameStore.countKeyItem(k.itemId).total;
                    return (
                      <div key={k.itemId} class="modal-row">
                        <div>
                          <div style={{ fontWeight: 700, color: k.color }}>🔑 {k.name}</div>
                          <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                            {k.desc} · 持有 {cnt} 张
                          </div>
                        </div>
                        <button
                          class="hud-btn primary"
                          onClick={() => gameStore.craftBossKey(k.itemId)}
                        >
                          合成 ({k.craftScoreCost} pt)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {st.activeFacilityModal === 'training_ground' && (
              <div class="ok-box">
                训练场已就绪！出征前可在此演练连携节奏。当前图鉴已捕获：{st.save.payload.pokedexCaught.length} 种，历史最高撤离积分：{st.save.payload.extractionScoreBest}。
              </div>
            )}

            {st.activeFacilityModal === 'locker' && (
              <>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  安全口袋（ Boss 封印钥 / 房卡）与营地仓库物资：
                </div>
                <div class="modal-list">
                  {st.safePocketItems.map((i) => (
                    <div key={`sp_${i.itemId}`} class="modal-row">
                      <span>🔒 [安全口袋] {i.name}</span>
                      <span>×{i.quantity}</span>
                    </div>
                  ))}
                  {st.bagItems.map((i) => (
                    <div key={`bg_${i.itemId}`} class="modal-row">
                      <span>🎒 [出征背包] {i.name}</span>
                      <span>×{i.quantity}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {st.activeFacilityModal === 'intel_desk' && (
              <div class="modal-list">
                <div class="modal-row">
                  <span>🗺️ 翠叶林湾规模</span>
                  <span>160×120 瓦片 · 6 大生态区 · 3 处撤离点</span>
                </div>
                <div class="modal-row">
                  <span>🔒 神兽 Boss 门槛</span>
                  <span>每局随机刷新 2 只神兽，需对应封印钥/房卡刷卡开启</span>
                </div>
                <div class="modal-row">
                  <span>🤝 联机共斗规则</span>
                  <span>开战瞬间 96px 内队友同步卷入，严禁中途加入</span>
                </div>
              </div>
            )}

            {MERCHANT_GOODS[st.activeFacilityModal] && (
              <>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  当前营地积分：<strong>{st.credits} pt</strong>
                </div>
                <div class="modal-list">
                  {MERCHANT_GOODS[st.activeFacilityModal]!.map((g) => (
                    <div key={g.itemId} class="modal-row">
                      <span>{g.name}</span>
                      <button
                        class="hud-btn primary"
                        onClick={() => gameStore.buyMerchantItem(g.itemId, g.name, g.price, g.score)}
                      >
                        购买 ({g.price} pt)
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Boss Seal Altar Key-Check Modal */}
      {st.activeBossGate && (
        <div class="modal-backdrop" onClick={() => gameStore.closeBossGate()}>
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            <div class="modal-header">
              <div class="modal-title">🔒 {st.activeBossGate.altarName}</div>
              <button class="hud-btn" onClick={() => gameStore.closeBossGate()}>
                关闭
              </button>
            </div>
            <div class="modal-list">
              <div class="modal-row">
                <span>镇守神兽</span>
                <strong>{st.activeBossGate.bossName} (Lv.50 Boss)</strong>
              </div>
              <div class="modal-row">
                <span>所需封印钥 / 房卡</span>
                <strong style={{ color: 'var(--gold)' }}>🔑 {st.activeBossGate.requiredKeyName}</strong>
              </div>
              <div class="modal-row">
                <span>当前持有数量</span>
                <span>
                  背包 {st.activeBossGate.heldInBag} · 安全口袋 {st.activeBossGate.heldInSafePocket}
                </span>
              </div>
            </div>

            {st.activeBossGate.heldInBag + st.activeBossGate.heldInSafePocket === 0 ? (
              <div class="warn-box">
                未持有【{st.activeBossGate.requiredKeyName}】，封印无法开启！
                <br />
                获取方式：搜刮翠叶林湾中高危区域（高草草甸 / 断崖高地 / 古老遗迹）补给箱概率掉落，或返回藏身处【营地工坊】合成。
              </div>
            ) : (
              <div class="ok-box">
                已检测到【{st.activeBossGate.requiredKeyName}】！确认后将消耗 1 张解除封印并立即进入神兽 Boss 战（开战瞬间 96px 内队友将同步卷入，禁止中途加入）。
              </div>
            )}

            <div class="modal-actions">
              <button class="hud-btn" onClick={() => gameStore.closeBossGate()}>
                暂不挑战
              </button>
              <button
                class="hud-btn primary"
                disabled={st.activeBossGate.heldInBag + st.activeBossGate.heldInSafePocket === 0}
                onClick={() => gameStore.confirmBossGateUnlock()}
              >
                🔑 消耗 1 张并开启 Boss 战
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wild / Boss Encounter Preview Modal (ready for @Owen's battle engine via onEncounterTrigger) */}
      {st.activeEncounter && (
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-header">
              <div class="modal-title">
                ⚔️ 遭遇 {st.activeEncounter.isBoss ? '神兽 Boss ' : st.activeEncounter.isElite ? '精英 ' : '野生 '}
                {st.activeEncounter.cnName} (Lv.{st.activeEncounter.level})
              </div>
            </div>
            <div class="modal-list">
              <div class="modal-row">
                <span>所在区域</span>
                <span>{st.activeEncounter.zoneName}</span>
              </div>
              <div class="modal-row">
                <span>共斗判定钩子</span>
                <span>卷入半径 {st.activeEncounter.engageRadiusPx}px · 禁止中途加入</span>
              </div>
            </div>
            <div class="modal-actions">
              <button class="hud-btn" onClick={() => gameStore.resolveEncounter('retreat')}>
                🏃 撤退
              </button>
              <button class="hud-btn primary" onClick={() => gameStore.resolveEncounter('victory')}>
                ⚔️ 模拟胜利
              </button>
              <button class="hud-btn active" onClick={() => gameStore.resolveEncounter('capture')}>
                🔴 模拟捕获
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extraction Settlement Modal */}
      {st.activeSettlement && (
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-header">
              <div class="modal-title">🎉 成功撤离翠叶林湾！</div>
            </div>
            <div class="modal-list">
              <div class="modal-row">
                <span>撤离评级</span>
                <strong style={{ color: 'var(--gold)' }}>{st.activeSettlement.extractionTier}</strong>
              </div>
              <div class="modal-row">
                <span>探索生态区</span>
                <span>{st.activeSettlement.exploredZoneIds.length} / 6</span>
              </div>
              <div class="modal-row">
                <span>战利品与战斗总积分</span>
                <strong>{st.activeSettlement.totalScore} pt</strong>
              </div>
            </div>
            <div class="modal-actions">
              <button
                class="hud-btn primary"
                onClick={() => gameStore.closeSettlementAndReturnHideout()}
              >
                🏠 返回藏身处营地
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bag / Safe Pocket Modal */}
      {st.bagModalOpen && (
        <div class="modal-backdrop" onClick={() => gameStore.toggleBagModal(false)}>
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            <div class="modal-header">
              <div class="modal-title">🎒 出征背包与安全口袋</div>
              <button class="hud-btn" onClick={() => gameStore.toggleBagModal(false)}>
                关闭
              </button>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--gold)', marginBottom: '4px' }}>
              🔒 安全口袋（Boss 封印钥 / 房卡）：
            </div>
            <div class="modal-list">
              {st.safePocketItems.length === 0 ? (
                <div class="modal-row">
                  <span style={{ color: 'var(--muted)' }}>暂无封印钥/房卡（可在高危补给箱搜刮或家园工坊合成）</span>
                </div>
              ) : (
                st.safePocketItems.map((i) => (
                  <div key={i.itemId} class="modal-row">
                    <span>🔑 {i.name}</span>
                    <span>×{i.quantity}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--muted)', margin: '10px 0 4px' }}>
              🎒 随身背包：
            </div>
            <div class="modal-list">
              {st.bagItems.map((i) => (
                <div key={i.itemId} class="modal-row">
                  <span>{i.name}</span>
                  <span>
                    ×{i.quantity} ({i.score * i.quantity} pt)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Map Modal */}
      {!isHideout && st.fullMapOpen && st.raidHud.minimapDataUrl && (
        <div class="modal-backdrop" onClick={() => gameStore.toggleFullMap(false)}>
          <div class="modal-card" style={{ width: 'min(560px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
            <div class="modal-header">
              <div class="modal-title">🗺️ 翠叶林湾全图 (160×120)</div>
              <button class="hud-btn" onClick={() => gameStore.toggleFullMap(false)}>
                关闭 [M]
              </button>
            </div>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '4 / 3', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border)' }}>
              <img class="minimap-img" src={st.raidHud.minimapDataUrl} alt="翠叶林湾全图" />
              {st.raidHud.extractionPoints.map((ep) => (
                <div
                  key={ep.id}
                  class="minimap-dot extract"
                  style={{
                    width: '10px',
                    height: '10px',
                    left: `${(ep.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                    top: `${(ep.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                  }}
                  title={ep.name}
                />
              ))}
              {st.raidHud.activeBosses.map((b) => (
                <div
                  key={b.bossId}
                  class="minimap-dot boss"
                  style={{
                    width: '12px',
                    height: '12px',
                    left: `${(b.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                    top: `${(b.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                  }}
                  title={`神兽 ${b.cnName}`}
                />
              ))}
              <div
                class="minimap-dot player"
                style={{
                  width: '10px',
                  height: '10px',
                  left: `${(st.raidHud.playerTile.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                  top: `${(st.raidHud.playerTile.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--muted)', marginTop: '8px', flexWrap: 'wrap' }}>
              <span>⚪ 玩家当前位置 ({st.raidHud.playerTile.x}, {st.raidHud.playerTile.y})</span>
              <span>🟩 撤离点 ×{st.raidHud.extractionPoints.length}</span>
              <span>🔴 神兽高危雷达：{st.raidHud.activeBosses.map((b) => b.cnName).join(' / ') || '已肃清'}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
