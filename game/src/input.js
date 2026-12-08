// Keyboard and mouse state for the one human player. Everything is read as "is it down now"
// plus edge-triggered presses the match consumes once (pass, shoot, tackle, start).

const held = new Set();
const pressed = new Set();
let pointer = null;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass',
  KeyJ: 'shoot',
  KeyK: 'tackle',
  KeyQ: 'switch',
  Enter: 'start',
  KeyR: 'start',
};

export function installInput(canvas, toLogical) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'pass') {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(action);
    held.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = toLogical(event);
    pressed.add('start');
    pressed.add('clickpass');
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
}

/** The human's movement direction as a unit-ish vector {x, y} in pitch space. */
export function moveVector() {
  const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
  if (x === 0 || y === 0) return { x, y };
  const inv = Math.SQRT1_2;
  return { x: x * inv, y: y * inv };
}

export function isHeld(action) {
  return held.has(action);
}

/** True once per physical press; reading it consumes the press. */
export function takePress(action) {
  if (!pressed.has(action)) return false;
  pressed.delete(action);
  return true;
}

/** The last pointer position in logical canvas coordinates, or null. */
export function pointerPosition() {
  return pointer;
}

export function clearPresses() {
  pressed.clear();
}
