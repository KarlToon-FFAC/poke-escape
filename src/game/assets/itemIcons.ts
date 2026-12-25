/**
 * Official PokeAPI pixel item sprite mapping & rarity/category metadata for the extraction grid backpack.
 * All PNGs live under public/assets/items/ (downloaded from PokeAPI/sprites).
 */

import { getItemDefSafe } from '../state/coreAdapter';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type BagFilterTab = 'all' | 'ball' | 'supply' | 'material' | 'key';

export const ITEM_POKEAPI_SLUG: Readonly<Record<string, string>> = {
  poke_ball: 'poke-ball',
  great_ball: 'great-ball',
  ultra_ball: 'ultra-ball',
  heavy_ball: 'heavy-ball',
  timer_ball: 'timer-ball',
  master_ball: 'master-ball',
  oran_berry: 'oran-berry',
  potion: 'potion',
  super_potion: 'super-potion',
  full_restore: 'full-restore',
  antidote: 'antidote',
  paralyze_heal: 'paralyze-heal',
  revive_shard: 'revive',
  smoke_bomb: 'smoke-ball',
  eject_button: 'eject-button',
  escape_rope: 'escape-rope',
  focus_sash: 'focus-sash',
  leftovers: 'leftovers',
  life_orb: 'life-orb',
  fire_stone: 'fire-stone',
  water_stone: 'water-stone',
  thunder_stone: 'thunder-stone',
  leaf_stone: 'leaf-stone',
  tm_thunderbolt: 'tm-electric',
  tm_ice_beam: 'tm-ice',
  gene_catalyst: 'dna-splicers',
  gene_lock_single: 'destiny-knot',
  gene_lock_double: 'power-band',
  nature_stabilizer: 'everstone',
  nugget: 'nugget',
  star_piece: 'star-piece',
  ancient_fossil: 'helix-fossil',
  mat_emerald_wood: 'miracle-seed',
  mat_ore: 'hard-stone',
  mat_iron_scrap: 'iron-ball',
  mat_ruin_slate: 'odd-keystone',
  mat_precision_parts: 'up-grade',
  mat_energy_core: 'dubious-disc',
  mat_alpha_trophy: 'kings-rock',
  mat_gene_sample: 'ability-capsule',
  mat_ice_crystal: 'never-melt-ice',
  mat_thunder_crystal: 'magnet',
  mat_flame_crystal: 'charcoal',
  mat_articuno_feather: 'swift-wing',
  mat_zapdos_plume: 'clever-wing',
  mat_moltres_crest: 'muscle-wing',
  key_ancient_hall: 'basement-key',
  key_articuno_seal: 'card-key',
  key_zapdos_seal: 'lift-key',
  key_moltres_seal: 'secret-key',
  key_mewtwo_gene: 'works-key',
  // Legacy boss key aliases
  key_frost_seal: 'card-key',
  key_thunder_seal: 'lift-key',
  key_flame_seal: 'secret-key',
  key_mewtwo_card: 'works-key',
  captured_ball: 'premier-ball',
  pokemon_egg: 'lucky-egg',
  lost_poke_case: 'seal-case',
};

export function getItemIconUrl(itemId: string): string {
  const slug = ITEM_POKEAPI_SLUG[itemId] ?? 'poke-ball';
  return `assets/items/${slug}.png`;
}

export function getItemRarity(itemId: string): ItemRarity {
  const def = getItemDefSafe(itemId);
  if (
    def.group === 'boss_key' ||
    itemId === 'master_ball' ||
    itemId === 'lost_poke_case' ||
    itemId.startsWith('mat_articuno_') ||
    itemId.startsWith('mat_zapdos_') ||
    itemId.startsWith('mat_moltres_')
  ) {
    return 'legendary';
  }
  if (
    def.score >= 80 ||
    itemId === 'ultra_ball' ||
    itemId === 'heavy_ball' ||
    itemId === 'timer_ball' ||
    itemId === 'full_restore' ||
    itemId === 'life_orb' ||
    itemId === 'leftovers' ||
    itemId === 'focus_sash' ||
    itemId === 'star_piece' ||
    itemId === 'nugget' ||
    itemId === 'ancient_fossil' ||
    itemId.startsWith('tm_') ||
    itemId.startsWith('gene_')
  ) {
    return 'rare';
  }
  if (
    def.score >= 20 ||
    itemId === 'great_ball' ||
    itemId === 'super_potion' ||
    itemId === 'revive_shard' ||
    itemId.endsWith('_stone') ||
    itemId.endsWith('_crystal') ||
    itemId === 'mat_energy_core' ||
    itemId === 'mat_precision_parts' ||
    itemId === 'mat_ruin_slate'
  ) {
    return 'uncommon';
  }
  return 'common';
}

export const RARITY_LABEL_CN: Record<ItemRarity, string> = {
  common: '普通',
  uncommon: '精良',
  rare: '稀有',
  legendary: '传说',
};

export function getItemFilterTab(itemId: string): Exclude<BagFilterTab, 'all'> {
  const def = getItemDefSafe(itemId);
  if (def.category === 'ball' || def.category === 'captured_ball') return 'ball';
  if (def.group === 'boss_key' || def.category === 'key' || def.category === 'lost_case') return 'key';
  if (def.category === 'medicine' || def.group === 'tactical') return 'supply';
  return 'material';
}
