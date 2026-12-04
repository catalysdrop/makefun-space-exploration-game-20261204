// Keyboard and pointer input. Held keys are read as live state (scan and mine only
// progress while their key is held); one-shot presses (start, pause, dock, mute)
// are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DOCK = 4;
export const ACTION_MUTE = 8;

const THRUST_KEYS = new Set(['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD']);
const SCAN_KEYS = new Set(['Space']);
const MINE_KEYS = new Set(['KeyE']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const DOCK_KEYS = new Set(['KeyF']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(target, toField) {
  const held = new Set();
  let actions = 0;
  let nav = null;

  window.addEventListener('keydown', (event) => {
    if (THRUST_KEYS.has(event.code) || SCAN_KEYS.has(event.code) || MINE_KEYS.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
    }
    if (event.repeat) return;
    if (CONFIRM_KEYS.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE_KEYS.has(event.code)) actions |= ACTION_PAUSE;
    else if (DOCK_KEYS.has(event.code)) actions |= ACTION_DOCK;
    else if (MUTE_KEYS.has(event.code)) actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    if (toField) nav = toField(event.clientX, event.clientY);
  });

  const has = (...codes) => codes.some((code) => held.has(code));

  return {
    /** Thrust axes, each -1, 0 or 1, from the keys currently held. */
    thrust() {
      return {
        x: (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0),
        y: (has('ArrowDown', 'KeyS') ? 1 : 0) - (has('ArrowUp', 'KeyW') ? 1 : 0),
      };
    },
    /** True while the scan key is held down. */
    scanning() {
      return has('Space');
    },
    /** True while the mine key is held down. */
    mining() {
      return has('KeyE');
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The clicked nav target in field coordinates, or null when there is none. */
    takeNav() {
      const taken = nav;
      nav = null;
      return taken;
    },
  };
}
