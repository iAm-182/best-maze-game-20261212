// Route tools: the pickups and pads that change how a run is routed —
// portal pairs that swap the player to a twin pad across the maze,
// lantern flares that push the fog back, and the dead-end marks that
// warn a wrong turn is coming before it costs time.

export const PORTAL_SCORE = 15;
export const FLARE_SCORE = 25;
export const FLARE_SECONDS = 8;
export const FLARE_BONUS_RADIUS = 4;
export const FLARE_REVEAL_RADIUS = 10;
export const DEAD_END_TIME_PENALTY = 2;
export const DEAD_END_WARNING_STEPS = 4;

export function portalPadAt(portals, x, y) {
  for (const p of portals) {
    if (p.x === x && p.y === y) return p;
  }
  return null;
}

export function portalTwinOf(portals, pad) {
  for (const p of portals) {
    if (p.pair === pad.pair && (p.x !== pad.x || p.y !== pad.y)) return p;
  }
  return null;
}

export function lanternFlareAt(flares, x, y) {
  for (const f of flares) {
    if (!f.taken && f.x === x && f.y === y) return f;
  }
  return null;
}

export function isDeadEndCell(maze, x, y) {
  return maze.deadEndSet.has(x + "," + y);
}

export function nearestDeadEndSteps(maze, distances) {
  let best = -1;
  for (const cell of maze.deadEnds) {
    const d = distances[cell.y] ? distances[cell.y][cell.x] : -1;
    if (d > 0 && (best < 0 || d < best)) best = d;
  }
  return best;
}

export class BreadcrumbTrail {
  constructor() {
    this.cells = [];
    this.seen = new Set();
  }

  clear() {
    this.cells = [];
    this.seen = new Set();
  }

  recordStep(x, y) {
    const key = x + "," + y;
    const last = this.cells[this.cells.length - 1];
    if (last && last.x === x && last.y === y) return;
    this.cells.push({ x, y });
    this.seen.add(key);
    if (this.cells.length > 600) this.cells.splice(0, this.cells.length - 600);
  }

  recordPath(path) {
    for (const c of path) this.recordStep(c.x, c.y);
  }

  hasWalked(x, y) {
    return this.seen.has(x + "," + y);
  }
}
