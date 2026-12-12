// Keyboard and mouse input: held directions for the keyboard, click-to-walk for the mouse.

export class InputHandler {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keysDown = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener("keydown", (e) => this.onKeyDown(e));
    window.addEventListener("keyup", (e) => this.onKeyUp(e));
    this.canvas.addEventListener("mousemove", (e) => {
      const p = this.toLogical(e);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.callbacks.onMouseMove(p.x, p.y);
    });
    this.canvas.addEventListener("click", (e) => {
      const p = this.toLogical(e);
      this.callbacks.onClick(p.x, p.y);
    });
    this.canvas.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      const p = this.toLogical(t);
      this.callbacks.onClick(p.x, p.y);
      e.preventDefault();
    }, { passive: false });
  }

  toLogical(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  directionFor(code) {
    if (code === "ArrowUp" || code === "KeyW") return { x: 0, y: -1 };
    if (code === "ArrowDown" || code === "KeyS") return { x: 0, y: 1 };
    if (code === "ArrowLeft" || code === "KeyA") return { x: -1, y: 0 };
    if (code === "ArrowRight" || code === "KeyD") return { x: 1, y: 0 };
    return null;
  }

  onKeyDown(e) {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      this.keysDown.add(e.code);
      this.callbacks.onSprint(true);
      return;
    }
    const dir = this.directionFor(e.code);
    if (dir) {
      e.preventDefault();
      this.keysDown.add(e.code);
      this.callbacks.onDirection(dir);
      return;
    }
    if (e.code === "KeyP" || e.code === "Escape") this.callbacks.onPause();
    else if (e.code === "KeyR") this.callbacks.onRestart();
    else if (e.code === "KeyM") this.callbacks.onMute();
    else if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      this.callbacks.onConfirm();
    }
  }

  onKeyUp(e) {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      this.keysDown.delete(e.code);
      if (!this.keysDown.has("ShiftLeft") && !this.keysDown.has("ShiftRight")) this.callbacks.onSprint(false);
      return;
    }
    if (!this.directionFor(e.code)) return;
    this.keysDown.delete(e.code);
    let held = null;
    for (const code of this.keysDown) held = this.directionFor(code);
    this.callbacks.onDirection(held);
  }
}
