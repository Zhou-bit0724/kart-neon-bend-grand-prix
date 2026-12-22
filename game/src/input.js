// Keyboard and mouse input. Keys are tracked as a held-set plus a
// pressed-this-frame set so menus can react to taps while driving reads
// held state. The mouse steers toward the pointer, holding the button
// accelerates, and a click fires the held item.

const PREVENT = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0.5;        // 0..1 across the canvas
    this.mouseY = 0.5;
    this.mouseSeen = false;
    this.mouseDown = false;
    this.clicked = false;     // consumed once per frame by the game
    this.anyInteraction = false;

    window.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.anyInteraction = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });

    const updateMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) / rect.width;
      this.mouseY = (e.clientY - rect.top) / rect.height;
      this.mouseSeen = true;
    };
    canvas.addEventListener('mousemove', updateMouse);
    canvas.addEventListener('mousedown', (e) => {
      updateMouse(e);
      this.mouseDown = true;
      this.clicked = true;
      this.anyInteraction = true;
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (t) updateMouse(t);
      this.mouseDown = true;
      this.clicked = true;
      this.anyInteraction = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (t) updateMouse(t);
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.mouseDown = false; });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }
  tapped(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }
  // Steering axis in -1..1. Keyboard wins; otherwise the pointer position
  // relative to the middle of the screen steers the kart.
  steerAxis() {
    let axis = 0;
    if (this.down('ArrowLeft', 'KeyA')) axis -= 1;
    if (this.down('ArrowRight', 'KeyD')) axis += 1;
    if (axis === 0 && this.mouseSeen) {
      const offset = (this.mouseX - 0.5) * 2;
      if (Math.abs(offset) > 0.14) axis = Math.max(-1, Math.min(1, offset * 1.35));
    }
    return axis;
  }
  accelerating() {
    return this.down('ArrowUp', 'KeyW') || this.mouseDown;
  }
  braking() {
    return this.down('ArrowDown', 'KeyS');
  }
  drifting() {
    return this.down('ShiftLeft', 'ShiftRight', 'Space');
  }
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}
