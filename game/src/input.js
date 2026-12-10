// Keyboard input for a turn-based game: every movement key is one turn.
// Arrow keys / WASD / HJKL move, '.' waits, 'e' eats a ration, 'o' flares
// the torch, 'r' rests at the shrine. Space/Enter confirms, P pauses.
// Each keypress is queued once and taken by the loop, so a fast press is
// never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyH: [-1, 0],
  KeyJ: [0, 1],
  KeyK: [0, -1],
  KeyL: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput() {
  let actions = 0;
  let pending = null; // {dx, dy, action} — one turn, taken once.

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      const [dx, dy] = MOVES[event.code];
      pending = { dx, dy, action: null };
    } else if (event.code === 'Period' || event.code === 'NumpadDecimal') {
      pending = { dx: 0, dy: 0, action: 'wait' };
    } else if (event.code === 'KeyE') {
      pending = { dx: 0, dy: 0, action: 'eat' };
    } else if (event.code === 'KeyO') {
      pending = { dx: 0, dy: 0, action: 'flare' };
    } else if (event.code === 'KeyR') {
      pending = { dx: 0, dy: 0, action: 'rest' };
    } else if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });

  return {
    /** The next queued turn, or null. */
    takeTurn() {
      const taken = pending;
      pending = null;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
