import type { PokemonType, SixStats } from '../../core/types';

export type ExtendedPokemonType =
  | PokemonType
  | 'Steel'
  | 'Dark'
  | 'Fairy';

export type BattleArenaId =
  | 'forest_meadow'
  | 'lakeside_water'
  | 'mossy_ruins'
  | 'legendary_sanctum'
  | 'sanctum_ice'
  | 'sanctum_thunder'
  | 'sanctum_flame';

export interface BattleArenaConfig {
  id: BattleArenaId;
  label: string;
  file: string;
  atmosphereClass: string;
  moteColor: string;
  moteGlow: string;
  sourceUrl: string;
}

export interface ElementalVfxConfig {
  typeKey: string;
  file: string;
  frames: number;
  frameW: number;
  frameH: number;
  durationMs: number;
  cssFilter: string;
  accentColor: string;
  projectileFile: string;
  projectileFrames: number;
  projectileKind: 'orb' | 'slash' | 'beam' | 'wave' | 'burst';
  shakeIntensity: 0 | 1 | 2;
  soundProfile: 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'psychic' | 'ghost' | 'poison' | 'rock' | 'wind' | 'impact' | 'dragon';
}

export interface EffectivenessBadgeInfo {
  label: string;
  shortLabel: string;
  tier: 'status' | 'immune' | 'resist' | 'neutral' | 'super' | 'ultra';
}

/**
 * Resolves a battle asset URL under public/assets/battle/ respecting Vite BASE_URL
 * (works on both localhost '/' and GitHub Pages '/poke-escape/').
 */
