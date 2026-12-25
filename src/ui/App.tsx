import { useEffect, useRef, useState } from 'preact/hooks';
import { CUIYE_LEAF_BAY } from '../core/types';
import { triggerVirtualInteract, virtualInput } from '../game/controls/inputState';
import { sfx } from '../game/audio/sfx';
import { ATMOSPHERE_META } from '../game/visuals/atmosphereConfig';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';
import { HIDEOUT_CATALOG, type BuildTabId } from '../game/state/hideoutCatalog';
import { BattleOverlay } from './BattleOverlay';
import { FacilityOrMerchantModal, SettingsModal } from './HideoutModals';
import { InventoryModal } from './InventoryModal';
import { WorldLabelsOverlay } from './WorldLabelsOverlay';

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

  const anyModalOpen =
    Boolean(st.activeFacilityModal) ||
    Boolean(st.activeBossGate) ||
    Boolean(st.activeBattle) ||
    Boolean(st.activeSettlement) ||
    st.fullMapOpen ||
    st.bagModalOpen ||
    st.settingsOpen;

  const atmo = ATMOSPHERE_META[st.atmosphere];

  return (
    <>
      {/* Crisp Retina DOM World Labels Layer (zero blurry canvas text!) */}
      <WorldLabelsOverlay hidden={anyModalOpen} />

      {/* Streamlined Top HUD (no duplicate Build/Bag buttons) */}
      <div class="hud-top">
        <div class="hud-pill">
          <span class="hud-title">
            {isHideout ? '🏠 藏身处营地' : `🌿 翠叶林湾 · ${st.raidHud.zoneName}`}
          </span>
          {isHideout ? (
            <span class="hud-stat">
              💰 {st.credits} G · 图鉴 {st.save.payload.pokedexCaught.length}
            </span>
          ) : (
            <span class="hud-stat">
              积分 {st.raidHud.raidScore} · 搜刮 {st.raidHud.lootCount} · 收服 {st.raidHud.capturedCount}
            </span>
          )}
          <button
            class="hud-btn atmo-btn"
            onClick={() => gameStore.cycleAtmosphere()}
            title={`切换昼夜光影氛围（当前：${atmo.label}）`}
          >
            {atmo.icon} <span class="atmo-label">{atmo.label}</span>
          </button>
          <button
            class="hud-btn icon-only"
            onClick={() => {
              sfx.playUiClick();
              gameStore.toggleSettings(true);
            }}
            title="音效与存档设置"
          >
            ⚙️
          </button>
        </div>

        {/* Raid Static-Base Minimap */}
        {!isHideout && st.raidHud.minimapDataUrl && (
          <div class="minimap-box" onClick={() => gameStore.toggleFullMap(true)}>
            <img src={st.raidHud.minimapDataUrl} alt="翠叶林湾小地图" class="minimap-img" />
            <div
              class="minimap-dot player"
              style={{
                left: `${(st.raidHud.playerTile.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                top: `${(st.raidHud.playerTile.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
              }}
            />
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
          </div>
        )}
      </div>

      {/* Extraction Channel Progress */}
      {!isHideout && st.raidHud.extracting && (
        <div class="extract-banner">
          <div>
            🚁 正在【{st.raidHud.extracting.pointName}】读条撤离... 剩余{' '}
            <strong>{st.raidHud.extracting.remainingSec.toFixed(1)}s</strong>
          </div>
          <div class="extract-bar">
            <div
              class="extract-fill"
              style={{
                width: `${Math.min(100, ((st.raidHud.extracting.totalSec - st.raidHud.extracting.remainingSec) / st.raidHud.extracting.totalSec) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Interact Prompt */}
      {st.interactPrompt && !st.buildMode && !anyModalOpen && (
        <button class="interact-banner" onClick={() => triggerVirtualInteract()}>
          {st.interactPrompt}
        </button>
      )}

      {/* Toast */}
      {st.toastMessage && <div class="toast-banner">{st.toastMessage}</div>}

      {/* Hideout 3-Tab Grid Build Dock */}
      {isHideout && st.buildMode && (
        <div class="build-dock">
          <div class="build-dock-header">
            <div class="build-tabs">
              {([
                ['facility', '功能设施 (6)'],
                ['merchant', '商人建筑 (4)'],
                ['decor_paving', '装饰与铺路 (12)'],
              ] as [BuildTabId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  class={`build-tab ${st.buildTab === id ? 'active' : ''}`}
                  onClick={() => gameStore.setBuildTab(id)}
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
                class={`hud-btn ${st.buildTool === 'demolish' ? 'active' : ''}`}
                onClick={() => gameStore.setBuildTool('demolish')}
              >
                拆除
              </button>
              <button
                class="hud-btn primary"
                onClick={() => {
                  sfx.playUiClick();
                  gameStore.toggleBuildMode(false);
                }}
              >
                完成
              </button>
            </div>
          </div>
          <div class="build-items-row">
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

      {/* Unified Bottom-Left Joystick & Bottom-Right Thumb Action Pad */}
      {!st.buildMode && !anyModalOpen && (
        <>
          <VirtualJoystick />
          <div class="touch-action-pad">
            <div class="touch-row">
              {isHideout ? (
                <>
                  <button
                    class="touch-circle"
                    onClick={() => {
                      sfx.playUiClick();
                      gameStore.toggleBuildMode(true);
                    }}
                  >
                    建造
                  </button>
                  <button
                    class="touch-circle accent"
                    onClick={() => {
                      sfx.playUiClick();
                      gameStore.launchRaid();
                    }}
                  >
                    出征
                  </button>
                </>
              ) : (
                <>
                  <button
                    class="touch-circle"
                    onClick={() => {
                      sfx.playUiClick();
                      gameStore.toggleFullMap(true);
                    }}
                  >
                    地图
                  </button>
                  <button
                    class="touch-circle"
                    onClick={() => {
                      sfx.playUiClick();
                      gameStore.returnToHideout(false);
                    }}
                  >
                    回营
                  </button>
                </>
              )}
              <button
                class="touch-circle"
                onClick={() => {
                  sfx.playUiClick();
                  gameStore.toggleBagModal(true);
                }}
              >
                背包
              </button>
            </div>
            <button
              class="touch-circle primary"
              onClick={() => {
                sfx.playUiClick();
                triggerVirtualInteract();
              }}
            >
              交互
            </button>
          </div>
        </>
      )}

      {/* Real Hideout 6 Facilities & 4 Merchants Modal */}
      <FacilityOrMerchantModal st={st} />

      {/* Save Export / Import / Reset Settings Modal */}
      <SettingsModal st={st} />

      {/* Real NDS Pixel Turn-Based Battle Overlay */}
      <BattleOverlay st={st} />

      {/* Boss Seal Altar Key-Check Modal (Real canChallengeBoss / consumeBossKey) */}
      {st.activeBossGate && (
        <div class="modal-backdrop" onClick={() => gameStore.closeBossGate()}>
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            <div class="modal-head">
              <h3>🔒 {st.activeBossGate.altarName}</h3>
              <button class="btn-close" onClick={() => gameStore.closeBossGate()}>
                ✕
              </button>
            </div>
            <div class="modal-body section-stack">
              <div class="row-item">
                <span>镇守神兽</span>
                <strong>👑 {st.activeBossGate.bossName} (传说 Boss)</strong>
              </div>
              <div class="row-item">
                <span>所需封印钥 / 房卡</span>
                <strong style={{ color: '#facc15' }}>🔑 {st.activeBossGate.requiredKeyName}</strong>
              </div>
              <div class="row-item">
                <span>当前持有数量</span>
                <span>
                  背包 {st.activeBossGate.heldInBag} · 安全口袋 {st.activeBossGate.heldInSafePocket}
                </span>
              </div>
              {st.activeBossGate.canEnter ? (
                <button class="btn-primary full-width" onClick={() => gameStore.confirmBossGateChallenge()}>
                  🔥 消耗 1 张【{st.activeBossGate.requiredKeyName}】刷卡开战！
                </button>
              ) : (
                <div class="worker-gate-box fail">
                  未持有【{st.activeBossGate.requiredKeyName}】！请搜刮高危区域补给箱，或返回藏身处工坊（派驻对应属性宝可梦）合成。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* True Extraction Grid Backpack & Stash Modal */}
      <InventoryModal st={st} />

      {/* Full Map Modal */}
      {st.fullMapOpen && st.raidHud.minimapDataUrl && (
        <div class="modal-backdrop" onClick={() => gameStore.toggleFullMap(false)}>
          <div class="modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div class="modal-head">
              <h3>🗺️ 翠叶林湾全图雷达 (160×120)</h3>
              <button class="btn-close" onClick={() => gameStore.toggleFullMap(false)}>
                ✕
              </button>
            </div>
            <div class="modal-body">
              <div class="fullmap-wrap">
                <img src={st.raidHud.minimapDataUrl} alt="翠叶林湾全图" class="fullmap-img" />
                <div
                  class="minimap-dot player lg"
                  style={{
                    left: `${(st.raidHud.playerTile.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                    top: `${(st.raidHud.playerTile.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                  }}
                />
                {st.raidHud.activeBosses.map((b) => (
                  <div
                    key={b.bossId}
                    class="minimap-dot boss lg"
                    title={`神兽 Boss: ${b.cnName}`}
                    style={{
                      left: `${(b.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                      top: `${(b.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                    }}
                  />
                ))}
                {st.raidHud.extractionPoints.map((ep) => (
                  <div
                    key={ep.id}
                    class="minimap-dot extract lg"
                    title={`撤离点: ${ep.name}`}
                    style={{
                      left: `${(ep.x / CUIYE_LEAF_BAY.widthTiles) * 100}%`,
                      top: `${(ep.y / CUIYE_LEAF_BAY.heightTiles) * 100}%`,
                    }}
                  />
                ))}
              </div>
              <div class="map-legend">
                <span>🔵 你当前位置</span>
                <span>🔴 随机传说神兽封印祭坛 ({st.raidHud.activeBosses.map((b) => b.cnName).join('、')})</span>
                <span>🟢 撤离点 ({st.raidHud.extractionPoints.length})</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Extraction Settlement Modal */}
      {st.activeSettlement && (
        <div class="modal-backdrop">
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            <div class="modal-head">
              <h3>🚁 翠叶林湾 · 撤离结算成功！</h3>
            </div>
            <div class="modal-body section-stack">
              <div class="info-banner">
                评级：<strong>{st.activeSettlement.extractionTier}</strong> · 总搜打撤积分：
                <strong>{st.activeSettlement.totalScore}</strong>（额外奖金 +{st.activeSettlement.totalScore * 2} G）
              </div>
              <div class="row-item">
                <span>探索区域</span>
                <strong>{st.activeSettlement.exploredZoneIds.length} 个</strong>
              </div>
              <div class="row-item">
                <span>击败野怪 / 精英 / 神兽</span>
                <strong>
                  {st.activeSettlement.defeatedNormalCount} / {st.activeSettlement.defeatedEliteCount} /{' '}
                  {st.activeSettlement.defeatedBossCount}
                </strong>
              </div>
              <div class="row-item">
                <span>捕获积分 / 战利品积分</span>
                <strong>
                  {st.activeSettlement.capturedScore} / {st.activeSettlement.lootScore}
                </strong>
              </div>
              {st.lastRanchProductionMsg && (
                <div class="worker-gate-box pass">🌾 {st.lastRanchProductionMsg}</div>
              )}
              <button class="btn-primary full-width" onClick={() => gameStore.returnToHideout(false)}>
                🏠 满载而归 · 返回藏身处营地
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
