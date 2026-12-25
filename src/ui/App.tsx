import { useEffect, useRef, useState } from 'preact/hooks';
import { CUIYE_LEAF_BAY } from '../core/types';
import { playSfx } from '../audio/audioManager';
import { triggerVirtualInteract, virtualInput } from '../game/controls/inputState';
import { getSpeciesSafe } from '../game/state/coreAdapter';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';
import { HIDEOUT_CATALOG, type BuildTabId } from '../game/state/hideoutCatalog';
import { BattleOverlay } from './BattleOverlay';
import { battleSpriteRelPath } from './battle/battleAssets';
import { FacilityOrMerchantModal, SettingsModal } from './HideoutModals';
import { InventoryModal } from './InventoryModal';
import { WorldLabelsOverlay } from './WorldLabelsOverlay';

const POKE_ICON_URL = (dexId: number) =>
  `${import.meta.env.BASE_URL ?? './'}assets/battle-sprites/${battleSpriteRelPath(dexId, 'icon', 'png')}`;

function hpBarClass(ratio: number): string {
  if (ratio <= 0.25) return 'hp-low';
  if (ratio <= 0.5) return 'hp-mid';
  return 'hp-high';
}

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
    const maxR = 32;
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

  const party = st.save.payload.party;

  return (
    <>
      {/* Pure Crisp Retina DOM Loading Screen (replaces blurry BootScene canvas text!) */}
      {!st.bootLoaded && (
        <div class="boot-loading-overlay">
          <div class="boot-loading-card">
            <div class="boot-loading-badge">POKE ESCAPE · 翠叶林湾</div>
            <h1 class="boot-loading-title">宝可梦搜打撤：翠叶林湾</h1>
            <div class="boot-progress-track">
              <div
                class="boot-progress-fill"
                style={{ width: `${Math.max(6, Math.round(st.bootProgress * 100))}%` }}
              />
            </div>
            <div class="boot-loading-status">{st.bootStatusText}</div>
          </div>
        </div>
      )}

      {/* Soft PokéFrontier circular exploration vision ring (raid only, center 100% crisp) */}
      {!isHideout && st.bootLoaded && !st.activeBattle && (
        <div class="raid-vision-vignette" aria-hidden="true" />
      )}

      {/* Crisp Retina DOM World Labels Layer */}
      <WorldLabelsOverlay hidden={!st.bootLoaded || anyModalOpen} />

      {/* Top HUD — 1:1 poke-ex.lozumi.com Portrait Retro Pixel Style */}
      {st.bootLoaded && !st.activeBattle && (
        <div class="hud-top">
          {/* Top-Left: Map / Zone & Stats Pixel Box */}
          <div class="hud-left-stack">
            <div class="hud-map-card">
              <div class="hud-map-title">
                {isHideout ? '🏠 藏身处营地' : `🌿 ${st.raidHud.zoneName}`}
              </div>
              <div class="hud-map-sub">
                {isHideout ? (
                  <>
                    <span>💰 {st.credits}G</span>
                    <span>📖 图鉴 {st.save.payload.pokedexCaught.length}</span>
                  </>
                ) : (
                  <>
                    <span>⭐ {st.raidHud.raidScore}</span>
                    <span>📦 {st.raidHud.lootCount}</span>
                    <span>🔴 {st.raidHud.capturedCount}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Top-Right: Hideout Settings Pill OR Raid Minimap + Bag/Camp Buttons */}
          <div class="hud-right-stack">
            <div class="hud-pill-row">
              {!isHideout && (
                <button
                  class="hud-pill-btn"
                  onClick={() => {
                    playSfx('ui_cancel');
                    gameStore.returnToHideout(false);
                  }}
                >
                  🏠 回营
                </button>
              )}
              <button
                class="hud-pill-btn icon-only"
                onClick={() => {
                  playSfx('ui_confirm');
                  gameStore.toggleSettings(true);
                }}
                title="音频与存档设置"
              >
                ⚙️
              </button>
            </div>

            {!isHideout && st.raidHud.minimapDataUrl && (
              <>
                <div
                  class="minimap-box"
                  onClick={() => {
                    playSfx('ui_confirm');
                    gameStore.toggleFullMap(true);
                  }}
                  title="点击查看翠叶林湾全图"
                >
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
                <button
                  class="hud-bag-under-map"
                  onClick={() => gameStore.toggleBagModal(true)}
                >
                  🎒 背包
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Left Vertical 6-Pokémon Party Rail (1:1 poke-ex.lozumi.com Ref 1) */}
      {st.bootLoaded && !anyModalOpen && !st.buildMode && (
        <div class="party-rail" aria-label="出战队伍">
          {Array.from({ length: 6 }).map((_, idx) => {
            const mon = party[idx];
            if (!mon) {
              return <div key={idx} class="party-rail-slot empty" />;
            }
            const sp = getSpeciesSafe(mon.dexId);
            const ratio = Math.max(0, Math.min(1, mon.currentHp / Math.max(1, mon.maxHp)));
            return (
              <button
                key={mon.instanceId}
                class={`party-rail-slot ${idx === 0 ? 'lead' : ''}`}
                title={`${mon.nickname || sp.cnName} Lv.${mon.level} HP ${mon.currentHp}/${mon.maxHp}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  if (isHideout) gameStore.openFacilityModal('ranch_pc');
                  else gameStore.toggleBagModal(true);
                }}
              >
                <img
                  class="party-rail-icon"
                  src={POKE_ICON_URL(mon.dexId)}
                  alt={sp.cnName}
                />
                <span class="party-rail-lv">L{mon.level}</span>
                <div class="party-rail-hp-track">
                  <div
                    class={`party-rail-hp-fill ${hpBarClass(ratio)}`}
                    style={{ width: `${Math.round(ratio * 100)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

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
        <button
          class="interact-banner"
          onClick={() => {
            playSfx('ui_confirm');
            triggerVirtualInteract();
          }}
        >
          <span class="interact-key-pill">E</span>
          <span>{st.interactPrompt.replace(/^\[E\]\s*/, '')}</span>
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
                ['facility', '设施(6)'],
                ['merchant', '商摊(4)'],
                ['decor_paving', '装饰(12)'],
              ] as [BuildTabId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  class={`build-tab ${st.buildTab === id ? 'active' : ''}`}
                  onClick={() => {
                    playSfx('ui_confirm');
                    gameStore.setBuildTab(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div class="build-tools">
              <button
                class={`hud-btn ${st.buildTool === 'place' ? 'active' : ''}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  gameStore.setBuildTool('place');
                }}
              >
                放置
              </button>
              <button
                class={`hud-btn ${st.buildTool === 'move' ? 'active' : ''}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  gameStore.setBuildTool('move');
                }}
              >
                移动
              </button>
              <button
                class={`hud-btn ${st.buildTool === 'demolish' ? 'active' : ''}`}
                onClick={() => {
                  playSfx('ui_confirm');
                  gameStore.setBuildTool('demolish');
                }}
              >
                拆除
              </button>
              <button
                class="hud-btn primary"
                onClick={() => {
                  playSfx('ui_confirm');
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
                onClick={() => {
                  playSfx('ui_confirm');
                  gameStore.selectBuilding(item.buildingId);
                }}
              >
                <div class="build-card-name">{item.name}</div>
                <div class="build-card-sub">
                  {item.widthTiles}×{item.heightTiles} · {item.layer === 'ground' ? '无碰撞铺路' : item.shortDesc.slice(0, 9)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Unified Portrait Bottom-Left Joystick & Bottom-Right Thumb Action Pad */}
      {st.bootLoaded && !st.buildMode && !anyModalOpen && (
        <>
          <VirtualJoystick />
          <div class="touch-action-pad">
            <div class="touch-row">
              {isHideout ? (
                <>
                  <button
                    class="touch-circle"
                    onClick={() => {
                      playSfx('ui_confirm');
                      gameStore.toggleBuildMode(true);
                    }}
                  >
                    建造
                  </button>
                  <button
                    class="touch-circle accent"
                    onClick={() => {
                      playSfx('ui_confirm');
                      gameStore.launchRaid();
                    }}
                  >
                    出征
                  </button>
                  <button
                    class="touch-circle"
                    onClick={() => gameStore.toggleBagModal(true)}
                  >
                    背包
                  </button>
                </>
              ) : (
                <button
                  class="touch-circle"
                  onClick={() => {
                    playSfx('ui_confirm');
                    gameStore.toggleFullMap(true);
                  }}
                >
                  全图
                </button>
              )}
            </div>
            <button
              class="touch-circle primary"
              onClick={() => {
                playSfx('ui_confirm');
                triggerVirtualInteract();
              }}
            >
              交互
            </button>
          </div>
        </>
      )}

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
              <h3>🗺️ 翠叶林湾全图 · 战利品分布</h3>
              <button class="btn-close" onClick={() => gameStore.toggleFullMap(false)}>
                ✕
              </button>
            </div>
            <div class="fullmap-tier-bar">
              <span class="tier-chip tier-green"><i class="tier-dot" />基础战利品 Lv.3-7</span>
              <span class="tier-chip tier-amber"><i class="tier-dot" />更好战利品 Lv.8-12</span>
              <span class="tier-chip tier-red"><i class="tier-dot" />稀有战利品 Lv.13-20</span>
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
