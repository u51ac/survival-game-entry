// Keyboard and mouse, split into two kinds of truth:
//   held    — true while the key is down (movement, sprint)
//   pressed — true once, the frame the key went down (eat, craft, pause)
// The game consumes `pressed` once per frame, so a tap never fires twice.

const KEY_ALIASES = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyE: 'gather',
  KeyQ: 'eat',
  KeyC: 'craft',
  KeyB: 'bandage',
  Space: 'roll',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyP: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
  Escape: 'escape',
  Digit1: 'slot1',
  Digit2: 'slot2',
  Digit3: 'slot3',
  Digit4: 'slot4',
  Digit5: 'slot5',
  Digit6: 'slot6',
  Digit7: 'slot7',
  Digit8: 'slot8',
};

export class Keys {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: canvas.width / 2, y: canvas.height / 2, clicked: false, down: false };
    this._onKeyDown = (ev) => {
      const name = KEY_ALIASES[ev.code];
      if (!name) return;
      if (['up', 'down', 'left', 'right', 'roll'].includes(name)) ev.preventDefault();
      if (!this.held.has(name)) this.pressed.add(name);
      this.held.add(name);
    };
    this._onKeyUp = (ev) => {
      const name = KEY_ALIASES[ev.code];
      if (name) this.held.delete(name);
    };
    this._onBlur = () => {
      this.held.clear();
    };
    this._onMouseMove = (ev) => {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      this.mouse.x = (ev.clientX - rect.left) * sx;
      this.mouse.y = (ev.clientY - rect.top) * sy;
    };
    this._onMouseDown = (ev) => {
      this._onMouseMove(ev);
      this.mouse.down = true;
      if (ev.button === 0) this.mouse.clicked = true;
    };
    this._onMouseUp = () => {
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  /** Movement as a unit-ish vector, from whatever keys are held. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held.has('left')) x -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('up')) y -= 1;
    if (this.held.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  isHeld(name) {
    return this.held.has(name);
  }

  /** True once, the frame the key went down. */
  wasPressed(name) {
    return this.pressed.has(name);
  }

  /** True once, the frame the left button went down. Consumed by the caller. */
  takeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  /** Clear the edge-triggered state at the end of each frame. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
