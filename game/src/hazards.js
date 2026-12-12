// Hazards: patrolling wisps that chase through corridors, and spike traps that
// punish a careless wrong turn with lost time and a trip back to the checkpoint.

import { shortestPath } from "./maze-generator.js";

export class Wisp {
  constructor(spawn, speed) {
    this.cellX = spawn.x;
    this.cellY = spawn.y;
    this.drawX = spawn.x;
    this.drawY = spawn.y;
    this.fromX = spawn.x;
    this.fromY = spawn.y;
    this.toX = spawn.x;
    this.toY = spawn.y;
    this.tween = 1;
    this.speed = speed;
    this.path = [];
    this.repathTimer = 0;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt, maze, playerCell, openDoors) {
    this.phase += dt * 3;
    if (this.tween < 1) {
      this.tween = Math.min(1, this.tween + dt * this.speed);
      const e = this.tween;
      this.drawX = this.fromX + (this.toX - this.fromX) * e;
      this.drawY = this.fromY + (this.toY - this.fromY) * e;
      if (this.tween >= 1) {
        this.cellX = this.toX;
        this.cellY = this.toY;
      }
      return;
    }
    this.repathTimer -= dt;
    if (this.path.length === 0 || this.repathTimer <= 0) {
      const path = shortestPath(maze.grid, maze.cols, maze.rows, { x: this.cellX, y: this.cellY }, playerCell, openDoors);
      this.path = path.slice(1, 7);
      this.repathTimer = 0.8;
    }
    if (this.path.length === 0) return;
    const next = this.path.shift();
    if (Math.abs(next.x - this.cellX) + Math.abs(next.y - this.cellY) !== 1) return;
    this.fromX = this.cellX;
    this.fromY = this.cellY;
    this.toX = next.x;
    this.toY = next.y;
    this.tween = 0;
  }

  touches(player) {
    const dx = this.drawX - player.drawX;
    const dy = this.drawY - player.drawY;
    return dx * dx + dy * dy < 0.28;
  }
}

export function trapAt(traps, x, y) {
  for (const t of traps) {
    if (!t.sprung && t.x === x && t.y === y) return t;
  }
  return null;
}

export const TRAP_TIME_PENALTY = 5;
export const WISP_TIME_PENALTY = 10;
