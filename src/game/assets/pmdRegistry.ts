import type Phaser from 'phaser';

export interface PmdSpeciesMeta {
  dexId: number;
  paddedId: string;
  cnName: string;
  isBoss: boolean;
  /** Default scale so large bosses look imposing while small Pokemon fit 16px tiles cleanly. */
  displayScale: number;
  /** Frame dimensions matching local public/assets/pmd/<paddedId>/Walk-Anim.png */
  walkFrameWidth: number;
  walkFrameHeight: number;
  walkFramesPerRow: number;
  /**
   * Lowest opaque pixel row (0-based) of the planted feet in the down-facing Walk frames,
   * measured with PIL over public/assets/pmd/<id>/Walk-Anim.png (alpha > 16).
   * Flying legendaries use the body/feet bottom rather than a dipped wingtip frame.
   */
  footBottomRow: number;
  /** (footBottomRow + 1) / walkFrameHeight: origin Y that puts the feet bottom exactly on sprite.y. */
  footOriginY: number;
}

/**
 * 8-direction row order in PMD SpriteCollab Walk-Anim.png:
 * 0: down, 1: down-right, 2: right, 3: up-right, 4: up, 5: up-left, 6: left, 7: down-left
 */
export type PmdDirection = 'down' | 'down-right' | 'right' | 'up-right' | 'up' | 'up-left' | 'left' | 'down-left';

export const PMD_DIRECTIONS: readonly PmdDirection[] = [
  'down',
  'down-right',
  'right',
  'up-right',
  'up',
  'up-left',
  'left',
  'down-left',
];

/**
 * All 42 MVP Pokédex species (+ 4 legacy Gen 1 starters/icons) stored locally in public/assets/pmd/.
 * Zero external image URLs.
 */
