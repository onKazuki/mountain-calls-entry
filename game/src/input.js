// Keyboard input. One keypress is one turn: movement keys give a direction, stance
// and action keys are queued as one-shot flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_STANCE_GUARD = 4;
export const ACTION_STANCE_STRIKE = 8;
export const ACTION_STANCE_SLIP = 16;
export const ACTION_PICKUP = 32;
export const ACTION_USE = 64;
export const ACTION_RELIGHT = 128;
export const ACTION_WAIT = 256;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(target) {
  let queuedMove = null;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      queuedMove = MOVES[event.code];
    } else if (event.code === 'Enter' || event.code === 'Space') {
      actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    } else if (event.code === 'Digit1') {
      actions |= ACTION_STANCE_GUARD;
    } else if (event.code === 'Digit2') {
      actions |= ACTION_STANCE_STRIKE;
    } else if (event.code === 'Digit3') {
      actions |= ACTION_STANCE_SLIP;
    } else if (event.code === 'KeyG') {
      actions |= ACTION_PICKUP;
    } else if (event.code === 'KeyU') {
      actions |= ACTION_USE;
    } else if (event.code === 'KeyT') {
      actions |= ACTION_RELIGHT;
    } else if (event.code === 'Period') {
      actions |= ACTION_WAIT;
    } else {
      return;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The queued move since the last call, as [dx, dy] or null. */
    takeMove() {
      const move = queuedMove;
      queuedMove = null;
      return move;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
