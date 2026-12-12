// The player: instant input, smooth tweened steps between cells, and a move queue
// so a held key or a clicked path keeps flowing without waiting for each step.

export class Player {
  constructor(start) {
    this.reset(start);
  }

  reset(start) {
    this.cellX = start.x;
    this.cellY = start.y;
    this.drawX = start.x;
    this.drawY = start.y;
    this.fromX = start.x;
    this.fromY = start.y;
    this.toX = start.x;
    this.toY = start.y;
    this.tween = 1;
    this.facing = { x: 1, y: 0 };
    this.path = [];
    this.heldDir = null;
    this.moves = 0;
    this.stepTime = 0.11;
    this.sprinting = false;
  }

  currentStepTime() {
    return this.sprinting ? this.stepTime / 1.8 : this.stepTime;
  }

  get moving() {
    return this.tween < 1;
  }

  queuePath(path) {
    this.path = path.slice();
  }

  setHeldDirection(dir) {
    this.heldDir = dir;
    if (dir) this.path = [];
  }

  update(dt, canEnter, onArrive) {
    if (this.tween < 1) {
      this.tween = Math.min(1, this.tween + dt / this.currentStepTime());
      const e = easeOutQuad(this.tween);
      this.drawX = this.fromX + (this.toX - this.fromX) * e;
      this.drawY = this.fromY + (this.toY - this.fromY) * e;
      if (this.tween >= 1) {
        this.cellX = this.toX;
        this.cellY = this.toY;
        onArrive(this.cellX, this.cellY);
      }
      return;
    }
    let next = null;
    if (this.path.length > 0) {
      next = this.path[0];
      if (Math.abs(next.x - this.cellX) + Math.abs(next.y - this.cellY) !== 1) {
        this.path = [];
        next = null;
      } else {
        this.path.shift();
      }
    }
    if (!next && this.heldDir) {
      next = { x: this.cellX + this.heldDir.x, y: this.cellY + this.heldDir.y };
    }
    if (!next) return;
    this.facing = { x: next.x - this.cellX, y: next.y - this.cellY };
    if (!canEnter(next.x, next.y)) {
      this.path = [];
      return;
    }
    this.fromX = this.cellX;
    this.fromY = this.cellY;
    this.toX = next.x;
    this.toY = next.y;
    this.tween = 0;
    this.moves++;
  }

  teleportTo(cell) {
    this.cellX = cell.x;
    this.cellY = cell.y;
    this.drawX = cell.x;
    this.drawY = cell.y;
    this.fromX = cell.x;
    this.fromY = cell.y;
    this.toX = cell.x;
    this.toY = cell.y;
    this.tween = 1;
    this.path = [];
  }
}

function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}