export const PMD_SPECIES: readonly PmdSpeciesMeta[] = [
  { dexId: 1, paddedId: '0001', cnName: '妙蛙种子', isBoss: false, displayScale: 0.92, walkFrameWidth: 40, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 6 },
  { dexId: 3, paddedId: '0003', cnName: '妙蛙花', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 26, footOriginY: 0.8438, walkFramesPerRow: 4 },
  { dexId: 4, paddedId: '0004', cnName: '小火龙', isBoss: false, displayScale: 0.91, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 22, footOriginY: 0.7188, walkFramesPerRow: 4 },
  { dexId: 7, paddedId: '0007', cnName: '杰尼龟', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 21, footOriginY: 0.6875, walkFramesPerRow: 4 },
  { dexId: 10, paddedId: '0010', cnName: '绿毛虫', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 22, footOriginY: 0.7188, walkFramesPerRow: 3 },
  { dexId: 12, paddedId: '0012', cnName: '巴大蝶', isBoss: false, displayScale: 0.87, walkFrameWidth: 32, walkFrameHeight: 56, footBottomRow: 29, footOriginY: 0.5357, walkFramesPerRow: 12 },
  { dexId: 13, paddedId: '0013', cnName: '独角虫', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 24, footOriginY: 0.625, walkFramesPerRow: 3 },
  { dexId: 15, paddedId: '0015', cnName: '大针蜂', isBoss: false, displayScale: 0.83, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 26, footOriginY: 0.5625, walkFramesPerRow: 4 },
  { dexId: 16, paddedId: '0016', cnName: '波波', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 22, footOriginY: 0.7188, walkFramesPerRow: 5 },
  { dexId: 18, paddedId: '0018', cnName: '大比鸟', isBoss: false, displayScale: 0.83, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 27, footOriginY: 0.7, walkFramesPerRow: 4 },
  { dexId: 19, paddedId: '0019', cnName: '小拉达', isBoss: false, displayScale: 0.91, walkFrameWidth: 48, walkFrameHeight: 40, footBottomRow: 30, footOriginY: 0.775, walkFramesPerRow: 7 },
  { dexId: 20, paddedId: '0020', cnName: '拉达', isBoss: false, displayScale: 0.92, walkFrameWidth: 40, walkFrameHeight: 48, footBottomRow: 28, footOriginY: 0.6042, walkFramesPerRow: 6 },
  { dexId: 25, paddedId: '0025', cnName: '皮卡丘', isBoss: false, displayScale: 0.8, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 4 },
  { dexId: 26, paddedId: '0026', cnName: '雷丘', isBoss: false, displayScale: 0.77, walkFrameWidth: 40, walkFrameHeight: 48, footBottomRow: 30, footOriginY: 0.6458, walkFramesPerRow: 4 },
  { dexId: 43, paddedId: '0043', cnName: '走路草', isBoss: false, displayScale: 0.92, walkFrameWidth: 24, walkFrameHeight: 40, footBottomRow: 22, footOriginY: 0.575, walkFramesPerRow: 8 },
  { dexId: 45, paddedId: '0045', cnName: '霸王花', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 21, footOriginY: 0.6875, walkFramesPerRow: 4 },
  { dexId: 47, paddedId: '0047', cnName: '派拉斯特', isBoss: false, displayScale: 0.91, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 26, footOriginY: 0.8438, walkFramesPerRow: 4 },
  { dexId: 54, paddedId: '0054', cnName: '可达鸭', isBoss: false, displayScale: 0.83, walkFrameWidth: 24, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 55, paddedId: '0055', cnName: '哥达鸭', isBoss: false, displayScale: 0.71, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 27, footOriginY: 0.7, walkFramesPerRow: 4 },
  { dexId: 57, paddedId: '0057', cnName: '火爆猴', isBoss: false, displayScale: 0.87, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 4 },
  { dexId: 58, paddedId: '0058', cnName: '卡蒂狗', isBoss: false, displayScale: 0.83, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 29, footOriginY: 0.75, walkFramesPerRow: 4 },
  { dexId: 59, paddedId: '0059', cnName: '风速狗', isBoss: false, displayScale: 0.9, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 34, footOriginY: 0.7292, walkFramesPerRow: 4 },
  { dexId: 60, paddedId: '0060', cnName: '蚊香蝌蚪', isBoss: false, displayScale: 0.87, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 5 },
  { dexId: 62, paddedId: '0062', cnName: '蚊香泳士', isBoss: false, displayScale: 0.83, walkFrameWidth: 40, walkFrameHeight: 40, footBottomRow: 28, footOriginY: 0.725, walkFramesPerRow: 4 },
  { dexId: 63, paddedId: '0063', cnName: '凯西', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 26, footOriginY: 0.5625, walkFramesPerRow: 8 },
  { dexId: 64, paddedId: '0064', cnName: '勇基拉', isBoss: false, displayScale: 0.83, walkFrameWidth: 40, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 65, paddedId: '0065', cnName: '胡地', isBoss: false, displayScale: 0.87, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 67, paddedId: '0067', cnName: '豪力', isBoss: false, displayScale: 0.8, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 32, footOriginY: 0.6875, walkFramesPerRow: 4 },
  { dexId: 68, paddedId: '0068', cnName: '怪力', isBoss: false, displayScale: 0.9, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 31, footOriginY: 0.6667, walkFramesPerRow: 4 },
  { dexId: 74, paddedId: '0074', cnName: '小拳石', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 20, footOriginY: 0.6562, walkFramesPerRow: 4 },
  { dexId: 76, paddedId: '0076', cnName: '隆隆岩', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 92, paddedId: '0092', cnName: '鬼斯', isBoss: false, displayScale: 0.71, walkFrameWidth: 48, walkFrameHeight: 64, footBottomRow: 33, footOriginY: 0.5312, walkFramesPerRow: 12 },
  { dexId: 93, paddedId: '0093', cnName: '鬼斯通', isBoss: false, displayScale: 0.91, walkFrameWidth: 32, walkFrameHeight: 56, footBottomRow: 30, footOriginY: 0.5536, walkFramesPerRow: 10 },
  { dexId: 94, paddedId: '0094', cnName: '耿鬼', isBoss: false, displayScale: 0.91, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 123, paddedId: '0123', cnName: '飞天螳螂', isBoss: false, displayScale: 0.77, walkFrameWidth: 40, walkFrameHeight: 48, footBottomRow: 31, footOriginY: 0.6667, walkFramesPerRow: 4 },
  { dexId: 127, paddedId: '0127', cnName: '凯罗斯', isBoss: false, displayScale: 0.8, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 31, footOriginY: 0.6667, walkFramesPerRow: 4 },
  { dexId: 129, paddedId: '0129', cnName: '鲤鱼王', isBoss: false, displayScale: 0.91, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 7 },
  { dexId: 130, paddedId: '0130', cnName: '暴鲤龙', isBoss: false, displayScale: 0.47, walkFrameWidth: 88, walkFrameHeight: 128, footBottomRow: 64, footOriginY: 0.5078, walkFramesPerRow: 4 },
  { dexId: 131, paddedId: '0131', cnName: '拉普拉斯', isBoss: false, displayScale: 0.76, walkFrameWidth: 48, walkFrameHeight: 56, footBottomRow: 37, footOriginY: 0.6786, walkFramesPerRow: 4 },
  { dexId: 133, paddedId: '0133', cnName: '伊布', isBoss: false, displayScale: 0.92, walkFrameWidth: 40, walkFrameHeight: 48, footBottomRow: 29, footOriginY: 0.625, walkFramesPerRow: 7 },
  { dexId: 143, paddedId: '0143', cnName: '卡比兽', isBoss: false, displayScale: 0.92, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 30, footOriginY: 0.6458, walkFramesPerRow: 4 },
  { dexId: 144, paddedId: '0144', cnName: '急冻鸟', isBoss: true, displayScale: 0.92, walkFrameWidth: 88, walkFrameHeight: 88, footBottomRow: 43, footOriginY: 0.5, walkFramesPerRow: 4 },
  { dexId: 145, paddedId: '0145', cnName: '闪电鸟', isBoss: true, displayScale: 0.92, walkFrameWidth: 56, walkFrameHeight: 96, footBottomRow: 48, footOriginY: 0.5104, walkFramesPerRow: 4 },
  { dexId: 146, paddedId: '0146', cnName: '火焰鸟', isBoss: true, displayScale: 0.92, walkFrameWidth: 80, walkFrameHeight: 96, footBottomRow: 45, footOriginY: 0.4792, walkFramesPerRow: 4 },
  { dexId: 149, paddedId: '0149', cnName: '快龙', isBoss: false, displayScale: 0.81, walkFrameWidth: 40, walkFrameHeight: 56, footBottomRow: 33, footOriginY: 0.6071, walkFramesPerRow: 4 },
  { dexId: 150, paddedId: '0150', cnName: '超梦', isBoss: true, displayScale: 0.92, walkFrameWidth: 48, walkFrameHeight: 56, footBottomRow: 29, footOriginY: 0.5357, walkFramesPerRow: 6 },
];

