import type Phaser from 'phaser';

export interface PmdSpeciesMeta {
  dexId: number;
  paddedId: string;
  cnName: string;
  isBoss: boolean;
  /** Default scale so large bosses look imposing while small Pokemon fit 16px tiles cleanly. */
  displayScale: number;
  /** Fallback frame dimensions matching downloaded PMD SpriteCollab Walk-Anim.png */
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

export const PMD_SPECIES: readonly PmdSpeciesMeta[] = [
  { dexId: 1, paddedId: '0001', cnName: '妙蛙种子', isBoss: false, displayScale: 0.72, walkFrameWidth: 40, walkFrameHeight: 40, footBottomRow: 28, footOriginY: 0.725, walkFramesPerRow: 6 },
  { dexId: 4, paddedId: '0004', cnName: '小火龙', isBoss: false, displayScale: 0.78, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 22, footOriginY: 0.7188, walkFramesPerRow: 4 },
  { dexId: 7, paddedId: '0007', cnName: '杰尼龟', isBoss: false, displayScale: 0.78, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 21, footOriginY: 0.6875, walkFramesPerRow: 4 },
  { dexId: 16, paddedId: '0016', cnName: '波波', isBoss: false, displayScale: 0.78, walkFrameWidth: 32, walkFrameHeight: 32, footBottomRow: 24, footOriginY: 0.7812, walkFramesPerRow: 5 },
  { dexId: 25, paddedId: '0025', cnName: '皮卡丘', isBoss: false, displayScale: 0.72, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 4 },
  { dexId: 43, paddedId: '0043', cnName: '走路草', isBoss: false, displayScale: 0.74, walkFrameWidth: 24, walkFrameHeight: 40, footBottomRow: 25, footOriginY: 0.65, walkFramesPerRow: 8 },
  { dexId: 54, paddedId: '0054', cnName: '可达鸭', isBoss: false, displayScale: 0.74, walkFrameWidth: 24, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 58, paddedId: '0058', cnName: '卡蒂狗', isBoss: false, displayScale: 0.74, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 29, footOriginY: 0.75, walkFramesPerRow: 4 },
  { dexId: 63, paddedId: '0063', cnName: '凯西', isBoss: false, displayScale: 0.68, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 28, footOriginY: 0.6042, walkFramesPerRow: 8 },
  { dexId: 64, paddedId: '0064', cnName: '勇基拉', isBoss: false, displayScale: 0.74, walkFrameWidth: 40, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 65, paddedId: '0065', cnName: '胡地', isBoss: false, displayScale: 0.76, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 26, footOriginY: 0.675, walkFramesPerRow: 4 },
  { dexId: 129, paddedId: '0129', cnName: '鲤鱼王', isBoss: false, displayScale: 0.72, walkFrameWidth: 32, walkFrameHeight: 40, footBottomRow: 30, footOriginY: 0.775, walkFramesPerRow: 7 },
  { dexId: 133, paddedId: '0133', cnName: '伊布', isBoss: false, displayScale: 0.66, walkFrameWidth: 40, walkFrameHeight: 48, footBottomRow: 34, footOriginY: 0.7292, walkFramesPerRow: 7 },
  { dexId: 143, paddedId: '0143', cnName: '卡比兽', isBoss: false, displayScale: 0.85, walkFrameWidth: 32, walkFrameHeight: 48, footBottomRow: 30, footOriginY: 0.6458, walkFramesPerRow: 4 },
  { dexId: 144, paddedId: '0144', cnName: '急冻鸟', isBoss: true, displayScale: 0.52, walkFrameWidth: 88, walkFrameHeight: 88, footBottomRow: 46, footOriginY: 0.5341, walkFramesPerRow: 4 },
  { dexId: 145, paddedId: '0145', cnName: '闪电鸟', isBoss: true, displayScale: 0.52, walkFrameWidth: 56, walkFrameHeight: 96, footBottomRow: 49, footOriginY: 0.5208, walkFramesPerRow: 4 },
  { dexId: 146, paddedId: '0146', cnName: '火焰鸟', isBoss: true, displayScale: 0.52, walkFrameWidth: 80, walkFrameHeight: 96, footBottomRow: 47, footOriginY: 0.5, walkFramesPerRow: 4 },
  { dexId: 150, paddedId: '0150', cnName: '超梦', isBoss: true, displayScale: 0.74, walkFrameWidth: 48, walkFrameHeight: 56, footBottomRow: 33, footOriginY: 0.6071, walkFramesPerRow: 6 },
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
  // octant: 0=right, 1=down-right, 2=down, 3=down-left, 4=left, 5=up-left, 6=up, 7=up-right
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
    // PMD duration is in 60fps ticks
    const frameRate = Math.max(4, Math.min(12, Math.round(60 / Math.max(4, avgTicks))));

    for (let row = 0; row < PMD_DIRECTIONS.length; row++) {
      const dir = PMD_DIRECTIONS[row]!;
      const animKey = pmdAnimKey(sp.dexId, dir);
      if (scene.anims.exists(animKey)) continue;

      const start = row * cols;
      const end = start + cols - 1;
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