export function resolveBattleAssetUrl(relativePath: string): string {
  const base =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env !== 'undefined' &&
    typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}assets/battle/${cleanRel}`;
}

/**
 * Unified Pokémon Showdown pixel-art battle backgrounds (753x500).
 * Every arena is a real online pixel-art battleback with built-in NDS elliptical clearings.
 */
export const BATTLE_ARENAS: Readonly<Record<BattleArenaId, BattleArenaConfig>> = {
  forest_meadow: {
    id: 'forest_meadow',
    label: '翠叶林间',
    file: 'arenas/forest_meadow.png',
    atmosphereClass: 'arena-atmo-forest',
    moteColor: '#f7e39c',
    moteGlow: 'rgba(247, 227, 156, 0.72)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-forest.png',
  },
  lakeside_water: {
    id: 'lakeside_water',
    label: '清溪湖畔',
    file: 'arenas/lakeside_water.png',
    atmosphereClass: 'arena-atmo-water',
    moteColor: '#d7f4ff',
    moteGlow: 'rgba(186, 236, 255, 0.7)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-river.png',
  },
  mossy_ruins: {
    id: 'mossy_ruins',
    label: '青苔遗迹',
    file: 'arenas/mossy_ruins.png',
    atmosphereClass: 'arena-atmo-ruins',
    moteColor: '#f0cf85',
    moteGlow: 'rgba(240, 207, 133, 0.78)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-dampcave.png',
  },
  legendary_sanctum: {
    id: 'legendary_sanctum',
    label: '神兽圣坛',
    file: 'arenas/legendary_sanctum.png',
    atmosphereClass: 'arena-atmo-sanctum',
    moteColor: '#f6c86e',
    moteGlow: 'rgba(246, 200, 110, 0.85)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-deepsea.png',
  },
  sanctum_ice: {
    id: 'sanctum_ice',
    label: '寒霜圣坛',
    file: 'arenas/sanctum_ice.png',
    atmosphereClass: 'arena-atmo-ice',
    moteColor: '#d8f6ff',
    moteGlow: 'rgba(174, 238, 255, 0.8)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-icecave.png',
  },
  sanctum_thunder: {
    id: 'sanctum_thunder',
    label: '雷鸣圣坛',
    file: 'arenas/sanctum_thunder.png',
    atmosphereClass: 'arena-atmo-thunder',
    moteColor: '#fde68a',
    moteGlow: 'rgba(253, 230, 138, 0.85)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-thunderplains.png',
  },
  sanctum_flame: {
    id: 'sanctum_flame',
    label: '炽焰圣坛',
    file: 'arenas/sanctum_flame.png',
    atmosphereClass: 'arena-atmo-flame',
    moteColor: '#fdba74',
    moteGlow: 'rgba(251, 146, 60, 0.85)',
    sourceUrl: 'https://play.pokemonshowdown.com/fx/bg-volcanocave.png',
  },
};

export interface ArenaSelectContext {
  zoneName?: string;
  isBoss?: boolean;
  primaryEnemyDexId?: number;
  enemyTypes?: readonly string[];
}

const LEGENDARY_BOSS_DEX_IDS = new Set([144, 145, 146, 150]);

/**
 * Auto-selects the battle arena biome from zone name, Boss dexId, and wild enemy types.
 */
export function selectBattleArena(ctx: ArenaSelectContext): BattleArenaConfig {
  const dex = ctx.primaryEnemyDexId;
  if (ctx.isBoss || (dex !== undefined && LEGENDARY_BOSS_DEX_IDS.has(dex))) {
    if (dex === 144) return BATTLE_ARENAS.sanctum_ice;
    if (dex === 145) return BATTLE_ARENAS.sanctum_thunder;
    if (dex === 146) return BATTLE_ARENAS.sanctum_flame;
    return BATTLE_ARENAS.legendary_sanctum;
  }

  const zone = (ctx.zoneName ?? '').toLowerCase();
  const types = (ctx.enemyTypes ?? []).map((t) => t.toLowerCase());

  if (
    /遗迹|神殿|石殿|洞|窟|古|墓|高地|ruin|cave|ancient|temple|sanctum/.test(zone) ||
    types.includes('ghost') ||
    types.includes('psychic') ||
    types.includes('rock')
  ) {
    return BATTLE_ARENAS.mossy_ruins;
  }

  if (
    /湖|溪|河|水|湾|岸|码|滩|海|池|lake|water|river|bay|shore|coast|beach/.test(zone) ||
    types.includes('water') ||
    types.includes('ice')
  ) {
    return BATTLE_ARENAS.lakeside_water;
  }

  return BATTLE_ARENAS.forest_meadow;
}

/**
 * 100% cohesive Pixel-boy Ninja Adventure CC0 FX spritesheets (32x32 pixel frames).
 * Source: https://github.com/sparklinlabs/superpowers-asset-packs/tree/master/ninja-adventure/fx
 */
export const ELEMENTAL_VFX_REGISTRY: Readonly<Record<string, ElementalVfxConfig>> = {
  fire: {
    typeKey: 'fire',
    file: 'fx/na_fx_12.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 460,
    cssFilter: 'none',
    accentColor: '#e87338',
    projectileFile: 'fx/na_fx_20.png',
    projectileFrames: 5,
    projectileKind: 'orb',
    shakeIntensity: 2,
    soundProfile: 'fire',
  },
  water: {
    typeKey: 'water',
    file: 'fx/na_fx_15.png',
    frames: 6,
    frameW: 32,
    frameH: 32,
    durationMs: 480,
    cssFilter: 'none',
    accentColor: '#4f8ee8',
    projectileFile: 'fx/na_fx_14.png',
    projectileFrames: 6,
    projectileKind: 'wave',
    shakeIntensity: 1,
    soundProfile: 'water',
  },
  grass: {
    typeKey: 'grass',
    file: 'fx/na_fx_14.png',
    frames: 6,
    frameW: 32,
    frameH: 32,
    durationMs: 460,
    cssFilter: 'hue-rotate(-75deg) saturate(1.25) brightness(1.05)',
    accentColor: '#5db349',
    projectileFile: 'fx/na_fx_19.png',
    projectileFrames: 6,
    projectileKind: 'slash',
    shakeIntensity: 1,
    soundProfile: 'grass',
  },
  electric: {
    typeKey: 'electric',
    file: 'fx/na_fx_03.png',
    frames: 7,
    frameW: 32,
    frameH: 32,
    durationMs: 440,
    cssFilter: 'saturate(1.3) brightness(1.1)',
    accentColor: '#e5be32',
    projectileFile: 'fx/na_fx_02.png',
    projectileFrames: 5,
    projectileKind: 'beam',
    shakeIntensity: 2,
    soundProfile: 'electric',
  },
  ice: {
    typeKey: 'ice',
    file: 'fx/na_fx_15.png',
    frames: 6,
    frameW: 32,
    frameH: 32,
    durationMs: 480,
    cssFilter: 'hue-rotate(-18deg) brightness(1.22) contrast(1.08)',
    accentColor: '#76c9cf',
    projectileFile: 'fx/na_fx_05.png',
    projectileFrames: 6,
    projectileKind: 'beam',
    shakeIntensity: 1,
    soundProfile: 'ice',
  },
  psychic: {
    typeKey: 'psychic',
    file: 'fx/na_fx_17.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 480,
    cssFilter: 'hue-rotate(15deg) brightness(1.1)',
    accentColor: '#df5c8e',
    projectileFile: 'fx/na_fx_01.png',
    projectileFrames: 5,
    projectileKind: 'wave',
    shakeIntensity: 1,
    soundProfile: 'psychic',
  },
  ghost: {
    typeKey: 'ghost',
    file: 'fx/na_fx_17.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 480,
    cssFilter: 'hue-rotate(-28deg) brightness(0.92) contrast(1.12)',
    accentColor: '#7b5ea3',
    projectileFile: 'fx/na_fx_13.png',
    projectileFrames: 6,
    projectileKind: 'orb',
    shakeIntensity: 1,
    soundProfile: 'ghost',
  },
  poison: {
    typeKey: 'poison',
    file: 'fx/na_fx_17.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 460,
    cssFilter: 'hue-rotate(-8deg) saturate(1.18)',
    accentColor: '#9c4ea3',
    projectileFile: 'fx/na_fx_18.png',
    projectileFrames: 6,
    projectileKind: 'orb',
    shakeIntensity: 1,
    soundProfile: 'poison',
  },
  rock: {
    typeKey: 'rock',
    file: 'fx/na_fx_18.png',
    frames: 6,
    frameW: 32,
    frameH: 32,
    durationMs: 500,
    cssFilter: 'sepia(0.35) contrast(1.15)',
    accentColor: '#b39947',
    projectileFile: 'fx/na_fx_16.png',
    projectileFrames: 5,
    projectileKind: 'burst',
    shakeIntensity: 2,
    soundProfile: 'rock',
  },
  ground: {
    typeKey: 'ground',
    file: 'fx/na_fx_18.png',
    frames: 6,
    frameW: 32,
    frameH: 32,
    durationMs: 520,
    cssFilter: 'sepia(0.55) saturate(1.3) brightness(0.95)',
    accentColor: '#c9a659',
    projectileFile: 'fx/na_fx_02.png',
    projectileFrames: 5,
    projectileKind: 'wave',
    shakeIntensity: 2,
    soundProfile: 'rock',
  },
  flying: {
    typeKey: 'flying',
    file: 'fx/na_fx_08.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 420,
    cssFilter: 'hue-rotate(175deg) brightness(1.15)',
    accentColor: '#8d96e8',
    projectileFile: 'fx/na_fx_13.png',
    projectileFrames: 6,
    projectileKind: 'slash',
    shakeIntensity: 1,
    soundProfile: 'wind',
  },
  fighting: {
    typeKey: 'fighting',
    file: 'fx/na_fx_11.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 420,
    cssFilter: 'saturate(1.15)',
    accentColor: '#c44b43',
    projectileFile: 'fx/na_fx_06.png',
    projectileFrames: 4,
    projectileKind: 'slash',
    shakeIntensity: 2,
    soundProfile: 'impact',
  },
  dragon: {
    typeKey: 'dragon',
    file: 'fx/na_fx_20.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 480,
    cssFilter: 'hue-rotate(215deg) saturate(1.35)',
    accentColor: '#6d5ce8',
    projectileFile: 'fx/na_fx_12.png',
    projectileFrames: 5,
    projectileKind: 'beam',
    shakeIntensity: 2,
    soundProfile: 'dragon',
  },
  normal: {
    typeKey: 'normal',
    file: 'fx/na_fx_16.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 400,
    cssFilter: 'none',
    accentColor: '#b5b094',
    projectileFile: 'fx/na_fx_10.png',
    projectileFrames: 5,
    projectileKind: 'slash',
    shakeIntensity: 1,
    soundProfile: 'impact',
  },
  bug: {
    typeKey: 'bug',
    file: 'fx/na_fx_07.png',
    frames: 4,
    frameW: 32,
    frameH: 32,
    durationMs: 400,
    cssFilter: 'hue-rotate(55deg) saturate(1.2)',
    accentColor: '#98ad32',
    projectileFile: 'fx/na_fx_06.png',
    projectileFrames: 4,
    projectileKind: 'slash',
    shakeIntensity: 1,
    soundProfile: 'grass',
  },
  steel: {
    typeKey: 'steel',
    file: 'fx/na_fx_09.png',
    frames: 5,
    frameW: 32,
    frameH: 32,
    durationMs: 420,
    cssFilter: 'saturate(0.15) brightness(1.22)',
    accentColor: '#9ca8b8',
    projectileFile: 'fx/na_fx_06.png',
    projectileFrames: 4,
    projectileKind: 'slash',
    shakeIntensity: 2,
    soundProfile: 'impact',
  },
  dark: {
    typeKey: 'dark',
    file: 'fx/na_fx_07.png',
    frames: 4,
    frameW: 32,
    frameH: 32,
    durationMs: 440,
    cssFilter: 'hue-rotate(250deg) brightness(0.75) contrast(1.25)',
    accentColor: '#6b5a52',
    projectileFile: 'fx/na_fx_17.png',
    projectileFrames: 5,
    projectileKind: 'slash',
    shakeIntensity: 1,
    soundProfile: 'ghost',
  },
  fairy: {
    typeKey: 'fairy',
    file: 'fx/na_fx_03.png',
    frames: 7,
    frameW: 32,
    frameH: 32,
    durationMs: 460,
    cssFilter: 'hue-rotate(285deg) brightness(1.12)',
    accentColor: '#df85b4',
    projectileFile: 'fx/na_fx_05.png',
    projectileFrames: 6,
    projectileKind: 'burst',
    shakeIntensity: 1,
    soundProfile: 'psychic',
  },
};

export const SPECIAL_VFX_SHEETS = {
  captureStarburst: { file: 'fx/na_fx_03.png', frames: 7, frameW: 32, frameH: 32, durationMs: 560 },
  captureSparkle: { file: 'fx/na_fx_05.png', frames: 6, frameW: 32, frameH: 32, durationMs: 500 },
  bossShieldDeploy: { file: 'fx/na_fx_04.png', frames: 5, frameW: 32, frameH: 32, durationMs: 560 },
  bossShieldShatter: { file: 'fx/na_fx_09.png', frames: 5, frameW: 32, frameH: 32, durationMs: 520 },
  smokeEscape: { file: 'fx/na_fx_18.png', frames: 6, frameW: 32, frameH: 32, durationMs: 520 },
  healRing: { file: 'fx/na_fx_01.png', frames: 5, frameW: 32, frameH: 32, durationMs: 480 },
} as const;

export function getElementalVfx(type: string): ElementalVfxConfig {
  const key = type.trim().toLowerCase();
  return ELEMENTAL_VFX_REGISTRY[key] ?? ELEMENTAL_VFX_REGISTRY.normal;
}

/**
 * Official PokeAPI 30x30 pixel item & Poké Ball sprites.
 * Source: https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/
 */
export const BATTLE_ITEM_SPRITES: Readonly<Record<string, string>> = {
  poke_ball: 'items/poke-ball.png',
  great_ball: 'items/great-ball.png',
  ultra_ball: 'items/ultra-ball.png',
  master_ball: 'items/master-ball.png',
  heavy_ball: 'items/heavy-ball.png',
  timer_ball: 'items/timer-ball.png',
  premier_ball: 'items/premier-ball.png',
  smoke_bomb: 'items/smoke-ball.png',
  eject_button: 'items/eject-button.png',
  potion: 'items/potion.png',
  super_potion: 'items/super-potion.png',
  hyper_potion: 'items/hyper-potion.png',
  full_restore: 'items/full-restore.png',
  oran_berry: 'items/oran-berry.png',
  antidote: 'items/antidote.png',
  paralyze_heal: 'items/paralyze-heal.png',
  revive: 'items/revive.png',
};

export function getBattleItemSpriteUrl(itemId: string): string {
  const rel = BATTLE_ITEM_SPRITES[itemId] ?? 'items/poke-ball.png';
  return resolveBattleAssetUrl(rel);
}

/**
 * Muted, cohesive pixel-RPG type colors (harmonized with slate-navy + warm-cream UI).
 */
export const BATTLE_TYPE_COLORS: Readonly<Record<PokemonType, string>> = {
  Normal: '#948f74',
  Fire: '#c96234',
  Water: '#4a7ec4',
  Grass: '#589c46',
  Electric: '#c7a228',
  Ice: '#5faab0',
  Fighting: '#b3423b',
  Poison: '#8e4594',
  Ground: '#b5924a',
  Flying: '#7c82c7',
  Psychic: '#c7527e',
  Bug: '#83962e',
  Rock: '#9c863e',
  Ghost: '#69528a',
  Dragon: '#6252c4',
};

export function getEffectivenessBadge(multiplier: number | null): EffectivenessBadgeInfo {
  if (multiplier === null) {
    return { label: '变化', shortLabel: '变化', tier: 'status' };
  }
  if (multiplier === 0) {
    return { label: '没有效果', shortLabel: '×0 无效', tier: 'immune' };
  }
  if (multiplier >= 4) {
    return { label: '效果超绝佳！', shortLabel: '×4 超绝佳', tier: 'ultra' };
  }
  if (multiplier >= 2) {
    return { label: '效果绝佳！', shortLabel: '×2 绝佳', tier: 'super' };
  }
  if (multiplier < 1) {
    const formatted = multiplier === 0.25 ? '0.25' : '0.5';
    return { label: '效果不好...', shortLabel: `×${formatted} 不佳`, tier: 'resist' };
  }
  return { label: '普通', shortLabel: '×1 普通', tier: 'neutral' };
}

export function countPerfectIvs(ivs: SixStats): number {
  let count = 0;
  if (ivs.hp >= 31) count += 1;
  if (ivs.atk >= 31) count += 1;
  if (ivs.def >= 31) count += 1;
  if (ivs.spa >= 31) count += 1;
  if (ivs.spd >= 31) count += 1;
  if (ivs.spe >= 31) count += 1;
  return count;
}

const POKEAPI_SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/**
 * National Dex generation for a dex id (Gen 1: 1–151, Gen 2: 152–251, Gen 3: 252–386, Gen 4: 387–493,
 * Gen 5: 494–649, Gen 6: 650–721, Gen 7: 722–809, Gen 8: 810–905, Gen 9: 906+).
 * Local battle sprites live under public/assets/battle-sprites/gen{N}/{subdir}/.
 */
export function dexToGen(dexId: number): number {
  if (dexId <= 151) return 1;
  if (dexId <= 251) return 2;
  if (dexId <= 386) return 3;
  if (dexId <= 493) return 4;
  if (dexId <= 649) return 5;
  if (dexId <= 721) return 6;
  if (dexId <= 809) return 7;
  if (dexId <= 905) return 8;
  return 9;
}

export type BattleSpriteSubdir =
  | 'front'
  | 'back'
  | 'front-shiny'
  | 'back-shiny'
  | 'front-static'
  | 'back-static'
  | 'icon';

/** Relative path (under public/assets/battle-sprites/) of a localized sprite, e.g. `gen2/icon/152.png`. */
export function battleSpriteRelPath(dexId: number, subdir: BattleSpriteSubdir, ext: 'gif' | 'png'): string {
  return `gen${dexToGen(dexId)}/${subdir}/${dexId}.${ext}`;
}

/**
 * Resolves a localized Pokémon sprite URL under public/assets/battle-sprites/ (gen{N}/ subfolders)
 * (populated by `node scripts/sync_pokemon_assets.mjs`), respecting Vite BASE_URL.
 */
export function resolveBattleSpriteAssetUrl(relativePath: string): string {
  const base =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env !== 'undefined' &&
    typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}assets/battle-sprites/${cleanRel}`;
}