export const PMD_BY_DEX = new Map<number, PmdSpeciesMeta>(PMD_SPECIES.map((s) => [s.dexId, s]));

export interface ParsedPmdAnim {
  name: string;
  frameWidth: number;
  frameHeight: number;
  durations: number[];
}

/**
 * Pure TypeScript parser for PMD SpriteCollab AnimData.xml (works in both Browser and Vitest Node).
 */
export function parsePmdAnimXml(xmlText: string, animName: 'Walk' | 'Idle' = 'Walk'): ParsedPmdAnim | null {
  const animBlocks = xmlText.match(/<Anim>[\s\S]*?<\/Anim>/g);
  if (!animBlocks) return null;

  for (const block of animBlocks) {
    const nameMatch = block.match(/<Name>(.*?)<\/Name>/);
    if (!nameMatch || nameMatch[1]?.trim() !== animName) continue;

    const fwMatch = block.match(/<FrameWidth>(\d+)<\/FrameWidth>/);
    const fhMatch = block.match(/<FrameHeight>(\d+)<\/FrameHeight>/);
    const durMatches = [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)];
    if (!fwMatch || !fhMatch) return null;

    return {
      name: animName,
      frameWidth: Number(fwMatch[1]),
      frameHeight: Number(fhMatch[1]),
      durations: durMatches.map((m) => Number(m[1])),
    };
  }
  return null;
}

export function pmdSheetKey(dexId: number): string {
  return `pmd_walk_${dexId}`;
}

export function pmdAnimKey(dexId: number, dir: PmdDirection): string {
  return `pmd_walk_${dexId}_${dir}`;
}

export function vectorToPmdDirection(dx: number, dy: number): PmdDirection {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return 'down';
  const angle = Math.atan2(dy, dx); // radians: 0=right, PI/2=down
  const octant = Math.round((angle / (Math.PI / 4)) + 8) % 8;
  const map: PmdDirection[] = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  return map[octant] ?? 'down';
}

export function registerPmdAnimations(scene: Phaser.Scene): void {
  for (const sp of PMD_SPECIES) {
    const key = pmdSheetKey(sp.dexId);
    if (!scene.textures.exists(key)) continue;

    const xmlRaw = scene.cache.text.get(`pmd_xml_${sp.dexId}`) as string | undefined;
    const parsed = xmlRaw ? parsePmdAnimXml(xmlRaw, 'Walk') : null;
    const cols = parsed?.durations.length || sp.walkFramesPerRow;
    const avgTicks = parsed && parsed.durations.length > 0
      ? parsed.durations.reduce((a, b) => a + b, 0) / parsed.durations.length
      : 8;
    const frameRate = Math.max(4, Math.min(12, Math.round(60 / Math.max(4, avgTicks))));

    const tex = scene.textures.get(key);
    const totalFrames = tex.frameTotal > 1 ? tex.frameTotal - 1 : cols * 8;
    const maxRows = Math.min(PMD_DIRECTIONS.length, Math.max(1, Math.floor(totalFrames / Math.max(1, cols))));

    for (let row = 0; row < PMD_DIRECTIONS.length; row++) {
      const dir = PMD_DIRECTIONS[row]!;
      const animKey = pmdAnimKey(sp.dexId, dir);
      if (scene.anims.exists(animKey)) continue;

      const safeRow = row < maxRows ? row : 0;
      const start = safeRow * cols;
      const end = Math.min(totalFrames - 1, start + cols - 1);
      scene.anims.create({
        key: animKey,
        frames: scene.anims.generateFrameNumbers(key, { start, end }),
        frameRate,
        repeat: -1,
      });
    }
  }
}

/**
 * Trainer & merchant NPC sheets (16x32): shoe soles end on row 25, rows 26-27 are only the
 * semi-transparent baked shadow (alpha 102). Origin 26/32 puts the soles on sprite.y.
 */
export const TRAINER_FOOT_ORIGIN_Y = 26 / 32;

/** Origin Y that lands a PMD species' feet on its ground anchor (falls back to Pikachu). */
export function pmdFootOriginY(dexId: number): number {
  return (PMD_BY_DEX.get(dexId) ?? PMD_BY_DEX.get(25)!).footOriginY;
}
