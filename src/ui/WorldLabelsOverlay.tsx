import { useEffect, useState } from 'preact/hooks';
import {
  projectAndCullLabels,
  worldLabelsBridge,
  type WorldLabelFrame,
} from '../game/worldLabels';

export function WorldLabelsOverlay({ hidden }: { hidden: boolean }) {
  const [frame, setFrame] = useState<WorldLabelFrame>(() => worldLabelsBridge.getFrame());

  useEffect(() => {
    let rafId = 0;
    let pending: WorldLabelFrame | null = null;
    const unsub = worldLabelsBridge.subscribe((next) => {
      pending = next;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (pending) {
            setFrame(pending);
            pending = null;
          }
        });
      }
    });
    return () => {
      unsub();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (hidden || !frame.projection || frame.labels.length === 0) return null;

  const vw = frame.projection.canvasWidth || 390;
  const vh = frame.projection.canvasHeight || 844;
  const projected = projectAndCullLabels(frame.labels, frame.projection, vw, vh);

  return (
    <div class="world-labels-layer" aria-hidden="true">
      {projected.map(({ item, x, y }) => (
        <div
          key={item.id}
          class={`world-label world-label-${item.kind}`}
          style={{
            transform: `translate3d(${Math.round(Math.max(58, Math.min(vw - 58, x)))}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`,
            ...(item.accentColor ? { '--label-accent': item.accentColor } : {}),
          }}
        >
          {item.icon && <span class="world-label-icon">{item.icon}</span>}
          <span class="world-label-text">{item.text}</span>
        </div>
      ))}
    </div>
  );
}
