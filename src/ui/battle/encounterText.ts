import { getSpeciesSafe } from '../../game/state/coreAdapter';

/**
 * Opening battle narration derived from the ACTUAL enemy Pokémon on the field
 * (never from the encounter request's cnName, which may differ after dex normalization).
 */
export function buildEncounterOpeningText(
  enemyDexIds: readonly number[],
  isBoss: boolean,
): string {
  const count = enemyDexIds.length;
  const leadName = count > 0 ? getSpeciesSafe(enemyDexIds[0]!).cnName : '宝可梦';
  if (isBoss) {
    return count > 1
      ? `遭遇了 ${leadName} 等 ${count} 只宝可梦！`
      : `遭遇了 ${leadName}！`;
  }
  return count > 1
    ? `遭遇了野生的 ${leadName} 等 ${count} 只宝可梦！`
    : `遭遇了野生的 ${leadName}！`;
}
