/**
 * Unified input bridge between Preact touch controls and Phaser Scenes.
 */
export interface VirtualInputState {
  /** Normalized movement vector [-1, 1] from mobile virtual joystick */
  joyX: number;
  joyY: number;
  joyActive: boolean;
  /** One-shot action queue consumed by active Phaser Scene */
  interactQueued: boolean;
}

export const virtualInput: VirtualInputState = {
  joyX: 0,
  joyY: 0,
  joyActive: false,
  interactQueued: false,
};

export function triggerVirtualInteract(): void {
  virtualInput.interactQueued = true;
}

export function consumeVirtualInteract(): boolean {
  if (virtualInput.interactQueued) {
    virtualInput.interactQueued = false;
    return true;
  }
  return false;
}
