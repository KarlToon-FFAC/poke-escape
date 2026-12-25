import { useMemo, useState } from 'preact/hooks';
import type { GridItemPlacement } from '../core/types';
import {
  RARITY_LABEL_CN,
  getItemFilterTab,
  getItemIconUrl,
  getItemRarity,
  type BagFilterTab,
} from '../game/assets/itemIcons';
import { sfx } from '../game/audio/sfx';
import { getItemDefSafe, getSpeciesSafe } from '../game/state/coreAdapter';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';

type ContainerId = 'bag' | 'safePocket' | 'stash';

interface SelectedSlot {
  container: ContainerId;
  uid: string;
  itemId: string;
}

const BAG_CAPACITY = 24;
const SAFE_POCKET_CAPACITY = 6;
const STASH_CAPACITY = 36;

const FILTER_TABS: { id: BagFilterTab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'ball', label: '精灵球' },
  { id: 'supply', label: '补给' },
  { id: 'material', label: '素材' },
  { id: 'key', label: '房卡' },
];

function ItemGrid({
  title,
  subtitle,
  container,
  items,
  capacity,
  filter,
  selected,
  accentClass,
  onSelect,
}: {
  title: string;
  subtitle?: string;
  container: ContainerId;
  items: readonly GridItemPlacement[];
  capacity: number;
  filter: BagFilterTab;
  selected: SelectedSlot | null;
  accentClass?: string;
  onSelect: (slot: SelectedSlot) => void;
}) {
  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((it) => getItemFilterTab(it.itemId) === filter)),
    [items, filter],
  );

  const totalCells = Math.max(capacity, filtered.length);
  const emptyCount = Math.max(0, totalCells - filtered.length);

  return (
    <div class={`inv-zone ${accentClass ?? ''}`}>
      <div class="inv-zone-head">
        <div class="inv-zone-title-wrap">
          <h4 class="inv-zone-title">{title}</h4>
          {subtitle && <span class="inv-zone-sub">{subtitle}</span>}
        </div>
        <span class="inv-cap-badge">
          {items.length} / {capacity} 格
        </span>
      </div>
      <div class={`inv-grid ${container === 'safePocket' ? 'inv-grid-safe' : ''}`}>
        {filtered.map((it) => {
          const def = getItemDefSafe(it.itemId);
          const rarity = getItemRarity(it.itemId);
          const isSel = selected?.container === container && selected.uid === it.uid;
          return (
            <button
              key={it.uid}
              type="button"
              class={`inv-cell rarity-${rarity} ${isSel ? 'selected' : ''}`}
              title={`${def.name} ×${it.quantity}`}
              onClick={() => {
                sfx.playUiClick();
                onSelect({ container, uid: it.uid, itemId: it.itemId });
              }}
            >
              <img
                src={getItemIconUrl(it.itemId)}
                alt={def.name}
                class="inv-cell-icon"
                loading="lazy"
              />
              {it.quantity > 1 && <span class="inv-cell-qty">×{it.quantity}</span>}
              {def.safePocketForbidden && <span class="inv-cell-ban" title="禁止放入安全口袋">!</span>}
            </button>
          );
        })}
        {Array.from({ length: emptyCount }).map((_, idx) => (
          <div key={`empty_${container}_${idx}`} class="inv-cell empty" aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}

export function InventoryModal({ st }: { st: UIStateSnapshot }) {
  const [filter, setFilter] = useState<BagFilterTab>('all');
  const [selected, setSelected] = useState<SelectedSlot | null>(null);
  const [targetPartyIdx, setTargetPartyIdx] = useState<number>(0);
  const [mobilePane, setMobilePane] = useState<'bag' | 'stash'>('bag');

  if (!st.bagModalOpen) return null;

  const isHideout = st.scene === 'hideout';
  const stashItems = st.save.payload.stash;

  // Resolve currently selected item placement (fall back gracefully if removed)
  const resolveList = (c: ContainerId): GridItemPlacement[] =>
    c === 'bag' ? st.bagItems : c === 'safePocket' ? st.safePocketItems : stashItems;

  const selectedPlacement = selected
    ? resolveList(selected.container).find((x) => x.uid === selected.uid) ?? null
    : null;
  const selectedDef = selectedPlacement ? getItemDefSafe(selectedPlacement.itemId) : null;
  const selectedRarity = selectedPlacement ? getItemRarity(selectedPlacement.itemId) : null;

  const canUseOutOfBattle = Boolean(
    selectedDef &&
      (selectedDef.healAmount || selectedDef.curesStatus || selectedDef.itemId === 'revive_shard'),
  );

  const safeFull = st.safePocketItems.length >= SAFE_POCKET_CAPACITY;
  const bagFull = st.bagItems.length >= BAG_CAPACITY;

  const bagTotalScore = [...st.bagItems, ...st.safePocketItems].reduce(
    (sum, it) => sum + getItemDefSafe(it.itemId).score * it.quantity,
    0,
  );

  return (
    <div class="modal-backdrop" onClick={() => gameStore.toggleBagModal(false)}>
      <div class="modal-card inv-modal" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <div class="inv-head-left">
            <h3>{isHideout ? '出征背包与战术储物柜' : '出征背包与安全口袋'}</h3>
            <span class="inv-head-val">携带估值 {bagTotalScore} 分 · {st.credits} G</span>
          </div>
          <button class="btn-close" onClick={() => gameStore.toggleBagModal(false)}>
            ✕
          </button>
        </div>

        <div class="modal-body inv-body">
          {/* Category Filter Tabs + Mobile Stash Toggle */}
          <div class="inv-toolbar">
            <div class="inv-filter-tabs">
              {FILTER_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  class={`inv-filter-btn ${filter === t.id ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playUiClick();
                    setFilter(t.id);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {isHideout && (
              <div class="inv-mobile-switch">
                <button
                  type="button"
                  class={`inv-filter-btn ${mobilePane === 'bag' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playUiClick();
                    setMobilePane('bag');
                  }}
                >
                  出征背包
                </button>
                <button
                  type="button"
                  class={`inv-filter-btn ${mobilePane === 'stash' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playUiClick();
                    setMobilePane('stash');
                  }}
                >
                  储物柜 ({stashItems.length})
                </button>
              </div>
            )}
          </div>

          {/* Compact Party HP Strip (also acts as target selector for healing items) */}
          <div class="inv-party-strip">
            {st.save.payload.party.map((mon, idx) => {
              const sp = getSpeciesSafe(mon.dexId);
              const pct = mon.maxHp > 0 ? Math.round((mon.currentHp / mon.maxHp) * 100) : 0;
              return (
                <button
                  key={mon.instanceId}
                  type="button"
                  class={`inv-party-chip ${targetPartyIdx === idx ? 'selected' : ''}`}
                  onClick={() => {
                    sfx.playUiClick();
                    setTargetPartyIdx(idx);
                  }}
                >
                  <div class="inv-party-top">
                    <strong>{mon.nickname || sp.cnName}</strong>
                    <span>Lv.{mon.level}</span>
                  </div>
                  <div class="inv-party-hp-track">
                    <div
                      class="inv-party-hp-fill"
                      style={{
                        width: `${Math.max(0, Math.min(100, pct))}%`,
                        background: pct > 50 ? '#34d399' : pct > 20 ? '#fbbf24' : '#f87171',
                      }}
                    />
                  </div>
                  <div class="inv-party-hp-num">
                    {mon.currentHp}/{mon.maxHp}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main Dual-Column (Desktop) / Single-Pane (Mobile) Grid Workspace */}
          <div class={`inv-workspace ${isHideout ? 'dual' : 'single'}`}>
            <div class={`inv-col ${isHideout && mobilePane === 'stash' ? 'hide-on-mobile' : ''}`}>
              {/* Safe Pocket Highlighted Zone */}
              <ItemGrid
                title="安全口袋"
                subtitle="全灭不掉落 · 保护房卡与珍宝"
                container="safePocket"
                items={st.safePocketItems}
                capacity={SAFE_POCKET_CAPACITY}
                filter={filter}
                selected={selected}
                accentClass="inv-zone-safe"
                onSelect={setSelected}
              />

              {/* Tactical Raid Backpack Grid */}
              <ItemGrid
                title="出征背包"
                subtitle="全灭将遗失 · 撤离成功全部带回"
                container="bag"
                items={st.bagItems}
                capacity={BAG_CAPACITY}
                filter={filter}
                selected={selected}
                onSelect={setSelected}
              />
            </div>

            {isHideout && (
              <div class={`inv-col ${mobilePane === 'bag' ? 'hide-on-mobile' : ''}`}>
                <ItemGrid
                  title="战术储物柜"
                  subtitle="营地永久保险仓 · 点击即可存取"
                  container="stash"
                  items={stashItems}
                  capacity={STASH_CAPACITY}
                  filter={filter}
                  selected={selected}
                  accentClass="inv-zone-stash"
                  onSelect={setSelected}
                />
              </div>
            )}
          </div>

          {/* Item Detail & Context Actions Card */}
          <div class="inv-detail-panel">
            {selectedPlacement && selectedDef && selectedRarity && selected ? (
              <div class="inv-detail-content">
                <div class={`inv-detail-icon-box rarity-${selectedRarity}`}>
                  <img
                    src={getItemIconUrl(selectedPlacement.itemId)}
                    alt={selectedDef.name}
                    class="inv-detail-icon"
                  />
                </div>
                <div class="inv-detail-info">
                  <div class="inv-detail-title-row">
                    <strong>{selectedDef.name}</strong>
                    <span class={`rarity-pill rarity-${selectedRarity}`}>{RARITY_LABEL_CN[selectedRarity]}</span>
                    <span class="inv-detail-qty">持有 ×{selectedPlacement.quantity}</span>
                  </div>
                  <p class="inv-detail-desc">{selectedDef.description}</p>
                  <div class="inv-detail-meta">
                    <span>单价 {selectedDef.sellPrice} G</span>
                    <span>总估值 {selectedDef.sellPrice * selectedPlacement.quantity} G</span>
                    <span>积分 {selectedDef.score * selectedPlacement.quantity}</span>
                    {selectedDef.safePocketForbidden && (
                      <span class="inv-detail-warn">严禁放入安全口袋</span>
                    )}
                  </div>
                </div>
                <div class="inv-detail-actions">
                  {canUseOutOfBattle && (
                    <button
                      type="button"
                      class="btn-primary sm"
                      onClick={() =>
                        gameStore.useInventoryItem(selected.container, selectedPlacement.itemId, targetPartyIdx)
                      }
                    >
                      使用
                    </button>
                  )}

                  {selected.container === 'bag' && !selectedDef.safePocketForbidden && (
                    <button
                      type="button"
                      class="btn-secondary sm"
                      disabled={safeFull && !st.safePocketItems.some((x) => x.itemId === selectedPlacement.itemId)}
                      onClick={() => gameStore.transferItem('bag', 'safePocket', selectedPlacement.itemId, 1)}
                    >
                      移入安全口袋
                    </button>
                  )}

                  {selected.container === 'safePocket' && (
                    <button
                      type="button"
                      class="btn-secondary sm"
                      disabled={bagFull && !st.bagItems.some((x) => x.itemId === selectedPlacement.itemId)}
                      onClick={() => gameStore.transferItem('safePocket', 'bag', selectedPlacement.itemId, 1)}
                    >
                      移回背包
                    </button>
                  )}

                  {isHideout && selected.container !== 'stash' && (
                    <button
                      type="button"
                      class="btn-secondary sm"
                      onClick={() =>
                        gameStore.transferItem(
                          selected.container,
                          'stash',
                          selectedPlacement.itemId,
                          selectedPlacement.quantity,
                        )
                      }
                    >
                      全部存入储物柜
                    </button>
                  )}

                  {isHideout && selected.container === 'stash' && (
                    <>
                      <button
                        type="button"
                        class="btn-primary sm"
                        onClick={() => gameStore.transferItem('stash', 'bag', selectedPlacement.itemId, 1)}
                      >
                        取出 ×1 到背包
                      </button>
                      {!selectedDef.safePocketForbidden && (
                        <button
                          type="button"
                          class="btn-secondary sm"
                          onClick={() => gameStore.transferItem('stash', 'safePocket', selectedPlacement.itemId, 1)}
                        >
                          直接放入安全口袋
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    class="btn-danger sm"
                    onClick={() => gameStore.discardInventoryItem(selected.container, selectedPlacement.itemId, 1)}
                  >
                    丢弃 ×1
                  </button>
                </div>
              </div>
            ) : (
              <div class="inv-detail-empty">
                点击任意物品格子查看详情，可直接使用补给、移入安全口袋，或在藏身处与战术储物柜双向存取。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
