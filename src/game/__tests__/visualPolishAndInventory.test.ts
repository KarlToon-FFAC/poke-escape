import { describe, expect, it } from 'vitest';
import { ITEMS_LIST } from '../../core/data/items';
import {
  ITEM_POKEAPI_SLUG,
  getItemFilterTab,
  getItemIconUrl,
  getItemRarity,
} from '../assets/itemIcons';
import {
  computeResponsiveCameraZoom,
  nextAtmosphereMode,
} from '../visuals/atmosphereConfig';
import {
  projectAndCullLabels,
  projectWorldToScreen,
  type CameraProjectionRect,
  type WorldLabelItem,
} from '../worldLabels';

describe('WorldLabels Retina DOM Projection', () => {
  const proj: CameraProjectionRect = {
    worldViewX: 100,
    worldViewY: 50,
    worldViewWidth: 480,
    worldViewHeight: 270,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 960,
    canvasHeight: 540,
  };

  it('projects world coordinates linearly to CSS screen coordinates', () => {
    const pt = projectWorldToScreen(340, 185, proj);
    expect(pt.visible).toBe(true);
    expect(pt.x).toBe(480);
    expect(pt.y).toBe(270);
  });

  it('suppresses overlapping lower-priority labels cleanly', () => {
    const labels: WorldLabelItem[] = [
      { id: 'high', kind: 'speech', text: '哟，皮卡丘，精神满满呢！', worldX: 340, worldY: 185, priority: 100 },
      { id: 'low', kind: 'building', text: '营地工坊', worldX: 342, worldY: 186, priority: 50 },
      { id: 'far', kind: 'building', text: '宝可梦中心', worldX: 200, worldY: 185, priority: 80 },
    ];
    const res = projectAndCullLabels(labels, proj, 960, 540);
    const ids = res.map((r) => r.item.id);
    expect(ids).toContain('high');
    expect(ids).toContain('far');
    expect(ids).not.toContain('low');
  });
});

describe('Atmosphere & Responsive Portrait Camera Zoom', () => {
  it('uses strict integer pixel zoom (2x) for razor-sharp portrait rendering under Scale.RESIZE', () => {
    expect(computeResponsiveCameraZoom(390, 844)).toBe(2);
    expect(Number.isInteger(computeResponsiveCameraZoom(390, 844))).toBe(true);
    expect(Number.isInteger(computeResponsiveCameraZoom(1440, 900))).toBe(true);
  });

  it('cycles atmosphere modes smoothly across night -> sunset -> day -> night', () => {
    expect(nextAtmosphereMode('night')).toBe('sunset');
    expect(nextAtmosphereMode('sunset')).toBe('day');
    expect(nextAtmosphereMode('day')).toBe('night');
  });
});

describe('PokeAPI Official Pixel Item Icons & Rarity Mapping', () => {
  it('maps every item in ITEMS_LIST to a real PokeAPI sprite PNG path', () => {
    for (const def of ITEMS_LIST) {
      expect(ITEM_POKEAPI_SLUG[def.itemId], `Missing slug for ${def.itemId}`).toBeTruthy();
      expect(getItemIconUrl(def.itemId)).toMatch(/^assets\/items\/[a-z0-9-]+\.png$/);
    }
  });

  it('classifies rarities and filter tabs accurately', () => {
    expect(getItemRarity('key_mewtwo_gene')).toBe('legendary');
    expect(getItemRarity('master_ball')).toBe('legendary');
    expect(getItemRarity('ultra_ball')).toBe('rare');
    expect(getItemRarity('great_ball')).toBe('uncommon');
    expect(getItemRarity('poke_ball')).toBe('common');

    expect(getItemFilterTab('poke_ball')).toBe('ball');
    expect(getItemFilterTab('super_potion')).toBe('supply');
    expect(getItemFilterTab('key_articuno_seal')).toBe('key');
    expect(getItemFilterTab('mat_emerald_wood')).toBe('material');
  });
});
