// Minimal ambient declarations so tsc --noEmit passes without @types/node
interface NodeFsLike {
  existsSync(path: string): boolean;
  statSync(path: string): { size: number };
  readFileSync(path: string, encoding: 'utf8'): string;
}
interface NodePathLike {
  resolve(...paths: string[]): string;
}
const nodeFsModule = 'node:fs';
const nodePathModule = 'node:path';
const getProcessCwd = (): string =>
  (globalThis as unknown as { process?: { cwd?: () => string } }).process?.cwd?.() ?? '.';

import { describe, expect, it } from 'vitest';
import {
  BATTLE_ARENAS,
  BATTLE_ITEM_SPRITES,
  ELEMENTAL_VFX_REGISTRY,
  SPECIAL_VFX_SHEETS,
  countPerfectIvs,
  getBattleItemSpriteUrl,
  getLocalizedBattleSpriteSources,
  getLocalizedPartyIconSources,
  dexToGen,
  battleSpriteRelPath,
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

describe('localized battle sprites — public/assets/battle-sprites/gen{N}', () => {
  const SPRITE_DIRS: ReadonlyArray<{ dir: string; ext: string; magic: 'gif' | 'png' }> = [
    { dir: 'front', ext: 'gif', magic: 'gif' },
    { dir: 'back', ext: 'gif', magic: 'gif' },
    { dir: 'front-shiny', ext: 'gif', magic: 'gif' },
    { dir: 'back-shiny', ext: 'gif', magic: 'gif' },
    { dir: 'front-static', ext: 'png', magic: 'png' },
    { dir: 'back-static', ext: 'png', magic: 'png' },
    { dir: 'icon', ext: 'png', magic: 'png' },
  ];
  const genOf = (dexId: number): number =>
    dexId <= 151 ? 1 : dexId <= 251 ? 2 : dexId <= 386 ? 3 : dexId <= 493 ? 4 : dexId <= 649 ? 5 : 0;

  it('maps national dex ids to generations via dexToGen at every generation boundary', () => {
    expect([1, 151, 152, 251, 252, 386, 387, 493, 494, 649, 650, 721, 722, 809, 810, 905, 906].map(dexToGen)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9,
    ]);
    expect(battleSpriteRelPath(152, 'icon', 'png')).toBe('gen2/icon/152.png');
    expect(battleSpriteRelPath(649, 'back-shiny', 'gif')).toBe('gen5/back-shiny/649.gif');
  });

  it('ships non-empty local front/back/shiny/static/icon files for all 649 Gen 1–5 Pokémon (#001–#649) under gen{N}/', async () => {
    const fs = (await import(/* @vite-ignore */ nodeFsModule)) as unknown as NodeFsLike & {
      readFileSync(path: string): Uint8Array;
    };
    const path = (await import(/* @vite-ignore */ nodePathModule)) as unknown as NodePathLike;
    const root = path.resolve(getProcessCwd(), 'public', 'assets', 'battle-sprites');
    const dexIds = Array.from({ length: 649 }, (_, i) => i + 1);
    const missing: string[] = [];
    let checked = 0;
    for (const dexId of dexIds) {
      for (const { dir, ext, magic } of SPRITE_DIRS) {
        checked += 1;
        const rel = `gen${genOf(dexId)}/${dir}/${dexId}.${ext}`;
        const file = path.resolve(root, rel);
        if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
          missing.push(rel);
          continue;
        }
        const bytes = fs.readFileSync(file);
        const ok =
          magic === 'gif'
            ? bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46
            : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
        if (!ok) missing.push(`${rel} (bad ${magic} header)`);
      }
    }
    expect(checked).toBe(649 * 7);
    expect(missing).toEqual([]);
  });

  it('resolves battle sprites and party icons to local gen{N} battle-sprites first, with remote fallback last', () => {
    const front = getLocalizedBattleSpriteSources(25, 'front');
    expect(front[0]).toMatch(/assets\/battle-sprites\/gen1\/front\/25\.gif$/);
    expect(front[1]).toMatch(/assets\/battle-sprites\/gen1\/front-static\/25\.png$/);
    expect(front[front.length - 1]).toContain('raw.githubusercontent.com');

    expect(getLocalizedBattleSpriteSources(150, 'back')[0]).toMatch(/assets\/battle-sprites\/gen1\/back\/150\.gif$/);
    expect(getLocalizedBattleSpriteSources(150, 'back', true)[0]).toMatch(/assets\/battle-sprites\/gen1\/back-shiny\/150\.gif$/);
    expect(getLocalizedBattleSpriteSources(6, 'front', true)[0]).toMatch(/assets\/battle-sprites\/gen1\/front-shiny\/6\.gif$/);
    expect(getLocalizedBattleSpriteSources(252, 'front')[0]).toMatch(/assets\/battle-sprites\/gen3\/front\/252\.gif$/);
    expect(getLocalizedBattleSpriteSources(494, 'back', true)[0]).toMatch(/assets\/battle-sprites\/gen5\/back-shiny\/494\.gif$/);

    const icon = getLocalizedPartyIconSources(63);
    expect(icon[0]).toMatch(/assets\/battle-sprites\/gen1\/icon\/63\.png$/);
    expect(icon[1]).toMatch(/assets\/battle-sprites\/gen1\/front-static\/63\.png$/);
    expect(getLocalizedPartyIconSources(152)[0]).toMatch(/assets\/battle-sprites\/gen2\/icon\/152\.png$/);
  });
});

