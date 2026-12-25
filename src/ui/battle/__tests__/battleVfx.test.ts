import { describe, expect, it } from 'vitest';
import {
  BATTLE_ARENAS,
  BATTLE_ITEM_SPRITES,
  ELEMENTAL_VFX_REGISTRY,
  SPECIAL_VFX_SHEETS,
  countPerfectIvs,
  getBattleItemSpriteUrl,
  getEffectivenessBadge,
  getElementalVfx,
  resolveBattleAssetUrl,
  selectBattleArena,
} from '../battleAssets';

const NINJA_ADVENTURE_FX_FRAMES: Readonly<Record<string, number>> = {
  'fx/na_fx_01.png': 5,
  'fx/na_fx_02.png': 5,
  'fx/na_fx_03.png': 7,
  'fx/na_fx_04.png': 5,
  'fx/na_fx_05.png': 6,
  'fx/na_fx_06.png': 4,
  'fx/na_fx_07.png': 4,
  'fx/na_fx_08.png': 5,
  'fx/na_fx_09.png': 5,
  'fx/na_fx_10.png': 5,
  'fx/na_fx_11.png': 5,
  'fx/na_fx_12.png': 5,
  'fx/na_fx_13.png': 6,
  'fx/na_fx_14.png': 6,
  'fx/na_fx_15.png': 6,
  'fx/na_fx_16.png': 5,
  'fx/na_fx_17.png': 5,
  'fx/na_fx_18.png': 6,
  'fx/na_fx_19.png': 6,
  'fx/na_fx_20.png': 5,
};

describe('battleAssets — Arenas, Cohesive Ninja Adventure FX, Items & Helpers', () => {
  it('selects the correct arena biome for Legendary Bosses, Water, Ruins, and Forest', () => {
    expect(selectBattleArena({ isBoss: true, primaryEnemyDexId: 144 }).id).toBe('sanctum_ice');
    expect(selectBattleArena({ isBoss: true, primaryEnemyDexId: 145 }).id).toBe('sanctum_thunder');
    expect(selectBattleArena({ isBoss: true, primaryEnemyDexId: 146 }).id).toBe('sanctum_flame');
    expect(selectBattleArena({ isBoss: true, primaryEnemyDexId: 150 }).id).toBe('legendary_sanctum');

    expect(selectBattleArena({ zoneName: '清溪湖畔' }).id).toBe('lakeside_water');
    expect(selectBattleArena({ zoneName: '未知区域', enemyTypes: ['Water'] }).id).toBe('lakeside_water');

    expect(selectBattleArena({ zoneName: '青苔小遗迹' }).id).toBe('mossy_ruins');
    expect(selectBattleArena({ zoneName: '风铃高地', enemyTypes: ['Psychic'] }).id).toBe('mossy_ruins');

    expect(selectBattleArena({ zoneName: '翠叶林间', enemyTypes: ['Grass'] }).id).toBe('forest_meadow');
  });

  it('registers all 7 Pokémon Showdown battle arenas with valid relative paths & source URLs', () => {
    const arenas = Object.values(BATTLE_ARENAS);
    expect(arenas.length).toBe(7);
    for (const arena of arenas) {
      expect(arena.file).toMatch(/^arenas\/[a-z_]+\.png$/);
      expect(arena.sourceUrl).toMatch(/^https:\/\/play\.pokemonshowdown\.com\/fx\/bg-/);
      expect(resolveBattleAssetUrl(arena.file)).toContain(`assets/battle/${arena.file}`);
    }
  });

  it('maps all 18 Pokémon types to cohesive Pixel-boy Ninja Adventure CC0 FX strips with exact frame counts', () => {
    const all18 = [
      'fire', 'water', 'grass', 'electric', 'ice', 'psychic',
      'ghost', 'poison', 'rock', 'ground', 'flying', 'fighting',
      'dragon', 'normal', 'bug', 'steel', 'dark', 'fairy',
    ];
    for (const t of all18) {
      const cfg = getElementalVfx(t);
      expect(cfg.typeKey).toBe(t);
      expect(cfg.frameW).toBe(32);
      expect(cfg.frameH).toBe(32);
      expect(NINJA_ADVENTURE_FX_FRAMES[cfg.file]).toBe(cfg.frames);
      expect(NINJA_ADVENTURE_FX_FRAMES[cfg.projectileFile]).toBe(cfg.projectileFrames);
    }
    expect(Object.keys(ELEMENTAL_VFX_REGISTRY)).toHaveLength(18);
    // Case-insensitive & unknown fallback
    expect(getElementalVfx('Fire').typeKey).toBe('fire');
    expect(getElementalVfx('unknown_type').typeKey).toBe('normal');
  });

  it('has exact frame counts for all special capture/shield/heal FX sheets', () => {
    for (const sheet of Object.values(SPECIAL_VFX_SHEETS)) {
      expect(NINJA_ADVENTURE_FX_FRAMES[sheet.file]).toBe(sheet.frames);
      expect(sheet.frameW).toBe(32);
      expect(sheet.frameH).toBe(32);
    }
  });

  it('maps every Poké Ball and battle item ID to an official PokeAPI item PNG URL', () => {
    const requiredBalls = ['poke_ball', 'great_ball', 'ultra_ball', 'master_ball', 'heavy_ball', 'timer_ball'];
    for (const id of requiredBalls) {
      expect(BATTLE_ITEM_SPRITES[id]).toMatch(/^items\/[a-z-]+\.png$/);
      expect(getBattleItemSpriteUrl(id)).toContain(`assets/battle/${BATTLE_ITEM_SPRITES[id]}`);
    }
    expect(getBattleItemSpriteUrl('smoke_bomb')).toContain('items/smoke-ball.png');
    expect(getBattleItemSpriteUrl('eject_button')).toContain('items/eject-button.png');
  });

  it('returns accurate effectiveness badge labels and counts 31V stats properly', () => {
    expect(getEffectivenessBadge(4)).toEqual({ label: '效果超绝佳！', shortLabel: '×4 超绝佳', tier: 'ultra' });
    expect(getEffectivenessBadge(2)).toEqual({ label: '效果绝佳！', shortLabel: '×2 绝佳', tier: 'super' });
    expect(getEffectivenessBadge(1)).toEqual({ label: '普通', shortLabel: '×1 普通', tier: 'neutral' });
    expect(getEffectivenessBadge(0.5)).toEqual({ label: '效果不好...', shortLabel: '×0.5 不佳', tier: 'resist' });
    expect(getEffectivenessBadge(0)).toEqual({ label: '没有效果', shortLabel: '×0 无效', tier: 'immune' });
    expect(getEffectivenessBadge(null)).toEqual({ label: '变化', shortLabel: '变化', tier: 'status' });

    expect(countPerfectIvs({ hp: 31, atk: 20, def: 31, spa: 31, spd: 12, spe: 31 })).toBe(4);
    expect(countPerfectIvs({ hp: 10, atk: 12, def: 14, spa: 16, spd: 18, spe: 20 })).toBe(0);
  });
});
