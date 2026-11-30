// Keyboard and mouse, read fresh every frame. The game listens on the
// canvas and the window; the page never scrolls or selects while you play.
//
// Held state (up/down/left/right/sprint/roll/mouseDown) is live, while
// presses, clicks and wheel turns are edge-triggered: the loop consumes
// them once per frame and they are gone.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

// Keys that scroll the page if the browser gets them.
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

// Physical key -> held-state field. Both WASD and arrows move.
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'roll',
};

export function createInput(canvas) {
  const held = new Set(); // physical keys currently down
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false, roll: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    aimX: null, aimY: null, // world-space aim; the loop fills this in
    pressed: new Set(), // codes pressed since the last consume
    clicked: false, // left button pressed since the last consume
    wheel: 0, // accumulated wheel delta since the last consume
  };

  function syncSprint() {
    input.sprint = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  function onKeyDown(e) {
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    held.add(e.code);
    const field = KEYMAP[e.code];
    if (field === 'sprint') syncSprint();
    else if (field) input[field] = true;
  }

  function onKeyUp(e) {
    held.delete(e.code);
    const field = KEYMAP[e.code];
    if (field === 'sprint') syncSprint();
    else if (field) input[field] = false;
  }

  function trackMouse(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    input.mouseDown = true;
    input.clicked = true;
    trackMouse(e);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('wheel', (e) => { input.wheel += e.deltaY; }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Edge-triggered state, drained once per frame by the loop.
  input.consumePressed = () => {
    const out = input.pressed;
    input.pressed = new Set();
    return out;
  };
  input.consumeClick = () => {
    const was = input.clicked;
    input.clicked = false;
    return was;
  };
  input.consumeWheel = () => {
    const delta = input.wheel;
    input.wheel = 0;
    return delta;
  };

  return input;
}