/**
 * Ordered battle sprite sources for a Pokémon: local Gen 5 animated GIF → local static PNG →
 * remote PokeAPI Gen 5 animated GIF → remote PokeAPI static PNG (emergency fallback for
 * future IDs not yet synced locally). Consumers advance to the next entry on <img> error.
 */
export function getLocalizedBattleSpriteSources(
  dexId: number,
  side: 'front' | 'back',
  isShiny = false,
): string[] {
  const animDir: BattleSpriteSubdir = isShiny ? (side === 'back' ? 'back-shiny' : 'front-shiny') : side;
  const staticDir: BattleSpriteSubdir = side === 'back' ? 'back-static' : 'front-static';
  const backSeg = side === 'back' ? 'back/' : '';
  const shinySeg = isShiny ? 'shiny/' : '';
  return [
    resolveBattleSpriteAssetUrl(battleSpriteRelPath(dexId, animDir, 'gif')),
    resolveBattleSpriteAssetUrl(battleSpriteRelPath(dexId, staticDir, 'png')),
    `${POKEAPI_SPRITES}/versions/generation-v/black-white/animated/${backSeg}${shinySeg}${dexId}.gif`,
    `${POKEAPI_SPRITES}/${backSeg}${dexId}.png`,
  ];
}

/**
 * Ordered party mini-icon sources: local Gen 7 menu icon → local static front sprite →
 * remote Gen 7 icon → remote static front sprite.
 */
export function getLocalizedPartyIconSources(dexId: number): string[] {
  return [
    resolveBattleSpriteAssetUrl(battleSpriteRelPath(dexId, 'icon', 'png')),
    resolveBattleSpriteAssetUrl(battleSpriteRelPath(dexId, 'front-static', 'png')),
    `${POKEAPI_SPRITES}/versions/generation-vii/icons/${dexId}.png`,
    `${POKEAPI_SPRITES}/${dexId}.png`,
  ];
}
