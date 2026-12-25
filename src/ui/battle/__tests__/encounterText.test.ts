import { describe, expect, it } from 'vitest';
import { buildEncounterOpeningText } from '../encounterText';
import { getSpeciesSafe, normalizeCoreDexId } from '../../../game/state/coreAdapter';

describe('buildEncounterOpeningText — opening narration matches the enemy on the field', () => {
  it('uses the normalized on-field species, not the raw encounter request name', () => {
    const onField = normalizeCoreDexId(7);
    expect(getSpeciesSafe(onField).cnName).toBe('蚊香蝌蚪');
    expect(buildEncounterOpeningText([onField], false)).toBe('遭遇了野生的 蚊香蝌蚪！');

    const onField2 = normalizeCoreDexId(28);
    expect(getSpeciesSafe(onField2).cnName).toBe('皮卡丘');
    expect(buildEncounterOpeningText([onField2], false)).toBe('遭遇了野生的 皮卡丘！');
  });

  it('formats multi-enemy and boss openings from the lead enemy', () => {
    expect(buildEncounterOpeningText([25, 60, 1], false)).toBe('遭遇了野生的 皮卡丘 等 3 只宝可梦！');
    expect(buildEncounterOpeningText([145], true)).toBe('遭遇了 闪电鸟！');
  });
});
