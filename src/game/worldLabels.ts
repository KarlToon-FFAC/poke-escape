/**
 * High-DPI Retina DOM world-coordinate label bridge.
 * Phaser scenes push lightweight world-coordinate anchors each frame;
 * WorldLabelsOverlay projects them onto exact CSS screen pixels so Chinese text is 100% razor-sharp at any DPR.
 */

export type WorldLabelKind = 'building' | 'npc' | 'worker' | 'speech' | 'beacon' | 'boss' | 'wild';

export interface WorldLabelItem {
  id: string;
  kind: WorldLabelKind;
  text: string;
  subtext?: string;
  icon?: string;
  accentColor?: string;
  worldX: number;
  worldY: number;
  /** Higher priority labels win when suppressing overlaps */
  priority?: number;
}

export interface CameraProjectionRect {
  worldViewX: number;
  worldViewY: number;
  worldViewWidth: number;
  worldViewHeight: number;
  canvasLeft: number;
  canvasTop: number;
  canvasWidth: number;
  canvasHeight: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Projects a Phaser world coordinate (worldX, worldY) to viewport CSS pixel coordinates.
 * Works accurately with Phaser.Scale.ENVELOP, arbitrary camera zoom, and mobile portrait DPR.
 */
export function projectWorldToScreen(
  worldX: number,
  worldY: number,
  proj: CameraProjectionRect,
): ScreenPoint {
  if (proj.worldViewWidth <= 0 || proj.worldViewHeight <= 0 || proj.canvasWidth <= 0 || proj.canvasHeight <= 0) {
    return { x: -9999, y: -9999, visible: false };
  }
  const u = (worldX - proj.worldViewX) / proj.worldViewWidth;
  const v = (worldY - proj.worldViewY) / proj.worldViewHeight;
  const x = proj.canvasLeft + u * proj.canvasWidth;
  const y = proj.canvasTop + v * proj.canvasHeight;
  const margin = 48;
  const vw = typeof window !== 'undefined' ? window.innerWidth : proj.canvasWidth;
  const vh = typeof window !== 'undefined' ? window.innerHeight : proj.canvasHeight;
  const visible = x >= -margin && x <= vw + margin && y >= -margin && y <= vh + margin;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, visible };
}

export interface ProjectedLabel {
  item: WorldLabelItem;
  x: number;
  y: number;
}

/**
 * Projects all world labels and performs lightweight greedy screen-space overlap suppression
 * so tags never pile up into an unreadable mess on narrow mobile portrait screens.
 */
export function projectAndCullLabels(
  items: readonly WorldLabelItem[],
  proj: CameraProjectionRect,
  viewportW: number,
  viewportH: number,
): ProjectedLabel[] {
  const sorted = [...items].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const placed: { x: number; y: number; hw: number; hh: number; result: ProjectedLabel }[] = [];

  for (const item of sorted) {
    const pt = projectWorldToScreen(item.worldX, item.worldY, proj);
    if (!pt.visible) continue;
    // Keep clear of top HUD bar and bottom controls
    if (pt.y < 52 || pt.y > viewportH - 36 || pt.x < 16 || pt.x > viewportW - 16) continue;

    const estW = Math.min(180, Math.max(58, item.text.length * 10 + 24));
    const estH = item.kind === 'speech' ? 30 : 22;
    const hw = estW / 2;
    const hh = estH / 2;

    let overlaps = false;
    for (const p of placed) {
      if (Math.abs(pt.x - p.x) < hw + p.hw - 6 && Math.abs(pt.y - p.y) < hh + p.hh - 2) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      placed.push({ x: pt.x, y: pt.y, hw, hh, result: { item, x: pt.x, y: pt.y } });
    }
  }

  return placed.map((p) => p.result);
}

export interface WorldLabelFrame {
  labels: WorldLabelItem[];
  projection: CameraProjectionRect | null;
}

type LabelListener = (frame: WorldLabelFrame) => void;

class WorldLabelsBridge {
  private frame: WorldLabelFrame = { labels: [], projection: null };
  private listeners = new Set<LabelListener>();

  public getFrame(): WorldLabelFrame {
    return this.frame;
  }

  public publish(labels: WorldLabelItem[], projection: CameraProjectionRect | null): void {
    this.frame = { labels, projection };
    for (const fn of this.listeners) fn(this.frame);
  }

  public clear(): void {
    this.publish([], null);
  }

  public subscribe(fn: LabelListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

export const worldLabelsBridge = new WorldLabelsBridge();

/** Helper to read Phaser Camera + Canvas DOM bounding box into a CameraProjectionRect. */
export function buildCameraProjection(scene: Phaser.Scene): CameraProjectionRect | null {
  const cam = scene.cameras?.main;
  const canvas = scene.game?.canvas;
  if (!cam || !canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const shell = document.getElementById('game-shell');
  const shellRect = shell ? shell.getBoundingClientRect() : null;
  const wv = cam.worldView;
  return {
    worldViewX: wv.x,
    worldViewY: wv.y,
    worldViewWidth: wv.width,
    worldViewHeight: wv.height,
    canvasLeft: shellRect ? rect.left - shellRect.left : 0,
    canvasTop: shellRect ? rect.top - shellRect.top : 0,
    canvasWidth: rect.width,
    canvasHeight: rect.height,
  };
}
